// 每一頁共用的進入點：讀資料 → 依螢幕寬度和淺深色選畫板 → 放進頁面。
import { FILES, build } from './core/data.js';
import { DCLogic, mountBoard } from './core/runtime.js';
import { PAGES, boardOf, stageFile, stageTitle } from './core/pages.js';
import { safeCopy, loadTeams, saveTeams, onOutsideChange, themePref, saveTheme } from './core/playerStore.js';
import { trackVisit } from './core/visitCounter.js';

const ROOT = new URL('../', import.meta.url).href, page = document.body.dataset.page, box = document.getElementById('app');
const url = (f) => ROOT + f, query = new URLSearchParams(location.search);
const todayTW = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
// 平板橫放（寬 900～1179）用電腦版，整頁等比縮小到放得下；直放和手機用手機版
const vp = document.querySelector('meta[name=viewport]'), vp0 = vp.content;
const fitTablet = () => { const a = [screen.width, screen.height], w = matchMedia('(orientation: landscape)').matches ? Math.max(...a) : Math.min(...a), on = matchMedia('(pointer: coarse)').matches && Math.min(...a) >= 600 && w >= 900 && w < 1180, c = on ? 'width=1180, viewport-fit=cover' : vp0; if (vp.content !== c) vp.content = c; };
fitTablet(); matchMedia('(orientation: landscape)').addEventListener('change', fitTablet);
const small = matchMedia('(max-width: 1099px), (max-height: 500px) and (pointer: coarse)'), nightOS = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (themePref() ? themePref() === 'dark' : nightOS.matches);

let D, SITE, view = null, dark = isDark(), teams = {}, seo, swapping = 0;
const defs = {}, wait = {}, hold = [];

function makeSite() {
  // 圖
  D.src = (p) => (p ? url(p) : ''); const size = (p, d) => p.replace(/\/([^/]+)$/, `/${d}/$1`);
  D.med = (p) => (p ? url(size(p, 'medium')) : '');
  D.cardSrc = (i) => (D.cardImg(i) ? url(size(D.cardImg(i), 'medium')) : '');
  D.cardSet = (i) => { const p = D.cardImg(i); return p ? `${url(size(p, 'thumb'))} 240w, ${url(size(p, 'medium'))} 480w, ${url(p)} 800w` : ''; };
  D.enemySrc = (i) => D.src(D.enemyImg(i));
  D.COLX = Object.fromEntries(Object.entries(D.COL).filter(([n]) => n !== '蒼葉').concat(D.AV['聯動'] ? [['聯動', D.COL['蒼葉']]] : []));
  D.A0 = D.LI.length ? Math.min(...D.events.map((e) => Date.parse(e.start.slice(0, 7) + '-01T00:00:00Z') / 864e5)) : D.NOW - 365;
  SITE = {
    L: { Home: url(''), Stages: url('stages.html'), Cards: url('cards.html'), Teams: url('my-teams.html'), Chars: url('timeline.html'), Stats: url('stats.html'), Events: url('events.html'), Special: url('special.html') },
    stage: (id) => url(stageFile(id)),
    series: (s) => url('stages.html') + '?s=' + encodeURIComponent(s),
    open: (k) => { location.href = url(PAGES[k].file); },
    year: () => { const y = +query.get('y'); return /^(list|special)$/.test(page) && D.YEARS.includes(y) ? y : D.Y; },
    teams: () => teams,
    // 隨機挑一個有全身圖的角色，不跟上一次重複
    randomChar: () => {
      const k = 'klein-site:last-char'; let last = ''; try { last = localStorage.getItem(k) || ''; } catch (e) { /* 存不了就只是可能重複 */ }
      const L = Object.keys(D.FIG).filter((n) => n !== last), n = L[Math.floor(Math.random() * L.length)]; try { localStorage.setItem(k, n); } catch (e) { /* 同上 */ } return n;
    },
    // 電腦用滑鼠按住左右拖；手機和觸控板本來就能滑
    drag: (n) => {
      let x0 = 0, s0 = 0, on = false, moved = false; const cur = () => { n.style.cursor = n.scrollWidth > n.clientWidth + 2 ? 'grab' : ''; };
      n.addEventListener('pointerenter', cur); n.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; on = true; moved = false; x0 = e.clientX; s0 = n.scrollLeft; });
      n.addEventListener('dragstart', (e) => e.preventDefault());
      n.addEventListener('pointermove', (e) => { if (!on) return; if (!e.buttons) { on = false; return; } const d = e.clientX - x0; if (!moved && Math.abs(d) < 5) return; if (!moved) { moved = true; n.setPointerCapture(e.pointerId); } n.scrollLeft = s0 - d; });
      n.addEventListener('pointerup', () => { on = false; setTimeout(() => { moved = false; }); }); n.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    },
    toggle: () => { dark = !dark; saveTheme(dark ? 'dark' : 'light'); show(); },
    pickStage: () => { const id = document.body.dataset.stage || query.get('id'), s = D.stage[id]; if (s) return [s.past ? '過往關卡' : '全部', id]; const v = query.get('s'); return v && (v === '過往關卡' || D.SD.st.some((x) => !x.past && x.ch.split(' ')[0] === v)) ? [v] : null; },
  };
}

// ---- 畫板 ----
const load = (name) => wait[name] || (wait[name] = import(`./boards/${name}.js`).then(async (m) => {
  await Promise.all(m.uses.map(load)); const st = document.createElement('style'); st.textContent = m.css; st.dataset.b = name;
  defs[name] = { tpl: m.tpl, defaults: m.defaults, Logic: m.logic(DCLogic, D, SITE), style: st, uses: m.uses };
}));
/** 樣式順序：頁面本身在前，裡面用到的視窗在後。 */
function useStyles(name) { const L = [], add = (n) => { if (L.includes(n)) return; L.push(n); defs[n].uses.forEach(add); }; add(name); document.querySelectorAll('style[data-b]').forEach((s) => { if (!L.includes(s.dataset.b)) s.remove(); }); L.forEach((n) => { if (!defs[n].style.isConnected) document.head.appendChild(defs[n].style); }); }

async function show() {
  const no = ++swapping, name = boardOf(page, small.matches, dark); await load(name); if (no !== swapping) return;
  let state, y = 0;
  if (view) {
    const l = view.logic; if (l.kept && l.state.nt) l.state = { ...l.state, T: l.kept(), nt: null }; keep(l);
    const { dark: _, ...rest } = l.state; state = rest; y = scrollY; view.destroy(); view = null;
    if (page === 'stages' && 'dt' in state === false && onStage()) state.dt = true;
  }
  document.documentElement.classList.toggle('dk', dark); document.querySelector('meta[name=theme-color]').content = dark ? '#1b1b1e' : '#f1f4f8';
  useStyles(name);
  view = mountBoard(box, defs, name, page === 'home' ? newsColors() : {}, { state, onUpdate: keep }); if (y) scrollTo(0, y); syncUrl();
}

/** 首頁公告的字色：電腦、手機、淺色、深色各一組，在 data/home.json。 */
function newsColors() { const c = ((D.newsColors || {})[small.matches ? 'phone' : 'desktop'] || {})[dark ? 'dark' : 'light']; return c ? { 最新一條: c.latest, 其他條文字: c.text, 日期: c.date } : {}; }

// ---- 玩家紀錄：隊伍一改就存，開著的其他畫面一起更新 ----
function keep(l) {
  if (page !== 'mod' && l.state && 'T' in l.state && l.state.T !== teams) { teams = l.state.T; saveTeams(teams); if (view) view.each((x) => { if (x !== l && x.state && 'T' in x.state && x.state.T !== teams) x.setState({ T: teams }); }); }
  if (view && l === view.logic) syncUrl();
}

// ---- 關卡頁：換關時網址和標題一起換 ----
const LIST = () => url('stages.html'), onStage = () => location.href.split(/[?#]/)[0] !== LIST();
function syncUrl() {
  if (page !== 'stages' || !view) return; const l = view.logic, s = l.state, id = l.ls;
  const open = 'dt' in s && small.matches ? !!s.dt : !!s.sel.stages, want = open && D.stage[id] ? SITE.stage(id) : LIST(), cur = location.href.split(/[?#]/)[0];
  document.title = want === LIST() ? seo.pages.stages.title : stageTitle(seo, D.stage[id]);
  if (want === cur) return;
  if (small.matches && cur === LIST()) history.pushState({ klein: 1 }, '', want);
  else if (small.matches && want === LIST() && history.state && history.state.klein) { history.back(); return; } else history.replaceState(history.state, '', want);
  if (want !== LIST()) trackVisit('stage-detail', id);
}
// 所有圖示、圖片都不能拖出來（有特別設定可以拖的除外）
document.addEventListener('dragstart', (e) => { const n = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (n && !n.closest('[draggable="true"]') && (n.matches('img, svg, svg *') || (n.matches('a') && n.querySelector('img, svg')))) e.preventDefault(); });
addEventListener('popstate', () => {
  if (page !== 'stages' || !view) return; const m = /\/stage\/([^/]+)\.html$/.exec(location.pathname), id = m && decodeURIComponent(m[1]), l = view.logic;
  if (id && D.stage[id]) { if (l.ls !== id || !l.state.dt) l.goSt(id); } else if (l.state.dt) l.setState({ dt: false, T: l.kept(), nt: null });
});

// 縮圖還沒做好的新圖：改用原圖
addEventListener('error', (e) => { const n = e.target; if (n && n.tagName === 'IMG' && /\/(medium|thumb)\//.test(n.currentSrc || n.src)) { n.removeAttribute('srcset'); n.src = n.src.replace(/\/(medium|thumb)\//, '/'); } }, true);
small.addEventListener('change', () => show()); nightOS.addEventListener('change', () => { if (!themePref()) { dark = nightOS.matches; show(); } });

(async () => {
  const json = (n) => fetch(url(`data/${n}.json`)).then((r) => { if (!r.ok) throw Error(`${n}.json ${r.status}`); return r.json(); });
  safeCopy(); teams = loadTeams(); const first = import(`./boards/${boardOf(page, small.matches, dark)}.js`);
  const [S, ...all] = await Promise.all(['seo', ...FILES].map(json)); await first; seo = S;
  D = build(Object.fromEntries(FILES.map((f, i) => [f, all[i]])), todayTW()); makeSite();
  // 隱藏或已經沒有的關卡，用舊連結打開時和舊站一樣顯示找不到
  if (page === 'stages' && document.body.dataset.stage && !D.stage[document.body.dataset.stage]) { box.innerHTML = `<div class="nf"><h1>找不到這個關卡</h1><p>可能已被移除，請回到關卡列表重新選擇。</p><a href="${url('stages.html')}">關卡列表</a></div>`; document.title = '找不到這個關卡｜卡萊因攻略'; return; }
  await show();
  onOutsideChange((k) => { if (k === null || k === 'myTeams') { teams = loadTeams(); view.each((x) => { if (x.state && 'T' in x.state && page !== 'mod') x.setState({ T: teams }); }); } else view.each((x) => x.forceUpdate()); });
  // 角色全身圖先下載好，切換角色時才不會等
  if (/^(stats|timeline)$/.test(page)) (window.requestIdleCallback || setTimeout)(() => Object.values(D.FIG).forEach((f) => { const i = new Image(); i.fetchPriority = 'low'; i.src = D.src(f[0]); hold.push(i); }));
  trackVisit(page === 'home' ? 'index' : page === 'stages' && document.body.dataset.stage ? 'stage-detail' : PAGES[page].file.replace('.html', ''), document.body.dataset.stage);
})().catch((e) => { console.error(e); box.innerHTML = '<p style="padding:48px 24px;text-align:center;font-family:sans-serif">資料讀取失敗，請重新整理。</p>'; });
