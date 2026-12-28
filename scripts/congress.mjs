#!/usr/bin/env node
/*
  npm run congress : rebuilds src/data/congress.json, the list of who's in Congress that Magnetivism uses
  for "Who's this going to?".

  It downloads the volunteer-kept list at https://github.com/unitedstates/congress-legislators
  (public domain, CC0) and keeps only what the fridge needs: name, state, district, party,
  DC phone number, website and contact form, plus each member's district office phone numbers.

  A new Congress is seated every other January 3rd (next: January 3, 2027), and members come and go in between.
  GitHub runs this every week by itself, and every few hours in early January of odd years while the new
  Congress lands (.github/workflows/congress.yml). You can also run it any time.
  It also writes which Congress the list is (`congress`, like 119) and the day the House terms in it end
  (`termEnds`). After that day the Magnetivism page says the list is catching up, until the new members arrive.
  Nothing to edit here.
*/
import { writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const OUT = 'src/data/congress.json';
const BASE = 'https://raw.githubusercontent.com/unitedstates/congress-legislators/main/';

async function get(file) {
  console.log(`Downloading ${file}…`);
  const res = await fetch(BASE + file);
  if (!res.ok) throw new Error(`GitHub said ${res.status} for ${file}`);
  return parse(await res.text());
}

/* web addresses in the list are typed by volunteers: fix the odd "hhttps://" and drop anything that isn't a real address */
const cleanUrl = u => {
  if (!u) return undefined;
  const fixed = String(u).trim().replace(/^h+ttps?:\/\//, m => (m.includes('https') ? 'https://' : 'http://'));
  try { return new URL(fixed).href; } catch { return undefined; }
};

const people = await get('legislators-current.yaml');
const offices = await get('legislators-district-offices.yaml');
if (people.length < 500) throw new Error(`Only ${people.length} members in the list. That looks wrong, so nothing was changed.`);

const phonesById = {};
for (const o of offices) {
  const list = (o.offices || [])
    .filter(x => x.phone)
    .map(x => ({ city: x.city || '', phone: x.phone }));
  phonesById[o.id.bioguide] = list;
}

const members = people.map(p => {
  const t = p.terms.at(-1); // the current term is the last one
  const site = cleanUrl(t.url);
  return {
    id: p.id.bioguide,
    name: p.name.official_full || `${p.name.first} ${p.name.last}`,
    chamber: t.type === 'sen' ? 'senate' : 'house',
    state: t.state,
    district: t.type === 'rep' ? t.district : undefined, // 0 = the whole state ("at large")
    party: t.party,
    phone: t.phone,
    site,
    form: cleanUrl(t.contact_form) || site,
    offices: phonesById[p.id.bioguide] || [],
  };
}).sort((a, b) => a.state.localeCompare(b.state) || (a.chamber === b.chamber ? (a.district ?? 0) - (b.district ?? 0) : a.chamber === 'senate' ? -1 : 1));

/* Which Congress is this? Every House term in a Congress ends on the same day (January 3rd of an odd year),
   so take the end date most House members share. 2027-01-03 means the 119th Congress (2025 to 2027). */
const ends = {};
for (const p of people) {
  const t = p.terms.at(-1);
  if (t.type === 'rep') ends[t.end] = (ends[t.end] || 0) + 1;
}
const termEnds = Object.entries(ends).sort((a, b) => b[1] - a[1])[0][0];
const congressNumber = (Number(termEnds.slice(0, 4)) - 1791) / 2 + 1;

const data = {
  _about: 'Made by `npm run congress` from github.com/unitedstates/congress-legislators (public domain). Do not edit by hand: changes are overwritten.',
  updated: new Date().toISOString().slice(0, 10),
  congress: congressNumber,
  termEnds,
  members,
};
writeFileSync(OUT, JSON.stringify(data, null, 1) + '\n');
console.log(`Wrote ${members.length} members of the ${congressNumber}th Congress to ${OUT}.`);
