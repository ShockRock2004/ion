/* ==========================================================================
   Ion: ion-ai.js (vanilla, no dependencies)
     [data-prompt]     Prompt box (attach, Search / Think / Canvas modes, voice message, send)
     [data-assistant]  Assistant (orb, composer with tools + uploads, Image / Document / Audio ideas)
   Load after ion.js:  <script src="ion/ion-ai.js"></script>   Re-init: Ion.ai.init(root)
   ========================================================================== */
(function () {
  "use strict";
  const motion = () => (window.Ion && window.Ion.motion) || { enter() {}, hoverPill: () => ({ to() {}, hide() {} }), swap: (e, t) => { e.textContent = t; } };
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svg = d => '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  const ICON = {
    x: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    file: svg('<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/>')
  };
  const timer = s => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  const fire = (host, name, detail) => host.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
  /* Grow a textarea with its content up to its CSS max-height */
  const autosize = ta => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; };

  /* ======================================================================
     PROMPT BOX
     <div class="ion-prompt" data-prompt> textarea.ion-prompt__input · .ion-prompt__tools
       (button[data-prompt-attach] + input[type=file], button.ion-prompt__mode[data-mode][data-placeholder] …)
       · button.ion-prompt__send (spans [data-ico="mic|send|stop"]) </div>
     Enter sends, Shift+Enter breaks the line. Files: attach, paste or drop on the box.
     Modes are exclusive; the active one swaps the placeholder. Empty box → the mic records a voice message.
     • Events: "promptsend" {message, files, mode, voice?: {blob, url, duration}} · "promptstop" (while busy)
     • API: el.prompt.busy(bool) · .clear() · .mode(name|null) · .value()
     ====================================================================== */
  function prompt(host) {
    const ta = host.querySelector(".ion-prompt__input");
    const send = host.querySelector(".ion-prompt__send");
    const input = host.querySelector('input[type="file"]');
    const attach = host.querySelector("[data-prompt-attach]");
    const modes = [...host.querySelectorAll(".ion-prompt__mode")];
    if (!ta || !send) return;
    const basePh = ta.getAttribute("placeholder") || "";
    let shelf = host.querySelector(".ion-prompt__files");
    if (!shelf) { shelf = el("div", "ion-prompt__files"); host.prepend(shelf); }
    shelf.hidden = true;
    /* Recording view (built here so the snippet stays short) */
    const rec = el("div", "ion-prompt__rec"); rec.hidden = true; rec.setAttribute("aria-live", "polite");
    const recTime = el("span", "ion-prompt__rec-time", "00:00");
    const bars = el("div", "ion-prompt__bars"); bars.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 32; i++) { const b = el("i"); b.style.setProperty("--i", i); b.style.setProperty("--h", (.25 + Math.random() * .75).toFixed(2)); bars.appendChild(b); }
    rec.append(recTime, bars); ta.after(rec);

    let files = [], mode = null, busy = false, recording = null;
    const state = () => {
      const s = recording ? "stop" : busy ? "busy" : (ta.value.trim() || files.length) ? "send" : "mic";
      send.dataset.state = s;
      send.setAttribute("aria-label", { stop: "Stop recording and send", busy: "Stop generating", send: "Send message", mic: "Record voice message" }[s]);
    };
    const setMode = name => {
      mode = modes.some(m => m.dataset.mode === name) ? name : null;
      let ph = basePh;
      modes.forEach(m => { const on = m.dataset.mode === mode; m.setAttribute("aria-pressed", String(on)); if (on && m.dataset.placeholder) ph = m.dataset.placeholder; });
      ta.setAttribute("placeholder", ph);
    };
    const paintFiles = () => {
      shelf.textContent = ""; shelf.hidden = !files.length;
      files.forEach((f, i) => {
        const isImg = /^image\//.test(f.type);
        const chip = el("div", "ion-prompt__file" + (isImg ? " ion-prompt__file--image" : ""));
        if (isImg) { const img = el("img"); img.alt = f.name; img.src = f._url || (f._url = URL.createObjectURL(f)); chip.appendChild(img); }
        else { chip.insertAdjacentHTML("beforeend", ICON.file); chip.appendChild(el("span", "", f.name)); }
        const x = el("button", "ion-prompt__unfile"); x.type = "button"; x.innerHTML = ICON.x; x.setAttribute("aria-label", "Remove " + f.name);
        x.addEventListener("click", () => { if (f._url) URL.revokeObjectURL(f._url); files.splice(i, 1); paintFiles(); state(); ta.focus(); });
        chip.appendChild(x); shelf.appendChild(chip);
      });
    };
    const addFiles = list => { const add = [...list]; if (!add.length) return; files = files.concat(add).slice(0, +(host.dataset.maxFiles || 10)); paintFiles(); state(); };
    const clear = () => { ta.value = ""; files.forEach(f => f._url && URL.revokeObjectURL(f._url)); files = []; paintFiles(); autosize(ta); state(); };
    const submit = () => {
      const message = ta.value.trim();
      if (!message && !files.length) return;
      fire(host, "promptsend", { message, files: files.slice(), mode });
      clear();
    };

    /* Voice message: real audio when the mic is allowed, timer-only otherwise */
    const startRec = async () => {
      const r = recording = { t0: Date.now(), chunks: [], stream: null, mr: null, raf: 0, tick: 0 };
      host.classList.add("is-recording"); ta.hidden = true; rec.hidden = false; state();
      r.tick = setInterval(() => { recTime.textContent = timer(Math.floor((Date.now() - r.t0) / 1000)); }, 250);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (recording !== r) { stream.getTracks().forEach(t => t.stop()); return; }
        r.stream = stream;
        if (window.MediaRecorder) { r.mr = new MediaRecorder(stream); r.mr.ondataavailable = e => e.data.size && r.chunks.push(e.data); r.mr.start(); }
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx && !reduced()) {
          const ctx = r.ctx = new Ctx(), an = ctx.createAnalyser(); an.fftSize = 64; ctx.createMediaStreamSource(stream).connect(an);
          const data = new Uint8Array(an.frequencyBinCount), bs = [...bars.children];
          bars.classList.add("is-live"); bs.forEach(b => { b.style.animation = "none"; });
          const draw = () => { an.getByteFrequencyData(data); bs.forEach((b, i) => { b.style.transform = `scaleY(${Math.max(.1, data[i % data.length] / 255).toFixed(3)})`; }); r.raf = requestAnimationFrame(draw); };
          draw();
        }
      } catch (e) { /* no mic: keep the timer, send duration only */ }
    };
    const stopRec = () => {
      const r = recording; if (!r) return;
      recording = null; clearInterval(r.tick); cancelAnimationFrame(r.raf);
      const duration = Math.max(1, Math.round((Date.now() - r.t0) / 1000));
      const finish = blob => {
        if (r.stream) r.stream.getTracks().forEach(t => t.stop());
        if (r.ctx) r.ctx.close();
        const voice = { blob: blob || null, url: blob ? URL.createObjectURL(blob) : null, duration };
        fire(host, "promptsend", { message: "", files: files.slice(), mode, voice });
        files = []; paintFiles();
      };
      if (r.mr && r.mr.state !== "inactive") { r.mr.onstop = () => finish(new Blob(r.chunks, { type: r.mr.mimeType || "audio/webm" })); r.mr.stop(); } else finish(null);
      [...bars.children].forEach(b => { b.style.animation = ""; b.style.transform = ""; });
      host.classList.remove("is-recording"); rec.hidden = true; ta.hidden = false; recTime.textContent = "00:00"; state(); ta.focus();
    };

    ta.addEventListener("input", () => { autosize(ta); state(); });
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) submit(); } });
    ta.addEventListener("paste", e => { const fs = [...(e.clipboardData ? e.clipboardData.files : [])]; if (fs.length) { e.preventDefault(); addFiles(fs); } });
    send.addEventListener("click", () => {
      const s = send.dataset.state;
      if (s === "send") submit(); else if (s === "mic") startRec(); else if (s === "stop") stopRec(); else if (s === "busy") fire(host, "promptstop", {});
    });
    modes.forEach(m => m.addEventListener("click", () => { setMode(mode === m.dataset.mode ? null : m.dataset.mode); ta.focus(); }));
    if (attach && input) { attach.addEventListener("click", () => input.click()); input.addEventListener("change", () => { addFiles(input.files); input.value = ""; ta.focus(); }); }
    let depth = 0;
    host.addEventListener("dragenter", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { e.preventDefault(); depth++; host.classList.add("is-drag"); } });
    host.addEventListener("dragover", e => { if (host.classList.contains("is-drag")) e.preventDefault(); });
    host.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; host.classList.remove("is-drag"); } });
    host.addEventListener("drop", e => { if (!host.classList.contains("is-drag")) return; e.preventDefault(); depth = 0; host.classList.remove("is-drag"); addFiles(e.dataTransfer.files); });

    host.prompt = { busy: b => { busy = !!b; host.setAttribute("aria-busy", String(busy)); state(); }, clear, mode: setMode, value: () => ta.value };
    setMode(modes.find(m => m.getAttribute("aria-pressed") === "true")?.dataset.mode || null);
    autosize(ta); state();
  }

  /* ======================================================================
     ASSISTANT
     <div class="ion-assistant" data-assistant> .ion-assistant__orb · textarea.ion-assistant__input
       · .ion-assistant__chip[data-tool][aria-pressed] · [data-assistant-mic] · [data-assistant-send]
       · [data-assistant-upload] + input[type=file] · .ion-assistant__cat[data-cat]
       · .ion-assistant__suggest › ul.ion-assistant__list[data-cat] › li > button </div>
     A category shows its ideas; picking one fills the composer. The mic dictates where the browser
     supports speech recognition (hidden otherwise).
     • Event: "assistantsend" {message, files, tools, category}
     • API: el.assistant.busy(bool) (orb animates) · .set(text) · .clear()
     ====================================================================== */
  function assistant(host) {
    const ta = host.querySelector(".ion-assistant__input");
    const sendBtn = host.querySelector("[data-assistant-send]");
    const mic = host.querySelector("[data-assistant-mic]");
    const upBtn = host.querySelector("[data-assistant-upload]");
    const input = host.querySelector('.ion-assistant__upload input[type="file"]');
    const orb = host.querySelector(".ion-assistant__orb");
    const chips = [...host.querySelectorAll(".ion-assistant__chip")];
    const cats = [...host.querySelectorAll(".ion-assistant__cat")];
    const panel = host.querySelector(".ion-assistant__suggest");
    if (!ta) return;
    let files = [], busy = false, category = null, listening = null;
    const upRow = upBtn && upBtn.parentElement;
    const ready = () => { if (sendBtn) sendBtn.classList.toggle("is-ready", !!(ta.value.trim() || files.length) && !busy); };
    const paintFiles = () => {
      if (!upRow) return;
      upRow.querySelectorAll(".ion-assistant__file").forEach(n => n.remove());
      files.forEach((f, i) => {
        const chip = el("span", "ion-assistant__file"); chip.appendChild(el("span", "", f.name));
        const x = el("button"); x.type = "button"; x.innerHTML = ICON.x; x.setAttribute("aria-label", "Remove " + f.name);
        x.addEventListener("click", () => { files.splice(i, 1); paintFiles(); ready(); });
        chip.appendChild(x); upRow.appendChild(chip);
      });
    };
    const clear = () => { ta.value = ""; files = []; paintFiles(); autosize(ta); ready(); };
    const submit = () => {
      const message = ta.value.trim();
      if ((!message && !files.length) || busy) return;
      fire(host, "assistantsend", { message, files: files.slice(), tools: chips.filter(c => c.getAttribute("aria-pressed") === "true").map(c => c.dataset.tool), category });
      clear();
    };
    const set = text => { ta.value = text; autosize(ta); ready(); ta.focus(); ta.setSelectionRange(text.length, text.length); };

    ta.addEventListener("input", () => { autosize(ta); ready(); });
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
    if (sendBtn) sendBtn.addEventListener("click", submit);
    chips.forEach(c => c.addEventListener("click", () => c.setAttribute("aria-pressed", String(c.getAttribute("aria-pressed") !== "true"))));
    if (upBtn && input) {
      upBtn.addEventListener("click", () => input.click());
      input.addEventListener("change", () => { files = files.concat([...input.files]); input.value = ""; paintFiles(); ready(); });
    }

    /* Categories → idea lists */
    if (panel) {
      const content = panel.querySelector(".ion-box__content") || panel;
      const pill = motion().hoverPill(content, ".ion-assistant__list button");
      const show = name => {
        category = name;
        cats.forEach(c => c.setAttribute("aria-pressed", String(c.dataset.cat === name)));
        panel.querySelectorAll(".ion-assistant__list").forEach(l => { l.hidden = l.dataset.cat !== name; });
        const wasHidden = panel.hidden; panel.hidden = !name; pill.hide();
        if (name) motion().enter(wasHidden ? panel : panel.querySelector(`.ion-assistant__list[data-cat="${name}"]`));
      };
      cats.forEach(c => c.addEventListener("click", () => show(category === c.dataset.cat ? null : c.dataset.cat)));
      panel.addEventListener("click", e => { const b = e.target.closest(".ion-assistant__list button"); if (b) set(b.textContent.trim()); });
      panel.addEventListener("focusin", e => { const b = e.target.closest(".ion-assistant__list button"); if (b) pill.to(b); });
      show(cats.find(c => c.getAttribute("aria-pressed") === "true")?.dataset.cat || null);
    }

    /* Dictation (Web Speech API); the orb listens with you */
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (mic && !SR) mic.hidden = true;
    if (mic && SR) {
      const stop = () => { if (!listening) return; const r = listening; listening = null; r.stop(); mic.setAttribute("aria-pressed", "false"); if (orb && !busy) orb.classList.remove("is-talking"); };
      mic.addEventListener("click", () => {
        if (listening) { stop(); return; }
        const r = listening = new SR(), base = ta.value ? ta.value.replace(/\s*$/, " ") : "";
        r.lang = host.dataset.lang || document.documentElement.lang || "en-US"; r.interimResults = true; r.continuous = true;
        r.onresult = e => { let t = ""; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; ta.value = base + t; autosize(ta); ready(); };
        r.onend = r.onerror = () => { if (listening === r) stop(); };
        mic.setAttribute("aria-pressed", "true"); if (orb) orb.classList.add("is-talking");
        try { r.start(); } catch (e) { stop(); }
      });
    }

    host.assistant = {
      busy: b => { busy = !!b; host.setAttribute("aria-busy", String(busy)); if (orb) orb.classList.toggle("is-talking", busy || !!listening); if (sendBtn) sendBtn.setAttribute("aria-busy", String(busy)); ready(); },
      set, clear
    };
    autosize(ta); ready();
  }

  function init(root = document) {
    root.querySelectorAll("[data-prompt]").forEach(h => { if (!h.prompt) prompt(h); });
    root.querySelectorAll("[data-assistant]").forEach(h => { if (!h.assistant) assistant(h); });
  }
  window.Ion = window.Ion || {};
  window.Ion.ai = { init };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init()); else init();
})();
