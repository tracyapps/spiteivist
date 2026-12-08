# spiteivist.com

An operating system for people who are done asking nicely. Tools, zines and a podcast network, built out of spite and care.

Built with [Astro](https://docs.astro.build). Everything on the site is a plain file in this repo. Edit a file, push to GitHub, and the site rebuilds itself.

## Run it on your computer

```sh
npm install      # once
npm run dev      # then open http://localhost:4321
```

The page reloads as you save. Drafts (`draft: true`) only show here, never on the live site.
`npm run build` makes the finished site in `dist/`, the same way the host will.

## Where everything lives

| To change…                         | Edit this                                   |
| ---------------------------------- | ------------------------------------------- |
| Menu bar items                     | `src/data/nav.json`                         |
| Desktop icons                      | `src/data/desktop.json`                     |
| The beige .exe files               | `src/data/desktop.json` → `junk`            |
| Icon art                           | `src/icons/<name>.svg`                      |
| Footer/taskbar text, site description | `src/data/site.json`                     |
| Logo wordmark and tagline          | `src/data/site.json` → `wordmark`           |
| Logo icon (the lit bottle)         | `src/icons/spite-bottle.svg`, tab icon `public/favicon.svg` |
| "Want your desktop to stick around?" toast | `src/data/site.json` → `memory`     |
| Taskbar, link status line, tooltips | `src/scripts/taskbar.js`                   |
| Outside site shown on a desktop icon's tooltip | `src/data/desktop.json` → `site` |
| Manifesto                          | `src/data/manifesto.txt`                    |
| Take action checklist              | `src/data/actions.json`                     |
| What a desktop window says         | `src/windows/<Window>.astro`                |
| Podcast episodes                   | `src/content/episodes/<episode>/index.mdx`  |
| New episode: copy the template    | `src/content/episodes/_template/` (steps inside) |
| SpiteBox "coming soon" words      | `src/data/site.json` → `podcast.comingSoon` |
| Podcast show details (RSS)         | `src/data/site.json` → `podcast`            |
| Toolkit seed packets               | `src/content/tools/<tool>.md` (+ `.svg` art) |
| Toolkit resource beds              | `src/content/beds/<bed>.yaml`               |
| The Receipt (what should this cost?) | `src/content/receipts/<thing>.yaml`       |
| The Receipt's look                 | `src/styles/receipt.scss`, `src/components/receipt/` |
| Help near you (local resources)    | `src/content/local/<place>.yaml`            |
| Network stations                   | `src/content/network/<show>.yaml`           |
| Zines                              | `src/content/zines/<zine>/index.mdx`        |
| Zine blocks (pattern catalog)      | `src/components/zine/<Block>.astro`         |
| Plain pages (About…)               | `src/content/pages/<page>.mdx`              |
| Wallpapers (image files)           | `public/wallpapers/` + `src/data/wallpapers.json` |
| Colours, type, layout              | `src/styles/*.scss`                         |
| Cloudflare settings                | `wrangler.jsonc`                            |
| Form → email handler               | `worker/index.js`                           |

If a file is missing a field or has a typo in one, the build stops and says which file and which field. The rules for every content type are in `src/content.config.ts`.

## Common jobs

**Add a desktop icon.** Put the art in `src/icons/my-thing.svg`, then add a line to `src/data/desktop.json`:

```json
{ "label": "My thing", "icon": "my-thing", "page": "/my-thing/" }
```

An icon (or menu item) does one of three things:
- `"window": "w-zine"` opens a desktop window
- `"page": "/toolkit/"` opens a site page in the browser window
- `"chair": "zine"` opens the Pull up a chair form

**Add a desktop window.** Copy any file in `src/windows/`, change its `id` (starting with `w-`) and words, then add it to `src/pages/index.astro` next to the others.

**Add an episode.** Copy an episode folder in `src/content/episodes/` and rename it. The folder name becomes the address (`/podcast/folder-name/`). The transcript is a list of `<Line t="04:12" who="Host">…</Line>`. Once the episode has a real audio file, add:

```yaml
audio:
  url: https://where-the-file-lives/episode-04.mp3
  bytes: 50123456   # the file's size in bytes
```

It then plays in SpiteBox and appears in the RSS feed at `/podcast/feed.xml`. Audio files are big, so host them somewhere built for audio (a podcast host or a storage bucket), not in this repo.

**Add a receipt.** Copy a file in `src/content/receipts/` and rename it. The file name becomes the address (`/toolkit/receipt/file-name/`). Every number gets a `source:` that matches the `id` of one of the file's `sources`; the build stops if one doesn't. For a number you worked out yourself, leave out `source:` and add `math:` with the sum, so readers can check it. Update `checked:` whenever you re-check the figures.

**Add local help.** Copy `src/content/local/milwaukee.yaml` and rename it for the place. Give it the place's name, its two-letter `state`, anything else people might type under `names`, and its ZIP codes (or their first 3 digits) under `zips`. Each resource needs `topics` (housing, utilities, health, dental, childcare, prison, food, work). A receipt with matching `topics` shows it when someone types that place. A file named after a whole state (like `wisconsin.yaml`) is that state's statewide help. `everywhere.yaml` is help for anyone in the US. Every place shows up on `/toolkit/local/` too.

**Add a network show.** Copy a file in `src/content/network/`. Give it a `frequency` between 88 and 108. Add `feed:` with the show's RSS link, and its newest episodes appear on the network page every time the site builds.

**Make a zine.** Make a folder in `src/content/zines/`, add `index.mdx`, and put the zine's images in the same folder. Use any block from `src/components/zine/` as a tag, with no import needed. See `src/content/zines/block-party/` for every block in one place.

**Add a zine block.** Make `src/components/zine/MyBlock.astro`. Every zine can then use `<MyBlock>`. More in `src/components/zine/README.md`.

**A page with its own wild layout.** Make `src/pages/my-page.astro` and write it like an HTML page. Wrap it in `<Page title="…">` (from `src/layouts/Page.astro`) so it works inside SpiteOS.

## How pages talk to the desktop

Site pages (toolkit, network, episodes, zines) open inside SpiteOS's browser window, and also work on their own at their real address. On any of those pages, these buttons just work:

```html
<button type="button" data-ask="link" data-about="Toolkit">Suggest a resource</button>   <!-- opens Pull up a chair -->
<button type="button" data-play="holy-rage">Play</button>                                <!-- plays in SpiteBox -->
<button type="button" data-window="w-player">Open SpiteBox</button>                      <!-- opens a desktop window -->
```

The wiring is in `src/scripts/bridge.js`.

## Hosting and what's switched on

The site lives on **Cloudflare**. Every push to `main` rebuilds and publishes it. Click-by-click setup, including email for the form and audio storage for the podcast: **[docs/cloudflare-setup.md](docs/cloudflare-setup.md)**.

- **Pull up a chair** posts to `/api/chair`, which `worker/index.js` turns into an email to you. Until the email steps in the setup guide are done, the form offers "Copy my message" instead of pretending it sent. (On `npm run dev` it can't send either, which is expected.)
- **Nightly rebuild** (keeps network feeds fresh) needs the `DEPLOY_HOOK_URL` secret. See the setup guide.
- **Podcast cover.** Add `public/podcast-cover.png`, 3000 × 3000.

## House rules

- Accessibility is not optional. WCAG 2.2 AA: 4.5:1 text contrast, everything works by keyboard (drag is always a bonus, never the only way), visible focus, real labels, and every animation stops with the Motion switch (the `.calm` class) and `prefers-reduced-motion`.
- No trackers, no ads, no third-party scripts. Fonts are self-hosted.
- Never water down the copy.
