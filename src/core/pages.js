// 每一頁的檔名、用哪張畫板、給 Google 看的標題和說明。站主改文字改 data/seo.json。
export const PAGES = {
  home: { file: 'index.html', desktop: ['Main', 'ADark'], phone: ['Artboard-i8s1', 'PhoneHomeDark'] },
  stages: { file: 'stages.html', board: 'Stages' },
  cards: { file: 'cards.html', board: 'Cards' },
  teams: { file: 'my-teams.html', board: 'Teams' },
  notes: { file: 'team-notes.html', board: 'Notes' },
  timeline: { file: 'timeline.html', board: 'Chars' },
  stats: { file: 'stats.html', board: 'Stats' },
  list: { file: 'events.html', board: 'Events' },
  special: { file: 'special.html', board: 'Special' },
  mod: { file: 'mod-teams.html', board: 'ModTeams', hidden: true },
};
export const boardOf = (page, phone, dark) => { const p = PAGES[page], d = dark ? 1 : 0; return p.board ? (phone ? 'Phone' : '') + p.board + (dark ? 'Dark' : '') : p[phone ? 'phone' : 'desktop'][d]; };
export const stageFile = (id) => `stage/${encodeURIComponent(id)}.html`;
const nb = (o) => String(o).replace(/\s+/g, '');
export const stageTitle = (seo, s) => seo.stage.title.replace('{系列}', s.ch).replace('{關卡}', nb(s.o));
export const stageDescription = (seo, s) => seo.stage.description.replace('{系列}', s.ch).replace('{關卡}', nb(s.o)).replace('{敵人}', [...new Set(s.e.map((e) => e[0]))].join('、'));
