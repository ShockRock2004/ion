# Ion

Ion is a dark-first UI kit for AI coding agents, with a light mode for every component. Point your agent at this repo and it can build pages from the components here. Each component is one plain HTML file the agent copies unchanged, and a single rules file tells it how to use them. You don't need a framework or a build step.

![Ion example site, dark mode](docs/screenshots/site-hero-dark.png)

## Why agents can use it as-is

Each component lives in `snippets/<name>.html` as finished markup. The first line of the file says what the component needs and when to use it, so the agent opens only the components it needs and pastes them in.

[`AGENTS.md`](AGENTS.md) covers setup, the snippet index, the design rules, every JS option and the tokens on one page. `CLAUDE.md` points to it, so Claude Code picks it up automatically.

Once `ion/` and the script tags are in place, the components set themselves up. Charts, calendars and the voice components read their settings from JSON inside the element.

Colors follow light and dark mode on their own, icons come only from Lucide, and motion and accessibility are built into the components. The gallery shows every component running.

To use it, tell your agent something like: *"Use the Ion kit in `./ion` and `./snippets`. Read AGENTS.md first, then build …"*

## What's inside

| Gallery: 45 components, each with a copy button | Collapsed sidebar with hover cards |
|---|---|
| ![Component gallery](docs/screenshots/gallery-dark.png) | ![Sidebar rail flyout](docs/screenshots/sidebar-rail-flyout.png) |
| Controls: buttons, glow button, theme toggle, secret reveal | Charts: dithered line, bar and donut, each with a table view |
| ![Controls](docs/screenshots/gallery-controls-dark.png) | ![Charts](docs/screenshots/gallery-charts-dark.png) |
| Voice: recorder, waveform, voice picker, track chooser (light mode) | The example site in light mode |
| ![Voice components in light mode](docs/screenshots/gallery-voice-light.png) | ![Example site, light mode](docs/screenshots/site-hero-light.png) |

The example site builds a full product page from the same snippets:

| Insights | Voices |
|---|---|
| ![Insights section](docs/screenshots/site-insights-dark.png) | ![Voices section](docs/screenshots/site-voices-dark.png) |

Components: sidebar navbar · glow box · bento grid · data panel · table · stat · paginated table · pagination · line / bar / grouped bar / donut charts · buttons · glow button · blind-pull theme toggle · secret reveal (OTP, API keys) · segmented control · toggle · badge · range calendar · day picker · date field · audio recorder · waveform · voice picker · track chooser · pricing · icon list · link columns · orbit rings · glow frame · ripple hub · gradient pill · logo strip · particles CTA · spinners · loading states · scroll reveal · AI assistant · prompt box · AI loader · flux progress loader · file upload · Google sign-in · profile menu.

## Use it in a project

1. Copy the `ion/` folder into your project.
2. Add the setup block from [`AGENTS.md`](AGENTS.md#setup-every-page) to each page.
3. Copy the markup you need from `snippets/` and replace the text and data.

With Tailwind, add `presets: [require('./ion/tailwind.preset.js')]`. Other stacks can read the values from `ion/tokens.json`.

## See it

```bash
python -m http.server
```
Then open `http://localhost:8000/demo/` for the gallery or `http://localhost:8000/demo/site.html` for the example site.

## Layout

```
AGENTS.md          the agent reference (start here)
ion/               the runtime to copy: ion.css, ion-mode.js, ion.js,
                   ion-charts.js, ion-calendar.js, ion-voice.js, ion-ai.js, spinners/, logo.svg,
                   tokens.json, tailwind.preset.js
snippets/          one HTML file per component (source of truth)
demo/              gallery (index.html) and example site (site.html), generated
scripts/build.py   rebuilds demo/ from snippets/ and the demo templates
docs/screenshots/  images for this README
NOTICE.md          open-source licence notices
```

To change a component, edit `snippets/` or `ion/`, then run `python scripts/build.py`.
