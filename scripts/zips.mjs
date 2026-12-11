#!/usr/bin/env node
/*
  npm run zips : rebuilds src/data/us-zips.json, the ZIP table behind The Helpers' "Where" search.

  It downloads the free US postal code list from GeoNames (https://www.geonames.org, CC BY 4.0), and writes,
  for every state: its 3-digit ZIP prefixes, and the ZIP codes of every city and county in it.
  The site then works out the ZIPs for any place a listing names ("Detroit, MI", "Vernon County, WI")
  while it builds, so a new city never needs this script run again. ZIP codes change slowly: GitHub runs this
  once a month by itself (.github/workflows/zips.yml), and you can run it any time.

  Already have the list? Pass its path to skip the download:  npm run zips -- path/to/US.txt
  Nothing to edit here.
*/
import { readFileSync, writeFileSync, existsSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = 'src/data/us-zips.json';
const OLD = 'src/data/places.json'; // the hand-made table this replaces
const SOURCE = 'https://download.geonames.org/export/zip/US.zip';
const states = JSON.parse(readFileSync('src/data/states.json', 'utf8'));

/* the same tidying the site does when it looks a place up (src/lib/helpers.ts): "St. Paul" and "Saint Paul" match */
const placeKey = s => String(s).toLowerCase()
  .replace(/\s(city and borough|census area|municipality|county|parish|borough)$/, '')
  .replace(/^st\.?\s/, 'saint ').replace(/^ft\.?\s/, 'fort ').replace(/^mt\.?\s/, 'mount ')
  .replace(/[^a-z0-9]+/g, ' ').trim();

async function getList() {
  if (process.argv[2]) return readFileSync(process.argv[2], 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'zips-'));
  console.log(`Downloading ${SOURCE}…`);
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`GeoNames said ${res.status}`);
  writeFileSync(join(dir, 'US.zip'), Buffer.from(await res.arrayBuffer()));
  execFileSync('unzip', ['-o', '-q', join(dir, 'US.zip'), 'US.txt', '-d', dir]);
  return readFileSync(join(dir, 'US.txt'), 'utf8');
}

const text = await getList();
// each line: country, ZIP, place, state name, state code, county, county code, …, latitude, longitude, accuracy
const rows = text.split('\n').map(l => l.split('\t')).filter(r => r.length > 5 && /^\d{5}$/.test(r[1]) && states[r[4]]);
if (rows.length < 30000) throw new Error(`Only ${rows.length} ZIP codes in the list. That looks wrong, so nothing was changed.`);

const out = {};
const byPrefix = {};
for (const [, zip, place, , st, county] of rows) {
  const s = (out[st] ??= { prefixes: [], cities: {}, counties: {} });
  const add = (bag, name) => { const k = placeKey(name); if (k) (bag[k] ??= []).push(zip); };
  add(s.cities, place);
  if (county) add(s.counties, county);
  const p = zip.slice(0, 3);
  (byPrefix[p] ??= {})[st] = (byPrefix[p][st] ?? 0) + 1;
}
// a prefix belongs to a state when that state has at least half the ZIP codes that start with it
for (const [p, counts] of Object.entries(byPrefix)) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const [st, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (n / total >= 0.5) out[st].prefixes.push(p);
}
// space-separated strings keep the file small; sorted so a re-run with no changes is no change
const tidy = bag => Object.fromEntries(Object.keys(bag).sort().map(k => [k, [...new Set(bag[k])].sort().join(' ')]));
const result = {
  about: 'ZIP codes by state, city and county, for The Helpers search. Made by `npm run zips` (scripts/zips.mjs). Do not edit by hand.',
  source: 'GeoNames postal codes (https://www.geonames.org), CC BY 4.0',
  states: Object.fromEntries(Object.keys(out).sort().map(st => [st, {
    prefixes: out[st].prefixes.sort().join(' '),
    cities: tidy(out[st].cities),
    counties: tidy(out[st].counties),
  }])),
};
writeFileSync(OUT, JSON.stringify(result) + '\n');
if (existsSync(OLD)) rmSync(OLD);
console.log(`Wrote ${OUT}: ${rows.length} ZIP codes in ${Object.keys(out).length} states.`);
