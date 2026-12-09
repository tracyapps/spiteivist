# Make a zine from EXP[design]

Export each finished artboard as HTML. Keep the exported HTML, its stylesheet and the `assets/` folder together in `_design/` while you work. Run the import once per page from the site repo:

```sh
npm run zine:import -- "_design/zine-001/cover.html" be-ungovernable cover
npm run zine:import -- "_design/zine-001/inside.html" be-ungovernable opening
```

The output lives in `src/zine-art/<issue>/<page>/`. Open its `index.html` for a standalone proof, or use the site reader to see motion and hotspots. `art.html` holds the layers, `art.css` holds the responsive layout, and `art.json` records the canvas size and font names. Importing again replaces those generated files and assets. Put lasting edits in `fonts.css`, `layers.css`, or `hotspots.html`.

The importer adds each page to `artPages` in `src/content/zines/<issue>/index.mdx`. The reader uses that list in order. Edit it to reorder pages or improve their labels. To register pages from earlier imports, run `npm run zine:register -- <issue>`. The first page is the shelf cover and the last page is the back cover for a folded booklet. Use the same page IDs as the import commands. `draft: true` shows the issue in development and keeps its pages, PDFs and artwork out of production. Plain Markdown below the frontmatter can hold an introduction or transcript for text-heavy artwork.

```yaml
draft: true
artPages:
  - id: cover
    label: Front cover
    description: A short description of the artwork or a transcription of decorative lettering.
    decorativeText: true
  - id: opening
    label: Opening page
  - id: back-cover
    label: Back cover
```

Use `decorativeText: true` when the title, repeated display lettering or other text already has a readable equivalent in the heading, description or transcript. Leave it off when the imported text should be read aloud.

## Fonts

Put web-licensed font files in `src/zine-art/<issue>/fonts/`. Download open faces from Google Fonts or Fontsource for self-hosting, and keep their license files with them. In the edition's `fonts.css`, match the **exported** family name reported by the importer. Add separate faces for weights and styles that need them.

```css
@font-face {
  font-family: "Name used in EXP";
  src: url("fonts/your-font.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
```

Issue 001 uses BBH Bartle and maps the two other EXP families to Big Shoulders Display and Caveat. To change a face later, replace its `src` or add a new rule. Regenerate the shelf cover and PDF after a font change.

## Motion and hotspots

Copy a layer's `data-exp-name` from `art.html` into that page's `layers.css`. If names repeat, use its `data-exp-id`. Start with a few top-level layers. Positive depth follows the pointer or scroll, negative depth moves in the opposite direction, and zero keeps a layer in place. Touch readers get the scroll movement. The reader and SpiteOS can pause motion, and the device's reduced-motion setting also keeps the art still.

```css
[data-zine-art="be-ungovernable/cover"] [data-exp-name="element27"] {
  --depth: .8;
  --scroll-depth: .45;
}
```

For a decorative layer that fades in partway through a page, add a rule to that page's `layers.css`. Use the layer's generated ID so your opacity overrides the export. The fallback of `1` keeps the layer visible in print and with motion paused.

```css
#your-generated-layer-id {
  opacity: clamp(0, (var(--zine-progress, 1) - .4) * 4, 1);
}
```

For a link or easter egg, create `hotspots.html` beside `art.html`. Position it with `--x` and `--y` measured from the top left of the artboard. The control can be a link or a button. Native popovers open by click, keyboard or tap and dismiss with Escape or an outside click.

```html
<a class="zine-hotspot" style="--x: 18%; --y: 58%" href="/about/" aria-label="About Spiteivist">↗</a>

<button class="zine-hotspot" style="--x: 74%; --y: 39%" type="button"
  popovertarget="cover-cat-note" aria-label="Open the note about the cat">✦</button>
<div id="cover-cat-note" popover>
  <p>Your easter egg goes here.</p>
  <button type="button" popovertarget="cover-cat-note" popovertargetaction="hide">Close</button>
</div>
```

For a short hint, wrap the trigger and its description like this. It appears on hover and keyboard focus. Use the popover above when the note also needs to open on a tap.

```html
<div class="zine-hotspot-wrap" style="--x: 74%; --y: 39%">
  <a class="zine-hotspot" href="/about/" aria-label="About Spiteivist" aria-describedby="about-hint">↗</a>
  <span class="zine-hint" id="about-hint">How it all started</span>
</div>
```

## Shelf and PDF

Run the site with `npm run dev`, then open `/zines/` and the issue. With Chrome or Chromium installed, generate the downloads and a small WebP shelf cover:

```sh
npm run zine:pdf -- be-ungovernable
```

Pass the preview URL as the second argument if the port differs. Use `CHROME_PATH` if Chrome lives in a custom location. For a previously built visible issue, `npm run zine:pdf -- be-ungovernable --dist` also works with the files in `dist/`.

- **Reading order** prints one designed page per US Letter sheet, in the same order as the web reader.
- **Folded booklet** arranges the front and back covers on the same outer side, pairs the remaining pages for saddle folding, and inserts blank panels before the back cover as needed. Print US Letter landscape on both sides and flip on the short edge. The booklet option appears when the issue has at least two pages.

The print layouts are available immediately. Download links appear once the PDFs match the issue’s page order. Generate again after changing art, type or page order so the shelf cover and downloads match the reader.
