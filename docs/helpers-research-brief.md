# Brief for researchers: finding helpers for The Helpers

Hand this page to anyone (or any agent) gathering listings for **The Helpers** at spiteivist.com/helpers/.
The rules page people see is `src/content/helpers-rules.mdx`. This brief follows it.

## What you deliver

**One YAML file per helper** in `src/content/helpers/`, sent as a pull request to `tracyapps/spiteivist`.
- Start from `src/content/helpers/_template.yaml`. The file name is the address: `riverwest-food-pantry.yaml` → `/helpers/riverwest-food-pantry/`. Use lowercase letters, numbers and dashes.
- Work on a branch named `helpers/<batch-name>`. Keep each pull request to about 25 listings, grouped by place or kind of help, so tapps can review each one in a single sitting.
- Run `npm run build` before you push. It checks every file against the rules in `src/content.config.ts` and names any file that's wrong.
- Merging the pull request is what publishes the listings. Nothing goes live without tapps.

If you can't open pull requests, fill in the spreadsheet template instead: `https://spiteivist.com/helpers/helpers-template.csv` (same rules, lists separated by semicolons, and a `source` column for how you checked it). tapps imports it on the dashboard.

## Who counts

Groups, programs, clinics, pantries, unions, funds, and neighbors doing the work. National programs and three people with a group chat both count.

**List them only if they're already public about what they do.** Leave them off if being listed could put them, or the people they serve, in danger. Underground networks stay underground.

**Never write down the address of a shelter or safe house.** Don't record any location that ICE, cops or abusers could use to find people. If in doubt, leave the address out.

## Checking each one (required)

1. **Open their own website or page.** Make sure it loads and the program still runs. Look for something posted or updated in the last 12 months.
2. **Take the phone number and hours from the group's own site**, not from a directory.
3. **Set `checked:` to the date you did this.** Set `added:` to the same date.
4. **Search for duplicates** in `src/content/helpers/` by name and by website before making a new file.
5. Put how you checked it in **YAML comments** at the top of the file. Comments never show on the site:
   ```yaml
   # checked: https://their-site.org/programs (page updated 2026-10), called? no
   # found via: https://some-directory.org/...
   ```

## Filling it in

| Field | Rule |
|---|---|
| `name` | Their own name for it. |
| `url` | Must start with `https://`. A social media page is fine. If there's no site, give `phone` or `text`. One of the three is required. |
| `what` | 1 to 3 plain sentences: what help, and who it's for. Use their own facts, but write in your own words. No marketing copy. |
| `categories` | One or more of: `food housing shelter utilities health dental childcare prison work mental-health repro gender-care harm-reduction legal immigration dv-safety money transport internet mutual-aid organizing pregnancy education youth elders veterans disability`. `shelter` is a bed tonight (emergency shelter, warming centers, street outreach); `housing` is keeping or finding a home (rent help, eviction, tenants, repairs). A group that does both gets both. If a group is set up for youth on their own, older people, veterans or disabled people, add `youth`, `elders`, `veterans` or `disability` too: those fill the "Who it's for" menu. |
| `places` | `everywhere` (anywhere in the US), `online` (by phone or web from anywhere), a state code like `WI`, or a city or county with its state like `"Milwaukee, WI"` or `"Vernon County, WI"`. Use the official city or county name (rural groups: name the counties they serve). Any US city or county is findable by ZIP automatically; the build warns if a name can't be matched. Put quotes around anything with a comma. |
| `access` | Only what they state: `no-id walk-in wheelchair interpreters childcare kids-welcome delivery sober` |
| `cost` | `free`, `sliding`, `donation` (pay what you can) or `paid`. Leave it out if unknown. |
| `languages` | Languages besides English that they actually serve in, like `[Spanish, Hmong]`. |
| `hours` | Only if the group publishes them. |
| `address` | Only for public places like clinics and pantries. Never for shelters. |

### Tags are promises

Each tag tells someone it's safe to walk in. **Only add a tag if the group says it about itself, in public**, and put the link in a comment. Don't guess from a name, a photo or a vibe. Queer-affirming and trans-affirming are checked separately, on purpose.

`no-abstinence` is not the same thing as the `harm-reduction` category. The category says what they do (naloxone, syringes, safer use). The tag says nobody will drug-test you or make sobriety a condition of getting help.

`queer trans immigrant no-ice black-led indigenous bipoc-led disabled-led deaf sex-work no-abstinence no-cops no-preaching youth`

- `immigrant`: they say out loud that they serve people whatever their immigration status.
- `no-ice`: they say they don't hand information to ICE, and aren't a mandatory reporter. Separate from `immigrant` on purpose: an org can serve undocumented people and still, in some states and some programs, be required to report. Only tag what they actually say.
- `no-cops`: they say they don't call police, or they're part of a no-cops network.
- `no-preaching`: no faith, prayer or sermon is required. Faith-run groups can qualify if they say so.
- `*-led`: run by that community. Being for that community isn't enough.

### Things only tapps decides

**Don't add `marks:` and don't add `hidden:`.** If you find something worrying, put it in the pull request description with a source link and let tapps decide. Examples: a group funding or partnering with Israeli apartheid or the genocide of Palestinians, a group being unsafe for some people, or a group that has "lost the plot."

That boycott is about the **state and the companies that profit from it. Never Jewish people or Jewish groups.** Jewish-run helpers are welcome on this list like anyone else.

## Good places to start looking

Local 211s, mutual aid hubs, tenant unions, DSA and union locals, the National Network of Abortion Funds, Trans Lifeline's resource lists, harm reduction programs like NEXT Distro and local syringe services, community fridges, bail funds, Native-led land and food projects, and free and low-cost clinic finders. Always follow a directory through to the group's own page, and check there.
