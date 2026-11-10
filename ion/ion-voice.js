/* ==========================================================================
   Ion: ion-voice.js (vanilla, no dependencies)
     [data-recorder]     Audio recorder (mic → pill with live level bars + timer)
     [data-waveform]     Waveform visualizer (static mirrored bars or scrolling history)
     [data-voice-picker] Voice picker (searchable combobox, animated orb per voice)
     [data-tracks]       Audio track chooser (track list + player)
   Only one thing plays at a time across all of them (shared audio focus).
   Load after ion.js:  <script src="ion/ion-voice.js"></script>   Re-init: Ion.voice.init(root)
   ========================================================================== */
(function () {
  "use strict";
  const motion = () => window.Ion && window.Ion.motion;
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const readConfig = host => { const s = host.querySelector('script[type="application/json"]'); return s ? JSON.parse(s.textContent) : {}; };
  const svg = d => '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  const ICON = {
    mic: svg('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>'),
    play: svg('<polygon points="6 3 20 12 6 21 6 3"/>'),
    pause: svg('<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>'),
    chevrons: svg('<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
    search: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    settings: svg('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>')
  };
  const clock = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const timer = s => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");

  /* Shared audio focus: starting one source pauses the previous one */
  const Focus = { current: null, claim(stopFn) { if (this.current && this.current !== stopFn) this.current(); this.current = stopFn; }, release(stopFn) { if (this.current === stopFn) this.current = null; } };
  let sharedCtx = null;
  const audioCtx = () => sharedCtx || (sharedCtx = new (window.AudioContext || window.webkitAudioContext)());

  /* ======================================================================
     WAVEFORM
     <div data-waveform data-mode="static|scrolling" data-height="80" data-source="#recorder-id"></div>
     API: el.waveform.listen(MediaStream | AnalyserNode | undefined = own mic), .stop(), .process(bool), .mode(m)
     ====================================================================== */
  function waveform(host) {
    const o = host.dataset;
    const opt = { mode: o.mode || "static", bw: +(o.barWidth || 3), gap: +(o.barGap || 2), r: +(o.barRadius || 1.5), h: +(o.height || 64), sens: +(o.sensitivity || 1),
      hist: +(o.history || 60), rate: +(o.rate || 30), fade: o.fade !== "false", fadeW: +(o.fadeWidth || 24) };
    host.classList.add("ion-waveform"); host.style.height = opt.h + "px"; host.setAttribute("role", "img");
    const idle = el("div", "ion-waveform__idle"), canvas = el("canvas"); canvas.setAttribute("aria-hidden", "true");
    host.append(idle, canvas);
    const g = canvas.getContext("2d");
    let analyser = null, own = null, active = false, processing = false, raf = 0, lastUpd = 0, W = 0, H = 0, grad = null, gradW = 0;
    let staticBars = [], hist = [], lastActive = [], pt = 0, transition = 0, fading = 0, color = "#3b82f6";
    const readColor = () => { color = getComputedStyle(host).color || color; };
    readColor(); document.addEventListener("themechange", () => setTimeout(() => { readColor(); kick(); }, 0));
    new ResizeObserver(() => {
      const b = host.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = b.width; H = b.height; canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + "px"; canvas.style.height = H + "px";
      g.setTransform(dpr, 0, 0, dpr, 0, 0); grad = null; kick();
    }).observe(host);
    let lastLabel = "";
    const label = () => { /* touch the DOM only when the state actually changes */
      const l = active ? "Live audio waveform" : processing ? "Processing audio" : "Audio waveform idle";
      if (l !== lastLabel) { host.setAttribute("aria-label", l); lastLabel = l; }
      host.classList.toggle("is-idle", !active && !processing && !staticBars.length && !hist.length);
    };
    const count = () => Math.floor((W || 200) / (opt.bw + opt.gap));
    function frame(t) {
      raf = 0;
      // 1. data
      if (active && analyser && t - lastUpd > opt.rate) {
        lastUpd = t;
        const data = new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(data);
        const a = Math.floor(data.length * .05), b = Math.floor(data.length * .4), band = data.slice(a, b);
        if (opt.mode === "static") {
          const n = count(), half = Math.floor(n / 2), bars = [];
          for (let i = half - 1; i >= 0; i--) bars.push(Math.max(.05, Math.min(1, band[Math.floor(i / half * band.length)] / 255 * opt.sens)));
          for (let i = 0; i < half; i++) bars.push(Math.max(.05, Math.min(1, band[Math.floor(i / half * band.length)] / 255 * opt.sens)));
          staticBars = bars; lastActive = bars;
        } else {
          let sum = 0; for (let i = 0; i < band.length; i++) sum += band[i];
          hist.push(Math.min(1, Math.max(.05, sum / band.length / 255 * opt.sens))); lastActive = hist.slice();
          if (hist.length > opt.hist) hist.shift();
        }
      } else if (processing && !active) {
        pt += .03; transition = Math.min(1, transition + .02);
        const n = count(), bars = [];
        for (let i = 0; i < n; i++) {
          const half = n / 2, p = (i - (opt.mode === "static" ? Math.floor(half) : half)) / (opt.mode === "static" ? Math.floor(half) : half), env = 1 - Math.abs(p) * .4;
          const v = opt.mode === "static"
            ? (.2 + Math.sin(pt * 1.5 + p * 3) * .25 + Math.sin(pt * .8 - p * 2) * .2 + Math.cos(pt * 2 + p) * .15) * env
            : (.2 + Math.sin(pt * 1.5 + i * .15) * .25 + Math.sin(pt * .8 - i * .1) * .2 + Math.cos(pt * 2 + i * .05) * .15) * env;
          let out = v;
          if (lastActive.length && transition < 1) { const k = opt.mode === "static" ? Math.min(i, lastActive.length - 1) : Math.floor(i / n * lastActive.length); out = (lastActive[k] || 0) * (1 - transition) + v * transition; }
          bars.push(Math.max(.05, Math.min(1, out)));
        }
        if (opt.mode === "static") staticBars = bars; else hist = bars;
      } else if (fading > 0) {
        fading = Math.max(0, fading - .03);
        if (opt.mode === "static") staticBars = staticBars.map(v => v * (1 - (1 - fading) * .1)); else hist = hist.map(v => v * (1 - (1 - fading) * .1));
        if (fading === 0) { staticBars = []; hist = []; }
      }
      // 2. draw
      g.clearRect(0, 0, W, H);
      const step = opt.bw + opt.gap, n = Math.floor(W / step), mid = H / 2;
      g.fillStyle = color;
      if (opt.mode === "static") {
        for (let i = 0; i < n && i < staticBars.length; i++) {
          const v = staticBars[i] || .1, bh = Math.max(4, v * H * .8);
          g.globalAlpha = .4 + v * .6; g.beginPath(); g.roundRect ? g.roundRect(i * step, mid - bh / 2, opt.bw, bh, opt.r) : g.rect(i * step, mid - bh / 2, opt.bw, bh); g.fill();
        }
      } else {
        for (let i = 0; i < n && i < hist.length; i++) {
          const v = hist[hist.length - 1 - i] || .1, bh = Math.max(4, v * H * .8);
          g.globalAlpha = .4 + v * .6; g.beginPath(); g.roundRect ? g.roundRect(W - (i + 1) * step, mid - bh / 2, opt.bw, bh, opt.r) : g.rect(W - (i + 1) * step, mid - bh / 2, opt.bw, bh); g.fill();
        }
      }
      if (opt.fade && opt.fadeW > 0 && W > 0) { /* fade the edges by erasing with a gradient */
        if (!grad || gradW !== W) { const s = Math.min(.3, opt.fadeW / W); grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(s, "rgba(255,255,255,0)"); grad.addColorStop(1 - s, "rgba(255,255,255,0)"); grad.addColorStop(1, "rgba(255,255,255,1)"); gradW = W; }
        g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; g.fillStyle = grad; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
      }
      g.globalAlpha = 1;
      label();
      if (active || processing || fading > 0) raf = requestAnimationFrame(frame); /* idle → loop stops (perf) */
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    async function listen(src) {
      stop(true); processing = false;
      try {
        if (src && src.getByteFrequencyData) analyser = src;
        else {
          let stream = src;
          if (!stream) { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); own = stream; }
          const ctx = audioCtx(); if (ctx.state === "suspended") await ctx.resume();
          analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = .8;
          ctx.createMediaStreamSource(stream).connect(analyser);
        }
        active = true; hist = []; kick();
      } catch (e) { host.dispatchEvent(new CustomEvent("waveformerror", { bubbles: true, detail: e })); process(true); }
    }
    function stop(silent) {
      if (own) { own.getTracks().forEach(t => t.stop()); own = null; }
      analyser = null;
      if (active && !silent) { active = false; fading = 1; kick(); } else active = false;
    }
    function process(on) { processing = on; if (on) { active = false; pt = 0; transition = 0; } else fading = 1; kick(); }
    host.waveform = { listen, stop: () => stop(false), process, mode: m => { opt.mode = m; staticBars = []; hist = []; kick(); } };
    label(); kick();
    if (o.source) document.addEventListener("recordstart", e => { if (e.target.matches(o.source)) listen(e.detail.analyser || e.detail.stream); });
    if (o.source) document.addEventListener("recordstop", e => { if (e.target.matches(o.source)) stop(false); });
  }

  /* ======================================================================
     RECORDER (pill, rotating stop square, 12 bars, mm:ss)
     Records real audio (MediaRecorder); bars follow the mic level. Falls back to
     simulated bars when the mic is unavailable or data-demo is set.
     <button data-recorder data-max="120"></button>
     Events: recordstart {stream, analyser} · recordstop {blob, url, duration, mimeType} · recorderror
     ====================================================================== */
  function recorder(btn) {
    const o = btn.dataset;
    btn.type = "button"; btn.classList.add("ion-rec");
    btn.setAttribute("aria-pressed", "false"); btn.setAttribute("aria-label", "Start recording");
    let bars = "";
    for (let i = 0; i < 12; i++) bars += '<span class="ion-rec__bar" style="--i:' + i + ';--a:' + (3 + Math.random() * 10).toFixed(1) + ';--b:' + (3 + Math.random() * 5).toFixed(1) + '"></span>';
    btn.innerHTML = '<span class="ion-rec__icon">' + ICON.mic + '<span class="ion-rec__stop"></span></span><span class="ion-rec__extra"><span class="ion-rec__inner"><span class="ion-rec__bars">' + bars + '</span><span class="ion-rec__time">00:00</span></span></span><span class="ion-sr-only" aria-live="polite"></span>';
    const time = btn.querySelector(".ion-rec__time"), barEls = [...btn.querySelectorAll(".ion-rec__bar")], live = btn.querySelector(".ion-sr-only");
    let on = false, secs = 0, tick = 0, stream = null, mr = null, chunks = [], analyser = null, raf = 0, startedAt = 0;
    const stopFocus = () => { if (on) toggle(); };
    function levels() {
      raf = 0; if (!on || !analyser) return;
      const d = new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(d);
      const band = d.slice(2, Math.floor(d.length * .45)), per = Math.max(1, Math.floor(band.length / 12));
      barEls.forEach((b, i) => { let s = 0; for (let k = 0; k < per; k++) s += band[i * per + k] || 0; b.style.transform = "scaleY(" + Math.max(.14, Math.min(1, s / per / 200)).toFixed(3) + ")"; });
      raf = requestAnimationFrame(levels);
    }
    async function start() {
      on = true; secs = 0; time.textContent = "00:00"; btn.classList.add("is-recording"); btn.setAttribute("aria-pressed", "true"); btn.setAttribute("aria-label", "Stop recording");
      Focus.claim(stopFocus);
      /* the clock starts when audio is actually being captured, not while the permission prompt is open */
      const clockOn = () => { if (!on || tick) return; startedAt = performance.now(); tick = setInterval(() => { secs++; time.textContent = timer(secs); if (o.max && secs >= +o.max) toggle(); }, 1000); };
      if ("demo" in o || !navigator.mediaDevices || !window.MediaRecorder) { btn.classList.add("is-demo"); live.textContent = "Recording (demo)"; clockOn(); btn.dispatchEvent(new CustomEvent("recordstart", { bubbles: true, detail: {} })); return; }
      live.textContent = "Waiting for microphone";
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (!on) { stream.getTracks().forEach(t => t.stop()); return; }
        const ctx = audioCtx(); if (ctx.state === "suspended") await ctx.resume();
        analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = .8;
        ctx.createMediaStreamSource(stream).connect(analyser);
        chunks = []; mr = new MediaRecorder(stream);
        mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        mr.start(); clockOn();
        live.textContent = "Recording";
        if (!reduced()) levels();
        btn.dispatchEvent(new CustomEvent("recordstart", { bubbles: true, detail: { stream, analyser } }));
      } catch (err) {
        if (!on) return;
        btn.classList.add("is-demo"); btn.title = "Microphone unavailable: showing a simulated recording"; clockOn();
        live.textContent = "Microphone unavailable"; btn.dispatchEvent(new CustomEvent("recorderror", { bubbles: true, detail: err }));
      }
    }
    function finish() {
      const duration = startedAt ? (performance.now() - startedAt) / 1000 : 0; startedAt = 0;
      const done = blob => btn.dispatchEvent(new CustomEvent("recordstop", { bubbles: true, detail: blob ? { blob, url: URL.createObjectURL(blob), duration, mimeType: blob.type } : { duration } }));
      const rec = mr, got = chunks; /* mr/chunks are reset below, before onstop fires */
      if (rec && rec.state !== "inactive") { rec.onstop = () => done(new Blob(got, { type: rec.mimeType || "audio/webm" })); rec.stop(); } else done(null);
      if (stream) stream.getTracks().forEach(t => t.stop());
      stream = null; mr = null; analyser = null;
    }
    function toggle() {
      if (!on) { start(); return; }
      on = false; clearInterval(tick); tick = 0; cancelAnimationFrame(raf); raf = 0;
      barEls.forEach(b => { b.style.transform = ""; });
      btn.classList.remove("is-recording", "is-demo"); btn.setAttribute("aria-pressed", "false"); btn.setAttribute("aria-label", "Start recording");
      live.textContent = "Recording stopped"; Focus.release(stopFocus); finish();
    }
    btn.addEventListener("click", toggle);
    btn.recorder = { toggle, get recording() { return on; } };
  }

  /* ======================================================================
     ORB: CSS gradient sphere, colors per voice.
     ====================================================================== */
  const ORB_COLORS = [["#38bdf8", "#2563eb"], ["#5eead4", "#0e7490"], ["#a5b4fc", "#3b82f6"], ["#e2e8f0", "#64748b"], ["#7dd3fc", "#0d9488"], ["#93c5fd", "#1e40af"]];
  function orb(seed, size) {
    let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const [a, b] = ORB_COLORS[h % ORB_COLORS.length];
    const o = el("span", "ion-orb"); o.style.setProperty("--orb-a", a); o.style.setProperty("--orb-b", b);
    o.style.setProperty("--orb-spin", (6 + (h % 5)) + "s"); if (size) o.style.setProperty("--orb-size", size + "px");
    o.setAttribute("aria-hidden", "true"); return o;
  }

  /* ======================================================================
     VOICE PICKER (combobox + search + previews)
     <div data-voice-picker data-name="voice"><script type="application/json">
       { "voices": [{ "id":"nova", "name":"Nova", "labels": {"accent":"american","gender":"female","age":"young"},
                     "sample": "Hi, I'm Nova.", "speech": {"pitch": 1.1, "rate": 1, "lang": "en-US"} }],
         "value": "nova", "placeholder": "Select a voice…", "keepOpen": false }</script></div>
     Previews: "previewUrl" (an audio file) wins; otherwise the browser speaks "sample"
     (Web Speech API, no files) with that voice's pitch/rate/lang.
     Keyboard: type to search, ↑/↓ move, Enter select, Esc close. Event: voicechange {id, voice}
     ====================================================================== */
  function voicePicker(host) {
    const cfg = readConfig(host), voices = cfg.voices || [];
    let value = cfg.value || null, open = false, activeIdx = -1, playingId = null, closeTimer = 0;
    host.classList.add("ion-vpick");
    const uid = "vp" + Math.random().toString(36).slice(2, 7);
    const trig = el("button", "ion-vpick__trigger"); trig.type = "button"; trig.setAttribute("role", "combobox"); trig.setAttribute("aria-haspopup", "listbox"); trig.setAttribute("aria-expanded", "false"); trig.setAttribute("aria-controls", uid + "-list");
    const pop = el("div", "ion-vpick__pop"); pop.hidden = true;
    const sWrap = el("div", "ion-vpick__searchwrap"); sWrap.innerHTML = ICON.search;
    const search = el("input", "ion-vpick__search"); search.type = "text"; search.placeholder = cfg.searchPlaceholder || "Search voices…"; search.setAttribute("aria-label", "Search voices"); search.setAttribute("aria-controls", uid + "-list"); search.setAttribute("autocomplete", "off");
    sWrap.appendChild(search);
    const list = el("ul", "ion-vpick__list"); list.id = uid + "-list"; list.setAttribute("role", "listbox"); list.setAttribute("aria-label", "Voices");
    const empty = el("p", "ion-vpick__empty", "No voice found."); empty.hidden = true;
    pop.append(sWrap, list, empty);
    host.append(trig, pop);
    if (cfg.name || host.dataset.name) { const inp = el("input"); inp.type = "hidden"; inp.name = cfg.name || host.dataset.name; host.appendChild(inp); host._input = inp; }
    const audio = new Audio(); audio.preload = "none";
    const synth = window.speechSynthesis;
    const stopPreview = () => { audio.pause(); if (synth) synth.cancel(); playingId = null; paintPlaying(); };
    const canPreview = v => !!(v.previewUrl || (synth && window.SpeechSynthesisUtterance));
    function speak(v) {
      const sp = v.speech || {}, u = new SpeechSynthesisUtterance(v.sample || "Hi, I'm " + v.name + ". This is how I sound.");
      u.lang = sp.lang || "en-US"; u.pitch = sp.pitch != null ? sp.pitch : 1; u.rate = sp.rate != null ? sp.rate : 1;
      const pool = synth.getVoices().filter(x => x.lang && x.lang.slice(0, 2) === u.lang.slice(0, 2));
      if (pool.length) { let h = 0; for (const ch of String(v.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; u.voice = pool[(sp.voice != null ? sp.voice : h) % pool.length]; }
      u.onend = u.onerror = () => { if (playingId === v.id) { playingId = null; paintPlaying(); Focus.release(stopPreview); } };
      synth.cancel(); synth.speak(u);
    }
    audio.addEventListener("ended", () => { playingId = null; paintPlaying(); Focus.release(stopPreview); });
    audio.addEventListener("error", () => { if (playingId) { const it = list.querySelector('[data-id="' + CSS.escape(playingId) + '"]'); if (it) it.classList.add("is-error"); } playingId = null; paintPlaying(); });
    const meta = v => { const l = v.labels || {}; return [l.accent, l.gender, l.age && String(l.age).replace(/_/g, " ")].filter(Boolean); };
    const items = voices.map((v, i) => {
      const li = el("li", "ion-vpick__item"); li.id = uid + "-o" + i; li.setAttribute("role", "option"); li.dataset.id = v.id;
      const ow = el("span", "ion-vpick__orbwrap"); ow.appendChild(orb(v.id, 32));
      if (canPreview(v)) {
        const pb = el("button", "ion-vpick__preview"); pb.type = "button"; pb.tabIndex = -1; pb.setAttribute("aria-label", "Preview " + v.name); pb.innerHTML = ICON.play + ICON.pause;
        pb.addEventListener("click", e => { e.stopPropagation(); togglePreview(v); });
        ow.appendChild(pb);
      }
      const m = el("span", "ion-vpick__meta"); m.appendChild(el("span", "ion-vpick__name", v.name));
      const tags = meta(v); if (tags.length) { const t = el("span", "ion-vpick__labels"); tags.forEach((x, k) => { if (k) t.appendChild(el("span", "ion-vpick__dot", "·")); t.appendChild(el("span", null, x)); }); m.appendChild(t); }
      const ck = el("span", "ion-vpick__check"); ck.innerHTML = ICON.check;
      li.append(ow, m, ck);
      li.addEventListener("click", () => choose(v));
      li.addEventListener("pointermove", () => setActive(i, true));
      list.appendChild(li); return li;
    });
    const pill = motion() ? motion().hoverPill(list, ".ion-vpick__item") : null;
    function togglePreview(v) {
      if (playingId === v.id) { stopPreview(); Focus.release(stopPreview); return; }
      Focus.claim(stopPreview);
      playingId = v.id; paintPlaying();
      if (!v.previewUrl) { speak(v); return; }
      audio.src = v.previewUrl;
      audio.play().catch(() => { playingId = null; paintPlaying(); });
    }
    function paintPlaying() { items.forEach((li, i) => { const on = voices[i].id === playingId; li.classList.toggle("is-playing", on); const o2 = li.querySelector(".ion-orb"); if (o2) o2.classList.toggle("is-talking", on); const pb = li.querySelector(".ion-vpick__preview"); if (pb) pb.setAttribute("aria-label", (on ? "Stop preview of " : "Preview ") + voices[i].name); }); }
    function renderTrigger() {
      trig.innerHTML = "";
      const v = voices.find(x => x.id === value);
      if (v) { const w = el("span", "ion-vpick__current"); w.appendChild(orb(v.id, 24)); w.appendChild(el("span", "ion-vpick__name", v.name)); trig.appendChild(w); }
      else trig.appendChild(el("span", "ion-vpick__placeholder", cfg.placeholder || "Select a voice…"));
      trig.insertAdjacentHTML("beforeend", ICON.chevrons);
      items.forEach((li, i) => li.setAttribute("aria-selected", String(voices[i].id === value)));
      if (host._input) host._input.value = value || "";
    }
    function visible() { return items.filter(li => !li.hidden); }
    function setActive(i, fromPointer) {
      activeIdx = i; const li = items[i];
      items.forEach(x => x.classList.toggle("is-active", x === li));
      if (li) { search.setAttribute("aria-activedescendant", li.id); if (!fromPointer) { li.scrollIntoView({ block: "nearest" }); if (pill) pill.to(li); } }
    }
    function filter() {
      const q = search.value.trim().toLowerCase();
      items.forEach((li, i) => { const v = voices[i]; li.hidden = !!q && ![v.name, ...meta(v), v.description || ""].join(" ").toLowerCase().includes(q); });
      empty.hidden = visible().length > 0;
      const first = visible()[0]; if (first) setActive(items.indexOf(first)); else if (pill) pill.hide();
    }
    function choose(v) {
      value = v.id; renderTrigger();
      if (motion()) { const n = trig.querySelector(".ion-vpick__current"); if (n) motion().enter(n, 4); }
      host.dispatchEvent(new CustomEvent("voicechange", { bubbles: true, detail: { id: v.id, voice: v } }));
      if (!cfg.keepOpen) close(true);
    }
    function openPop() {
      clearTimeout(closeTimer); open = true; pop.hidden = false; trig.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => pop.classList.add("is-open"));
      search.value = ""; filter();
      const sel = items.findIndex(li => li.getAttribute("aria-selected") === "true"); if (sel >= 0) setActive(sel);
      search.focus({ preventScroll: true });
    }
    function close(focus) {
      open = false; pop.classList.remove("is-open"); trig.setAttribute("aria-expanded", "false");
      closeTimer = setTimeout(() => { if (!open) pop.hidden = true; }, 220);
      if (focus) trig.focus();
    }
    trig.addEventListener("click", () => (open ? close() : openPop()));
    trig.addEventListener("keydown", e => { if ((e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") && !open) { e.preventDefault(); openPop(); } });
    search.addEventListener("input", filter);
    search.addEventListener("keydown", e => {
      const vis = visible(), pos = vis.indexOf(items[activeIdx]);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!vis.length) return; const n = vis[(pos + (e.key === "ArrowDown" ? 1 : -1) + vis.length) % vis.length]; setActive(items.indexOf(n)); }
      else if (e.key === "Enter") { e.preventDefault(); if (items[activeIdx] && !items[activeIdx].hidden) choose(voices[activeIdx]); }
      else if (e.key === "Escape") { e.preventDefault(); close(true); }
      else if (e.key === "Tab") close(false);
    });
    document.addEventListener("pointerdown", e => { if (open && !host.contains(e.target)) close(false); });
    renderTrigger();
    host.voicePicker = { get value() { return value; }, set(id) { const v = voices.find(x => x.id === id); if (v) choose(v); }, open: openPop, close };
  }

  /* ======================================================================
     TRACK CHOOSER (list + player). Tracks: { "title": "…", "src": "…mp3" } or
     { "title": "…", "synth": { "chords": [[220,277,330],…], "seconds": 32, "wave": "triangle" } }
     (synth tracks are rendered in the browser on demand; no audio files needed).
     Settings (gear): speed + loop. Ends → next track. API: el.tracks.add({title, src}), .select(i), .play(), .pause()
     Events: trackchange {index, track} · trackplay · trackpause
     ====================================================================== */
  function renderSynth(spec) {
    const sr = 22050, secs = spec.seconds || 30, n = Math.floor(sr * secs);
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new Off(1, n, sr), master = ctx.createGain(); master.gain.value = .22; master.connect(ctx.destination);
    const chords = spec.chords || [[220, 277.18, 329.63]], seg = secs / chords.length;
    chords.forEach((ch, ci) => {
      const t0 = ci * seg, t1 = t0 + seg;
      ch.forEach((f, k) => [0, 3].forEach(det => {
        const o = ctx.createOscillator(), gn = ctx.createGain();
        o.type = spec.wave || "sine"; o.frequency.value = f * (k === 0 ? .5 : 1); o.detune.value = det * (k % 2 ? 1 : -1);
        gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(.12 / ch.length, t0 + Math.min(1.5, seg / 3)); gn.gain.setValueAtTime(.12 / ch.length, t1 - Math.min(1.5, seg / 3)); gn.gain.linearRampToValueAtTime(0, t1);
        o.connect(gn); gn.connect(master); o.start(t0); o.stop(t1);
      }));
    });
    return ctx.startRendering().then(buf => {
      const data = buf.getChannelData(0), len = data.length, out = new DataView(new ArrayBuffer(44 + len * 2));
      const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
      w(0, "RIFF"); out.setUint32(4, 36 + len * 2, true); w(8, "WAVE"); w(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
      out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, "data"); out.setUint32(40, len * 2, true);
      for (let i = 0; i < len; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
      return URL.createObjectURL(new Blob([out], { type: "audio/wav" }));
    });
  }
  function trackChooser(host) {
    const cfg = readConfig(host), tracks = (cfg.tracks || []).slice();
    let index = Math.min(cfg.current || 0, Math.max(0, tracks.length - 1)), seeking = false;
    host.classList.add("ion-tracks");
    const uid = "tr" + Math.random().toString(36).slice(2, 7);
    const list = el("ol", "ion-tracks__list"); list.setAttribute("role", "listbox"); list.setAttribute("aria-label", cfg.label || "Tracks");
    const player = el("div", "ion-tracks__player");
    const title = el("h3", "ion-tracks__title");
    const row = el("div", "ion-tracks__row");
    const playBtn = el("button", "ion-tracks__play"); playBtn.type = "button"; playBtn.innerHTML = ICON.play + ICON.pause; playBtn.setAttribute("aria-label", "Play");
    const cur = el("span", "ion-tracks__time", "0:00"), dur = el("span", "ion-tracks__time", "0:00");
    const seek = el("input", "ion-tracks__seek"); seek.type = "range"; seek.min = 0; seek.max = 1000; seek.step = 1; seek.value = 0; seek.setAttribute("aria-label", "Seek");
    const gear = el("button", "ion-tracks__gear"); gear.type = "button"; gear.innerHTML = ICON.settings; gear.setAttribute("aria-label", "Playback settings"); gear.setAttribute("aria-expanded", "false");
    const menu = el("div", "ion-tracks__menu"); menu.hidden = true; menu.setAttribute("role", "dialog"); menu.setAttribute("aria-label", "Playback settings");
    menu.innerHTML = '<span class="t-label t-muted">Speed</span><div class="ion-segmented ion-tracks__speed" role="group" aria-label="Speed">' +
      [0.75, 1, 1.25, 1.5, 2].map(s => '<button type="button" class="ion-segmented__item" data-speed="' + s + '" aria-pressed="' + (s === 1) + '">' + s + "×</button>").join("") +
      '</div><div class="ion-toggle-row" style="margin:0;justify-content:space-between"><span>Loop track</span><button class="ion-toggle" type="button" role="switch" aria-checked="false" aria-label="Loop track"><div class="ion-toggle__track"></div><div class="ion-toggle__knob"></div></button></div>';
    const gearWrap = el("div", "ion-tracks__gearwrap"); gearWrap.append(gear, menu);
    row.append(playBtn, cur, seek, dur, gearWrap);
    player.append(title, row);
    host.append(list, player);
    const audio = new Audio(); audio.preload = "metadata";
    const cache = new Map();
    const stopFocus = () => audio.pause();
    function paintList() {
      list.textContent = "";
      tracks.forEach((t, i) => {
        const li = el("li"); const b = el("button", "ion-tracks__item"); b.type = "button"; b.id = uid + "-" + i;
        b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(i === index)); b.dataset.i = i;
        const num = el("span", "ion-tracks__num"); num.appendChild(el("span", "ion-tracks__n", String(i + 1)));
        const eq = el("span", "ion-tracks__eq"); eq.setAttribute("aria-hidden", "true"); eq.innerHTML = "<i></i><i></i><i></i>"; num.appendChild(eq);
        b.append(num, el("span", "ion-tracks__name", t.title));
        if (t.duration) b.appendChild(el("span", "ion-tracks__len", clock(t.duration)));
        b.addEventListener("click", () => { const was = !audio.paused; select(i); if (was || cfg.autoplay !== false) play(); });
        b.addEventListener("keydown", e => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = (i + (e.key === "ArrowDown" ? 1 : -1) + tracks.length) % tracks.length; const nb = list.querySelector('[data-i="' + n + '"]'); if (nb) nb.focus(); }
        });
        li.appendChild(b); list.appendChild(li);
      });
      paintState();
    }
    function paintState() {
      list.querySelectorAll(".ion-tracks__item").forEach(b => { const i = +b.dataset.i; b.setAttribute("aria-selected", String(i === index)); b.classList.toggle("is-playing", i === index && !audio.paused); b.tabIndex = i === index ? 0 : -1; });
      host.classList.toggle("is-playing", !audio.paused);
      playBtn.setAttribute("aria-label", audio.paused ? "Play" : "Pause");
    }
    async function srcFor(t) {
      if (t.src) return t.src;
      if (cache.has(t)) return cache.get(t);
      const p = renderSynth(t.synth || {}); cache.set(t, p); return p;
    }
    function select(i) {
      if (!tracks[i]) return;
      const changed = i !== index || !audio.src;
      index = i;
      const t = tracks[i];
      if (motion()) motion().swap(title, t.title); else title.textContent = t.title;
      if (t.duration) dur.textContent = clock(t.duration);
      cur.textContent = "0:00"; seek.value = 0; setFill(0);
      if (changed) { audio.pause(); audio.removeAttribute("src"); audio._pending = srcFor(t).then(u => { if (tracks[index] === t) { audio.src = u; audio.load(); } return u; }); }
      paintState();
      host.dispatchEvent(new CustomEvent("trackchange", { bubbles: true, detail: { index: i, track: t } }));
    }
    async function play() {
      Focus.claim(stopFocus);
      try { if (audio._pending) await audio._pending; await audio.play(); } catch (e) { /* autoplay blocked / no source */ }
    }
    const setFill = p => seek.style.setProperty("--p", (p * 100).toFixed(2) + "%");
    playBtn.addEventListener("click", () => (audio.paused ? play() : audio.pause()));
    audio.addEventListener("play", () => { paintState(); host.dispatchEvent(new CustomEvent("trackplay", { bubbles: true, detail: { index } })); });
    audio.addEventListener("pause", () => { paintState(); host.dispatchEvent(new CustomEvent("trackpause", { bubbles: true, detail: { index } })); });
    audio.addEventListener("loadedmetadata", () => { if (isFinite(audio.duration)) { dur.textContent = clock(audio.duration); if (!tracks[index].duration) tracks[index].duration = audio.duration; const len = list.querySelector('[data-i="' + index + '"] .ion-tracks__len'); if (len) len.textContent = clock(audio.duration); } });
    audio.addEventListener("timeupdate", () => { if (seeking || !audio.duration) return; const p = audio.currentTime / audio.duration; seek.value = Math.round(p * 1000); setFill(p); cur.textContent = clock(audio.currentTime); });
    audio.addEventListener("ended", () => { if (audio.loop) return; Focus.release(stopFocus); if (index < tracks.length - 1) { select(index + 1); play(); } else paintState(); });
    seek.addEventListener("input", () => { seeking = true; const p = seek.value / 1000; setFill(p); if (audio.duration) cur.textContent = clock(p * audio.duration); });
    seek.addEventListener("change", () => { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; seeking = false; });
    /* settings popover */
    const openMenu = on => { gear.setAttribute("aria-expanded", String(on)); if (on) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add("is-open")); } else { menu.classList.remove("is-open"); setTimeout(() => { if (gear.getAttribute("aria-expanded") === "false") menu.hidden = true; }, 220); } };
    gear.addEventListener("click", () => openMenu(gear.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("pointerdown", e => { if (!gearWrap.contains(e.target) && gear.getAttribute("aria-expanded") === "true") openMenu(false); });
    menu.addEventListener("keydown", e => { if (e.key === "Escape") { openMenu(false); gear.focus(); } });
    menu.querySelectorAll("[data-speed]").forEach(b => b.addEventListener("click", () => { audio.playbackRate = +b.dataset.speed; menu.querySelectorAll("[data-speed]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); }));
    menu.querySelector(".ion-toggle").addEventListener("change", e => { audio.loop = e.detail.checked; });
    if (window.Ion && window.Ion.init) window.Ion.init(menu); /* wires the toggle + gliding segmented pill */
    paintList();
    if (motion()) { motion().track(list, '.ion-tracks__item[aria-selected="true"]', "ion-motion--track"); motion().hoverPill(list, ".ion-tracks__item"); }
    if (tracks.length) select(index);
    host.tracks = {
      add(t) { tracks.push(t); paintList(); return tracks.length - 1; },
      select, play, pause: () => audio.pause(), get index() { return index; }
    };
    if (host.dataset.recordings) document.addEventListener("recordstop", e => {
      if (!e.target.matches(host.dataset.recordings) || !e.detail.url) return;
      const n = tracks.filter(t => t.recording).length + 1;
      const i = host.tracks.add({ title: "Recording " + n, src: e.detail.url, duration: e.detail.duration, recording: true });
      select(i);
    });
  }

  function init(root = document) {
    root.querySelectorAll("[data-waveform]").forEach(h => { if (!h.waveform) waveform(h); });
    root.querySelectorAll("[data-recorder]").forEach(h => { if (!h.recorder) recorder(h); });
    root.querySelectorAll("[data-voice-picker]").forEach(h => { if (!h.voicePicker) voicePicker(h); });
    root.querySelectorAll("[data-tracks]").forEach(h => { if (!h.tracks) trackChooser(h); });
  }
  window.Ion = window.Ion || {};
  window.Ion.voice = { init };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init()); else init();
})();
