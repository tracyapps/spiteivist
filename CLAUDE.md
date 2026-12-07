# Notes for AI helpers working in this repo

- Read README.md first: it maps every part of the site to the file that controls it.
- The owner (tapps) is a designer fluent in HTML and SCSS who prefers to avoid JavaScript. Keep content in
  Markdown/MDX, YAML, JSON and SVG files they can edit by hand. Keep JS small, commented in plain words,
  and in src/scripts/. Never move content into JS.
- Accessibility is non-negotiable: WCAG 2.2 AA contrast, full keyboard use, visible focus, real labels,
  aria-live for status changes, and every animation must stop under `.calm` and prefers-reduced-motion.
- No trackers, ads, analytics or third-party scripts. Fonts are self-hosted via @fontsource.
- Never soften or water down the site's copy or politics.
- Pages that open inside SpiteOS use src/layouts/Page.astro and talk to the desktop only through
  src/scripts/bridge.js (postMessage, same origin).
- Run `npm run build` before pushing; the build validates all content against src/content.config.ts.
