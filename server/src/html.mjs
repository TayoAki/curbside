// Server-rendered public pages: link in bio, landing pages, thank-you pages. No client JS needed.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = (n) => (n ? `$${Number(n).toLocaleString('en-US')}` : '');
const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#1F1D1A');
const telHref = (p) => `tel:${String(p || '').replace(/[^0-9+]/g, '')}`;
const initials = (n) => String(n || '?').split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

function shell({ title, description, color, body, image, url }) {
  const c = safeColor(color);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
${image ? `<meta property="og:image" content="${esc(image)}">` : ''}${url ? `<meta property="og:url" content="${esc(url)}">` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{--ink:#1F1D1A;--paper:#F6F1EA;--muted:#6E665D;--line:#E3DAce;--brand:${c}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif}
.wrap{max-width:520px;margin:0 auto;padding:28px 20px 48px}
.serif{font-family:'Instrument Serif',Georgia,serif;font-weight:400}
h1{font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:44px;line-height:1.02;margin:6px 0 10px;letter-spacing:-.01em}
h2{font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:28px;margin:28px 0 8px}
.kicker{font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}
.sub{font-size:18px;color:var(--muted);margin:0 0 18px}
.agent{display:flex;gap:12px;align-items:center;margin-bottom:22px}
.av{width:52px;height:52px;border-radius:50%;object-fit:cover;background:var(--brand);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600}
.av.big{width:84px;height:84px;font-size:28px;margin:8px 0 16px}.agent b{display:block}.agent span{color:var(--muted);font-size:14px}
.hero{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:4px 4px 120px 120px/4px 4px 90px 90px;margin:4px 0 18px;display:block}
ul.ticks{list-style:none;padding:0;margin:0 0 20px}ul.ticks li{padding:9px 0 9px 28px;border-top:1px solid var(--line);position:relative}
ul.ticks li:before{content:'';position:absolute;left:4px;top:17px;width:10px;height:6px;border-left:2px solid var(--brand);border-bottom:2px solid var(--brand);transform:rotate(-45deg)}
form{background:#fff;border-radius:14px;padding:18px;box-shadow:0 1px 0 var(--line)}
label{display:block;font-size:14px;font-weight:500;margin:12px 0 6px}
input[type=text],input[type=email],input[type=tel]{width:100%;font:inherit;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:#fff}
.opts{display:flex;flex-wrap:wrap;gap:8px}.opts label{margin:0;font-weight:400}
.opts input{position:absolute;opacity:0}.opts span{display:inline-block;padding:9px 14px;border:1px solid var(--line);border-radius:99px;cursor:pointer}
.opts input:checked+span{background:var(--ink);color:#fff;border-color:var(--ink)}
.opts input:focus-visible+span{outline:2px solid var(--brand)}
.consent{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:var(--muted);font-weight:400;margin-top:16px}
.consent input{margin-top:3px}
button,.btn{display:block;width:100%;text-align:center;background:var(--ink);color:#fff;border:0;border-radius:99px;padding:15px 18px;font:600 16px Inter,sans-serif;margin-top:16px;text-decoration:none;cursor:pointer}
.btn.alt{background:transparent;color:var(--ink);border:1px solid var(--ink)}
.hp{position:absolute;left:-9999px;height:0;overflow:hidden}
.links a{display:flex;justify-content:space-between;align-items:center;background:#fff;color:var(--ink);text-decoration:none;padding:16px 18px;border-radius:14px;margin:10px 0;box-shadow:0 1px 0 var(--line)}
.links a small{display:block;color:var(--muted);font-size:13px}.links a:after{content:'→';color:var(--brand);font-size:20px}
.facts{display:flex;gap:18px;margin:0 0 14px;color:var(--muted)}.facts b{color:var(--ink);font-weight:600}
.guide ol{padding-left:20px}.guide li{margin:6px 0}
.contact{display:flex;gap:10px;margin-top:18px}.contact a{flex:1;margin:0}
footer{margin-top:36px;font-size:12px;color:var(--muted);line-height:1.6}footer a{color:var(--muted)}
.err{background:#FBE9E7;color:#8A2B1D;padding:10px 12px;border-radius:10px;margin-bottom:10px;font-size:14px}
</style></head><body><div class="wrap">${body}</div></body></html>`;
}

function agentRow(p, base) {
  const av = p.headshot ? `<img class="av" src="${base}/h/${esc(p.handle)}" alt="">` : `<div class="av">${esc(initials(p.name))}</div>`;
  return `<div class="agent">${av}<div><b>${esc(p.name || p.handle)}</b><span>${esc([p.brokerage, p.market].filter(Boolean).join(' · '))}</span></div></div>`;
}

function footer(p, base) {
  const lic = p.license ? ` · Lic. ${esc(p.license)}` : '';
  return `<footer>${esc(p.name || '')}${p.brokerage ? `, ${esc(p.brokerage)}` : ''}${lic}<br>
Equal Housing Opportunity. Your information goes only to ${esc(p.name || 'this agent')} and is never sold. <a href="${base}/privacy">Privacy</a><br>Made with Curbside</footer>`;
}

function contactButtons(p) {
  const out = [];
  if (p.phone) out.push(`<a class="btn alt" href="${esc(telHref(p.phone))}">Call</a>`, `<a class="btn alt" href="sms:${esc(String(p.phone).replace(/[^0-9+]/g, ''))}">Text</a>`);
  if (p.email) out.push(`<a class="btn alt" href="mailto:${esc(p.email)}">Email</a>`);
  return out.length ? `<div class="contact">${out.join('')}</div>` : '';
}

export function bioPage(p, pages, base) {
  const links = [
    ...pages.map((pg) => ({ href: `${base}/${p.handle}/${pg.slug}`, title: pg.title, sub: pg.subtitle })),
    ...(Array.isArray(p.links) ? p.links : []).filter((l) => /^https?:\/\//.test(l.url || '')).map((l) => ({ href: l.url, title: l.title || l.url, sub: '' })),
  ];
  const av = p.headshot ? `<img class="av big" src="${base}/h/${esc(p.handle)}" alt="">` : `<div class="av big">${esc(initials(p.name))}</div>`;
  const body = `${av}
<div class="kicker">${esc([p.brokerage, p.market].filter(Boolean).join(' · ') || 'Real estate')}</div>
<h1>${esc(p.name || p.handle)}</h1>
${p.bio ? `<p class="sub">${esc(p.bio)}</p>` : ''}
<div class="links">${links.map((l) => `<a href="${esc(l.href)}"><span>${esc(l.title)}${l.sub ? `<small>${esc(l.sub)}</small>` : ''}</span></a>`).join('')}</div>
${contactButtons(p)}
${footer(p, base)}`;
  return shell({ title: `${p.name || p.handle} · ${p.market || 'Real estate'}`, description: p.bio || `Guides, listings and home value requests from ${p.name || p.handle}.`, color: p.color, body, url: `${base}/${p.handle}` });
}

function field(name, label, type, required = true, value = '') {
  return `<label for="f-${name}">${esc(label)}</label><input id="f-${name}" name="${name}" type="${type}" ${required ? 'required' : ''} value="${esc(value)}" autocomplete="${name === 'name' ? 'name' : name === 'email' ? 'email' : name === 'phone' ? 'tel' : name === 'address' ? 'street-address' : 'off'}">`;
}

export function landingPage(p, page, base, { error, values = {} } = {}) {
  const c = page.content || {};
  const L = c.listing;
  const img = page.has_image ? `${base}/i/${page.id}` : '';
  const facts = L ? `<div class="facts">${L.price ? `<span><b>${esc(money(L.price))}</b></span>` : ''}${L.beds ? `<span><b>${esc(L.beds)}</b> bd</span>` : ''}${L.baths ? `<span><b>${esc(L.baths)}</b> ba</span>` : ''}${L.sqft ? `<span><b>${esc(Number(L.sqft).toLocaleString('en-US'))}</b> sq ft</span>` : ''}</div>` : '';
  const highlights = L?.highlights?.length ? L.highlights : c.bullets || [];
  const fields = (c.fields || ['name', 'email', 'phone'])
    .map((f) => field(f, { name: 'Name', email: 'Email', phone: 'Phone', address: 'Home address' }[f] || f, { email: 'email', phone: 'tel' }[f] || 'text', f !== 'phone', values[f]))
    .join('');
  const qs = (c.questions || [])
    .map((q) => (q.type === 'text' || !q.options?.length
      ? field(`q_${q.id}`, q.label, 'text', false, values[`q_${q.id}`])
      : `<label>${esc(q.label)}</label><div class="opts">${q.options.map((o) => `<label><input type="radio" name="q_${esc(q.id)}" value="${esc(o)}" ${values[`q_${q.id}`] === o ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`))
    .join('');
  const body = `${agentRow(p, base)}
${img ? `<img class="hero" src="${img}" alt="">` : ''}
<div class="kicker">${esc(L ? [L.city].filter(Boolean).join('') || 'New listing' : 'Free')}</div>
<h1>${esc(page.title)}</h1>
${page.subtitle ? `<p class="sub">${esc(page.subtitle)}</p>` : ''}
${facts}
${highlights.length ? `<ul class="ticks">${highlights.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
${L?.openHouse ? `<p><b>Open house:</b> ${esc(L.openHouse)}</p>` : ''}
<form method="post" action="${base}/${esc(p.handle)}/${esc(page.slug)}">
${error ? `<div class="err">${esc(error)}</div>` : ''}
${fields}${qs}
<div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<label class="consent"><input type="checkbox" name="consent" value="yes" required> <span>I agree that ${esc(p.name || 'this agent')} may contact me by phone, text or email about real estate. Consent is not a condition of any purchase. Message and data rates may apply. Reply STOP to opt out.</span></label>
<button type="submit">${esc(c.button || 'Send')}</button>
</form>
${footer(p, base)}`;
  return shell({ title: `${page.title} · ${p.name || p.handle}`, description: page.subtitle || page.title, color: p.color, body, image: img, url: `${base}/${p.handle}/${page.slug}` });
}

export function guideHtml(page, p) {
  const c = page.content || {};
  const sections = [...(c.guide || [])];
  const local = (c.local || []).filter((x) => x && x.name);
  if (local.length) sections.push({ h: `${p.name ? `${p.name.split(' ')[0]}’s` : 'My'} local picks`, items: local.map((x) => (x.note ? `${x.name}: ${x.note}` : x.name)) });
  if (!sections.length) return '';
  return `<div class="guide">${sections.map((s) => `<h2>${esc(s.h)}</h2><ol>${(s.items || []).map((i) => `<li>${esc(i)}</li>`).join('')}</ol>`).join('')}</div>`;
}

export function thanksPage(p, page, base) {
  const body = `${agentRow(p, base)}
<div class="kicker">Thank you</div>
<h1>${esc(page.content?.thanks ? 'You’re all set' : 'Thanks!')}</h1>
<p class="sub">${esc(page.content?.thanks || 'I will be in touch soon.')}</p>
${guideHtml(page, p)}
${contactButtons(p)}
<a class="btn" href="${base}/${esc(p.handle)}">More from ${esc(p.name || p.handle)}</a>
${footer(p, base)}`;
  return shell({ title: `${page.title} · ${p.name || p.handle}`, description: page.subtitle || page.title, color: p.color, body });
}

export function simplePage(title, text, base) {
  const body = `<div class="kicker">Curbside</div><h1>${esc(title)}</h1>${String(text).split('\n\n').map((t) => `<p>${esc(t)}</p>`).join('')}<a class="btn alt" href="${base || '/'}">Back</a>`;
  return shell({ title, description: title, body });
}

export const LEAD_PRIVACY = `When you fill in a form on a Curbside page, your name, contact details and answers are sent to the real estate agent who owns that page, so they can reply to you. We do not sell your information or use it for advertising.

The agent can see, export and delete your information. To have it removed, contact the agent directly or email support@curbside.app with the page address and we will delete it.

We keep a record that you agreed to be contacted, and the time, so the agent can show they had your permission. Pages use no tracking cookies.`;
