// In-page Reels runtime. Plain browser script, inlined into the composition by gen-reel-player.
(function () {
  const spec = window.__SPEC;
  const MODE = window.__MODE;
  const W = 1080, H = 1920, T = 0.4;
  const LOOK = spec.look || {};
  const root = document.getElementById('root');
  const st = root.style;
  st.setProperty('--ground', LOOK.ground); st.setProperty('--ink', LOOK.ink); st.setProperty('--soft', LOOK.soft);
  st.setProperty('--accent', spec.accent || LOOK.accent); st.setProperty('--overlay', LOOK.overlay);
  st.setProperty('--display', LOOK.display); st.setProperty('--body', LOOK.body); st.setProperty('--dw', LOOK.displayWeight);
  st.setProperty('--dc', LOOK.displayCase); st.setProperty('--track', LOOK.track);
  if (LOOK.id === 'luxury') root.classList.add('lux');

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const words = (s) => esc(s).split(/(\s+)/).map((w) => (w.trim() ? '<span class="w">' + w + '</span>' : w)).join('');
  // *emphasis* → italic accent (word spans stay inside the <em>)
  const rich = (s) => String(s || '').split(/(\*[^*]+\*)/).map((p) => (/^\*[^*]+\*$/.test(p) ? '<em>' + words(p.slice(1, -1)) + '</em>' : words(p))).join('');
  const money = (n) => (n ? '$' + Number(n).toLocaleString('en-US') : '');
  const initials = (n) => String(n || '?').split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

  function photo(scene, src, motion) {
    const wrap = el('div', 'ph');
    if (src) { const img = el('img'); img.src = src; img.alt = ''; wrap.appendChild(img); } else { wrap.style.background = 'var(--accent)'; }
    scene.appendChild(wrap);
    wrap.dataset.motion = motion || 'in';
    return wrap;
  }
  function textBlock(scene, { top, bottom, kicker, title, sub, size, light, align }) {
    const b = el('div', 'txt' + (light ? ' light' : ''));
    if (top != null) b.style.top = top + 'px';
    if (bottom != null) b.style.bottom = bottom + 'px';
    if (align) b.style.textAlign = align;
    if (kicker) { const k = el('div', 'kicker', esc(kicker)); k.style.marginBottom = '26px'; k.style.color = light ? '#fff' : 'var(--accent)'; b.appendChild(k); }
    if (title) { const t = el('div', 'title', rich(title)); t.style.fontSize = (size || 120) + 'px'; t.dataset.fit = '1'; b.appendChild(t); }
    if (sub) { const s = el('div', 'sub', esc(sub)); s.style.marginTop = '30px'; s.style.color = light ? 'rgba(255,255,255,.92)' : 'var(--soft)'; b.appendChild(s); }
    scene.appendChild(b);
    return b;
  }

  // Builders return { node, anim(tl, start, dur) } for each scene kind.
  const KINDS = {
    cover(sc) {
      const n = el('div', 'scene');
      photo(n, sc.photo, sc.motion);
      n.appendChild(el('div', 'shade'));
      textBlock(n, { bottom: 430, kicker: sc.kicker, title: sc.title, sub: sc.sub, size: 150, light: true });
      return n;
    },
    photo(sc) {
      const n = el('div', 'scene');
      photo(n, sc.photo, sc.motion);
      if (sc.title || sc.sub) { n.appendChild(el('div', 'shade')); textBlock(n, { bottom: 430, kicker: sc.kicker, title: sc.title, sub: sc.sub, size: 96, light: true }); }
      if (sc.label) { const l = el('div', 'label', esc(sc.label)); l.style.left = '84px'; l.style.top = '230px'; n.appendChild(l); }
      return n;
    },
    specs(sc) {
      const n = el('div', 'scene');
      photo(n, sc.photo, sc.motion);
      n.appendChild(el('div', 'shade'));
      const b = textBlock(n, { bottom: 600, kicker: sc.kicker, light: true });
      const p = el('div', 'price light', esc(sc.title || money(sc.price))); p.dataset.fit = '1'; b.appendChild(p);
      const chips = el('div', 'chips'); chips.style.marginTop = '40px';
      (sc.items || []).filter(Boolean).forEach((c) => chips.appendChild(el('span', 'chip', esc(c))));
      b.appendChild(chips);
      return n;
    },
    text(sc) {
      const n = el('div', 'scene');
      if (sc.photo) { photo(n, sc.photo, sc.motion); n.appendChild(el('div', 'shade full')); }
      const light = !!sc.photo || LOOK.id === 'luxury';
      const b = textBlock(n, { top: 520, kicker: sc.kicker, title: sc.title, sub: sc.sub, size: 130, light, align: sc.align || 'left' });
      const r = el('div', 'rule'); r.style.marginTop = '48px'; if (sc.align === 'center') r.style.margin = '48px auto 0'; b.appendChild(r);
      return n;
    },
    list(sc) {
      const n = el('div', 'scene');
      if (sc.photo) { photo(n, sc.photo, sc.motion); n.appendChild(el('div', 'shade full')); }
      const light = !!sc.photo || LOOK.id === 'luxury';
      const b = textBlock(n, { top: 300, kicker: sc.kicker, title: sc.title, size: 96, light });
      const list = el('div', 'list'); list.style.marginTop = '70px';
      (sc.items || []).filter(Boolean).slice(0, 6).forEach((it, i) => {
        const row = el('div', 'item'); row.appendChild(el('div', 'num', String(i + 1)));
        const t = el('div', 'itxt', esc(it)); t.style.color = light ? '#fff' : 'var(--ink)'; row.appendChild(t); list.appendChild(row);
      });
      b.appendChild(list);
      return n;
    },
    stamp(sc) {
      const n = el('div', 'scene');
      photo(n, sc.photo, sc.motion);
      n.appendChild(el('div', 'shade full'));
      n.appendChild(el('div', 'stamp', esc(sc.title || 'Sold')));
      textBlock(n, { bottom: 440, kicker: sc.kicker, sub: sc.sub, light: true, align: 'center' });
      return n;
    },
    reveal(sc) {
      const n = el('div', 'scene');
      photo(n, sc.photo, sc.motion);
      n.appendChild(el('div', 'shade full'));
      const b = textBlock(n, { top: 560, kicker: sc.kicker, title: sc.title || 'Guess the price', size: 120, light: true, align: 'center' });
      const q = el('div', 'price light reveal-q', '?'); q.style.marginTop = '60px'; b.appendChild(q);
      const p = el('div', 'price light reveal-p', esc(sc.sub || money(sc.price))); p.style.marginTop = '-150px'; p.dataset.fit = '1'; b.appendChild(p);
      return n;
    },
    compare(sc) {
      const n = el('div', 'scene');
      photo(n, sc.photo, 'none');
      const after = el('div', 'ph after'); after.style.clipPath = 'inset(0 100% 0 0)';
      if (sc.photo2) { const img = el('img'); img.src = sc.photo2; after.appendChild(img); }
      n.appendChild(after);
      const line = el('div', 'split'); line.style.left = '0px'; n.appendChild(line);
      const a = el('div', 'label', esc(sc.kicker || 'Before')); a.style.left = '60px'; a.style.top = '230px'; n.appendChild(a);
      const b2 = el('div', 'label after-label', esc(sc.sub || 'After')); b2.style.right = '60px'; b2.style.top = '230px'; n.appendChild(b2);
      if (sc.title) { n.appendChild(el('div', 'shade top')); textBlock(n, { top: 330, title: sc.title, size: 90, light: true }); }
      return n;
    },
    quote(sc) {
      const n = el('div', 'scene');
      if (sc.photo) { photo(n, sc.photo, sc.motion); n.appendChild(el('div', 'shade full')); }
      const light = !!sc.photo || LOOK.id === 'luxury';
      const b = textBlock(n, { top: 470, light });
      b.appendChild(el('div', 'q', '“'));
      const t = el('div', 'title', rich(sc.title)); t.style.fontSize = '84px'; t.dataset.fit = '1'; t.style.marginTop = '20px'; b.appendChild(t);
      if (sc.sub) { const s = el('div', 'kicker', '— ' + esc(sc.sub)); s.style.marginTop = '50px'; s.style.color = light ? '#fff' : 'var(--accent)'; b.appendChild(s); }
      return n;
    },
    stats(sc) {
      const n = el('div', 'scene');
      const light = LOOK.id === 'luxury';
      const b = textBlock(n, { top: 300, kicker: sc.kicker, title: sc.title, size: 96, light });
      const box = el('div'); box.style.marginTop = '90px';
      (sc.items || []).filter(Boolean).slice(0, 3).forEach((it) => {
        const [k, v] = String(it).split('|');
        const s = el('div', 'stat');
        const big = el('div', 'big count', esc(v || '')); big.dataset.to = String(v || '');
        s.appendChild(big); s.appendChild(el('div', 'statk', esc(k || ''))); box.appendChild(s);
      });
      b.appendChild(box);
      return n;
    },
    agent(sc) {
      const n = el('div', 'scene');
      if (sc.photo) { photo(n, sc.photo, sc.motion); n.appendChild(el('div', 'shade full')); }
      const c = el('div', 'card'); c.style.top = '380px';
      const a = spec.brand || {};
      c.appendChild(a.headshot ? Object.assign(el('img', 'av'), { src: a.headshot }) : el('div', 'avi', esc(initials(a.name))));
      const k = el('div', 'kicker', esc(sc.kicker || 'Meet your agent')); k.style.color = 'var(--accent)'; c.appendChild(k);
      const t = el('div', 'title', rich(sc.title || a.name)); t.style.fontSize = '100px'; t.style.marginTop = '20px'; t.dataset.fit = '1'; c.appendChild(t);
      (sc.items || []).filter(Boolean).slice(0, 3).forEach((it) => { const s = el('div', 'sub fact', esc(it)); s.style.marginTop = '22px'; s.style.color = 'var(--soft)'; c.appendChild(s); });
      n.appendChild(c);
      return n;
    },
    cta(sc) {
      const n = el('div', 'scene');
      if (sc.photo) { photo(n, sc.photo, sc.motion); n.appendChild(el('div', 'shade full')); }
      const a = spec.brand || {};
      const c = el('div', 'card'); c.style.top = '360px';
      c.appendChild(a.headshot ? Object.assign(el('img', 'av'), { src: a.headshot }) : el('div', 'avi', esc(initials(a.name))));
      const t = el('div', 'title', rich(sc.title || 'Want a private tour?')); t.style.fontSize = '96px'; t.dataset.fit = '1'; c.appendChild(t);
      if (sc.sub) { const s = el('div', 'sub', esc(sc.sub)); s.style.marginTop = '26px'; s.style.color = 'var(--ink)'; c.appendChild(s); }
      const nm = el('div', 'kicker', esc(a.name || '')); nm.style.marginTop = '46px'; nm.style.color = 'var(--accent)'; c.appendChild(nm);
      const line = [a.phone, a.email].filter(Boolean).join('  ·  ');
      if (line) { const s = el('div', 'sub', esc(line)); s.style.fontSize = '32px'; s.style.marginTop = '12px'; c.appendChild(s); }
      const legal = [a.brokerage, a.license ? 'Lic. ' + a.license : ''].filter(Boolean).join(' · ');
      if (legal) { const f = el('div', 'fine', esc(legal)); f.style.marginTop = '26px'; c.appendChild(f); }
      n.appendChild(c);
      return n;
    },
  };

  function fit() {
    root.querySelectorAll('[data-fit]').forEach((t) => {
      const box = t.parentElement;
      let size = parseFloat(getComputedStyle(t).fontSize);
      const maxH = t.classList.contains('price') ? 220 : 560;
      let guard = 0;
      while ((t.scrollWidth > box.clientWidth + 2 || t.offsetHeight > maxH) && size > 36 && guard++ < 60) { size *= 0.94; t.style.fontSize = size + 'px'; }
    });
  }

  let tl = null;
  function build() {
    root.innerHTML = '';
    const pace = LOOK.pace || 1;
    let t = 0;
    const scenes = spec.scenes.map((sc, i) => {
      const make = KINDS[sc.kind] || KINDS.photo;
      const node = make(sc);
      node.style.zIndex = String(10 + i);
      if (sc.edited) node.appendChild(el('div', 'ai', esc(sc.edited)));
      if (spec.brand && spec.brand.name && spec.watermark !== false && sc.kind !== 'cta' && sc.kind !== 'agent') {
        const onPhoto = !!node.querySelector('.ph img') || LOOK.id === 'luxury';
        const b = el('div', 'brand', esc(spec.brand.name)); b.style.color = onPhoto ? '#fff' : 'var(--ink)'; node.appendChild(b);
      }
      root.appendChild(node);
      const s = { sc, node, start: t, dur: Number(sc.dur || 3) };
      t += s.dur;
      return s;
    });
    const total = t + T;
    const bar = el('div', 'bar'); root.appendChild(bar);
    fit();

    tl = gsap.timeline({ paused: true });
    tl.set({}, {}, total); // fixed length
    tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: total, ease: 'none' }, 0);

    scenes.forEach((s, i) => {
      const { node, sc, start, dur } = s;
      const tr = i === 0 ? 'none' : sc.transition || spec.transition || 'fade';
      const inAt = start;
      // enter
      if (tr === 'none' || tr === 'cut') tl.set(node, { opacity: 1 }, inAt);
      else if (tr === 'fade') tl.fromTo(node, { opacity: 0 }, { opacity: 1, duration: T, ease: 'power1.inOut' }, inAt);
      else if (tr === 'slide') tl.fromTo(node, { opacity: 1, xPercent: 100 }, { xPercent: 0, duration: T, ease: 'power3.out' }, inAt);
      else if (tr === 'up') tl.fromTo(node, { opacity: 1, yPercent: 100 }, { yPercent: 0, duration: T, ease: 'power3.out' }, inAt);
      else if (tr === 'zoom') tl.fromTo(node, { opacity: 0, scale: 1.18 }, { opacity: 1, scale: 1, duration: T, ease: 'power2.out' }, inAt);
      else if (tr === 'wipe') tl.fromTo(node, { opacity: 1, clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: T, ease: 'power2.inOut' }, inAt);
      else tl.fromTo(node, { opacity: 0 }, { opacity: 1, duration: T }, inAt);
      // leave (after the next scene has fully covered it)
      if (i < scenes.length - 1) tl.set(node, { opacity: 0 }, start + dur + T + 0.01);

      // Ken Burns on every photo
      node.querySelectorAll('.ph').forEach((ph) => {
        const m = ph.dataset.motion;
        const d = dur + T;
        if (m === 'none') return;
        if (m === 'out') tl.fromTo(ph, { scale: 1.14 }, { scale: 1.02, duration: d, ease: 'none' }, inAt);
        else if (m === 'left') tl.fromTo(ph, { scale: 1.1, xPercent: 3 }, { scale: 1.1, xPercent: -3, duration: d, ease: 'none' }, inAt);
        else if (m === 'right') tl.fromTo(ph, { scale: 1.1, xPercent: -3 }, { scale: 1.1, xPercent: 3, duration: d, ease: 'none' }, inAt);
        else if (m === 'up') tl.fromTo(ph, { scale: 1.1, yPercent: 3 }, { scale: 1.1, yPercent: -3, duration: d, ease: 'none' }, inAt);
        else tl.fromTo(ph, { scale: 1.02 }, { scale: 1.14, duration: d, ease: 'none' }, inAt);
      });

      // text: kicker fades, title words rise, sub follows
      const a0 = inAt + (i === 0 ? 0.2 : T * 0.6);
      const k = node.querySelector('.kicker');
      if (k) tl.fromTo(k, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5 * pace, ease: 'power2.out' }, a0);
      const ws = node.querySelectorAll('.title .w');
      if (ws.length) tl.fromTo(ws, { opacity: 0, y: 46 }, { opacity: 1, y: 0, duration: 0.55 * pace, ease: 'power3.out', stagger: Math.min(0.08, 0.6 / ws.length) * pace }, a0 + 0.12);
      const sub = node.querySelectorAll('.txt > .sub, .card > .sub:not(.fact)');
      if (sub.length) tl.fromTo(sub, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5 * pace, ease: 'power2.out' }, a0 + 0.45);
      const rule = node.querySelector('.rule');
      if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: 'power2.out' }, a0 + 0.3);
      const label = node.querySelector('.label');
      if (label && sc.kind === 'photo') tl.fromTo(label, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power2.out' }, a0 + 0.2);

      if (sc.kind === 'specs') {
        const p = node.querySelector('.price');
        tl.fromTo(p, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)', transformOrigin: '0% 100%' }, a0 + 0.15);
        tl.fromTo(node.querySelectorAll('.chip'), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.14, ease: 'power2.out' }, a0 + 0.55);
      }
      if (sc.kind === 'list') {
        const rows = node.querySelectorAll('.item');
        const span = Math.max(0.3, (dur - 1.2) / Math.max(1, rows.length));
        rows.forEach((r, j) => tl.fromTo(r, { opacity: 0, x: -50 }, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' }, a0 + 0.6 + j * span));
      }
      if (sc.kind === 'stamp') {
        const sp = node.querySelector('.stamp');
        tl.fromTo(sp, { opacity: 0, scale: 2.4, rotation: -14 }, { opacity: 1, scale: 1, rotation: -8, duration: 0.35, ease: 'power4.in' }, a0 + 0.35);
        tl.to(sp, { scale: 1.04, duration: 0.12, yoyo: true, repeat: 1 }, a0 + 0.7);
      }
      if (sc.kind === 'reveal') {
        const q = node.querySelector('.reveal-q'), p = node.querySelector('.reveal-p');
        tl.set(p, { opacity: 0 }, inAt);
        tl.fromTo(q, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2)' }, a0 + 0.5);
        tl.to(q, { scale: 1.12, duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' }, a0 + 0.9);
        const at = start + dur * 0.62;
        tl.to(q, { opacity: 0, scale: 0.4, duration: 0.2 }, at);
        tl.fromTo(p, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.8)' }, at + 0.15);
      }
      if (sc.kind === 'compare') {
        const after = node.querySelector('.after'), line = node.querySelector('.split'), al = node.querySelector('.after-label');
        const from = a0 + 0.5, d = Math.min(1.6, dur * 0.45);
        tl.fromTo(after, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: d, ease: 'power2.inOut' }, from);
        tl.fromTo(line, { x: 0, opacity: 1 }, { x: W, duration: d, ease: 'power2.inOut' }, from);
        tl.set(line, { opacity: 0 }, from + d);
        tl.fromTo(al, { opacity: 0 }, { opacity: 1, duration: 0.3 }, from + d * 0.6);
      }
      if (sc.kind === 'stats') {
        node.querySelectorAll('.stat').forEach((s2, j) => {
          tl.fromTo(s2, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, a0 + 0.5 + j * 0.5);
          const big = s2.querySelector('.count');
          const m = /^([^0-9]*)([0-9][0-9,.]*)(.*)$/.exec(big.dataset.to || '');
          if (m) {
            const target = parseFloat(m[2].replace(/,/g, ''));
            const dec = (m[2].split('.')[1] || '').length;
            const o = { v: 0 };
            tl.fromTo(o, { v: 0 }, { v: target, duration: 1, ease: 'power2.out', onUpdate: () => { big.textContent = m[1] + o.v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3]; } }, a0 + 0.5 + j * 0.5);
          }
        });
      }
      if (sc.kind === 'agent' || sc.kind === 'cta') {
        const c = node.querySelector('.card');
        tl.fromTo(c, { opacity: 0, y: 80 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, a0);
        tl.fromTo(node.querySelectorAll('.card .fact, .card .fine'), { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.25 }, a0 + 0.7);
      }
    });
    return total;
  }

  function start() {
    const total = build();
    if (MODE === 'render') {
      window.__timelines = window.__timelines || {};
      window.__timelines.main = tl;
      tl.seek(0);
      return;
    }
    // ---- preview player ----
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    document.body.style.transform = 'scale(' + scale + ')';
    document.documentElement.style.background = '#000';
    let playing = !window.__PAUSED, t0 = performance.now(), cur = 0;
    const send = (msg) => {
      const s = JSON.stringify(msg);
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
      else if (window.parent !== window) window.parent.postMessage(s, '*');
    };
    function frame(now) {
      if (playing) { cur = ((now - t0) / 1000) % total; tl.seek(cur); }
      requestAnimationFrame(frame);
    }
    let lastSent = -1;
    setInterval(() => { if (Math.abs(cur - lastSent) > 0.05) { lastSent = cur; send({ type: 'time', t: cur, total, playing }); } }, 100);
    window.reel = {
      play() { playing = true; t0 = performance.now() - cur * 1000; send({ type: 'state', playing }); },
      pause() { playing = false; send({ type: 'state', playing }); },
      seek(t) { cur = Math.max(0, Math.min(total - 0.01, t)); t0 = performance.now() - cur * 1000; tl.seek(cur); send({ type: 'time', t: cur, total, playing }); },
      load(next, at) { Object.assign(spec, next); const tt = build(); window.reel.total = tt; window.reel.seek(at == null ? cur : at); send({ type: 'loaded', total: tt }); },
      total,
    };
    window.addEventListener('message', (e) => {
      let m = e.data; try { if (typeof m === 'string') m = JSON.parse(m); } catch (err) { return; }
      if (!m || !m.cmd) return;
      if (m.cmd === 'play') window.reel.play();
      if (m.cmd === 'pause') window.reel.pause();
      if (m.cmd === 'seek') window.reel.seek(m.t);
      if (m.cmd === 'load') window.reel.load(m.spec, m.t);
    });
    tl.seek(0);
    requestAnimationFrame(frame);
    send({ type: 'loaded', total });
  }

  const go = () => (document.fonts && document.fonts.ready ? document.fonts.ready.then(start) : start());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
