<div align="center">

<img src="docs/ion-mark.svg" alt="" width="72" height="72">

# Ion

**A dark-first UI kit that AI coding agents can use as-is.**

45 components · light and dark mode · plain HTML, no framework, no build step

[Use it](#use-it-in-a-project) · [What's inside](#whats-inside) · [AI components](#ai-components) · [Agent reference](AGENTS.md)

<br>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/site-hero-light.png">
  <img src="docs/screenshots/site-hero-dark.png" alt="Ion example site">
</picture>

</div>

<br>

Point your agent at this repo and it can build pages from the components here. Each component is one HTML file the agent copies unchanged, and a single rules file tells it how to use them.

To use it, tell your agent something like:

> Use the Ion kit in `./ion` and `./snippets`. Read AGENTS.md first, then build …

## Why agents can use it as-is

| | |
|---|---|
| **Finished markup** | Each component lives in `snippets/<name>.html`. The first line says what it needs and when to use it, so the agent opens only the files it needs and pastes them in. |
| **One rules file** | [`AGENTS.md`](AGENTS.md) covers setup, the snippet index, the design rules, every JS option and the tokens on one page. `CLAUDE.md` points to it, so Claude Code picks it up automatically. |
| **Sets itself up** | Once `ion/` and the script tags are in place, the components start on their own. Charts, calendars and the voice components read their settings from JSON inside the element. |
| **Both modes** | Colors follow light and dark mode on their own. Icons come only from Lucide, and motion and accessibility are built into the components. |

## AI components

An assistant screen with a blue orb and Image / Document / Audio starting points, a chat prompt box with modes and voice messages, and a loader for while the model works.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/gallery-ai-light.png">
  <img src="docs/screenshots/gallery-ai-dark.png" alt="Assistant, prompt box and AI loader">
</picture>

File upload with a queue, a Google-only sign-in screen, and a profile card whose menu opens upward.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/gallery-accounts-light.png">
  <img src="docs/screenshots/gallery-accounts-dark.png" alt="File upload, Google sign-in and profile menu">
</picture>

## What's inside

| Gallery: every component, each with a copy button | Collapsed sidebar with hover cards |
|---|---|
| ![Component gallery](docs/screenshots/gallery-dark.png) | ![Sidebar rail flyout](docs/screenshots/sidebar-rail-flyout.png) |
| **Controls:** buttons, glow button, theme toggle, secret reveal | **Charts:** line, bar and donut, each with a table view |
| ![Controls](docs/screenshots/gallery-controls-dark.png) | ![Charts](docs/screenshots/gallery-charts-dark.png) |
| **Voice:** recorder, waveform, voice picker, track chooser | **Example site** in light mode |
| ![Voice components in light mode](docs/screenshots/gallery-voice-light.png) | ![Example site, light mode](docs/screenshots/site-hero-light.png) |

The example site builds a full product page from the same snippets:

| Insights | Voices |
|---|---|
| ![Insights section](docs/screenshots/site-insights-dark.png) | ![Voices section](docs/screenshots/site-voices-dark.png) |

<details>
<summary><b>All 45 components</b></summary>
<br>

| Group | Components |
|---|---|
| Surfaces | glow box · bento grid · glow frame · gradient pill |
| Navigation | sidebar · pagination · link columns |
| Data | data panel · table · paginated table · stat |
| Charts | line · bar · grouped bar · donut |
| Controls | buttons · glow button · theme toggle · secret reveal (OTP, API keys) · segmented control · toggle · badge |
| AI | assistant · prompt box · AI loader · flux progress loader |
| Files and accounts | file upload · Google sign-in · profile menu |
| Dates | range calendar · day picker · date field |
| Voice | audio recorder · waveform · voice picker · track chooser |
| Pricing and lists | pricing · icon list · logo strip |
| Backgrounds | orbit rings · ripple hub · particles CTA |
| Loading and motion | spinners · loading states · scroll reveal |

</details>

## Use it in a project

1. Copy the `ion/` folder into your project.
2. Add the setup block from [`AGENTS.md`](AGENTS.md#setup-every-page) to each page.
3. Copy the markup you need from `snippets/` and replace the text and data.

With Tailwind, add `presets: [require('./ion/tailwind.preset.js')]`. Other stacks can read the values from `ion/tokens.json`.

## See it locally

```bash
python -m http.server
```

Then open `http://localhost:8000/demo/` for the gallery or `http://localhost:8000/demo/site.html` for the example site.

## Layout

```
AGENTS.md          the agent reference (start here)
ion/               the runtime to copy: ion.css, ion-mode.js, ion.js,
                   ion-charts.js, ion-calendar.js, ion-voice.js, ion-ai.js,
                   spinners/, logo.svg, tokens.json, tailwind.preset.js
snippets/          one HTML file per component (source of truth)
demo/              gallery (index.html) and example site (site.html), generated
scripts/build.py   rebuilds demo/ from snippets/ and the demo templates
docs/              README images
NOTICE.md          open-source licence notices
```

To change a component, edit `snippets/` or `ion/`, then run `python scripts/build.py`.
