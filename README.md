# credittransfer.in

A four-page static site for Edumentora's B.Tech credit transfer promotion, with a content admin at `/admin` so the owner can edit every block himself.

The site is generated: content lives in JSON, templates in HTML, and a small Node script builds the pages. No dependencies, no framework, no network at build time.

```
content/                 the words and numbers, edited through /admin
  site.json              phone, WhatsApp, email, offices, footer, disclaimer
  home.json              home page
  process.json           how it works
  eligibility.json       eligibility and documents
  contact.json           enquire page
src/
  build.js               the build (plain Node, no packages)
  templates/             page templates and shared partials
  assets/                styles.css, app.js, favicon, font, uploads/
  admin/                 Decap CMS: index.html and config.yml
public/                  build output, this is what gets deployed
netlify.toml             build command and publish directory
```

## Build

```
node src/build.js
```

Writes `public/`. Open `public/index.html` to look at it, or serve the folder:

```
cd public && python3 -m http.server 8000
```

Node 18 or newer. Nothing to install.

## Editing content

Everything on the site comes from `content/*.json`. Those files are edited through the admin at `/admin` once the site is on Netlify (see below). Each page has its own form: headline, intro, cards, process steps, eligibility items, documents, questions, the enquiry form, and the contact details in Site settings.

Phone and WhatsApp are stored once, in `content/site.json`, and flow into the header button, the sticky bar on phones, every WhatsApp link, the footer, the contact page and the form's small print. Change the number there and the whole site follows.

The logo is a field in Site settings. Leave it empty and the built-in blue mark is used; upload a square image and it replaces the mark in the header and footer.

## Pages, search and sharing

The build writes four pages plus two search files:

```
index.html                       home
how-credit-transfer-works.html   the process, step by step
credit-transfer-eligibility.html eligibility and documents
enquire.html                     the enquiry page
robots.txt                       allows everything except /admin/
sitemap.xml                      all four pages, lastmod set on each build
```

Each page's `<title>`, meta description and Open Graph text are separate fields in its admin form (`meta` in the JSON). Keep the title under about 60 characters and the description under about 155 so search results and WhatsApp previews show them whole.

Structured data is generated from `content/site.json` and the home page questions, so it stays correct when the offices, phone or FAQ change: Organization, one LocalBusiness per office, WebSite, FAQPage on the home page, and a breadcrumb list on the inner pages. The share image and favicon are files in `src/assets/`; replace them there if the logo changes.

## Deploy on Netlify (free plan)

1. Put this folder in a GitHub repository (private is fine). Free account at github.com if there isn't one.
2. netlify.com, Add new site, Import an existing project, pick that repository. Netlify reads `netlify.toml`, so the build command (`node src/build.js`) and publish directory (`public`) are already set. Deploy.
3. In the Netlify project: **Identity**, Enable Identity. Then under Identity settings, Registration set to **Invite only**.
4. **Identity, Services, Git Gateway**: Enable Git Gateway. This is what lets the admin commit to the repository without the owner having a GitHub account.
5. Identity, Invite users: invite the owner's email. He gets an email, sets a password, and can then log in at `https://credittransfer.in/admin`.
6. Domain management: Add a domain, `credittransfer.in`. Then at GoDaddy either change the nameservers to Netlify's, or add the DNS records Netlify shows (an `A` record on `@` and a `CNAME` on `www`). HTTPS is issued automatically.
7. Visit `/admin`, log in, change something, publish. The commit rebuilds the site, usually in under a minute.

### Password reset

On `/admin`, the login panel has a "Forgot password" link. It asks for the email and sends a recovery link from Netlify Identity, so resetting the password never needs the repository or a developer. A Netlify project owner can also send a recovery email from Identity, Users in the dashboard.

### Free plan limits, checked 19 December 2026

Netlify's free plan is credit-based: **300 credits a month**, hard-capped so it cannot turn into a bill. What uses credits:

| Action | Cost |
| --- | --- |
| Production deploy (every save in the admin is one) | 15 credits |
| Bandwidth | 10 credits per GB |
| Page and asset requests | 3 credits per 10,000 |
| Preview deploys | free |

So the free plan covers roughly 20 publishes a month with light traffic. Editing a lot in one sitting costs one deploy per save, so it is worth batching edits and publishing once. Past that, Personal is $9 a month. Netlify Identity, which is the admin login, is included on all plans at no extra cost.

Sources: netlify.com/pricing, docs.netlify.com (credit-based plans, Identity plans and pricing).

## Other hosts

The built `public/` folder is plain HTML, so it can go anywhere. What changes:

- **GoDaddy hosting (cPanel):** upload `public/` into `public_html`. The site works, but there is no admin: edits mean editing the HTML, or rebuilding and uploading again. No Git, no build.
- **Cloudflare Pages:** works as a static host and will run `node src/build.js`, but Netlify Identity does not exist there, so `/admin` would need a different login: a GitHub account (Decap's GitHub backend, or Pages CMS) or Sveltia CMS Additions on Cloudflare Workers. More moving parts, and none of it is set up.

If the admin matters, Netlify is the shortest path: it is the only one of these where the owner gets an email and password login with an emailed password reset and no GitHub account.

## The enquiry form

No server behind it. On submit, `src/assets/app.js` checks the name and mobile number, then opens WhatsApp on the visitor's own phone with the details written into the message. The visitor presses send, and it lands on the 97445 87777 WhatsApp like any other message. Nothing is stored by the site.

The form appears twice, on the home page and the enquire page, and both are generated from the same `form` block in their JSON. The behaviour lives once, in `app.js`.

## Live Instagram feed

The home page has a marked slot for it: `<div id="ig-feed">` in `src/templates/home.html`, with a comment above it. Nothing is connected yet, so the section shows a follow card instead of an empty grid. The grid stays hidden until something renders posts inside it, so a slow, blocked or broken feed never leaves a blank block on the page.

Instagram's own embed only gives you HTML for one post at a time, and there is no official embed for a profile's latest posts. A third-party widget is the route that stays current by itself. Behold's free plan (1,200 page views a month, six posts, daily refresh, small logo) is the one to start with; Elfsight's free plan is 200 views a month. Either needs the Instagram account switched to Business or Creator, because Meta closed the old Basic Display API on 4 December 2024.

## Before it goes live, confirm these

1. **Partner universities.** edumentora.com names Glocal University, Radha Govind University, IEC University and Arni University. The site leaves them out until each one is confirmed as a current partner.
2. **"UGC-recognised" / "AICTE-approved".** The site says "recognised" without naming the bodies. If every partner university is UGC-recognised, the phrase can go in.
3. **The 50% rule.** The edumentora.com home page FAQ says the B.Tech programme requires at least 50% of coursework completed. The B.Tech page says no single minimum applies. The site states neither.
4. **Online exams.** One block on edumentora.com says some universities may allow online exams; the note under it says failed subjects must be written offline. The site uses the offline version.
5. **Numbers.** "800+ successful transfers", "16+ years", "163 awards", "5,000+ graduates" and "India's best credit transfer institute" are all left out until each is documented.
6. **The mailbox.** `info@credittransfer.in` is on the site and does not exist yet. Create it before launch (a Zoho free plan on the domain, a GoDaddy mailbox, or forwarding to an address he already reads), otherwise email enquiries bounce. Phone and WhatsApp carry the site meanwhile. To hide the address instead, clear the email field in Site settings; the row and the footer link disappear on their own.
7. **Office hours.** Not published anywhere yet, so not on the site.

## How the build works, in one paragraph

`src/build.js` reads `content/*.json` and the templates in `src/templates`, fills them in, and writes `public/*.html`. The template syntax is deliberately small: `{{ value }}` inserts a value, `{{{ value }}}` inserts it raw (for text that already contains markup), `{{#each list}}...{{/each}}` loops, `{{#if value}}...{{else}}...{{/if}}` branches, `{{> partial }}` includes a partial, and `{{ icon "name" }}` drops in one of the inline SVG icons. If a template asks for a value that is missing, the build fails with the name of the field, so a typo cannot ship silently.
