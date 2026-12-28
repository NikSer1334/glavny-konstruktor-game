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
export function loadSave(key) {
  return new Promise(res => {
    const local = () => { try { return localStorage.getItem(key); } catch (e) { return null; } };
    if (tg && tg.CloudStorage) { try { tg.CloudStorage.getItem(key, (e, v) => res(v || local())); } catch (e) { res(local()); } } else res(local());
  });
}
export function writeSave(key, json) {
  try { localStorage.setItem(key, json); } catch (e) {}
  try { tg && tg.CloudStorage && tg.CloudStorage.setItem(key, json); } catch (e) {}
}
