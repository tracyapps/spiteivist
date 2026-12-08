/*
  /helpers/helpers.csv : the whole list as a spreadsheet, for anyone to take and use.
  License: CC BY-SA 4.0 (credit "The Helpers, spiteivist.com/helpers/" and share alike). Hidden listings are left out.
  Nothing to edit here: it's made from src/content/helpers/ every time the site builds.
*/
import { getHelpers } from '../../lib/helpers-list';

const day = (d?: Date) => (d ? d.toISOString().slice(0, 10) : '');
// a spreadsheet cell: quoted, with quotes doubled; a leading = + - @ is defused so spreadsheets don't run it as a formula
const cell = (v: unknown) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET() {
  const cols = ['id', 'name', 'url', 'phone', 'text', 'what', 'categories', 'places', 'tags', 'access', 'cost', 'languages', 'hours', 'address', 'added', 'updated', 'checked', 'marks', 'page'];
  const rows = (await getHelpers()).map(({ id, data: d }) => [
    id, d.name, d.url, d.phone, d.text, d.what,
    d.categories.join('; '), d.places.join('; '), d.tags.join('; '), d.access.join('; '), d.cost, d.languages.join('; '),
    d.hours, d.address, day(d.added), day(d.updated), day(d.checked),
    d.marks.map(m => `${m.kind}: ${m.text} (${m.source})`).join(' | '),
    `https://spiteivist.com/helpers/${id}/`,
  ]);
  // the \ufeff at the start tells Excel it's UTF-8, so accents and other alphabets come through
  const csv = '\ufeff' + [cols, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8' } });
}
