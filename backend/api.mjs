// The site's own API, served from worker.mjs before the asset layer.
// Contract: .shipsite/plan/backend-contract.md. No platform layer, no shim.
//
// Lanes and their keys, per owner-accounts.md:
//   - Sign-in: Google OAuth, GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET secrets.
//     Missing keys are never a 503: GET /api/auth/config answers
//     sign_in_ready:false and start sends the browser back with a reason.
//   - Cloud upscale: Replicate, REPLICATE_API_TOKEN. Missing → 503
//     replicate_not_connected (the UI keeps its not-connected state).
//   - Payments: Waffo Pancake via @waffo/pancake-ts. Preview charges with the
//     PAYMENT_TEST_* keys, production with the live PAYMENT_* keys, chosen by
//     SHIPSITE_ENVIRONMENT, never by sniffing.

import { recordTrialTask } from "./trial-task.mjs";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const SESSION_COOKIE = "iu_session";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}

function errorBody(code, message) {
  return { error: { code, message } };
}

function cors(res) {
  return res;
}

function getCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(/;\s*/)) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq) === name) return decodeURIComponent(part.slice(eq + 1));
  }
  return "";
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function isScriptClient(request) {
  return (request.headers.get("accept") || "").includes("application/json");
}

async function getSession(env, request) {
  const sid = getCookie(request, SESSION_COOKIE);
  if (!sid || !env.DB) return null;
  const session = await env.DB.prepare(
    "SELECT id, user_id, email, expires_at FROM sessions WHERE id = ?"
  ).bind(sid).first();
  if (!session) return null;
  if (session.expires_at && new Date(session.expires_at).getTime() < Date.now()) {
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(sid).run();
    return null;
  }
  return session;
}

function sessionCookie(session, days) {
  const maxAge = Math.floor((days ?? 30) * 86400);
  return `${SESSION_COOKIE}=${encodeURIComponent(session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

// ---- Waffo (payments) -------------------------------------------------------

function payKeys(env) {
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  if (preview) {
    return {
      mode: "test",
      merchantId: env.PAYMENT_TEST_MERCHANT_ID ?? "",
      privateKey: env.PAYMENT_TEST_PRIVATE_KEY ?? "",
      storeId: env.WAFFO_STORE_ID ?? "",
    };
  }
  return {
    mode: "live",
    merchantId: env.PAYMENT_MERCHANT_ID ?? "",
    privateKey: env.PAYMENT_PRIVATE_KEY ?? "",
    storeId: env.WAFFO_STORE_ID ?? "",
  };
}

async function waffoClient(env) {
  const keys = payKeys(env);
  if (!keys.merchantId || !keys.privateKey) return null;
  const { WaffoPancake } = await import("@waffo/pancake-ts");
  return new WaffoPancake({ merchantId: keys.merchantId, privateKey: keys.privateKey });
}

const PLAN_IDS = ["pro", "pro-annual", "pack"];
// This site's Waffo products (store STO_0xR3ZGJXMwWA9BD950t9ET), tagged
// shipsite_project_id=$SHIPSITE_PROJECT_ID and shipsite_tier_id=<tier id> in
// their metadata. One product per tier of the pricing contract, created and
// wired here when the payment platform is connected (the store's earlier
// products priced an abandoned scheme and are archived, not reused).
// One product id per tier per mode: the live ids on production, the test ids
// on the preview (the Worker picks by the environment it runs in, never by
// which keys it finds).
const TIER_PRODUCTS = {
  // Waffo publishes one product from test to production, so the same product
  // ids serve both modes; checkout always charges with the key pair of the
  // environment it runs in ([env.preview] test keys, [env.production] live).
  test: {
    pro: "PROD_7mcoMhdfI0WEp2KD3ZQhxg",
    "pro-annual": "PROD_106kOGNYvm1pjeTkQbnSGi",
    pack: "PROD_3x6hNVxBFvzZhcZ6YJ7oWj",
  },
  live: {
    pro: "PROD_7mcoMhdfI0WEp2KD3ZQhxg",
    "pro-annual": "PROD_106kOGNYvm1pjeTkQbnSGi",
    pack: "PROD_3x6hNVxBFvzZhcZ6YJ7oWj",
  },
};

// Free-first packaging (platform floor free_first_entry_points): the platform
// turns sign-in and payments on together, once the owner adds the Google
// sign-in keys. Until then no page shows a checkout control and the Worker
// sells nothing — /api/pay/status reports ready=false (paid actions stay
// disabled after hydration too) and /api/pay/checkout answers not_connected,
// while keysBound, mode and the product map stay truthful for setup checks.
// When GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET land on the Worker, sales open
// by themselves: no code change is needed (only the pricing page's ctas).
function salesOpen(env) {
  return !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.DB);
}


async function plansFromDb(env) {
  if (!env.DB) return [];
  const { results } = await env.DB.prepare("SELECT id, name, price_usd, billing_period, cloud_credits FROM plans").all();
  return results ?? [];
}

// ---- Route handlers ---------------------------------------------------------

async function authConfig(env) {
  const ready = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.DB);
  return json({ sign_in_ready: ready, provider: ready ? "google" : null });
}

async function authStart(request, env, url) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.DB) {
    if (isScriptClient(request)) return json(errorBody("google_auth_not_configured", "Google sign-in is not configured yet."), 409);
    return Response.redirect(new URL("/?sign_in=google_auth_not_configured", url.origin).toString(), 302);
  }
  const redirectUri = new URL("/api/auth/google/callback", url.origin).toString();
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: crypto.randomUUID(),
    prompt: "select_account",
  });
  if (isScriptClient(request)) return json({ authorize_url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, 302);
}

async function authCallback(request, env, url) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.DB) {
    return Response.redirect(new URL("/?sign_in=google_auth_not_configured", url.origin).toString(), 302);
  }
  const code = url.searchParams.get("code");
  if (!code) return Response.redirect(new URL("/?sign_in=missing_code", url.origin).toString(), 302);
  try {
    const tokenRes = await fetch("https://accounts.google.com/o/oauth2/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: new URL("/api/auth/google/callback", url.origin).toString(),
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) throw new Error(`token_${tokenRes.status}`);
    const token = await tokenRes.json();
    // The id_token comes straight from Google's token endpoint over TLS in this
    // exchange, so its payload is the identity — no extra userinfo request.
    const [, payloadB64] = String(token.id_token || "").split(".");
    if (!payloadB64) throw new Error("id_token_missing");
    const payloadJson = atob(payloadB64.replace(/-/g, "+").replace(/_/g, "/"));
    const info = JSON.parse(new TextDecoder().decode(Uint8Array.from(payloadJson, (c) => c.charCodeAt(0))));
    if (!info.sub || !info.email) throw new Error("id_token_identity_missing");
    const sid = crypto.randomUUID();
    const expires = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    await env.DB.prepare(
      "INSERT INTO sessions (id, user_id, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(sid, info.sub, info.email, new Date().toISOString(), expires).run();
    return new Response(null, {
      status: 302,
      headers: { Location: new URL("/?sign_in=ok", url.origin).toString(), "Set-Cookie": sessionCookie(sid, 30) },
    });
  } catch (err) {
    console.warn(`auth_callback_failed: ${err?.message ?? err}`);
    return Response.redirect(new URL("/?sign_in=failed", url.origin).toString(), 302);
  }
}

async function authMe(request, env) {
  const session = await getSession(env, request);
  if (!session) return json({ signed_in: false });
  return json({ signed_in: true, user_id: session.user_id, email: session.email });
}

async function authLogout(request, env) {
  const sid = getCookie(request, SESSION_COOKIE);
  if (sid && env.DB) await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(sid).run();
  return json({ ok: true }, 200, { "Set-Cookie": clearCookie() });
}

async function payPlan(env) {
  const plans = await plansFromDb(env);
  const keys = payKeys(env);
  const keysBound = !!(keys.merchantId && keys.privateKey && keys.storeId);
  return json({
    provider: "waffo",
    mode: keys.mode,
    keysBound,
    // The contract's entry offer: the credit pack, its cheapest paid tier.
    entry_offer: { tier_id: "pack", label: "Credit pack — 5 cloud upscales for $3.99, one-time, never expires" },
    plans: plans.map((p) => ({
      id: p.id,
      name: p.name,
      price_usd: p.price_usd,
      billing_period: p.billing_period,
      cloud_credits: p.cloud_credits,
    })),
  });
}

async function payCheckout(request, env, url) {
  // Crawler guard: a known crawler user agent gets 403 before any provider
  // session is opened or a checkout_started event is written (owner-accounts.md).
  const ua = (request.headers.get("user-agent") || "").toLowerCase();
  if (/(^|[^a-z])(googlebot|bingbot|gptbot|claudebot|bot|crawler|spider)([^a-z]|$)/.test(ua)) {
    return json(errorBody("crawler_forbidden", "Checkout is not available to crawlers."), 403);
  }
  const planId = url.searchParams.get("plan") || "";
  const productId = TIER_PRODUCTS[payKeys(env).mode]?.[planId] ?? null;
  // A visitor who opens a checkout address in a browser (payments not yet
  // connected, an unknown plan, a provider refusal) lands on the pricing page
  // instead of a raw JSON error; a fetch() caller still reads the JSON body.
  const wantsHtml =
    (request.headers.get("sec-fetch-mode") || "").toLowerCase() === "navigate" ||
    (request.headers.get("accept") || "").includes("text/html");
  const humanPage = (reason) =>
    Response.redirect(new URL(`/pricing/?checkout=${reason}`, url.origin).toString(), 302);
  if (!PLAN_IDS.includes(planId)) {
    return wantsHtml
      ? humanPage("unknown_plan")
      : json(errorBody("unknown_plan", `No plan named "${planId}".`), 400);
  }
  const client = await waffoClient(env);
  const keys = payKeys(env);
  if (!salesOpen(env) || !client || !keys.storeId || !productId) {
    // Free-first: without the owner's sign-in keys on the Worker the platform
    // keeps the site free-first, so no checkout session is ever opened.
    return wantsHtml
      ? humanPage("not_connected")
      : json(errorBody("waffo_not_connected", "Checkout is not connected yet. Please try again later."), 503);
  }
  const session = await getSession(env, request);
  try {
    const result = await client.checkout.authenticated.create({
      productId,
      currency: "USD",
      buyerIdentity: session?.user_id || `guest:${crypto.randomUUID()}`,
      metadata: {
        shipsite_project_id: env.SHIPSITE_PROJECT_ID ?? "",
        shipsite_tier_id: planId,
      },
    });
    // The checkout exists as of this line: the Worker records it itself
    // (owner-accounts.md "Events" — checkout_* is never a page-reported event).
    await writeWorkerEvent(env, "checkout_started", "/pricing/", { plan: planId, mode: keys.mode });
    const checkoutUrl = result.checkoutUrl ?? result.checkout_url;
    // A visitor who clicks a pricing-page link follows the redirect to the
    // hosted checkout; a fetch() caller still reads the JSON body.
    if (wantsHtml && checkoutUrl) {
      return new Response(null, {
        status: 302,
        headers: { Location: checkoutUrl, "Cache-Control": "no-store" },
      });
    }
    return json({ checkout_url: checkoutUrl, plan: planId, mode: keys.mode });
  } catch (err) {
    console.warn(`checkout_failed: ${err?.message ?? err}`);
    return wantsHtml
      ? humanPage("failed")
      : json(errorBody("checkout_failed", "The checkout provider refused the request."), 502);
  }
}

async function payReturn(request, env, url) {
  const orderId = url.searchParams.get("order_id") || "";
  if (!orderId) return Response.redirect(new URL("/pricing/?checkout=missing_order", url.origin).toString(), 302);
  return Response.redirect(new URL(`/pricing/?checkout=ok&order=${encodeURIComponent(orderId)}`, url.origin).toString(), 302);
}

async function payWebhook(request, env) {
  const raw = await request.text();
  const client = await waffoClient(env);
  if (!client) return json(errorBody("waffo_not_connected", "Webhook verification unavailable."), 503);
  // Waffo signs every webhook with its own key, one fixed pair per environment:
  // the Test key on the preview, the Production key on production.
  const sig = request.headers.get("x-waffo-signature") || "";
  const keys = payKeys(env);
  let event;
  try {
    event = client.webhooks.verify(raw, sig, { environment: keys.mode === "test" ? "test" : "prod" });
  } catch (err) {
    console.warn(`webhook_verify_failed: ${err?.message ?? err}`);
    return json(errorBody("invalid_signature", "Webhook signature did not verify."), 400);
  }
  if (!env.DB) return json(errorBody("db_missing", "No database bound."), 500);
  const type = event?.type ?? "";
  const tier = event?.data?.metadata?.shipsite_tier_id ?? event?.data?.tier_id ?? "";
  const amount = Number(event?.data?.amount_usd ?? event?.data?.amount ?? 0);
  const orderId = event?.data?.order_id ?? event?.data?.id ?? crypto.randomUUID();
  if (type.includes("purchase") || type.includes("order.completed") || type.includes("payment.succeeded")) {
    await env.DB.prepare(
      "INSERT INTO orders (id, tier_id, amount_usd, status, created_at) VALUES (?, ?, ?, 'paid', ?) ON CONFLICT(id) DO UPDATE SET status='paid'"
    ).bind(String(orderId), String(tier), amount, new Date().toISOString()).run();
    await writeWorkerEvent(env, "purchase", "/pricing/", { tier: String(tier), amount_usd: amount });
  } else if (type.includes("refund")) {
    await env.DB.prepare("UPDATE orders SET status = 'refunded' WHERE id = ?").bind(String(orderId)).run();
    await writeWorkerEvent(env, "refund", "/pricing/", { tier: String(tier), amount_usd: amount });
  }
  return json({ received: true });
}

async function payPortal(request, env) {
  const session = await getSession(env, request);
  if (!session) return json(errorBody("not_signed_in", "Sign in first."), 401);
  const client = await waffoClient(env);
  if (!client) return json(errorBody("waffo_not_connected", "Billing portal is not connected yet."), 503);
  try {
    const result = await client.customerPortal?.create?.({ identity: session.user_id })
      ?? { portal_url: null };
    if (!result?.portal_url) return json(errorBody("portal_unavailable", "The billing portal is not available for this account."), 503);
    return json({ portal_url: result.portal_url });
  } catch (err) {
    console.warn(`portal_failed: ${err?.message ?? err}`);
    return json(errorBody("portal_failed", "Could not open the billing portal."), 502);
  }
}

async function upscaleCloud(request, env) {
  const session = await getSession(env, request);
  if (!session) return json(errorBody("not_signed_in", "Sign in to use the cloud lane."), 401);
  if (!env.REPLICATE_API_TOKEN) return json(errorBody("replicate_not_connected", "Cloud upscaling is not connected yet. Please try again later."), 503);
  const body = await readJson(request);
  if (!body?.image_url || !body?.scale) return json(errorBody("invalid_input", "image_url and scale are required."), 400);
  if (![2, 4, 8].includes(Number(body.scale))) return json(errorBody("invalid_input", "scale must be 2, 4 or 8."), 400);
  try {
    const res = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers: { authorization: `Bearer ${env.REPLICATE_API_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ version: env.REPLICATE_MODEL_VERSION ?? "", input: { image: body.image_url, scale: Number(body.scale) } }),
    });
    if (!res.ok) return json(errorBody("upstream_error", `Replicate answered ${res.status}.`), 502);
    const pred = await res.json();
    const jobId = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO upscale_jobs (id, user_id, status, scale, provider_job_id, created_at) VALUES (?, ?, 'queued', ?, ?, ?)"
    ).bind(jobId, session.user_id, Number(body.scale), pred.id, new Date().toISOString()).run();
    return json({ job_id: jobId, status: "queued" }, 202);
  } catch (err) {
    console.warn(`cloud_upscale_failed: ${err?.message ?? err}`);
    return json(errorBody("upstream_error", "Cloud upscaling failed upstream."), 502);
  }
}

// Poll the provider for one prediction. Returns null when there is no key, no
// provider id or the upstream cannot be reached: settlement then waits — a
// terminal state is only ever established from the provider's own answer,
// never from a page claim or an elapsed time.
async function pollPrediction(env, providerJobId) {
  if (!env.REPLICATE_API_TOKEN || !providerJobId || typeof providerJobId !== "string") return null;
  try {
    const res = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(providerJobId)}`, {
      headers: { authorization: `Bearer ${env.REPLICATE_API_TOKEN}` },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// The trial_task measurement (backend/trial-task.mjs): one server-only row per
// logical job, written here — at the job's final settlement, the only place a
// terminal state exists from reliable server evidence. Fields the site cannot
// verify honestly stay null (recordTrialTask does the mapping): no entitlement
// reservation exists in this build (access "unknown"), no provider cost is
// reported, and there is no free 30-day allowance policy (allowance, hit,
// covered_from null). Device-lane work has no server evidence at all, so it
// records nothing. INSERT OR IGNORE + the hash id make replays no-ops.
// Probes, QA visits, tests and samples are excluded; the owner's own use
// cannot be distinguished server-side and is not measured beyond that.
async function settleTrialTask(env, request, job, outcome) {
  try {
    if (!env.DB || !env.SHIPSITE_PROJECT_ID) return;
    const probe = request.headers.get("x-shipsite-probe") === "1" || !!request.headers.get("x-shipsite-qa-visit");
    await recordTrialTask(env.DB, {
      projectId: env.SHIPSITE_PROJECT_ID,
      jobId: String(job.id),
      outcome,
      completedAt: new Date().toISOString(),
      analyticsAllowed: true, // the site measures anonymously (aggregate, no sid)
      production: env.SHIPSITE_ENVIRONMENT === "production",
      realVisitor: !probe,
      probe,
    });
  } catch (err) {
    console.warn(`trial_task_settle_failed: ${err?.message ?? err}`);
  }
}

async function upscaleJob(request, env, url, jobId) {
  const session = await getSession(env, request);
  if (!env.DB || !jobId) return json(errorBody("not_found", "No such job."), 404);
  const job = await env.DB.prepare("SELECT * FROM upscale_jobs WHERE id = ?").bind(jobId).first();
  // A job that is not the caller's does not exist (contract: non-owner → 404).
  if (!job || job.user_id !== session?.user_id) return json(errorBody("not_found", "No such job."), 404);
  let status = job.status;
  let resultUrl = job.result_url ?? null;
  // Read the provider's own answer once per status read and settle the job the
  // moment it is terminal. A "succeeded" prediction only counts as ok when the
  // delivery is actually usable (a result URL); otherwise it settles as error.
  if (!["succeeded", "failed", "canceled"].includes(status)) {
    const pred = await pollPrediction(env, job.provider_job_id);
    if (pred && ["succeeded", "failed", "canceled"].includes(pred.status)) {
      const out = Array.isArray(pred.output) ? pred.output[0] : pred.output;
      const usable = pred.status === "succeeded" && typeof out === "string" && /^https?:\/\//i.test(out);
      status = pred.status;
      resultUrl = usable ? out : null;
      await env.DB.prepare("UPDATE upscale_jobs SET status = ?, result_url = ? WHERE id = ?")
        .bind(status, resultUrl, job.id).run();
      await settleTrialTask(env, request, job, usable ? "ok" : "error");
    }
  }
  return json({ job_id: job.id, status, scale: job.scale, result_url: resultUrl ?? null });
}

async function contact(request, env) {
  if (!env.DB) return json(errorBody("db_missing", "No database bound."), 500);
  const body = await readJson(request);
  const email = String(body?.email ?? "").trim();
  const message = String(body?.message ?? "").trim();
  if (!email.includes("@") || email.length > 200 || !message || message.length > 5000) {
    return json(errorBody("invalid_input", "An email and a message (max 5000 characters) are required."), 400);
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE ip = ? AND created_at > ?"
  ).bind(ip, hourAgo).first();
  if (recent && recent.n >= 5) return json(errorBody("rate_limited", "Too many messages from this address this hour. Please try again later."), 429);
  await env.DB.prepare(
    "INSERT INTO shipsite_contact_messages (id, email, message, ip, created_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), email, message, ip, new Date().toISOString()).run();
  return json({ stored: true, message: "Your message was stored. We reply by email." });
}

// ---- Site events (owner-accounts.md "Events") -------------------------------

// Safety net so a fresh database (a new local dev state, a new environment)
// answers instead of 500ing before its first migration is applied. migrations/
// stay the record: this creates exactly the shape 0001+0002 leave behind, and
// on a migrated database it is a no-op. Once per isolate.
let eventsSchemaReady = false;
async function ensureEventsSchema(env) {
  if (eventsSchemaReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS shipsite_events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      path TEXT,
      props TEXT,
      occurred_at TEXT NOT NULL,
      sid TEXT
    )`
  ).run();
  await env.DB.prepare(
    "CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at)"
  ).run();
  eventsSchemaReady = true;
}

// The Worker's own writes for the events a page may never report itself:
// checkout_started (a checkout session the Worker created), purchase and
// refund (what the payment webhook confirms). Same table, same shape as
// siteEvent below; a failure here logs and never breaks the checkout itself.
async function writeWorkerEvent(env, name, path, props) {
  try {
    const hex = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(`evt_${hex}`, name, path, JSON.stringify(props ?? {}), new Date().toISOString(), "").run();
  } catch (err) {
    // Same safety net as siteEvent: a fresh database gets its table and the
    // event is written; anything else is logged and never breaks the checkout.
    if (/no such table/i.test(String(err?.message ?? err))) {
      try {
        await ensureEventsSchema(env);
        await env.DB.prepare(
          "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(`evt_${hex}`, name, path, JSON.stringify(props ?? {}), new Date().toISOString(), "").run();
        return;
      } catch (retryErr) {
        err = retryErr;
      }
    }
    console.warn(`worker_event_failed: ${name}: ${err?.message ?? err}`);
  }
}

// The browser sends task_start, task_complete, export, page_view and the rest
// here; checkout_started, checkout_completed, purchase, refund and trial_task
// are written only by the Worker itself (checkout route / payment webhook /
// the cloud job's final settlement), never accepted from a page: a payment or
// a measurement the page reported is not one.
const EVENT_NAME = /^[a-z][a-z0-9_]{1,39}$/;
const WORKER_ONLY_EVENTS = new Set(["checkout_started", "checkout_completed", "purchase", "refund", "trial_task"]);
const EVENT_PROP_KEY = /^[a-z][a-z0-9_]{0,39}$/;

// Rate-limit per visitor in this isolate: QA's x-shipsite-qa-visit header when
// present, the visitor's address otherwise.
const eventHits = new Map();
function eventRateLimited(key, limit, windowMs) {
  const now = Date.now();
  const hits = (eventHits.get(key) || []).filter((t) => now - t < windowMs);
  const limited = hits.length >= limit;
  if (!limited) { hits.push(now); eventHits.set(key, hits); }
  else eventHits.set(key, hits);
  return limited;
}

async function siteEvent(request, env) {
  if (!env.DB) return json(errorBody("db_missing", "No database bound."), 500);
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name : "";
  if (!EVENT_NAME.test(name)) return json(errorBody("invalid_input", "Bad event name."), 400);
  if (WORKER_ONLY_EVENTS.has(name)) {
    return json(errorBody("invalid_input", `${name} is written by the site's Worker, never accepted from a page.`), 400);
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const visitor = request.headers.get("x-shipsite-qa-visit") || ip;
  if (eventRateLimited(`${name}:${visitor}`, 300, 10 * 60 * 1000)) {
    return json(errorBody("rate_limited", "Too many events from this visitor; try again later."), 429);
  }
  // props: a JSON object of a few short scalar values (a format, a plan id, a
  // duration) — never what the visitor typed or uploaded, never an email.
  const rawProps = body?.props;
  const props = {};
  if (rawProps && typeof rawProps === "object" && !Array.isArray(rawProps)) {
    for (const [key, value] of Object.entries(rawProps).slice(0, 12)) {
      if (!EVENT_PROP_KEY.test(key)) continue;
      if (["string", "number", "boolean"].includes(typeof value) && String(value).length <= 200) props[key] = value;
    }
  }
  // This site measures "aggregate" (runtimePrivacy.analytics): the page sends
  // no sid and every event is an anonymous count, so sid is stored empty.
  const sid = "";
  let path = typeof body?.path === "string" ? body.path : "/";
  if (!path.startsWith("/") || path.length > 300) path = "/";
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  const id = `evt_${hex}`;
  const insert = () => env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(id, name, path, JSON.stringify(props), new Date().toISOString(), sid).run();
  try {
    await insert();
  } catch (err) {
    // A database the migration has not reached yet: create the table this
    // route needs, then write the event (see ensureEventsSchema above).
    if (!/no such table/i.test(String(err?.message ?? err))) throw err;
    await ensureEventsSchema(env);
    await insert();
  }
  // Housekeeping: drop rows older than 90 days on about one write in fifty.
  if (Math.random() < 0.02) {
    try {
      await env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
        .bind(new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString()).run();
    } catch (err) { console.warn(`events_cleanup_failed: ${err?.message ?? err}`); }
  }
  return json({ stored: true });
}

// The trust line on /pricing/ reads the real number of results the site's own
// tool recorded in the last 7 days, counted from the task_complete events in
// D1. It counts, it never invents: on any failure it reports 0 rather than a
// guess, and never a 500 the page has to hide.
async function siteStats(env) {
  if (!env.DB) return json({ results7d: 0 });
  try {
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at >= ?"
    ).bind(since).first();
    return json({ results7d: row ? Number(row.n) : 0 });
  } catch (err) {
    console.warn(`site_stats_failed: ${err?.message ?? err}`);
    return json({ results7d: 0 });
  }
}

// ---- Dispatch ---------------------------------------------------------------

export async function handleApi(request, env, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/api";
  try {
    if (request.method === "GET" && path === "/api/auth/config") return cors(await authConfig(env));
    if (path === "/api/auth/google/start" && (request.method === "GET" || request.method === "POST")) return cors(await authStart(request, env, url));
    if (path === "/api/auth/google/callback" && request.method === "GET") return cors(await authCallback(request, env, url));
    if (request.method === "GET" && path === "/api/auth/me") return cors(await authMe(request, env));
    if (request.method === "POST" && path === "/api/auth/logout") return cors(await authLogout(request, env));
    if (request.method === "GET" && path === "/api/pay/plan") return cors(await payPlan(env));
    if (request.method === "GET" && path === "/api/pay/checkout") return cors(await payCheckout(request, env, url));
    if (request.method === "GET" && path === "/api/pay/return") return cors(await payReturn(request, env, url));
    if (request.method === "POST" && path === "/api/pay/webhook") return cors(await payWebhook(request, env));
    if (request.method === "GET" && path === "/api/pay/portal") return cors(await payPortal(request, env));
    if (request.method === "POST" && path === "/api/upscale/cloud") return cors(await upscaleCloud(request, env));
    const jobMatch = path.match(/^\/api\/upscale\/jobs\/([^/]+)$/);
    if (request.method === "GET" && jobMatch) return cors(await upscaleJob(request, env, url, decodeURIComponent(jobMatch[1])));
    if (request.method === "POST" && path === "/api/_site/contact") return cors(await contact(request, env));
    if (request.method === "POST" && path === "/api/_site/events") return cors(await siteEvent(request, env));
    if (request.method === "GET" && path === "/api/_site/stats") return cors(await siteStats(env));
    if (request.method === "GET" && path === "/api/pay/status") {
      const keys = payKeys(env);
      // owner-accounts.md: "products" is the tier -> product-id map checkout
      // charges with, so a later run can verify each tier's product exists.
      const products = TIER_PRODUCTS[keys.mode] ?? {};
      // Ready means the site actually sells: keys bound, every plan the tool
      // sells has its product on the payment platform in the mode this
      // environment charges with, and the platform's free-first packaging is
      // off (the owner's sign-in keys are on the Worker). While the site
      // launches free first, ready stays false so no paid action enables.
      const ready =
        !!(keys.merchantId && keys.privateKey) &&
        PLAN_IDS.every((id) => (TIER_PRODUCTS[keys.mode] ?? {})[id]) &&
        salesOpen(env);
      return json({
        keysBound: !!(keys.merchantId && keys.privateKey),
        mode: keys.mode,
        ready,
        project: env.SHIPSITE_PROJECT_ID ?? "",
        products,
      });
    }
    return json(errorBody("not_found", "No such API route."), 404);
  } catch (err) {
    console.error(`api_error: ${path}: ${err?.message ?? err}`);
    return json(errorBody("internal_error", "The server hit an unexpected error."), 500);
  }
}
