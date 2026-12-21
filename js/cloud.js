/* cloud.js - the network half of the optional parent account (Supabase, plain fetch, no library, no tokens or emails in the console).
 *
 * Everything here is OFF unless js/cloud-config.js has a url and anonKey: enabled() is false, no request is ever made.
 * Every call returns {ok:true, data?} or {ok:false, code, status?}; it never throws and never rejects.
 *   code: 'offline' (no connection / timeout)  'auth' (not signed in, wrong or old code, session ended)  'rate' (too many tries)
 *         'bad' (the server did not like what we sent, e.g. a mistyped email)  'server' (anything else)
 *
 *   enabled() / session() -> {access_token, refresh_token, expires_at (s), user:{id, email}} | null / onSession(fn) -> unsubscribe
 *   requestCode(email)            sends the e-mail (one-time 6-digit code AND a link; no passwords)
 *   verifyCode(email, code)       signs in with the typed code
 *   signOut()                     forgets the session here at once, then tells the server (this device only)
 *   signOutLocal()                forget the session without telling the server (used after the account was deleted)
 *   listChildren() / upsertChildren(rows) / patchChildIf(id, rev, fields, {keepalive}) / deleteChild(id) / deleteAccount()
 *   takeNotice() -> '' | 'link' | 'ended'   something the Account page should tell the grown-up once (a bad link, a session that ended)
 *   useFetch(fn)                  replace fetch (tests); useFetch() puts the real one back
 * Coming back through the e-mail link: Supabase appends #access_token=...&refresh_token=... to the app address. This module runs
 * before the app's own #route logic (main.js imports it first), takes the session from the hash and rewrites the address to a clean one.
 * The session lives in localStorage 'clockquest.session', apart from the children's data ('clockquest.v1').
 */
import { CLOUD } from './cloud-config.js';

export const SESSION_KEY = 'clockquest.session';
const TIMEOUT = 12000;
let fetchFn = null;
export const useFetch = (fn) => { fetchFn = typeof fn === 'function' ? fn : null; };
export const enabled = () => !!(CLOUD.url && CLOUD.anonKey);
const base = () => String(CLOUD.url).replace(/\/+$/, '');

// ---------------------------------------------------------------- session
let cur = null; const subs = []; let notice = '';
try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); if (s && typeof s.access_token === 'string' && typeof s.refresh_token === 'string' && s.user && s.user.id) cur = s; } catch (e) { cur = null; }
const emit = () => subs.slice().forEach((f) => { try { f(cur); } catch (e) { console.error(e); } });
function setSession(s) {
  cur = s;
  try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
  emit();
}
export const session = () => cur;
export const onSession = (fn) => { subs.push(fn); return () => { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; };
export const takeNotice = () => { const n = notice; notice = ''; return n; };
const nowS = () => Math.floor(Date.now() / 1000);
function shape(o) {   // a token response from Supabase -> what we keep
  if (!o || typeof o.access_token !== 'string' || typeof o.refresh_token !== 'string') return null;
  const u = o.user || jwtUser(o.access_token); if (!u || !u.id) return null;
  return { access_token: o.access_token, refresh_token: o.refresh_token, expires_at: Number(o.expires_at) || nowS() + (Number(o.expires_in) || 3600), user: { id: String(u.id), email: String(u.email || '') } };
}
function jwtUser(tok) {
  try { const p = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p && p.sub ? { id: p.sub, email: p.email } : null; } catch (e) { return null; }
}
// the e-mail link: #access_token=...&refresh_token=...&expires_in=...  or  #error=...&error_description=...
(function takeHash() {
  if (!enabled()) return;
  let h = ''; try { h = location.hash || ''; } catch (e) { return; }
  if (!/(^#|&)(access_token|error|error_description|error_code)=/.test(h)) return;
  const q = new URLSearchParams(h.slice(1));
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { try { location.hash = ''; } catch (e2) {} }   // clean address BEFORE the app reads #route
  if (q.get('access_token') && q.get('refresh_token')) {
    const s = shape({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_at: q.get('expires_at'), expires_in: q.get('expires_in') });
    if (s) { try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {} cur = s; } else notice = 'link';
  } else notice = 'link';
})();

// ---------------------------------------------------------------- one request
const classify = (status) => (status === 429 ? 'rate' : status === 401 || status === 403 ? 'auth' : status === 400 || status === 422 ? 'bad' : 'server');
async function send(path, { method = 'GET', body, token, headers = {}, keepalive = false } = {}) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = ctl && !keepalive ? setTimeout(() => ctl.abort(), TIMEOUT) : 0;
  const h = Object.assign({ apikey: CLOUD.anonKey, Authorization: 'Bearer ' + (token || CLOUD.anonKey) }, body !== undefined ? { 'Content-Type': 'application/json' } : {}, headers);
  try {
    const res = await (fetchFn || ((...a) => fetch(...a)))(base() + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, signal: ctl ? ctl.signal : undefined, keepalive: keepalive || undefined, cache: 'no-store' });
    let data = null; try { const txt = await res.text(); data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
    if (res.status >= 200 && res.status < 300) return { ok: true, status: res.status, data };
    return { ok: false, code: classify(res.status), status: res.status, data };
  } catch (e) { return { ok: false, code: 'offline', status: 0 }; }
  finally { clearTimeout(timer); }
}

// ---------------------------------------------------------------- tokens
let refreshing = null;
function refresh() {
  if (!cur) return Promise.resolve({ ok: false, code: 'auth' });
  if (refreshing) return refreshing;
  const rt = cur.refresh_token;
  refreshing = send('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: rt } }).then((r) => {
    if (r.ok) { const s = shape(r.data); if (s) { setSession(s); return { ok: true }; } return { ok: false, code: 'server' }; }
    if (r.code === 'auth' || r.code === 'bad') { notice = 'ended'; setSession(null); }     // the server says this session is over
    return { ok: false, code: r.code };
  }).finally(() => { refreshing = null; });
  return refreshing;
}
async function authed(path, init = {}) {
  if (!enabled()) return { ok: false, code: 'server' };
  if (!cur) return { ok: false, code: 'auth' };
  if (cur.expires_at - nowS() < 60 && !init.keepalive) { const r = await refresh(); if (!r.ok && !cur) return { ok: false, code: 'auth' }; if (!r.ok && r.code === 'offline') return { ok: false, code: 'offline' }; }
  if (!cur) return { ok: false, code: 'auth' };
  let r = await send(path, Object.assign({}, init, { token: cur.access_token }));
  if (!r.ok && r.status === 401 && !init.keepalive) {            // the token was refused: refresh once, try once more
    const f = await refresh();
    if (!f.ok) return { ok: false, code: f.code === 'offline' ? 'offline' : 'auth' };
    r = await send(path, Object.assign({}, init, { token: cur.access_token }));
  }
  return r;
}

// ---------------------------------------------------------------- sign in and out
export async function requestCode(email) {
  if (!enabled()) return { ok: false, code: 'server' };
  const redirect = location.origin + location.pathname;
  const r = await send('/auth/v1/otp?redirect_to=' + encodeURIComponent(redirect), { method: 'POST', body: { email: String(email), create_user: true } });
  return r.ok ? { ok: true } : { ok: false, code: r.code, status: r.status };
}
export async function verifyCode(email, code) {
  if (!enabled()) return { ok: false, code: 'server' };
  const r = await send('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: String(email), token: String(code) } });
  if (!r.ok) return { ok: false, code: r.code === 'bad' ? 'auth' : r.code, status: r.status };
  const s = shape(r.data);
  if (!s) return { ok: false, code: 'auth' };
  setSession(s); return { ok: true };
}
export function signOutLocal() { setSession(null); }
export async function signOut() {
  const s = cur; setSession(null);
  if (s && enabled()) await send('/auth/v1/logout?scope=local', { method: 'POST', token: s.access_token });   // best effort; this device only
  return { ok: true };
}

// ---------------------------------------------------------------- the children
export async function listChildren() {
  const r = await authed('/rest/v1/children?select=*');
  return r.ok ? { ok: true, data: Array.isArray(r.data) ? r.data : [] } : { ok: false, code: r.code };
}
export async function upsertChildren(rows, { keepalive = false } = {}) {
  const r = await authed('/rest/v1/children?on_conflict=id', { method: 'POST', body: rows, keepalive, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
  return r.ok ? { ok: true, data: Array.isArray(r.data) ? r.data : [] } : { ok: false, code: r.code, status: r.status };
}
/** write one child only if nobody changed it since `rev` (its updated_at): used when the page closes. data = [] means somebody else got there first. */
export async function patchChildIf(id, rev, fields, { keepalive = false } = {}) {
  const r = await authed('/rest/v1/children?id=eq.' + encodeURIComponent(id) + '&updated_at=eq.' + encodeURIComponent(rev), { method: 'PATCH', body: fields, keepalive, headers: { Prefer: 'return=representation' } });
  return r.ok ? { ok: true, data: Array.isArray(r.data) ? r.data : [] } : { ok: false, code: r.code };
}
export async function deleteChild(id) {
  const r = await authed('/rest/v1/children?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
  return r.ok ? { ok: true } : { ok: false, code: r.code };
}
export async function deleteAccount() {
  const r = await authed('/rest/v1/rpc/delete_my_account', { method: 'POST', body: {} });
  return r.ok ? { ok: true } : { ok: false, code: r.code };
}
