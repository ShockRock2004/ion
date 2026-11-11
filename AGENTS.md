# Ion — agent reference

Ion is a dark-first UI kit (light mode included) built for AI agents to reuse as-is. **To build any UI: copy `ion/` into the project, then copy markup from `snippets/<name>.html`.** Every snippet is final HTML: no build step, no edits needed beyond your own text and data. Its first line says what it needs and when to use it. Don't invent cards, tables, buttons, navigation or backgrounds; compose snippets.

## Setup (every page)

```html
<head>
  <script src="ion/ion-mode.js"></script>              <!-- FIRST, no defer: applies light/dark before paint -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Geist+Mono:wght@100..900&display=swap">
  <link rel="stylesheet" href="ion/ion.css">
</head>
<body>
  …
  <script src="https://cdn.jsdelivr.net/npm/lucide@1.71.0/dist/umd/lucide.min.js"></script>
  <script>lucide.createIcons();</script>
  <script src="ion/ion.js"></script>            <!-- always; auto-inits. Injected markup: Ion.init(root) -->
  <script src="ion/ion-charts.js"></script>     <!-- only with charts:  Ion.charts.init(root) -->
  <script src="ion/ion-calendar.js"></script>   <!-- only with dates:   Ion.calendar.init(root) -->
  <script src="ion/ion-voice.js"></script>      <!-- only with audio:   Ion.voice.init(root) -->
  <script src="ion/ion-ai.js"></script>         <!-- only with AI chat: Ion.ai.init(root) -->
</body>
```
Run `lucide.createIcons()` before `ion.js`. Non-HTML stacks: `ion/tokens.json` (all values, both modes); Tailwind v3.4+: `presets: [require('./ion/tailwind.preset.js')]` (colors map to the CSS variables, so they follow the mode).

## Snippets (`snippets/*.html`)

| Snippet | Use for | Needs |
|---|---|---|
| `sidebar` | **The navigation of every app and site page.** Drop `ion-shell--framed` for full page; add `data-scrollspy` to the shell for `#anchor` links | ion.js |
| `glow-box` | Every card (keep all 4 inner layers, in order) | ion.js |
| `bento` | Feature grids (`ion-span-md-2`, `ion-span-lg-2`) | ion.js |
| `data-panel` | Dashboard card: stat + actions + table | ion.js |
| `table` · `stat` | All tabular data · KPIs | – |
| `paged-table` · `pagination` | Client-side paging · any multi-page list (never hand-build page buttons) | ion.js |
| `line-chart` · `bar-chart` · `bar-grouped` · `donut` | Charts (in a panel with `.ion-chart-head`) | ion-charts.js |
| `buttons` | All buttons; one primary CTA per view | – |
| `glow-button` | The one special-effect CTA (max one per view) | – |
| `theme-toggle` | Mode switch: put one in the sidebar footer (`.ion-sidebar__mode`) or header | ion-mode.js |
| `secret-reveal` | OTPs, API keys, recovery codes | ion.js |
| `segmented` · `toggle` · `badge` | 2–5 options · binary setting · announcement pill | ion.js |
| `day-picker` · `date-field` · `range-calendar` | All date input (never `<input type="date">`) | ion-calendar.js |
| `recorder` · `waveform` · `voice-picker` · `track-chooser` | Audio capture, levels, voice choice, playback | ion-voice.js |
| `assistant` | Empty state of an AI chat: blue orb, composer, Image / Document / Audio ideas | ion.js + ion-ai.js |
| `prompt-box` | Every chat input (attach, Search / Think / Canvas, voice message, send) | ion-ai.js |
| `ai-loader` · `flux-loader` | AI is generating (indeterminate) · progress with named phases (determinate) | ion.js |
| `file-upload` | Every file upload: bare cloud dropzone (fills blue on hover) + queue | ion.js |
| `google-signin` | **The sign-in and sign-up screen**: one Continue with Google button, no email or password (its full-color G is the only non-Lucide mark allowed) | ion.js |
| `profile-menu` | Account card docked bottom-right; its menu opens upward | ion.js |
| `pricing` | Plans; exactly one featured (blue) | ion.js |
| `lang-grid` · `link-columns` | Short lists with code chips · footers | – |
| `orbits` · `glow-frame` · `ripple` · `gradient-pill` · `hairline` · `particles` | Hero rings · product frame · integrations hub · soft glow · logo strip · closing CTA | ion.js (particles) |
| `spinners` · `loading-states` | Every loading state | – |
| `reveal` | Section entrances (`.ion-reveal`, stagger with `style="--delay:.1s"`) | ion.js |

Page skeleton: `demo/site.template.html` (sidebar shell → `main.ion-page` › `.ion-container` › `.ion-hero` / `.ion-section` (+ `.ion-section-head`) → `footer.ion-footer`).

## Rules

**Color.** Tokens only, never raw hex/rgb for neutrals. Overlays: `rgba(var(--fg-rgb), .1)`, `rgba(var(--bg-rgb), .8)`, `rgba(var(--border-rgb), .5)`, `rgba(var(--muted-rgb), .8)`. Blue accents (`--blue-*`, `--sky-*`, `--glow-*`) and white-on-blue are the same in both modes. Both modes are first-class: default follows the OS; `<html data-theme="light|dark">` overrides; stored in `localStorage["ion:mode"]`. Mode-specific content: `.ion-only-dark` / `.ion-only-light`. Real screenshots: ship a light and a dark capture. JS that draws colors re-reads them on `themechange`.

**Type.** Only Archivo (load the width axis) and Geist Mono.
- Headings h1–h4 / `.t-display`: Archivo 700, `font-stretch:115%`, outlined (transparent fill + `--color-heading-stroke`), ≥ 24px. Wrap one key phrase in `<span class="ion-accent">` to make it solid.
- Subheadings `.t-subheading(-bold|-sm)` / h5–h6: solid, 115% (card titles 100%).
- Body `p` / `.t-body` 15px, ≤ ~70ch; `.t-lead` for intros. Labels `.t-label`: Geist Mono 11px UPPERCASE 0.2em. `.t-mono` sentence case. `.t-muted`.
- Component headings (box titles, plan names, prices, stats) are solid Archivo 600 (handled by ion.css).

**Icons.** Lucide only (`<i data-lucide="name">`): no other set, no emoji, no unicode arrows. `currentColor`; 16 / **20** / 24 / 32 (`.icon-sm`, default, `.icon-lg`, `.icon-xl`); stroke 1.5 (≥ 20px), 2 (≤ 16px). Icons go after button text; icon-only buttons need `aria-label`. Brand mark: `ion/logo.svg` (inline it).

**Cards.** Glow is mandatory (`.ion-box` / `.ion-panel`); no plain bordered divs. Tables are real `<table class="ion-table">` with `<th>`.

**Stacking.** Background effects use negative `z-index`; their nearest parent with a background needs `isolation:isolate` (`.ion-isolate`; already on `.ion-page`).

**Motion.** `--ease-spring` (glides), `--ease-out` (entrances); `--dur-1/2/3` = .15/.25/.42s; reduced motion zeroes them. Selection is one indicator that glides between targets; hover is a pill that fades in then glides. New components use `Ion.motion`: `track(container, activeSelector, cls)`, `hoverPill(container, itemSelector)`, `glide(el, target, container)`, `swap(el, text)`, `enter(el)`. Everything clickable gets `scale(.97)` on press. Animate only `transform`, `opacity`, `filter`; batch reads before writes in one rAF; `will-change` only on moving elements; continuous animations pause off-screen.

**Loading.** Inline spinner SVGs from `ion/spinners/` (an `<img>` loses `currentColor`). Busy buttons: `aria-busy="true"` + `--sm` spinner before the label. One spinner per job: `90-ring-with-bg` buttons · `180-ring` inline · `ring-resize` page · `3-dots-fade` thinking · `bars-scale-fade` charts · `blocks-shuffle-3` tables · `pulse-rings-multiple` live · `dot-revolve` background jobs. AI generating: `ai-loader`; known progress: `flux-loader`.

## JS API and events

| Area | API / events |
|---|---|
| Mode (`ion-mode.js`) | `Ion.theme.set("light"\|"dark"\|"system")`, `.mode()`, `.current()` · `document` event `themechange` {mode, theme} · controls `[data-theme-toggle]` (`data-size="sm\|lg"`), `[data-theme-select]` |
| Sidebar | `shell.sidebar.toggle() / open() / close() / select(item)` · `sidebarnavigate` {label, item} · Ctrl/⌘+B · collapsed rail shows flyout cards (hover/focus; → enters, Esc leaves) · `[data-sidebar-title]` mirrors the active item · items `.ion-sidebar__item` (+ `__badge`), sections = button `aria-controls` + `.ion-sidebar__sub`, current page `aria-current="page"` |
| Toggle | `.ion-toggle[role=switch][aria-checked]` → `change` {checked} |
| Segmented | `.ion-segmented[data-segmented]` → `change` {value, index} |
| Pagination | `nav[data-pagination][data-total][data-current]` (+ `data-variant="outline\|ghost"`, `data-size="sm\|lg"`, `data-compact`, `data-href="?page={page}"`, `data-target="#table"`) → `pagechange` |
| Pricing | `[data-pricing]` › `[data-billing-toggle]`, `[data-price][data-monthly][data-annual]`, `[data-billing-note]` |
| Secret | `button[data-secret][data-value]` + `data-format="otp\|key"`, `data-label`, `data-hint`, `data-autohide`, `.ion-secret--wide` → `secretreveal`, `secretcopy`; `btn.secret.set(v)` |
| Particles | `[data-particles]` `data-quantity`, `data-quantity-mobile`, `data-ease`, `data-color` |
| Recorder | `button[data-recorder][data-max]` (`data-demo` = simulated) → `recordstart` {stream, analyser}, `recordstop` {blob, url, duration, mimeType}, `recorderror` |
| Waveform | `[data-waveform]` `data-mode="static\|scrolling"`, `data-height`, `data-source="#recorder"` · `el.waveform.listen(stream\|analyser\|none=mic)`, `.stop()`, `.process(bool)`, `.mode(m)` |
| Voice picker | JSON `{voices:[{id,name,labels:{accent,gender,age},sample,speech:{pitch,rate,lang},previewUrl?}],value,name}` → `voicechange` {id, voice}. Preview = `previewUrl` audio, else the browser speaks `sample` |
| Track chooser | JSON `{label,current,tracks:[{title,src,duration}]}`, `data-recordings="#recorder"` → `trackchange`, `trackplay`, `trackpause`; `el.tracks.add / select / play / pause`. `synth` tracks are demo-only |
| AI loader | `.ion-ai-loader[role=status]` › `.ion-ai-loader__text` (split into letters; `--sm` / `--lg`). New text: set it, then `Ion.init(loader)` |
| Flux loader | `[data-flux]` `data-value`, `data-phases="0:uploading, 40:processing, …"`, `data-label`, `data-demo` → `fluxphase` {label, value}; `el.flux.set(0–100)` |
| File upload | `[data-upload]` `data-max-files`, `data-max-size` (MB), `data-demo`, JSON `{items:[{name,size,type,progress,status,error}]}` → `uploadadd` {items} (each has `.file`), `uploadremove`, `uploadretry`; `el.upload.progress(id, pct) / done(id) / fail(id, msg) / remove(id) / add(files)` |
| Profile menu | `[data-profile]` › `.ion-profile__trigger[aria-controls]` + `.ion-profile__menu[role=menu]` › `.ion-profile__item` (`--danger` for Sign out). `.ion-profile--dock` = fixed bottom-right, opens up; `.ion-profile--down` opens below → `profileselect` {label, item}; `el.profile.open / close / toggle` |
| Prompt box (`ion-ai.js`) | `[data-prompt]` modes `.ion-prompt__mode[data-mode][data-placeholder]` (one at a time) → `promptsend` {message, files, mode, voice?: {blob, url, duration}}, `promptstop`; `el.prompt.busy(bool) / clear() / mode(name)` |
| Assistant (`ion-ai.js`) | `[data-assistant]` chips `[data-tool]`, categories `[data-cat]` ↔ `ul.ion-assistant__list[data-cat]`; mic dictates where speech recognition exists (hidden otherwise) → `assistantsend` {message, files, tools, category}; `el.assistant.busy(bool)` (orb animates) `/ set(text) / clear()` |

Only one audio source plays at a time across all voice components. Ask for the mic only on a user click (built in).

## Charts (`ion-charts.js`)

JSON config inside the element; every chart gets a Chart/Table switch, keyboard tooltip, draw-in, and re-colors on `themechange`.

| Type | Config |
|---|---|
| `line` | `labels`, `series` (≤ 4) [{name, values}], `format` (`number`/`currency`/`percent`), `height`, `area` |
| `bar` | `labels`, `series` (1–3), `format`, `height`, `label` (`max`/`none`) |
| `donut` | `series` (≤ 5, fold the rest into "Other"), `periods` [{name, values}], `default`, `palette` (`theme`/`vivid`/`mono`), `format` |

Series colors come from the fixed palette in order (dark `#3b82f6 #5eead4 #64748b #e2e8f0 #0e7490` · light `#2563eb #14b8a6 #64748b #1e293b #0891b2`). Never a 6th color or reordering; never rely on color alone (keep legend/tooltip/table); one y-axis; text never wears series colors; label sparingly.

## Dates (`ion-calendar.js`)

`data-mode="single|range"`, `data-value` (`2026-11-10` · `2026-11-04..2026-11-10` · `none`), `data-min` / `data-max` (`YYYY-MM[-DD]`), `data-year-view`, `data-presets`, `data-disable-future`, `data-week-start`, `data-name` (hidden inputs), `data-bare` (inside a box), `data-readout="false"` → `calendarchange` {date | from, to}; `el.calendar.set(…)`. Keys: arrows, PageUp/Down (+Shift = year), Home/End, Enter, Esc.

## Tokens (`ion/ion.css`, mirrored in `ion/tokens.json`)

| Token | Dark | Light | Role |
|---|---|---|---|
| `--color-bg` / `--color-card` | `#09090b` / `#0a0a0a` | `#ffffff` / `#ffffff` | Page / card fill |
| `--color-muted` / `--color-border` | `#262626` / `#262626` | `#f4f4f5` / `#e4e4e7` | Chips, tracks / hairlines |
| `--color-text` · `-2` · `-muted` · `-3` | `#fafafa` · `#d4d4d4` · `#a3a3a3` · `#737373` | `#0a0a0a` · `#3f3f46` · `#71717a` · `#a1a1aa` | Text ladder |
| `--color-primary` / `-fg` | `#fafafa` / `#171717` | `#0a0a0a` / `#fafafa` | Default CTA |
| `--color-accent-text` | `#60a5fa` | `#2563eb` | Blue as text/icon |
| `--color-hover` | white 7% | ink 5% | Hover pill |
| `--color-success` | `#22c55e` | `#16a34a` | Positive deltas |
| `--color-danger` | `#f87171` | `#dc2626` | Errors, Sign out |
| `--glow-from` → `--glow-to` | `#38bdf8` → `#3b82f6` | same | Card rim glow |
| `--color-hero` | `#8A8A8A` | `#8A8A8A` | Brand color: placeholder, pending |

## Editing Ion itself

- Components: edit `snippets/*.html` (source of truth), `ion/*.css|js`; then `python scripts/build.py` regenerates `demo/index.html` (gallery) and `demo/site.html` (example). Never edit generated pages. New snippets must be listed in `GALLERY` in `scripts/build.py` (the build fails otherwise).
- Change a value in both `ion/ion.css` and `ion/tokens.json`.
- No credits, source names or third-party asset URLs in code, snippets or pages; licences live only in `NOTICE.md`.
