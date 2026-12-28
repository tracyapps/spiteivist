/*
  The Watchdog: gets the list (src/data/watchlist.yaml) and what the daily scan found (src/data/watch/*.json)
  ready for /issues/watch/ and its state pages. Nothing to edit here. How it all works: docs/watchdog.md
*/
import { parse } from 'yaml';
import raw from '../data/watchlist.yaml?raw';
import billData from '../data/watch/bills.json';
import voteData from '../data/watch/votes.json';
import peopleData from '../data/watch/people.json';
import agentData from '../data/watch/agents.json';
import scan from '../data/watch/state.json';
import congress from '../data/congress.json';
import stateNames from '../data/states.json';

type Topic = { id: string; label: string; why: string; phrases: string[] };
type Listed = { bill: string; topic: string; name: string; want: string; note: string; story?: string };
type Words = { what: string; yea: string; nay: string; present?: string; note?: string };
type Bill = { number: string; congress: number; title: string; last: { date: string; text: string }; law?: string; votes: string[]; url: string };
type Vote = { bill: string; chamber: 'house' | 'senate'; date: string; question: string; result: string; totals: Record<string, number>; url: string; how: Record<string, string> };
type Money = { fec: string; raised: number; pacs: number; through?: string; outside?: { total: number; top: { name: string; total: number }[] } };

const list = parse(raw) as { topics: Topic[]; bills: Listed[]; votes: Record<string, Words> };
const records = billData as unknown as Record<string, Bill>;
const allVotes = voteData as unknown as Record<string, Vote>;
const people = peopleData as unknown as { money: Record<string, Money>; trades: Record<string, { count: number; last: string; url: string }>; tradesYear: number; moneyCycle: number };

export const states = stateNames as Record<string, string>;
export const members = congress.members;
export const agents = agentData as { id: number; name: string; date: string; clients: { name: string; country: string }[] }[];
export const scanned = scan.scannedTo ? new Date(scan.scannedTo) : null;
export const { tradesYear, moneyCycle } = people;

/* a Congress starts at noon on January 3rd of every odd year; until then the old one is still going */
export const congressNow = Math.floor((new Date(Date.now() - 2 * 86400000).getUTCFullYear() - 1789) / 2) + 1;
/* the last six weeks before a Congress ends: anything not passed by then dies */
const ends = Date.UTC(1787 + congressNow * 2 + 2, 0, 3);
export const lastDays = ends - Date.now() < 42 * 86400000;
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const day = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const idOf = (bill: string) => String(bill).trim().toLowerCase().split(/\s+/).join('-');

/* stop the build with a clear message when the list has a typo in it */
const topicIds = new Set(list.topics.map(t => t.id));
for (const b of list.bills) {
  if (!/^\d+-(hr|s|hres|sres|hjres|sjres|hconres|sconres)-\d+$/.test(idOf(b.bill))) throw new Error(`watchlist.yaml: "${b.bill}" should look like "120 hr 1".`);
  if (!topicIds.has(b.topic)) throw new Error(`watchlist.yaml: ${b.bill} has the topic "${b.topic}", which isn't in the topics list.`);
  if (!b.name || !b.want || !b.note) throw new Error(`watchlist.yaml: ${b.bill} needs a name, a want and a note.`);
}

/* the topics, each with its bills and what the official record says about them */
export const topics = list.topics.map(t => ({
  ...t,
  bills: list.bills.filter(b => b.topic === t.id).map(b => {
    const record = records[idOf(b.bill)]; // missing until the first scan after you add it
    const shelved = record?.votes.some(v => /motion to (table|refer)/i.test(allVotes[v]?.question) && /passed|agreed/i.test(allVotes[v]?.result));
    const status = record?.law ? 'law' : record && record.congress < congressNow ? 'dead' : shelved ? 'shelved' : lastDays ? 'dying' : 'alive';
    return { ...b, record, status };
  }),
}));

/* every recorded vote on those bills, newest first, with plain words for what each side did */
export const votes = Object.entries(allVotes).map(([id, v]) => {
  const words = list.votes?.[id];
  const listed = list.bills.find(b => idOf(b.bill) === v.bill);
  return {
    id, ...v,
    what: words?.what || `${v.question}: ${listed?.name || v.bill}`,
    note: words?.note,
    says: { yea: words?.yea || 'Voted yea', nay: words?.nay || 'Voted nay', present: words?.present || 'Voted "present"', missed: "Didn't vote" } as Record<string, string>,
  };
}).filter(v => list.bills.some(b => idOf(b.bill) === v.bill)).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

/* one member's record */
export const recordOf = (id: string) => ({
  votes: votes.filter(v => v.how[id]).map(v => ({ id: v.id, what: v.what, date: v.date, url: v.url, how: v.how[id], says: v.says[v.how[id]] || v.how[id] })),
  money: people.money[id],
  trades: people.trades[id],
});

/* $1,234,567 -> "$1.2 million" */
export const dollars = (n: number) => n >= 1e6 ? `$${(n / 1e6).toFixed(1)} million` : n >= 1e4 ? `$${Math.round(n / 1000)},000` : `$${n.toLocaleString('en-US')}`;
export const share = (part: number, whole: number) => { const p = (part / whole) * 100; return p > 0 && p < 1 ? 'less than 1%' : `${Math.round(p)}%`; };
/* the Justice Department shouts its country names: "SAUDI ARABIA" -> "Saudi Arabia" */
export const country = (s: string) => (s || 'country not listed').toLowerCase().replace(/(^|[\s(-])\p{L}/gu, x => x.toUpperCase()).replace(/ (Of|The|And) /g, x => x.toLowerCase());
