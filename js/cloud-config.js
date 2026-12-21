/* cloud-config.js - the ONLY place that knows about the online account service (Supabase).
 *
 * Leave url and anonKey EMPTY and Clock Quest is exactly the offline app it always was: the Account tab in the Grown-ups corner
 * is not shown at all and nothing is ever sent anywhere.
 *
 * To switch accounts on (owner only, see supabase/SETUP.md):
 *   url      the "Project URL" from Supabase (Project Settings > API), e.g. 'https://abcdwxyz.supabase.co'  (no slash at the end)
 *   anonKey  the "anon public" key from the same page. It is PUBLIC by design (it is sent with every request; the database rules in
 *            supabase/schema.sql are what keep each parent's data private). NEVER put the service_role key in this file.
 *   contact  an email address or web page shown in the Privacy notice ('' = the line is hidden)
 */
export const CLOUD = { url: '', anonKey: '', contact: '' };

/* ---- test hook (development only) ----
 * On localhost-type hosts ONLY (localhost, 127.0.0.1, [::1], *.localhost) a JSON object saved in
 * localStorage['clockquest.cloudTest'], e.g. {"url":"https://fake.test","anonKey":"k","contact":"a@b.c"}, overrides the values above.
 * It is how the browser tests point the app at an in-page fake backend. On any other host it is ignored. */
try {
  const h = location.hostname;
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1' || h.endsWith('.localhost')) {
    const o = JSON.parse(localStorage.getItem('clockquest.cloudTest') || 'null');
    if (o && typeof o === 'object') for (const k of ['url', 'anonKey', 'contact']) if (typeof o[k] === 'string') CLOUD[k] = o[k];
  }
} catch (e) { /* no storage: ignore */ }
