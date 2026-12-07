/*
  What a menu item or desktop icon does, written in the JSON files as one of:
    "window": "w-player"     open a desktop window
    "page":   "/toolkit/"    open a page in the browser window
    "chair":  "zine"         open Pull up a chair, set to that kind of message
*/
export type Action = { window?: string; page?: string; chair?: string; about?: string; label?: string };
export function actionAttrs(a: Action) {
  if (a.window) return { 'data-open': a.window };
  if (a.page) return { 'data-page': a.page, 'data-title': a.label };
  if (a.chair) return { 'data-chair': a.chair, 'data-about': a.about };
  return {};
}
