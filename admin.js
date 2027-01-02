import { openPlayer } from './dossier.js';
// Панель администратора. Права проверяет сервер, здесь только интерфейс.
import { SERVER, NEWS } from './news.js';
import { getInitData } from './platform.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ERR = { 403: 'Нет доступа: проверьте ADMIN_ID.', 409: 'Прошлая рассылка ещё идёт.', 401: 'Откройте игру заново.' };
let box = null, currentTab = 'overview', searchQuery = '', filterMode = 'all', armed = false;

async function call(action, extra) {
  const note = box.querySelector('#adm-note');
  note.textContent = 'Загружаем…';
  try {
    const r = await fetch(SERVER + '/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: getInitData(), action, ...extra }) });
    if (!r.ok) throw new Error(ERR[r.status] || 'Ошибка ' + r.status);
    const data = await r.json();
    draw(data);
    note.textContent = '';
    return data;
  } catch (e) { note.textContent = e.message; return null; }
}

function draw({ stats: s, list, feed }) {
  // Статистика
  const statsHtml = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <div><b>Всего игроков:</b> ${s.players}</div>
      <div><b>За сутки:</b> ${s.day}</div>
      <div><b>Приглашений:</b> ${s.refs}</div>
      <div><b>В очереди:</b> ${s.notes} личных, ${s.mail} рассылки</div>
    </div>
  `;
  box.querySelector('#adm-stats').innerHTML = statsHtml;

  // Лента событий (если есть)
  if (feed && feed.length) {
    const feedHtml = feed.slice(0, 30).map(e => 
      `<div class="card row" style="font-size:14px">
        <span style="flex:1"><b>${esc(e.name || '—')}</b><br><small class="weak">${new Date(e.at).toLocaleString('ru-RU')}</small></span>
        <span style="flex:2;text-align:right">${esc(e.text)}</span>
      </div>`
    ).join('');
    const feedEl = box.querySelector('#adm-feed');
    if (feedEl) feedEl.innerHTML = feedHtml;
  }

  // Список игроков с фильтрацией
  const filtered = list.filter(p => {
    if (filterMode === 'hidden' && !p.hidden) return false;
    if (filterMode === 'active' && p.hidden) return false;
    if (searchQuery && !p.name.toLowerCase().includes(searchQuery.toLowerCase()) && !String(p.id).includes(searchQuery)) return false;
    return true;
  });

  const listHtml = filtered.map(p => `
    <div class="card row" data-id="${p.id}" style="cursor:pointer">
      <span style="flex:1">
        ${esc(p.name)}
        <br><small class="weak">✈ ${p.built} · ${p.days.toFixed(1)} сут${p.hidden ? ' · скрыт' : ''}</small>
      </span>
      <button class="nw" data-a="open" data-id="${p.id}">Досье</button>
      <button class="nw" data-a="${p.hidden ? 'show' : 'hide'}" data-id="${p.id}" onclick="event.stopPropagation()">
        ${p.hidden ? 'Вернуть' : 'Скрыть'}
      </button>
    </div>
  `).join('') || '<div class="weak">Никого не найдено.</div>';

  box.querySelector('#adm-list').innerHTML = listHtml;
  box.querySelector('#adm-count').textContent = `Показано: ${filtered.length} из ${list.length}`;
}

function showPlayerDetails(p) {
  const modal = document.createElement('div');
  modal.className = 'ov';
  modal.innerHTML = `
    <div class="md" style="max-width:400px">
      <h3>${esc(p.name)}</h3>
      <div style="margin:12px 0">
        <div><b>ID:</b> ${p.id} <button class="nw" onclick="navigator.clipboard.writeText('${p.id}')">📋</button></div>
        <div><b>Самолётов:</b> ${p.built}</div>
        <div><b>Срок жизни:</b> ${p.days.toFixed(1)} сут</div>
        <div><b>Статус:</b> ${p.hidden ? 'Скрыт' : 'Активен'}</div>
      </div>
      <button class="ac" onclick="this.closest('.ov').remove()">Закрыть</button>
    </div>
  `;
  document.body.appendChild(modal);
}

function exportCSV(list) {
  const rows = [['ID', 'Имя', 'Самолёты', 'Дни', 'Статус']];
  list.forEach(p => rows.push([p.id, p.name, p.built, p.days.toFixed(1), p.hidden ? 'hidden' : 'active']));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `players_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function openAdmin() {
  if (box) return;
  box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:20;overflow:auto;background:var(--paper);padding:calc(12px + env(safe-area-inset-top,0px)) 12px 40px';
  
  box.innerHTML = `
    <div style="max-width:480px;margin:0 auto">
      <button class="nw" data-a="close">← Назад в КБ</button>
      <h2>Панель администратора</h2>
      <div id="adm-note" class="weak"></div>
      
      <!-- Вкладки -->
      <div class="sw" style="margin:12px 0">
        <button class="${currentTab === 'overview' ? 'on' : ''}" data-tab="overview">Обзор</button>
        <button class="${currentTab === 'players' ? 'on' : ''}" data-tab="players">Игроки</button>
        <button class="${currentTab === 'feed' ? 'on' : ''}" data-tab="feed">Лента</button>
        <button class="${currentTab === 'mail' ? 'on' : ''}" data-tab="mail">Рассылка</button>
      </div>
      
      <!-- Обзор -->
      <div id="tab-overview" style="display:${currentTab === 'overview' ? 'block' : 'none'}">
        <div class="card" id="adm-stats"></div>
        <button class="nw" data-a="stats" style="margin-top:8px">🔄 Обновить</button>
      </div>
      
      <!-- Игроки -->
      <div id="tab-players" style="display:${currentTab === 'players' ? 'block' : 'none'}">
        <input type="text" id="adm-search" placeholder="Поиск по имени или ID..." style="width:100%;padding:8px;margin:8px 0;font:inherit;background:var(--card);color:var(--ink);border:2px solid var(--ink);border-radius:8px">
        <div class="sw" style="margin:8px 0">
          <button class="${filterMode === 'all' ? 'on' : ''}" data-filter="all">Все</button>
          <button class="${filterMode === 'active' ? 'on' : ''}" data-filter="active">Активные</button>
          <button class="${filterMode === 'hidden' ? 'on' : ''}" data-filter="hidden">Скрытые</button>
        </div>
        <div id="adm-count" class="weak" style="margin:8px 0"></div>
        <div id="adm-list"></div>
        <button class="nw" data-a="export" style="margin-top:12px">📥 Экспорт CSV</button>
      </div>
      
      <!-- Лента -->
      <div id="tab-feed" style="display:${currentTab === 'feed' ? 'block' : 'none'}">
        <div id="adm-feed" class="weak">Загружаем...</div>
        <button class="nw" data-a="stats" style="margin-top:8px">🔄 Обновить</button>
      </div>
      
      <!-- Рассылка -->
      <div id="tab-mail" style="display:${currentTab === 'mail' ? 'block' : 'none'}">
        <h2>Рассылка всем</h2>
        <textarea id="adm-text" rows="4" maxlength="1000" placeholder="Текст сообщения (до 1000 символов)..." style="width:100%;font:inherit;padding:8px;background:var(--card);color:var(--ink);border:2px solid var(--ink);border-radius:8px"></textarea>
        <div style="margin-top:8px">
          <button class="nw" data-a="paper">📰 Вставить свежий выпуск газеты</button>
          <button class="ac" data-a="cast"><b>Отправить</b></button>
          <button class="nw" data-a="stop">Остановить рассылку</button>
        </div>
      </div>
    </div>
  `;

  // Обработчики кликов
  box.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    
    const a = b.dataset.a;
    const tab = b.dataset.tab;
    const filter = b.dataset.filter;
    
    // Закрытие
    if (a === 'close') { box.remove(); box = null; return; }
    
    if (a === 'open') { openPlayer(b.dataset.id); return; }

    // Переключение вкладок
    if (tab) {
      currentTab = tab;
      box.querySelectorAll('[data-tab]').forEach(btn => btn.classList.toggle('on', btn.dataset.tab === tab));
      box.querySelectorAll('[id^="tab-"]').forEach(el => el.style.display = 'none');
      box.querySelector(`#tab-${tab}`).style.display = 'block';
      if (tab !== 'overview') call('stats'); // обновить данные
      return;
    }
    
    // Фильтр списка
    if (filter) {
      filterMode = filter;
      box.querySelectorAll('[data-filter]').forEach(btn => btn.classList.toggle('on', btn.dataset.filter === filter));
      draw(lastData); // перерисовать с фильтром
      return;
    }
    
    // Действия
    if (a === 'export') {
      exportCSV(lastData?.list || []);
      return;
    }
    
    if (a === 'paper') { // в боте HTML не нужен: переносы оставляем, теги убираем
      const n = NEWS[0];
      box.querySelector('#adm-text').value = ('📰 Заводской гудок, ' + n.date + '\n\n' + n.title + '\n\n' + n.text.replace(/<br\s*\/?>|<\/li>|<\/p>/g, '\n').replace(/<[^>]+>/g, '')).slice(0, 1000);
      return;
    }

    if (a === 'cast') {
      const t = box.querySelector('#adm-text');
      if (!t.value.trim()) return;
      if (!armed) { armed = true; b.innerHTML = '<b>Нажмите ещё раз: уйдёт всем</b>'; return; }
      armed = false; b.innerHTML = '<b>Отправить</b>';
      if (await call('cast', { text: t.value })) t.value = '';
      return;
    }
    
    if (a !== 'stats' && a !== 'stop') {
      // Скрыть/вернуть игрока
      if (b.dataset.id) {
        await call(a, { id: b.dataset.id });
      }
      return;
    }
    
    // Обновить/остановить
    await call(a);
  };

  // Клик по игроку — детали
  box.addEventListener('click', e => {
    const row = e.target.closest('[data-id]');
    if (row && !e.target.closest('button')) {
      const p = lastData?.list.find(x => String(x.id) === row.dataset.id);
      if (p) showPlayerDetails(p);
    }
  });

  // Поиск
  const searchInput = box.querySelector('#adm-search');
  if (searchInput) {
    searchInput.addEventListener('input', e => {
      searchQuery = e.target.value;
      draw(lastData);
    });
  }

  document.body.appendChild(box);
  call('stats');
}

let lastData = null;

// Переопределяем draw для сохранения данных
const originalDraw = draw;
draw = function(data) {
  lastData = data;
  originalDraw(data);
};