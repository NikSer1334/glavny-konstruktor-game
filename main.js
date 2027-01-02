import { newEnterprise, advance, touch, act, choose, udo, udoWait, jailBribe, ACT, ACT_ORDER, evTime, EVDEF, TICK_MS, AP_MAX, AP_TICKS, FAILS, VERSION, isNight, etaHours as eta_, wall, setNight, nightStart, cancelContract, cancelFine, promo, contractState, DEV, devOpen, startStage, closeDev, canRepair, repairCost, repairBoard, FLIGHTS, FLIGHT_H, PROG_H, REFUND_H, certified, boardReady, buildCost, buildBoard, freeBoard, boards, boardLimit, pickBoard, BOARD_STEP, BOARD_MAX, testFlight, fieldRisk, flightCost, slot, spin, SPIN_TICKS, SPIN_MAX, temp, tempName, score, poverty, buffered, BUF_TICKS, APP_GATE, odds, drift, etaHours, mood, month, ep, fmt, fmtM, Q, BRANCHES, mods, nextGen, genCost, startResearch, takeContract, activeContracts, contractNeed, LIMIT } from './engine.js';
import { NEWS, RULES, BOT, SERVER } from './news.js';
import { askWrite, tgName, getInitData, tgUser, startParam, share, initPlatform, buzz, loadSave, writeSave } from './platform.js';
import { loadFailed, openRecovery } from './platform.js';
import { openAdmin } from './admin.js';

const KEY = 'gk_tama_v1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pr = x => Math.round(x * 100);

// Извинительный бонус: до 23:00 МСК 31 декабря 2026 (= 20:00 UTC)
const APOLOGY_CUTOFF = Date.UTC(2026, 11, 31, 20, 0, 0);

let S, rec = { runs: 0, bestDays: 0, bestBuilt: 0 }, busy = false;
let me = { name: '', since: 0, total: 0, terms: 0 };
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const save = () => (countTerm(), writeSave(KEY, JSON.stringify({ v: VERSION, S, rec, me })), syncNotes());
const fmtAge = h => Math.floor(h / 24) + ' сут ' + Math.floor(h % 24) + ' ч';

// ---------- Конструктор: имя и профиль ----------
const RANKS = [[0, 'Инженер-конструктор'], [1, 'Ведущий конструктор'], [3, 'Зам. главного конструктора'], [8, 'Главный конструктор'], [20, 'Генеральный конструктор']];
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const careerBuilt = () => me.total + (S.recorded ? 0 : S.built);
const rank = () => RANKS.filter(r => careerBuilt() >= r[0]).pop()[1];
function countTerm() { if (S.jail && !S.jail.counted) { S.jail.counted = true; me.terms++; } }

function modal(html) {
    closeModal();
    const d = document.createElement('div'); d.className = 'ov'; d.id = 'modal';
    d.innerHTML = '<div class="md">' + html + '</div>'; document.body.appendChild(d);
}
function closeModal() { const d = document.getElementById('modal'); if (d) d.remove(); }

function askName() {
    modal('<h3>Как зовут конструктора?</h3><input id="nm" maxlength="33" placeholder="Имя и фамилия" autocomplete="off" value="' + esc(me.name) + '"><button class="ac" onclick="saveName()"><b>Принять должность</b></button>');
}
function saveName() {
    const v = document.getElementById('nm').value.trim().slice(0, 33);
    if (!v) { document.getElementById('nm').focus(); return; }
    me.name = v; me.since = me.since || Date.now(); save(); closeModal(); render(); loadTop(); giftNY();
    if (window.afterName) { modal(window.afterName); window.afterName = null; }
}

Object.assign(window, { recover: () => openRecovery(KEY), doRepair, setDevName, doStage, doCloseDev, setTheme, doPick, doBuild, setMe, showParam, logSort, logFilter, setPref, openAdmin, doTest, doNotify, invite, doNight, openContract, doCancel, openBoard, setPage, doFlight, doSpin, toggleP, doPoor, go, askName, saveName, closeModal });

// ---------- Действия игрока ----------
function doAct(k) {
    if (busy || S.dead || S.ap < 1) return; buzz();
    if (k !== 'test') { if (act(S, k)) { save(); render(); } return; }
    busy = true; render(); let i = 0; const R = [...document.querySelectorAll('.reel')];
    const t = setInterval(() => { R.forEach(r => { r.textContent = FAILS[Math.floor(Math.random() * FAILS.length)][0]; }); if (++i > 8) { clearInterval(t); busy = false; act(S, 'test'); save(); render(); } }, 80);
}
const doChoose = i => { if (busy) return; buzz(); if (choose(S, i)) { save(); render(); } };
const doUdo = () => { if (!busy && udo(S)) { save(); render(); } };
const doBribeOut = () => { if (!busy && jailBribe(S)) { save(); render(); } };
const doResearch = b => { if (!busy && startResearch(S, b)) { buzz(); save(); render(); } };
const doTake = id => { if (!busy && takeContract(S, id)) { buzz(); save(); render(); } };
const closeReport = () => { S.report = null; save(); render(); };
function restart() { if (!S.dead && !confirm('Предприятие живое. Закрыть его и начать новое?')) return; if (!S.recorded) me.total += S.built; const ns = nightStart(S, Date.now()); S = newEnterprise(newSeed(), Date.now()); S.ns = ns; save(); render(); }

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
const PARTS = [
    ['Дюралюминий, клёпаная конструкция', 'Новые сплавы, крупные фрезерованные панели', 'Крыло из углепластика', 'Свои волокно и связующее для крыла'],
    ['ТРДД Д-30КУ (Ту-154М, Ил-62М), ПС-90А (Ил-96, Ту-204)', 'Доработанный ПС-90А2: надёжнее, проще в обслуживании', 'ПД-14 для МС-21', 'ПД-8 для SJ-100, ПД-35 большой тяги (в разработке)'],
    ['Стрелочные приборы, пульт бортинженера', 'Дисплеи вместо «будильников», экипаж без бортинженера', 'Общие вычислители и сеть вместо отдельных блоков', 'Свои вычислители, дисплеи и программы'],
    ['Плазы, шаблоны, деревянные макеты', 'Фрезеровка по программе', '3D-модель и виртуальные испытания', 'Роботы сверлят и клепают']
];
const year = at => 1991 + Math.floor(at / 12);

function ribbon() {
    const mo = month(S), x = at => 86 + Math.min(1, at / 432) * 264;
    let g = [1991, 1998, 2008, 2014, 2022].map(y => '<text x="' + x((y - 1991) * 12) + '" y="10">' + y + '</text>').join('');
    BRANCHES.forEach((B, i) => {
        const y = 30 + i * 24;
        g += '<text class="n" x="0" y="' + (y + 4) + '">' + B.n.split(' ')[0] + '</text><path d="M86 ' + y + 'H350"/>'
        + B.gens.map((q, k) => '<circle class="' + (k <= S.tech[i] ? 'got' : q.at <= mo ? 'open' : '') + '" cx="' + x(q.at) + '" cy="' + y + '" r="6"/>').join('');
    });
    return '<div class="card"><svg class="ribbon" viewBox="0 0 360 112">' + g + '<path class="now" d="M' + x(mo) + ' 16V112"/></svg><div class="weak">Закрашено: освоено. Жёлтое: доступно. Пустое: ещё не время. Красная черта: сегодня.</div></div>';
}

function techSection() {
    const m = mods(S), mo = month(S);
    let h = '<h2>Лента времени</h2>' + ribbon() + '<div class="weak">Отставание от эпохи: ' + m.obs + '. Содержание: −' + (m.upkeep * 144).toFixed(1) + ' млрд в сутки. Импорт: ' + Math.round(S.imp) + '%.</div>';
    BRANCHES.forEach((B, i) => {
        h += '<h2>' + B.n + '</h2><div class="weak">Каждое поколение: ' + B.bonus + '</div><div class="chain">';
        B.gens.forEach((g, k) => {
            const got = k <= S.tech[i], next = k === S.tech[i] + 1, here = next && S.research && S.research.b === i;
            h += '<div class="card node' + (got ? ' got' : '') + '"><div class="t"><b>' + g.n + '</b><span class="weak">' + year(g.at) + '</span></div><div class="weak">' + PARTS[i][k] + '</div>'
            + (k ? '<div class="price">' + g.cost + ' млрд в базовых ценах · ' + Math.round(g.T / 6) + ' ч · импорт ' + (g.imp > 0 ? '+' : '') + g.imp + '</div>' : '');
            if (here) h += '<div class="bar"><i style="width:' + (100 - S.research.left / S.research.tot * 100) + '%"></i></div><div class="weak">Изучаем: ещё около ' + Math.ceil(S.research.left / 6) + ' ч</div>';
            else if (next && g.at <= mo) { const cost = genCost(S, g); h += '<button class="ac alt" onclick="doResearch(' + i + ')"' + (busy || S.dead || S.ap < 1 || S.research || S.money < cost ? ' disabled' : '') + '><b>Перейти: −' + cost + ' млрд</b></button>'; }
            else h += '<div class="weak">' + (got ? '✓ освоено' : g.at > mo ? '🔒 с ' + year(g.at) + ' года' : 'сначала предыдущее поколение') + '</div>';
            h += '</div>';
        });
        h += '</div>';
    });
    return h;
}

function contractText(c) {
    let body;
    if (c.kind === 'mod') body = 'Узлов при старте: ' + c.q + ', оплата по готовности ' + c.pay + ' млрд. ' + (c.taken ? 'Работы около ' + Math.ceil(c.work / 6) + ' ч, до срока ' + Math.ceil(c.dl / 6) + ' ч.' : 'Работы от ' + Math.ceil(c.work / 6) + ' ч, за срыв штраф ' + c.pen + ' млрд.');
    else if (c.kind === 'sell') body = 'Поставить ' + c.n + ' самолёт(а): ' + c.per + ' млрд за каждый, аванс ' + c.adv + ' млрд. ' + (c.taken ? 'Осталось поставить ' + c.left + ', срок около ' + Math.ceil(c.dl / 6) + ' ч.' : 'Срок около ' + Math.round(c.dl / 6) + ' ч, за срыв штраф ' + c.pen + ' млрд.');
    else if (c.kind === 'aft') body = 'Раз в 6 часов отдаёте ' + c.q + ' узлов и получаете ' + c.pay + ' млрд. ' + (c.taken ? 'Осталось поставок: ' + c.left + (c.miss ? ', пропусков ' + c.miss + ' из 3' : '') + '.' : c.left + ' поставок. Три пропуска расторгают договор, штраф ' + c.pen + ' млрд.');
    else body = 'Раз в 6 часов привозят ' + c.q + ' узлов за ' + c.c + ' млрд. ' + (c.taken ? 'Осталось поставок: ' + c.left + (c.miss ? ', сорвано ' + c.miss : '') + '.' : c.left + ' поставок. Поставщик может сорвать отгрузку, особенно под ограничениями.');
    return body;
}

function progressLine(c) {
  if (!c.taken || (c.kind !== 'sell' && c.kind !== 'mod')) return '';
  const s = contractState(S, c), need = Math.ceil(s.need / 6), left = Math.ceil(c.dl / 6);
  return '<div class="bar"><i style="width:' + Math.round(s.pct) + '%"></i></div><div class="weak">Готово ' + Math.round(s.pct) + '%. '
    + (c.dl <= 0 ? '<b>Опоздание ' + Math.ceil(-c.dl / 6) + ' ч, штрафы растут.</b>' : 'Работы ещё около ' + need + ' ч, до срока ' + left + ' ч: ' + (s.need <= c.dl ? 'успеваете.' : '<b>не успеваете.</b>')) + '</div>';
}
function calCard() {
  const y = 'Часть проверок приходит внезапно. Снизите аппетит, и график перепишут.';
  if (!S.cal || !S.cal.length) return '';
  return '<div class="card"><b>🗓 Календарь проверок</b>' + S.cal.map(t => '<div>Плановая через ~' + Math.max(1, Math.ceil((t - (S.w == null ? S.t : S.w)) / 6)) + ' ч</div>').join('') + '<div class="weak">' + y + '</div></div>';
}
function contractCard(c) {
    const need = contractNeed(S, c), full = activeContracts(S).filter(x => x.kind === c.kind).length >= LIMIT[c.kind];
    const title = c.kind === 'mod' ? 'Модернизация борта' : c.kind === 'sell' ? 'Поставка самолётов' : c.kind === 'aft' ? 'Сервис и запчасти' : 'Поставка узлов вам';
    const body = contractText(c);
    return '<div class="card"><div class="t"><b>' + title + ': ' + c.cust + '</b>' + (c.taken ? '<span class="tag">в работе</span>' : '<span class="weak">ещё ' + Math.ceil(c.ttl / 6) + ' ч</span>') + '</div><div class="weak">' + body + '</div>' + progressLine(c) + '<button class="nw" onclick="openContract(\'' + c.id + '\')">Подробнее' + (c.taken ? ' и отказ' : '') + '</button>'
    + (c.taken ? '' : '<button class="ac alt" style="margin-top:6px" onclick="doTake(\'' + c.id + '\')"' + (busy || S.dead || S.ap < 1 || full || need ? ' disabled' : '') + '><b>Принять</b><span>' + (need || (full ? 'Лимит по этому виду выбран.' : 'Стоит единицу внимания.')) + '</span></button>') + '</div>';
}

const KINDS = [['buy', 'Комплектующие на завод'], ['sell', 'Поставка техники'], ['mod', 'Модернизация'], ['aft', 'Послепродажное обслуживание']];
function contractsSection() {
    return '<h2>Контракты</h2><div class="weak">Работают, пока вас нет, за срыв штрафуют. Новые предложения появляются раз в час.</div>' + KINDS.map(([k, n]) => {
        const list = S.contracts.filter(c => c.kind === k).sort((a, b) => b.taken - a.taken);
        return '<h2>' + n + ' · ' + list.filter(c => c.taken).length + '/' + LIMIT[k] + '</h2>' + (list.map(contractCard).join('') || '<div class="weak">Предложений пока нет.</div>');
    }).join('');
}

// ---------- Экран ----------
function meter(name, v, max, key) {
    const w = clamp(v / max * 100, 0, 100), d = drift(S)[key], eta = key && d < 0 ? etaHours(v, d) : Infinity;
    return '<div class="gr"><span>' + name + '</span><div class="bar' + (w < 25 ? ' low' : '') + '"><i style="width:' + w + '%"></i></div><span>' + Math.round(v) + (eta < 30 ? '<small>~' + (eta < 1 ? '<1' : Math.round(eta)) + ' ч</small>' : '') + '</span></div>';
}

function statusBar() {
    const mo = month(S), e = ep(mo), eta = (v, key) => { const d = drift(S)[key], h = key && d < 0 ? etaHours(v, d) : Infinity; return h < 12 ? '<i>~' + (h < 1 ? '<1' : Math.round(h)) + ' ч</i>' : ''; };
    const c = (i, n, v, low, key) => '<div class="c' + (low ? ' low' : '') + '" role="button" onclick="showParam(' + i + ')"><small>' + n + '</small><b>' + Math.round(v) + '</b><div class="bar"><i style="width:' + clamp(v, 0, 100) + '%"></i></div>' + eta(v, key) + '</div>';
    return '<div class="sb"><div class="r1"><button class="who" onclick="go(\'me\')"><b>' + esc(me.name || 'Без имени') + '</b><span>' + rank() + '</span></button>'
    + '<div class="cash' + (S.money < 20 ? ' low' : '') + '" role="button" onclick="showParam(0)"><b>' + Math.round(S.money) + ' млрд</b><span>' + fmt(mo) + ', ' + e.n + '</span>' + eta(S.money, 'money') + '</div></div><div class="r2">'
    + c(1, 'Люди', S.people, S.people < 25, 'people') + c(2, 'Узлы', S.parts, S.parts < 25, 'parts') + c(3, 'Инстанции', S.favor, S.favor < 20, 'favor') + c(4, 'Аппетит', S.app, S.app > 70) + '</div></div>';
}

function planCard() {
    const s = score(S), T = temp(S), lvl = T < .9 ? 1 : T < 1.25 ? 2 : 3;
    const line = (n, v) => '<div class="pl"><span>' + n + '</span><b>' + v + '%</b><div class="bar"><i style="width:' + v + '%"></i></div></div>';
    const mins = (BUF_TICKS - S.t) * 10, app = month(S) < 12 ? 'Проверяющим пока не до вас (до 1992).' : S.app < APP_GATE ? 'Вас не замечают (порог ' + APP_GATE + ').' : 'Вас заметили: возможны проверки.';
    return (buffered(S) ? '<div class="card buf"><b>Старый запас ещё держит</b><span class="weak">' + Math.floor(mins / 60) + ' ч ' + mins % 60 + ' мин: деньги не уйдут в минус, доверие не ниже 30</span></div>' : '')
    + '<div class="card plan"><div class="ring" style="--p:' + s.progress + '"><b>' + s.progress + '</b><small>прогресс</small></div><div>' + line('Выживаемость', s.sv) + line('Эффективность', s.eff) + '</div></div>'
    + '<div class="card t' + lvl + '"><div class="t"><b class="temp">' + '●'.repeat(lvl) + '○'.repeat(3 - lvl) + ' ' + tempName(T) + '</b><span class="weak">температура ' + T.toFixed(1) + '</span></div><div class="weak">' + app + '</div>'
    + (month(S) >= 12 ? '<button class="ac warn" style="margin-top:8px;padding:12px;text-align:center;border:3px solid var(--ink)" onclick="doPoor()"' + (S.ap < 1 || S.dead ? ' disabled' : '') + '><b>🥫 ПОКАЗАТЬ БЕДНОСТЬ</b><span>Аппетит −10, инстанции −6, 1 внимание</span></button>' : '') + '</div>';
}

function doPoor() {
    advance(S, Date.now());
    const app = Math.round(S.app), ok = poverty(S);
    if (ok) buzz();
    touch(S, Date.now()); save(); render();
    modal('<h3>' + (ok ? 'Бедность показана' : 'Сейчас не получится') + '</h3><p>' + (ok ? 'Аппетит ' + app + ' → ' + Math.round(S.app) + ', инстанции −6, внимание −1.'
    : S.off ? 'Заводские выходные: смотреть на вашу бедность некому.' : S.ap < 1 ? 'Нет единиц внимания.' : 'Аппетит и так на нуле, снижать нечего.') + '</p><button class="ac" onclick="closeModal()"><b>Понятно</b></button>');
}

// ---------- Журнал ----------
let logOld = false, logKind = 0;
const JOURNAL = [['все события'], ['самолёты и полёты', /самол|борт|пол[её]т|поле/i], ['контракты', /контракт/i], ['проверки и вызовы', /провер|зовут|срок|взят|козл/i], ['деньги и премии', /млрд|преми/i]];
function logSort(v) { logOld = !!v; render(); }
function logFilter(v) { logKind = Number(v); render(); }
function logSection() {
    const re = JOURNAL[logKind][1], list = S.log.filter(l => !re || re.test(l));
    if (logOld) list.reverse();
    return '<h2>Журнал</h2><div class="sw"><button class="' + (logOld ? '' : 'on') + '" onclick="logSort(0)">Сначала новые</button><button class="' + (logOld ? 'on' : '') + '" onclick="logSort(1)">Сначала старые</button></div>'
    + '<div class="card"><select onchange="logFilter(this.value)">' + JOURNAL.map(([n], i) => '<option value="' + i + '"' + (i === logKind ? ' selected' : '') + '>' + n + '</option>').join('') + '</select><span class="weak">записей: ' + list.length + '</span></div>'
    + '<ul class="log">' + list.map(l => '<li>' + l + '</li>').join('') + '</ul>';
}

function slotSection() {
    const b = slot(S), mins = (SPIN_TICKS - (wall(S) - S.spinT)) * 10;
    return '<div class="cab"><h2>Ёбаный рандом</h2><div class="sub2">побеждают простейшие</div>'
    + '<div class="rl">' + S.reels.map(r => '<div class="reel">' + r + '</div>').join('') + '</div>'
    + '<button class="lever" onclick="doSpin()"' + (busy || S.dead || S.spins < 1 || certified(S) || !boardReady(S) ? ' disabled' : '') + '>Дёргать: лётные испытания! Бесплатно</button>'
    + '<div class="sub2">Накоплено прокрутов: <b>' + S.spins + '</b> из ' + SPIN_MAX + '. ' + (S.spins >= SPIN_MAX ? 'Запас полон, новые сгорают.' : 'Следующий через ' + Math.floor(mins / 60) + ' ч ' + mins % 60 + ' мин.') + '</div></div>'
    + boardCard(b)
    + '<h2>Полётный лист</h2>' + (b.log.length ? b.log.map(l => '<div class="card row"><span>Борт №' + l[0] + ', полёт ' + l[1] + '</span><b>' + l[2] + '</b></div>').join('') : '<div class="weak">Борт ещё не летал.</div>');
}

function boardCard(b) {
    const head = '<div class="card"><div class="t"><b>' + S.prog.n + '</b><span class="weak">' + (certified(S) ? 'сертифицирован' : S.prog.h + ' из ' + PROG_H + ' ч') + '</span></div>';
    if (certified(S)) return head + '<div class="weak">Испытания пройдены, завод строит серию.</div></div>';
    const list = boards(S), max = boardLimit(S), no = S.nextNo;
    let h = head + '<div class="bar"><i style="width:' + S.prog.h * 100 / PROG_H + '%"></i></div><div class="weak">Бортов: ' + list.length + ' из ' + max
    + (max < BOARD_MAX ? '. Ещё одно место после ' + max * BOARD_STEP + ' ч программы.' : '.') + '</div></div>';
    h += list.map(x => '<div class="card row"><span><b>№' + x.no + (x.no === b.no ? ' (выбран)' : '') + '</b><br><small class="weak">'
    + (wall(S) < (x.ready || 0) ? (x.fix ? 'в ремонте, ещё ' : 'строится, ещё ') + (x.ready - wall(S)) * 10 + ' мин' : 'налёт ' + x.h + ' ч, ресурс ' + x.hull + '%') + (x.paid ? ', возмещён' : '') + '</small></span>'
    + (x.no === b.no ? '' : '<button class="nw" onclick="doPick(' + x.no + ')">Выбрать</button>') + '</div>').join('');
    if (list.length < max) h += '<button class="ac" onclick="doBuild()"' + (S.dead || S.off || S.money - buildCost(S) < -250 ? ' disabled' : '') + '><b>Строить борт №' + no + ': −' + buildCost(S) + ' млрд</b><span>'
    + (freeBoard(S, no) ? 'Бесплатный: деньги вернутся после постройки.' : 'Вернут, когда №' + (no - 1) + ' налетает ' + REFUND_H + ' ч.') + '</span></button>';
    if (canRepair(S)) h += '<button class="ac" onclick="doRepair()"' + (S.dead || S.off || S.money - repairCost(S) < -250 ? ' disabled' : '') + '><b>Ремонт борта №' + b.no + ': −' + repairCost(S) + ' млрд</b><span>Ресурс станет ' + ((b.max || 100) - 10) + '%. Борт постоит до часа.</span></button>';
  if (boardReady(S)) h += '<button class="ac alt fl" onclick="openBoard()"><b>Открыть борт №' + b.no + ': полёты и сведения</b><span>Никто не гарантирует, что самолёт не сядет в поле.</span></button>';
    return h;
}

function doRepair() { advance(S, Date.now()); if (repairBoard(S)) { touch(S, Date.now()); save(); } render(); }
let devName = '', devAsk = false;
function setDevName(v) { devName = v; }
function doStage() { advance(S, Date.now()); if (startStage(S, devName)) { devName = ''; touch(S, Date.now()); save(); } render(); }
function doCloseDev() { if (!devAsk) { devAsk = true; } else { devAsk = false; closeDev(S); save(); } render(); }
function devCard() {
  let h = '<h2>Свой самолёт</h2><div class="card">';
  const own = (S.own || []).map(t => t.n).join(', ');
  if (own) h += '<div class="weak">В серии ваши: ' + own + '</div>';
  if (!devOpen(S)) return h + '<div class="weak">Сначала сертифицируйте любой тип: отлетайте ' + PROG_H + ' ч на испытательном борту. У «' + S.proj.n + '» сейчас ' + ((S.prog && S.prog.h) || 0) + ' ч.</div></div>'
    + '<button class="ac" onclick="go(\'slot\')"><b>К испытаниям</b><span>Постройте борт и летайте: вылетами или рандомом.</span></button>';
  const d = S.dev, s = DEV[d ? d.stage : 0];
  if (d) h += '<b>' + d.name + '</b>';
  if (d && d.stage === 3) return h + '<div class="weak">' + (S.prog.n === d.name ? 'Идут испытания, смотрите «Слот».' : 'Опытный борт ждёт, пока освободится испытательная база.') + '</div></div>';
  if (d && d.ready) return h + '<div class="weak">' + s.t + ': осталось около ' + Math.max(1, d.ready - wall(S)) * 10 + ' мин.</div></div>';
  if (!d) h += '<input placeholder="Название самолёта" maxlength="24" value="' + devName.replace(/"/g, '') + '" oninput="setDevName(this.value)" style="width:100%;font:inherit;padding:8px;background:var(--card);color:var(--ink);border:2px solid var(--ink)">';
  h += '<div class="weak">Следующий этап: ' + s.t + ', ' + s.ticks / 6 + ' ч.</div></div>';
  h += '<button class="ac" onclick="doStage()"' + (S.dead || S.off || S.ap < s.ap || S.parts < s.parts || S.money - s.money < -250 ? ' disabled' : '') + '><b>' + s.t + ': −' + s.money + ' млрд</b><span>' + (s.ap ? '1 внимание.' : 'Нужно узлов: ' + s.parts + '.') + ' Деньги не возвращаются.</span></button>';
  if (d) h += '<button class="nw" onclick="doCloseDev()">' + (devAsk ? 'Точно закрыть? Всё пропадёт' : 'Закрыть проект') + '</button>';
  return h;
}
function doPick(no) { advance(S, Date.now()); pickBoard(S, no); touch(S, Date.now()); save(); render(); }
function doBuild() { advance(S, Date.now()); if (buildBoard(S)) { touch(S, Date.now()); save(); } render(); }
function doFlight(i) {
    advance(S, Date.now()); const r = testFlight(S, i); if (!r) return render();
    touch(S, Date.now()); save(); buzz(r === 'field' ? 'heavy' : 'light'); render(); openBoard();
    if (r === 'field') { modal('<h3>🌾 Посадка в поле</h3><p>' + esc(S.log.find(l => l.includes('поле')) || '') + '</p><button class="ac" onclick="closeModal()"><b>Вытаскивать трактором</b></button>'); }
}

const ABOUT = {
    buy: ['Поставщик раз в 6 часов привозит узлы на ваш завод по твёрдой цене.', 'Может сорвать отгрузку, особенно под ограничениями: тогда пропадает половина платежа.'],
    sell: ['Заказчик ждёт готовые самолёты. Аванс платят сразу, остальное за каждый сданный борт. Борта уходят по очереди.', 'Не успели к сроку: штраф и инстанции −6.'],
    mod: ['Заказчик пригоняет свой борт на доработку. Узлы списываются при подписании, деньги после работ. Мало людей: работа идёт дольше.', 'Не успели к сроку: штраф и инстанции −6.'],
    aft: ['Вы обслуживаете уже летающие машины: раз в 6 часов отдаёте узлы и получаете деньги.', 'Три пропуска подряд или вразнобой расторгают договор со штрафом.']
};

function openContract(id, sure) {
    const c = S.contracts.find(x => x.id === id); if (!c) return closeModal();
    const a = ABOUT[c.kind], q = "'" + id + "'";
    modal('<h3>' + KINDS.find(k => k[0] === c.kind)[1] + '</h3><p><b>' + c.cust + '</b></p><p>' + a[0] + '</p><p>' + contractText(c) + '</p><p>' + a[1] + '</p>'
    + (c.taken ? '<p>Отказ: штраф ' + cancelFine(c) + ' млрд и инстанции −4.' + (c.kind === 'mod' ? ' Узлы не вернут.' : '') + '</p><button class="ac warn" onclick="' + (sure ? 'doCancel(' + q + ')"><b>Да, расторгнуть</b>' : 'openContract(' + q + ',true)"><b>Отказаться со штрафом</b>') + '</button>' : '')
    + '<button class="nw" onclick="closeModal()">Закрыть</button>');
}
function doCancel(id) { advance(S, Date.now()); cancelContract(S, id); touch(S, Date.now()); save(); closeModal(); render(); }

function openBoard() {
    const b = slot(S), mine = b.log.filter(l => l[0] === b.no);
    modal('<h3>Испытательный борт №' + b.no + '</h3><p>' + S.proj.n + ', ' + S.proj.kb + '. Готовность проекта ' + Math.floor(S.proj.p) + '%.</p><p>Полётов: ' + b.flights + '. Ресурс: <b>' + b.hull + '%</b>. Чем меньше ресурс, тем выше риск. При нуле борт списывают.</p><p class="weak">1 внимание на два вылета (сейчас ' + Math.floor(S.ap) + (S.half ? ', следующий вылет уже оплачен' : '') + ').</p>'
    + FLIGHTS.map((f, i) => '<button class="ac alt fl" onclick="doFlight(' + i + ')"' + (S.dead || (!S.half && S.ap < 1) || S.money - flightCost(S, i) < -250 || S.parts < f.parts ? ' disabled' : '') + '><b>' + f.n + ': +' + FLIGHT_H[i] + ' ч</b><span>−' + flightCost(S, i) + ' млрд' + (f.parts ? ', узлы −' + f.parts : '') + '. Риск сесть в поле: ' + Math.round(fieldRisk(S, i) * 100) + '%</span></button>').join('')
    + '<p>' + (mine.length ? mine.map(l => 'Полёт ' + l[1] + ': ' + l[2]).join('<br>') : 'Этот борт ещё не летал.') + '</p><button class="nw" onclick="closeModal()">Закрыть</button>');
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
    ['Деньги', 0, 'Тратятся на действия и сами утекают на содержание. Приходят за сданные самолёты, контракты и халтуру. Долг больше 250 млрд означает банкротство.'],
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
        const min = Math.min(...v), span = Math.max(1, Math.max(...v) - min), px = j => 4 + (v.length > 1 ? j / (v.length - 1) : 0) * 312, py = x => 74 - (x - min) / span * 60;
        const chart = '<svg class="chart" viewBox="0 0 320 92"><path class="grid" d="M4 14H316M4 74H316"/><polyline points="' + v.map((x, j) => px(j) + ',' + py(x)).join(' ') + '"/>' + v.map((x, j) => '<circle cx="' + px(j) + '" cy="' + py(x) + '" r="2.5"/>').join('') + '<text x="4" y="11">макс. ' + f(Math.max(...v)) + '</text><text x="4" y="88">мин. ' + f(min) + '</text><text x="316" y="88" text-anchor="end">сейчас</text></svg>';
        return '<details class="card" id="p' + i + '" style="scroll-margin-top:170px" ' + (opened.has(i) ? 'open' : '') + ' ontoggle="toggleP(' + i + ',this.open)"><summary><b>' + n + ': ' + f(v[v.length - 1]) + '</b><span class="spark">' + v.map(x => '<i style="height:' + Math.max(8, x / max * 100) + '%"></i>').join('') + '</span></summary>' + chart + '<div>' + d + '</div>'
        + '<div class="weak">С прошлой отметки: ' + (diff > 0 ? '+' : '') + (i === 5 ? diff.toFixed(1) : diff) + '</div></details>';
    }).join('');
}

let page = 'news';
const unread = () => NEWS.length && (me.read || 0) < NEWS[0].id;
function setPage(p) { page = p; if (p === 'top') loadTop(); render(); }
let top = null, topNote = '', isAdmin = false;

async function loadTop() {
    if (!SERVER) return void (topNote = 'Сервер рейтинга ещё не подключён.');
    if (!getInitData()) return void (topNote = 'Рейтинг работает только внутри Telegram.');
    if (!me.name) return;
    topNote = 'Загружаем…';
    try {
        const r = await fetch(SERVER + '/rating', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: getInitData(), name: me.name, ref: me.by, built: careerBuilt(), days: Math.max(rec.bestDays, S.t / 144), progress: score(S).progress }) });
        if (!r.ok) throw new Error(r.status);
        top = await r.json(); topNote = '';
        reward(top.refs);
        if (top.refClaimed) {
            notice('Реферал засчитан', 'Ваш друг впервые вышел на работу. Награда пригласившему начислена.');
        }
        if (top.admin) { isAdmin = true; render(); }
    } catch (e) { topNote = 'Не удалось связаться с сервером (' + e.message + '). Откройте игру заново.'; }
    if (tab === 'info') render();
}

const topSection = () => (topNote ? '<div class="weak">' + topNote + '</div>' : '') + (top ? '<div class="card"><b>Ваше место: ' + top.place + '</b><div class="weak">Сначала по сданным самолётам, потом по лучшему сроку жизни КБ.</div></div>'
+ top.top.map((r, i) => '<div class="card row' + (r.me ? ' mine' : '') + '"><span>' + (i + 1) + '. ' + esc(r.name) + '</span><b>✈' + r.built + ' · ' + r.days.toFixed(1) + ' сут</b></div>').join('') : '');

function paperSection() {
    if (page === 'news' && unread()) { me.read = NEWS[0].id; save(); }
    const sw = (p, n) => '<button class="' + (page === p ? 'on' : '') + '" onclick="setPage(\'' + p + '\')">' + n + '</button>';
    return '<div class="sw">' + sw('news', 'Газета') + sw('log', 'Журнал') + sw('top', 'Рейтинг') + sw('rules', 'Правила') + '</div>' + (page === 'log' ? logSection() : page === 'top' ? topSection() : page === 'news'
    ? '<div class="paper"><h2>Заводской гудок</h2>' + NEWS.map(n => '<article><small>' + n.date + '</small><h3>' + n.title + '</h3><p>' + n.text + '</p></article>').join('') + '</div>'
    : RULES.map((r, i) => '<details class="card rule" ' + (opened.has(100 + i) ? 'open' : '') + ' ontoggle="toggleP(' + (100 + i) + ',this.open)"><summary><b>' + r[0] + '</b><span>▾</span></summary>' + r[1] + '</details>').join(''));
}

const tz = () => Math.round(-new Date().getTimezoneOffset() / 60);
const hh = utc => String((utc + tz() + 48) % 24).padStart(2, '0') + ':00';
const nightText = start => 'с ' + hh(start) + ' до ' + hh(start + 8) + ' по вашему времени';

// ---------- Приглашения (ИСПРАВЛЕНО) ----------
const REF_MAX = 10;
const link = p => 'https://t.me/' + BOT + '?startapp=' + p;

// Разбиваем start_param и по пробелу, и по '_': Telegram WebApp автоматически
// заменяет пробелы в startapp на '_', поэтому новые ссылки приходят как "ref_123".
// Старые ссылки (до фикса) могли быть с пробелом — их тоже поддерживаем.
function applyStart() {
    const raw = startParam();
    if (!raw) return;
    const parts = raw.split(/[\s_]+/);
    const kind = parts[0], inviter = parts[1];
    const my = String(tgUser());
    if (!tgUser() || !inviter || inviter === my) return;
    if (kind !== 'ref') return;
    if (me.by) return;

    const now = Date.now();
    const isPromo = promo(now);
    const isApology = now < APOLOGY_CUTOFF;
    const baseMoney = 20 * (isPromo ? 2 : 1);
    const baseParts = 10 * (isPromo ? 2 : 1);
    const apologyMoney = isApology ? 20 : 0;
    const apologyParts = isApology ? 10 : 0;

    me.by = inviter;
    S.money += baseMoney + apologyMoney;
    S.parts = Math.min(100, S.parts + baseParts + apologyParts);
    S.ap = AP_MAX;

    let text = '+' + baseMoney + ' млрд, +' + baseParts + ' узлов и полный запас внимания.';
    if (isApology) {
        text += '<br><br><b>Извинительный бонус до 23:00 МСК 31 декабря:</b> ещё +' + apologyMoney + ' млрд и +' + apologyParts + ' узлов — за то, что реферальная система была сломана.';
    }
    notice('Подъёмные по приглашению', text);
    save();
}

let pending = null;
const notice = (t, x) => { pending = '<h3>' + t + '</h3><p>' + x + '</p><button class="ac" onclick="closeModal()"><b>Принято</b></button>'; };

// Ссылка теперь с '_' вместо пробела — Telegram WebApp не будет ломать формат
function invite() {
    share(link('ref_' + tgUser()),
        'Приходи строить самолёты в «Главный конструктор». '
        + (promo(Date.now())
            ? 'До 7 января подъёмные двойные: 40 млрд и узлы.'
            : 'Новичку подъёмные: 20 млрд и узлы.'));
}

function refCard() {
    if (!BOT || !tgUser()) return '<div class="card"><b>Пригласить друга</b><div class="weak">Работает внутри Telegram, когда настроено имя бота.</div></div>';
    const apology = Date.now() < APOLOGY_CUTOFF;
    return '<div class="card"><b>Пригласить друга</b><div class="weak">'
    + (promo(Date.now()) ? '<b>До 7 января всё двойное.</b> Другу: 40 млрд и 20 узлов. Вам за каждого: 30 млрд и 2 прокрута,' : 'Другу: 20 млрд и 10 узлов. Вам за каждого: 15 млрд и прокрут,')
    + ' начисляются сами, когда друг впервые зайдёт. Получено: ' + paid() + ' из ' + REF_MAX + '.'
    + (apology ? '<br><br><b>До 23:00 МСК 31 декабря</b> — извинительный бонус другу: ещё +20 млрд и +10 узлов сверх обычных подъёмных.' : '')
    + '</div><button class="ac" onclick="invite()"><b>Отправить приглашение</b></button></div>';
}

const paid = () => me.paid == null ? (me.refs || []).length : me.paid;

function reward(n) {
    n = Math.min(REF_MAX, n || 0); const k = n - paid(); if (k <= 0 || S.dead) return;
    const x = promo(Date.now()) ? 2 : 1;
    slot(S); S.money += 15 * k * x; S.spins = Math.min(SPIN_MAX, S.spins + k * x); me.paid = n; save(); render();
    modal('<h3>Друзья вышли на работу: ' + k + '</h3><p>+' + 15 * k * x + ' млрд и прокруты слота.</p><button class="ac" onclick="closeModal()"><b>Принято</b></button>');
}

// ---------- Бонус за присоединение задним числом: всем, кто пришёл до 1 января ----------
const JOINED_BEFORE = Date.UTC(2027, 0, 1);
function giftJoin() {
    if (loadFailed || !me.since || me.since >= JOINED_BEFORE || S.dead || (me.joinBonus && me.joinBonus2)) return;
    slot(S);
    let money = 0, parts = 0; const got = [];
    if (!me.joinBonus) { me.joinBonus = true; money += 20; parts += 10; S.ap = AP_MAX; got.push('полный запас внимания'); }
    // добавка отдельным флагом: дойдёт и до тех, кто первую часть уже получил
    if (!me.joinBonus2) { me.joinBonus2 = true; money += 60; parts += 30; S.app = Math.max(0, S.app - 10); got.push('аппетит −10'); }
    S.money += money; S.parts = Math.min(100, S.parts + parts);
    const text = '+' + money + ' млрд, +' + parts + ' узлов, ' + got.join(', ') + '.';
    S.log.unshift('Бонус за присоединение к игре: ' + text); save(); render();
    if (!document.getElementById('modal')) modal('<h3>🎁 Спасибо, что вы с нами с самого начала</h3><p>' + text + '</p><button class="ac" onclick="closeModal()"><b>Принять</b></button>');
}

// ---------- Новогодняя акция ----------
function giftNY() {
    if (!promo(Date.now()) || me.gift || loadFailed || !me.name || S.dead) return;
    me.gift = true; slot(S);
    S.money += 30; S.parts = Math.min(100, S.parts + 20); S.spins = Math.min(SPIN_MAX, S.spins + 5);
    S.log.unshift('Новогодний подарок: +30 млрд, +20 узлов, +5 прокрутов.'); save(); render();
    if (!document.getElementById('modal')) modal('<h3>🎄 С наступающим!</h3><p>+30 млрд, +20 узлов, +5 прокрутов.</p><p>До 7 января квартальная премия и награды за друзей удвоены.</p><button class="ac" onclick="closeModal()"><b>Принять подарок</b></button>');
}

// ---------- Уведомления в боте ----------
function schedule() {
    const now = Date.now(), start = nightStart(S, now), list = [];
    const awake = t => { while (isNight(t, start)) t += TICK_MS; return t; };
    const after = k => { let t = S.tickAt; for (let i = 0; i < k && i < 2000; ) { t += TICK_MS; if (!isNight(t, start)) i++; } return t; };
    const gap = 0; // мгновенная отправка — сервер сам разберётся с лимитами
    const add = (t, text) => { if (t > now + gap) list.push({ at: awake(t), text }); };
    if (me.testAt > now) list.push({ at: me.testAt, text: '🔧 Проверка связи: уведомления КБ работают.' });
    if (S.dead) return list;
    const on = k => pref(k) >= 0, late = k => pref(k) * 6e4;
    if (on('ap') && S.ap < AP_MAX) add(S.tickAt + (AP_TICKS - wall(S) % AP_TICKS) * TICK_MS + late('ap'), '⚡ Выдали единицы внимания. Директор снова в силах.');
    const want = pref('spins');
    if (on('spins') && S.spins < want) add(S.tickAt + (S.spinT + SPIN_TICKS * (want - S.spins) - wall(S)) * TICK_MS, '🎰 Накопилось прокрутов: ' + want + '.');
    if (on('tech') && S.research) add(after(S.research.left) + late('tech'), '🛠 Новая техника освоена.');
    if (on('jail') && S.jail) add(after(S.jail.left) + late('jail'), '🔓 Срок вышел, конструктор возвращается.');
    const lead = pref('contract');
    if (on('contract')) for (const c of activeContracts(S)) if ((c.kind === 'sell' || c.kind === 'mod') && c.dl > 6) add(after(Math.max(2, c.dl - lead * 6)), '⏰ Горит контракт с «' + c.cust + '».');
    const d = drift(S), before = pref('res');
    if (on('res')) for (const [k, n] of [['money', 'деньги'], ['people', 'люди'], ['favor', 'доверие инстанций']]) {
        const h = d[k] < 0 ? eta_(S[k], d[k]) : Infinity;
        if (h < 48) add(after(Math.max(2, Math.round((h - before) * 6))), '🚨 Заканчиваются ' + n + '. Предприятию нужна помощь.');
    }
    const kind = S.ev && (S.ev.id === 'check' ? 'check' : 'call');
    if (kind && on(kind)) add(now + 6e5 + 6e4, '❗ Ждёт решения: ' + EVDEF[S.ev.id].t + '.');
    if (S.dev && S.dev.ready) add(after(Math.max(1, S.dev.ready - wall(S))), '🛠 Этап разработки «' + S.dev.name + '» готов.');
  forecast(add);
    return list.sort((a, b) => a.at - b.at).slice(0, 30);
}

const SOON = [[0, 'сразу'], [10, 'через 10 мин'], [30, 'через 30 мин']], LATER = [[0, 'сразу'], [60, 'через 1 ч'], [180, 'через 3 ч']];
const NT = [
    ['ap', '⚡ Выдано внимание', 0, LATER],
    ['spins', '🎰 Прокруты', 20, [[5, 'когда накопится 5'], [10, 'когда накопится 10'], [20, 'когда накопится 20']]],
    ['check', '🔍 Проверки', 0, SOON],
    ['call', '📞 Вызовы на решение', 0, SOON],
    ['contract', '⏰ Срыв контракта', 2, [1, 2, 4, 8].map(h => [h, 'за ' + h + ' ч'])],
    ['res', '🚨 Кончаются ресурсы', 2, [2, 6, 12].map(h => [h, 'за ' + h + ' ч'])],
    ['tech', '🛠 Техника освоена', 0, LATER],
    ['jail', '🔓 Выход на свободу', 0, LATER],
    ['death', '💀 Закрытие КБ', 0, LATER],
    ['digest', '📋 Сводка событий', -1, [2, 4, 6, 12].map(h => [h, 'каждые ' + h + ' ч'])]
];
function pref(k) {
    const v = me.nt && me.nt[k];
    if (v != null) return v;
    if (k === 'digest' && me.digest) return me.digest;
    return NT.find(x => x[0] === k)[2];
}
function setPref(k, v) { (me.nt = me.nt || {})[k] = Number(v); save(); render(); }
const prefRows = () => NT.map(([k, name, , opts]) => '<label style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>' + name + '</span><select onchange="setPref(\'' + k + '\', this.value)">'
+ [[-1, 'не присылать'], ...opts].map(([v, t]) => '<option value="' + v + '"' + (pref(k) === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>').join('');

function forecast(add) {
    const F = JSON.parse(JSON.stringify(S)), every = pref('digest') > 0 ? pref('digest') * 36e5 : 0;
    let ev = F.ev && F.ev.id, built = F.built, last = every && Math.floor(Date.now() / every);
    F.log = [];
    for (let i = 1; i <= 216 && !F.dead; i++) {
        const t = F.tickAt + TICK_MS;
        advance(F, t);
        const type = F.ev && (F.ev.id === 'check' ? 'check' : 'call');
        if (F.ev && F.ev.id !== ev && pref(type) >= 0) add(t + pref(type) * 6e4, (type === 'check' ? '🔍 Пришла проверка.' : '📞 Вызывают: ' + EVDEF[F.ev.id].t + '.') + ' На решение ' + evTime(F.ev.id) + '.');
        ev = F.ev && F.ev.id;
        if (F.dead && pref('death') >= 0) add(t + pref('death') * 6e4, '💀 Предприятие закрылось. Загляните за отчётом.');
        // сроки привязаны к часам, а не к последнему заходу: иначе каждый заход откладывал сводку заново
        if (every && Math.floor(t / every) > last && !isNight(t, nightStart(S, S.tickAt))) {
            last = Math.floor(t / every);
            add(t, '📋 Сводка за ' + pref('digest') + ' ч\nДеньги ' + Math.round(F.money) + ', люди ' + Math.round(F.people) + ', узлы ' + Math.round(F.parts) + ', инстанции ' + Math.round(F.favor)
            + '\nСдано самолётов: ' + (F.built - built) + (F.log.length ? '\n\n' + F.log.slice(0, 6).reverse().join('\n') : ''));
            built = F.built; F.log = [];
        }
    }
}

// ---------- Лента событий для админки ----------
// Отправляем на сервер только те строки журнала, которых ещё не отправляли.
// me.sent хранит последние 10 отправленных записей; при рестарте журнала
// новые записи не совпадут со старыми и уйдут как свежие.
function newFeed() {
    const sent = me.sent || [], fresh = S.log.slice(0, 10).filter(t => !sent.includes(t));
    me.sent = S.log.slice(0, 10);
    return fresh;
}

let syncTimer = 0;
// снимок КБ для досье администратора и приём его исправлений
function snapshot(items) {
    return { money: Math.round(S.money), people: Math.round(S.people), parts: Math.round(S.parts), favor: Math.round(S.favor), app: Math.round(S.app), ap: Math.floor(S.ap), spins: S.spins,
        proj: S.proj.n, p: Math.round(S.proj.p), ev: S.ev && S.ev.id, jail: !!S.jail, off: !!S.off,
        queue: items.slice(0, 10).map(x => [x.at, x.text.slice(0, 120)]), log: S.log.slice(0, 30).map(l => String(l).slice(0, 160)) };
}
function applyFixes(list) {
    if (!list || !list.length) return;
    for (const c of list) {
        if (c.op === 'set' && ['money', 'people', 'parts', 'favor', 'app', 'ap', 'spins'].includes(c.key) && Number.isFinite(c.value)) S[c.key] = c.value;
        else if (c.op === 'clearEvent') S.ev = null;
        else if (c.op === 'check') (S.cal = S.cal || []).unshift(0);
        else if (c.op === 'free') S.jail = null;
        S.log.unshift(c.op === 'msg' ? 'Администратор: ' + String(c.text).replace(/[<>&]/g, '') : 'Администратор исправил состояние КБ.');
    }
    save(); render();
}
function syncNotes(delay = 4000) {
    if (!SERVER || !getInitData() || loadFailed) return;
    clearTimeout(syncTimer);
    const post = () => {
        const feed = newFeed();
        // Пишем сохранение напрямую, без save(): иначе save() снова вызовет
        // syncNotes() и получится бесконечный цикл таймеров
        writeSave(KEY, JSON.stringify({ v: VERSION, S, rec, me }));
        const items = me.notify ? schedule() : [];
        fetch(SERVER + '/notify', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: getInitData(), items, feed, snap: snapshot(items), take: document.visibilityState !== 'hidden' }) })
            .then(r => r.json()).then(d => applyFixes(d.fixes)).catch(() => {});
    };
    if (delay) syncTimer = setTimeout(post, delay); else post();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') syncNotes(0); });

async function doTest() {
    me.testAt = Date.now() + 6e4; save();
    const say = (t, x) => modal('<h3>' + t + '</h3><p>' + x + '</p><button class="ac" onclick="closeModal()"><b>Понятно</b></button>');
    try {
        const r = await fetch(SERVER + '/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: getInitData(), items: schedule() }) });
        if (!r.ok) throw new Error(r.status);
        say('Проверка поставлена в очередь', 'Сразу закройте игру и не открывайте 11 минут. Сообщение придёт от бота через 1–11 минут.');
    } catch (e) { say('Сервер не принял', 'Ошибка: ' + e.message); }
}
function doNotify() {
    if (me.notify) { me.notify = false; save(); return render(); }
    askWrite(ok => { me.notify = !!ok; save(); render(); });
}
const notifyCard = () => '<div class="card"><b>🔔 Уведомления в боте</b><div class="weak">Выберите, что присылать и когда. В заводские выходные бот молчит. Сейчас: <b>' + (me.notify ? 'включены' : 'выключены') + '</b>.</div><button class="ac" onclick="doNotify()"><b>' + (me.notify ? 'Выключить' : 'Включить') + '</b></button>' + (me.notify ? prefRows() : '') + (me.notify ? ' <button class="nw" onclick="doTest()">Проверить уведомление</button>' : '') + '</div>';

function nightCard() {
    const now = Date.now(), cur = nightStart(S, now), pend = S.nsNext != null && now < S.nsAt, chosen = pend ? S.nsNext : cur;
    return '<div class="card"><b>🌙 Заводские выходные</b><div class="weak">Сейчас ' + nightText(cur) + '.' + (pend ? ' Новые часы (' + nightText(S.nsNext) + ') заработают через ' + Math.ceil((S.nsAt - now) / 36e5) + ' ч.' : ' Изменение заработает через сутки.') + '</div>'
    + '<label>Начало: <select onchange="doNight(+this.value)">' + Array.from({ length: 24 }, (_, h) => { const u = (h - tz() + 48) % 24; return '<option value="' + u + '"' + (u === chosen ? ' selected' : '') + '>' + String(h).padStart(2, '0') + ':00</option>'; }).join('') + '</select></label></div>';
}
function doNight(u) { advance(S, Date.now()); setNight(S, u, Date.now()); save(); render(); }

let mePage = 'params';
function setMe(p) { mePage = p; render(); }
function showParam(i) { tab = 'me'; mePage = 'params'; opened.add(i); render(); document.getElementById('p' + i)?.scrollIntoView(); }

function meSection() {
    const sw = (p, n) => '<button class="' + (mePage === p ? 'on' : '') + '" onclick="setMe(\'' + p + '\')">' + n + '</button>';
    return '<div class="sw">' + sw('params', 'Параметры') + sw('settings', 'Настройки') + '</div>' + (mePage === 'params' ? paramSection() : themeCard() + profileSection() + '<button class="nw" onclick="recover()">Восстановить прогресс из копии</button>');
}

function applyTheme() { if (me.theme) document.documentElement.dataset.theme = me.theme; }
function setTheme(v) { me.theme = v; applyTheme(); save(); render(); }
function themeCard() {
    const cur = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const b = (v, n) => '<button class="' + (cur === v ? 'on' : '') + '" onclick="setTheme(\'' + v + '\')">' + n + '</button>';
    return '<div class="card"><b>Оформление</b><div class="sw">' + b('light', '☀️ Светлая') + b('dark', '🌙 Тёмная') + '</div></div>';
}

function profileSection() {
    const row = (k, v) => '<div class="card row"><span class="weak">' + k + '</span><b>' + v + '</b></div>';
    const next = RANKS.find(r => careerBuilt() < r[0]);
    return '<h2>' + esc(me.name || 'Без имени') + '</h2><div class="weak">' + rank() + (next ? '. До звания «' + next[1] + '» самолётов: ' + (next[0] - careerBuilt()) : '') + '</div>'
    + row('В профессии с', me.since ? new Date(me.since).toLocaleDateString('ru-RU') : '—') + row('Сдано за карьеру', careerBuilt()) + row('Возраст предприятия', fmtAge(S.t / 6))
    + row('Поколений техники', S.tech.reduce((a, b) => a + b, 0)) + row('Крахов', rec.runs) + row('Лучший срок', rec.bestDays.toFixed(1) + ' сут') + row('Сроков под стражей', me.terms) + row('Ваш Telegram ID', tgUser() || '—')
    + (isAdmin ? '<button class="ac" onclick="openAdmin()"><b>Панель администратора</b></button>' : '')
    + notifyCard() + refCard() + nightCard() + '<button class="nw" onclick="askName()">Изменить имя</button><br><button class="nw" onclick="restart()">Начать новое предприятие</button>';
}

const TABS = [['home', '🏭', 'Завод'], ['slot', '🎰', 'Слот'], ['tech', '🛠', 'Техника'], ['deals', '🤝', 'Контракты'], ['info', '📰', 'Информация'], ['me', '👤', 'Профиль']];
let tab = 'home';
function go(t) { tab = t; render(); window.scrollTo(0, 0); }

const navBar = () => '<nav>' + TABS.map(t => '<button class="' + (tab === t[0] ? 'on' : '') + '" onclick="go(\'' + t[0] + '\')"><span>' + t[1] + '</span>' + t[2] + ((t[0] === 'home' && (S.ev || S.jail)) || (t[0] === 'info' && unread()) ? '<em>!</em>' : '') + '</button>').join('') + '</nav>';

function render() {
    const now = Date.now(), o = odds(S), e = ep(month(S)), locked = busy || S.dead || S.ap < 1;
    document.body.classList.toggle('off', !!S.off);
    let h = (S.off ? '<div class="card night"><b>🌙 Заводские выходные</b><div>Завод стоит ' + nightText(nightStart(S, Date.now())) + ': ничего не тратится и не горит, действия закрыты.</div></div>' : '') + planCard();
    if (promo(Date.now())) h += '<div class="card"><b>🎄 Новогодняя акция до 7 января</b><div class="weak">Квартальная премия и награды за приглашения удвоены.</div></div>';
    if (Date.now() < APOLOGY_CUTOFF) h += '<div class="card"><b>🎁 Извинительный бонус до 23:00 МСК</b><div class="weak">Новым игрокам по реферальной ссылке — ещё +20 млрд и +10 узлов сверх обычных подъёмных.</div></div>';
    h += calCard();
    h += '<div class="card"><div class="t"><span class="mood">' + mood(S) + '</span><span class="weak">' + S.proj.n + ', ' + S.proj.kb + ': ' + Math.floor(S.proj.p) + '%</span></div>' + factory(S) + '<div class="bar"><i style="width:' + S.proj.p + '%"></i></div></div>';
    if (S.ev) {
        const d = EVDEF[S.ev.id];
        h += '<div class="card alert"><div class="t"><b>' + d.t + '</b><span class="weak">осталось <span id="evt">…</span></span></div><div>' + d.d + '</div>'
        + d.ch.map((c, i) => '<button class="ac' + (i === d.ch.length - 1 && S.ev.id === 'check' ? ' warn' : ' alt') + '" style="margin-top:6px" onclick="doChoose(' + i + ')"' + (busy || !c.need(S) ? ' disabled' : '') + '><b>' + c.l + '</b><span>' + c.s + '</span></button>').join('') + '</div>';
    }
    if (S.jail) {
        const j = S.jail, canUdo = (j.tot - j.left) * j.thr >= j.tot && !udoWait(S);
        h += '<div class="card alert"><div class="t"><b>Под стражей</b><span class="weak">осталось около ' + Math.ceil(j.left / 6) + ' ч</span></div><div class="weak">' + j.a + '. Срок ' + fmtM(j.months) + ' (это ' + j.months + ' ч реального времени).</div>'
        + '<button class="ac alt" style="margin-top:6px" onclick="doUdo()"' + (locked || !canUdo ? ' disabled' : '') + '><b>Прошение об УДО, −10 млрд</b><span>' + (canUdo ? 'Шанс выше при доверии инстанций.' : (udoWait(S) ? 'Повторно через ' + Math.ceil(udoWait(S) / 6) + ' ч.' : 'Рассматривают после отбытия 1/' + j.thr + ' срока.')) + '</span></button>'
        + '<button class="ac alt" style="margin-top:6px" onclick="doBribeOut()"' + (locked ? ' disabled' : '') + '><b>Взятка за выход, −40 млрд</b><span>Шанс 35%. Не сработает: срок +12 месяцев.</span></button></div>';
    }
    h += '<div class="ap"><b>Внимание</b>' + Array.from({ length: AP_MAX }, (_, i) => '<span class="d' + (i < Math.floor(S.ap) ? ' on' : '') + '"></span>').join('') + '<span class="weak">' + Math.floor(S.ap) + ' из ' + AP_MAX + '</span></div><div class="weak">Единицы внимания: ваши силы директора. По 1 стоят действие, контракт, полёт и новая техника. Выдаются каждые 4 часа, следующая выдача через <span id="apt">…</span>.</div>';
    h += '<div class="acts">' + ACT_ORDER.filter(k => k !== 'test').map(k => { const a = ACT[k], cost = Math.round(a.c * e.cost); return '<button class="ac" onclick="doAct(\'' + k + '\')"' + (locked || (k === 'gig' && S.jail) ? ' disabled' : '') + '><b>' + a.t + '</b><span>' + (cost ? '−' + cost + ' млрд. ' : '') + a.d + '</span></button>'; }).join('') + '</div>';
    h += '<div class="weak" style="margin-top:6px">Шансы любого действия: повезло ' + pr(o.g) + '%, плохо ' + pr(o.b) + '%, абсурд ' + pr(o.a) + '%. Температура рандома ' + e.t.toFixed(1) + '.</div>';
    if (tab !== 'home') h = (S.off ? '<div class="card night"><b>🌙 Заводские выходные</b></div>' : '') + (tab === 'info' ? paperSection() : tab === 'slot' ? slotSection() : tab === 'tech' ? devCard() + techSection() : tab === 'deals' ? contractsSection() : tab === 'me' ? meSection() : '');
    h += '<details><summary>Как это работает</summary><p>Предприятие живёт само: один игровой месяц равен реальному часу. Деньги, люди, узлы и доверие инстанций убывают всё время, а со временем убывают быстрее. Внимание (до 5 единиц) выдаётся каждые 4 часа. Каждое действие чинит одно и ломает другое. Когда вас нет, решения принимаются без вас и обычно хуже. Раздел «Эволюция техники» даёт постоянные плюсы, но требует содержания, а в новых поколениях прячется зависимость от импорта, которая ударит при ограничениях. Если не развиваться, техника отстанет от эпохи. «Контракты» заменяют внимание обязательствами: они работают без вас, но штрафуют за срыв. Побеждать нечем: вопрос в том, как долго продержитесь.</p></details>';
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
    if (a) { const min = Math.ceil(((AP_TICKS - (wall(S) % AP_TICKS) - 1) * TICK_MS + left) / 60000); a.textContent = Math.floor(min / 60) + ' ч ' + min % 60 + ' мин'; }
    if (v && S.ev) v.textContent = mmss((S.ev.ttl - 1) * TICK_MS + left);
}

function noteDeath() { if (S.dead && !S.recorded) { S.recorded = true; me.total += S.built; const d = S.t / 144; rec.runs++; rec.bestDays = Math.max(rec.bestDays, d); rec.bestBuilt = Math.max(rec.bestBuilt, S.built); save(); render(); } }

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
applyTheme();
// applyStart больше не зависит от isNew — сработает даже для старых сохранений,
// если me.by ещё не заполнен (то есть реферал не был засчитан ранее).
applyStart(); render();
syncNotes();
let greet = false;
if (!me.name && tgName()) { me.name = tgName().slice(0, 33); me.since = me.since || Date.now(); save(); render(); greet = true; }
if (loadFailed) modal('<h3>Сохранение не загрузилось</h3><p>Похоже, плохая связь. Ваш прогресс не тронут: закройте игру и откройте снова. Всё, что сделано сейчас, не сохранится.</p><button class="ac" onclick="location.reload()"><b>Повторить</b></button>');
else if (!me.name) askName();
giftNY();
giftJoin();
syncNotes(1500);
// уведомления включены с самого начала: Telegram лишь один раз спросит разрешение писать. Кто выключал сам, того не трогаем
if (!loadFailed && me.notify == null && getInitData()) askWrite(ok => { me.notify = !!ok; save(); render(); });
loadTop();
if (pending) { const p = pending; if (me.name) modal(p); else window.afterName = p; }
else if (greet) modal('<h3>Добро пожаловать, ' + esc(me.name) + '!</h3><p>Имя конструктора взято из Telegram. Изменить его можно в любой момент: нажмите на имя в шапке, затем «Изменить имя».</p><button class="ac" onclick="closeModal()"><b>Принять должность</b></button><button class="nw" onclick="askName()">Изменить сейчас</button>');
setInterval(loop, 1000);
document.addEventListener('visibilitychange', loop);