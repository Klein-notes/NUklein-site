// 舊站的轉載資訊寫在攻略內文裡；新站拆成獨立欄位 source，跟攻略內文 guide 分開存。
// source：text 來源說明、linkText 連結文字、linkUrl 連結網址、thanks 感謝文字。沒有轉載的關卡就沒有 source。
const CREDIT = /(?:本篇攻略內容，?全文轉載(?:、整理)?自噗浪『小爛．日常』(?:&nbsp;|\u00a0| )的攻略噗！?|內文轉載、整理自『小爛·日常』攻略噗！)/, TEXT = '內文轉載、整理自『小爛·日常』攻略噗！';
const BLOCK = new RegExp(`<p>${CREDIT.source}</p><p><a href="(https?://[^"]+)"[^>]*>([^<]+)</a></p><p>([^<]*感謝小爛[^<]*)</p>`);
const dec = (t) => t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
export function convertStages(json) {
  return JSON.stringify(JSON.parse(json).map((s) => {
    // 【概要】下面不留空行，每一關統一（站主 2026-12-31）
    if (s.guide) s.guide = s.guide.replace(/(【概要】(?:<\/span>)?<\/p>)(?:<p><br><\/p>)+/g, '$1');
    const m = BLOCK.exec(s.guide || ''); if (!m) { if (CREDIT.test(s.guide || '')) console.log('轉載資訊的寫法不同，沒有拆出來：' + s.id); return s; }
    // 轉載資訊前面的空行、寫在最前面時後面的分隔線，都是拿來隔開它的，一起拿掉
    let a = s.guide.slice(0, m.index).replace(/(?:<p><br><\/p>)+$/, ''), b = s.guide.slice(m.index + m[0].length); if (!a) b = b.replace(/^(?:<p><br><\/p>|<hr[^>]*>)+/, '');
    const o = {}; for (const k in s) { o[k] = k === 'guide' ? a + b : s[k]; if (k === 'guide') o.source = { text: TEXT, linkText: dec(m[2]).trim(), linkUrl: dec(m[1]), thanks: dec(m[3]).trim() }; } return o;
  }), null, 2) + '\n';
}
