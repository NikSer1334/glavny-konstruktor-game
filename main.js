import { newEnterprise, advance, touch, act, choose, udo, jailBribe, ACT, ACT_ORDER, EVDEF, TICK_MS, AP_MAX, AP_TICKS, FAILS, VERSION, slot, spin, SPIN_TICKS, SPIN_MAX, temp, tempName, score, poverty, buffered, BUF_TICKS, APP_GATE, odds, drift, etaHours, mood, month, ep, fmt, fmtM, Q, BRANCHES, mods, nextGen, genCost, startResearch, takeContract, activeContracts, contractNeed, MAX_ACTIVE } from './engine.js';
import { initPlatform, buzz, loadSave, writeSave } from './platform.js';

const KEY = 'gk_tama_v1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pr = x => Math.round(x * 100);
let S, rec = { runs: 0, bestDays: 0, bestBuilt: 0 }, busy = false;
let me = { name: '', since: 0, total: 0, terms: 0 };
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const save = () => (countTerm(), writeSave(KEY, JSON.stringify({ v: VERSION, S, rec, me })));
const fmtAge = h => Math.floor(h / 24) + ' сут ' + Math.floor(h % 24) + ' ч';

// ---------- Конструктор: имя и профиль ----------
const RANKS = [[0, 'Инженер-конструктор'], [1, 'Ведущий конструктор'], [3, 'Зам. главного конструктора'], [8, 'Главный конструктор'], [20, 'Генеральный конструктор']];
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const careerBuilt = () => me.total + (S.recorded ? 0 : S.built);
const rank = () => RANKS.filter(r => careerBuilt() >= r[0]).pop()[1];
function countTerm() { if (S.jail && !S.jail.counted) { S.jail.counted = true; me.terms++; } }
// Окна лежат вне #app, чтобы перерисовка игры не стирала набранный текст.
function modal(html) {
  closeModal();
  const d = document.createElement('div'); d.className = 'ov'; d.id = 'modal';
  d.innerHTML = '<div class="md">' + html + '</div>'; document.body.appendChild(d);
}
function closeModal() { const d = document.getElementById('modal'); if (d) d.remove(); }
function askName() {
  modal('<h3>Как зовут конструктора?</h3><input id="nm" maxlength="24" placeholder="Имя и фамилия" autocomplete="off" value="' + esc(me.name) + '"><button class="ac" onclick="saveName()"><b>Принять должность</b></button>');
}
function saveName() {
  const v = document.getElementById('nm').value.trim().slice(0, 24);
  if (!v) { document.getElementById('nm').focus(); return; }
  me.name = v; me.since = me.since || Date.now(); save(); closeModal(); render();
}
Object.assign(window, { doSpin, toggleP, doPoor, go, askName, saveName, closeModal });

// ---------- Действия игрока ----------
function doAct(k) {
  if (busy || S.dead || S.ap < 1) return; buzz();
  if (k !== 'test') { if (act(S, k)) { save(); render(); } return; }
  busy = true; render(); let i = 0; const R = [...document.querySelectorAll('.reel')];
  const t = setInterval(() => { R.forEach(r => r.textContent = FAILS[Math.floor(Math.random() * FAILS.length)][0]); if (++i > 8) { clearInterval(t); busy = false; act(S, 'test'); save(); render(); } }, 80);
}
const doChoose = i => { if (busy) return; buzz(); if (choose(S, i)) { save(); render(); } };
const doUdo = () => { if (!busy && udo(S)) { save(); render(); } };
const doBribeOut = () => { if (!busy && jailBribe(S)) { save(); render(); } };
const doResearch = b => { if (!busy && startResearch(S, b)) { buzz(); save(); render(); } };
const doTake = id => { if (!busy && takeContract(S, id)) { buzz(); save(); render(); } };
const closeReport = () => { S.report = null; save(); render(); };
function restart() { if (!S.dead && !confirm('Предприятие живое. Закрыть его и начать новое?')) return; if (!S.recorded) me.total += S.built; S = newEnterprise(newSeed(), Date.now()); save(); render(); }
Object.assign(window, { doAct, doChoose, doUdo, doBribeOut, doResearch, doTake, closeReport, restart });

// ---------- Картинка предприятия ----------
function factory(S) {
  const q = Q(S), lit = Math.round(S.people / 100 * 6), p = Math.max(0, Math.min(100, S.proj.p));
  let h = '<svg class="fac' + (S.dead ? ' dead' : '') + '" viewBox="0 0 320 150" role="img" aria-label="Предприятие"><line class="ln" x1="0" y1="132" x2="320" y2="132"/>';
  h += '<path class="bld" d="M40 132V74L66 56V74L92 56V74L118 56V74L144 56V74L170 56V132Z"/><rect class="bld" x="176" y="30" width="12" height="102"/><rect class="bld" x="196" y="44" width="10" height="88"/>';
  for (let i = 0; i < 6; i++) h += '<rect class="' + (i < lit ? 'lit' : 'dk') + '" x="' + (52 + (i % 3) * 36) + '" y="' + (88 + Math.floor(i / 3) * 22) + '" width="24" height="14"/>';
  if (q > .4 && !S.dead) h += '<circle class="puff" cx="182" cy="26" r="6"/><circle class="puff p2" cx="182" cy="26" r="5"/><circle class="puff p3" cx="201" cy="40" r="5"/>';
  h += '<line class="ln" x1="55" y1="56" x2="55" y2="34"/><path class="flag' + (S.favor < 25 ? ' low' : '') + '" d="M55 34L77 40L55 46Z"/>';
  if (S.parts < 25) h += '<path class="crack" d="M120 132L124 118L116 108L124 96"/>';
  if (S.jail) for (let x = 44; x <= 168; x += 10) h += '<line class="bars" x1="' + x + '" y1="76" x2="' + x + '" y2="132"/>';
  if (S.ev && S.ev.id === 'check') h += '<text class="stamp" x="40" y="26" transform="rotate(-6 40 26)">ПРОВЕРКА</text>';
  h += '<path class="ghost" d="M226 112L300 112Q312 112 312 106Q312 100 300 100L252 100L236 86L228 86L238 100L226 100ZM262 104L286 122L274 122L252 104"/><g class="plane" pathLength="100"><path pathLength="100" style="stroke-dasharray:' + p + ' 100" d="M226 112L300 112Q312 112 312 106Q312 100 300 100L252 100L236 86L228 86L238 100L226 100Z"/><path pathLength="100" style="stroke-dasharray:' + clamp(p - 40, 0, 60) * 100 / 60 + ' 100" d="M262 104L286 122L274 122L252 104"/></g>';
  if (S.dead) h += '<path class="stamp" d="M30 20L290 130M290 20L30 130"/>';
  return h + '</svg>';
}

// ---------- Техника и контракты ----------
function techSection() {
  const m = mods(S), mo = month(S);
  let h = '<h2>Эволюция техники</h2><div class="weak">Отставание от эпохи: ' + m.obs + (m.obs ? ' (цена самолёта ×' + m.price.toFixed(2) + ')' : '') + '. Содержание техники: −' + (m.upkeep * 144).toFixed(1) + ' млрд в сутки. Зависимость от импорта: ' + Math.round(S.imp) + '%' + (ep(mo).sanc > 0 && S.imp > 30 ? ', под ограничениями это больно' : '') + '.</div>';
  BRANCHES.forEach((B, i) => {
    const cur = B.gens[S.tech[i]], nx = nextGen(S, i), here = S.research && S.research.b === i;
    h += '<div class="card"><div class="t"><b>' + B.n + '</b><span class="weak">поколение ' + S.tech[i] + ' из ' + (B.gens.length - 1) + '</span></div><div class="weak">Сейчас: ' + cur.n + (S.tech[i] ? ' (' + B.bonus + ')' : '') + '</div>';
    if (here) h += '<div class="bar"><i style="width:' + (100 - S.research.left / S.research.tot * 100) + '%"></i></div><div class="weak">Изучаем «' + B.gens[S.tech[i] + 1].n + '»: осталось около ' + Math.ceil(S.research.left / 6) + ' ч при полных силах, людей мало — дольше.</div>';
    else if (!nx) h += '<div class="weak">Вершина ветки.</div>';
    else if (nx.at > mo) h += '<div class="weak">«' + nx.n + '» откроется в ' + (1991 + Math.floor(nx.at / 12)) + ' году.</div>';
    else { const cost = genCost(S, nx); h += '<button class="ac alt" style="margin-top:6px" onclick="doResearch(' + i + ')"' + (busy || S.dead || S.ap < 1 || S.research || S.money < cost ? ' disabled' : '') + '><b>Изучить «' + nx.n + '»</b><span>−' + cost + ' млрд, около ' + Math.round(nx.T / 6) + ' ч. ' + B.bonus + '. Импорт ' + (nx.imp >= 0 ? '+' : '') + nx.imp + '.' + (S.research ? ' Сначала закончите другое изучение.' : '') + '</span></button>'; }
    h += '</div>';
  });
  return h;
}
function contractCard(c) {
  const need = contractNeed(S, c), full = activeContracts(S).length >= MAX_ACTIVE;
  const title = c.kind === 'sell' ? 'Поставка самолётов' : c.kind === 'aft' ? 'Сервис и запчасти' : 'Поставка узлов вам';
  let body;
  if (c.kind === 'sell') body = 'Поставить ' + c.n + ' самолёт(а): ' + c.per + ' млрд за каждый, аванс ' + c.adv + ' млрд. ' + (c.taken ? 'Осталось поставить ' + c.left + ', срок около ' + Math.ceil(c.dl / 6) + ' ч.' : 'Срок около ' + Math.round(c.dl / 6) + ' ч, за срыв штраф ' + c.pen + ' млрд.');
  else if (c.kind === 'aft') body = 'Раз в 6 часов отдаёте ' + c.q + ' узлов и получаете ' + c.pay + ' млрд. ' + (c.taken ? 'Осталось поставок: ' + c.left + (c.miss ? ', пропусков ' + c.miss + ' из 3' : '') + '.' : c.left + ' поставок. Три пропуска расторгают договор, штраф ' + c.pen + ' млрд.');
  else body = 'Раз в 6 часов привозят ' + c.q + ' узлов за ' + c.c + ' млрд. ' + (c.taken ? 'Осталось поставок: ' + c.left + (c.miss ? ', сорвано ' + c.miss : '') + '.' : c.left + ' поставок. Поставщик может сорвать отгрузку, особенно под ограничениями.');
  return '<div class="card"><div class="t"><b>' + title + ': ' + c.cust + '</b>' + (c.taken ? '<span class="tag">в работе</span>' : '<span class="weak">ещё ' + Math.ceil(c.ttl / 6) + ' ч</span>') + '</div><div class="weak">' + body + '</div>'
    + (c.taken ? '' : '<button class="ac alt" style="margin-top:6px" onclick="doTake(\'' + c.id + '\')"' + (busy || S.dead || S.ap < 1 || full || need ? ' disabled' : '') + '><b>Принять</b><span>' + (need || (full ? 'Уже ' + MAX_ACTIVE + ' контракта в работе.' : 'Стоит единицу внимания.')) + '</span></button>') + '</div>';
}
function contractsSection() {
  return '<h2>Контракты на поставку</h2><div class="weak">В работе ' + activeContracts(S).length + ' из ' + MAX_ACTIVE + '. Контракт работает, пока вас нет, но за срыв штрафует.</div>'
    + activeContracts(S).map(contractCard).join('') + S.contracts.filter(c => !c.taken).map(contractCard).join('');
}

// ---------- Экран ----------
function meter(name, v, max, key) {
  const w = clamp(v / max * 100, 0, 100), d = drift(S)[key], eta = key && d < 0 ? etaHours(v, d) : Infinity;
  return '<div class="gr"><span>' + name + '</span><div class="bar' + (w < 25 ? ' low' : '') + '"><i style="width:' + w + '%"></i></div><span>' + Math.round(v) + (eta < 30 ? '<small>~' + (eta < 1 ? '<1' : Math.round(eta)) + ' ч</small>' : '') + '</span></div>';
}
function statusBar() {
  const mo = month(S), e = ep(mo), eta = (v, key) => { const d = drift(S)[key], h = key && d < 0 ? etaHours(v, d) : Infinity; return h < 12 ? '<i>~' + (h < 1 ? '<1' : Math.round(h)) + ' ч</i>' : ''; };
  const c = (n, v, low, key) => '<div class="c' + (low ? ' low' : '') + '"><small>' + n + '</small><b>' + Math.round(v) + '</b><div class="bar"><i style="width:' + clamp(v, 0, 100) + '%"></i></div>' + eta(v, key) + '</div>';
  return '<div class="sb"><div class="r1"><button class="who" onclick="go(\'me\')"><b>' + esc(me.name || 'Без имени') + '</b><span>' + rank() + '</span></button>'
    + '<div class="cash' + (S.money < 20 ? ' low' : '') + '"><b>' + Math.round(S.money) + ' млрд</b><span>' + fmt(mo) + ', ' + e.n + '</span>' + eta(S.money, 'money') + '</div></div><div class="r2">'
    + c('Люди', S.people, S.people < 25, 'people') + c('Узлы', S.parts, S.parts < 25, 'parts') + c('Инстанции', S.favor, S.favor < 20, 'favor') + c('Аппетит', S.app, S.app > 70) + '</div></div>';
}
function planCard() {
  const s = score(S), T = temp(S), lvl = T < .9 ? 1 : T < 1.25 ? 2 : 3;
  const line = (n, v) => '<div class="pl"><span>' + n + '</span><b>' + v + '%</b><div class="bar"><i style="width:' + v + '%"></i></div></div>';
  const mins = (BUF_TICKS - S.t) * 10, app = month(S) < 12 ? 'Проверяющим пока не до вас (до 1992).' : S.app < APP_GATE ? 'Вас не замечают (порог ' + APP_GATE + ').' : 'Вас заметили: возможны проверки.';
  return (buffered(S) ? '<div class="card buf"><b>Старый запас ещё держит</b><span class="weak">' + Math.floor(mins / 60) + ' ч ' + mins % 60 + ' мин: деньги не уйдут в минус, доверие не ниже 30</span></div>' : '')
    + '<div class="card plan"><div class="ring" style="--p:' + s.progress + '"><b>' + s.progress + '</b><small>прогресс</small></div><div>' + line('Выживаемость', s.sv) + line('Эффективность', s.eff) + '</div></div>'
    + '<div class="card t' + lvl + '"><div class="t"><b class="temp">' + '●'.repeat(lvl) + '○'.repeat(3 - lvl) + ' ' + tempName(T) + '</b><span class="weak">температура ' + T.toFixed(1) + '</span></div><div class="weak">' + app + '</div>'
    + (month(S) >= 12 ? '<button class="nw" onclick="doPoor()"' + (S.ap < 1 || S.dead ? ' disabled' : '') + '>Показать бедность: аппетит −10, инстанции −6, 1 внимание</button>' : '') + '</div>';
}
function doPoor() { advance(S, Date.now()); if (poverty(S)) buzz(); touch(S, Date.now()); save(); render(); }
function slotSection() {
  const b = slot(S), mins = (SPIN_TICKS - (S.t - S.spinT)) * 10;
  return '<div class="cab"><h2>Ёбаный рандом</h2><div class="sub2">побеждают простейшие</div>'
    + '<div class="rl">' + S.reels.map(r => '<div class="reel">' + r + '</div>').join('') + '</div>'
    + '<button class="lever" onclick="doSpin()"' + (busy || S.dead || S.spins < 1 ? ' disabled' : '') + '>Дёргать: лётные испытания! −' + Math.round(3 * ep(month(S)).cost) + ' млрд</button>'
    + '<div class="sub2">Накоплено прокрутов: <b>' + S.spins + '</b> из ' + SPIN_MAX + '. ' + (S.spins >= SPIN_MAX ? 'Запас полон, новые сгорают.' : 'Следующий через ' + Math.floor(mins / 60) + ' ч ' + mins % 60 + ' мин.') + '</div></div>'
    + '<div class="card"><div class="t"><b>Испытательный борт №' + b.no + '</b><span class="weak">' + S.proj.n + '</span></div><div class="weak">Полётов: ' + b.flights + '. Ресурс борта: ' + b.hull + '%</div><div class="bar"><i style="width:' + b.hull + '%"></i></div></div>'
    + '<h2>Полётный лист</h2>' + (b.log.length ? b.log.map(l => '<div class="card row"><span>Борт №' + l[0] + ', полёт ' + l[1] + '</span><b>' + l[2] + '</b></div>').join('') : '<div class="weak">Борт ещё не летал.</div>');
}
function doSpin() {
  if (busy) return; advance(S, Date.now()); if (!spin(S)) return render();
  touch(S, Date.now()); save(); buzz('medium');
  const res = S.reels; busy = true; render(); let i = 0;
  const id = setInterval(() => {
    document.querySelectorAll('.reel').forEach(r => { r.textContent = FAILS[Math.floor(Math.random() * FAILS.length)][0]; });
    if (++i > 14) { clearInterval(id); busy = false; S.reels = res; render(); }
  }, 80);
}
const PARAMS = [
  ['Деньги', 0, 'Тратятся на действия и сами утекают на содержание. Приходят за сданные самолёты, контракты и халтуру. Долг больше 80 млрд означает банкротство.'],
  ['Люди', 1, 'Коллектив постепенно расходится. Стройка идёт по самому слабому звену, при нуле людей КБ закрывается.'],
  ['Узлы', 2, 'Запас комплектующих. Расходуется на производство и контракты. Мало узлов: самолёт строится медленно.'],
  ['Инстанции', 3, 'Доверие начальства. Если держится на нуле 12 часов, предприятие закрывают.'],
  ['Аппетит', 4, 'Насколько вы заметны. Растёт от сданных бортов и испытаний. С 1992 года при 25 и выше приходят проверки.'],
  ['Температура', 5, 'Хаос эпохи. Чем выше, тем чаще события и злее барабан. Управлять ею нельзя.'],
  ['Выживаемость', 6, 'Очки за прожитые месяцы, самолёты, контракты и проверки в процентах от плана эпохи. Награды со временем мельчают.'],
  ['Эффективность', 7, '30% запасы, 30% сданные борта против потерянных, 20% проверки, решённые «козлом отпущения», 20% независимость от импорта.'],
  ['Импорт', 8, 'Доля зависимости техники от импорта. Чем выше, тем чаще красные отказы.']
];
const opened = new Set();
function toggleP(i, on) { on ? opened.add(i) : opened.delete(i); }
function paramSection() {
  const H = S.hist || [], s = score(S), now = [S.money, S.people, S.parts, S.favor, S.app, temp(S) * 10, s.sv, s.eff, S.imp];
  return '<h2>Параметры и их история</h2>' + PARAMS.map(([n, i, d]) => {
    const k = i === 5 ? .1 : 1, v = H.map(h => h[i]).concat(Math.round(now[i])), max = Math.max(1, ...v), diff = v.length > 1 ? (v[v.length - 1] - v[v.length - 2]) * k : 0;
    const f = x => i === 5 ? (x * k).toFixed(1) : x;
    return '<details class="card" ' + (opened.has(i) ? 'open ' : '') + 'ontoggle="toggleP(' + i + ',this.open)"><summary><b>' + n + ': ' + f(v[v.length - 1]) + '</b><span class="spark">' + v.map(x => '<i style="height:' + Math.max(8, x / max * 100) + '%"></i>').join('') + '</span></summary><div>' + d + '</div>'
      + '<div class="weak">С прошлой отметки: ' + (diff > 0 ? '+' : '') + (i === 5 ? diff.toFixed(1) : diff) + '. По месяцам: ' + v.map(f).join(' → ') + '</div></details>';
  }).join('');
}
function profileSection() {
  const row = (k, v) => '<div class="card row"><span class="weak">' + k + '</span><b>' + v + '</b></div>';
  const next = RANKS.find(r => careerBuilt() < r[0]);
  return '<h2>' + esc(me.name || 'Без имени') + '</h2><div class="weak">' + rank() + (next ? '. До звания «' + next[1] + '» самолётов: ' + (next[0] - careerBuilt()) : '') + '</div>'
    + row('В профессии с', me.since ? new Date(me.since).toLocaleDateString('ru-RU') : '—') + row('Сдано за карьеру', careerBuilt()) + row('Возраст предприятия', fmtAge(S.t / 6))
    + row('Поколений техники', S.tech.reduce((a, b) => a + b, 0)) + row('Крахов', rec.runs) + row('Лучший срок', rec.bestDays.toFixed(1) + ' сут') + row('Сроков под стражей', me.terms)
    + '<button class="nw" onclick="askName()">Изменить имя</button><br><button class="nw" onclick="restart()">Начать новое предприятие</button>';
}
const TABS = [['home', '🏭', 'Завод'], ['slot', '🎰', 'Слот'], ['tech', '🛠', 'Техника'], ['deals', '🤝', 'Контракты'], ['log', '📋', 'Сводка']];
let tab = 'home';
function go(t) { tab = t; render(); window.scrollTo(0, 0); }
const navBar = () => '<nav>' + TABS.map(t => '<button class="' + (tab === t[0] ? 'on' : '') + '" onclick="go(\'' + t[0] + '\')"><span>' + t[1] + '</span>' + t[2] + (t[0] === 'home' && (S.ev || S.jail) ? '<em>!</em>' : '') + '</button>').join('') + '</nav>';
function render() {
  const now = Date.now(), o = odds(S), e = ep(month(S)), locked = busy || S.dead || S.ap < 1;
  let h = planCard();
  h += '<div class="card"><div class="t"><span class="mood">' + mood(S) + '</span><span class="weak">' + S.proj.n + ', ' + S.proj.kb + ': ' + Math.floor(S.proj.p) + '%</span></div>' + factory(S) + '<div class="bar"><i style="width:' + S.proj.p + '%"></i></div></div>';
  if (S.ev) {
    const d = EVDEF[S.ev.id];
    h += '<div class="card alert"><div class="t"><b>' + d.t + '</b><span class="weak">осталось <span id="evt">…</span></span></div><div>' + d.d + '</div>'
      + d.ch.map((c, i) => '<button class="ac' + (i === d.ch.length - 1 && S.ev.id === 'check' ? ' warn' : ' alt') + '" style="margin-top:6px" onclick="doChoose(' + i + ')"' + (busy || !c.need(S) ? ' disabled' : '') + '><b>' + c.l + '</b><span>' + c.s + '</span></button>').join('') + '</div>';
  }
  if (S.jail) {
    const j = S.jail, canUdo = (j.tot - j.left) * j.thr >= j.tot && !j.tried;
    h += '<div class="card alert"><div class="t"><b>Под стражей</b><span class="weak">осталось около ' + Math.ceil(j.left / 6) + ' ч</span></div><div class="weak">' + j.a + '. Срок ' + fmtM(j.months) + ' (это ' + j.months + ' ч реального времени).</div>'
      + '<button class="ac alt" style="margin-top:6px" onclick="doUdo()"' + (locked || !canUdo ? ' disabled' : '') + '><b>Прошение об УДО, −10 млрд</b><span>' + (canUdo ? 'Шанс выше при доверии инстанций.' : 'Рассматривают после отбытия 1/' + j.thr + ' срока.') + '</span></button>'
      + '<button class="ac alt" style="margin-top:6px" onclick="doBribeOut()"' + (locked ? ' disabled' : '') + '><b>Взятка за выход, −40 млрд</b><span>Шанс 35%. Не сработает: срок +12 месяцев.</span></button></div>';
  }
  h += '<div class="ap"><b>Внимание</b>' + Array.from({ length: AP_MAX }, (_, i) => '<span class="d' + (i < Math.floor(S.ap) ? ' on' : '') + '"></span>').join('') + '<span class="weak">' + (S.ap < AP_MAX ? 'следующее через <span id="apt">…</span>' : 'полное') + '</span></div>';
  h += '<div class="acts">' + ACT_ORDER.filter(k => k !== 'test').map(k => { const a = ACT[k], cost = Math.round(a.c * e.cost); return '<button class="ac" onclick="doAct(\'' + k + '\')"' + (locked || (k === 'gig' && S.jail) ? ' disabled' : '') + '><b>' + a.t + '</b><span>' + (cost ? '−' + cost + ' млрд. ' : '') + a.d + '</span></button>'; }).join('') + '</div>';
  h += '<div class="weak" style="margin-top:6px">Шансы любого действия: повезло ' + pr(o.g) + '%, плохо ' + pr(o.b) + '%, абсурд ' + pr(o.a) + '%. Температура рандома ' + e.t.toFixed(1) + '.</div>';
  if (tab !== 'home') h = tab === 'slot' ? slotSection() : tab === 'log' ? paramSection() : tab === 'tech' ? techSection() : tab === 'deals' ? contractsSection() : tab === 'me' ? profileSection() : '';
  if (tab === 'log') h += '<h2>Журнал</h2><ul class="log">' + S.log.map(l => '<li>' + l + '</li>').join('') + '</ul>';
  h += '<details><summary>Как это работает</summary><p>Предприятие живёт само: один игровой месяц равен реальному часу. Деньги, люди, узлы и доверие инстанций убывают всё время, а со временем убывают быстрее. Внимание копится по единице в полчаса, до пяти. Каждое действие чинит одно и ломает другое. Когда вас нет, решения принимаются без вас и обычно хуже. Раздел «Эволюция техники» даёт постоянные плюсы, но требует содержания, а в новых поколениях прячется зависимость от импорта, которая ударит при ограничениях. Если не развиваться, техника отстанет от эпохи. «Контракты» заменяют внимание обязательствами: они работают без вас, но штрафуют за срыв. Побеждать нечем: вопрос в том, как долго продержитесь.</p></details>';
  if (S.report && !S.dead) {
    const r = S.report, d = r.d, f = v => (v >= 0 ? '+' : '') + Math.round(v);
    h += '<div class="ov"><div class="md"><h3>Пока вас не было</h3><p>Прошло около ' + Math.round(r.ticks / 6) + ' ч' + (r.skipped ? ' (ещё ' + Math.round(r.skipped / 6) + ' ч пропущено, время не считалось)' : '') + '. Итог: деньги ' + f(d.money) + ', люди ' + f(d.people) + ', узлы ' + f(d.parts) + ', инстанции ' + f(d.favor) + (d.built ? ', сдано самолётов ' + d.built : '') + '.</p>' + (r.lines.length ? '<ul>' + r.lines.map(l => '<li>' + l + '</li>').join('') + '</ul>' : '') + '<button class="ac" onclick="closeReport()"><b>Понятно</b></button></div></div>';
  }
  if (S.dead) h += '<div class="ov"><div class="md bad"><h3>Предприятие закрыто</h3><p>' + S.dead.text + '</p><p>Прожило ' + fmtAge(S.dead.t / 6) + ', дошло до ' + fmt(Math.floor(S.dead.t / 6)) + ', сдано самолётов: ' + S.built + ', больше всего денег было ' + Math.round(S.peak) + ' млрд.</p><p class="weak">Вечный дефицит не победить, но можно продержаться дольше. Рекорд: ' + rec.bestDays.toFixed(1) + ' сут.</p><button class="ac" onclick="restart()"><b>Начать новое предприятие</b></button></div></div>';
  document.getElementById('app').innerHTML = statusBar() + h + navBar(); timers(now);
}
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function timers(now) {
  const left = TICK_MS - (now - S.tickAt), a = document.getElementById('apt'), v = document.getElementById('evt');
  if (a) a.textContent = mmss((AP_TICKS - (S.t % AP_TICKS) - 1) * TICK_MS + left);
  if (v && S.ev) v.textContent = mmss((S.ev.ttl - 1) * TICK_MS + left);
}
function noteDeath() { if (S.dead && !S.recorded) { S.recorded = true; me.total += S.built; const d = S.t / 144; rec.runs++; rec.bestDays = Math.max(rec.bestDays, d); rec.bestBuilt = Math.max(rec.bestBuilt, S.built); save(); render(); } }

// Сначала догоняем время (по прежнему «присутствию»), и только потом отмечаем, что игрок рядом.
function loop() {
  const now = Date.now(), n = advance(S, now);
  if (document.visibilityState !== 'hidden') touch(S, now);
  if (n) { buzz('light'); save(); render(); noteDeath(); } else timers(now);
}

await initPlatform();
const raw = await loadSave(KEY);
try { const o = JSON.parse(raw); if (o && o.v === VERSION && o.S) { S = o.S; rec = o.rec || rec; me = Object.assign(me, o.me); } } catch (e) {}
if (!S) S = newEnterprise(newSeed(), Date.now());
advance(S, Date.now()); noteDeath(); save(); render();
if (!me.name) askName();
setInterval(loop, 1000);
document.addEventListener('visibilitychange', loop);
