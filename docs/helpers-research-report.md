# The Helpers: what this week added, and how each one was checked

8 Dec 2026. 191 listings, up from 9. Everything here was read on the organization's own site on
2026-12-08, and every listing carries the date someone last checked it.

## The numbers

| | |
| --- | --- |
| Listings | **191** (9 before) |
| Kinds of help covered | 26 of 26 categories |
| Places | 55: 33 whole states, 20 cities and counties, plus anywhere-in-the-US and online |
| Reachable by phone | 105 · by a form or email on their site · the rest |
| Said what it costs | 119 (99 free, 13 sliding scale, 7 paid) |
| Carrying at least one community tag | 44 |
| With a published street address | 33, all of them clinics, pantries, offices or drop-in centres |
| Duplicates found across batches and merged | 10 |

## What's in it

Thinnest at the top, deepest at the bottom:

| Need | Listings | Examples |
| --- | --- | --- |
| Money and benefits | 30 | GetYourRefund, findhelp, Dollar For, EWOC |
| Health | 24 | NAFC free clinics, Remote Area Medical, CDC GetTested |
| Housing | 24 | Covenant House, HUD counselors, Rebuilding Together |
| Food | 23 | WhyHunger, FoodFinder, mRelief, Meals on Wheels |
| Legal | 22 | LawHelp.org, LSC, WomensLaw, Restoration of Rights |
| Prison and reentry | 19 | National Bail Out, Black and Pink, LGBT Books to Prisoners |
| Organizing | 16 | Mutual Aid Hub, DSA, National Lawyers Guild |
| Mental health | 16 | 988, Crisis Text Line, Trans Lifeline, Open Path |
| Domestic violence and safety | 16 | The Hotline, RAINN, StrongHearts, RedRover (pets) |
| Work and unions | 13 | EWOC, Workplace Fairness, Arise Chicago, WRTP |
| Disability | 13 | NDRN, NCIL, AT3, Canine Companions, Deaf Hotline |
| Teeth | 11 | Dental Lifeline, Mission of Mercy, UIC and Marquette dental schools |
| Utilities | 10 | Community Action finder, Dollar Energy, Lifeline, WHEAP |
| Immigration | 9 | ImmigrationLawHelp, RAICES, NIJC, Freedom for Immigrants |
| School and learning | 9 | UW Odyssey, Literacy Network, NLS talking books |
| Harm reduction | 9 | NEXT Distro, Never Use Alone, OnPoint, Chicago Recovery Alliance |
| Older people | 8 | Eldercare Locator, SHIP, NCOA BenefitsCheckUp |
| Youth on their own | 7 | National Runaway Safeline, Covenant House, StandUp For Kids |
| Abortion and reproductive care | 7 | NNAF, NAF hotline, Aid Access, Brigid Alliance |
| Gender-affirming care | 6 | Trans Lifeline, Point of Pride, Howard Brown, FORGE |
| Pregnancy and babies | 6 | National Diaper Bank Network, Cribs for Kids, doula networks |
| Getting around | 6 | Mercy Medical Angels, Sisters Unchained |
| Veterans | 5 | VA.gov, Veterans Crisis Line, DAV, Dryhootch |
| Mutual aid | 4 | Mutual Aid Hub, Shareable's guide, Fireweed |
| Child care | 3 | Child Care Aware's ZIP search, ChildCare.gov |
| Phone and internet | 2 | Lifeline, PCs for People |

## Where it is, honestly

119 of the 191 show up for any ZIP in the country — 116 name `everywhere`, 73 name `online`, and plenty
do both — so **every ZIP in the country now returns something**. Type 99501 in Anchorage and the page
says so plainly: "Nothing listed for 99501 yet. These 119 work from anywhere." That is the main thing
this week bought.

Local coverage is three places, not fifty: **Milwaukee (23), Chicago (15), Madison (8)**, plus La Crosse,
Green Bay, Eau Claire, Whitehall and 12 statewide Wisconsin organizations. Every other city in the
country returns the national list and an honest "nobody listed for that yet".

That is the shape of the problem now: breadth is done, depth is not. One listing in a state is worse than
useless to somebody 200 miles away — it makes the page look populated when it isn't. The next batches
should be one metro at a time, 20+ listings each, until a person in that city can actually get through a
week with what's on the page.

## How each one was checked

1. **Their own site, opened.** Not a directory blurb, not a search snippet. The URL in the file is the URL
   that was read.
2. **Something dated inside 12 months** on that site — a news item, an events calendar, a page
   modification date, a 2026 form. No date, no listing. This is what caught Chicago Community Bond Fund
   (wound down in 2024), CLINIC (nothing since 2023), ABA Free Legal Answers (2022) and Big Door Brigade
   (2022).
3. **Phone, hours and languages from the group itself**, and left blank where they don't publish them.
   72 listings have no cost because nobody said.
4. **A second pass on every tag.** All 191 were re-read afterwards by a separate reviewer whose only job
   was to find the sentence behind each tag. That pass removed tags (Covenant House had `trans` because
   its doors are open to all young people — not the same claim), added 28 more, and then every quote was
   fetched again and matched against the live page.

5. **Every link, again, from a clean machine.** 158 of the 191 answered a plain automated check. 25 refuse
   automated readers with a 403 or a dropped connection — food banks, RAINN, DSA, a few city sites — and
   were read in a browser instead. That pass is how two broken addresses were caught and fixed on the day:
   NFHA had moved its report page, and 988's dedicated LGBTQ+ youth page is now a 404 (the service is
   still described on `/what-to-expect/`, and the tag cites that page instead).

A tag count of 44 out of 191 is the honest number, not a failure. Most organizations never say who they
are safe for, and guessing is how this directory would get someone hurt. Where an org does say it, the
sentence and the link are in the file's comments, above the listing, for good.

## What was refused, and why

Every batch wrote its own rejections with links. The pattern:

- **Closed or dormant:** Chicago Community Bond Fund, Big Door Brigade, AbleData, CLINIC, ABA Free Legal Answers.
- **A dead federal program:** the Affordable Connectivity Program ran out in June 2024 and nothing replaced
  it. Lifeline is the surviving route, and it is on the list.
- **Advocacy with no door to walk through:** Prison Policy Initiative, NILC, most of the "Institute" and
  "Center" world. They went to the report, not the list.
- **A directory wearing an org's name:** NeedyMeds serves an empty app shell to a reader; GoodRx is an ad.
- **Can't verify the promise:** several orgs that plainly serve trans or undocumented people but never say
  so in words. No tag. Look at them again next year.
- **One bad call caught late:** a "crisis pregnancy center" pattern was checked for in the repro batch, and
  the batch refused anything that didn't name abortion as care.

## Bugs this week found in the site itself

- **ZIP search only worked in Wisconsin.** Only `WI` and `Milwaukee, WI` had ZIP prefixes, so a Chicago or
  Houston ZIP matched nothing local. There is now `src/data/places.json` — generated prefixes for all 33
  states and every city and county in the directory — and `src/lib/helpers.ts` merges it in. Without this
  the 191 listings were invisible to the one search most people use.
- **`immigrant` couldn't be earned.** It asked for two promises at once and no org published both. It is
  now `immigrant` plus `no-ice` (see the taxonomy review).
- **A tag could contradict itself.** `access: sober` and `tag: no-abstinence` could sit on one card. The
  build now refuses that combination and names the file.

## What this round did not cover

Fourteen research batches wrote **185 distinct listings; 182 of them are live.** Seven organizations were
caught by two batches at once (Covenant House, Trans Lifeline, Lifeline, National Bail Out, The Bail
Project, EWOC, Legal Action of Wisconsin) and a handful more arrived under two different names (the LSC
legal-aid finder, the homeless-clinic directory, the NDRN P&A finder, the diaper-bank finder). Each time
the better-written file was kept. Nothing a batch found was thrown away without a twin on the list, and
every draft is still in its batch folder under `.research/inbox/`.

Every batch returned usable work and none failed. But three kinds of gap are worth naming plainly,
because they are the difference between "the list is done" and "the list is honest".

**1. Searched, and there is nothing national to list.** The batch reports say so with links:

- A national paratransit or bus-pass program — paratransit is run by each transit agency.
- A national SSI/SSDI appeals organization — the P&As handle service denials.
- A national Native, Latino or Asian-serving food program that takes requests from individuals. The
  Native ones are tribal-local or funder-only. **This is the biggest hole in the food list.**
- Medically tailored meals — only local providers, so: a batch for a city, not the country.

**2. On the assignment, but blocked or out of room.** A second pass would get these:

- EveryoneOn, human-I-T, Air Charity Network, Patient AirLift, Rebuilding Together — bot walls or the
  count cap in the disability batch.
- Al Otro Lado, CAIR Coalition, AAJC — the legal and immigration batch ran out of time verifying
  service area, phone and a 12-month date. They are live and public; they are just not verified.

**3. On the assignment and simply not done.** No batch reported on these, so nothing on the page stands
in for them:

- Peer respite and warmlines (health).
- Post-conviction and habeas help for people already inside (prison).
- Prison visitation, and programmes that get kids to see a parent (prison).
- South Asian, Black and immigrant-specific domestic violence programmes. StrongHearts covers Native
  survivors and the Deaf Hotline covers Deaf survivors; the rest are missing.
- Copwatch and street-level know-your-rights training (organizing).
- Day centres, storage, showers and a mailing address for people sleeping outside. Housing has 24
  listings and almost none of them is this.

**And four categories are thin because the country is thin, not because a batch skipped them:** child
care (3), phone and internet (2), mutual aid (4), veterans (5). Child care help is mostly county-level;
there is no national door to knock on.

| Batch | Asked for | Wrote | Live |
| --- | --- | --- | --- |
| Food | 12 | 11 | 11 |
| Housing and utilities | 12 | 13 | 12 |
| Health, dental, mental health | 12 | 13 | 13 |
| Prison and reentry | 12 | 13 | 13 |
| Legal and immigration | 12 | 12 | 10 |
| Money, benefits, work | 11 | 13 | 13 |
| Abortion, pregnancy, gender care | 12 | 13 | 12 |
| Harm reduction, sex work | 10 | 11 | 11 |
| Disability, transport, internet | 11 | 13 | 13 |
| Violence, youth, family, elders, veterans | 12 | 14 | 14 |
| Organizing and mutual aid | 10 | 10 | 10 |
| Milwaukee | 20 | 24 | 24 |
| Wisconsin | 15 | 18 | 18 |
| Chicago | 12 | 14 | 14 |

The food batch is the only one under its own target, and it says why: everything else on its list was
closed, undated, a volunteer-logistics operation, or a funnel that doesn't reach a person.

## Keeping it going

- Batch size of 20–25 is right. Every batch above that produced at least one duplicate and one wrong
  category, and all of them needed a second pass on tags.
- One metro per batch beats one topic per batch for the next while. The national list is good enough.
- Ask for the evidence file every time. The rejections are as useful as the listings — half of what a
  researcher learns is who *isn't* there any more.
- Re-check dates: the `checked:` field is the whole trust model. A batch of 20 from six months ago should
  be re-opened before a big push, not trusted.
