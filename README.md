# Ion

**A dark-first UI kit made for AI agents.** Point your coding agent at this repo and it builds polished interfaces from ready-made parts instead of inventing them: every component is one plain HTML file it can copy as-is, with one rules file that tells it how. No framework, no build step, light and dark mode included.

![Ion example site, dark mode](docs/screenshots/site-hero-dark.png)

## Why it works well for agents

- **One file per component.** `snippets/<name>.html` is final markup. The first line says what it needs and when to use it, so the agent reads only the component it needs, then pastes it.
- **One rules file.** [`AGENTS.md`](AGENTS.md) holds setup, the snippet index, design rules, every JS option and the tokens, in one compact page. `CLAUDE.md` points to it automatically.
- **Zero wiring.** Drop in `ion/`, add the script tags, and components initialise themselves. Charts, calendars and voice pieces read their config from inline JSON.
- **Hard to get wrong.** Tokens follow light/dark on their own, icons are Lucide only, motion and accessibility are built in, and one gallery shows every piece live.

**Prompt to use it:** *"Use the Ion kit in `./ion` and `./snippets`. Read AGENTS.md first, then build …"*

## What's inside

| Gallery: 38 components, copy any tile | Collapsed sidebar with hover cards |
|---|---|
| ![Component gallery](docs/screenshots/gallery-dark.png) | ![Sidebar rail flyout](docs/screenshots/sidebar-rail-flyout.png) |
| **Controls**: buttons, glow button, theme toggle, secret reveal | **Charts**: dithered line, bar and donut, with table view |
| ![Controls](docs/screenshots/gallery-controls-dark.png) | ![Charts](docs/screenshots/gallery-charts-dark.png) |
| **Voice**: recorder, waveform, voice picker, track chooser (light) | **Light mode**: every token has a light value |
| ![Voice components in light mode](docs/screenshots/gallery-voice-light.png) | ![Example site, light mode](docs/screenshots/site-hero-light.png) |

The example site composes the same snippets into a full product page:

| Insights | Voices |
|---|---|
| ![Insights section](docs/screenshots/site-insights-dark.png) | ![Voices section](docs/screenshots/site-voices-dark.png) |

Components: sidebar navbar · glow box · bento grid · data panel · table · stat · paginated table · pagination · line / bar / grouped bar / donut charts · buttons · glow button · blind-pull theme toggle · secret reveal (OTP, API keys) · segmented control · toggle · badge · range calendar · day picker · date field · audio recorder · waveform · voice picker · track chooser · pricing · icon list · link columns · orbit rings · glow frame · ripple hub · gradient pill · logo strip · particles CTA · spinners · loading states · scroll reveal.

## Use it in a project

1. Copy the `ion/` folder into your project.
2. Add the setup block from [`AGENTS.md`](AGENTS.md#setup-every-page) to each page.
3. Copy the markup you need from `snippets/` and replace the text and data.

Tailwind: `presets: [require('./ion/tailwind.preset.js')]`. Other stacks: `ion/tokens.json`.

## See it

```bash
python -m http.server
```
Then open `http://localhost:8000/demo/` (gallery) or `http://localhost:8000/demo/site.html` (example site).

## Layout

```
AGENTS.md          the agent reference (start here)
ion/               the runtime to copy: ion.css, ion-mode.js, ion.js,
                   ion-charts.js, ion-calendar.js, ion-voice.js, spinners/, logo.svg,
                   tokens.json, tailwind.preset.js
snippets/          one HTML file per component (source of truth)
demo/              gallery (index.html) and example site (site.html), generated
scripts/build.py   rebuilds demo/ from snippets/ and the demo templates
docs/screenshots/  images for this README
NOTICE.md          open-source licence notices
```

To change a component, edit `snippets/` or `ion/`, then run `python scripts/build.py`.
