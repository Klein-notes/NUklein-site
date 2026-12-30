// 新後台做好之前：把舊站更新過的攻略資料和圖片複製過來，再重新產生頁面。只讀舊站，不改它。
// 用法：node tools/sync-from-old.mjs <舊站資料夾>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), old = process.argv[2]; if (!old) throw Error('請給舊站資料夾的位置');
const same = (a, b) => fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b)); let n = 0;
const copy = (rel) => { const a = path.join(old, rel), b = path.join(root, rel); if (same(a, b)) return; fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); n++; console.log('更新 ' + rel); };
// 站主要求統一的攻略文字：舊站還是原本的寫法，每次同步都換掉
const CREDIT = /本篇攻略內容，?全文轉載(?:、整理)?自噗浪『小爛．日常』(?:&nbsp;|\u00a0| )的攻略噗！?/g, CREDIT_NEW = '內文轉載、整理自『小爛·日常』攻略噗！';
{ const b = path.join(root, 'data/stages.json'), t = fs.readFileSync(path.join(old, 'data/stages.json'), 'utf8').replace(CREDIT, CREDIT_NEW); if (!fs.existsSync(b) || fs.readFileSync(b, 'utf8') !== t) { fs.writeFileSync(b, t); n++; console.log('更新 data/stages.json'); } }
for (const f of ['cards', 'characters', 'classes', 'elements', 'rarities', 'tags', 'cd-ranges', 'filter-schema', 'skill-digest', 'stage-teams', 'mod-teams', 'site-settings']) copy(`data/${f}.json`);
// 只搬新站用得到的圖
const { FILES, usedImages } = await import('../src/core/data.js'), J = Object.fromEntries(FILES.map((f) => [f, JSON.parse(fs.readFileSync(path.join(root, 'data', f + '.json'), 'utf8'))]));
for (const p of usedImages(J)) if (fs.existsSync(path.join(old, p))) copy(p); else if (!fs.existsSync(path.join(root, p))) console.log('缺圖 ' + p);
console.log(`${n} 個檔案有更新`); await import('./build-pages.mjs');
