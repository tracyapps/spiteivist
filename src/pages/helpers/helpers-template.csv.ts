/*
  /helpers/helpers-template.csv : a blank spreadsheet for adding helpers in bulk, with one example row.
  Import it on the dashboard (/admin/import/). The columns match the full-list download (/helpers/helpers.csv),
  so either one can be filled in and imported. Nothing to edit here: the example comes from src/data/helpers.yaml.
*/
import { settings } from '../../lib/helpers';

const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;

export async function GET() {
  const cols = ['id', 'name', 'url', 'phone', 'text', 'what', 'categories', 'places', 'tags', 'access', 'cost', 'languages', 'hours', 'address', 'checked', 'source'];
  const example = [
    'example-food-pantry', 'Example Food Pantry (delete this row)', 'https://example.org/pantry', '(414) 555-0100', '',
    'Free groceries every Tuesday. No ID, no questions.', 'food; mutual-aid', 'Milwaukee, WI; online', 'no-cops; no-preaching',
    'no-id; walk-in', settings.cost[0].id, 'Spanish; Hmong', 'Tuesdays 4 to 7 pm', '', new Date().toISOString().slice(0, 10),
    'https://example.org/pantry (checked their page)',
  ];
  const csv = '﻿' + [cols, example].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8' } });
}
