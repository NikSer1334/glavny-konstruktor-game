import { SERVER } from './news.js';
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
// ---------- Сервер: главная копия сохранения ----------
const DEV_ID = Math.random().toString(36).slice(2);
let rev = null, pending = null, timer = 0, sending = false; // rev = null: сервер не ответил, в него не пишем
async function api(path, body, keep) {
  const text = JSON.stringify({ initData: getInitData(), ...body });
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try { return await fetch(SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: text, signal: c.signal, keepalive: !!keep && new Blob([text]).size < 60000 }); }
  finally { clearTimeout(t); }
}
function outdated() { loadFailed = true; location.reload(); } // прогресс новее на другом устройстве: перечитываем, а не затираем
async function push(now) {
  clearTimeout(timer);
  if (sending || pending == null || rev == null || loadFailed) return;
  const data = pending; pending = null; sending = true;
  try {
    const r = await api('/save', { dev: DEV_ID, base: rev, data }, now);
    if (r.status === 409) return outdated();
    if (!r.ok) throw new Error(r.status);
    rev = (await r.json()).rev;
  } catch (e) { if (pending == null) pending = data; }
  finally { sending = false; if (pending != null) timer = setTimeout(push, 15000); }
}
async function watch() {
  if (document.visibilityState === 'hidden') return push(true);
  if (rev == null) return;
  try { const s = await (await api('/load', { head: true })).json(); if (s.rev > rev && s.dev !== DEV_ID) outdated(); } catch (e) {}
}
export async function loadSave(key) {
  const local = await loadLocal(key);
  if (!SERVER || !getInitData()) return local;
  try {
    const r = await api('/load', {});
    if (!r.ok) return local;
    const s = await r.json();
    rev = s.rev;
    document.addEventListener('visibilitychange', watch);
    if (s.data) { JSON.parse(s.data); loadFailed = false; return s.data; }
    if (local) { pending = local; push(); } // первый раз: переносим то, что есть на этом устройстве
  } catch (e) { rev = null; }
  return local;
}
async function loadLocal(key) {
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
  pending = json; if (!timer || !sending) { clearTimeout(timer); timer = setTimeout(push, 3000); }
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
