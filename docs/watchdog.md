# The Watchdog

A scan that checks Congress every day, so nobody has to. It feeds [/issues/watch/](https://spiteivist.com/issues/watch/), the stories in The Issue, and Magnetivism.

## What happens by itself

| When | What | Where it ends up |
| --- | --- | --- |
| Every day, usually between 10 am and noon Chicago | Status of every bill on the list, and how each member voted on it | The Watchdog page and the state pages |
| Every day | New bills whose titles match a phrase you picked, and what passed or became law | A comment on the **Watchdog** issue on GitHub, which emails you |
| Every day | Watched topics on the House floor schedule for the week | The Watchdog issue |
| Every day | Stock trade reports filed by House members, and newly registered foreign agents | The site |
| Mondays | What each member's campaign took in, how much came from PACs, and which outside groups spent to elect them | The state pages |

On a day with no news, you hear nothing.

**Facts from the official record go live by themselves. New bills never do.** A person has to add a bill to the list first, because a good-sounding title can sit on a terrible bill.

## The one file to edit

`src/data/watchlist.yaml`. It has three parts, explained at the top of the file:

- **topics**: what to listen for. Add a phrase, and new bills with it in the title get reported.
- **bills**: what's on the page. Copy an entry, change the number (`120 hr 1` is H.R. 1 in the 120th Congress) and the words.
- **votes**: what each side of a vote really did, in plain words. Without an entry, a vote still shows up as "Voted yea" or "Voted nay".

When you change the list in a pull request, the scan runs on that branch and fills in the new data, so the preview is real. It also reports each new bill's official title, so a wrong number is easy to catch.

After the scan saves its data to a pull request, GitHub may show the checks as "waiting for approval", because a robot made the last commit. That's normal, and you can still merge.

## Turn on the last piece: a free key

Without a key, the scan borrows a shared one that runs out quickly. The only part that can't work without yours is outside spending (super PACs).

1. Get a free key at [api.data.gov/signup](https://api.data.gov/signup/). It takes a minute and arrives by email.
2. On GitHub, open the repo's **Settings > Secrets and variables > Actions > New repository secret**.
3. Name it `DATA_GOV_KEY`, paste the key, save.
4. Go to **Actions > Watchdog > Run workflow** to fill in the numbers right away.

## What it can't see

- Senators' stock trades. The Senate only lets people look those up by hand, so the page links there.
- Bills are matched by title. A bill with a boring title can slip by.
- Lobbyists' meetings with members. Those are buried in PDFs.
- State legislatures. That's a different set of records.

## When a new Congress starts

Every bill that didn't pass dies on January 3 of each odd year. The page marks those "Died with the last Congress" by itself, and the scan switches to the new one. When a bill comes back, it has a new number: add it as a new entry, and keep the old one if its votes are worth remembering.

## If something looks wrong

Open **Actions > Watchdog** on GitHub and click the latest run. The summary lists what it found, and any source that didn't answer. When a source fails, the old numbers stay up until the next day.

For whoever works on the code: the scan is `scripts/watchdog.mjs`, its findings are in `src/data/watch/` (don't edit those by hand), and the page helpers are in `src/lib/watch.ts`.
