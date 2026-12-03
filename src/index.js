// tylerpaniagua.com Worker: static assets plus POST /api/contact.
// The inquiry goes to the inbox that hello@tylerpaniagua.com forwards to. That address lives in the
// CONTACT_TO secret (npx wrangler secret put CONTACT_TO), never in this public repo. On the free plan
// the binding can only reach verified Email Routing destinations, so it cannot be used to spam anyone else.

const FROM = { email: 'form@tylerpaniagua.com', name: 'tylerpaniagua.com' };
const SERVICES = new Set(['Agentic engineering', 'Web design', 'Mixing & mastering', 'DJ booking',
  'Tour Archive', 'Table for Two', 'Potion', 'Something else']);
const ORIGINS = ['https://tylerpaniagua.com', 'https://www.tylerpaniagua.com',
  'https://tylerpaniagua.officialtellergram.workers.dev'];

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function contact(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const origin = request.headers.get('origin');
  if (origin && !ORIGINS.includes(origin) && !origin.startsWith('http://localhost')) return json({ ok: false, error: 'origin' }, 403);
  if (+(request.headers.get('content-length') || 0) > 20000) return json({ ok: false, error: 'size' }, 413);

  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: 'json' }, 400); }

  // Honeypot: bots fill every field; real visitors never see this one.
  if (clean(d.company, 200)) return json({ ok: true });

  const name = clean(d.name, 120);
  const email = clean(d.email, 200);
  const message = clean(d.message, 5000);
  const service = SERVICES.has(d.service) ? d.service : 'Something else';
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) return json({ ok: false, error: 'fields' }, 400);

  const subject = `${service} inquiry from ${name}`.replace(/[\r\n]+/g, ' ');
  const text = `${message}\n\n---\n${name}\n${email}\nService: ${service}\nVia tylerpaniagua.com`;
  const html = `<div style="font:15px/1.5 -apple-system,Segoe UI,sans-serif;color:#0b0b0b">
<p style="font:12px monospace;color:#ff3d00;letter-spacing:.08em;text-transform:uppercase">${esc(service)}</p>
<p style="white-space:pre-wrap">${esc(message)}</p>
<hr style="border:0;border-top:1px solid #ddd">
<p><b>${esc(name)}</b><br><a href="mailto:${esc(email)}">${esc(email)}</a></p>
<p style="font-size:12px;color:#888">Reply to this email to answer ${esc(name)} directly.</p></div>`;

  try {
    await env.EMAIL.send({ to: env.CONTACT_TO, from: FROM, replyTo: email, subject, text, html });
    return json({ ok: true });
  } catch (err) {
    console.error('contact send failed', err && err.code, err && err.message);
    return json({ ok: false, error: 'send' }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // One canonical address: https://tylerpaniagua.com (www and plain http redirect there).
    if (url.hostname === 'www.tylerpaniagua.com' || (url.protocol === 'http:' && url.hostname === 'tylerpaniagua.com')) {
      url.hostname = 'tylerpaniagua.com'; url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/api/contact') return contact(request, env);
    return env.ASSETS.fetch(request);
  },
};
