/*
  The phone version: where each menu item or app icon goes as a real link.
  On phones every item is a plain link, so it works like any website (and with the phone's own back button).
    "page":   "/toolkit/"   -> /toolkit/
    "window": "w-player"    -> /?window=w-player   (the home screen opens that app)
    "chair":  "zine"        -> /?chair=zine        (the home screen opens Pull up a chair)
*/
import type { Action } from './actions';

export function hrefFor(a: Action) {
  if (a.page) return a.page;
  if (a.window) return `/?window=${encodeURIComponent(a.window)}`;
  if (a.chair) return `/?chair=${encodeURIComponent(a.chair)}${a.about ? `&about=${encodeURIComponent(a.about)}` : ''}`;
  return '/';
}

// on the home screen, apps open right there instead of reloading the page (spiteos.js and chair.js read these)
export function homeAttrs(a: Action) {
  if (a.window) return { 'data-open': a.window };
  if (a.chair) return { 'data-chair': a.chair, 'data-about': a.about };
  return {};
}
