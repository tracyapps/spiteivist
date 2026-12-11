/*
  /magnetivism/congress.json : everyone in Congress, for "Who's this going to?".
  The whole list goes to every visitor, so the state they pick never leaves their browser.
  It comes from src/data/congress.json (made by `npm run congress`). Nothing to edit here.
*/
import congress from '../../data/congress.json';

export function GET() {
  return new Response(JSON.stringify({ updated: congress.updated, members: congress.members }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
