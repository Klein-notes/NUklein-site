// 畫面引擎：把 tools/build-boards.mjs 從畫布轉出來的模板畫成網頁。
// 模板節點：字串＝文字；{x}＝帶入文字；[標籤, 屬性, 子節點]；['$for', 清單, 變數名, 子節點]；
// ['$if', 條件, 子節點]；['$use', 元件名, 屬性]。
const SVG = 'http://www.w3.org/2000/svg';
const get = (o, path) => { let v = o; for (const k of path) { if (v == null) return undefined; v = v[k]; } return v; };
const val = (p, sc) => (typeof p === 'string' ? p : p.p ? get(sc, p.p) : p.m.map((x) => { if (typeof x === 'string') return x; const v = get(sc, x.p); return v == null || v === false ? '' : v; }).join(''));

export class DCLogic {
  constructor(props) { this.props = props; this.state = {}; }
  setState(patch, cb) {
    const c = this.$c; if (!c || c.dead) { if (typeof patch === 'object') this.state = { ...this.state, ...patch }; return; }
    c.q.push(patch); if (cb) c.cbs.push(cb); schedule(c);
  }
  forceUpdate() { if (this.$c && !this.$c.dead) schedule(this.$c); }
}

let dirty = new Set(), waiting = false;
function schedule(c) { dirty.add(c); if (!waiting) { waiting = true; queueMicrotask(flush); } }
function flush() {
  waiting = false; const list = [...dirty].sort((a, b) => a.depth - b.depth); dirty = new Set();
  for (const c of list) if (!c.dead) c.update();
}

// ---- 模板 → 虛擬節點 ----
const scopeOf = (sc, k, v) => { const o = Object.create(sc); o[k] = v; return o; };
function build(kids, sc) {
  return kids.map((n) => {
    if (typeof n === 'string') return { t: 0, s: n };
    if (n.x) { const v = get(sc, n.x); return v == null || v === false || v === true ? { t: 3, c: [] } : { t: 1, tag: 'span', a: { class: 'sc-interp' }, c: [{ t: 0, s: String(v) }] }; }
    if (n[0] === '$if') return { t: 3, c: get(sc, n[1]) ? build(n[2], sc) : [] };
    if (n[0] === '$for') { const L = get(sc, n[1]); return { t: 3, c: (Array.isArray(L) ? L : []).map((v) => ({ t: 3, c: build(n[3], scopeOf(sc, n[2], v)) })) }; }
    const a = {}; for (const k in n[1]) a[k] = val(n[1][k], sc);
    if (n[0] === '$use') return { t: 2, name: n[2], a, key: a.key };
    return { t: 1, tag: n[0], a, c: build(n[2], sc) };
  });
}

// ---- 虛擬節點 → 畫面 ----
const refs = [], mounted = [];
const first = (v) => { if (v.t === 3) { for (const c of v.c) { const d = first(c); if (d) return d; } return null; } return v.dom; };
const EVT = { onDoubleClick: 'dblclick' };
function setAttr(el, k, v, old, svg) {
  if (k === 'ref') return;
  if (k[0] === 'o' && k[1] === 'n' && k[2] >= 'A' && k[2] <= 'Z') {
    const type = EVT[k] || (k === 'onChange' ? (el.tagName === 'SELECT' || /^(checkbox|radio|file)$/.test(el.type) ? 'change' : 'input') : k.slice(2).toLowerCase());
    const h = el.$h || (el.$h = {});
    if (!(type in h)) el.addEventListener(type, (ev) => { if (el.$h[type]) el.$h[type](ev); }, type.startsWith('touch') || type === 'wheel' ? { passive: true } : false);
    h[type] = typeof v === 'function' ? v : null; return;
  }
  if (k === 'style') { el.style.cssText = v == null ? '' : v; return; }
  if (k === 'value' && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) { el.$v = v; const s = v == null ? '' : String(v); if (el.value !== s) el.value = s; return; }
  if (k === 'checked') { el.checked = !!v; return; }
  if (v == null || typeof v === 'function' || (v === false && !/^(aria-|data-|draggable|contenteditable|spellcheck)/.test(k))) { el.removeAttribute(k); return; }
  if (k === 'src' && !v) { el.removeAttribute(k); return; }
  if (k === 'src' && /^assets\//.test(v)) v = new URL('../../' + v, import.meta.url).href;
  el.setAttribute(k, v === true && !/^(aria-|data-|draggable|contenteditable|spellcheck)/.test(k) ? '' : String(v));
}
function mount(v, parent, before, ctx) {
  if (v.t === 0) { v.dom = document.createTextNode(v.s); parent.insertBefore(v.dom, before); return; }
  if (v.t === 3) { for (const c of v.c) mount(c, parent, before, ctx); return; }
  if (v.t === 2) { mountUse(v, parent, before, ctx); return; }
  const svg = v.tag === 'svg' || (parent.namespaceURI === SVG && parent.tagName !== 'foreignObject');
  const el = v.dom = svg ? document.createElementNS(SVG, v.tag) : document.createElement(v.tag);
  if (v.tag === 'img' && !v.a.loading) { el.loading = ctx.app.eager ? 'eager' : 'lazy'; el.decoding = 'async'; }
  if (v.a.type) el.setAttribute('type', v.a.type);
  for (const k in v.a) if (k !== 'value') setAttr(el, k, v.a[k], undefined, svg);
  for (const c of v.c) mount(c, el, null, ctx);
  if ('value' in v.a) setAttr(el, 'value', v.a.value);
  parent.insertBefore(el, before);
  if (typeof v.a.ref === 'function') refs.push([v.a.ref, el]);
}
function drop(v) { // 收尾（ref、元件），不動畫面
  if (v.t === 3 || v.t === 1) v.c.forEach(drop);
  if (v.t === 1 && typeof v.a.ref === 'function') v.a.ref(null);
  if (v.t === 2 && v.i) v.i.kill();
}
function remove(v) { drop(v); detach(v); }
function detach(v) { if (v.t === 3) v.c.forEach(detach); else if (v.dom && v.dom.parentNode) v.dom.parentNode.removeChild(v.dom); }
function patch(o, n, parent, before, ctx) {
  // 換成另一張圖時整個換新的 <img>：沿用同一個的話，新圖下載完之前，舊圖會先被套上新圖的大小（看起來忽大忽小）
  const swap = n.tag === 'img' && o.tag === 'img' && o.a.src !== n.a.src && n.a.src; if (swap) n.a = { loading: 'eager', decoding: 'sync', ...n.a };
  if (swap || o.t !== n.t || o.tag !== n.tag || o.name !== n.name || (o.t === 2 && o.key !== n.key)) {
    const d = first(o) || before; mount(n, parent, d, ctx); remove(o); return;
  }
  if (n.t === 0) { n.dom = o.dom; if (o.s !== n.s) n.dom.nodeValue = n.s; return; }
  if (n.t === 3) { kids(o.c, n.c, parent, before, ctx); return; }
  n.dom = o.dom;
  if (n.t === 2) { n.i = o.i; n.i.receive(n.a); return; }
  const el = n.dom;
  for (const k in o.a) if (!(k in n.a)) setAttr(el, k, null);
  for (const k in n.a) if (k !== 'value' && o.a[k] !== n.a[k]) setAttr(el, k, n.a[k], o.a[k]);
  if (o.a.ref !== n.a.ref) { if (typeof o.a.ref === 'function') o.a.ref(null); if (typeof n.a.ref === 'function') refs.push([n.a.ref, el]); }
  if (!('contenteditable' in n.a)) kids(o.c, n.c, el, null, ctx);
  else n.c = o.c;
  if ('value' in n.a) setAttr(el, 'value', n.a.value);
}
function kids(O, N, parent, before, ctx) {
  for (let i = O.length - 1; i >= N.length; i--) remove(O[i]);
  let next = before;
  for (let i = N.length - 1; i >= 0; i--) {
    if (i < O.length) patch(O[i], N[i], parent, next, ctx); else mount(N[i], parent, next, ctx);
    next = first(N[i]) || next;
  }
}

class Inst {
  constructor(def, props, host, app, depth) {
    this.q = []; this.cbs = []; this.host = host; this.app = app; this.depth = depth; this.def = def; this.tree = [];
    this.d = depth ? def.colors : def.defaults;
    this.l = new def.Logic({ ...this.d, ...clean(props) }); this.l.$c = this;
  }
  render(firstTime) {
    const sc = Object.assign(Object.create(null), this.l.renderVals()), t = build(this.def.tpl, sc);
    if (firstTime) for (const v of t) mount(v, this.host, null, this); else kids(this.tree, t, this.host, null, this);
    this.tree = t;
  }
  start() { this.app.live.add(this); this.render(true); mounted.push(() => { if (this.l.componentDidMount) this.l.componentDidMount(); }); }
  receive(props) { const n = { ...this.d, ...clean(props) }; this.l.props = n; this.update(); }
  update() {
    dirty.delete(this);
    for (const p of this.q.splice(0)) { const x = typeof p === 'function' ? p(this.l.state, this.l.props) : p; if (x) this.l.state = { ...this.l.state, ...x }; }
    this.render(false); commit(); if (this.app.onUpdate) this.app.onUpdate(this.l); if (this.l.componentDidUpdate) this.l.componentDidUpdate(); this.cbs.splice(0).forEach((f) => f());
  }
  kill() { this.dead = true; this.app.live.delete(this); this.tree.forEach(drop); if (this.l.componentWillUnmount) this.l.componentWillUnmount(); }
}
const clean = (p) => { const o = {}; for (const k in p) if (p[k] !== undefined) o[k] = p[k]; return o; };
function commit() { for (const [f, el] of refs.splice(0)) f(el); for (const f of mounted.splice(0)) f(); }
function mountUse(v, parent, before, ctx) {
  const el = v.dom = document.createElement('div'); el.className = 'sc-host b-' + v.name;
  parent.insertBefore(el, before); v.i = new Inst(ctx.app.defs[v.name], v.a, el, ctx.app, ctx.depth + 1); v.i.start();
}

/** 把一張畫板放進 root；回傳 { logic, destroy }。 */
export function mountBoard(root, defs, name, props = {}, opt = {}) {
  // 畫板上可以調的顏色（中文名稱）到處都套用；其他預設值只是單獨打開時的示範。
  for (const d of Object.values(defs)) d.colors = d.colors || Object.fromEntries(Object.entries(d.defaults).filter(([k]) => /[^\x00-\x7f]/.test(k)));
  const app = { defs, eager: !!opt.eager, onUpdate: opt.onUpdate, live: new Set() };
  const host = document.createElement('div'); host.className = 'sc-host b-' + name; root.replaceChildren(host);
  const i = new Inst(defs[name], props, host, app, 0);
  if (opt.state) i.l.state = { ...i.l.state, ...opt.state };
  i.start(); commit();
  return { logic: i.l, each(f) { app.live.forEach((x) => f(x.l)); }, destroy() { i.kill(); host.remove(); } };
}
