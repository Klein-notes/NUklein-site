// 把 data/*.json 整理成各頁要用的樣子。這個檔不碰畫面，網頁和 tools/ 都用它。
export const FILES = ['cards', 'characters', 'classes', 'elements', 'tags', 'tag-groups', 'skill-digest', 'stages', 'stage-teams', 'mod-teams', 'site-settings', 'events', 'home', 'character-style'];

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const dec = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
const PAL = [['79,200,176', '4fc8b0'], ['201,164,92', 'c9a45c'], ['226,96,79', 'e2604f']];
const colorNo = (tag) => { const s = tag.replace(/\s/g, '').toLowerCase(); return PAL.findIndex((p) => s.includes(p[0]) || s.includes('#' + p[1])) + 1; };

/** 攻略、技能、回合表的 HTML → 一段一段的文字：{ k: 種類, runs: [[文字, 顏色 0～3, 連結]] } */
export function blocks(html) {
  const out = []; let cur = null, stack = [], href = '';
  const open = (k) => { cur = { k, runs: [] }; out.push(cur); };
  for (const m of String(html || '').matchAll(/<(\/?)([a-z][\w-]*)([^>]*)>|([^<]+)/gi)) {
    if (m[4] !== undefined) {
      const t = dec(m[4]).replace(/[^\S\n]+/g, ' '); if (!t) continue; if (!t.trim() && (!cur || !cur.runs.length)) continue; if (!cur) open('p');
      const c = stack.reduce((a, x) => x[1] || a, 0), r = cur.runs, last = r[r.length - 1];
      if (last && last[1] === c && (last[2] || '') === href) last[0] = (last[0] + t).replace(/ +/g, ' '); else if (href) r.push([t, c, href]); else r.push([t, c]);
      continue;
    }
    const g = m[2].toLowerCase(), end = !!m[1];
    if (g === 'hr') { out.push({ k: 'hr', runs: [] }); cur = null; } else if (g === 'br') { if (cur && cur.runs.length) cur.br = true; if (cur && cur.br) { const k = cur.k; open(k); cur.cont = true; } else if (!cur) open('p'); } else if (/^(p|div|li|h[1-6]|blockquote)$/.test(g)) { if (end) cur = null; else open(g === 'li' ? 'li' : 'p'); } else if (g === 'a') href = end ? '' : dec((/href="([^"]*)"/i.exec(m[3]) || [])[1] || '').replace(/^(?!https?:\/\/).*$/i, ''); else if (/^(span|font|b|strong|i|em|u|s)$/.test(g)) { if (end) { const i = stack.map((x) => x[0]).lastIndexOf(g); if (i >= 0) stack.splice(i, 1); } else stack.push([g, colorNo(m[3])]); }
  }
  return out.filter((b) => !(b.cont && !b.runs.length));
}
// 轉載資訊：[來源說明, 連結文字, 連結網址, 感謝文字]，全部沒填就不顯示
const source = (o) => { const u = o && /^https?:\/\//i.test(o.linkUrl || '') ? o.linkUrl : '', a = o ? [o.text || '', u ? o.linkText || u : '', u, o.thanks || ''] : []; return a.some(Boolean) ? a : null; };
const lines = (html) => blocks(html).map((b) => b.runs);
const guide = (html) => { const o = []; for (const b of blocks(html)) { const last = o[o.length - 1]; if (b.k === 'hr') { if (last && last[0] === 3) o.pop(); o.push([1]); } else if (!b.runs.some((r) => r[0].trim())) { if (last && last[0] !== 3 && last[0] !== 1) o.push([3]); } else o.push([b.k === 'li' ? 2 : 0, b.runs]); } if (o.length && o[o.length - 1][0] === 3) o.pop(); return o; };
const joined = (L) => { const a = []; L.forEach((l, i) => { if (i && a.length) a[a.length - 1] = [a[a.length - 1][0] + '\n', ...a[a.length - 1].slice(1)]; a.push(...l); }); return a; };
const trim = (a) => { while (a.length && !a[a.length - 1].length) a.pop(); return a; };
const rows = (t) => (t || []).map((r) => [joined(lines(r.col1)), trim(lines(r.col2))]).filter((r) => r[0].length || r[1].some((l) => l.length));
export const plain = (html) => blocks(html).map((b) => b.runs.map((r) => r[0]).join('')).filter((t) => t.trim()).join('\n');

export const num = (id) => +String(id).replace(/\D+/g, '');
const nb = (o) => String(o).replace(/\s+/g, ''), day = (s) => Date.parse(s + 'T00:00:00Z') / 864e5;
const sd = (s) => s.split('-').map(Number).join('/');
const bySort = (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

export function build(J, today) {
  const D = {}, chars = J.characters.slice().sort(bySort), chName = Object.fromEntries(chars.map((c) => [c.id, c.name]));
  const elems = J.elements.filter((e) => !e.enemyOnly).slice().sort(bySort), style = J['character-style'];
  D.NOW = day(today); D.today = today;

  // ---- 卡片 ----
  const cards = J.cards.filter((c) => !c.hidden).slice().sort((a, b) => bySort(b, a));
  D.cards = cards; const IX = {}; cards.forEach((c, i) => { IX[c.id] = i; });
  D.DB = cards.map((c) => [num(c.id), c.name, chName[c.characterId] || '', c.elementId, c.classId, c.rarityId]);
  const tags = J.tags.slice().sort(bySort), TI = Object.fromEntries(tags.map((t, i) => [t.id, i]));
  D.TAGS = tags.map((t) => t.label);
  const ti = (c) => c.tags.map((t) => TI[t]).filter((i) => i !== undefined);
  D.CT = {}; D.INFO = {}; D.WN = {};
  cards.forEach((c) => { const n = num(c.id); D.CT[n] = [c.cd, ti(c)]; D.INFO[n] = [c.cd, ti(c), lines(c.ultimateSkill)]; if (c.workNote) D.WN[n] = c.workNote; });
  D.DD = {}; for (const id in J['skill-digest']) { const n = num(id), o = {}, t = J['skill-digest'][id].tags || {}; for (const k in t) if (TI[k] !== undefined) o[TI[k]] = /[<&]/.test(t[k]) ? lines(t[k]).flat().map((r) => (r[1] ? r : [r[0]])) : t[k]; D.DD[n] = o; }
  const G = (a) => { const seen = new Set(), o = a.map((g) => [g.name, g.rows.map((r) => r.map((t) => TI[t]).filter((i) => i !== undefined && !seen.has(i) && seen.add(i))).filter((r) => r.length)]); const rest = tags.map((_, i) => i).filter((i) => !seen.has(i)); if (rest.length) o.push(['其他', [rest]]); return o; };
  D.GROUPS = { desktop: G(J['tag-groups'].desktop), phone: G(J['tag-groups'].phone) };

  // ---- 圖 ----
  D.ICON = {}; elems.concat(J.classes).forEach((e) => { D.ICON[e.label] = e.icon; });
  D.AV = Object.fromEntries(chars.map((c) => [c.name, c.icon]));
  const crop = (c) => { const z = c.imageZoom || 1, x = c.imageOffsetX ?? 0.5, y = c.imageOffsetY ?? 0.5, f = (v) => +(v * 100).toFixed(2); return `width:${f(z)}%;height:${f(z)}%;left:${f(-(z - 1) * x)}%;top:${f(-(z - 1) * y)}%;object-fit:cover;object-position:${f(x)}% ${f(y)}%`; };
  D.cardPos = (i) => (cards[i] ? crop(cards[i]) : '');
  D.cardImg = (i) => (cards[i] ? cards[i].image : '');
  const enemies = [];
  D.enemyPos = (i) => (enemies[i] && enemies[i].image ? crop(enemies[i]) : 'visibility:hidden');
  D.enemyImg = (i) => (enemies[i] && enemies[i].image) || '';
  D.FULL = Object.fromEntries((J.home.fullCards || []).map((id) => [num(id), `assets/img/cards/full/${id}.webp`]));

  // ---- 關卡 ----
  const teams = Object.fromEntries(J['stage-teams'].map((x) => [x.stageId, x.teams])), S = J['site-settings'];
  const st = J.stages.filter((s) => !s.hidden).slice().sort(bySort);
  const five = (m) => [0, 1, 2, 3, 4].map((i) => (m && m[i] ? num(m[i]) : 0));
  D.hidden = J.stages.filter((s) => s.hidden).map((s) => s.id);
  D.SD = {
    st: st.map((s) => ({ id: s.id, ch: s.chapter, o: s.order, past: s.archived ? 1 : 0, rb: s.rowBreak ? 1 : 0, e: (s.enemies || []).map((e) => [e.name, e.elementId || '', enemies.push(e) - 1, e.note || '']), g: guide(s.guide), src: source(s.source), r: rows(s.roundTable), off: (teams[s.id] || []).map((t) => [t.name, five(t.members), t.note || '']) })),
    mod: Object.fromEntries(Object.entries(J['mod-teams']).map(([k, v]) => [k, [five(v.members), rows(v.roundTable)]])),
    ord: S.seriesOrder || [],
  };
  D.PEO = S.pastEventOrder || [];
  D.stage = Object.fromEntries(D.SD.st.map((s) => [s.id, s]));

  // ---- 活動 ----
  const linked = chars[chars.length - 1] && chars.find((c) => c.name === '聯動');
  const who = (c) => (linked && c.characterId === linked.id ? c.name.split(' - ')[1] || c.name : chName[c.characterId]);
  const short = (c) => c.name.split(' - ')[0], E = J.events.slice().sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : num(b.id) - num(a.id)));
  const card = (id) => cards[IX[id]], RA = { ssr: 'SSR', sr: 'SR', r: 'R', n: 'N' };
  const tip = (e) => (e.poolEnd ? '卡池至 ' + sd(e.poolEnd.slice(5)) : e.shopEnd ? '音像商城至 ' + sd(e.shopEnd.slice(5)) : e.note || '');
  const pu = (e) => (/^\S+ (.+) 特殊契約PU$/.exec(e.name) || [0, e.name])[1];
  const stOf = (e) => (e.stages || []).map((id) => D.stage[id]).filter(Boolean).map((s) => [s.id, nb(s.o)]);
  const cs = (e) => (e.cards || []).map(card).filter(Boolean);
  D.events = E;
  D.EV = E.map((e) => [e.type, e.name, e.start, sd(e.start), sd(e.end), tip(e), cs(e).map((c) => num(c.id)).concat((e.others || []).map((o) => [o.character, o.name])), e.image || '', stOf(e)]);
  D.SEV = E.map((e) => [e.type, pu(e), e.name, e.start, sd(e.start), sd(e.end)]);
  D.SST = D.SD.st.slice().sort((a, b) => a.past - b.past).map((s) => [s.id, nb(s.o), s.ch, s.past, s.e.map((x) => x[0]).join('、')]);
  const yNow = +today.slice(0, 4), yMax = Math.max(yNow, ...E.map((e) => +e.start.slice(0, 4))), yMin = Math.min(...E.map((e) => +e.start.slice(0, 4)));
  D.YEARS = []; for (let y = yMin; y <= yMax; y++) D.YEARS.push(y); D.Y = yNow;
  const md = (s) => +s.slice(5, 7) + '.' + +s.slice(8), span = (e) => md(e.start) + ' – ' + (e.end.slice(0, 4) !== e.start.slice(0, 4) && day(e.end) - day(e.start) > 60 ? e.end.slice(0, 4) + '.' : '') + md(e.end);
  D.LI = D.YEARS.slice().reverse().flatMap((y) => E.filter((e) => +e.start.slice(0, 4) === y || (+e.start.slice(0, 4) === y - 1 && e.start.slice(5, 7) === '12')).map((e) => [e.type, e.name, span(e), tip(e), e.start.slice(0, 4), e.start.slice(5, 7), cs(e).map((c) => [RA[c.rarityId], who(c), short(c)]).concat((e.others || []).map((o) => ['音像', o.character, o.name])), y, e.start]));
  D.IM = {}; E.forEach((e) => { if (!e.image) return; const c = e.crop || {}; D.IM[e.name + '|' + e.start] = [e.image, c.mode || 0].concat(c.mode === 1 ? [c.x, c.yTall, c.w, c.y] : c.mode === 2 ? [c.x, c.y, c.w] : []); });

  // ---- 角色時間表、角色統計 ----
  const fresh = E.filter((e) => e.type === '新活動' && (e.cards || []).length).reverse(), last = (e) => day(e.poolEnd && day(e.poolEnd) - day(e.end) < 60 && e.barEnd !== 'event' ? e.poolEnd : e.end), dot = (s) => s.replace(/-/g, '.');
  D.EVS = fresh.map((e) => [day(e.start), last(e), e.shortName || e.name]);
  const names = Object.keys(style), main = names.filter((n) => D.AV[n] && n !== '聯動');
  const NEW = {}; for (const n of names) NEW[n] = fresh.filter((e) => cs(e).some((c) => who(c) === n));
  D.C = main.filter((n) => NEW[n].length).map((n) => ({ n, f: style[n].pair[0], l: style[n].pair[1], a: NEW[n].map((e) => [day(e.start), last(e), e.name]) }));
  D.ST = {}; for (const n of names) {
    const list = (types, ok = (e, t) => t) => { const m = new Map(); E.filter((e) => ok(e, types.includes(e.type))).reverse().forEach((e) => cs(e).filter((c) => who(c) === n).map(short).concat((e.others || []).filter((o) => o.character === n).map((o) => o.name)).forEach((k) => m.set(k, (m.get(k) || []).concat(dot(e.start))))); return [...m]; };
    D.ST[n] = { new: NEW[n].flatMap((e) => cs(e).filter((c) => who(c) === n).map((c) => [dot(e.start), short(c), RA[c.rarityId], e.name, [...new Set(cs(e).map(who).filter((w) => w !== n))], IX[c.id]])), rer: list(['復刻活動', '復刻卡池'], (e, t) => t || e.countAs === '復刻'), sp: list(['特殊契約'], (e, t) => t && e.countAs !== '復刻' && ((e.cards || []).length === 1 || e.countAs === '單人')), av: list(['音像活動']) };
  }

  // ---- 角色顏色、全身圖 ----
  const DEF = { light: '#a29f9e', dark: '#666163', mark: '#b2b8bb', pair: ['#d8dcdd', '#b2b8bb'], bar: ['#a9adaf', '#ededed'], deep: '#565c60' };
  const pick = (k) => { const o = {}; names.concat(chars.map((c) => c.name).filter((n) => n !== '聯動' && !style[n])).forEach((n) => { o[n] = (style[n] || DEF)[k]; }); return o; };
  D.LG = pick('light'); D.DG = pick('dark'); D.MK = pick('mark'); D.COL = pick('pair'); D.BARC = pick('bar'); D.DK = pick('deep');
  D.FIG = {}; D.BUST = {}; D.FACE = {}; names.forEach((n) => { const f = style[n].figure; if (f) { D.FIG[n] = [f.image, f.height, f.w, f.h]; D.BUST[n] = f.bust; const k = f.face; D.FACE[n] = k ? [k.centerX, k.centerY, k.left, k.top, k.size, k.opacity] : [50, 10, 50, 60, 100, 0]; } });

  // ---- 首頁 ----
  D.newsColors = J.home.newsColors;
  D.HOME = home(D, J, E, cs, stOf, pu);
  return D;
}

/** 網站真的會用到的圖（相對於網站最外層）。沒列在這裡的圖不要放進 assets/img。 */
export function usedImages(J) {
  const S = new Set(['assets/img/site-icon/favicon.svg', 'assets/img/site-icon/favicon-32.png', 'assets/img/site-icon/apple-touch-icon.png', 'assets/img/site-icon/icon-512.png', 'assets/img/deco/stats-7617b892.webp']);
  const add = (p, ...kinds) => { if (!p) return; S.add(p); kinds.forEach((k) => S.add(p.replace(/\/([^/]+)$/, `/${k}/$1`))); };
  J.cards.forEach((c) => add(c.image, 'medium', 'thumb')); J.characters.concat(J.classes, J.elements.filter((e) => !e.enemyOnly)).forEach((x) => add(x.icon));
  J.stages.forEach((s) => (s.enemies || []).forEach((e) => add(e.image))); J.events.forEach((e) => add(e.image, 'medium')); add(J.home.heroImage);
  (J.home.fullCards || []).forEach((id) => add(`assets/img/cards/full/${id}.webp`)); Object.values(J['character-style']).forEach((v) => v.figure && add(v.figure.image));
  return S;
}

// 活動長條的底色 [淺色, 深色]。events.json 沒填 barColor 就照編號輪流用
const BAR = [['#c6def4', '#234a72'], ['#f4d8d2', '#5c2f2d'], ['#cfe6dd', '#24493f'], ['#e2dcd3', '#463d35'], ['#dcd8f2', '#3b3763'], ['#ece2c6', '#4d4326'], ['#cbe7ee', '#1f4a56']];
const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
function home(D, J, E, cs, stOf, pu) {
  const [y, m] = D.today.split('-').map(Number), iso = (d) => d.toISOString().slice(0, 10), H = {};
  // 排位置的先後：新活動和復刻活動、特殊契約、音像活動、復刻卡池；同類依開始日，各自放進最上面有空的一排
  const RANK = { 新活動: 0, 復刻活動: 0, 特殊契約: 1, 音像活動: 2, 復刻卡池: 3 };
  /** 一段時間軸：從 (y0, m0) 月開始共 n 個月，只放這段期間開始的活動；超過一張卡的特殊契約不放 */
  const span = (y0, m0, n) => {
    const first = (k) => new Date(Date.UTC(y0, m0 - 1 + k, 1)), from = iso(first(0)), to = iso(first(n)), T0 = day(from), SPAN = day(to) - T0, ends = [];
    const L = E.filter((e) => e.start >= from && e.start < to && !(e.type === '特殊契約' && (e.cards || []).length > 1)).sort((a, b) => RANK[a.type] - RANK[b.type] || (a.start < b.start ? -1 : 1));
    const EV = L.map((e) => {
      const a = day(e.start), z = day(e.end); let row = ends.findIndex((r) => r.every((x) => z <= x[0] || a >= x[1])); if (row < 0) row = ends.push([]) - 1; ends[row].push([a, z]);
      const long = z - T0 > SPAN && z - a > 60, c = e.barColor || BAR[num(e.id) % BAR.length];
      return { id: e.id, n: e.name.replace(/ 特殊契約PU$/, ''), sh: (e.homeName || (e.type === '特殊契約' ? pu(e) : e.name)) + (long ? '，到 ' + sd(e.end) : ''), t: e.type, s: e.start, e: e.end, b: e.image || '', c: cs(e).map((x) => num(x.id)), st: stOf(e), row, l: c[0], d: c[1], kl: mix(c[0], '#1b2342', 0.16), kd: mix(c[1], '#e8ebf3', 0.16), x: e.poolEnd ? '卡池開放到 ' + sd(e.poolEnd) : e.shopEnd ? '音像商城開放到 ' + sd(e.shopEnd) : e.note || '' };
    });
    return { T0, SPAN, EV, rows: ends.length, months: Array.from({ length: n }, (_, k) => ({ l: first(k).getUTCMonth() + 1 + ' 月', d: day(iso(first(k + 1))) - day(iso(first(k))) })) };
  };
  Object.assign(H, span(y, m - 1, 3)); H.now = m + '/' + +D.today.slice(8);
  const big = (L) => L.filter((e) => e.t === '新活動' || e.t === '復刻活動'), late = (L) => L.slice().sort((a, b) => (a.s < b.s ? 1 : -1))[0];
  H.first = (late(big(H.EV).filter((e) => e.s <= D.today && e.e >= D.today)) || late(big(H.EV).filter((e) => e.s <= D.today)) || H.EV[0] || {}).id || '';
  // 點年份：那一年從 1 月排到 12 月（今年排到下個月），左右拖著看
  const Y = {}; H.year = (v) => Y[v] || (Y[v] = span(v, 1, v === y ? Math.max(12, m + 1) : 12));
  H.pick = (v) => { if (v === y) return H.first; const L = H.year(v).EV; return ((big(L).length ? big(L) : L).slice().sort((a, b) => (a.s < b.s ? -1 : 1))[0] || {}).id || ''; };
  H.find = (id) => H.EV.concat(...D.YEARS.map((v) => H.year(v).EV)).find((e) => e.id === id) || H.year(D.YEARS[D.YEARS.length - 1]).EV[0];
  H.maxRows = Math.max(H.rows, ...D.YEARS.map((v) => H.year(v).rows));
  // 關卡入口：忘卻遺跡、魔法檢定所，還有正在復刻、尚未移到過往的活動高難
  const cur = D.SD.st.filter((s) => !s.past), season = (n) => { const s = cur.find((x) => x.ch.startsWith(n)); return s ? (/第\s*(\S+)\s*季/.exec(s.ch) || [0, ''])[1] : ''; };
  H.tiles = ['忘卻遺跡', '魔法檢定所'].map((n) => ({ s: n, n, sub: '', no: season(n), u: '季', off: !cur.some((s) => s.ch.startsWith(n)) })); // off：整個系列都隱藏，入口不顯示
  [...new Set(cur.map((s) => s.ch).filter((c) => c.includes('高難')))].forEach((ch) => { const a = cur.filter((s) => s.ch === ch), e = E.find((x) => (x.stages || []).some((id) => a.some((s) => s.id === id))); if (e && e.type.startsWith('復刻')) H.tiles.push({ s: ch.split(' ')[0], n: ch.split(' ')[0], sub: '復刻', no: String(a.length), u: '關' }); });
  H.tiles = H.tiles.slice(0, 4); H.news = J.home.news.map((n) => ({ d: sd(n.date), t: n.text })); H.hero = J.home.heroImage; H.heroAlt = J.home.heroAlt || ''; H.heroPos = J.home.heroPosition || '';
  return H;
}
