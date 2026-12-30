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
const parts = key => [key, ...Array.from({ length: 15 }, (_, i) => key + '_' + (i + 1))];
export function loadSave(key) {
  return new Promise(res => {
    const local = () => { try { return localStorage.getItem(key); } catch (e) { return null; } };
    if (tg && tg.CloudStorage) { try { tg.CloudStorage.getItems(parts(key), (e, v) => res((v && parts(key).map(k => v[k] || '').join('')) || local())); } catch (e) { res(local()); } } else res(local());
  });
}
export function writeSave(key, json) {
  try { localStorage.setItem(key, json); } catch (e) {}
  try { tg && tg.CloudStorage && parts(key).forEach((k, i) => tg.CloudStorage.setItem(k, json.slice(i * 4000, (i + 1) * 4000))); } catch (e) {}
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
