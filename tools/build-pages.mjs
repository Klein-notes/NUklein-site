// 產生每一頁的 HTML、每一關的 HTML、sitemap.xml、robots.txt。
// 新增或改關卡、標題、說明之後執行：node tools/build-pages.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { FILES, build, plain, usedImages } from '../src/core/data.js'; import { PAGES, stageFile, stageTitle, stageDescription } from '../src/core/pages.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), J = Object.fromEntries([...FILES, 'seo'].map((f) => [f, JSON.parse(fs.readFileSync(path.join(root, 'data', f + '.json'), 'utf8'))]));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date()), D = build(J, today), seo = J.seo, base = seo.site;
const h = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const who = Object.keys(D.AV).filter((n) => n !== '聯動').join('、'), FONT = 'https://fonts.googleapis.com/css2?family=Cactus+Classical+Serif&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600&family=JetBrains+Mono:wght@700&display=swap';
const doc = ({ up, page, stage, title, desc, file, body, noindex }) => `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${h(title)}</title>
<meta name="description" content="${h(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${h(base + (file === 'index.html' ? '' : file))}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="卡萊因攻略">
<meta property="og:title" content="${h(title)}">
<meta property="og:description" content="${h(desc)}">
<meta property="og:url" content="${h(base + (file === 'index.html' ? '' : file))}">
<meta property="og:image" content="${h(base)}assets/img/site-icon/icon-512.png">`}
<meta name="theme-color" content="#f1f4f8">
<link rel="icon" href="${up}assets/img/site-icon/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${up}assets/img/site-icon/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="${up}assets/img/site-icon/apple-touch-icon.png" sizes="180x180">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${h(FONT)}">
<link rel="stylesheet" href="${up}assets/css/site.css">
<script>try{var t=localStorage.getItem('klein-site:theme');if(t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dk')}catch(e){}</script>
<script type="module" src="${up}src/main.js"></script>
</head>
<body data-page="${page}"${stage ? ` data-stage="${h(stage)}"` : ''}>
<div id="app"><div class="pre">
${body}
</div></div>
<noscript><style>.pre{opacity:1}</style></noscript>
</body>
</html>
`;
const link = (href, t) => `<li><a href="${h(href)}">${h(t)}</a></li>`, nav = (up) => `<ul>${[['', '首頁'], ['stages.html', '關卡'], ['cards.html', '卡片'], ['my-teams.html', '隊伍'], ['timeline.html', '角色時間表'], ['stats.html', '角色統計'], ['events.html', '活動一覽'], ['special.html', '特殊契約']].map(([f, t]) => link(up + (f || './'), t)).join('')}</ul>`;
const nb = (o) => o.replace(/\s+/g, ''), name = (s) => `${s.ch} ${nb(s.o)}`;
const BODY = {
  stages: () => `<ul>${D.SD.st.map((s) => link(stageFile(s.id), `${name(s)} 攻略`)).join('')}</ul>`,
  cards: () => `<ul>${D.DB.map((c) => `<li>${h(`${c[2] === '聯動' ? '' : c[2] + ' '}${c[1]} ${c[5].toUpperCase()}`)}</li>`).join('')}</ul>`,
  timeline: () => D.C.map((c) => `<h2>${h(c.n)}</h2><p>${h(D.ST[c.n].new.map((x) => `${x[0]} ${x[1]}（${x[3]}）`).join('、'))}</p>`).join(''),
  stats: () => D.C.map((c) => `<p>${h(`${c.n}：${D.ST[c.n].new.length} 張新卡`)}</p>`).join(''),
  list: () => `<ul>${D.EV.filter((e) => e[0] !== '特殊契約').map((e) => `<li>${h(`${e[3]}～${e[4]} ${e[0]} ${e[1]}`)}</li>`).join('')}</ul>`,
  special: () => `<ul>${D.EV.filter((e) => e[0] === '特殊契約').map((e) => `<li>${h(`${e[3]}～${e[4]} ${e[1]}`)}</li>`).join('')}</ul>`,
  home: () => `<h2>公告</h2><ul>${D.HOME.news.map((n) => `<li>${h(n.d + ' ' + n.t)}</li>`).join('')}</ul><h2>關卡攻略</h2><ul>${D.SD.st.filter((s) => !s.past).map((s) => link(stageFile(s.id), `${name(s)} 攻略`)).join('')}</ul>`,
};
const write = (f, t) => { const p = path.join(root, f); fs.mkdirSync(path.dirname(p), { recursive: true }); if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== t) fs.writeFileSync(p, t); };
const urls = [];
for (const [k, p] of Object.entries(PAGES)) { const s = seo.pages[k], title = s.title, desc = s.description.replace('{角色}', who); write(p.file, doc({ up: '', page: k, title, desc, file: p.file, noindex: p.hidden, body: p.hidden ? '' : `<h1>${h(title.split('｜')[0])}</h1><p>${h(desc)}</p>${nav('')}${BODY[k] ? BODY[k]() : ''}` })); if (!p.hidden) urls.push(p.file === 'index.html' ? '' : p.file); }
const keep = new Set();
for (const s of D.SD.st) {
  const f = stageFile(s.id), raw = J.stages.find((x) => x.id === s.id); keep.add(path.basename(decodeURIComponent(f)));
  const body = `<h1>${h(`新世界狂歡 ${name(s)} 攻略`)}</h1><p>敵人：${h(s.e.map((e) => e[0] + (e[3] ? `（${e[3]}）` : '')).join('、'))}</p>${s.src ? `<p>${h(s.src[0])}</p>${s.src[2] ? `<p><a href="${h(s.src[2])}">${h(s.src[1])}</a></p>` : ''}<p>${h(s.src[3])}</p>` : ''}${plain(raw.guide).split('\n').map((l) => `<p>${h(l)}</p>`).join('')}${(raw.roundTable || []).map((r) => `<p>${h([plain(r.col1), plain(r.col2)].filter(Boolean).join('：').replace(/\n/g, ' '))}</p>`).join('')}${nav('../')}`;
  write(decodeURIComponent(f), doc({ up: '../', page: 'stages', stage: s.id, title: stageTitle(seo, s), desc: stageDescription(seo, s), file: f, body })); urls.push(f);
}
// 隱藏的關卡：網址留著，但不放內容、不給 Google 收錄；取消隱藏後重跑就會恢復
for (const id of D.hidden) { const f = decodeURIComponent(stageFile(id)); keep.add(path.basename(f)); write(f, doc({ up: '../', page: 'stages', stage: id, title: '找不到這個關卡｜卡萊因攻略', desc: '', file: f, noindex: true, body: '<h1>找不到這個關卡</h1>' })); }
for (const f of fs.readdirSync(path.join(root, 'stage'))) if (!keep.has(f)) console.log('這一關已經不在 stages.json，可以刪掉：stage/' + f);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${h(base + u)}</loc></url>`).join('\n')}\n</urlset>\n`);
write('404.html', doc({ up: base, page: 'home', title: '找不到這一頁｜卡萊因攻略', desc: '', file: '404.html', noindex: true, body: '' }).replace(/<script type="module".*?<\/script>/, '').replace(/<div id="app">[\s\S]*<\/noscript>/, `<div class="nf"><p>找不到這一頁</p><a href="${base}">回首頁</a></div>`));
const used = usedImages(J), walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name])), extra = walk('assets/img').filter((p) => !used.has(p));
if (extra.length) console.log(`沒有用到的圖 ${extra.length} 張：\n` + extra.join('\n'));
console.log(`${urls.length} 個網址`);
