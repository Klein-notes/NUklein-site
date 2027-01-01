// 畫布畫板放進網站時要換掉的地方：示範資料 → data/*.json，畫板連結 → 網站網址，示範隊伍 → 玩家紀錄。
// 站主改了畫板的寫法，對不上時會直接報錯，不會默默漏掉。
export const SKIP = ['StageStates', 'StageStatesDark', 'PhoneStageDetail', 'PhoneStageDetailDark', 'PhoneTeamDetail', 'PhoneTeamDetailDark', 'PhoneTeamEdit', 'PhoneTeamEditDark'];
const HOME = ['Main', 'ADark', 'Artboard-i8s1', 'PhoneHomeDark'], TIME = /^(Phone)?(Chars|Stats|Events|Special)(Dark)?$/, MOD = /ModTeams/;
const must = (name, what, s, re, to) => { let n = 0; const o = s.replace(re, (...a) => { n++; return typeof to === 'function' ? to(...a) : to.replace(/\$(\d)/g, (m, i) => a[i] ?? ''); }); if (!n) throw Error(`${name}：找不到「${what}」，畫板寫法改了，要更新 tools/site-patches.mjs`); return o; };
const may = (s, re, to) => s.replace(re, to);

export function siteLogic(name, s) {
  const R = (what, re, to) => { s = must(name, what, s, re, to); }, has = (x) => s.includes(x), home = HOME.includes(name), mod = MOD.test(name);
  // 資料
  for (const k of ['DB', 'INFO', 'CT', 'WN', 'TAGS', 'AV', 'C', 'EVS', 'LI', 'IM', 'SD', 'DD', 'FIG', 'BUST', 'FACE', 'BARC', 'DK', 'FULL', 'PEO']) s = may(s, new RegExp(`^const ${k} = [\\[{].*?[\\]}];$`, 'm'), `const ${k} = D.${k};`);
  s = may(s, / PEO = \[[^\]]*\];/, ' PEO = D.PEO;');
  s = may(s, /^const GROUPS = \[.*\];$/m, `const GROUPS = D.GROUPS.${/^const GK = 'card-tag-groups-phone'/m.test(s) ? 'phone' : 'desktop'};`);
  s = may(s, /^const loadG = .*$/m, 'const loadG = () => lined(GROUPS);');
  s = may(s, /^const COL = \{.*\};$/m, name.startsWith('CardSettings') ? 'const COL = D.COLX;' : 'const COL = D.COL;');
  if (/^const LG = /m.test(s)) R('LG', /^const LG = .*$/m, 'const LG = D.LG, DG = D.DG, MK = D.MK;');
  if (name.startsWith('SearchBox')) { s = may(s, /^const ST = \[.*\];$/m, 'const ST = D.SST;'); s = may(s, /^const EV = \[.*\];$/m, 'const EV = D.SEV;'); } else if (!home) { s = may(s, /^const ST = \{.*\};$/m, 'const ST = D.ST;'); s = may(s, /^const EV = \[.*\];$/m, 'const EV = D.EV;'); }
  // 圖
  if (/^const B = /m.test(s)) { R('B', /^const B = \{.*\};$/m, ''); R('U', /^const U = .*$/m, 'const U = k => D.src(D.ICON[k] || k);'); }
  s = may(s, /pos: 'left:' \+ -\(([\w.]+) % 14\) \* 100 \+ '%;top:' \+ -Math\.floor\(\1 \/ 14\) \* 100 \+ '%'/g, 'pos: D.cardPos($1), im: D.cardSrc($1), iz: D.cardSet($1)');
  s = may(s, /^const ES = .*$/m, 'const ES = i => D.enemyPos(i);'); s = may(s, /\bs: ES\(e\[2\]\)/g, 's: ES(e[2]), iu: D.enemySrc(e[2])');
  s = may(s, /src: '\/_blob\/' \+ m\[0\]/g, 'src: D.med(m[0])'); s = may(s, /'\/_blob\/' \+ ([\w.]+(?:\[[\w.]+\])*)/g, 'D.src($1)');
  if (has('/_blob/')) throw Error(name + '：還有畫布的圖檔網址');
  // 日期、年份
  s = may(s, /NOW = T\('\d{4}-\d\d-\d\d'\)/g, 'NOW = D.NOW'); s = may(s, /\[2022, 2023, 2024, 2025, 2026\]/g, 'D.YEARS');
  s = may(s, /\by: 2026\b/g, 'y: SITE.year()'); s = may(s, /=== '全部' \? 2026 :/g, "=== '全部' ? D.Y :");
  s = may(s, /T\('2022-03-01'\) : /g, 'D.A0 : '); s = may(s, /T\('2027-01-01'\) : /g, "T((D.Y + 1) + '-01-01') : ");
  // 連結、淺深色
  if (/\bL: \(d =>/.test(s)) R('L', /\bL: \(d => (?:\{[\s\S]*?return o; \}|\(\{[\s\S]*?\}\))\)\([\w.]+\)/, 'L: SITE.L');
  s = may(s, /toggle: \(\) => this\.setState\(\{ dark: !(?:s\.)?dark \}\)/g, 'toggle: () => SITE.toggle()');
  if (name.startsWith('SearchBox')) { R('L', /, L: \(ph \? 'Phone' : ''\) \+ 'Stages' \+ \(dark \? 'Dark' : ''\) \+ '\.dc\.html'/, ''); R('go', /k: x\.s\[1\], n: x\.s\[2\]/, "h: SITE.stage(x.s[0]), k: x.s[1], n: x.s[2]"); R('go-stage', / try \{ localStorage\.setItem\('go-stage', x\.s\[0\]\); \} catch \(e\) \{\}/, ''); }
  // 角色統計每次打開隨機一個角色
  if (/^(Phone)?Stats/.test(name)) R('隨機角色', /view: '伊得'/, 'view: SITE.randomChar()');
  if (/EventInfo/.test(name)) { R('L', / L: [^\n]*?'\.dc\.html',/, ''); R('go', /al: s\[1\], go: ev =>/, 'al: s[1], h: SITE.stage(s[0]), go: ev =>'); R('go-stage', / try \{ localStorage\.setItem\('go-stage', s\[0\]\); \} catch \(x\) \{\}/, ''); R('key', /EV\.find\(x => x\[1\] \+ '\|' \+ x\[2\] === key\)/, "EV.find(x => x[1] + '|' + x[2] === key)"); }
  s = may(s, /goS: \(\) => \{ try \{ localStorage\.setItem\('go-stage', sid\); \} catch \(e\) \{\} \},/g, 'goS: () => {},');
  if (/const J = \(\(\) =>/.test(s)) { R('J', /const J = \(\(\) => \{ try \{.*?catch \(e\) \{ return null; \} \}\)\(\);/, mod ? 'const J = null;' : "const J = !this.props.start || this.props.start === 'list' ? SITE.pickStage() : null;"); }
  if (/localStorage\.(get|remove)Item\('go-stage'\)|setItem\('go-stage'/.test(s) && !home) throw Error(name + '：還有 go-stage');
  // 玩家紀錄
  s = may(s, /return \(window\.__own = window\.__own \|\| \{\}\)\[k\] \|\| d\(\); \};/g, 'return []; };');
  if (/T: T0/.test(s)) {
    s = may(s, /^\(a => \{.*\}\)\(T0\.stage_8_1\);$/m, '');
    if (!mod) { R('T0', /^const T0 = \{\};.*$/m, ''); R('T', /T: T0/, 'T: SITE.teams()'); }
    R('sel', /sel: \{ stages: '[^']*', teams: '[^']*', notes: '[^']*' \}/, "sel: { stages: '', teams: '', notes: '' }");
    if (/^(Phone)?(Teams|Notes)/.test(name)) R('tabs', /pick: \(\) => \{ (if \(dt && !s\.cfg && x\[0\] === tab\) \{ bk\(\); return; \} )?this\.setState\(\{ cfg: '',/, "pick: () => { if (x[0] !== tab) { this.setState({ T: this.kept(), nt: null }, () => SITE.open(x[0])); return; } $1this.setState({ cfg: '',");
  }
  if (TIME.test(name)) s = may(s, /pick: \(\) => \{ this\.setState\(\{ tab: k,/g, 'pick: () => { if (k !== tab) { SITE.open(k); return; } this.setState({ tab: k,');
  // 首頁
  if (home) {
    R('EV', /const EV = \[\n[\s\S]*?\}\];/, ''); R('T0', /T0 = T\('[^']*'\), SPAN = 92, /, '');
    // 年份：在首頁換時間軸，不離開首頁
    R('cur', /const cur = EV\.find\(e => e\.id === ev\),/, "const yr = this.state.yr || 0, H = yr ? D.HOME.year(yr) : D.HOME, { EV, T0, SPAN } = H, cur = EV.find(e => e.id === ev) || D.HOME.find(ev),");
    R('tlRef', /tlRef: this\.tl = this\.tl \|\| \(n => \{[\s\S]*?\} \}\),/, "tlRef: this.tl = this.tl || (n => { this.tn = n; if (n) SITE.drag(n); if (n && !this.seen) { this.seen = true; this.at(n, D.HOME); } }), tlW: Math.round(940 * SPAN / 92) + 'px', tlP: +(SPAN / (yr ? 92 : SPAN) * 100).toFixed(2) + '%',");
    R('at', /renderVals\(\) \{/, "at(n, H) { n.scrollLeft = NOW >= H.T0 && NOW < H.T0 + H.SPAN ? n.firstElementChild.clientWidth * (NOW - H.T0) / H.SPAN - n.clientWidth * .6 : 0; }\nrenderVals() {");
    R('今天線', /nowStyle: 'position:absolute;/, "nowStyle: (NOW < T0 || NOW >= T0 + SPAN ? 'display:none;' : '') + 'position:absolute;"); R('ev', /ev: 'wish'/, 'ev: D.HOME.first'); R('goS', /^const goS = .*$/m, '');
    R('sA', /sA: \(\) => goS\('忘卻遺跡'\), sB: .*?sD: \(\) => goS\('過往關卡'\),/, "tl: D.HOME.tiles.map(t => ({ ...t, h: SITE.series(t.s), sb: !!t.sub })), ...Object.fromEntries([0, 1, 2, 3].map(i => ['t' + i, D.HOME.tiles[i] ? { ...D.HOME.tiles[i], h: SITE.series(D.HOME.tiles[i].s) } : {}])), has0: !D.HOME.tiles[0].off, has1: !D.HOME.tiles[1].off, has2: !!D.HOME.tiles[2], has3: !!D.HOME.tiles[3], pastH: SITE.series('過往關卡'), sgc: 'sg s' + D.HOME.tiles.filter(t => !t.off).length, news: D.HOME.news, hero: D.src(D.HOME.hero), heroAlt: D.HOME.heroAlt, heroS: D.HOME.heroPos ? 'object-position:' + D.HOME.heroPos : '', months: H.months, mcols: H.months.map(m => m.d + 'fr').join(' '), today: D.HOME.now, tlH: Math.max(284, 44 + D.HOME.maxRows * 60) + 'px', years: D.YEARS.slice().reverse().map(y => { const a = y === (yr || D.Y); return { y: String(y), on: String(a), a, b: !a, pick: () => this.setState({ yr: y, ev: D.HOME.pick(y) }, () => this.at(this.tn, D.HOME.year(y))) }; }),");
    R('st', /cur\.st\.map\(\(n, i\) => \(\{ go: \(\) => goS\(n\.replace\(' ', '-'\)\), n, name: n\.split\(' '\)\[0\], no: n\.split\(' '\)\[1\]/, "cur.st.map(([id, n], i) => ({ h: SITE.stage(id), n, name: n.split('-')[0], no: n.split('-')[1]");
    R('img', /n: e\.sh, img: U\(e\.b\)/, "n: e.sh, hasI: !!e.b, noI: !e.b, k: 'flex:0 0 58px;width:58px;height:52px;background:' + (dark ? e.kd : e.kl), img: D.med(e.b)"); R('ev.b', /b: U\(cur\.b\)/, "hasB: !!cur.b, noB: !cur.b, k: 'display:block;width:100%;aspect-ratio:16/9;border-radius:20px;background:' + (dark ? cur.kd : cur.kl), b: D.src(cur.b)");
  }
  return s;
}

export function siteTemplate(name, t) {
  const R = (what, re, to) => { t = must(name, what, t, re, to); };
  t = may(t, /<img src="\/_blob\/(?:062037bbd5d6b88b3fa658c4a2476980|b977eeece7b50a6034df11f264f025f0)"([^>]*?)style="\{\{((?:\w+\.)?)pos\}\}"/g, (m, a, p) => `<img srcset="{{${p}iz}}" sizes="auto, 200px" src="{{${p}im}}"${a}style="{{${p}pos}}"`);
  t = may(t, /<img src="\/_blob\/f6b4be73097816274595680b9d28d7e8"/g, '<img src="{{e.iu}}"');
  t = may(t, /<img src="\/_blob\/7617b892ff9b862a5a7908e1f0d076e3"/g, '<img src="assets/img/deco/stats-7617b892.webp" alt=""');
  if (/^SearchBox/.test(name)) R('連結', /href="\{\{L\}\}" onClick="\{\{r\.go\}\}"/g, 'href="{{r.h}}" onClick="{{r.go}}"');
  if (/EventInfo/.test(name)) R('連結', /href="\{\{L\}\}" onClick="\{\{s\.go\}\}"/g, 'href="{{s.h}}" onClick="{{s.go}}"');
  if (HOME.includes(name)) {
    R('主圖', /<img class="pic" src="\/_blob\/\w+" alt="[^"]*">/, '<img class="pic" src="{{hero}}" alt="{{heroAlt}}" style="{{heroS}}">');
    R('公告', /<li><span class="nd">[\s\S]*?<\/ul>/, '<sc-for list="{{news}}" as="w"><li><span class="nd">{{w.d}}</span><span>{{w.t}}</span></li></sc-for></ul>');
    const YB = 'border: 0; background: transparent; font: inherit; min-width: 42px; margin: 0 -2px; text-align: center; ';
    R('年份', /<a href="\{\{L\.Events\}\}" style="([^"]*)">2026<\/a><a href="\{\{L\.Events\}\}" style="([^"]*)">2025<\/a>.*?2022<\/a>/, (m, a, b) => `<sc-for list="{{years}}" as="y"><sc-if value="{{y.a}}"><button type="button" onClick="{{y.pick}}" aria-pressed="true" style="${YB}${a}">{{y.y}}</button></sc-if><sc-if value="{{y.b}}"><button type="button" onClick="{{y.pick}}" aria-pressed="false" style="${YB}${b}">{{y.y}}</button></sc-if></sc-for>`);
    R('月份', /grid-template-columns: 30fr 31fr 31fr"><div style="([^"]*)">11 月<\/div>.*?1 月<\/div>/, 'grid-template-columns: {{mcols}}; border-right: 1px solid var(--line)"><sc-for list="{{months}}" as="m"><div style="$1">{{m.l}}</div></sc-for>');
    R('時間軸高度', /min-width: 940px; height: 284px/, 'min-width: {{tlW}}; width: {{tlP}}; height: {{tlH}}'); R('今天', /今天 12\/26/, '今天 {{today}}');
    R('時間軸圖', /<img src="\{\{b\.img\}\}"[^>]*>/, (m) => `<sc-if value="{{b.hasI}}">${m}</sc-if><sc-if value="{{b.noI}}"><span aria-hidden="true" style="{{b.k}}"></span></sc-if>`);
    R('活動圖', /<img src="\{\{ev\.b\}\}"[^>]*>/, (m) => `<sc-if value="{{ev.hasB}}">${m}</sc-if><sc-if value="{{ev.noB}}"><div role="img" aria-label="{{ev.n}} 活動圖待補" style="{{ev.k}}"></div></sc-if>`);
    R('活動關卡', /<a href="\{\{L\.Stages\}\}" onClick="\{\{s\.go\}\}"/, '<a href="{{s.h}}"');
    t = may(t, /<sc-if value="\{\{isWish\}\}"[^>]*>[\s\S]*?(?=\n?<sc-if value="\{\{ev\.noS\}\}")/, '');
    const tile = (k) => { const m = new RegExp(`<a href="\\{\\{L\\.Stages\\}\\}" onClick="\\{\\{s${k}\\}\\}"[\\s\\S]*?</a>`).exec(t); if (!m) throw Error(name + '：找不到關卡入口 ' + k); return m[0]; };
    const A = tile('A'), B = tile('B'), C = tile('C'), P = tile('D'), L = (h, i) => h.replace(/href="[^"]*" onClick="[^"]*"/, `href="{{t${i}.h}}"`);
    const four = L(B, 3).replace('魔法檢定所', '{{t3.n}}<br><span style="font-size: 16px">復刻</span>').replace('>27<', '>{{t3.no}}<').replace('>季<', '>關<');
    R('入口', A, () => `<sc-if value="{{has0}}">${L(A, 0).replace('>24<', '>{{t0.no}}<')}</sc-if>`); t = t.replace(B, () => `<sc-if value="{{has1}}">${L(B, 1).replace('>27<', '>{{t1.no}}<')}</sc-if>`);
    t = t.replace(C, () => `<sc-if value="{{has2}}">${L(C, 2).replace('隕石風暴', '{{t2.n}}').replace('>3<', '>{{t2.no}}<')}</sc-if><sc-if value="{{has3}}">${four}</sc-if>`);
    t = t.replace(P, () => P.replace(/href="[^"]*" onClick="[^"]*"/, 'href="{{pastH}}"')); R('入口排法', /class="sg s3"/, 'class="{{sgc}}"');
  }
  if (/\/_blob\/|\.dc\.html/.test(t)) throw Error(name + '：模板裡還有畫布的網址 ' + /.{40}(\/_blob\/|\.dc\.html).{30}/.exec(t)?.[0]);
  return t;
}
/** light-dark(淺, 深) → 直接寫成這張畫板的那個顏色（舊一點的瀏覽器看不懂 light-dark）。 */
export function solid(name, s) {
  const dark = name.endsWith('Dark'); let i;
  while ((i = s.indexOf('light-dark(')) >= 0) { let d = 1, j = i + 11, cut = -1; for (; d; j++) { const c = s[j]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && d === 1 && cut < 0) cut = j; } s = s.slice(0, i) + (dark ? s.slice(cut + 1, j - 1) : s.slice(i + 11, cut)).trim() + s.slice(j); }
  return s;
}
/** 只在網站上才需要補的樣式。 */
export function siteCss(name, css) {
  if (name === 'Main' || name === 'ADark') return css + '\n.s1{grid-template-columns:minmax(0,1fr) clamp(124px,11vw,152px)}.s2{grid-template-columns:repeat(2,minmax(0,1fr)) clamp(124px,11vw,152px)}.s4{grid-template-columns:repeat(4,minmax(0,1fr)) clamp(124px,11vw,152px)}';
  if (HOME.includes(name)) return css + '\n.sg.s1{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 4px}.sg.s1>*{grid-column:auto}.sg.s2,.sg.s4{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 4px}.sg.s2>*,.sg.s4>*{grid-column:auto}.sg.s2>.pa,.sg.s4>.pa{grid-column:1/-1}';
  // 較矮的螢幕：裝飾圖不把整頁撐高；兩個敵人的備註不疊在一起
  if (name === 'Stats' || name === 'StatsDark') return css + '\n.wide{overflow-y:clip}';
  if (/^(Teams|Notes)/.test(name)) return css + '\n.en.sm figure>span.et{width:max-content!important;height:auto!important}.en.sm figure:has(.et){flex:none!important;width:max-content!important;max-width:none!important;min-width:60px}';
  return css;
}
