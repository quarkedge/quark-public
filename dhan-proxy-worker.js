// Cloudflare Worker: secure, read-only proxy for Dhan (DhanHQ v2).
// The Dhan access token lives here as a secret. The browser only sends its Firebase login token.
//
// Set these in the Cloudflare dashboard (Worker > Settings > Variables and Secrets):
//   DHAN_ACCESS_TOKEN     Secret  your Dhan access token
//   DHAN_CLIENT_ID        Text    your Dhan client ID
//   FIREBASE_WEB_API_KEY  Text    the apiKey from your Firebase web config
//   ALLOWED_EMAILS        Text    comma-separated emails allowed to view the account
//   ALLOWED_ORIGIN        Text    your site origin, e.g. https://your-site.example

const DHAN_BASE = 'https://api.dhan.co/v2';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
    'Access-Control-Allow-Headers': 'Authorization',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Max-Age': '600',
    'Vary': 'Origin',
  };
}

function reply(obj, status, env) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders(env), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function validDate(s) {
  return DATE_RE.test(s) && !isNaN(Date.parse(s));
}

// Ask Firebase which user owns this ID token. Returns the user record or null.
async function firebaseUser(idToken, env) {
  const r = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!r.ok) return null;
  const data = await r.json();
  return (data.users && data.users[0]) || null;
}

function allowedEmails(env) {
  return (env.ALLOWED_EMAILS || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}

// Only these read-only routes exist. Anything else is rejected.
function dhanPath(url) {
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/positions' || path === '/holdings' || path === '/fundlimit') return path;

  const t = path.match(/^\/trades\/([^/]+)\/([^/]+)\/(\d{1,3})$/);
  if (t && validDate(t[1]) && validDate(t[2])) return `/trades/${t[1]}/${t[2]}/${t[3]}`;

  if (path === '/ledger') {
    const from = url.searchParams.get('from-date') || '';
    const to = url.searchParams.get('to-date') || '';
    if (validDate(from) && validDate(to)) return `/ledger?from-date=${from}&to-date=${to}`;
  }
  return null;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }
    if (request.method !== 'GET') {
      return reply({ error: 'Method not allowed.' }, 405, env);
    }

    const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (!token) return reply({ error: 'Sign in first.' }, 401, env);

    const user = await firebaseUser(token, env);
    const allowed = user && user.email && user.emailVerified &&
      allowedEmails(env).includes(user.email.toLowerCase());
    if (!allowed) {
      return reply({ error: 'This account is not allowed to view broker data.' }, 403, env);
    }

    const path = dhanPath(new URL(request.url));
    if (!path) return reply({ error: 'Unknown or invalid request.' }, 400, env);

    const r = await fetch(DHAN_BASE + path, {
      headers: {
        'access-token': env.DHAN_ACCESS_TOKEN,
        'client-id': env.DHAN_CLIENT_ID,
        'Accept': 'application/json',
      },
    });

    const text = await r.text();
    let body = null;
    try { body = JSON.parse(text); } catch (e) { body = null; }

    if (!r.ok) {
      const msg = (body && (body.errorMessage || body.errorType)) || `Broker error (${r.status}).`;
      return reply({ error: msg }, r.status, env);
    }
    return reply(body, 200, env);
  },
};
