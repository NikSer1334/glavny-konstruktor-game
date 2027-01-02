// Досье игрока: что у него происходит и ручные исправления. Права проверяет сервер.
import { SERVER } from './news.js';
import { getInitData } from './platform.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FIELDS = [['money', 'Деньги'], ['people', 'Люди'], ['parts', 'Узлы'], ['favor', 'Инстанции'], ['app', 'Аппетит'], ['ap', 'Внимание'], ['spins', 'Прокруты']];
const when = t => new Date(t).toLocaleString('ru-RU');

export function openPlayer(id) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:30;overflow:auto;background:var(--paper);color:var(--ink);padding:calc(12px + env(safe-area-inset-top,0px)) 12px 40px';
  document.body.appendChild(box);
  const head = '<button class="nw" data-a="close">← К списку</button> <button class="nw" data-a="load">🔄 Обновить</button>';
  const load = async cmd => {
    box.innerHTML = head + '<p>Загружаем…</p>';
    try {
      const r = await fetch(SERVER + '/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: getInitData(), action: cmd ? 'fix' : 'player', id, cmd }) });
      if (!r.ok) throw new Error('Ошибка ' + r.status);
      const d = await r.json();
      if (!d.events) throw new Error('В Cloudflare стоит старый worker.js. Обновите его и нажмите Deploy.');
      draw(d);
    } catch (e) { box.innerHTML = head + '<p>' + esc(e.message) + '</p>'; }
  };
  const draw = ({ snap, events, wait }) => {
    let s = null; try { s = JSON.parse(snap.data); } catch (e) {}
    const list = (title, rows) => '<h2>' + title + '</h2><ul class="log">' + (rows.map(x => '<li>' + esc(x) + '</li>').join('') || '<li>пусто</li>') + '</ul>';
    let h = head + (wait ? '<p><b>Ждут отправки исправления: ' + wait + '</b></p>' : '');
    if (!s) h += '<p class="weak">Снимка ещё нет: игрок не открывал обновлённую игру.</p>';
    else h += '<p class="weak">Снимок от ' + when(snap.at) + '. Самолёт: ' + esc(s.proj) + ', ' + s.p + '%. Вызов сейчас: ' + esc(s.ev || 'нет') + (s.jail ? '. Под стражей' : '') + (s.off ? '. Выходные' : '') + '</p>'
      + FIELDS.map(([k, n]) => '<div class="card row"><span>' + n + ': <b>' + s[k] + '</b></span><input data-k="' + k + '" type="number" style="width:80px"><button class="nw" data-a="set" data-k="' + k + '">Задать</button></div>').join('');
    h += '<div><button class="nw" data-a="clearEvent">Снять вызов</button> <button class="nw" data-a="check">Прислать проверку</button> <button class="nw" data-a="free">Освободить</button></div>'
      + '<div class="card"><input id="dos-msg" maxlength="200" placeholder="Запись в журнал игрока" style="width:100%"><button class="nw" data-a="msg">Отправить запись</button></div>';
    if (s) h += list('Запланированные уведомления', (s.queue || []).map(x => when(x[0]) + ': ' + x[1])) + list('Журнал игрока', s.log || []);
    box.innerHTML = h + list('Действия и события', events.map(e => when(e.at) + ': ' + e.text));
  };
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'close') return box.remove();
    if (a === 'load') return load();
    if (a === 'set') { const v = box.querySelector('input[data-k="' + b.dataset.k + '"]').value; if (v !== '') load({ op: 'set', key: b.dataset.k, value: Number(v) }); return; }
    if (a === 'msg') { const t = box.querySelector('#dos-msg').value.trim(); if (t) load({ op: 'msg', text: t }); return; }
    load({ op: a });
  };
  load();
}
