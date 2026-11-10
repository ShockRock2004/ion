/* ==========================================================================
   Ion: ion-calendar.js (vanilla, no dependencies)
     • Day picker   month caption opens a year/month browser
     • Calendar     preset sidebar + range selection
   Markup
     <div data-calendar data-mode="single" data-year-view data-min="1980-07" data-max="2030-07"></div>
     <div data-calendar data-mode="range" data-presets data-disable-future></div>
   Options (data-*)
     mode          single | range                     (default single)
     value         2026-11-10 | 2026-11-04..2026-11-10 | none   (default: today | last 7 days with presets)
     min / max     YYYY-MM or YYYY-MM-DD bounds; days outside are disabled, nav stops there
     disable-future   disable days after today
     year-view     caption becomes a button that opens the year/month browser
     presets       range presets sidebar (Today … Last year)
     week-start    0 (Sun, default) … 6
     name          adds hidden <input>s for forms (name / name_from + name_to)
     bare          no own border/padding (use inside a .ion-box)
     readout       "false" hides the live selection line under the calendar
   Event: bubbling "calendarchange" → e.detail = { date } or { from, to } (Date objects)
   Popover field: wrap in <div data-datefield> … see snippets/date-field.html.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- dates -------------------------------------------------------- */
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
  const firstOfMonth = d => new Date(d.getFullYear(), d.getMonth(), 1);
  const lastOfMonth = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const same = (a, b) => !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parse = (s, end) => {
    if (!s) return null;
    const p = s.trim().split("-").map(Number);
    if (p.length === 2) return end ? new Date(p[0], p[1], 0) : new Date(p[0], p[1] - 1, 1);
    return new Date(p[0], p[1] - 1, p[2]);
  };
  const daysBetween = (a, b) => Math.round((day(b) - day(a)) / 864e5);

  const fmt = {
    caption: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }),
    weekday: new Intl.DateTimeFormat("en-US", { weekday: "short" }),
    weekdayLong: new Intl.DateTimeFormat("en-US", { weekday: "long" }),
    monthShort: new Intl.DateTimeFormat("en-US", { month: "short" }),
    full: new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
    short: new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }),
    md: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }),
    mdy: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
  };

  const ICON = {
    left: '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    down: '<svg class="lucide ion-calendar__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    cal: '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>'
  };

  const motion = () => window.Ion && window.Ion.motion;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  /* Presets */
  function presetList(today) {
    const y = today.getFullYear(), m = today.getMonth();
    return [
      ["Today", today, today],
      ["Yesterday", addDays(today, -1), addDays(today, -1)],
      ["Last 7 days", addDays(today, -6), today],
      ["Last 30 days", addDays(today, -29), today],
      ["Month to date", new Date(y, m, 1), today],
      ["Last month", new Date(y, m - 1, 1), new Date(y, m, 0)],
      ["Year to date", new Date(y, 0, 1), today],
      ["Last year", new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)]
    ].map(([label, from, to]) => ({ label, from, to }));
  }

  /* Range rules (min = 0): first click = one-day range; clicking an end
     collapses to that day; before `from` moves the start; after `from` moves the end. */
  function addToRange(d, r) {
    if (!r || !r.from) return { from: d, to: d };
    const { from, to } = r;
    if (!to) return d < from ? { from: d, to: from } : { from, to: d };
    if (same(from, d) && same(to, d)) return r;
    if (same(from, d) || same(to, d)) return { from: d, to: d };
    if (d < from) return { from: d, to };
    return { from, to: d };
  }

  function calendar(host) {
    const o = host.dataset;
    const mode = o.mode === "range" ? "range" : "single";
    const today = day(new Date());
    const weekStart = parseInt(o.weekStart || "0", 10);
    const min = parse(o.min), max = o.max ? parse(o.max, true) : null;
    const disableFuture = "disableFuture" in o;
    const hasPresets = mode === "range" && "presets" in o;
    const hasYearView = "yearView" in o;
    const presets = hasPresets ? presetList(today) : [];

    // state
    let selected = null, range = null;
    if (mode === "single") selected = o.value === "none" ? null : o.value ? parse(o.value) : today;
    else if (o.value && o.value.includes("..")) { const [a, b] = o.value.split(".."); range = { from: parse(a), to: parse(b) }; }
    else range = o.value === "none" ? null : hasPresets ? { from: presets[2].from, to: presets[2].to } : null;
    let month = firstOfMonth(mode === "single" ? (selected || today) : (range ? range.to : today));
    let focusDate = null, yearView = false, shownMonth = null;

    const isDisabled = d => (min && d < day(min)) || (max && d > day(max)) || (disableFuture && d > today);
    const canPrev = () => !min || addMonths(month, -1) >= firstOfMonth(min);
    const canNext = () => (!max || addMonths(month, 1) <= max) && (!disableFuture || addMonths(month, 1) <= today);

    // DOM shell
    host.classList.add("ion-calendar-host");
    const root = el("div", "ion-calendar ion-calendar--" + mode + (hasPresets ? " ion-calendar--presets" : "") + ("bare" in o ? " ion-calendar--bare" : "") + (hasYearView ? " ion-calendar--advanced" : ""));
    let presetBtns = [];
    if (hasPresets) {
      const aside = el("div", "ion-calendar__presets"); aside.setAttribute("role", "group"); aside.setAttribute("aria-label", "Date presets");
      presetBtns = presets.map(p => {
        const b = el("button", "ion-calendar__preset", p.label); b.type = "button";
        b.addEventListener("click", () => { range = { from: p.from, to: p.to }; month = firstOfMonth(p.to); commit(); });
        aside.appendChild(b); return b;
      });
      root.appendChild(aside);
    }
    const main = el("div", "ion-calendar__main");
    const head = el("div", "ion-calendar__head");
    const caption = hasYearView ? el("button", "ion-calendar__caption-btn") : el("div", "ion-calendar__caption");
    if (hasYearView) { caption.type = "button"; caption.setAttribute("aria-haspopup", "true"); }
    caption.setAttribute("aria-live", "polite");
    const nav = el("div", "ion-calendar__nav");
    const prev = el("button", "ion-calendar__navbtn"); prev.type = "button"; prev.innerHTML = ICON.left; prev.setAttribute("aria-label", "Go to the Previous Month");
    const next = el("button", "ion-calendar__navbtn"); next.type = "button"; next.innerHTML = ICON.right; next.setAttribute("aria-label", "Go to the Next Month");
    nav.append(prev, next); head.append(caption, nav);
    const body = el("div", "ion-calendar__body");
    const grid = el("table", "ion-calendar__grid"); grid.setAttribute("role", "grid");
    body.appendChild(grid);
    main.append(head, body); root.appendChild(main);
    host.appendChild(root);
    const readout = o.readout === "false" ? null : el("p", "ion-calendar__readout");
    if (readout) { readout.setAttribute("role", "status"); readout.setAttribute("aria-live", "polite"); host.appendChild(readout); }
    let inputs = [];
    if (o.name) {
      const names = mode === "single" ? [o.name] : [o.name + "_from", o.name + "_to"];
      inputs = names.map(n => { const i = el("input"); i.type = "hidden"; i.name = n; host.appendChild(i); return i; });
    }

    const m = motion();
    if (m) {
      m.hoverPill(body, ".ion-calendar__daybtn", "ion-motion--hover");                    /* hover glides between days */
      if (mode === "single") m.track(body, "td[data-selected] > .ion-calendar__daybtn", "ion-motion--day"); /* selection glides */
      if (hasPresets) {
        const aside = root.querySelector(".ion-calendar__presets");
        m.track(aside, '.ion-calendar__preset[aria-pressed="true"]', "ion-motion--preset");
        m.hoverPill(aside, ".ion-calendar__preset", "ion-motion--hover");
      }
    }
    prev.addEventListener("click", () => { if (canPrev()) { month = addMonths(month, -1); render(); } });
    next.addEventListener("click", () => { if (canNext()) { month = addMonths(month, 1); render(); } });
    if (hasYearView) caption.addEventListener("click", () => { yearView = !yearView; render(); });

    function commit(silent) {
      render();
      if (inputs.length) { if (mode === "single") inputs[0].value = selected ? iso(selected) : ""; else { inputs[0].value = range ? iso(range.from) : ""; inputs[1].value = range && range.to ? iso(range.to) : ""; } }
      if (!silent) host.dispatchEvent(new CustomEvent("calendarchange", { bubbles: true, detail: mode === "single" ? { date: selected } : { from: range && range.from, to: range && range.to } }));
    }

    function select(d) {
      if (isDisabled(d)) return;
      if (mode === "single") selected = d; else range = addToRange(d, range);
      focusDate = d;
      if (!sameMonth(d, month)) month = firstOfMonth(d);
      commit();
    }

    function render() {
      caption.innerHTML = "";
      caption.append(document.createTextNode(fmt.caption.format(month)));
      if (hasYearView) { caption.insertAdjacentHTML("beforeend", ICON.down); caption.dataset.state = yearView ? "open" : "closed"; caption.setAttribute("aria-expanded", String(yearView)); }
      prev.disabled = !canPrev(); next.disabled = !canNext();
      renderGrid();
      renderYearView();
      if (presetBtns.length) presets.forEach((p, i) => presetBtns[i].setAttribute("aria-pressed", String(!!range && same(range.from, p.from) && same(range.to, p.to))));
      if (readout) {
        if (mode === "single") readout.textContent = selected ? fmt.short.format(selected) : "No date selected";
        else if (range && range.from) {
          const to = range.to || range.from, n = daysBetween(range.from, to) + 1;
          readout.textContent = same(range.from, to) ? `${fmt.mdy.format(range.from)} · 1 day`
            : `${range.from.getFullYear() === to.getFullYear() ? fmt.md.format(range.from) : fmt.mdy.format(range.from)} – ${fmt.mdy.format(to)} · ${n} days`;
        } else readout.textContent = "No range selected";
      }
    }

    function renderGrid() {
      const hadFocus = grid.contains(document.activeElement);
      grid.textContent = "";
      const thead = el("thead"), hr = el("tr");
      for (let i = 0; i < 7; i++) {
        const wd = addDays(new Date(2023, 0, 1), (weekStart + i) % 7); // 2023-01-01 is a Sunday
        const th = el("th", "ion-calendar__weekday", fmt.weekday.format(wd).slice(0, 2)); th.scope = "col"; th.setAttribute("aria-label", fmt.weekdayLong.format(wd));
        hr.appendChild(th);
      }
      thead.appendChild(hr); grid.appendChild(thead);
      const tbody = el("tbody");
      const first = firstOfMonth(month), last = lastOfMonth(month);
      let cur = addDays(first, -((first.getDay() - weekStart + 7) % 7));
      const end = addDays(last, (weekStart + 6 - last.getDay() + 7) % 7);
      // roving tabindex target
      const inMonth = d => d && sameMonth(d, month) && !isDisabled(d);
      const sel = mode === "single" ? selected : range && range.from;
      const tabTarget = inMonth(focusDate) ? focusDate : inMonth(sel) ? sel : inMonth(today) ? today : (() => { let d = first; while (d <= last && isDisabled(d)) d = addDays(d, 1); return d; })();
      let row;
      while (cur <= end) {
        if ((cur.getDay() - weekStart + 7) % 7 === 0) { row = el("tr"); tbody.appendChild(row); }
        const d = cur, td = el("td", "ion-calendar__day"); td.setAttribute("role", "gridcell");
        const outside = !sameMonth(d, month), disabled = isDisabled(d);
        let isSel = false, rs = false, re = false, rm = false;
        if (mode === "single") isSel = same(d, selected);
        else if (range && range.from) {
          const to = range.to || range.from;
          if (d >= day(range.from) && d <= day(to)) { isSel = true; rs = same(d, range.from); re = same(d, to); rm = !rs && !re; }
        }
        const b = el("button", "ion-calendar__daybtn", String(d.getDate())); b.type = "button";
        b.tabIndex = same(d, tabTarget) ? 0 : -1;
        b.setAttribute("aria-label", fmt.full.format(d) + (same(d, today) ? ", today" : "") + (isSel ? ", selected" : ""));
        b.dataset.day = iso(d);
        if (disabled) { td.dataset.disabled = ""; b.disabled = true; }
        if (outside) td.dataset.outside = "";
        if (same(d, today)) td.dataset.today = "";
        if (isSel) { td.dataset.selected = ""; td.setAttribute("aria-selected", "true"); }
        if (rs) td.classList.add("range-start"); if (re) td.classList.add("range-end"); if (rm) td.classList.add("range-middle");
        b.addEventListener("click", () => select(d));
        b.addEventListener("keydown", e => keynav(e, d));
        td.appendChild(b); row.appendChild(td);
        cur = addDays(cur, 1);
      }
      grid.appendChild(tbody);
      const key = month.getFullYear() * 12 + month.getMonth();
      if (shownMonth !== null && key !== shownMonth) {
        const dir = key > shownMonth ? 1 : -1, m = motion();
        if (m && !m.reduced() && tbody.animate) {
          const ease = "cubic-bezier(.22, 1, .36, 1)";
          tbody.animate([{ opacity: 0, transform: `translateX(${dir * 14}px)`, filter: "blur(3px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 300, easing: ease });
          caption.animate([{ opacity: 0, transform: `translateY(${dir * 4}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: ease });
        }
        if (body._track) body._track(true);   /* selected-day pill jumps with the month instead of gliding across */
        if (body._pill) body._pill.hide();
      }
      shownMonth = key;
      if (hadFocus) { const f = grid.querySelector(`[data-day="${iso(focusDate || tabTarget)}"]`) || grid.querySelector('.ion-calendar__daybtn[tabindex="0"]'); if (f) f.focus(); }
    }

    /* Keyboard: arrows ±1/±7 days, Home/End = week start/end, PageUp/Down = month (Shift = year),
       Enter/Space select (native button). Skips disabled days; clamps to min/max. */
    function keynav(e, d) {
      const k = e.key; let t = null;
      if (k === "ArrowLeft") t = addDays(d, -1); else if (k === "ArrowRight") t = addDays(d, 1);
      else if (k === "ArrowUp") t = addDays(d, -7); else if (k === "ArrowDown") t = addDays(d, 7);
      else if (k === "Home") t = addDays(d, -((d.getDay() - weekStart + 7) % 7));
      else if (k === "End") t = addDays(d, 6 - ((d.getDay() - weekStart + 7) % 7));
      else if (k === "PageUp" || k === "PageDown") { const n = (k === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1); t = new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), lastOfMonth(addMonths(d, n)).getDate())); }
      if (!t) return;
      e.preventDefault();
      const step = t < d ? -1 : 1; let guard = 0;
      while (isDisabled(t) && guard++ < 400) t = addDays(t, step);
      if (isDisabled(t)) return;
      focusDate = t;
      if (!sameMonth(t, month)) month = firstOfMonth(t);
      renderGrid(); prev.disabled = !canPrev(); next.disabled = !canNext();
      caption.firstChild.textContent = fmt.caption.format(month);
      const f = grid.querySelector(`[data-day="${iso(t)}"]`); if (f) f.focus();
    }

    /* Year view (Advanced selection): overlay with one collapsible per year, month buttons in a
       3-column grid. Opens scrolled to the shown year with its current month focused. */
    let overlay = null;
    function renderYearView() {
      if (!hasYearView) return;
      if (!yearView) { if (overlay) { overlay.remove(); overlay = null; } return; }
      if (overlay) overlay.remove();
      overlay = el("div", "ion-calendar__years");
      const scroller = el("div", "ion-calendar__years-scroll");
      const y0 = (min || new Date(today.getFullYear() - 50, 0, 1)).getFullYear(), y1 = (max || new Date(today.getFullYear() + 10, 11, 31)).getFullYear();
      let currentYearEl = null, currentBtn = null;
      for (let y = y0; y <= y1; y++) {
        const isCur = y === month.getFullYear();
        const sec = el("div", "ion-calendar__year");
        const trig = el("button", "ion-calendar__year-trigger"); trig.type = "button";
        trig.innerHTML = ICON.down; trig.append(document.createTextNode(String(y)));
        const content = el("div", "ion-calendar__year-content");
        const inner = el("div", "ion-calendar__months");
        for (let m = 0; m < 12; m++) {
          const md = new Date(y, m, 1);
          const off = (min && lastOfMonth(md) < day(min)) || (max && md > max);
          const isM = isCur && m === month.getMonth();
          const mb = el("button", "ion-calendar__month" + (isM ? " is-current" : ""), fmt.monthShort.format(md)); mb.type = "button";
          if (off) mb.disabled = true;
          if (isM) { mb.setAttribute("aria-current", "date"); currentBtn = mb; }
          mb.addEventListener("click", () => { month = md; yearView = false; render(); caption.focus(); });
          inner.appendChild(mb);
        }
        content.appendChild(inner);
        const setOpen = open => { sec.dataset.state = open ? "open" : "closed"; trig.setAttribute("aria-expanded", String(open)); content.inert = !open; };
        setOpen(isCur);
        trig.addEventListener("click", () => setOpen(sec.dataset.state !== "open"));
        sec.append(trig, content); scroller.appendChild(sec);
        if (isCur) currentYearEl = sec;
      }
      overlay.appendChild(scroller);
      overlay.addEventListener("keydown", e => { if (e.key === "Escape") { yearView = false; render(); caption.focus(); } });
      body.appendChild(overlay);
      if (currentYearEl) scroller.scrollTop = currentYearEl.offsetTop;
      setTimeout(() => currentBtn && currentBtn.focus(), 100);
    }

    commit(true);
    host.calendar = {
      get value() { return mode === "single" ? selected : range; },
      set(v) { if (mode === "single") { selected = day(v); month = firstOfMonth(selected); } else { range = { from: day(v.from), to: day(v.to || v.from) }; month = firstOfMonth(range.to); } commit(); }
    };
  }

  /* Popover date field: <div data-datefield><button class="ion-datefield__trigger">…</button>
     <div class="ion-datefield__pop" hidden><div data-calendar …></div></div></div>
     Single mode closes on pick; range closes once both ends differ. Esc / outside click close. */
  function datefield(wrap) {
    const trig = wrap.querySelector(".ion-datefield__trigger"), pop = wrap.querySelector(".ion-datefield__pop"), host = pop.querySelector("[data-calendar]");
    const label = trig.querySelector(".ion-datefield__value") || trig;
    if (!trig.querySelector("svg")) trig.insertAdjacentHTML("afterbegin", ICON.cal);
    trig.setAttribute("aria-haspopup", "dialog"); trig.setAttribute("aria-expanded", "false");
    pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Choose date");
    const placeholder = label.textContent;
    const show = v => {
      if (!v) { label.textContent = placeholder; trig.classList.add("is-empty"); return; }
      trig.classList.remove("is-empty");
      label.textContent = v instanceof Date ? fmt.mdy.format(v) : (v.from ? `${fmt.mdy.format(v.from)} – ${fmt.mdy.format(v.to || v.from)}` : placeholder);
    };
    let closeTimer = 0;
    const open = () => {
      clearTimeout(closeTimer);
      pop.hidden = false; trig.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => pop.classList.add("is-open"));            /* fade / unblur / rise in */
      const f = pop.querySelector('.ion-calendar__daybtn[tabindex="0"]'); if (f) f.focus({ preventScroll: true });
    };
    const close = focus => {
      pop.classList.remove("is-open"); trig.setAttribute("aria-expanded", "false");
      closeTimer = setTimeout(() => { if (!pop.classList.contains("is-open")) pop.hidden = true; }, 260);
      if (focus) trig.focus();
    };
    trig.addEventListener("click", () => (pop.classList.contains("is-open") ? close() : open()));
    host.addEventListener("calendarchange", e => {
      const d = e.detail; show(d.date || d);
      if (motion()) motion().enter(label, 4);
      if (d.date || (d.from && d.to && !same(d.from, d.to))) close(true);
    });
    pop.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); close(true); } });
    document.addEventListener("pointerdown", e => { if (pop.classList.contains("is-open") && !wrap.contains(e.target)) close(false); });
    if (host.calendar) show(host.calendar.value);
  }

  function init(root = document) {
    root.querySelectorAll("[data-calendar]").forEach(h => { if (h.dataset.calendarReady) return; h.dataset.calendarReady = "1"; calendar(h); });
    root.querySelectorAll("[data-datefield]").forEach(w => { if (w.dataset.datefieldReady) return; w.dataset.datefieldReady = "1"; datefield(w); });
  }
  window.Ion = window.Ion || {};
  window.Ion.calendar = { init };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init()); else init();
})();
