"""Build the two demo pages from snippets/ and the demo templates.

  demo/gallery.template.html + snippets/*.html -> demo/index.html (component gallery)
  demo/site.template.html    + snippets/*.html -> demo/site.html  (example website)

snippets/*.html is the source of truth for every component's markup; never edit the
generated pages. Usage (from the repo root):  python scripts/build.py
Template placeholders:
  {{nav}} {{tiles}} {{sources}}   gallery only (generated from GALLERY below)
  {{snippet:<name>}}              a snippet's markup (header comment stripped)
  {{spin:<name>}}                 ion/spinners/<name>.svg inlined (keeps currentColor)
  {{logo}}                        ion/logo.svg inlined
"""
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SNIPS = ROOT / "snippets"
DEMO = ROOT / "demo"

# (group, icon, [(snippet, title, one line for humans, size s|m|l|xl, extra gallery-only markup)])
GALLERY = [
    ("Surfaces", "layers", [
        ("glow-box", "Glow box", "The card. Its rim lights up as the cursor nears.", "s", ""),
        ("data-panel", "Data panel", "Dashboard card with stat, actions and table.", "l", ""),
        ("bento", "Bento grid", "Feature grid of glow boxes with spans.", "xl", ""),
    ]),
    ("Charts", "chart-pie", [
        ("line-chart", "Line chart", "Glowing lines, dithered area, gliding crosshair.", "m", ""),
        ("donut", "Donut", "Dithered donut with period switch and legend.", "m", ""),
        ("bar-chart", "Bar chart", "Dithered bars; the peak gets a label.", "m", ""),
        ("bar-grouped", "Grouped bars", "Two or three series side by side.", "m", ""),
    ]),
    ("Data", "table-2", [
        ("paged-table", "Paginated table", "Client-side paging for any table.", "m", ""),
        ("table", "Table", "Plain data table with a strong key column.", "m", ""),
        ("stat", "Stat + delta", "A KPI with its trend.", "s", ""),
        ("pagination", "Pagination", "Gliding page selection, full and compact.", "l", ""),
    ]),
    ("Controls", "toggle-right", [
        ("buttons", "Buttons", "Primary, blue, light, ghost and icon buttons.", "l", ""),
        ("glow-button", "Glow button", "The one special-effect CTA per view.", "s", ""),
        ("theme-toggle", "Theme toggle", "Pull the cord to switch light and dark.", "m", ""),
        ("secret-reveal", "Secret reveal", "Peel to reveal, click to copy. For codes and keys.", "m", ""),
        ("segmented", "Segmented control", "A pill glides between options.", "s", ""),
        ("toggle", "Toggle", "Binary setting with labels.", "s", ""),
        ("badge", "Badge", "Announcement pill with a light sweep.", "s", ""),
    ]),
    ("AI", "bot", [
        ("assistant", "Assistant", "Orb, composer and Image / Document / Audio ideas.", "xl", ""),
        ("prompt-box", "Prompt box", "Attach, pick a mode, talk or type.", "m", ""),
        ("ai-loader", "AI loader", "A rim-lit sphere turns while the model works.", "m", ""),
    ]),
    ("Files & accounts", "user-round", [
        ("file-upload", "File upload", "Hover the cloud. Drop files to queue them.", "m", ""),
        ("google-signin", "Google sign-in", "Sign in and sign up with one button.", "m", ""),
        ("profile-menu", "Profile menu", "Docked bottom-right; the menu opens upward.", "l", ""),
    ]),
    ("Navigation", "panel-left", [
        ("sidebar", "Sidebar", "App navigation. Collapse it (Ctrl+B) and hover the icons.", "xl", ""),
    ]),
    ("Dates", "calendar-days", [
        ("range-calendar", "Range calendar", "Date ranges with presets.", "l", ""),
        ("day-picker", "Day picker", "Single date with a year browser.", "s", ""),
        ("date-field", "Date field", "The form input for dates.", "s", ""),
    ]),
    ("Voice", "audio-lines", [
        ("recorder", "Recorder", "Records from the mic with live levels.", "s", ""),
        ("waveform", "Waveform", "Live, processing and scrolling audio bars.", "l",
         '<div class="ion-actions g-wave-ctl"><button class="ion-btn ion-btn--ghost ion-btn--sm" type="button" data-wave="listen">Listen to mic</button>'
         '<button class="ion-btn ion-btn--ghost ion-btn--sm" type="button" data-wave="process">Processing</button>'
         '<button class="ion-btn ion-btn--ghost ion-btn--sm" type="button" data-wave="mode">Mode: scrolling</button></div>'),
        ("voice-picker", "Voice picker", "Search voices; hover an orb to hear one.", "s", ""),
        ("track-chooser", "Track chooser", "Track list and player. Recordings land here.", "l", ""),
    ]),
    ("Pricing & lists", "badge-dollar-sign", [
        ("pricing", "Pricing", "Plans with a monthly / annual switch.", "l", ""),
        ("lang-grid", "Icon list", "Short lists with code chips.", "s", ""),
        ("link-columns", "Link columns", "Footer and sitemap columns.", "s", ""),
    ]),
    ("Backgrounds", "sparkles", [
        ("ripple", "Ripple + bubbles", "Integrations hub with orbiting icons.", "xl", ""),
        ("orbits", "Orbit rings", "Slow orbits behind a hero.", "m", ""),
        ("glow-frame", "Glow frame", "Product frame with a blue glow.", "m", ""),
        ("particles", "Particles + blob", "The closing call to action.", "l", ""),
        ("hairline", "Logo strip", "Hairline glow above a row of names.", "s", ""),
        ("gradient-pill", "Gradient pill", "Soft glow behind content.", "s", ""),
    ]),
    ("Loading & motion", "loader", [
        ("spinners", "Spinners", "One spinner per job.", "l", ""),
        ("loading-states", "Loading states", "Busy buttons, thinking text, table placeholder.", "m", ""),
        ("flux-loader", "Flux loader", "Glowing progress; each phase flies in letter by letter.", "m", ""),
        ("reveal", "Scroll reveal", "Sections fade up once as they enter.", "s", ""),
    ]),
]


def svg_file(path):
    s = path.read_text(encoding="utf-8").strip()
    s = re.sub(r'\s(width|height)="[^"]*"', "", s, count=2)
    return s.replace("<svg ", '<svg aria-hidden="true" ', 1)


def snippet_raw(name):
    return (SNIPS / f"{name}.html").read_text(encoding="utf-8")


def snippet_body(name):
    return re.sub(r"^<!--.*?-->\s*", "", snippet_raw(name), count=1, flags=re.S).rstrip()


def expand(text):
    def sub(m):
        kind, arg = m.group(1), m.group(2)
        if kind == "snippet":
            return snippet_body(arg)
        if kind == "spin":
            return svg_file(ROOT / "ion" / "spinners" / f"{arg}.svg")
        raise ValueError(kind)
    text = text.replace("{{logo}}", svg_file(ROOT / "ion" / "logo.svg"))
    return re.sub(r"\{\{(snippet|spin):([\w-]+)\}\}", sub, text)


def slug(group):
    return re.sub(r"[^a-z]+", "-", group.lower()).strip("-")


def gallery():
    used = [i[0] for _, _, items in GALLERY for i in items]
    missing = sorted({p.stem for p in SNIPS.glob("*.html")} - set(used))
    if missing:
        raise SystemExit(f"snippets missing from GALLERY: {missing}")
    nav, tiles, sources = [], [], {}
    for gi, (group, icon, items) in enumerate(GALLERY):
        gid = slug(group)
        subs = "\n".join(f'                <li><a class="ion-sidebar__subitem" href="#{n}">{html.escape(t)}</a></li>' for n, t, *_ in items)
        nav.append(f'''            <li>
              <button class="ion-sidebar__item" type="button" aria-expanded="false" aria-controls="nav-{gid}"><span class="ion-sidebar__icon"><i data-lucide="{icon}"></i></span><span class="ion-sidebar__label">{html.escape(group)}</span><span class="ion-sidebar__badge">{len(items)}</span><span class="ion-sidebar__chevron"><i data-lucide="chevron-right"></i></span></button>
              <div class="ion-sidebar__sub" id="nav-{gid}"><ul>
{subs}
              </ul></div>
            </li>''')
        cells = []
        for name, title, line, size, extra in items:
            sources[name] = snippet_raw(name)
            cells.append(f'''      <article class="g-tile g-tile--{size}" id="{name}">
        <header class="g-tile__head">
          <div><h3>{html.escape(title)}</h3><p>{html.escape(line)}</p></div>
          <button class="g-copy" type="button" data-src="{name}" aria-label="Copy {html.escape(title)} HTML"><i data-lucide="copy"></i><span>snippets/{name}.html</span></button>
        </header>
        <div class="g-tile__stage g-stage--{name}">
{snippet_body(name)}
{extra}
        </div>
      </article>''')
        tiles.append(f'''    <section class="g-group" id="{gid}" aria-labelledby="{gid}-h">
      <h2 class="g-group__title" id="{gid}-h">{html.escape(group)} <span class="g-group__count">{len(items)} {'component' if len(items) == 1 else 'components'}</span></h2>
      <div class="g-grid">
{chr(10).join(cells)}
      </div>
    </section>''')
    src = json.dumps(sources, ensure_ascii=False).replace("</", "<\\/")
    count = len(used)
    return {"{{nav}}": "\n".join(nav), "{{tiles}}": "\n".join(tiles), "{{sources}}": src, "{{count}}": str(count)}


def build(template, out, extra=None):
    text = (DEMO / template).read_text(encoding="utf-8")
    for k, v in (extra or {}).items():
        text = text.replace(k, v)
    text = expand(text)
    (DEMO / out).write_text(text, encoding="utf-8", newline="\n")
    left = re.findall(r"\{\{[^}]*\}\}", text)
    print(f"demo/{out}: {len(text):,} bytes; unresolved: {left or 0}")


if __name__ == "__main__":
    build("gallery.template.html", "index.html", gallery())
    build("site.template.html", "site.html")
