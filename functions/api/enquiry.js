/* POST /api/enquiry — saves an enquiry to D1 and emails it to the site owner.
 *
 * Cloudflare Pages Function. Bindings expected on the Pages project:
 *   DB   D1 database with table `leads`
 *   EMAIL (optional) send_email binding; if absent, CF_EMAIL_TOKEN + CF_ACCOUNT_ID
 *         are used against the Email Sending REST API.
 * Env vars: LEAD_TO (destination), LEAD_FROM (sender on our domain).
 */

const MAX_PER_IP = 3;          // submissions allowed per IP per window
const WINDOW_MINUTES = 15;
const MIN_FILL_MS = 2500;      // a human takes at least this long

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function clean(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

/* Indian mobile: 10 digits starting 6-9, optionally with +91 / 91 / 0 prefix. */
function indianMobile(raw) {
  let d = String(raw || "").replace(/[^0-9]/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9][0-9]{9}$/.test(d) ? d : null;
}

function validEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let data;
  try {
    data = await request.json();
  } catch (e) {
    return json({ ok: false, error: "bad_request" }, 400);
  }

  /* Bot traps: a hidden field a person never fills, and a form filled too fast.
     Both return the normal success shape so a bot learns nothing. */
  if (clean(data.hp, 50) !== "") return json({ ok: true });
  const started = Number(data.t);
  if (Number.isFinite(started) && started > 0 && Date.now() - started < MIN_FILL_MS) {
    return json({ ok: true });
  }

  const name = clean(data.name, 120);
  const phone = indianMobile(data.phone);
  const email = clean(data.email, 160);
  const branch = clean(data.branch, 120);
  const university = clean(data.university, 160);
  const year = clean(data.year, 4);

  const errors = {};
  if (name.length < 2) errors.name = "Please enter your name.";
  if (!phone) errors.phone = "Please enter a 10-digit Indian mobile number.";
  if (email && !validEmail(email)) errors.email = "Please check the email address.";
  if (!branch) errors.branch = "Please choose your branch.";
  if (!university) errors.university = "Please enter your previous university.";
  if (!/^(19|20)[0-9]{2}$/.test(year)) errors.year = "Please choose your completion year.";
  if (Object.keys(errors).length) return json({ ok: false, error: "invalid", fields: errors }, 422);

  const ip = request.headers.get("cf-connecting-ip") || "";
  const country = (request.cf && request.cf.country) || "";
  const ua = clean(request.headers.get("user-agent"), 300);
  const now = new Date().toISOString();

  /* Rate limit by IP. If D1 is unavailable we still want the lead, so a failure
     here is logged and skipped rather than losing the enquiry. */
  try {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM leads WHERE ip = ? AND created_at > ?"
    ).bind(ip, new Date(Date.now() - WINDOW_MINUTES * 60000).toISOString()).first();
    if (recent && recent.n >= MAX_PER_IP) return json({ ok: true });
  } catch (e) {
    console.log("rate limit check failed", e && e.message);
  }

  let id = null;
  try {
    const res = await env.DB.prepare(
      `INSERT INTO leads (created_at, name, phone, email, branch, university, year, country, user_agent, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(now, name, phone, email, branch, university, year, country, ua, ip).run();
    id = (res && res.meta && res.meta.last_row_id) || null;
  } catch (e) {
    console.log("lead insert failed", e && e.message);
    return json({ ok: false, error: "storage" }, 500);
  }

  const lines = [
    "New enquiry from the website",
    "",
    "Full Name: " + name,
    "Mobile Number: +91 " + phone,
    "Email Address: " + (email || "not given"),
    "Engineering Branch: " + branch,
    "Previous University: " + university,
    "Completion Year: " + year,
    "",
    "Received " + now + (country ? " (" + country + ")" : ""),
  ];
  const subject = "New enquiry: " + name + " — " + branch + ", " + year;
  const body = lines.join("\n");

  let mailed = false;
  try {
    if (env.EMAIL && typeof env.EMAIL.send === "function") {
      await env.EMAIL.send({
        to: env.LEAD_TO,
        from: { email: env.LEAD_FROM, name: "University Credit Transfer" },
        reply_to: email || undefined,
        subject,
        text: body,
      });
      mailed = true;
    } else if (env.CF_EMAIL_TOKEN && env.CF_ACCOUNT_ID) {
      const r = await fetch(
        "https://api.cloudflare.com/client/v4/accounts/" + env.CF_ACCOUNT_ID + "/email/sending/send",
        {
          method: "POST",
          headers: {
            authorization: "Bearer " + env.CF_EMAIL_TOKEN,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            to: env.LEAD_TO,
            from: env.LEAD_FROM,
            subject,
            text: body,
            reply_to: email || undefined,
          }),
        }
      );
      mailed = r.ok;
      if (!r.ok) console.log("email send failed", r.status, (await r.text()).slice(0, 300));
    }
  } catch (e) {
    console.log("email send threw", e && e.message);
  }

  /* The lead is stored, so the visitor is told it arrived. If the email failed we
     still say so to the owner in the response log, not to the visitor. */
  return json({ ok: true, id, mailed });
}

export async function onRequestGet() {
  return json({ ok: false, error: "method_not_allowed" }, 405);
}
