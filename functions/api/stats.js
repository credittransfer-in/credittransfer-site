/* GET /api/stats — the two numbers for the daily summary, plus the newest leads.
 *
 * Counts are public (visits, page views, enquiries for today, IST).
 * The newest enquiries (name, branch, year — never phone or email) are returned
 * only when the request carries the stats key.
 *
 * Bindings: DB (D1). Secrets/vars: CF_ANALYTICS_TOKEN, CF_ACCOUNT_ID, STATS_KEY.
 */

const SITE_TAG = "eb62f8a7be204bdcb160e0e0bda974bc"; // Web Analytics site tag
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;          // India, no DST

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=60",
    },
  });
}

/* Start of the current day in IST, expressed as an ISO instant. */
function startOfIstDay(now) {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  const midnightUtc = Date.UTC(
    shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()
  );
  return new Date(midnightUtc - IST_OFFSET_MS);
}

async function analytics(env, sinceIso) {
  const query = `query($account:String!,$site:String!,$since:Time!){
    viewer{ accounts(filter:{accountTag:$account}){
      rumPageloadEventsAdaptiveGroups(limit:1, filter:{siteTag:$site, datetime_geq:$since}){
        count
        sum { visits }
      }
    }}
  }`;
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: {
      authorization: "Bearer " + env.CF_ANALYTICS_TOKEN,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables: { account: env.CF_ACCOUNT_ID, site: SITE_TAG, since: sinceIso },
    }),
  });
  if (!res.ok) return { error: "analytics_http_" + res.status };
  const body = await res.json();
  if (body.errors && body.errors.length) return { error: "analytics_query" };
  const rows = (body.data && body.data.viewer && body.data.viewer.accounts &&
    body.data.viewer.accounts[0] &&
    body.data.viewer.accounts[0].rumPageloadEventsAdaptiveGroups) || [];
  const row = rows[0] || {};
  return {
    visits: (row.sum && row.sum.visits) || 0,
    pageViews: row.count || 0,
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const now = new Date();
  const since = startOfIstDay(now);
  const sinceIso = since.toISOString();

  let enquiries = null;
  let newest = [];
  try {
    const countRow = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM leads WHERE created_at >= ?"
    ).bind(sinceIso).first();
    enquiries = (countRow && countRow.n) || 0;
  } catch (e) {
    console.log("stats count failed", e && e.message);
  }

  const wantsDetail = new URL(request.url).searchParams.get("key");
  if (wantsDetail && env.STATS_KEY && wantsDetail === env.STATS_KEY) {
    try {
      const rows = await env.DB.prepare(
        "SELECT name, branch, year FROM leads WHERE created_at >= ? ORDER BY id DESC LIMIT 2"
      ).bind(sinceIso).all();
      newest = (rows.results || []).map((r) => ({
        name: r.name, branch: r.branch, year: r.year,
      }));
    } catch (e) {
      console.log("stats detail failed", e && e.message);
    }
  }

  const stats = await analytics(env, sinceIso).catch((e) => ({ error: String(e && e.message) }));

  const out = {
    day: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now),
    since: sinceIso,
    enquiries,
    visits: stats.visits === undefined ? null : stats.visits,
    pageViews: stats.pageViews === undefined ? null : stats.pageViews,
  };
  if (stats.error) out.analyticsError = stats.error;
  if (newest.length) out.newest = newest;
  return json(out);
}
