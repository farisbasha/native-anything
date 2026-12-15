/**
 * Runs inside the page (via Runtime.evaluate). Walks the DOM once and returns a flat,
 * reading-order list of the things a user can see or tap: text, controls, images, landmarks and
 * painted boxes. Plain ES2019 on purpose: it is sent as a string.
 */
export const EXTRACT_TREE_SCRIPT = String.raw`(() => {
  const items = [];
  const vw = window.innerWidth, vh = window.innerHeight;
  const sx = window.scrollX, sy = window.scrollY;
  const hex = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return null;
    const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
    const a = p.length > 3 ? p[3] : 1;
    return { r: p[0], g: p[1], b: p[2], a };
  };
  const toHex = (o) => '#' + [o.r, o.g, o.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const effectiveBg = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const o = hex(getComputedStyle(e).backgroundColor);
      if (o && o.a > 0.95) return toHex(o);
    }
    return '#ffffff';
  };
  const collapse = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const IMPLICIT = { H1: 'heading', H2: 'heading', H3: 'heading', H4: 'heading', H5: 'heading', H6: 'heading',
    BUTTON: 'button', A: 'link', IMG: 'image', SVG: 'image', CANVAS: 'image', UL: 'list', OL: 'list', LI: 'listitem',
    NAV: 'landmark', MAIN: 'landmark', HEADER: 'landmark', FOOTER: 'landmark', ASIDE: 'landmark', SECTION: 'landmark',
    TEXTAREA: 'textbox', SELECT: 'textbox' };
  const ARIA = { button: 'button', link: 'link', heading: 'heading', img: 'image', textbox: 'textbox', searchbox: 'textbox',
    checkbox: 'checkbox', switch: 'switch', list: 'list', listitem: 'listitem', navigation: 'landmark', main: 'landmark',
    banner: 'landmark', contentinfo: 'landmark', region: 'landmark', tab: 'button', menuitem: 'button', option: 'button' };
  // Accessible name from content: text of the subtree, skipping aria-hidden parts and hidden boxes.
  const accName = (root) => {
    const parts = [];
    const rec = (e) => {
      if (e.nodeType === 3) { parts.push(e.textContent); return; }
      if (e.nodeType !== 1) return;
      if (e.getAttribute('aria-hidden') === 'true') return;
      const c = getComputedStyle(e);
      if (c.display === 'none' || c.visibility === 'hidden') return;
      for (const k of e.childNodes) rec(k);
    };
    rec(root);
    return collapse(parts.join(' '));
  };
  const NAMED_BY_TEXT = { button: 1, link: 1, heading: 1, checkbox: 1, switch: 1 };
  const roleOf = (el) => {
    const r = el.getAttribute('role');
    if (r && ARIA[r]) return ARIA[r];
    const tag = el.tagName.toUpperCase();
    if (tag === 'INPUT') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (t === 'checkbox' || t === 'radio') return 'checkbox';
      if (t === 'button' || t === 'submit' || t === 'reset') return 'button';
      return 'textbox';
    }
    if (tag === 'SECTION' && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) return null;
    return IMPLICIT[tag] || null;
  };
  const labelFor = (el) => {
    const al = el.getAttribute('aria-label');
    if (al) return collapse(al);
    const lb = el.getAttribute('aria-labelledby');
    if (lb) {
      const t = lb.split(/\s+/).map((id) => { const n = document.getElementById(id); return n ? n.textContent : ''; }).join(' ');
      if (collapse(t)) return collapse(t);
    }
    if (el.labels && el.labels.length) return collapse(Array.from(el.labels).map((l) => l.textContent).join(' '));
    const alt = el.getAttribute('alt');
    if (alt) return collapse(alt);
    const tag = el.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA') return collapse(el.getAttribute('placeholder') || el.value || '');
    return '';
  };
  const visible = (el, cs) => {
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
    if (parseFloat(cs.opacity) === 0) return false;
    return true;
  };
  const rectOf = (r) => ({ x: r.left + sx, y: r.top + sy, w: r.width, h: r.height });
  const textRect = (el) => {
    const rects = [];
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
    }
    if (!rects.length) return null;
    const l = Math.min(...rects.map((r) => r.left)), t = Math.min(...rects.map((r) => r.top));
    const rr = Math.max(...rects.map((r) => r.right)), b = Math.max(...rects.map((r) => r.bottom));
    return { x: l + sx, y: t + sy, w: rr - l, h: b - t };
  };
  const styleOf = (el, cs) => {
    const fg = hex(cs.color);
    return {
      fg: fg ? toHex(fg) : undefined,
      bg: effectiveBg(el),
      fontSize: parseFloat(cs.fontSize),
      fontWeight: parseInt(cs.fontWeight, 10) || 400,
      radius: parseFloat(cs.borderTopLeftRadius) || 0,
      source: 'css',
    };
  };
  let n = 0;
  const walk = (el, depth) => {
    const cs = getComputedStyle(el);
    if (!visible(el, cs)) { if (cs.display === 'none') return; }
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'HEAD') return;
    const shown = visible(el, cs);
    const role = roleOf(el);
    const box = el.getBoundingClientRect();
    const own = collapse(Array.from(el.childNodes).filter((x) => x.nodeType === 3).map((x) => x.textContent).join(' '));
    const bgc = hex(cs.backgroundColor);
    const painted = (bgc && bgc.a > 0.05) || (cs.backgroundImage && cs.backgroundImage !== 'none') ||
      (parseFloat(cs.borderTopWidth) > 0 && hex(cs.borderTopColor) && hex(cs.borderTopColor).a > 0.05);
    const interactive = role === 'button' || role === 'link' || role === 'textbox' || role === 'checkbox' || role === 'switch' ||
      el.hasAttribute('onclick') || el.getAttribute('tabindex') === '0';
    if (shown && box.width > 0 && box.height > 0) {
      let entry = null;
      if (role) {
        const text = tag === 'INPUT' ? '' : own;
        entry = { role, name: labelFor(el) || (NAMED_BY_TEXT[role] ? accName(el) : ''), text, rect: textRect(el) && own && !interactive ? textRect(el) : rectOf(box) };
        if (role === 'heading' && own) entry.rect = textRect(el) || entry.rect;
      } else if (own) {
        entry = { role: 'text', name: '', text: own, rect: textRect(el) || rectOf(box) };
      } else if (painted && box.width >= 12 && box.height >= 12) {
        entry = { role: 'container', name: '', text: '', rect: rectOf(box) };
      }
      if (entry) {
        if (tag === 'INPUT' || tag === 'TEXTAREA') entry.text = el.value || '';
        entry.id = 'n' + (n++);
        entry.depth = depth;
        entry.interactive = interactive;
        if (el.disabled) entry.disabled = true;
        entry.style = styleOf(el, cs);
        entry.kind = tag.toLowerCase();
        items.push(entry);
      }
    }
    if (tag === 'SVG' || tag === 'CANVAS' || tag === 'IMG') return;
    for (const c of el.children) walk(c, depth + 1);
  };
  walk(document.body, 0);
  return { viewport: { w: vw, h: vh, scale: window.devicePixelRatio }, doc: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }, items };
})()`;
