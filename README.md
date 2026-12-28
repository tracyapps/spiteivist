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
| Social share picture (link previews) | `scripts/share-card/card.html`, then `npm run share:image` → `public/share.png`; alt text in `src/data/site.json` → `share` |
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
| The Helpers (resource directory)   | `src/content/helpers/<helper>.yaml`         |
| The Helpers' categories, tags, places | `src/data/helpers.yaml`                  |
| The Helpers' ZIP table (generated) | `src/data/us-zips.json` (`npm run zips`)     |
| The Helpers' tag and badge icons   | `src/icons/helpers/<name>.svg`              |
| The Helpers' rules page            | `src/content/helpers-rules.mdx`             |
| The Helpers' look                  | `src/styles/helpers.scss`, `src/components/helpers/` |
| Network stations                   | `src/content/network/<show>.yaml`           |
| Zines                              | `src/content/zines/<zine>/index.mdx`        |
| Zine blocks (pattern catalog)      | `src/components/zine/<Block>.astro`         |
| Plain pages (About…)               | `src/content/pages/<page>.mdx`              |
| Wallpapers (image files)           | `public/wallpapers/` + `src/data/wallpapers.json` |
| Colours, type, layout              | `src/styles/*.scss`                         |
| Phone version: menu words, extra menu items | `src/data/phone.json`              |
| Phone version: status bar + pull-down menu, bottom buttons | `src/components/os/PhoneTop.astro`, `PhoneNav.astro` |
| Phone version: look, behaviour     | `src/styles/phone.scss` (bars, menu), end of `src/styles/spiteos.scss` (home screen, apps), `src/scripts/phone.js` |
| Cloudflare settings                | `wrangler.jsonc`                            |
| Form → email handler               | `worker/chair.js` (routes in `worker/index.js`) |
| The Helpers' forms, inbox, daily digest | `worker/helpers.js`                    |
| The Helpers dashboard (/admin/)   | `src/pages/admin/`, `src/components/admin/`, `src/styles/admin.scss`, `src/scripts/admin.js`, `worker/admin.js` |
| The Helpers' CSV import, link check | `worker/import.js`, `worker/links.js` (repo writes: `worker/repo.js`) |
| Helpers merged into another one   | `src/data/helpers-moved.yaml`               |
| The Helpers' form pages and thank-yous | `src/pages/helpers/add.astro`, `thanks.astro`, `reported.astro`, `oops.astro`, `not-yet.astro` |
| Magnetivism: the magnets everybody gets, starter letter, phone script lines | `src/data/magnets.yaml` |
| Magnetivism: page words | `src/pages/magnetivism/index.astro` |
| Magnetivism: look, moving magnets, letter + sending | `src/styles/magnetivism.scss`, `src/scripts/magnets.js`, `src/scripts/magnetivism.js` |
| Who's in Congress (for Magnetivism) | `src/data/congress.json`, made by `npm run congress` (GitHub refreshes it every Monday, and every 4 hours January 1st to 15th so a new Congress shows up fast). The "New Congress" note on /magnetivism/ shows and hides itself. |
| The Issue (stories to act on, with their own magnets) | `src/content/issues/<story>.yaml` (copy `sample.yaml`) |
| The Watchdog (/issues/watch/): bills we watch, phrases to listen for, plain words for votes | `src/data/watchlist.yaml` (how it works: `docs/watchdog.md`) |
| Not a Game (/not-a-game/): one file per place, with every fact and source | `src/content/not-a-game/<place>.yaml` (copy `_template.yaml`) |
| Not a Game: the words on the front page | `src/data/not-a-game.yaml` |
| Not a Game: look, game pieces, map | `src/styles/not-a-game.scss`, `src/icons/not-a-game/` (SVGs), `src/lib/board.ts` |
| The Issue: look, nameplate, fridge column | `src/styles/issues.scss`, `src/components/issues/` |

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

**Add a helper.** Copy `src/content/helpers/_template.yaml`, rename it for the group (`tenant-union-federation.yaml`), and fill it in. The file name becomes its address (`/helpers/tenant-union-federation/`). `places` can be `everywhere`, `online`, a state code like `WI`, or a city with its state like `Milwaukee, WI` (put quotes around a city inside `[ ]`). Categories, tags, access facts and costs come from the lists in `src/data/helpers.yaml`. Only add a tag you've checked: each one is a promise. Set `added` and `checked` to today, and `updated` when something worth an Updated badge changes. A receipt shows a helper in its "Help near you" box when the receipt's `topics` match one of the helper's `categories`.

**Make a place findable by ZIP or nickname.** Any US state, city or county a listing names (`"Detroit, MI"`, `"Vernon County, WI"`) is findable by ZIP on its own: the ZIPs come from `src/data/us-zips.json`, built from GeoNames postal codes (CC BY 4.0). Refresh that table once in a while with `npm run zips` and commit it; never edit it by hand. If the build warns that nobody can find a place by ZIP, check the spelling, or add it under `places` in `src/data/helpers.yaml` with `zips` (ZIP codes or their first 3 digits). Nicknames (like `MKE`) and regions the table can't know (`Silicon Valley, CA`) go there too.

**Have helpers researched in bulk.** Give the researchers (people or agents) `docs/helpers-research-brief.md`. They send one YAML file per helper as a pull request, and merging it publishes them.

**Import a spreadsheet.** On the dashboard, **Import**: download the template (or the whole list, to fix things in bulk), fill it in, save it as CSV, and upload it. You see every row checked before anything is saved, and look-alikes of helpers already listed are pointed out (skip, replace, or add as different). Everything you pick goes live in one rebuild.

**Duplicates.** Every build checks that no two helpers share a name or a web page, so a repeat can't sneak in with a batch. If two really are different (two programs on one site), add `not_a_duplicate_of: [other-file-name]` to one of them.

**Merge two helpers.** On the dashboard, open the one to retire, and use **Same helper as another listing?** at the bottom. By hand: delete its file and add `old-file-name: file-you-kept` to `src/data/helpers-moved.yaml` in the same commit. Its old address keeps working.

**Broken links.** Every day the Worker checks 30 helpers' websites, oldest-checked first. One that fails twice in a row shows up in your morning digest and on the dashboard's Listings page. Sites that turn checkers away (403, like Facebook) are left alone.

**Take the list with you.** `/helpers/helpers.csv` and `/helpers/helpers.json` are the whole public list, shared under CC BY-SA 4.0 (rules page, "Take the list with you").

**Use the dashboard.** Once setup step 9 is done, `spiteivist.com/admin/` is your inbox: open a suggestion, check the filled-in form, and press Publish. It writes the helper's `.yaml` file into this repo for you, and the site rebuilds by itself. Editing a listing there only changes the lines you changed, so your comments in the file stay. Hand-editing the files still works exactly the same.

**Mark a helper.** Add a `marks:` entry to its file: `kind` (apartheid, unsafe, lost-plot or other), one or two sentences of `text`, a `source` link and a `date`. It shows as a public notice on the listing. To take a helper off the site but keep its file, add `hidden: true`.

**Put a place on the Not a Game board.** Copy `src/content/not-a-game/_template.yaml` and rename it (the name becomes the address: `cuba.yaml` -> `/not-a-game/cuba/`). `at:` is where it happened, longitude first; `stands:` is where the piece sits, usually out at sea so it doesn't cover anything. `scorch:` lists the countries to burn black, spelled the way the map spells them (the build stops and tells you if one doesn't match). Every fact needs a `source:`. `did: bombed` is only for what the US says it did; use `denied` when it won't own it, and `armed` when somebody else dropped our bombs. The country count on the front page adds itself up from the `bombed` files. Never publish a first-hand account without that person's yes to the exact words.

**Write up a story for The Issue.** Copy `src/content/issues/sample.yaml` and rename it (the name becomes the address: `snap-cuts.yaml` -> `/issues/snap-cuts/`). Every fact gets a `source:` that matches one of the file's `sources`, like a receipt. Its `magnets:` show up at the top of Magnetivism's The issue, The ask and My story trays, and its first issue and ask magnets go on the starter letter. Videos and articles go under `context:` as cards: write `says:` as what it says, for people who can't watch. Set `deadline:` and the story hides itself after that day; `urgent: true` (or a deadline 7 days away or less) adds the red TIME SENSITIVE stamp, with `urgentNote:` saying why. `draft: true` keeps it on your computer only. The "Magnetize it" link for any story is `/magnetivism/?issue=file-name`.

**Change the magnets.** Everything in Magnetivism's trays that isn't from a story is in `src/data/magnets.yaml`: add a line to a tray, add a whole tray, or change the starter letter. Words in `{curly brackets}` become blanks people type into, and blanks with the same name fill in together.

**Add a network show.** Copy a file in `src/content/network/`. Give it a `frequency` between 88 and 108. Add `feed:` with the show's RSS link, and its newest episodes appear on the network page every time the site builds.

**Make a zine.** Make a folder in `src/content/zines/`, add `index.mdx`, and put the zine's images in the same folder. Use any block from `src/components/zine/` as a tag, with no import needed. See `src/content/zines/block-party/` for every block in one place. For layered EXP[design] pages, see [the zine import and print workflow](docs/zine-workflow.md).

**Add a zine block.** Make `src/components/zine/MyBlock.astro`. Every zine can then use `<MyBlock>`. More in `src/components/zine/README.md`.

**A page with its own wild layout.** Make `src/pages/my-page.astro` and write it like an HTML page. Wrap it in `<Page title="…">` (from `src/layouts/Page.astro`) so it works inside SpiteOS.

## On phones

Screens 760px wide or less get SpiteOS as a phone instead of a desktop:

- **Home screen.** The desktop icons become app icons (four across). A widget at the top points to The Helpers. The beige .exe files and the Dustbin of History sit in a dock along the bottom, and can still be dragged into the bin.
- **Apps.** Desktop windows (Welcome, SpiteBox, manifesto.txt…) open full screen. Site pages (Toolkit, The Helpers…) open as themselves, like any website, so nothing is squeezed into a frame. The .exe errors pop up as alerts.
- **Status bar.** Tap it or pull it down for the menu: the date, quick settings (Motion, Remember, Wallpaper), a search of every app, page and kind of help (nothing typed leaves the page), and the menu from `src/data/nav.json` plus the extras in `src/data/phone.json` → `more`.
- **Buttons.** Back, Home, Menu along the bottom, old-school. No swipe-up, so nothing fights the phone's own gestures. The phone's own back gesture also closes the app on top.

Desktops are unchanged. Every page that uses `src/layouts/Page.astro` gets the phone parts for free.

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
- **The Helpers' forms** (suggest a helper, report a listing) post to `/api/helpers/...`, which `worker/helpers.js` saves to a private D1 database. You get urgent reports right away and a digest every morning. Emails people leave are wiped after 90 days. Spam check: Turnstile (setup step 7).
- **Nightly rebuild** (keeps network feeds fresh) needs the `DEPLOY_HOOK_URL` secret. See the setup guide.
- **Podcast cover.** Add `public/podcast-cover.png`, 3000 × 3000.

## House rules

- Accessibility is not optional. WCAG 2.2 AA: 4.5:1 text contrast, everything works by keyboard (drag is always a bonus, never the only way), visible focus, real labels, and every animation stops with the Motion switch (the `.calm` class) and `prefers-reduced-motion`.
- No trackers, no ads, no third-party scripts. Fonts are self-hosted.
- Never water down the copy.
