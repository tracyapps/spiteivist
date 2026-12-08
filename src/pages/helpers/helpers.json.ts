/*
  /helpers/helpers.json : the whole list as data, for anyone to take and use (apps, zines, other directories).
  License: CC BY-SA 4.0 (credit "The Helpers, spiteivist.com/helpers/" and share alike). Hidden listings are left out.
  Nothing to edit here: it's made from src/content/helpers/ every time the site builds.
*/
import { getHelpers } from '../../lib/helpers-list';

export async function GET() {
  const helpers = (await getHelpers()).map(({ id, data }) => {
    const { hidden, not_a_duplicate_of, ...d } = data;
    return { id, page: `https://spiteivist.com/helpers/${id}/`, ...d };
  });
  const out = {
    title: 'The Helpers',
    source: 'https://spiteivist.com/helpers/',
    license: 'CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/',
    credit: 'The Helpers, spiteivist.com/helpers/',
    rules: 'https://spiteivist.com/helpers/rules/',
    helpers,
  };
  return new Response(JSON.stringify(out, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8' } });
}
