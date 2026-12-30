// 畫布畫板（*.dc.html）→ src/boards/*.js
// 用法：node tools/build-boards.mjs <畫板資料夾> [--raw]
//   --raw：不套用網站的替換（資料照畫板寫死的），只用來跟畫布比對畫面。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { siteLogic, siteTemplate, siteCss, solid, SKIP } from './site-patches.mjs';
const [dir, flag] = process.argv.slice(2), raw = flag === '--raw';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', raw ? 'boards-raw' : 'boards'); fs.mkdirSync(out, { recursive: true });
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const dec = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
const VOID = new Set('area,base,br,col,embed,hr,img,input,link,meta,source,track,wbr'.split(','));
const P = (s) => s.trim().split('.');
const parts = (s) => { const one = s.match(/^\{\{([^{}]+)\}\}$/); if (one) return { p: P(one[1]) }; if (!s.includes('{{')) return s; return { m: s.split(/(\{\{[^{}]+\}\})/).filter(Boolean).map((x) => (x.startsWith('{{') ? { p: P(x.slice(2, -2)) } : x)) }; };
function parse(html) {
  const root = { k: [] }, st = [root]; let i = 0; const top = () => st[st.length - 1];
  const text = (t) => { if (!t) return; t.split(/(\{\{[^{}]+\}\})/).filter(Boolean).forEach((x) => top().k.push(x.startsWith('{{') ? { x: P(x.slice(2, -2)) } : dec(x))); };
  while (i < html.length) {
    const lt = html.indexOf('<', i); if (lt < 0) { text(html.slice(i)); break; } text(html.slice(i, lt));
    if (html.startsWith('<!--', lt)) { i = html.indexOf('-->', lt) + 3; continue; }
    if (html[lt + 1] === '/') { const e = html.indexOf('>', lt), n = html.slice(lt + 2, e).trim(); if (top().tag !== n) throw Error(`標籤沒有對上：</${n}>，預期 </${top().tag}>`); st.pop(); i = e + 1; continue; }
    const m = /^<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/.exec(html.slice(lt)); if (!m) throw Error('讀不懂：' + html.slice(lt, lt + 80));
    const a = {}; for (const q of m[2].matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) a[q[1]] = dec(q[2] ?? q[3] ?? q[4] ?? '');
    const n = { tag: m[1], a, k: [] }; top().k.push(n); if (!m[3] && !VOID.has(m[1])) st.push(n); i = lt + m[0].length;
  }
  if (st.length > 1) throw Error('沒有關上：' + top().tag); return root.k;
}
const conv = (k) => k.map((n) => {
  if (typeof n === 'string' || n.x) return n;
  if (n.tag === 'sc-for') return ['$for', P(n.a.list.replace(/[{}]/g, '')), n.a.as, conv(n.k)];
  if (n.tag === 'sc-if') return ['$if', P(n.a.value.replace(/[{}]/g, '')), conv(n.k)];
  const a = {}; for (const k2 in n.a) if (!k2.startsWith('hint-') && !k2.startsWith('data-dc')) a[k2] = parts(n.a[k2]);
  if (n.tag === 'dc-import') { const nm = n.a.name; delete a.name; return ['$use', a, nm]; }
  return [n.tag, a, conv(n.k)];
});
// 每張畫板的樣式只作用在自己裡面：選擇器前面加 :where(.b-名稱)，不改變優先順序。
const splitSel = (s) => { const o = []; let d = 0, c = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
function scope(css, name) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, ''); let i = 0, out = '';
  const block = () => { let d = 1, j = i; while (d) { const c = css[j++]; if (c === '{') d++; else if (c === '}') d--; if (c === undefined) throw Error('樣式括號沒有對上 ' + name); } const b = css.slice(i, j - 1); i = j; return b; };
  while (i < css.length) {
    const m = /^((?:"[^"]*"|'[^']*'|[^{;"'])*)([{;])/.exec(css.slice(i)); if (!m) break; const head = m[1].trim(); i += m[0].length;
    if (m[2] === ';') { out += head + ';'; continue; } const b = block();
    if (/^@(media|supports|container|layer)/.test(head)) out += `${head}{${scope(b, name)}}\n`;
    else if (head[0] === '@') out += `${head}{${b}}\n`;
    else out += splitSel(head).map((x) => (/^\s*(html|body|:root)/.test(x) ? x.trim() : `:where(.b-${name}) ${x.trim()}`)).join(',') + `{${b}}\n`;
  }
  return out;
}
const uses = (t, S = new Set()) => { for (const n of t) if (Array.isArray(n)) { if (n[0] === '$use') S.add(n[2]); else uses(n[0] === '$for' ? n[3] : n[2], S); } return S; };
let total = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.dc.html'))) {
  const name = f.slice(0, -8); if (SKIP.includes(name)) continue;
  const s = fs.readFileSync(path.join(dir, f), 'utf8'), h0 = s.indexOf('<helmet>'), h1 = s.indexOf('</helmet>');
  let css = [...s.slice(h0, h1).matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n').trim();
  let tpl = s.slice(h1 + 9, s.lastIndexOf('</x-dc>')).trim(); const sc = s.slice(s.indexOf('data-dc-script'));
  const dp = /^data-dc-script data-props=("|')([\s\S]*?)\1>/.exec(sc); let js = sc.slice(sc.indexOf('>\n') + 2, sc.lastIndexOf('</script>')).trim();
  if (dp) js = sc.slice(dp[0].length, sc.lastIndexOf('</script>')).trim();
  const defaults = {}; if (dp) for (const [k, v] of Object.entries(JSON.parse(dec(dp[2])))) if (v && v.default !== undefined) defaults[k] = v.default;
  if (!raw) { css = solid(name, siteCss(name, css)); tpl = solid(name, siteTemplate(name, tpl)); js = solid(name, siteLogic(name, js)); }
  const t = conv(parse(tpl)), u = [...uses(t)];
  const code = `// 由 tools/build-boards.mjs 從畫布的 ${name} 產生，不要直接改這個檔。\nexport const css = ${JSON.stringify(scope(css, name))};\nexport const uses = ${JSON.stringify(u)};\nexport const defaults = ${JSON.stringify(defaults)};\nexport const tpl = ${JSON.stringify(t)};\nexport const logic = (DCLogic, D, SITE) => {\n${js}\nreturn Component;\n};\n`;
  fs.writeFileSync(path.join(out, name + '.js'), code); total++;
}
console.log(`${total} 張畫板`);
