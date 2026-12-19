/**
 * Runs inside the page (via Runtime.evaluate). Walks the DOM once and returns a flat,
 * reading-order list of the things a user can see or tap: text, controls, images, landmarks and
 * painted boxes. Frames are layout boxes (like React Native's), not tight glyph bounds. Plain ES2019 on purpose: it is sent as a string.
 */
export const EXTRACT_TREE_SCRIPT = String.raw`(() => {
  const items = [];
  const vw = window.innerWidth, vh = window.innerHeight;
  // Frames are where the user sees them: relative to the viewport, like the screenshot and like a native tree. A page that is not
  // scrolled has the same numbers either way.
  // Computed colours are rgb()/rgba() for the old syntaxes, but Chrome keeps the authored colour space for oklch(), lab(),
  // color(), color-mix() (Tailwind 4 writes every palette colour in oklch): those are converted to sRGB by painting one pixel.
  let swatch = null;
  const viaCanvas = (c) => {
    try {
      if (!swatch) { const cv = document.createElement('canvas'); cv.width = 1; cv.height = 1; swatch = cv.getContext('2d', { willReadFrequently: true }); }
      swatch.clearRect(0, 0, 1, 1);
      swatch.fillStyle = '#010203';
      swatch.fillStyle = c;
      if (swatch.fillStyle === '#010203') return null; // not a colour the canvas understands
      swatch.fillRect(0, 0, 1, 1);
      const d = swatch.getImageData(0, 0, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    } catch (e) { return null; }
  };
  const hex = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return c && c !== 'transparent' && /\(/.test(c) ? viaCanvas(c) : null;
    const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
    const a = p.length > 3 ? p[3] : 1;
    return { r: p[0], g: p[1], b: p[2], a };
  };
  const toHex = (o) => '#' + [o.r, o.g, o.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  // The flat tree, as it is drawn and as a screen reader reads it (#637): an open shadow root's children replace its host's light
  // children, and a <slot> stands for the elements assigned to it (its own children are the fallback). Up the tree, a slotted
  // element's parent is its slot and a shadow root's top child's parent is the host. On a page without shadow roots both are the
  // plain DOM. A closed shadow root cannot be read from the page and stays out.
  const up = (e) => e.assignedSlot || e.parentElement || (e.parentNode && e.parentNode.host) || null;
  const kids = (e) => {
    if (e.shadowRoot) return Array.from(e.shadowRoot.children);
    if (e.tagName === 'SLOT' && e.assignedElements) { const a = e.assignedElements({ flatten: true }); if (a.length) return a; }
    return Array.from(e.children);
  };
  // The nodes drawn inside e, text included: a host's shadow root, a slot's assigned nodes (else its fallback), else the children.
  // A <slot> draws no box of its own (display: contents): it is transparent, its nodes stand in its place.
  const nodesOf = (e) => {
    let own = e.shadowRoot ? Array.from(e.shadowRoot.childNodes) : Array.from(e.childNodes);
    if (e.tagName === 'SLOT' && e.assignedNodes) { const a = e.assignedNodes({ flatten: true }); if (a.length) own = a; }
    const out = [];
    for (const k of own) if (k.nodeType === 1 && k.tagName === 'SLOT') out.push(...nodesOf(k)); else out.push(k);
    return out;
  };
  // the element a text node is drawn in: its slot when slotted (it inherits the look through the slot)
  const holder = (n) => n.assignedSlot || n.parentElement;
  const within = (a, b) => { for (let e = b; e; e = up(e)) if (e === a) return true; return false; };
  const effectiveBg = (el) => {
    for (let e = el; e && e.nodeType === 1; e = up(e)) {
      const o = hex(getComputedStyle(e).backgroundColor);
      if (o && o.a > 0.95) return toHex(o);
    }
    return '#ffffff';
  };
  const collapse = (s) => (s || '').replace(/\s+/g, ' ').trim();
  // CSS generated content (::before, ::after) is drawn, and the accessible name computation includes it (accname 1.2, 2F.ii). Only
  // literal strings are taken: a counter, attr() or a quote mark is rendered by the browser from state the DOM does not say, so a
  // content with any of them is left out whole (not guessed).
  const generated = (el, which) => {
    const c = getComputedStyle(el, which).content;
    if (!c || c === 'none' || c === 'normal') return '';
    const parts = [];
    const re = /\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*/y;
    let i = 0;
    while (i < c.length) {
      re.lastIndex = i;
      const m = re.exec(c);
      if (!m) return '';
      parts.push(m[1].slice(1, -1).replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1'));
      i = re.lastIndex;
    }
    // a glyph of the private use area is an icon font's picture, not text
    return parts.join('').replace(/[\ue000-\uf8ff]/g, '');
  };
  const IMPLICIT = { H1: 'heading', H2: 'heading', H3: 'heading', H4: 'heading', H5: 'heading', H6: 'heading',
    BUTTON: 'button', A: 'link', IMG: 'image', SVG: 'image', CANVAS: 'image', UL: 'list', OL: 'list', LI: 'listitem',
    NAV: 'landmark', MAIN: 'landmark', HEADER: 'landmark', FOOTER: 'landmark', ASIDE: 'landmark', SECTION: 'landmark',
    TEXTAREA: 'textbox', SELECT: 'textbox' };
  const ARIA = { button: 'button', link: 'link', heading: 'heading', img: 'image', textbox: 'textbox', searchbox: 'textbox',
    checkbox: 'checkbox', switch: 'switch', list: 'list', listitem: 'listitem', navigation: 'landmark', main: 'landmark',
    banner: 'landmark', contentinfo: 'landmark', region: 'landmark', tab: 'button', menuitem: 'button', option: 'button' };
  // Accessible name from content: text of the subtree, skipping aria-hidden parts and hidden boxes.
  // Inline boxes (spans, ruby columns) join without a space; block-level boundaries add one.
  const accName = (root) => {
    const parts = [];
    const rec = (e) => {
      if (e.nodeType === 3) { parts.push(e.textContent); return; }
      if (e.nodeType !== 1) return;
      if (e.getAttribute('aria-hidden') === 'true') return;
      const c = getComputedStyle(e);
      if (c.display === 'none' || c.visibility === 'hidden') return;
      const block = e !== root && /^(block|flex|grid|list-item|table|flow-root)/.test(c.display);
      if (block) parts.push(' ');
      parts.push(generated(e, '::before'));
      for (const k of nodesOf(e)) rec(k);
      parts.push(generated(e, '::after'));
      if (block) parts.push(' ');
    };
    rec(root);
    return collapse(parts.join(''));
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
      const t = lb.split(/\s+/).map((id) => { const r = el.getRootNode(); const n = (r.getElementById ? r : document).getElementById(id); return n ? n.textContent : ''; }).join(' ');
      if (collapse(t)) return collapse(t);
    }
    // A <label> that wraps its field names it with the label's own words: the options of a <select> or the content of a
    // <textarea> are the field's value, not its name (accessible name computation).
    const labelText = (l) => {
      let t = '';
      const rec = (e) => {
        for (const k of nodesOf(e)) {
          if (k.nodeType === 3) t += k.textContent;
          else if (k.nodeType === 1 && !/^(SELECT|TEXTAREA|DATALIST)$/i.test(k.tagName)) rec(k);
        }
      };
      rec(l);
      return t;
    };
    if (el.labels && el.labels.length) return collapse(Array.from(el.labels).map(labelText).join(' '));
    const alt = el.getAttribute('alt');
    if (alt) return collapse(alt);
    const tag = el.tagName.toUpperCase();
    // A field's name is its label, else its placeholder, never its value: Chrome's accessibility tree lists placeholder as the
    // last name source and keeps the value apart (an unlabelled date field or select is unnamed; test/field-names.test.ts).
    if (tag === 'INPUT' || tag === 'TEXTAREA') return collapse(el.getAttribute('placeholder') || '');
    return '';
  };
  const visible = (el, cs) => {
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
    if (parseFloat(cs.opacity) === 0) return false;
    return true;
  };
  // Screen-reader-only content: the page draws it so that nobody can see it (the sr-only / visually-hidden recipes:
  // clip rect(0,0,0,0), clip-path inset(50%+), a 1 px box with overflow hidden, text-indent far off, moved off screen)
  // or its font-size is 0. Returns null, 'clip' (the content of the subtree is hidden too) or 'self' (this element only).
  const hiddenKind = (cs, box) => {
    const clipRect = /^rect\(\s*[01](px)?[ ,]+[01](px)?[ ,]+[01](px)?[ ,]+[01](px)?\s*\)$/.test(cs.clip || '');
    const clipPath = /^inset\(\s*(50|100)%/.test(cs.clipPath || '');
    const tiny = box.width <= 1.5 || box.height <= 1.5;
    const abs = cs.position === 'absolute' || cs.position === 'fixed';
    if ((clipRect && abs) || clipPath) return 'clip';
    if (tiny && (cs.overflow !== 'visible' || cs.overflowX !== 'visible')) return 'clip';
    if (parseFloat(cs.textIndent) <= -999 && cs.overflow !== 'visible') return 'clip';
    if (abs && (box.right <= 0 || box.bottom <= 0)) return 'clip';
    if (parseFloat(cs.fontSize) === 0) return 'self';
    return null;
  };
  const rectOf = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  // Painted borders by side ("2px #5cb85c"): the underline of the active tab is a border, not a colour of its text.
  const bordersOf = (cs) => {
    const o = {};
    let any = false;
    for (const [k, side] of [['t', 'Top'], ['r', 'Right'], ['b', 'Bottom'], ['l', 'Left']]) {
      const w = parseFloat(cs['border' + side + 'Width']);
      const st = cs['border' + side + 'Style'];
      const c = hex(cs['border' + side + 'Color']);
      if (w > 0 && st !== 'none' && st !== 'hidden' && c && c.a > 0.05) { o[k] = Math.round(w * 100) / 100 + 'px ' + toHex(c); any = true; }
    }
    return any ? o : undefined;
  };
  const styleOf = (el, cs) => {
    const fg = hex(cs.color);
    const op = parseFloat(cs.opacity);
    return {
      fg: fg ? toHex(fg) : undefined,
      bg: effectiveBg(el),
      fontSize: parseFloat(cs.fontSize),
      fontWeight: parseInt(cs.fontWeight, 10) || 400,
      radius: parseFloat(cs.borderTopLeftRadius) || 0,
      source: 'css',
      borders: bordersOf(cs),
      decoration: cs.textDecorationLine && cs.textDecorationLine !== 'none' ? cs.textDecorationLine : undefined,
      opacity: op < 1 ? Math.round(op * 100) / 100 : undefined,
    };
  };
  // State the page declares: what a person sees (checked, selected, current page, open) and what assistive technology announces.
  const statesOf = (el, tag) => {
    const o = {};
    const flag = (name) => { const v = el.getAttribute(name); return v === null ? undefined : v === 'true'; };
    const isBox = tag === 'INPUT' && /^(checkbox|radio)$/i.test(el.getAttribute('type') || '');
    if (isBox ? el.checked : el.getAttribute('aria-checked') === 'true') o.checked = true;
    if (el.getAttribute('aria-selected') === 'true' || (tag === 'OPTION' && el.selected)) o.selected = true;
    const cur = el.getAttribute('aria-current');
    if (cur && cur !== 'false') o.current = cur;
    const ex = flag('aria-expanded'); if (ex !== undefined) o.expanded = ex;
    const pr = flag('aria-pressed'); if (pr !== undefined) o.pressed = pr;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') o.disabled = true;
    return Object.keys(o).length ? o : undefined;
  };
  // What a person reads on a control or heading: the text of the subtree (not its aria-label), without screen-reader-only parts.
  const shownText = (root) => {
    const parts = [];
    const rec = (e) => {
      if (e.nodeType === 3) { parts.push(e.textContent); return; }
      if (e.nodeType !== 1) return;
      if (e.getAttribute('aria-hidden') === 'true') return;
      const c = getComputedStyle(e);
      if (c.display === 'none' || c.visibility === 'hidden') return;
      if (e !== root && hiddenKind(c, e.getBoundingClientRect()) === 'clip') return;
      const block = e !== root && /^(block|flex|grid|list-item|table|flow-root)/.test(c.display);
      if (block) parts.push(' ');
      parts.push(generated(e, '::before'));
      for (const k of nodesOf(e)) rec(k);
      parts.push(generated(e, '::after'));
      if (block) parts.push(' ');
    };
    rec(root);
    return collapse(parts.join(''));
  };
  // Inline formatting: a text whose inline children (<strong>, <em>, <a>, <span>) carry text is one run of
  // styled spans. The parent item gets spans; the inline children items get spanOf (the comparator drops
  // them when the other side can express spans too, as React Native nested <Text> does).
  const foldedBy = new Map();
  const inlineSpans = (root, parentId) => {
    const spans = [];
    const folded = [];
    const rec = (e, link) => {
      const cs = getComputedStyle(e);
      const fg = hex(cs.color);
      const style = { fg: fg && fg.a > 0.05 ? toHex(fg) : undefined, fontWeight: parseInt(cs.fontWeight, 10) || 400, italic: cs.fontStyle === 'italic' };
      for (const k of nodesOf(e)) {
        if (k.nodeType === 3) {
          const t = k.textContent.replace(/\s+/g, ' ');
          if (t.trim() || t === ' ') spans.push(Object.assign({ text: t }, style, link ? { link: true } : {}));
        } else if (k.nodeType === 1) {
          const tag = k.tagName.toUpperCase();
          if (tag === 'BR') { spans.push(Object.assign({ text: ' ' }, style)); continue; }
          const kc = getComputedStyle(k);
          if (kc.display !== 'inline' || kc.visibility === 'hidden' || k.getAttribute('aria-hidden') === 'true') continue;
          if (tag === 'IMG' || tag === 'SVG' || tag === 'CANVAS' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') continue;
          folded.push(k);
          rec(k, link || tag === 'A' || k.getAttribute('role') === 'link');
        }
      }
    };
    rec(root, false);
    if (!folded.length) return null;
    for (const k of folded) foldedBy.set(k, parentId);
    return spans.map((x) => Object.assign({}, x, { text: x.text }));
  };
  // Where the text itself is: the line boxes of the element's own text (direct text nodes and the text of inline children,
  // the same runs inlineSpans folds), not the element's box. A label that wraps an input, a paragraph with padding or a
  // stretched block all report the lines only. Each client rect (the font's content area) is widened to the CSS line height,
  // centred, so it is the same thing a native text engine reports as a line box.
  const TEXT_SKIP = { IMG: 1, SVG: 1, CANVAS: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, SCRIPT: 1, STYLE: 1 };
  const runNodes = (root) => {
    const out = [];
    const rec = (e) => {
      for (const k of nodesOf(e)) {
        if (k.nodeType === 3) { if (k.textContent.trim()) out.push(k); }
        else if (k.nodeType === 1) {
          const tag = k.tagName.toUpperCase();
          if (TEXT_SKIP[tag] || k.getAttribute('aria-hidden') === 'true') continue;
          const kc = getComputedStyle(k);
          if (kc.display !== 'inline' || kc.visibility === 'hidden') continue;
          rec(k);
        }
      }
    };
    rec(root);
    return out;
  };
  const textBoxOf = (el) => {
    const range = document.createRange();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const node of runNodes(el)) {
      const pc = getComputedStyle(holder(node));
      const lhRaw = parseFloat(pc.lineHeight);
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width <= 0 || r.height <= 0) continue;
        const lh = lhRaw > 0 ? lhRaw : r.height;
        const cy = r.top + r.height / 2;
        x0 = Math.min(x0, r.left); x1 = Math.max(x1, r.right);
        y0 = Math.min(y0, cy - lh / 2); y1 = Math.max(y1, cy + lh / 2);
      }
    }
    if (!(x1 > x0 && y1 > y0)) return null;
    // A text cut by its own element (ellipsis, line clamp) ends where the element's content box ends: the rest is laid out but not drawn.
    if (cutOf(el)) {
      const b = el.getBoundingClientRect(), c = getComputedStyle(el);
      x1 = Math.min(x1, b.right - parseFloat(c.paddingRight)); y1 = Math.min(y1, b.bottom - parseFloat(c.paddingBottom));
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  const cutOf = (el) => {
    const c = getComputedStyle(el);
    if (c.overflowX === 'visible' && c.overflowY === 'visible') return false;
    if (c.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) return true;
    return c.webkitLineClamp !== 'none' && c.webkitLineClamp !== '' && el.scrollHeight > el.clientHeight + 1;
  };
  // ---- declared look (ItemLook in structural/types.ts): what decides how an item is drawn, composited over its ancestors.
  const rgba = (c) => hex(c) || { r: 0, g: 0, b: 0, a: 0 };
  const over = (b, f, a) => ({ r: f.r * a + b.r * (1 - a), g: f.g * a + b.g * (1 - a), b: f.b * a + b.b * (1 - a), a: 1 });
  const seen = (c, groups) => toHex(groups.reduceRight((x, g) => over(g.behind, x, g.op), c));
  const paintMemo = new Map();
  // Colour behind the content of el (its own background included), whether a picture is in it, the opacity so far, and the nearest painted box.
  const paintOf = (el) => {
    if (!el || el.nodeType !== 1) return { bg: { r: 255, g: 255, b: 255, a: 1 }, image: false, groups: [], surface: null };
    const hit = paintMemo.get(el);
    if (hit) return hit;
    const above = paintOf(up(el));
    const cs = getComputedStyle(el);
    // An element with opacity is drawn as a group, then mixed with what is behind it.
    const op = parseFloat(cs.opacity) >= 0 ? parseFloat(cs.opacity) : 1;
    const groups = op < 1 ? above.groups.concat([{ behind: above.bg, op }]) : above.groups;
    const own = rgba(cs.backgroundColor);
    const bg = over(above.bg, own, own.a);
    const pic = !!cs.backgroundImage && cs.backgroundImage !== 'none';
    const image = pic || (above.image && (own.a < 0.99 || op < 1));
    const borders = {};
    let edge = false;
    for (const [k, side] of [['t', 'Top'], ['r', 'Right'], ['b', 'Bottom'], ['l', 'Left']]) {
      const w = parseFloat(cs['border' + side + 'Width']);
      const st = cs['border' + side + 'Style'];
      const c = rgba(cs['border' + side + 'Color']);
      if (w > 0 && st !== 'none' && st !== 'hidden' && c.a > 0.03) { borders[k] = [Math.round(w * 100) / 100, seen(over(bg, c, c.a), groups)]; edge = true; }
    }
    const b = el.getBoundingClientRect();
    const tag = el.tagName.toUpperCase();
    const page = tag === 'HTML' || tag === 'BODY' || (b.width >= vw * 0.99 && b.height >= vh * 0.8);
    let surface = above.surface;
    if (!page && b.width > 0 && b.height > 0 && (edge || pic || seen(bg, groups) !== seen(above.bg, above.groups)))
      surface = { rect: rectOf(b), bg: image ? 'image' : seen(bg, groups), radius: Math.min(parseFloat(cs.borderTopLeftRadius) || 0, Math.min(b.width, b.height) / 2), borders };
    const p = { bg, image, groups, surface };
    paintMemo.set(el, p);
    return p;
  };
  const decorationOf = (el) => {
    const out = new Set();
    for (let e = el; e && e.nodeType === 1; e = up(e)) {
      const c = getComputedStyle(e);
      for (const d of (c.textDecorationLine || '').split(' ')) if (d && d !== 'none') out.add(d);
      if (/^inline-/.test(c.display) || c.position === 'absolute' || c.position === 'fixed' || c.float !== 'none') break;
    }
    return Array.from(out).sort().join(' ') || undefined;
  };
  const runLook = (e, root, pseudo) => {
    const c = getComputedStyle(e, pseudo || null), p = paintOf(e), fg = rgba(c.color);
    const own = e !== root && rgba(c.backgroundColor).a > 0.03;
    const sp = parseFloat(c.letterSpacing);
    return { fg: seen(over(p.bg, fg, fg.a), p.groups), bg: own ? seen(p.bg, p.groups) : undefined, fontSize: parseFloat(c.fontSize), fontWeight: parseInt(c.fontWeight, 10) || 400,
      italic: c.fontStyle === 'italic' || undefined, decoration: decorationOf(e), transform: c.textTransform !== 'none' ? c.textTransform : undefined, spacing: sp ? sp : undefined };
  };
  const lineCount = (el) => {
    const tops = [];
    const range = document.createRange();
    for (const node of runNodes(el)) {
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) { if (r.width <= 0) continue; const cy = r.top + r.height / 2; if (!tops.some((t) => Math.abs(t - cy) < r.height / 2)) tops.push(cy); }
    }
    return tops.length;
  };
  const ALIGN = { start: 'left', left: 'left', '-webkit-left': 'left', center: 'center', '-webkit-center': 'center', end: 'right', right: 'right', '-webkit-right': 'right' };
  const inRun = new Set();
  const lookOf = (el, cs, tag, role, control) => {
    const p = paintOf(el);
    const o = { bg: p.image ? 'image' : seen(p.bg, p.groups) };
    if (p.surface) o.surface = p.surface;
    if (control) o.inControl = true;
    if (inRun.has(el)) o.inRun = true;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (tag === 'INPUT' && (type === 'checkbox' || type === 'radio') && cs.appearance !== 'none') o.native = true;
    if (tag === 'SVG') {
      const shape = el.querySelector('path,circle,rect,line,polyline,polygon,ellipse');
      if (shape) {
        const c = getComputedStyle(shape);
        const paint = c.stroke && c.stroke !== 'none' ? c.stroke : c.fill;
        if (paint && paint !== 'none' && !/url\(/.test(paint)) { const k = rgba(paint); o.icon = seen(over(p.bg, k, k.a), paintOf(shape).groups); }
      }
      return o;
    }
    if (role === 'textbox') {
      o.align = ALIGN[cs.textAlign];
      if (tag === 'SELECT') o.value = el.selectedOptions && el.selectedOptions.length ? collapse(el.selectedOptions[0].textContent) : '';
      else if (tag === 'TEXTAREA' || /^(text|search|email|tel|url|number|password)$/.test(type)) {
        if (type !== 'password') o.value = collapse(el.value);
        const ph = el.getAttribute('placeholder');
        if (ph && !el.value) { const k = getComputedStyle(el, '::placeholder'), f = rgba(k.color); const a = f.a * (parseFloat(k.opacity) >= 0 ? parseFloat(k.opacity) : 1); o.placeholder = { text: collapse(ph), color: seen(over(p.bg, f, a), p.groups) }; }
        const fr = runLook(el, el); fr.text = o.value || ''; o.runs = [fr];
      }
      return o;
    }
    const nodes = TEXT_SKIP[tag] ? [] : runNodes(el);
    const direct = nodesOf(el).some((x) => x.nodeType === 3 && x.textContent.trim());
    const interactive = role === 'button' || role === 'link' || role === 'checkbox' || role === 'switch';
    // generated text (::before, ::after) is drawn: a run of its own, in the pseudo-element's look
    const gen = TEXT_SKIP[tag] ? [] : ['::before', '::after'].map((w) => [w, generated(el, w)]).filter(([, t]) => t);
    if (direct || gen.length || (nodes.length >= 2 && !interactive)) {
      const pseudo = ([w, t]) => Object.assign({ text: t.replace(/\s+/g, ' ') }, runLook(el, el, w));
      o.runs = [
        ...gen.filter(([w]) => w === '::before').map(pseudo),
        ...nodes.map((n) => Object.assign({ text: n.textContent.replace(/\s+/g, ' ') }, runLook(holder(n), el))),
        ...gen.filter(([w]) => w === '::after').map(pseudo),
      ];
      o.lines = lineCount(el);
      o.align = ALIGN[cs.textAlign];
      if (cutOf(el)) o.truncated = true;
      if (interactive) {
        o.textRect = textBoxOf(el) || undefined;
        for (const n of nodes) for (let e = holder(n); e && e !== el; e = up(e)) inRun.add(e);
      }
    } else if (tag === 'INPUT' && role === 'button' && el.value) {
      o.runs = [Object.assign({ text: el.value }, runLook(el, el))];
    }
    return o;
  };
  // The element's own text as drawn: adjacent text nodes join as they are (React writes #{tag} as "#" and "security", drawn
  // "#security"), a comment between them draws nothing (server-rendered React's empty comment), an element between them keeps a space.
  const ownText = (el) => {
    let s = '';
    let seen = false;
    let apart = false;
    for (const x of nodesOf(el)) {
      if (x.nodeType === 3) {
        s += (apart ? ' ' : '') + x.textContent;
        seen = true;
        apart = false;
      } else if (x.nodeType === 1 && seen) apart = true;
    }
    return collapse(generated(el, '::before') + s + generated(el, '::after'));
  };
  let n = 0;
  const walk = (el, depth, hiddenAbove, vhAbove, inControl) => {
    const cs = getComputedStyle(el);
    if (!visible(el, cs)) { if (cs.display === 'none') return; }
    // Not rendered although it has a box: the content of a closed <details> (Chrome hides it with content-visibility), or any
    // content-visibility: hidden subtree. checkVisibility() says so; display: contents has no box of its own and is walked through.
    if (cs.display !== 'contents' && el.checkVisibility && !el.checkVisibility()) return;
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'HEAD') return;
    const shown = visible(el, cs);
    const hidden = hiddenAbove || el.getAttribute('aria-hidden') === 'true';
    const role = roleOf(el);
    const box = el.getBoundingClientRect();
    const hk = hiddenKind(cs, box);
    const vh = vhAbove || hk === 'clip';
    const own = ownText(el);
    const bgc = hex(cs.backgroundColor);
    const painted = (bgc && bgc.a > 0.05) || (cs.backgroundImage && cs.backgroundImage !== 'none') ||
      (parseFloat(cs.borderTopWidth) > 0 && hex(cs.borderTopColor) && hex(cs.borderTopColor).a > 0.05);
    const interactive = role === 'button' || role === 'link' || role === 'textbox' || role === 'checkbox' || role === 'switch' ||
      el.hasAttribute('onclick') || el.getAttribute('tabindex') === '0';
    if (shown && box.width > 0 && box.height > 0) {
      let entry = null;
      if (role) {
        const text = tag === 'INPUT' ? '' : own;
        entry = { role, name: labelFor(el) || (NAMED_BY_TEXT[role] ? accName(el) : ''), text, rect: rectOf(box) };
      } else if (own) {
        entry = { role: 'text', name: '', text: own, rect: rectOf(box) };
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
        const st = statesOf(el, tag);
        if (st) entry.states = st;
        if (role && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && (interactive || NAMED_BY_TEXT[role])) {
          const shown = shownText(el);
          if (shown) entry.shown = shown;
        }
        entry.kind = tag.toLowerCase();
        if (foldedBy.has(el)) entry.spanOf = foldedBy.get(el);
        if ((entry.role === 'text' || entry.role === 'heading') && entry.text && tag !== 'INPUT' && tag !== 'TEXTAREA') {
          const sp = inlineSpans(el, entry.id);
          if (sp) entry.spans = sp;
        }
        if (hidden) entry.hidden = true;
        if (vh || hk) entry.visuallyHidden = true;
        entry.look = lookOf(el, cs, tag, role, inControl);
        if (entry.text && !entry.interactive && entry.role !== 'textbox' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
          entry.textRect = textBoxOf(el) || entry.rect;
        }
        items.push(entry);
        elOf.set(entry, el);
      }
    }
    // One inline formatting context: a block with no text node of its own whose text comes from two or more inline
    // elements (<strong>Title</strong> <span>description</span>). A native text engine draws that as one run
    // (a React Native nested <Text>), so it is one text with spans; the inline elements are folded into it. Blocks that
    // hold a link, a button, a heading or any other element with a role in the run are left alone (each is its own item).
    if (shown && box.width > 0 && box.height > 0 && !own && cs.display !== 'inline' && !TEXT_SKIP[tag] && !hidden) {
      const nodes = runNodes(el);
      const plain = nodes.length >= 2 && nodes.every((tn) => {
        for (let e = holder(tn); e && e !== el; e = up(e)) if (roleOf(e)) return false;
        return true;
      });
      if (plain) {
        const hid = 'n' + n;
        const sp = inlineSpans(el, hid);
        const text = sp ? collapse(sp.map((x) => x.text).join('')) : '';
        if (text) {
          n++;
          const host = { id: hid, role: role === 'heading' && !interactive ? 'heading' : 'text', name: '', text, rect: rectOf(box),
            depth, interactive: false, style: styleOf(el, cs), kind: tag.toLowerCase(), spans: sp, inlineRun: true,
            textRect: textBoxOf(el) || rectOf(box), look: lookOf(el, cs, tag, null, inControl || interactive) };
          if (vh || hk) host.visuallyHidden = true;
          items.push(host);
          elOf.set(host, el);
        }
      }
    }
    if (tag === 'SVG' || tag === 'CANVAS' || tag === 'IMG') return;
    const inside = inControl || (interactive && role !== 'textbox' && !!role);
    for (const c of kids(el)) walk(c, depth + 1, hidden, vh, inside);
  };
  const elOf = new Map();
  walk(document.body, 0, false, false, false);
  // Under a layer that blurs what is behind it (backdrop-filter, a dialog's backdrop): the screenshot shows such an item blurred, which a
  // port draws without the blur. Marked, so that colours sampled from the screenshot are not compared for it; its declared look still is.
  for (const it of items) {
    const el = elOf.get(it);
    const r = it.rect;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    if (!el || cx < 0 || cy < 0 || cx >= vw || cy >= vh) continue;
    for (const top of document.elementsFromPoint(cx, cy)) {
      // across a shadow boundary the point gives the host, which contains the element in the flat tree
      if (top === el || within(el, top) || within(top, el)) break;
      const f = getComputedStyle(top);
      if ((f.backdropFilter && f.backdropFilter !== 'none') || (f.webkitBackdropFilter && f.webkitBackdropFilter !== 'none')) {
        it.underBackdrop = true;
        break;
      }
    }
  }
  return { viewport: { w: vw, h: vh, scale: window.devicePixelRatio }, scroll: { x: window.scrollX, y: window.scrollY }, doc: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }, items };
})()`;
