# The Helpers: what the categories and the community tags should be

Reviewed 8 Dec 2026 against `src/data/helpers.yaml`, `src/content.config.ts`, `src/content/helpers-rules.mdx`
and the listings added this week. Every claim about how other directories do it has a link at the bottom.

## The short version

- Nineteen categories were answering "what kind of help". Thirteen tags were answering "is it safe for me
  here". But four of those tags are really "who is this for", and one word — `youth` — was doing duty as
  both a category and a tag.
- Three whole kinds of need had nowhere to go: **immigration**, **domestic violence**, and
  **pregnancy and birth**. All three are now categories, and they filled up on day one.
- `harm-reduction` was a category and a tag with two different meanings. The tag is now `no-abstinence`.
- The `immigrant` tag asked for two promises at once, and almost no organization publishes both. It is now
  two tags: `immigrant` and `no-ice`.
- The thing that decides whether this directory works is not the words. It is **ZIP codes**, and only
  Wisconsin had them. See §7.

## 1. Two lists are answering three questions

| Question a visitor is really asking | Where it lives now | What breaks |
| --- | --- | --- |
| What kind of help is this? | `categories` | Fine. It is the right axis and the right size. |
| Will I be safe walking in? | `tags` (queer, trans, no-cops…) | Fine alone. Undermined by the next two rows. |
| Who is this for? | Some `tags` (`youth`), some `categories` (`veterans`, `elders`, `disability`) | A food pantry that mostly serves elders never shows up under "Older people" unless a researcher remembers to add a second category. Nothing checks. |
| Who runs it? | `tags` (`black-led`, `indigenous`…) | Mixed into the same list as safety promises, so "run by us" and "won't call the cops on me" look like the same kind of claim. They are not. |
| What does it take to get in the door? | `access` + `cost` | Good. `access` is the most honest list on the site. |

Both big systems in this field settled on splitting "what they do" from "who they serve". 211's own
taxonomy document says it avoids

> "splitting services which are essentially the same only on the basis of the different groups that utilize them"

and keeps target populations as a separate last section, "the WHO facet". findhelp did the same thing
independently: *Human Services* on one side, *Human Situations* on the other — and puts Veterans, Teens,
Seniors, Foster Youth and Transgender or Non-Binary in the second list, not the first.

**The cheapest fix that doesn't rebuild the site:** keep every id. Add `group:` to each tag —
`safe-for`, `led-by`, `policy` — and render the filter panel as three labelled rows instead of one. Then
render the four population categories (`youth`, `elders`, `veterans`, `disability`) as a second filter
called **"Who it's for"**, same ids, so `food` + `veterans` can finally be asked as one question. No
listing has to be rewritten. That is a YAML change and a template change, nothing else.

## 2. Every category, with a verdict

| id | Label now | Verdict | Why |
| --- | --- | --- | --- |
| `food` | Food | keep | Covers pantries, SNAP, meals, formula. Nothing to split. |
| `housing` | Housing and shelter | **split** | "A bed tonight" and "my landlord filed an eviction" are different emergencies with different phone numbers. Proposed: `shelter` + `housing`. Two files to re-file today, so this is the cheapest it will ever be. |
| `utilities` | Utilities and bills | keep, reword | "Bills" overlaps `money`. Call it **Energy and water bills** so the two don't compete. |
| `health` | Health | keep | Primary care, prescriptions, coverage, HIV. |
| `dental` | Teeth | keep | Deliberately finer than 211. People type "teeth" and "dentist". |
| `childcare` | Child care | keep, label fixed | Was "Child care and family", which promised foster, adoption and parenting support the id never covered. |
| `prison` | Prison, jail and reentry | keep for now | Four things in one: bail, what happens inside, coming home, and records. Split when it passes ~30 listings; not worth it at 12. |
| `work` | Work and unions | keep | Unions legitimately live here and in `organizing`. Both is correct. |
| `mental-health` | Mental health | keep | Crisis lines, therapy, peer support. |
| `repro` | Abortion and reproductive care | keep, label reworded | Leads with the word people search. Deliberately finer than 211's "family planning". |
| `gender-care` | Gender-affirming care | keep | No equivalent in any national taxonomy, which is exactly why it has to exist. |
| `harm-reduction` | Harm reduction | keep, tag renamed | The service category stays. The tag that shared its name is now `no-abstinence`. |
| `legal` | Legal help | keep, label narrowed | Immigration moved out. Eviction, benefits appeals, family law, consumer, records stay. |
| `immigration` | Immigration and detention | **added** | Status, asylum, detention, bond, know-your-rights. Six listings the first day. It was buried inside `legal`, where nobody filters for it. |
| `dv-safety` | Domestic violence and safety | **added** | The biggest hole in the original list. Hotlines, shelter, protective orders, advocacy, trafficking. |
| `money` | Money and benefits | keep, consider split | Cash, benefits enrollment, tax credits. Debt is a different service — see §3. |
| `disability` | Disability | keep | A population wearing a category's coat, but "disability services" is a real service type (benefits, access, advocacy). It earns its place. |
| `transport` | Getting around | keep | Thin, high-stakes. Dialysis and chemo rides. |
| `internet` | Phone and internet | keep | Merge candidate into `utilities` later. Lifeline is a bill program; a refurbished laptop isn't. |
| `mutual-aid` | Mutual aid | keep | No equivalent anywhere. Neighbors redistributing money and goods is not a charity category. |
| `organizing` | Organizing and action | keep | Campaigns, tenant unions, unions, copwatch. Overlaps `work` and `housing` on purpose. |
| `pregnancy` | Pregnancy, birth and babies | **added** | Doulas, midwives, diapers, formula, car seats. Fell between `repro` (abortion) and `childcare` (someone else's kids) and got lost in the gap. |
| `education` | School and learning | **added** | GED, ESL, literacy, scholarships, prison education. 211 has a whole Education branch; we had nothing. |
| `youth` | Youth on their own | **added** | Runaway and homeless youth, foster youth, drop-in centers. Not the same as child care. See §6 for the tag that shares the word. |
| `elders` | Older people | **added** | Aging services are their own delivery system — Area Agencies on Aging, SHIP, elder abuse — and a 70-year-old looks for them by name. |
| `veterans` | Veterans | **added** | You asked for it, and it earns it: VA eligibility is a maze nobody should have to reverse-engineer alone. |

That's 19 → 26. The category dropdown only shows categories that have listings (`usedCats` in
`src/pages/helpers/index.astro`), so a new category costs nothing until something is filed under it.

## 3. Proposed, and what each one costs

| Change | Cost | Why it's worth it |
| --- | --- | --- |
| Split `housing` → `shelter` + `housing` | Re-file 2 listings, one YAML line | The single most common emergency search is "a bed tonight". Right now it returns tenant unions. |
| Add `debt` | 1 line, re-file ~4 listings | Medical debt, court debt, student loans and payday loans are a different service from SNAP enrollment, with different organizations. Nothing in the list names debt today. |
| Add `disaster` | 1 line + listings | Fire, flood, evacuation. 211 carries Disaster Services as its own branch. It's the one search where "come back tomorrow" is not an answer. |
| Add `environment` | 1 line + listings | Mold, lead, pests, bad air. Renters' problems that 211 keeps in its own branch and findhelp hides under housing. |
| `pets`, `funeral`, `clothing` | wait | Real needs, too thin to split yet. Add when there are 5+ listings each. `pets` will come first — pet food and DV pet fostering. |
| Make `cost` a list | Schema change, 1 line | A clinic can be free for some people and sliding-scale for others. One value forces a lie or a blank. |
| `deaf` tag | Reword or retire | It promises two things: "we can get an interpreter" (already covered by `access: interpreters`) and "Deaf people run this / vouch for it". Pick one. |
| County places for rural areas | Brief change only, no code | The parser already accepts `"Vernon, WI"`. Most of the country has no city listing within reach; a county is the honest unit there. The brief should say so. |

## 4. The community tags, one by one

Three different kinds of claim are in one list. That is the main finding of this review.

| Tag | Kind of claim | Verdict |
| --- | --- | --- |
| `queer` | promise | keep. Checked separately from `trans` on purpose, and that was right. |
| `trans` | promise | keep. The most load-bearing tag on the site. |
| `immigrant` | promise | **redefined**: they say out loud they serve you whatever your status. That half is checkable. |
| `no-ice` | promise | **new**. The other half — they don't hand information to ICE. An org can do the first without the second, and in some states some programs are required to report. Two promises, two tags, like queer and trans. |
| `no-cops` | promise | keep. |
| `no-preaching` | promise | keep. Faith-run groups qualify when they say so, and several did. |
| `no-abstinence` | promise | **renamed** from `harm-reduction`. The old name was also a category, and a researcher filing a syringe program would tag it by reflex. Now the tag says what it promises. |
| `sex-work` | promise | keep. Note reads "no judgment, no rescue missions", which is the actual promise. |
| `youth` | promise wearing a population's name | keep, label narrowed to "Welcomes youth on their own", so the promise is specific and doesn't collide with the `youth` category. |
| `black-led` `indigenous` `bipoc-led` `disabled-led` | fact | keep. A Black-led group can carry both `black-led` and `bipoc-led`; that's correct, not a duplicate. |
| `deaf` | fact dressed as a promise | see §3. |

**One contradiction is now impossible to ship.** `access: sober` (sobriety required) and
`tag: no-abstinence` (no sobriety test) could sit on the same listing and the build said nothing. There
is now a check in `src/content.config.ts` that stops the build and says which file. A sober-living house
is a legitimate listing; promising the opposite on the same card is not.

## 5. What changed in the repo today

| File | Change |
| --- | --- |
| `src/data/helpers.yaml` | +7 categories (`immigration`, `dv-safety`, `pregnancy`, `education`, `youth`, `elders`, `veterans`); labels reworded (`legal`, `repro`, `childcare`, `utilities` advice left as a proposal); tag `harm-reduction` → `no-abstinence`; tag `immigrant` redefined; **+1 tag** `no-ice`; +3 `access` facts (`kids-welcome`, `delivery`, `sober`); comments recording the five deliberate over-splits. |
| `src/data/places.json` | **New.** ZIP prefixes for 33 states and 20 cities/counties, generated from the public US ZIP dataset. This is what makes ZIP search work outside Wisconsin. Not hand-edited. |
| `src/lib/helpers.ts` | Merges `places.json` into `settings.places`, so the hand-written YAML keeps the nicknames and the generated file keeps the ZIP table. |
| `src/content.config.ts` | Guard: a listing can't be `access: sober` and `tag: no-abstinence` at once. |
| `docs/helpers-research-brief.md` | Tag list and category list updated; `no-ice` explained; `no-abstinence` vs the `harm-reduction` category spelled out. |
| `src/content/helpers-rules.mdx` | Untouched. The promises it describes still hold. |

## 6. One word, two lists

`youth` is a category ("Youth on their own" — services for young people) and a tag ("Welcomes youth on
their own" — a promise that a 16-year-old alone will be taken seriously). I kept both, because they
answer different questions, and narrowed the tag's label so the two can't be confused in the filter
panel. If it still causes trouble in practice, the tag is the one to drop: the category already does the
filtering, and the tag is the harder promise to check.

## 7. The ZIP problem (this is the one that decides whether the directory works)

Search today works like this: a listing says `places: ["Milwaukee, WI"]`, and the page matches a typed
ZIP against `zips:` for that city in `src/data/helpers.yaml`. If a city has no entry there, its listings
are **invisible to every ZIP search** — they only match if someone types the city name.

Before this week, the only keys in that table were `WI` and `Milwaukee, WI`. Which means the site could
take a Milwaukee ZIP and nothing else. A visitor in Chicago, Detroit or Houston typing their ZIP would
have been shown national helplines and told nobody was listed near them.

What I did: `src/data/places.json` now holds a ZIP prefix list for every state and for every city or
county a listing names, generated from the public US ZIP dataset rather than typed by hand. A prefix only
belongs to a city when that city owns at least a fifth of the ZIPs in it and is the biggest name there;
a prefix belongs to a county when three fifths of its ZIPs sit in that county. Anything murkier is left
out, because a wrong prefix sends someone across a state. `src/lib/helpers.ts` merges the file in, so
`helpers.yaml` stays the thing you edit and the ZIP table stays the thing you never touch.

What's still needed:

1. **Put the generator in the repo.** The data is committed; the script that made it lived outside the
   repo for a week. It should be `scripts/places.mjs` next to an `npm run places`, so the table can be
   regenerated when new cities are added, and so nobody has to trust a file with no visible origin.
2. **Counties for rural coverage.** A county is the honest unit where there is no city within 40 miles.
   The parser already accepts `"Vernon, WI"`; the brief needs to say to use it.
3. **Say when nobody is near.** The page already does this ("Nothing listed for X yet") — keep it
   honest and loud. A national helpline is not a local helper, and pretending otherwise is how people
   stop trusting the list.

## 8. If you only do three more things

1. Generate the ZIP table (§7). Without it, none of the listings added this week are findable by ZIP
   outside Wisconsin, and that is the whole feature.
2. Split `housing` into `shelter` and `housing`. It is two files today and forty tomorrow.
3. Give "who it's for" its own filter row (§1). It turns 26 categories into a question people can
   actually ask: food I can get as a veteran, a clinic that won't call cops on a trans teenager.

## Sources

- 211 HSIS, *Introduction to Structure and Contents* (ten service categories, the WHO facet, and the
  quote about not splitting services by target group):
  <https://211hsis.org/library/Intro_to_Structure_and_Contents.pdf>
- 211 LA, on the ten categories: <https://www.211la.org/our-technology>
- AIRS problem/need list including Disaster Services, Transportation and Utilities:
  <https://211ventura.org/airs-categories>
- findhelp, *Open Eligibility* (Human Services vs Human Situations):
  <https://go.findhelp.com/hubfs/Partnerships/OpenEligibilityProject.pdf>
- National Domestic Violence Hotline, get help (Native, Deaf and teen lines):
  <https://www.thehotline.org/get-help/>
- Trans Lifeline resource library, as an example of topic lists mixing need and identity:
  <https://translifeline.org/resources/>
- Note: `211taxonomy.org` returned 503 with a sunset notice on 2026-12-08, and the licensed term list
  is subscription-only, so everything below AIRS's ten top-level names is inference from branch names.
