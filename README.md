# credittransfer.in

A four-page static site for Edumentora's B.Tech credit transfer promotion.

No build step, no framework, no external requests at runtime. Upload the folder and it runs.

```
credittransfer.in/
  index.html          home, with the enquiry form in the closing band
  process.html        how the transfer runs, step by step
  eligibility.html    who can apply, what documents are needed
  contact.html        phone, WhatsApp, email, offices, enquiry form
  assets/styles.css   all styling
  assets/app.js       enquiry form (composes a WhatsApp message)
  assets/favicon.svg
  assets/manrope-latin.woff2   self-hosted typeface (SIL OFL)
  robots.txt
```

## What is on the site

- Phone and WhatsApp everywhere: +91 97445 87777 (the admissions number published on edumentora.com, shown there as 974458 7777).
- Email: info@credittransfer.in. **The mailbox does not exist yet, so mail sent to it will bounce until it is created.** Phone and WhatsApp are the primary routes on every page; the email sits under them on the contact page and in the footer.
- Offices: Calicut and Kochi, addresses as published on edumentora.com/contact.
- Instagram link: https://www.instagram.com/universitycredittransfer.in

No fees, no guarantees, no year counts or award numbers, and no partner university names. Every page carries the line that the receiving university decides credit acceptance.

## Live Instagram feed

The home page has a marked slot for it: `<div id="ig-feed">` in `index.html`, with a comment block above it. Nothing is connected yet, so the section shows a follow card instead of an empty grid. The grid stays hidden until something renders posts inside it, which means a slow, blocked or broken feed never leaves a blank block on the page.

### Route 1, Instagram's own embed (free, no account needed, but not automatic)

Instagram's Embed button gives you HTML for one post at a time: photo, video, Reel or Guide. There is no official embed that shows a profile's latest posts. Using this route means pasting the code for each new post and removing old ones by hand, which is exactly the manual updating this section is meant to avoid. Fine as a stopgap for two or three showcase posts, not as a live feed.

### Route 2, a third-party feed widget (recommended)

One snippet in `#ig-feed`, connected once to the Instagram account, and new posts appear on their own.

Setup, once:

1. Switch @universitycredittransfer.in to a **Business or Creator** account in the Instagram app (Settings, Account type). Free, takes a minute. Widgets can no longer read personal accounts: Meta closed the old Basic Display API on 4 December 2024, and only professional accounts work with the current Instagram API.
2. Create an account with the widget service and connect Instagram through Meta's login. The service gets read-only access to the account's posts.
3. Copy the embed snippet and paste it inside `<div id="ig-feed">`. That is the only change to the site.
4. Set the post count to 6 and pick a square grid so it lines up with the layout here.

Cost, checked 19 December 2026:

- **Behold** (behold.so): free plan, 1,200 page views a month, one feed, 6 posts, refreshes once a day, small "Behold" logo on hover. Starter is $10/month for 15,000 views, hourly refresh, 50 posts and no logo.
- **Elfsight**: free plan is 200 views a month with branding, which a real site will exhaust quickly. Paid plans go up from there.
- **EmbedSocial**: free widget for one account, branded, with its own view limits.

For a new site, Behold's free plan is the one to try first. If traffic outgrows 1,200 page views a month, the $10 plan is the next step. Nothing needs to be paid to launch.

If the feed breaks (API change, plan lapsed, view limit hit, account disconnected), the grid empties, the follow card comes back, and the rest of the page is untouched. That is the point of the hidden-until-filled slot.

## Going live on the GoDaddy domain

The files are plain HTML, so any web host works. Two routes:

**A. GoDaddy Web Hosting (cPanel)**, the simplest if hosting is already bought there.

1. GoDaddy dashboard, My Products, find the hosting plan, open **cPanel**.
2. Open **File Manager**, go into `public_html`.
3. Delete the placeholder `index.html` GoDaddy puts there.
4. Upload the contents of this folder (all four `.html` files plus the `assets` folder) into `public_html`. Zip the folder locally, upload the zip, then use **Extract**.
5. Visit credittransfer.in. It should load immediately.
6. In cPanel, run **SSL/TLS Status** and make sure AutoSSL is active so the site serves over https. Then in File Manager add this to a new `.htaccess` in `public_html` to force https:
   ```
   RewriteEngine On
   RewriteCond %{HTTPS} off
   RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
   ```
7. In GoDaddy, My Products, Domains, DNS: `A` record on `@` pointing to the hosting IP, `CNAME` on `www` pointing to `@`.

**B. A static host** (Cloudflare Pages, Netlify or Vercel, all free at this size), keeping the domain at GoDaddy.

1. Upload this folder to the host as a static site. No build command, publish directory is the folder itself.
2. In the host's domain settings, add `credittransfer.in` and `www.credittransfer.in`.
3. In GoDaddy DNS, either change the nameservers to the ones the host gives you, or add the `CNAME`/`A` records the host shows.
4. HTTPS is issued automatically.

Either way, nothing needs to be installed on the visitor's side, and the pages weigh about 20 KB each before images.

## The enquiry form

There is no server behind it. On submit, `assets/app.js` validates the name and mobile number, then opens WhatsApp on the visitor's own phone with the details typed into the message box. The visitor presses send. Nothing is stored by the site, and the enquiry arrives on the 97445 87777 WhatsApp like any other message.

If you would rather receive enquiries by email, or want them logged somewhere, sign up for a form service (Formspree, Web3Forms, Google Forms) and replace the `window.open(...)` line at the end of `assets/app.js` with a `fetch` to that endpoint. Everything else can stay.

## Before it goes live, confirm these

1. **Partner universities.** edumentora.com names Glocal University, Radha Govind University, IEC University and Arni University. The site leaves them out until each one is confirmed as a current partner. Once confirmed, they can be added to the home page and the eligibility page.
2. **"UGC-recognised" / "AICTE-approved".** The site says "recognised" without naming the bodies. If every partner university is UGC-recognised, the phrase can go in. It is a claim about the universities, so it needs to be true of each one.
3. **The 50% rule.** The edumentora.com home page FAQ says the B.Tech programme requires at least 50% of coursework completed. The B.Tech page says no single minimum applies and eligibility depends on the university. The site states neither, since the two disagree. If a percentage does apply, it should be added to the eligibility page.
4. **Online exams.** One block on edumentora.com says some universities may allow online exams; the note directly below it says failed subjects must be written offline at the university. The site uses the offline version. Worth fixing on the old site too.
5. **Numbers.** "800+ successful transfers", "16+ years", "163 awards", "5,000+ graduates" and "India's best credit transfer institute" are all left out. They are worth adding once each is documented, because they are the kind of claim a parent will check.
6. **The mailbox.** `info@credittransfer.in` is on the site and does not exist yet. Create it before launch (a Zoho free plan on the domain, or a GoDaddy mailbox, or forwarding to an address he already reads), otherwise email enquiries bounce. Phone and WhatsApp carry the site meanwhile.
7. **Office hours.** Not published anywhere yet, so not on the site.

## Editing

Text lives directly in the `.html` files. Colours and spacing are at the top of `assets/styles.css` in `:root`. The phone number appears as `tel:+919744587777` and `wa.me/919744587777` links, and as text in the footer and contact page; change all of them together.
