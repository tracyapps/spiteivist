#!/usr/bin/env node
/*
  npm run watchdog : the daily scan behind /issues/watch/ and the "Watchdog" issue on GitHub.
  What to look for lives in src/data/watchlist.yaml. That's the file to edit. How it all fits: docs/watchdog.md

  It asks official records only, and each part can fail without breaking the others (yesterday's data stays):
    bills    status and recorded votes for every bill on the list        govinfo.gov (no key needed)
    new      new bills whose titles match a phrase, and anything that passed   api.congress.gov
    floor    what the House plans to vote on this week                     docs.house.gov
    trades   how many stock trade reports each House member filed          disclosures-clerk.house.gov
    agents   who just registered to work for a foreign government          efile.fara.gov
    money    how much each member's campaign took in, and from PACs (Mondays, or --money)   fec.gov (no key needed)
    outside  super PACs and others that spent to elect them (same days)     api.open.fec.gov (needs DATA_GOV_KEY)

  It writes src/data/watch/*.json (don't edit those by hand) and watchdog-report.md (what to tell tapps; not committed).
  DATA_GOV_KEY is a free key from https://api.data.gov/signup/ . Without it, the shared DEMO_KEY works but runs out fast.
*/
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse as yaml } from 'yaml';
import { XMLParser } from 'fast-xml-parser';

const DIR = 'src/data/watch/';
const KEY = process.env.DATA_GOV_KEY || 'DEMO_KEY';
const NOW = process.env.WATCHDOG_DATE ? new Date(process.env.WATCHDOG_DATE) : new Date(); // set WATCHDOG_DATE to pretend it's another day
const TODAY = NOW.toISOString().slice(0, 10);
const DAY = 86400000;
const doMoney = process.argv.includes('--money') || NOW.getUTCDay() === 1;

/* ---------- small helpers ---------- */
const load = (name, empty) => (existsSync(DIR + name) ? JSON.parse(readFileSync(DIR + name, 'utf8')) : empty);
const save = (name, data) => writeFileSync(DIR + name, JSON.stringify(data, null, 1) + '\n');
const list = x => (x == null || x === '' ? [] : Array.isArray(x) ? x : [x]);
const pause = ms => new Promise(r => setTimeout(r, ms));
/* a name as plain words with spaces around them, so "Lee" matches "Susie Lee" but not "Ashleen" */
const words = s => ` ${String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z]+/g, ' ').trim()} `;
const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false });

async function get(url, as = 'text', headers = {}) {
  for (let tries = 1; ; tries++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'spiteivist-watchdog', ...headers }, signal: AbortSignal.timeout(60000) }).catch(e => ({ ok: false, status: e.message }));
    if (res.ok) return as === 'json' ? res.json() : as === 'bytes' ? Buffer.from(await res.arrayBuffer()) : res.text();
    // a "no such page" or "you've asked too much" won't change in a few seconds, so only retry the rest
    if (tries === 3 || res.status === 404 || res.status === 429) throw new Error(`${new URL(url).hostname} said ${res.status} for ${new URL(url).pathname}`);
    await pause(3000 * tries);
  }
}
const gov = url => get(url, 'json', { 'X-Api-Key': KEY });

/* a file from inside a zip */
async function unzip(url, file) {
  const dir = mkdtempSync(join(tmpdir(), 'watchdog-'));
  try {
    writeFileSync(join(dir, 'x.zip'), await get(url, 'bytes'));
    return execFileSync('unzip', ['-p', join(dir, 'x.zip'), file], { maxBuffer: 2e8 }).toString('utf8').replace(/^\uFEFF/, '');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* A Congress lasts two years and starts at noon on January 3rd of every odd year: the 119th ends as the 120th begins, January 3, 2027. */
const congressOn = d => Math.floor((new Date(d.getTime() - 2 * DAY).getUTCFullYear() - 1789) / 2) + 1;
const CONGRESS = congressOn(NOW);
const KINDS = { hr: 'H.R.', s: 'S.', hres: 'H.Res.', sres: 'S.Res.', hjres: 'H.J.Res.', sjres: 'S.J.Res.', hconres: 'H.Con.Res.', sconres: 'S.Con.Res.' };
const PAGES = { hr: 'house-bill', s: 'senate-bill', hres: 'house-resolution', sres: 'senate-resolution', hjres: 'house-joint-resolution', sjres: 'senate-joint-resolution', hconres: 'house-concurrent-resolution', sconres: 'senate-concurrent-resolution' };
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const billPage = (c, kind, n) => `https://www.congress.gov/bill/${nth(c)}-congress/${PAGES[kind]}/${n}`;

/* ---------- what we already know ---------- */
mkdirSync(DIR, { recursive: true });
const watch = yaml(readFileSync('src/data/watchlist.yaml', 'utf8'));
const members = JSON.parse(readFileSync('src/data/congress.json', 'utf8')).members;
const bills = load('bills.json', {});
const votes = load('votes.json', {});
const people = load('people.json', { money: {}, trades: {}, tradesYear: null, moneyCycle: null });
const agents = load('agents.json', []);
const state = load('state.json', { scannedTo: null, flagged: {}, agentsTo: null });

const report = []; // sections of the report: { title, lines }
const troubles = [];
const before = JSON.stringify([bills, votes, people, agents, { ...state, scannedTo: 0 }]);
const say = (title, lines) => { if (lines.length) report.push({ title, lines }); };
async function part(name, work) {
  try { await work(); console.log(`ok       ${name}`); }
  catch (e) { troubles.push(`${name}: ${e.message}`); console.log(`TROUBLE  ${name}: ${e.message}`); }
}

/* the volunteer-kept list of members, for the ID numbers the Senate and the FEC use */
let legislators;
const everyone = async () => (legislators ??= yaml(await get('https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-current.yaml')));
const lisToId = async () => Object.fromEntries((await everyone()).filter(p => p.id.lis).map(p => [p.id.lis, p.id.bioguide]));

/* ---------- 1. the bills on the list ---------- */
await part('bills', async () => {
  const news = [];
  const added = [];
  const problems = [];
  const wanted = new Set();
  for (const w of watch.bills || []) {
    const [c, kind, n] = String(w.bill).trim().toLowerCase().split(/\s+/);
    if (!KINDS[kind]) { problems.push(`"${w.bill}" isn't a kind of bill I know`); continue; }
    const id = `${c}-${kind}-${n}`;
    wanted.add(id);
    const old = bills[id];
    if (old?.over) continue; // its Congress is over, so nothing can change any more
    let b;
    try { b = xml.parse(await get(`https://www.govinfo.gov/bulkdata/BILLSTATUS/${c}/${kind}/BILLSTATUS-${c}${kind}${n}.xml`)).billStatus.bill; }
    catch (e) { problems.push(`${w.bill}: ${e.message}`); continue; }
    const actions = list(b.actions?.item);
    const recorded = actions.flatMap(a => list(a.recordedVotes?.recordedVote)).map(v => v.url);
    bills[id] = {
      number: `${KINDS[kind]} ${n}`,
      congress: Number(c),
      title: b.title,
      sponsor: list(b.sponsors?.item)[0]?.fullName,
      cosponsors: list(b.cosponsors?.item).filter(x => !x.sponsorshipWithdrawnDate).length,
      introduced: b.introducedDate,
      last: { date: b.latestAction?.actionDate, text: b.latestAction?.text },
      law: list(b.laws?.item)[0]?.number,
      votes: [...new Set(recorded)].map(voteId).filter(Boolean),
      url: billPage(c, kind, n),
      // keep checking for two weeks after a Congress ends, because the official record catches up late
      over: Number(c) < congressOn(new Date(NOW.getTime() - 14 * DAY)) || undefined,
    };
    const now = bills[id];
    for (const u of new Set(recorded)) await addVote(u, id, w).catch(e => problems.push(e.message));
    if (!old) added.push(`${w.name}: the official title of [${now.number}](${now.url}) is "${now.title}"`);
    else if ((old.last.text !== now.last.text || old.last.date !== now.last.date))
      news.push(`**${w.name}** ([${now.number}](${now.url})), ${now.last.date}: ${now.last.text}`);
  }
  for (const id of Object.keys(bills)) if (!wanted.has(id)) delete bills[id];
  save('bills.json', bills);
  say('Bills we watch: something happened', news);
  say('Just added to the list (check it\'s the right bill)', added);
  if (problems.length) throw new Error(problems.join('; '));
});

/* how every member voted. House and Senate publish these as XML, one file per vote. */
function voteId(url) {
  const h = url.match(/evs\/(\d{4})\/roll(\d+)/);
  if (h) return `house-${h[1]}-${Number(h[2])}`;
  const s = url.match(/vote_(\d+)_(\d)_(\d+)/);
  if (s) return `senate-${1787 + s[1] * 2 + Number(s[2]) - 1}-${Number(s[3])}`;
  return null;
}
async function addVote(url, bill, w) {
  const id = voteId(url);
  if (!id || votes[id]) return;
  const doc = xml.parse(await get(url.replace(/^http:/, 'https:')));
  const how = {};
  const short = v => ({ yea: 'yea', aye: 'yea', yes: 'yea', nay: 'nay', no: 'nay', present: 'present', 'not voting': 'missed' }[String(v).trim().toLowerCase()] || String(v));
  let v;
  if (id.startsWith('house')) {
    const m = doc['rollcall-vote']['vote-metadata'];
    for (const r of list(doc['rollcall-vote']['vote-data']['recorded-vote'])) how[r.legislator['@name-id']] = short(r.vote);
    v = { chamber: 'house', date: new Date(m['action-date'] + ' UTC').toISOString().slice(0, 10), question: m['vote-question'], result: m['vote-result'] };
  } else {
    const r = doc.roll_call_vote;
    const lis = await lisToId();
    // senators who've since left aren't on the list any more: keep their Senate number, so the totals still add up
    for (const p of list(r.members.member)) how[lis[p.lis_member_id] || p.lis_member_id] = short(p.vote_cast);
    v = { chamber: 'senate', date: new Date(String(r.vote_date).split(',').slice(0, 2).join(',') + ' UTC').toISOString().slice(0, 10), question: r.vote_question_text || r.question, result: r.vote_result };
  }
  const count = k => Object.values(how).filter(x => x === k).length;
  votes[id] = { bill, ...v, totals: { yea: count('yea'), nay: count('nay'), present: count('present'), missed: count('missed') }, url: url.replace(/\.xml$/, '').replace('http:', 'https:'), how };
  if (id.startsWith('senate')) votes[id].url = url.replace('http:', 'https:').replace(/\.xml$/, '.htm');
  save('votes.json', votes);
  say('A vote to put in plain words', [`${w.name}: "${v.question}", ${v.result}, ${votes[id].totals.yea} to ${votes[id].totals.nay}. Add \`${id}\` under \`votes\` in watchlist.yaml.`]);
}

/* ---------- 2. new bills, and anything that passed ---------- */
let scanned = false;
const matches = title => (watch.topics || []).filter(t => t.phrases.some(p => p.startsWith('^') ? title.toLowerCase().startsWith(p.slice(1).toLowerCase()) : title.toLowerCase().includes(p.toLowerCase())));
await part('new bills', async () => {
  // look back a day further than last time: the record gets filled in late. The first look goes back a week.
  const from = new Date(state.scannedTo ? new Date(state.scannedTo).getTime() - DAY : NOW.getTime() - 7 * DAY);
  const stamp = d => d.toISOString().slice(0, 19) + 'Z';
  const listed = new Set((watch.bills || []).map(w => String(w.bill).trim().toLowerCase().replace(/\s+/g, '-')));
  const found = {};
  const laws = [];
  const moved = [];
  // in the first two weeks of a new Congress, also finish reading the old one
  const which = [...new Set([CONGRESS, congressOn(from)])];
  for (const c of which) {
    for (let offset = 0; offset < 20000; offset += 250) {
      const page = await gov(`https://api.congress.gov/v3/bill/${c}?format=json&limit=250&offset=${offset}&sort=updateDate+desc&fromDateTime=${stamp(from)}&toDateTime=${stamp(NOW)}`);
      for (const b of page.bills) {
        const kind = b.type.toLowerCase();
        const id = `${b.congress}-${kind}-${b.number}`;
        if (!KINDS[kind]) continue;
        const line = `[${KINDS[kind]} ${b.number}](${billPage(b.congress, kind, b.number)}) ${b.title}`;
        const last = b.latestAction || {};
        if (/became public law|passed\/agreed to|passed (house|senate)|on passage passed|pass(ed)? the bill|veto/i.test(last.text || '') && last.actionDate >= from.toISOString().slice(0, 10) && state.flagged[id] !== last.text) {
          // skip the post offices and the coins
          if (!/designate the facility|post office|commemorative coin|gold medal/i.test(b.title)) (/public law|veto/i.test(last.text) ? laws : moved).push(`${line} (${last.actionDate}: ${last.text})`);
          state.flagged[id] = last.text;
        }
        if (listed.has(id) || state.flagged[id]) continue;
        for (const t of matches(b.title).slice(0, 1)) {
          (found[t.id] ??= []).push(line);
          state.flagged[id] = 'new';
        }
      }
      if (page.bills.length < 250) break;
    }
  }
  for (const t of watch.topics) say(`New bills that sound like "${t.label}"`, found[t.id] || []);
  say('Became law, or got vetoed', laws);
  say('Passed the House or the Senate', moved);
  // forget flags from Congresses that are long over
  for (const id of Object.keys(state.flagged)) if (Number(id.split('-')[0]) < CONGRESS - 1) delete state.flagged[id];
  scanned = true;
});

/* ---------- 3. what's on the House floor this week ---------- */
await part('House floor', async () => {
  const monday = new Date(NOW.getTime() - ((NOW.getUTCDay() + 6) % 7) * DAY);
  const day = monday.toISOString().slice(0, 10).replaceAll('-', '');
  let doc;
  try { doc = xml.parse(await get(`https://docs.house.gov/billsthisweek/${day}/${day}.xml`)); }
  catch (e) { if (/said 404/.test(e.message)) return; throw e; } // no schedule posted: the House isn't in
  const items = [];
  (function dig(x) { if (x && typeof x === 'object') { if (x['legis-num'] || x['floor-text']) items.push(x); Object.values(x).forEach(dig); } })(doc);
  const names = (watch.bills || []).map(w => bills[w.bill.trim().toLowerCase().replace(/\s+/g, '-')]).filter(b => b?.congress === CONGRESS).map(b => b.number.replace(/\s/g, ''));
  const lines = [...new Set(items.map(i => `${i['legis-num'] || ''} ${i['floor-text'] || ''}`.replace(/\s+/g, ' ').trim()))]
    .filter(t => matches(t).length || names.some(n => t.replace(/\s/g, '').startsWith(n)));
  const fresh = lines.filter(l => !(state.floor || []).includes(l));
  state.floor = lines;
  say('ON THE HOUSE FLOOR THIS WEEK', fresh);
});

/* ---------- 4. stock trade reports (House) ---------- */
await part('trade reports', async () => {
  // the first weeks of January have almost no filings, so keep showing last year until February
  const year = new Date(NOW.getTime() - 31 * DAY).getUTCFullYear();
  const doc = xml.parse(await unzip(`https://disclosures-clerk.house.gov/public_disc/financial-pdfs/${year}FD.zip`, `${year}FD.xml`));
  const trades = {};
  const house = members.filter(m => m.chamber === 'house');
  for (const f of list(doc.FinancialDisclosure.Member)) {
    if (f.FilingType !== 'P') continue; // P = periodic transaction report
    const st = String(f.StateDst).slice(0, 2);
    // match by state and last name; if two members share both, the district decides
    let who = house.filter(m => m.state === st && words(m.name).includes(words(f.Last).replace(/ (jr|sr|ii|iii|iv) $/, ' ')));
    if (who.length > 1) who = who.filter(m => Number(m.district) === Number(String(f.StateDst).slice(2)));
    if (who.length !== 1) continue; // a former member, or a name we can't be sure of
    const [mo, d, y] = f.FilingDate.split('/');
    const date = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
    const t = (trades[who[0].id] ??= { count: 0, last: '', url: '' });
    t.count++;
    if (date > t.last) Object.assign(t, { last: date, url: `https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/${year}/${f.DocID}.pdf` });
  }
  if (Object.keys(trades).length < 5 && Object.keys(people.trades).length > 20 && year === people.tradesYear) throw new Error('almost no trade reports came back, so the old ones were kept');
  people.trades = trades;
  people.tradesYear = year;
});

/* ---------- 5. foreign agents ---------- */
await part('foreign agents', async () => {
  const rows = list((await get('https://efile.fara.gov/api/v1/Registrants/json/Active', 'json')).REGISTRANTS_ACTIVE?.ROW);
  if (rows.length < 50) throw new Error(`only ${rows.length} registrants came back`);
  const iso = s => { const [m, d, y] = String(s).split('/'); return `${y}-${m}-${d}`; };
  const since = new Date(NOW.getTime() - 60 * DAY).toISOString().slice(0, 10);
  const lines = [];
  for (const r of rows.filter(r => iso(r.Registration_Date) >= since)) {
    if (agents.some(a => a.id === r.Registration_Number)) continue;
    await pause(2500); // FARA allows 5 questions every 10 seconds
    const who = await get(`https://efile.fara.gov/api/v1/ForeignPrincipals/json/Active/${r.Registration_Number}`, 'json');
    const clients = list(Object.values(who)[0]?.ROW).map(p => ({ name: p.FP_NAME || p.Foreign_Principal_Name || p.Name, country: p.COUNTRY_NAME || p.Country }));
    const a = { id: r.Registration_Number, name: r.Name, date: iso(r.Registration_Date), clients };
    agents.push(a);
    lines.push(`${a.name}, registered ${a.date}, working for ${clients.map(c => `${c.name} (${c.country})`).join('; ') || 'a client not listed yet'}`);
  }
  const keep = agents.filter(a => a.date >= since).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  save('agents.json', keep);
  say('New registered foreign agents', lines);
});

/* ---------- 6. campaign money ---------- */
// FEC reports for a new two-year cycle don't say much until that July, so show the last full one until then
const year = NOW.getUTCFullYear();
const cycle = year % 2 === 0 ? year : NOW.getUTCMonth() < 7 ? year - 1 : year + 1;
/* FEC candidate number -> member. Skips P numbers (runs for president). */
const fecToId = async () => Object.fromEntries((await everyone()).flatMap(p => (p.id.fec || []).filter(id => /^[HS]/.test(id)).map(id => [id, p.id.bioguide])));

if (doMoney) await part('campaign money', async () => {
  const who = await fecToId();
  const yy = String(cycle).slice(2);
  // the FEC's "all candidates" file: https://www.fec.gov/campaign-finance-data/all-candidates-file-description
  const rows = (await unzip(`https://www.fec.gov/files/bulk-downloads/${cycle}/weball${yy}.zip`, `weball${yy}.txt`)).split('\n').map(l => l.trim().split('|'));
  const money = {};
  for (const r of rows) {
    const id = who[r[0]];
    const raised = Math.round(Number(r[5])); // "total receipts", the same number fec.gov shows
    if (!id || !(raised > 0) || money[id]?.raised > raised) continue;
    const [m, d, y] = (r[27] || '').split('/');
    money[id] = { fec: r[0], raised, pacs: Math.round(Number(r[25])), through: y && `${y}-${m}-${d}` };
  }
  if (Object.keys(money).length < 300) throw new Error(`only ${Object.keys(money).length} members came back, so the old numbers were kept`);
  if (people.moneyCycle === cycle) for (const [id, m] of Object.entries(money)) if (people.money[id]?.outside) m.outside = people.money[id].outside;
  Object.assign(people, { money, moneyCycle: cycle });
});

/* outside groups (super PACs and friends) that spent to elect them */
if (doMoney) await part('outside spending', async () => {
  const who = await fecToId();
  const ids = Object.keys(who);
  const outside = {};
  let asked = 0;
  for (let i = 0; i < ids.length; i += 90) {
    for (let page = 1; ; page++) {
      const r = await gov(`https://api.open.fec.gov/v1/schedules/schedule_e/by_candidate/?${ids.slice(i, i + 90).map(c => `candidate_id=${c}`).join('&')}&cycle=${cycle}&support_oppose=S&per_page=100&page=${page}`)
        .catch(e => { throw new Error(`${e.message}, after ${asked} questions${KEY === 'DEMO_KEY' ? '. It needs the free DATA_GOV_KEY' : ''}`); });
      asked++;
      for (const x of r.results) {
        const id = who[x.candidate_id];
        if (id && x.support_oppose_indicator === 'S' && x.total > 0) (outside[id] ??= []).push({ name: x.committee_name, total: Math.round(x.total) });
      }
      if (page >= (r.pagination?.pages || 1)) break;
    }
  }
  for (const m of Object.values(people.money)) delete m.outside;
  for (const [id, groups] of Object.entries(outside)) {
    if (!people.money[id]) continue;
    groups.sort((a, b) => b.total - a.total);
    people.money[id].outside = { total: groups.reduce((sum, g) => sum + g.total, 0), top: groups.slice(0, 3) };
  }
});

/* ---------- save, and write it up ---------- */
// on a day when nothing changed, don't touch the files, so there's no pointless commit (but never look back more than a week)
const changed = before !== JSON.stringify([bills, votes, people, load('agents.json', []), { ...state, scannedTo: 0 }]);
if (scanned && (changed || !state.scannedTo || NOW - new Date(state.scannedTo) > 6 * DAY)) state.scannedTo = NOW.toISOString();
save('people.json', people);
save('state.json', state);
const body = [
  ...report.map(s => `### ${s.title}\n${s.lines.slice(0, 40).map(l => `- ${l}`).join('\n')}${s.lines.length > 40 ? `\n- …and ${s.lines.length - 40} more` : ''}`),
].join('\n\n');
if (body) writeFileSync('watchdog-report.md', `## The Watchdog, ${TODAY}\n\n${body}\n\nTo put a bill on the site, add it to \`src/data/watchlist.yaml\`. All of this comes from official records.\n`);
else rmSync('watchdog-report.md', { force: true });
console.log(body || 'Nothing new.');
if (troubles.length) console.log(`\nParts that had trouble (old data kept):\n- ${troubles.join('\n- ')}`);
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${body || 'Nothing new.'}\n\n${troubles.length ? 'Parts that had trouble (old data kept):\n- ' + troubles.join('\n- ') : ''}\n`);
