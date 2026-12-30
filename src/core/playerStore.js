// 玩家自己的紀錄。和舊站同網域、同一份：名稱和格式都不能改，舊站也要讀得懂。
const TEAMS = 'myTeams', KEYS = [TEAMS, 'favoriteCards', 'ownedCards'], SAFE = 'klein-site:backup-before-first-use', PREF = 'klein-site:theme';
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };

/** 第一次用新網站時，把三份紀錄原樣另存一份，萬一寫壞了可以救回來。 */
export function safeCopy() { if (get(SAFE)) return; const o = {}; KEYS.forEach((k) => { const v = get(k); if (v !== null) o[k] = v; }); if (Object.keys(o).length) set(SAFE, JSON.stringify({ at: new Date().toISOString(), data: o })); }

export function loadTeams() { try { const v = JSON.parse(get(TEAMS)); if (v && typeof v === 'object' && !Array.isArray(v)) return Object.fromEntries(Object.entries(v).filter(([, a]) => Array.isArray(a) && a.length)); } catch (e) {} return {}; }
export const saveTeams = (t) => set(TEAMS, JSON.stringify(t));
export const onOutsideChange = (f) => window.addEventListener('storage', (e) => { if (e.key === null || KEYS.includes(e.key)) f(e.key); });

export const themePref = () => get(PREF);
export const saveTheme = (v) => set(PREF, v);
