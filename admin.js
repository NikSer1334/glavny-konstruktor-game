// Панель администратора. Права проверяет сервер, здесь только интерфейс.
import { SERVER } from './news.js';
import { getInitData } from './platform.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ERR = { 403: 'Нет доступа: проверьте ADMIN_ID.', 409: 'Прошлая рассылка ещё идёт.', 401: 'Откройте игру заново.' };
let box = null;

async function call(action, extra) {
  const note = box.querySelector('#adm-note');
  note.textContent = 'Загружаем…';
  try {
    const r = await fetch(SERVER + '/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: getInitData(), action, ...extra }) });
    if (!r.ok) throw new Error(ERR[r.status] || 'Ошибка ' + r.status);
    draw(await r.json());
    note.textContent = '';
    return true;
  } catch (e) { note.textContent = e.message; return false; }
}

function draw({ stats: s, list }) {
  box.querySelector('#adm-stats').innerHTML = 'Игроков: <b>' + s.players + '</b>, за сутки: <b>' + s.day + '</b><br>Приглашений: <b>' + s.refs + '</b><br>В очереди личных: <b>' + s.notes + '</b>, рассылки: <b>' + s.mail + '</b>';
  box.querySelector('#adm-list').innerHTML = list.map(p => '<div class="card row"><span>' + esc(p.name) + '<br><small class="weak">✈ ' + p.built + ' · ' + p.days.toFixed(1) + ' сут' + (p.hidden ? ' · скрыт' : '') + '</small></span><button class="nw" data-a="' + (p.hidden ? 'show' : 'hide') + '" data-id="' + p.id + '">' + (p.hidden ? 'Вернуть' : 'Скрыть') + '</button></div>').join('');
}

export function openAdmin() {
  if (box) return;
  box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:20;overflow:auto;background:var(--paper);padding:calc(12px + env(safe-area-inset-top,0px)) 12px 40px';
  box.innerHTML = '<div style="max-width:480px;margin:0 auto"><button class="nw" data-a="close">← Назад в КБ</button><h2>Панель администратора</h2><div id="adm-note" class="weak"></div><div class="card" id="adm-stats"></div>'
    + '<h2>Рассылка всем</h2><textarea id="adm-text" rows="4" maxlength="1000" style="width:100%;font:inherit;padding:8px;background:var(--card);color:var(--ink);border:2px solid var(--ink)"></textarea>'
    + '<button class="ac" data-a="cast"><b>Отправить</b></button><button class="nw" data-a="stop">Остановить рассылку</button> <button class="nw" data-a="stats">Обновить</button><h2>Игроки (50 последних)</h2><div id="adm-list"></div></div>';
  let armed = false;
  box.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'close') { box.remove(); box = null; return; }
    if (a !== 'cast') return call(a, { id: b.dataset.id });
    const t = box.querySelector('#adm-text');
    if (!t.value.trim()) return;
    if (!armed) { armed = true; b.innerHTML = '<b>Нажмите ещё раз: уйдёт всем</b>'; return; }
    armed = false; b.innerHTML = '<b>Отправить</b>';
    if (await call('cast', { text: t.value })) t.value = '';
  };
  document.body.appendChild(box);
  call('stats');
}
