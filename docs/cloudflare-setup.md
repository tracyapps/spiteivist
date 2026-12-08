# Putting spiteivist.com on Cloudflare

Everything happens at [dash.cloudflare.com](https://dash.cloudflare.com). Cloudflare renames menus now and then, so if a name below doesn't match exactly, look for the closest one.

**The pieces, in old-school terms**

| What it does                         | Cloudflare calls it                    | Cost at our size |
| ------------------------------------ | -------------------------------------- | ---------------- |
| Where the site's files live          | a **Worker** with static assets        | Free             |
| Runs the little form → email script  | the same Worker (`worker/index.js`)    | Free             |
| Points spiteivist.com at the site    | **Domains & Routes** on the Worker     | Free             |
| Emails you form messages             | **Email Service** (Routing + Sending)  | Free             |
| Stores podcast audio                 | **R2** (a storage bucket)              | Free up to 10 GB |

Do these in order. Steps 1 and 2 put the site online. The rest can wait.

---

## 1. Connect the repo (the site goes online)

1. **Workers & Pages** → **Create application**.
2. Choose **GitHub** (sometimes under "Import a repository"). Sign in to GitHub if asked, and allow Cloudflare to see `tracyapps/spiteivist`.
3. Pick **spiteivist**.
4. Fill in:
   - **Project / Worker name:** `spiteivist` (it must match `name` in `wrangler.jsonc`, or the build fails)
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy` (usually filled in already)
   - **Branch:** `main`
5. **Save and Deploy**. Wait a minute or two.
6. It gives you a preview address like `spiteivist.<your-account>.workers.dev`. Open it and click around.

From now on, every push to `main` rebuilds and publishes the site by itself.

## 2. Point spiteivist.com at it

1. **Workers & Pages** → **spiteivist** → **Settings** → **Domains & Routes** → **Add** → **Custom domain**.
2. Type `spiteivist.com` → **Add domain**.
3. Do it again for `www.spiteivist.com`.

Because you bought the domain at Cloudflare, it sets up the DNS records for you. Give it a few minutes.

## 3. Turn on email for "Pull up a chair"

On the free plan, Cloudflare only sends email to addresses you've verified. That's fine, since the form only ever emails you.

**a. Verify where messages should go**
1. **Email Service** (older menus: **Email**) → **Email Routing**. If asked, turn it on for spiteivist.com and let it add its DNS records.
2. **Destination addresses** → **Add** → your email address.
3. Click the link in the email Cloudflare sends you.

**b. Let spiteivist.com send email**
1. **Email Service** → **Email Sending** → **Onboard Domain** → choose `spiteivist.com` → **Add records and onboard**.
2. DNS takes about 5 to 15 minutes.

**c. Tell the site where to send**
1. **Workers & Pages** → **spiteivist** → **Settings** → **Variables and Secrets** → **Add**.
2. Type: **Secret**. Name: `CHAIR_TO`. Value: the email address you verified in step a.
3. **Deploy**.

It has to be a *Secret*, not plain text, so your address never shows up in this public repo, and so it survives every rebuild.

**Test it:** open Pull up a chair on the live site and send yourself a message. Messages arrive from "Pull up a chair" `chair@spiteivist.com`. If the person left an email address, hitting Reply goes straight to them.

## 4. Nightly rebuild (keeps friends' podcast feeds fresh)

1. **Workers & Pages** → **spiteivist** → **Settings** → **Builds** → **Deploy Hooks** → name it `nightly`, branch `main` → **Create**. Copy the URL.
2. On GitHub: **tracyapps/spiteivist** → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
3. Name: `DEPLOY_HOOK_URL`. Value: the URL you copied.

Anyone with that URL can trigger a rebuild, so keep it in secrets only. If it ever leaks, delete the hook and make a new one.

To test it: GitHub → **Actions** → **Nightly rebuild** → **Run workflow**.

## 5. Podcast audio (when the first episode is ready)

**Make a place for the audio (once)**
1. **R2 object storage** → **Create bucket** → name it `spiteivist-audio`. Cloudflare may ask for a payment card to turn R2 on, even though you stay inside the free 10 GB.
2. Open the bucket → **Settings** → **Custom Domains** → **Add** → `audio.spiteivist.com` → **Connect Domain**. Wait for it to say **Active**.

Use your own domain rather than the `r2.dev` address. Cloudflare rate-limits `r2.dev`, and says it's for testing only.

**For each episode**
1. Open the bucket → **Upload** → drop in the MP3. Name files simply, e.g. `episode-04.mp3`.
2. Its address is `https://audio.spiteivist.com/episode-04.mp3`.
3. Find its exact size in bytes. On a Mac: right-click the file → **Get Info**. The "Size" line shows something like "50,123,456 bytes".
4. In the episode's `index.mdx`, add:
   ```yaml
   audio:
     url: https://audio.spiteivist.com/episode-04.mp3
     bytes: 50123456
   ```
5. Push. The episode now plays in SpiteBox and shows up in the feed.

**Get on Apple Podcasts, Spotify and the rest (once)**
- Add the cover art first: `public/podcast-cover.png`, 3000 × 3000 pixels.
- Submit `https://spiteivist.com/podcast/feed.xml` to [Apple Podcasts Connect](https://podcastsconnect.apple.com) and [Spotify for Creators](https://creators.spotify.com). New episodes show up there on their own after that.

## 6. The Helpers' private inbox (D1 database)

Suggestions and reports from The Helpers go here. **Done on 2026-12-08:** the database `spiteivist-helpers` exists and its ID is in `wrangler.jsonc`.

If you ever need to make it again:
1. **Storage & databases** → **D1 SQL database** → **Create database** → name it `spiteivist-helpers`.
2. Copy its **Database ID** into `wrangler.jsonc` (the `d1_databases` line) and push.

You don't need to make any tables: the Worker makes them the first time someone sends a form.

**To peek at what's come in** (until the dashboard exists): D1 → `spiteivist-helpers` → **Console**, then run
`SELECT id, kind, helper, reason, data, created_at FROM inbox WHERE status = 'open' ORDER BY id DESC;`
You also get an email each morning at 7 (Milwaukee time) with everything new, and reports about someone being unsafe or about apartheid come right away. Both go to your `CHAIR_TO` address from step 3.

## 7. Spam check for the Helpers forms (Turnstile)

1. **Turnstile** (sometimes under **Application security**) → **Add widget**.
2. **Widget name:** `spiteivist forms`. **Hostnames:** `spiteivist.com`. **Widget mode:** **Managed**. **Pre-clearance:** No. → **Create**.
3. It shows two keys:
   - **Site key** (public): put it in `src/data/site.json` as `"turnstileSiteKey": "the-key"`, and push.
   - **Secret key** (private): **Workers & Pages** → **spiteivist** → **Settings** → **Variables and Secrets** → **Add** → type **Secret**, name `TURNSTILE_SECRET`, paste it → **Deploy**.

Do both halves. With only the site key, the forms show the check but nothing verifies it. With only the secret, every form gets turned away, because the pages never ask for the check.

## 8. Optional: slow down form floods (free rate limiting rule)

Turnstile stops almost all bots. If someone still floods the forms by hand:
1. Select the **spiteivist.com** domain → **Security** → **WAF** → **Rate limiting rules** → **Create rule**.
2. Name: `helpers forms`. **If incoming requests match:** URI Path *starts with* `/api/`.
3. **When rate exceeds:** 5 requests per 10 seconds, counted per IP. **Then:** Block, for 10 seconds. **Deploy**.

The free plan includes one rule like this. Cloudflare counts addresses only to apply the limit; the site never sees or stores them.

---

## 9. Your Helpers dashboard (/admin/)

The dashboard lets you read the inbox, publish suggestions, edit listings and add marks, all from the browser. It has three locks: Cloudflare Access only lets your email in, the Worker checks Access's signed pass again on every request, and Publish uses a GitHub key that can only touch this one repo.

**A. Lock /admin/ with Cloudflare Access (free for up to 50 people)**
1. Cloudflare dashboard → **Zero Trust**. If it's your first time, pick a team name (any word, like `spiteivist`) and the **Free** plan.
2. **Access controls** → **Applications** → **Create new application** → **Self-hosted and private**.
3. **Add public hostname**: Domain `spiteivist.com`, Path `admin`. Then **Add public hostname** again: Domain `spiteivist.com`, Path `api/admin`. Both need to be in the same application.
4. **Access policies** → create a policy. Name: `just me`. Action: **Allow**. Include → **Emails** → your email. Save.
5. Login method: **One-time PIN** is fine (Access emails you a code). Session duration: 24 hours or a week, your call. **Create**.

**B. Tell the Worker which Access to trust**
1. Still in Zero Trust: **Access controls** → **Applications** → your app → **Edit** → **Additional settings**. Copy the **Application Audience (AUD) Tag**.
2. Your team name is the first part of your team domain (`<team>.cloudflareaccess.com`), shown under **Settings**.
3. **Workers & Pages** → **spiteivist** → **Settings** → **Variables and Secrets** → **Add**, type **Secret**, for each:
   - `ACCESS_TEAM`: just the team name, like `spiteivist`
   - `ACCESS_AUD`: the long AUD tag

   (These two aren't really secret. They're saved as Secrets because each push re-deploys from `wrangler.jsonc`, which clears plain variables set in the dashboard. Secrets stay.)

**C. Let Publish write to the repo**
1. GitHub → your picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. Name: `spiteivist helpers dashboard`. Expiration: 1 year (put a reminder in your calendar to make a new one).
3. **Repository access** → **Only select repositories** → `tracyapps/spiteivist`.
4. **Permissions** → **Repository permissions** → **Contents** → **Read and write**. Nothing else.
5. **Generate**, copy it, and add it in Cloudflare as a Secret named `GITHUB_TOKEN` (same place as step B3). GitHub only shows it once.

**D. Try it.** Open `https://spiteivist.com/admin/`. Access asks you to sign in (any login method you set up in Cloudflare One works), then the inbox opens. If it says **Locked**, the box says exactly which part to fix:
- *No Cloudflare Access sign-in came with this page:* the Access app doesn't cover that address yet. Check both paths in step A3.
- *Signed in through … but ACCESS_TEAM says …:* set `ACCESS_TEAM` to the first part of the address it names. The whole domain works too.
- *For a different Access app than ACCESS_AUD:* copy the AUD tag again (step B1). If you made two apps (one per path), put both tags in `ACCESS_AUD` with a comma between them.

**The thank-you email.** On the free plan the Worker can only email you, so after you publish a suggestion from someone who asked to hear back, the dashboard shows **Send the thank-you**: it opens your own mail app with the note written. Then press **Sent. Forget their email**. If you ever move to Workers Paid, add a Secret `THANK_YOU_AUTO` = `on` and it sends by itself.

---

## If something goes wrong

- **The build failed:** Workers & Pages → spiteivist → **Deployments** (or **Builds**) → open the failed one → read the log. A content mistake names the file and the field (for example an episode `duration` written wrong). Fix that file and push again.
- **The form says it didn't send:** check that step 3 is done and the `CHAIR_TO` secret is saved. The Worker's **Logs** tab shows the reason.
- **A Helpers form says it didn't go through:** usually the spam check. Check that both halves of step 7 are done. The Worker's **Logs** tab shows the reason.
- **The dashboard says Locked:** step 9B. **It says Publishing is not set up:** step 9C. **Publish says GitHub said 403 or 404:** the GitHub key expired or can't see the repo, so make a new one (9C). **GitHub said 409 or 422:** someone changed that file at the same moment, or `main` only accepts pull requests (repo **Settings** → **Rules**): reload and try again, or allow the key to push to `main`.
- **Rolling back:** Workers & Pages → spiteivist → **Deployments** → pick an earlier one → **Rollback**.
