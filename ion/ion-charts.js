/* ==========================================================================
   Ion: ion-charts.js (vanilla, no dependencies)
     [data-chart="donut"]  Dither donut (canvas grid of squares)
     [data-chart="line"]   Line chart, dithered area + glow, crosshair tooltip
     [data-chart="bar"]    Bar chart, dithered fill, per-bar tooltip
   Each chart reads its config from a child <script type="application/json">.
   Every chart has a Chart / Table switch (the table is the accessible view).
   Load after ion.js:  <script src="ion/ion-charts.js"></script>
   Re-init injected markup:   Ion.charts.init(root)
   ========================================================================== */
(function () {
  "use strict";

  /* Series palettes, fixed order, one step per color mode (a slot keeps its role in both modes).
     "theme" = cool shades (blue / teal / slate / white-or-ink / cyan) to match the pack.
     Dark, on #09090b:  adjacent pairs incl. the donut's last→first wrap: normal ΔE ≥ 16.3, colorblind ΔE ≥ 15.9, all ≥ 3:1.
     Light, on #ffffff: adjacent pairs incl. wrap: normal ΔE ≥ 16.3, colorblind ΔE ≥ 14.7; teal-500 is 2.5:1, so
     legend + table view (always present) carry identity. The near-white / ink slot is intentionally low-chroma. */
  const PALETTES = {
    theme: { dark: ["#3b82f6", "#5eead4", "#64748b", "#e2e8f0", "#0e7490"], light: ["#2563eb", "#14b8a6", "#64748b", "#1e293b", "#0891b2"] },
    vivid: { dark: ["#3b82f6", "#0d9488", "#a855f7", "#d97706", "#db2777"], light: ["#3b82f6", "#0d9488", "#a855f7", "#d97706", "#db2777"] },
    mono:  { dark: ["#ffffff", "#e2e8f0", "#cbd5e1", "#94a3b8", "#64748b"], light: ["#0a0a0a", "#3f3f46", "#71717a", "#a1a1aa", "#d4d4d8"] } /* neutral grays */
  };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const svgNS = "http://www.w3.org/2000/svg";
  let uid = 0;

  /* ---------- helpers ------------------------------------------------------ */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sv = (tag, attrs) => { const e = document.createElementNS(svgNS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
  const rgba = (hex, a) => { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16); return `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${a})`; };
  const readConfig = host => { const s = host.querySelector('script[type="application/json"]'); return s ? JSON.parse(s.textContent) : {}; };
  const isLight = () => getComputedStyle(document.documentElement).colorScheme.trim() === "light";
  const palette = cfg => cfg.colors || (PALETTES[cfg.palette] || PALETTES.theme)[isLight() ? "light" : "dark"];
  const motion = () => window.Ion && window.Ion.motion;
  /* Re-run fn whenever the color mode changes (theme toggle or OS switch) */
  const onTheme = fn => { document.addEventListener("themechange", fn); window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => setTimeout(fn)); };

  function formatter(kind) {
    const full = kind === "currency" ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
      : kind === "percent" ? { format: v => v.toFixed(1) + "%" }
      : new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
    const compact = kind === "currency" ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 })
      : kind === "percent" ? { format: v => v + "%" }
      : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
    return { full: v => full.format(v), compact: v => compact.format(v) };
  }

  /* Clean ticks: try 4–6 intervals of 1/2/2.5/5 × 10^n and keep the tightest top */
  function niceTicks(max) {
    if (max <= 0) return [0, 1];
    let best = null;
    for (const count of [4, 5, 6]) {
      const raw = max / count, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
      const step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
      const top = Math.ceil(max / step) * step;
      if (!best || top < best.top) best = { step, top };
    }
    const ticks = [];
    for (let v = 0; v <= best.top + best.step / 2; v += best.step) ticks.push(+v.toFixed(10));
    return ticks;
  }

  /* Segmented control (pill group). Fires onChange(index). Arrow keys move. */
  function segmented(labels, active, onChange, ariaLabel) {
    const g = el("div", "ion-segmented"); g.setAttribute("role", "group"); if (ariaLabel) g.setAttribute("aria-label", ariaLabel);
    const btns = labels.map((name, i) => {
      const b = el("button", "ion-segmented__item", name); b.type = "button";
      b.setAttribute("aria-pressed", String(i === active));
      b.addEventListener("click", () => select(i));
      b.addEventListener("keydown", e => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const n = (i + (e.key === "ArrowRight" ? 1 : -1) + labels.length) % labels.length; select(n); btns[n].focus(); }
      });
      g.appendChild(b); return b;
    });
    function select(i) { btns.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j))); onChange(i); }
    if (motion()) motion().segmented(g); /* gliding active pill */
    return g;
  }

  /* Chart / Table view switch + generated table */
  function withTableView(host, toolbar, plot, buildRows, headers) {
    const table = el("table", "ion-table ion-chart__table"); table.hidden = true;
    table.style.setProperty("--cols", headers.length);
    const render = () => {
      table.textContent = "";
      const thead = el("thead"), hr = el("tr"); headers.forEach(h => hr.appendChild(el("th", null, h))); thead.appendChild(hr);
      const tbody = el("tbody"); buildRows().forEach(r => { const tr = el("tr"); r.forEach((c, i) => tr.appendChild(el("td", i === r.length - 1 ? "is-strong" : null, c))); tbody.appendChild(tr); });
      table.append(thead, tbody);
    };
    render();
    toolbar.appendChild(segmented(["Chart", "Table"], 0, i => {
      plot.hidden = i === 1; table.hidden = i === 0; if (i === 1) render();
      if (motion()) motion().enter(i === 1 ? table : plot); /* soft cross-fade */
    }, "View"));
    host.appendChild(table);
    return render;
  }

  function tooltip(host) {
    const t = el("div", "ion-tooltip"); t.setAttribute("role", "status"); t.hidden = true; host.appendChild(t);
    return {
      show(title, rows, x, y) {
        t.textContent = "";
        t.appendChild(el("div", "ion-tooltip__title", title));
        rows.forEach(r => {
          const row = el("div", "ion-tooltip__row");
          const key = el("span", "ion-tooltip__key"); key.style.background = r.color;
          row.append(key, el("span", "ion-tooltip__value", r.value), el("span", "ion-tooltip__name", r.name));
          t.appendChild(row);
        });
        const first = t.hidden;
        t.hidden = false;
        const hw = host.clientWidth, tw = t.offsetWidth, th = t.offsetHeight;
        let left = x + 14; if (left + tw > hw - 4) left = x - tw - 14; if (left < 4) left = 4;
        const pos = `translate3d(${Math.round(left)}px, ${Math.round(Math.max(4, y - th / 2))}px, 0)`;
        if (first) { t.style.transition = "none"; t.style.transform = pos; void t.offsetWidth; t.style.transition = ""; }
        else t.style.transform = pos; /* glides between points */
      },
      hide() { t.hidden = true; }
    };
  }

  function legend(series, colors, kind) {
    const l = el("div", "ion-chart__legend");
    series.forEach((s, i) => {
      const item = el("span", "ion-chart__legend-item");
      const key = el("span", "ion-chart__key ion-chart__key--" + kind); key.style.background = colors[i % colors.length];
      item.append(key, document.createTextNode(s.name)); l.appendChild(item);
    });
    return l;
  }

  function whenVisible(node, cb) {
    if (!("IntersectionObserver" in window)) return cb();
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); cb(); } }, { threshold: .25 });
    io.observe(node);
  }

  function ditherPattern(defs, id, color, cell = 4, dot = 2) {
    const p = sv("pattern", { id, width: cell, height: cell, patternUnits: "userSpaceOnUse" });
    p.appendChild(sv("rect", { x: 0, y: 0, width: dot, height: dot, fill: color }));
    defs.appendChild(p);
  }

  /* ======================================================================
     1. DITHER DONUT
     Config: { "series": ["A","B",…], "periods": [{ "name": "Month", "values": [..] }],
               "default": 1, "palette": "theme"|"mono", "format": "number"|"currency" }
     ====================================================================== */
  const smoothstep = (a, b, x) => { const r = Math.max(0, Math.min(1, (x - a) / (b - a))); return r * r * (3 - 2 * r); };
  const hash = (x, y) => { const d = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return d - Math.floor(d); };

  function roundedWedge(ctx, cx, cy, r0, r1, a0, a1, rad) {
    const span = a1 - a0, rr = Math.min(rad, (r1 - r0) / 2, span * r0 / 2);
    if (span <= .001) return;
    const i0 = a0 + rr / r0, i1 = a1 - rr / r0, o0 = a0 + rr / r1, o1 = a1 - rr / r1, c = Math.cos, s = Math.sin;
    ctx.moveTo(cx + r0 * c(i0), cy + r0 * s(i0));
    ctx.arc(cx, cy, r0, i0, i1);
    ctx.arcTo(cx + r0 * c(a1), cy + r0 * s(a1), cx + r1 * c(a1), cy + r1 * s(a1), rr);
    ctx.arcTo(cx + r1 * c(a1), cy + r1 * s(a1), cx + r1 * c(o1), cy + r1 * s(o1), rr);
    ctx.arc(cx, cy, r1, o1, o0, true);
    ctx.arcTo(cx + r1 * c(a0), cy + r1 * s(a0), cx + r0 * c(a0), cy + r0 * s(a0), rr);
    ctx.arcTo(cx + r0 * c(a0), cy + r0 * s(a0), cx + r0 * c(i0), cy + r0 * s(i0), rr);
  }

  function donut(host, cfg) {
    let colors = palette(cfg);
    const fmt = formatter(cfg.format || "number");
    const names = cfg.series, periods = cfg.periods;
    let period = cfg.default ?? 0, hovered = null;
    const sharesOf = vals => { const t = vals.reduce((a, b) => a + b, 0) || 1; return vals.map(v => v / t); };
    let target = sharesOf(periods[period].values), from = [...target], cur = [...target], morphStart = 0;

    const toolbar = el("div", "ion-chart__toolbar");
    const plot = el("div", "ion-donut");
    const wrap = el("div", "ion-donut__canvas");
    const canvas = el("canvas"); canvas.setAttribute("role", "img");
    const center = el("div", "ion-donut__center");
    const totalEl = el("div", "ion-donut__total"), totalLabel = el("div", "t-label t-muted", "Total");
    center.append(totalEl, totalLabel); wrap.append(canvas, center);
    const list = el("div", "ion-donut__legend");
    plot.append(wrap, list);
    host.append(toolbar, plot);

    const rows = names.map((name, i) => {
      const r = el("button", "ion-donut__row"); r.type = "button";
      const left = el("span", "ion-donut__name"); const dot = el("span", "ion-donut__dot"); dot.style.background = colors[i % colors.length];
      left.append(dot, document.createTextNode(name));
      const val = el("span", "ion-donut__value"), pct = el("span", "ion-donut__pct");
      const right = el("span", "ion-donut__nums"); right.append(val, pct);
      r.append(left, right);
      const on = () => setHover(i), off = () => setHover(null);
      r.addEventListener("mouseenter", on); r.addEventListener("mouseleave", off);
      r.addEventListener("focus", on); r.addEventListener("blur", off);
      list.appendChild(r);
      return { r, val, pct };
    });

    const pill = motion() ? motion().hoverPill(list, ".ion-donut__row") : null; /* gliding legend highlight */
    function setHover(i) {
      hovered = i; rows.forEach((x, j) => x.r.classList.toggle("is-active", j === i));
      if (pill) { if (i === null) pill.hide(); else pill.to(rows[i].r); }
    }
    onTheme(() => { colors = palette(cfg); list.querySelectorAll(".ion-donut__dot").forEach((d, i) => { d.style.background = colors[i % colors.length]; }); });
    function updateText() {
      const vals = periods[period].values, sh = sharesOf(vals), total = vals.reduce((a, b) => a + b, 0);
      rows.forEach((x, i) => { x.val.textContent = fmt.full(vals[i]); x.pct.textContent = Math.round(sh[i] * 100) + "%"; });
      totalEl.textContent = fmt.compact(total);
      canvas.setAttribute("aria-label", `${periods[period].name}: ` + names.map((n, i) => `${n} ${fmt.full(vals[i])} (${Math.round(sh[i] * 100)}%)`).join(", "));
    }
    updateText();

    if (periods.length > 1) {
      toolbar.appendChild(segmented(periods.map(p => p.name), period, i => {
        period = i; from = [...cur]; target = sharesOf(periods[i].values); morphStart = performance.now(); updateText(); renderTable();
      }, "Period"));
    }
    const renderTable = withTableView(host, toolbar, plot, () => {
      const vals = periods[period].values, sh = sharesOf(vals);
      return names.map((n, i) => [n, fmt.full(vals[i]), Math.round(sh[i] * 100) + "%"]);
    }, ["Segment", "Value", "Share"]);

    // pointer → segment (mark is the hit target)
    canvas.addEventListener("pointermove", e => {
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 200 - 100, y = (e.clientY - r.top) / r.height * 200 - 100;
      const d = Math.hypot(x, y); if (d < 50 || d > 94) return setHover(null);
      let a = Math.atan2(y, x) + Math.PI / 2; if (a < 0) a += Math.PI * 2;
      let acc = 0, hit = null; cur.forEach((s, i) => { if (hit === null && a <= (acc += s * Math.PI * 2)) hit = i; });
      setHover(hit);
    });
    canvas.addEventListener("pointerleave", () => setHover(null));

    // canvas sizing + visibility (pause off-screen / hidden tab)
    let w = 0, h = 0, visible = true, raf = null, t = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    new ResizeObserver(es => { for (const e of es) { w = e.contentRect.width; h = e.contentRect.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); } }).observe(canvas);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "100px" }).observe(canvas);
    document.addEventListener("visibilitychange", () => { visible = document.visibilityState === "visible"; });

    const ctx = canvas.getContext("2d");
    const STEP = 4.6, GAP = .07, R0 = 55, R1 = 86;
    function frame() {
      raf = requestAnimationFrame(frame);
      if (!visible || !w || !h || plot.hidden) return;
      t += reduced ? 0 : .02;
      ctx.save(); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.scale(w * dpr / 200, h * dpr / 200);
      let p = reduced || !morphStart ? 1 : Math.min(1, (performance.now() - morphStart) / 500);
      const ease = 1 - Math.pow(2, -10 * p);
      for (let i = 0; i < cur.length; i++) cur[i] = from[i] + (target[i] - from[i]) * ease;
      let start = -Math.PI / 2;
      for (let i = 0; i < cur.length; i++) {
        const share = cur[i]; if (share === 0) continue;
        const span = share * Math.PI * 2, a0 = start + GAP / 2; let a1 = start + span - GAP / 2; if (a1 < a0) a1 = a0;
        const isHot = hovered === i, any = hovered !== null, color = colors[i % colors.length];
        ctx.save();
        if (isHot) { const mid = (a0 + a1) / 2; ctx.translate(Math.cos(mid) * 6, Math.sin(mid) * 6); }
        ctx.beginPath(); roundedWedge(ctx, 100, 100, R0, R1, a0, a1, 6); ctx.clip();
        ctx.globalAlpha = isHot ? 1 : any ? .216 : .72;
        ctx.fillStyle = color;
        if (isHot) { ctx.shadowColor = rgba(color, .55); ctx.shadowBlur = 5; }
        for (let gx = 14; gx <= 186; gx += STEP) for (let gy = 14; gy <= 186; gy += STEP) {
          const dx = gx - 100, dy = gy - 100, dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < R0 - STEP || dist > R1 + STEP) continue;
          const ang = Math.atan2(dy, dx); let rel = ang - a0;
          while (rel < 0) rel += Math.PI * 2; while (rel >= Math.PI * 2) rel -= Math.PI * 2;
          if (rel > a1 - a0) continue;
          const radial = smoothstep(.62, 1, (dist - R0) / 31);
          const wave = reduced ? 0 : Math.sin(dist * .1 - t) + Math.sin(ang * 3 + t * 1.5) + Math.sin(dx * .05 + dy * .05 + t * 2);
          const k = STEP * ((isHot ? .46 : .34) + .36 * radial + .26 * smoothstep(-1.5, 1.5, wave)) * (.78 + .42 * hash(gx, gy));
          ctx.fillRect(gx - k / 2, gy - k / 2, k, k);
        }
        ctx.restore();
        start += span;
      }
      ctx.restore();
    }
    frame();
  }

  /* ======================================================================
     2. LINE CHART
     Config: { "labels": [..], "series": [{ "name": "..", "values": [..] }],
               "format": "number"|"currency"|"percent", "height": 280, "area": true }
     ====================================================================== */
  function monotonePath(pts) {
    if (pts.length < 2) return "";
    const n = pts.length, dx = [], dy = [], m = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = pts[i + 1][1] - pts[i][1]; m[i] = dy[i] / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      d += `C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
    }
    return d;
  }

  function lineChart(host, cfg) {
    let colors = palette(cfg); const fmt = formatter(cfg.format || "number"), id = "vc" + (++uid);
    const H = cfg.height || 280, M = { t: 16, r: 64, b: 30, l: 52 };
    const toolbar = el("div", "ion-chart__toolbar"), plot = el("div", "ion-chart__plot");
    if (cfg.series.length > 1) toolbar.appendChild(legend(cfg.series, colors, "line")); else toolbar.appendChild(el("span"));
    host.append(toolbar, plot);
    withTableView(host, toolbar, plot, () => cfg.labels.map((l, i) => [l, ...cfg.series.map(s => fmt.full(s.values[i]))]), ["", ...cfg.series.map(s => s.name)]);
    const tip = tooltip(plot);
    let animated = false, index = null, svg, draw;

    function render() {
      const W = plot.clientWidth; if (!W) return;
      const old = plot.querySelector("svg"); if (old) old.remove();
      const iw = W - M.l - M.r, ih = H - M.t - M.b;
      const max = Math.max(...cfg.series.flatMap(s => s.values)), ticks = niceTicks(max), top = ticks[ticks.length - 1];
      const n = cfg.labels.length, x = i => M.l + (n === 1 ? iw / 2 : i * iw / (n - 1)), y = v => M.t + ih - v / top * ih;
      svg = sv("svg", { class: "ion-chart__svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: "img",
        "aria-label": cfg.series.map(s => `${s.name}: ${fmt.full(s.values[0])} to ${fmt.full(s.values[n - 1])}`).join("; ") });
      const defs = sv("defs"); svg.appendChild(defs);
      // grid + y ticks
      ticks.forEach(v => {
        svg.appendChild(sv("line", { class: "ion-chart__grid", x1: M.l, x2: W - M.r + 8, y1: y(v), y2: y(v) }));
        const tx = sv("text", { class: "ion-chart__tick", x: M.l - 10, y: y(v), "text-anchor": "end", "dominant-baseline": "middle" }); tx.textContent = fmt.compact(v); svg.appendChild(tx);
      });
      // x labels (thin out to fit)
      const every = Math.ceil(n / Math.max(1, Math.floor(iw / 56)));
      cfg.labels.forEach((l, i) => { if (i % every && i !== n - 1) return; const tx = sv("text", { class: "ion-chart__tick", x: x(i), y: H - 8, "text-anchor": "middle" }); tx.textContent = l; svg.appendChild(tx); });
      // series
      const paths = [];
      cfg.series.forEach((s, si) => {
        const c = colors[si % colors.length], pts = s.values.map((v, i) => [x(i), y(v)]), d = monotonePath(pts);
        if (si === 0 && cfg.area !== false) {
          ditherPattern(defs, `${id}-dot`, c, 4, 2);
          const grad = sv("linearGradient", { id: `${id}-fade`, x1: 0, y1: 0, x2: 0, y2: 1 });
          grad.append(sv("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": .7 }), sv("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }));
          const mask = sv("mask", { id: `${id}-mask` }); mask.appendChild(sv("rect", { x: 0, y: M.t, width: W, height: ih, fill: `url(#${id}-fade)` }));
          defs.append(grad, mask);
          const area = sv("path", { class: "ion-chart__area", d: `${d}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`, fill: `url(#${id}-dot)`, mask: `url(#${id}-mask)` });
          svg.appendChild(area); paths.push(area);
        }
        const line = sv("path", { class: "ion-chart__line", d, stroke: c }); line.style.filter = `drop-shadow(0 0 6px ${rgba(c, .55)})`;
        svg.appendChild(line); paths.push(line);
      });
      // end dots + direct end labels (skip colliding ones)
      const used = [];
      cfg.series.forEach((s, si) => {
        const c = colors[si % colors.length], v = s.values[n - 1], ex = x(n - 1), ey = y(v);
        svg.appendChild(sv("circle", { class: "ion-chart__dot", cx: ex, cy: ey, r: 4, fill: c }));
        if (cfg.series.length <= 4 && !used.some(u => Math.abs(u - ey) < 16)) {
          used.push(ey);
          const tx = sv("text", { class: "ion-chart__end", x: ex + 10, y: ey, "dominant-baseline": "middle" }); tx.textContent = fmt.compact(v); svg.appendChild(tx);
        }
      });
      // crosshair layer
      /* crosshair + markers live in one group that glides on transform (no attribute churn) */
      const hov = sv("g", { class: "ion-chart__hover" }); hov.style.opacity = 0;
      hov.appendChild(sv("line", { class: "ion-chart__cross", x1: 0, x2: 0, y1: M.t, y2: M.t + ih }));
      const markers = cfg.series.map((s, si) => { const m = sv("circle", { class: "ion-chart__dot", r: 4, cx: 0, cy: 0, fill: colors[si % colors.length] }); hov.appendChild(m); return m; });
      svg.appendChild(hov);
      const hit = sv("rect", { x: M.l - 12, y: M.t, width: iw + 24, height: ih, fill: "transparent" }); svg.appendChild(hit);
      draw = i => {
        index = i;
        if (i === null) { hov.style.opacity = 0; tip.hide(); return; }
        const cx = x(i), first = hov.style.opacity !== "1";
        const all = [hov, ...markers];
        if (first) all.forEach(n => { n.style.transition = "none"; });
        hov.style.transform = `translate(${cx}px, 0px)`;
        markers.forEach((m, si) => { m.style.transform = `translate(0px, ${y(cfg.series[si].values[i])}px)`; });
        hov.style.opacity = 1;
        if (first) { void hov.getBoundingClientRect(); all.forEach(n => { n.style.transition = ""; }); }
        const rows = cfg.series.map((s, si) => ({ color: colors[si % colors.length], value: fmt.full(s.values[i]), name: s.name }));
        tip.show(cfg.labels[i], rows, cx, y(Math.max(...cfg.series.map(s => s.values[i]))));
      };
      const nearest = e => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - M.l) / (iw / Math.max(1, n - 1))))); };
      hit.addEventListener("pointermove", e => draw(nearest(e)));
      hit.addEventListener("pointerleave", () => draw(null));
      svg.addEventListener("focus", () => draw(index ?? n - 1));
      svg.addEventListener("blur", () => draw(null));
      svg.addEventListener("keydown", e => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); draw(Math.max(0, Math.min(n - 1, (index ?? n - 1) + (e.key === "ArrowRight" ? 1 : -1)))); }
        if (e.key === "Escape") draw(null);
      });
      plot.insertBefore(svg, plot.firstChild);
      // draw-in once
      if (!animated && !reduced) {
        paths.forEach(p => { if (p.classList.contains("ion-chart__line")) { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; } else p.style.opacity = 0; });
        whenVisible(plot, () => { animated = true; requestAnimationFrame(() => paths.forEach(p => { p.style.transition = "stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1), opacity .9s ease .4s"; p.style.strokeDashoffset = 0; p.style.opacity = 1; })); });
      }
    }
    new ResizeObserver(() => render()).observe(plot);
    onTheme(() => { colors = palette(cfg); toolbar.querySelectorAll(".ion-chart__key").forEach((k, i) => { k.style.background = colors[i % colors.length]; }); render(); });
  }

  /* ======================================================================
     3. BAR CHART
     Config: { "labels": [..], "series": [{ "name": "..", "values": [..] }] (1–3 series),
               "format": "...", "height": 280, "label": "max"|"none" }
     ====================================================================== */
  function barPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }

  function barChart(host, cfg) {
    let colors = palette(cfg); const fmt = formatter(cfg.format || "number"), id = "vc" + (++uid);
    const H = cfg.height || 280, M = { t: 24, r: 8, b: 30, l: 52 }, k = Math.min(3, cfg.series.length);
    const toolbar = el("div", "ion-chart__toolbar"), plot = el("div", "ion-chart__plot");
    if (k > 1) toolbar.appendChild(legend(cfg.series, colors, "bar")); else toolbar.appendChild(el("span"));
    host.append(toolbar, plot);
    withTableView(host, toolbar, plot, () => cfg.labels.map((l, i) => [l, ...cfg.series.slice(0, k).map(s => fmt.full(s.values[i]))]), ["", ...cfg.series.slice(0, k).map(s => s.name)]);
    const tip = tooltip(plot);
    let animated = false;

    function render() {
      const W = plot.clientWidth; if (!W) return;
      const old = plot.querySelector("svg"); if (old) old.remove();
      const iw = W - M.l - M.r, ih = H - M.t - M.b, n = cfg.labels.length;
      const max = Math.max(...cfg.series.slice(0, k).flatMap(s => s.values)), ticks = niceTicks(max), top = ticks[ticks.length - 1];
      const band = iw / n, bw = Math.max(4, Math.min(24, (band * .62 - 2 * (k - 1)) / k)), gw = bw * k + 2 * (k - 1);
      const y = v => M.t + ih - v / top * ih;
      const svg = sv("svg", { class: "ion-chart__svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": cfg.series.map(s => s.name).join(", ") + " by " + cfg.labels[0] + " to " + cfg.labels[n - 1] });
      const defs = sv("defs"); svg.appendChild(defs);
      cfg.series.slice(0, k).forEach((s, si) => ditherPattern(defs, `${id}-p${si}`, colors[si], 3, 2));
      ticks.forEach(v => {
        svg.appendChild(sv("line", { class: "ion-chart__grid", x1: M.l, x2: W - M.r, y1: y(v), y2: y(v) }));
        const tx = sv("text", { class: "ion-chart__tick", x: M.l - 10, y: y(v), "text-anchor": "end", "dominant-baseline": "middle" }); tx.textContent = fmt.compact(v); svg.appendChild(tx);
      });
      const every = Math.ceil(n / Math.max(1, Math.floor(iw / 40)));
      let maxI = 0; cfg.series[0].values.forEach((v, i) => { if (v > cfg.series[0].values[maxI]) maxI = i; });
      const groups = [];
      cfg.labels.forEach((label, i) => {
        const g = sv("g", { class: "ion-chart__bar-group", tabindex: 0, role: "img", "aria-label": `${label}: ` + cfg.series.slice(0, k).map(s => `${s.name} ${fmt.full(s.values[i])}`).join(", ") });
        const gx = M.l + band * i + (band - gw) / 2;
        cfg.series.slice(0, k).forEach((s, si) => {
          const v = s.values[i], bx = gx + si * (bw + 2), by = y(v), bh = y(0) - by, c = colors[si];
          const bar = sv("g", { class: "ion-chart__bar" }); bar.style.setProperty("--c", c); bar.style.setProperty("--glow", rgba(c, .6));
          bar.style.transformOrigin = `0 ${y(0)}px`;
          bar.append(sv("path", { class: "ion-chart__bar-tint", d: barPath(bx, by, bw, bh, 4), fill: c }),
                     sv("path", { class: "ion-chart__bar-dither", d: barPath(bx, by, bw, bh, 4), fill: `url(#${id}-p${si})` }),
                     sv("path", { class: "ion-chart__bar-solid", d: barPath(bx, by, bw, bh, 4), fill: c }),
                     sv("rect", { class: "ion-chart__bar-cap", x: bx, y: by, width: bw, height: Math.min(2, bh), rx: 1, fill: c }));
          bar.style.transitionDelay = (i * 30) + "ms";
          g.appendChild(bar);
        });
        if (cfg.label !== "none" && k === 1 && i === maxI) {
          const tx = sv("text", { class: "ion-chart__end", x: gx + gw / 2, y: y(cfg.series[0].values[i]) - 8, "text-anchor": "middle" }); tx.textContent = fmt.compact(cfg.series[0].values[i]); g.appendChild(tx);
        }
        g.appendChild(sv("rect", { x: M.l + band * i, y: M.t, width: band, height: ih, fill: "transparent" }));
        const show = () => {
          svg.classList.add("is-hovering"); groups.forEach(o => o.classList.toggle("is-active", o === g));
          tip.show(label, cfg.series.slice(0, k).map((s, si) => ({ color: colors[si], value: fmt.full(s.values[i]), name: s.name })), gx + gw / 2, y(Math.max(...cfg.series.slice(0, k).map(s => s.values[i]))));
        };
        const hide = () => { svg.classList.remove("is-hovering"); g.classList.remove("is-active"); tip.hide(); };
        g.addEventListener("pointerenter", show); g.addEventListener("pointerleave", hide);
        g.addEventListener("focus", show); g.addEventListener("blur", hide);
        svg.appendChild(g); groups.push(g);
        if (i % every === 0 || i === n - 1) { const tx = sv("text", { class: "ion-chart__tick", x: gx + gw / 2, y: H - 8, "text-anchor": "middle" }); tx.textContent = label; svg.appendChild(tx); }
      });
      svg.appendChild(sv("line", { class: "ion-chart__baseline", x1: M.l, x2: W - M.r, y1: y(0), y2: y(0) }));
      plot.insertBefore(svg, plot.firstChild);
      if (!animated && !reduced) {
        svg.classList.add("is-pre");
        whenVisible(plot, () => { animated = true; requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove("is-pre"))); });
      }
    }
    new ResizeObserver(() => render()).observe(plot);
    onTheme(() => { colors = palette(cfg); toolbar.querySelectorAll(".ion-chart__key").forEach((k, i) => { k.style.background = colors[i % colors.length]; }); render(); });
  }

  /* ---------- init ---------------------------------------------------------- */
  const TYPES = { donut, line: lineChart, bar: barChart };
  function init(root = document) {
    root.querySelectorAll("[data-chart]").forEach(host => {
      if (host.dataset.chartReady) return;
      const fn = TYPES[host.dataset.chart]; if (!fn) return;
      host.dataset.chartReady = "1"; host.classList.add("ion-chart");
      try { fn(host, readConfig(host)); } catch (err) { console.error("[Ion chart]", err); }
    });
  }
  window.Ion = window.Ion || {};
  window.Ion.charts = { init, palettes: PALETTES };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init()); else init();
})();
