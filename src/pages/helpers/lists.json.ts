/*
  /helpers/lists.json : the lists from src/data/helpers.yaml, plus state names, as JSON.
  The dashboard (/admin/) and the Worker read this so they always use the same lists as the site. Nothing to edit here.
*/
import { settings, stateNames } from '../../lib/helpers';
import { getHelpers } from '../../lib/helpers-list';

export async function GET() {
  const helpers = (await getHelpers()).map(h => ({ id: h.id, name: h.data.name, url: h.data.url ?? '', phone: h.data.phone ?? '', places: h.data.places }));
  const { categories, tags, access, cost, marks } = settings;
  return new Response(JSON.stringify({ categories, tags, access, cost, marks, states: stateNames, helpers }), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
