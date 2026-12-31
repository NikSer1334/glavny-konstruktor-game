// Всё, что зависит от платформы (Telegram, браузер, потом APK), собрано здесь. Остальной код об этом не знает.
let tg = null;
export function initPlatform() {
  return new Promise(res => {
    if (!location.hash.includes('tgWebAppData')) return res();
    const s = document.createElement('script'); s.src = 'https://telegram.org/js/telegram-web-app.js';
    s.onload = () => { tg = window.Telegram && window.Telegram.WebApp; try { tg.ready(); tg.expand(); } catch (e) {} if (tg && tg.colorScheme === 'dark') document.documentElement.dataset.theme = 'dark'; res(); };
    s.onerror = () => res(); document.head.appendChild(s);
  });
}
export const getInitData = () => (tg && tg.initData) || '';
export const buzz = t => { try { tg.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} };
const inTg = () => location.hash.includes('tgWebAppData');
// Если сохранение не прочиталось, в эту сессию не пишем ничего, чтобы пустая игра не затёрла настоящую
export let loadFailed = false;
const oldParts = key => [key, ...Array.from({ length: 15 }, (_, i) => key + '_' + (i + 1))];
const get = keys => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('timeout')), 15000);
  tg.CloudStorage.getItems(keys, (e, v) => { clearTimeout(t); e || !v ? no(e) : ok(v); });
});
let slotNow = 'a'; // пишем по очереди в два комплекта ячеек: прошлый остаётся целым
export async function loadSave(key) {
  const found = [], add = json => { try { const o = JSON.parse(json); if (o && o.S) found.push({ json, at: o.S.seen || 0 }); } catch (e) {} };
  let stored = false;
  try { add(localStorage.getItem(key)); } catch (e) {}
  if (inTg() && !(tg && tg.CloudStorage)) loadFailed = true; // скрипт Telegram не загрузился
  else if (tg && tg.CloudStorage) {
    try {
      const meta = (await get([key + '_meta']))[key + '_meta'];
      if (meta) {
        stored = true;
        const [sl, n] = meta.split(':'), keys = Array.from({ length: +n }, (_, i) => key + '_' + sl + i), v = await get(keys);
        slotNow = sl; add(keys.map(k => v[k] || '').join(''));
      }
      const keys = oldParts(key), v = await get(keys), old = keys.map(k => v[k] || '').join('');
      if (old) { stored = true; add(old); }
    } catch (e) { loadFailed = true; }
  }
  if (stored && !found.length) loadFailed = true; // что-то лежит, но не читается
  found.sort((a, b) => b.at - a.at);
  return found.length ? found[0].json : null;
}
let writing = false, queued = null;
const put = (k, v) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('timeout')), 15000);
  tg.CloudStorage.setItem(k, v, (e, done) => { clearTimeout(t); e || done === false ? no(e) : ok(); });
});
async function flush(key) {
  if (writing) return;
  writing = true;
  while (queued != null) {
    const json = queued; queued = null;
    const sl = slotNow === 'a' ? 'b' : 'a', n = Math.ceil(json.length / 4000);
    try {
      await Promise.all(Array.from({ length: n }, (_, i) => put(key + '_' + sl + i, json.slice(i * 4000, (i + 1) * 4000))));
      await put(key + '_meta', sl + ':' + n); // указатель меняется только после всех кусков
      slotNow = sl;
    } catch (e) { console.error('Cloud save failed', e); }
  }
  writing = false;
}
export function writeSave(key, json) {
  if (loadFailed) return;
  try { localStorage.setItem(key, json); } catch (e) {}
  if (tg && tg.CloudStorage) { queued = json; flush(key); }
}
export const tgUser = () => (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) || 0;
export const startParam = () => (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || '';
export function share(url, text) {
  const u = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text);
  try { tg.openTelegramLink(u); } catch (e) { window.open(u); }
}
export function tgName() {
  const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  return !u ? '' : u.username ? '@' + u.username : u.first_name || '';
}
export function askWrite(done) {
  try { tg.requestWriteAccess(ok => done(ok)); } catch (e) { done(true); }
}
