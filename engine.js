// Тамагочи-предприятие: одно предприятие, реальное время, вечный дефицит.
// Время идёт тиками по 10 минут. Один игровой месяц равен 6 тикам, то есть одному реальному часу.
// Пока игрока нет, предприятие не стоит: потребности падают как обычно, а решения принимаются без вас.
// Весь рандом идёт из seed внутри состояния, поэтому одинаковые действия дают одинаковый результат.
export const VERSION = 2;
export const TICK_MS = 10 * 60 * 1000;      // длина тика
export const MAX_AWAY = 216;                 // сколько тиков догоняем после долгого отсутствия (36 часов)
export const PRESENT_MS = 10 * 60 * 1000;    // сколько после последнего касания считаем, что игрок рядом
export const AP_MAX = 5, AP_TICKS = 24;       // внимание: выдаётся каждые 4 часа
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function nxt(S) { S.r = (S.r + 0x6D2B79F5) >>> 0; let t = S.r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const rnd = (S, n) => Math.floor(nxt(S) * n);

export const MN = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
export const fmt = m => MN[((m % 12) + 12) % 12] + ' ' + (1991 + Math.floor(m / 12));
export const fmtM = m => (m >= 12 ? Math.floor(m / 12) + ' г. ' : '') + (m % 12 ? (m % 12) + ' мес.' : '');
export const month = S => Math.floor(S.t / 6);

// Эпохи идут сами по мере жизни предприятия: t — температура рандома, inc — доходы, leak/dec — уход людей и узлов, cost — цены, sanc — ограничения на поставки.
export const EP = [
  { n: 'Распад', b: 47, t: 1.0, inc: .5, leak: 6, dec: 8, cost: 1, sanc: 0 },
  { n: 'Выживание', b: 83, t: .8, inc: .7, leak: 4, dec: 6, cost: 1, sanc: 0 },
  { n: 'Кризис 1998', b: 107, t: 1.4, inc: .3, leak: 5, dec: 8, cost: 1.3, sanc: 0 },
  { n: 'Подъём', b: 203, t: .6, inc: 1, leak: 2, dec: 4, cost: .9, sanc: 0 },
  { n: 'Мировой кризис', b: 227, t: 1.2, inc: .6, leak: 4, dec: 6, cost: 1.2, sanc: 0 },
  { n: 'Восстановление', b: 275, t: .8, inc: .9, leak: 3, dec: 4, cost: 1, sanc: 0 },
  { n: 'Первые ограничения', b: 371, t: 1.1, inc: .8, leak: 4, dec: 6, cost: 1.1, sanc: .6 },
  { n: 'После 2022', b: 407, t: 1.5, inc: .6, leak: 5, dec: 8, cost: 1.3, sanc: 1 },
  { n: 'Импортозамещение', b: 1e9, t: 1.1, inc: .9, leak: 3, dec: 5, cost: 1.1, sanc: .8 }
];
export const epI = m => EP.findIndex(e => m <= e.b);
export const ep = m => EP[epI(m)];
export const hardOf = m => 1 + Math.min(1.5, m / 240);   // «всё хуже»: со временем давление растёт до ×2,5

const POOLS = [
  [{ n: 'Ту-204', kb: 'КБ «Туполев»', price: 60, T: 360 }, { n: 'Ил-96', kb: 'КБ «Ил»', price: 70, T: 420 }, { n: 'Ту-154М', kb: 'КБ «Туполев»', price: 45, T: 300 }, { n: 'Ил-114', kb: 'КБ «Ил»', price: 40, T: 300 }],
  [{ n: 'Superjet 100', kb: 'КБ «Сухой»', price: 65, T: 400 }, { n: 'Ту-204СМ', kb: 'КБ «Туполев»', price: 55, T: 360 }, { n: 'Ил-96-400', kb: 'КБ «Ил»', price: 70, T: 420 }, { n: 'Ту-214', kb: 'КБ «Туполев»', price: 60, T: 380 }],
  [{ n: 'МС-21', kb: 'КБ «Яковлев»', price: 80, T: 460 }, { n: 'SJ-100', kb: 'КБ «Яковлев»', price: 65, T: 380 }, { n: 'Ил-114-300', kb: 'КБ «Ил»', price: 55, T: 340 }, { n: 'Ту-214', kb: 'КБ «Туполев»', price: 65, T: 380 }]
];
const pickProject = S => {
  const y = 1991 + Math.floor(month(S) / 12);
  let list = [...POOLS[y < 2006 ? 0 : y < 2014 ? 1 : 2], ...(S.own || [])];
  if (S.dev && S.dev.stage === 3) { const ok = list.filter(t => S.cert && S.cert[t.n]); if (ok.length) list = ok; } // пока испытываем свой тип, серия идёт из готовых
  return { ...list[rnd(S, list.length)], p: 0 };
};

// ---------- Температура, стартовый запас, план выживания ----------
export const APP_GATE = 25, BUF_TICKS = 12;
export const buffered = S => S.t < BUF_TICKS && month(S) < 2;
export function temp(S) {
  const mo = month(S), y = 1991 + Math.floor(mo / 12);
  const base = y < 1995 ? 1.3 : y < 2000 ? .9 : y < 2008 ? .8 : y < 2014 ? .9 : y < 2022 ? 1.1 : 1.4;
  const wave = (((Math.imul((S.born / 1000 | 0) + mo * 7919, 2654435761) >>> 0) % 61) - 30) / 100;
  return Math.round((base + wave) * 10) / 10;
}
export const tempName = t => t < .9 ? 'спокойно' : t < 1.25 ? 'штормит' : 'распад';

// Награды со временем мельчают, но не ниже 40%.
export function gain(S, n) { S.sv = (S.sv || 0) + n * Math.max(.4, 1 - S.t / 2016); }
export function score(S) {
  const y = 1991 + Math.floor(month(S) / 12), plan = y < 1993 ? 100 : y < 1999 ? 250 : y < 2008 ? 400 : 600;
  const sv = Math.min(100, Math.round((S.sv || 0) / plan * 100));
  const health = (Math.min(100, Math.max(0, S.money)) + S.people + S.parts + S.favor) / 4;
  const ratio = S.built / (S.built + (S.lost || 0) + 1) * 100;
  const culture = S.checks ? S.good / S.checks * 100 : 50;
  const eff = Math.round(health * .3 + ratio * .3 + culture * .2 + (100 - S.imp) * .2);
  return { sv, eff, progress: Math.round((sv + eff) / 2) };
}
export function poverty(S) {
  if (S.off) return false;
  if (S.dead || S.ap < 1 || S.app <= 0) return false;
  S.ap -= 1; S.app = Math.max(0, S.app - 10); S.favor = Math.max(0, S.favor - 6);
  say(S, 'Показали бедность: ведро под течью, инженер в ватнике. Аппетит −10, инстанции −6.'); return true;
}
export const SPIN_TICKS = 24, SPIN_MAX = 20;

// Испытательный борт и накопление прокрутов. Старые сохранения получают поля здесь.
// ---------- Программа испытаний: сертификация типа за PROG_H часов ----------
// Новогодняя акция: с 31 декабря 2026 по 7 января 2027 включительно, по Москве
export const promo = ms => ms >= Date.UTC(2026, 11, 30, 21) && ms < Date.UTC(2027, 0, 7, 21);
export const PROG_H = 150, REFUND_H = 100, DEBT = 250, BUILD_TICKS = 9, FLIGHT_H = [2, 5, 8];
export const testName = S => S.dev && S.dev.stage === 3 && S.cert && S.cert[S.proj.n] ? S.dev.name : S.proj.n;
export const certified = S => !!(S.cert && S.cert[testName(S)]);
function prog(S) {
  const n = testName(S);
  if (!S.prog || S.prog.n !== n) {
    const own = S.dev && S.dev.stage === 3 && n === S.dev.name;
    if (S.prog) { // новый объект испытаний: прежние борты сданы. У своего типа №1 — это опытный борт
      S.tb = own ? { no: 1, flights: 0, hull: 100, h: 0, log: [] } : { no: 1, none: true, flights: 0, hull: 100, h: 0, log: [] };
      S.park = []; S.bh = {}; S.nextNo = own ? 2 : 1;
    }
    S.prog = { n, h: S.prog ? 0 : Math.floor(S.proj.p * PROG_H / 100) };
  }
  return S.prog;
}
// ---------- Разработка своего типа ----------
export const DEV = [
  { t: 'Эскизный проект', ticks: 18, money: 15, ap: 1, parts: 0, bad: 'заказчик передумал, переделываем' },
  { t: 'Макет и комиссия', ticks: 36, money: 30, ap: 1, parts: 0, bad: 'замечания комиссии, ещё −10 млрд' },
  { t: 'Опытный борт', ticks: 72, money: 60, ap: 0, parts: 30, bad: 'поставщик сорвал срок' }
];
export const devOpen = S => Object.keys(S.cert || {}).length > 0;
export function startStage(S, name) {
  if (S.off || S.dead || !devOpen(S)) return false;
  if (!S.dev) {
    const n = String(name || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 24);
    if (!n || (S.cert || {})[n] || POOLS.flat().some(t => t.n === n)) return false;
    S.dev = { name: n, stage: 0 };
  }
  const d = S.dev, s = DEV[d.stage];
  if (!s || d.ready || S.ap < s.ap || S.parts < s.parts || S.money - s.money < -DEBT) return false;
  S.ap -= s.ap; S.money -= s.money; S.parts -= s.parts; d.ready = wall(S) + s.ticks; d.hit = false;
  say(S, 'Разработка «' + d.name + '»: ' + s.t.toLowerCase() + ', −' + s.money + ' млрд.');
  return true;
}
export function closeDev(S) { if (!S.dev || S.dev.stage >= 3) return; say(S, 'Разработка «' + S.dev.name + '» закрыта. Деньги не вернуть.'); S.dev = null; }
function devTick(S) {
  const d = S.dev; if (!d || !d.ready || wall(S) < d.ready) return;
  const s = DEV[d.stage];
  if (!d.hit && rnd(S, 10) < 3) { // одна неприятность на этап
    d.hit = true; say(S, '«' + d.name + '»: ' + s.bad + '.');
    if (d.stage === 1) S.money -= 10; else { d.ready = wall(S) + Math.round(s.ticks / 2); return; }
  }
  d.stage++; d.ready = null;
  say(S, '«' + d.name + '»: этап «' + s.t + '» готов.' + (d.stage === 3 ? ' Опытный борт ждёт испытаний.' : ''));
}
// ---------- Ремонт испытательного борта: каждый раз максимум ресурса падает на 10% ----------
export const canRepair = S => { const b = S.tb; return !b.none && wall(S) >= (b.ready || 0) && b.hull < (b.max || 100) - 10; };
export const repairCost = S => Math.max(1, Math.round((S.tb.cost || buildCost(S)) * ((S.tb.max || 100) - S.tb.hull) / 100));
export function repairBoard(S) {
  slot(S); const cost = repairCost(S), b = S.tb;
  if (S.off || S.dead || certified(S) || !canRepair(S) || S.money - cost < -DEBT) return false;
  const t = Math.ceil(6 * ((b.max || 100) - b.hull) / 100);
  S.money -= cost; b.max = (b.max || 100) - 10; b.hull = b.max; b.ready = wall(S) + t; b.fix = true;
  say(S, 'Борт №' + b.no + ' в ремонте, −' + cost + ' млрд. Ресурс будет ' + b.hull + '%.');
  return true;
}
export function slot(S) {
  if (!S.tb) { S.tb = { no: 1, none: true, flights: 0, hull: 100, h: 0, log: [] }; S.spins = 1; S.spinT = wall(S); }
  devTick(S); prog(S); if (S.tb.h == null) S.tb.h = 0;
  if (!S.park) { // переход на несколько бортов
    S.park = []; S.bh = {}; S.nextNo = S.tb.none ? S.tb.no : S.tb.no + 1;
    if (!S.tb.none) S.bh[S.tb.no] = S.tb.h;
    if (S.tb.prevH) S.bh[S.tb.no - 1] = S.tb.prevH;
  }
  // деньги возвращаются построенным бортам: 1, 4, 7… сразу, остальным после 100 ч у предыдущего
  for (const b of boards(S)) if (!b.paid && b.cost && wall(S) >= (b.ready || 0) && freeBoard(S, b.no)) { b.paid = true; S.money += b.cost; say(S, 'Борт №' + b.no + ': ' + b.cost + ' млрд возмещены.'); }
  while (wall(S) - S.spinT >= SPIN_TICKS) { S.spinT += SPIN_TICKS; S.spins = Math.min(SPIN_MAX, S.spins + 1); }
  return S.tb;
}
export const boardReady = S => { const b = slot(S); return !b.none && wall(S) >= (b.ready || 0); };
export const buildCost = S => Math.round(20 * ep(month(S)).cost);
export const funded = no => no % 3 === 1; // НИОКР возмещает борта 1, 4, 7…
export const freeBoard = (S, no) => funded(no) || ((S.bh || {})[no - 1] || 0) >= REFUND_H;
export const boards = S => [...(S.tb.none ? [] : [S.tb]), ...(S.park || [])].sort((a, b) => a.no - b.no);
// Мест под борты: сразу одно, второе после 40 ч программы, третье после 80 ч
export const BOARD_STEP = 40, BOARD_MAX = 3;
export const boardLimit = S => Math.min(BOARD_MAX, 1 + Math.floor(prog(S).h / BOARD_STEP));
export function buildBoard(S) {
  slot(S);
  const cost = buildCost(S), no = S.nextNo;
  if (S.off || S.dead || certified(S) || boards(S).length >= boardLimit(S) || S.money - cost < -DEBT) return false;
  S.money -= cost; S.nextNo++;
  const b = { no, flights: 0, hull: 100, h: 0, cost, ready: wall(S) + BUILD_TICKS, log: S.tb.log };
  if (S.tb.none) S.tb = b; else S.park.push(b);
  say(S, 'Заложен испытательный борт №' + no + ', −' + cost + ' млрд.' + (freeBoard(S, no) ? ' Деньги вернутся по окончании постройки.' : ''));
  return true;
}
export function pickBoard(S, no) {
  const i = (S.park || []).findIndex(b => b.no === no); if (i < 0) return;
  const next = S.park.splice(i, 1)[0];
  if (!S.tb.none) S.park.push(S.tb);
  next.log = S.tb.log; S.tb = next;
}
function logHours(S, h) {
  const b = S.tb, g = prog(S); b.h += h; S.bh[b.no] = b.h; g.h = Math.min(PROG_H, g.h + h);
  if (g.h >= PROG_H) {
    const n = testName(S); (S.cert = S.cert || {})[n] = true; gain(S, 20);
    say(S, 'Самолёт «' + n + '» сертифицирован: ' + PROG_H + ' ч отлётаны.');
    if (S.dev && n === S.dev.name) { (S.own = S.own || []).push({ n, kb: 'Ваше КБ', price: 90, T: 420 }); S.dev = null; say(S, '«' + n + '» идёт в серию. Это ваш самолёт.'); }
    else S.proj.p = 99.99;
  }
}
function writeOff(S) {
  const b = S.tb; say(S, 'Испытательный борт №' + b.no + ' списан.');
  const park = S.park || [];
  if (park.length) { const i = Math.max(0, park.findIndex(x => wall(S) >= (x.ready || 0))), next = park.splice(i, 1)[0]; next.log = b.log; S.tb = next; }
  else S.tb = { no: S.nextNo, none: true, flights: 0, hull: 100, h: 0, log: b.log };
}
export function spin(S) {
  if (S.off) return false;
  const b = slot(S); if (S.dead || S.spins < 1 || certified(S) || !boardReady(S)) return false;
  S.spins--;
  const lost = S.lost || 0; flight(S); b.flights++; S.app += 1;
  const red = S.reels[0] === S.reels[1] && RED.includes(S.reels[0]), sev = S.reels.reduce((a, r) => a + (FAILS.find(f => f[0] === r) || [0, 3])[1], 0) + (ep(month(S)).t > 1.2 ? 1 : 0);
  const h = red ? 0 : sev <= 6 ? 5 : 2;
  b.hull = Math.max(0, b.hull - (red ? 35 : sev > 6 ? 20 : sev > 4 ? 8 : 3));
  b.log.unshift([b.no, b.flights, (red ? 'красный отказ' : sev > 6 ? 'тяжёлый отказ' : sev > 4 ? 'замечания' : 'чисто') + ', +' + h + ' ч']); b.log = b.log.slice(0, 6);
  if (h) logHours(S, h);
  if ((S.lost || 0) > lost || b.hull <= 0) writeOff(S);
  clampAll(S); if (buffered(S)) { S.money = Math.max(0, S.money); S.favor = Math.max(30, S.favor); }
  return true;
}
function remember(S) {
  const s = score(S);
  (S.hist = S.hist || []).push([S.money, S.people, S.parts, S.favor, S.app, temp(S) * 10, s.sv, s.eff, S.imp].map(Math.round));
  S.hist = S.hist.slice(-14);
}

export const FLIGHTS = [
  { n: 'Рулёжки и подлёты', c: 2, parts: 0, p: 2, risk: .03 },
  { n: 'Полёт по программе', c: 6, parts: 2, p: 5, risk: .10 },
  { n: 'Предельные режимы', c: 12, parts: 5, p: 11, risk: .24 }
];
export const flightCost = (S, i) => Math.round(FLIGHTS[i].c * ep(month(S)).cost);
export const fieldRisk = (S, i) => Math.min(.7, FLIGHTS[i].risk * temp(S) * (1 + .3 * mods(S).obs + S.imp / 200) * (2 - slot(S).hull / 100));
export function testFlight(S, i) {
  if (S.off) return false;
  const f = FLIGHTS[i], b = slot(S), cost = flightCost(S, i);
  if (!f || S.dead || certified(S) || !boardReady(S) || (!S.half && S.ap < 1) || S.money - cost < -DEBT || S.parts < f.parts) return false;
  const risk = fieldRisk(S, i), field = nxt(S) < risk, soft = buffered(S) ? 3 : 1;
  if (S.half) S.half = false; else { S.ap -= 1; S.half = true; } // одно внимание на два вылета
  S.money -= cost; S.parts -= f.parts; S.app += 1; b.flights++;
  if (field) {
    b.hull -= 50; S.money -= 15 / soft; S.parts -= 8 / soft; S.favor -= 5 / soft; S.proj.p -= 8 / soft; gain(S, 1);
    say(S, 'Борт №' + b.no + ' сел в поле (' + f.n.toLowerCase() + '). Коровы не пострадали, бюджет пострадал.');
  } else { logHours(S, FLIGHT_H[i]); b.hull -= i * 3 + 1; if (i === 2) gain(S, 8); say(S, 'Борт №' + b.no + ': ' + f.n.toLowerCase() + ' пройдены, +' + FLIGHT_H[i] + ' ч.'); }
  b.log.unshift([b.no, b.flights, field ? 'сел в поле' : f.n.toLowerCase()]); b.log = b.log.slice(0, 6);
  if (b.hull <= 0) { S.lost = (S.lost || 0) + 1; writeOff(S); }
  clampAll(S); if (buffered(S)) { S.money = Math.max(0, S.money); S.favor = Math.max(30, S.favor); }
  return field ? 'field' : 'ok';
}

const RED = ['Критический перевес', 'Помпаж двигателя', 'Двойной отказ резерва'];
export const FAILS = [['Отказ радиовысотомера',1],['Помпаж двигателя',2],['Программный сбой',1],['Отказ СДУ',3],['Отказ насоса',1],['Разгерметизация',3],['Отказ генератора',2],['Ложный пожар двигателя',1],['Критический перевес',2],['Двойной отказ резерва',3]];

// Ориентировочные вилки по мотивам УК РФ (месяцы = реальные часы). thr: УДО после 1/thr срока. Перед релизом сверить с актуальной редакцией.
export const ARTS = [
  { a: 'ст. 292 ч.1 УК РФ, служебный подлог', o: 'должностной подлог', lo: 6, hi: 24, thr: 3 },
  { a: 'ст. 285 ч.1 УК РФ, злоупотребление полномочиями', o: 'злоупотребление должностью', lo: 12, hi: 48, thr: 3 },
  { a: 'ст. 290 ч.2 УК РФ, получение взятки', o: 'получение взятки', lo: 24, hi: 72, thr: 2 },
  { a: 'ст. 160 ч.4 УК РФ, растрата', o: 'хищение (растрата)', lo: 36, hi: 120, thr: 2 },
  { a: 'ст. 159 ч.4 УК РФ, мошенничество', o: 'хищение (мошенничество)', lo: 60, hi: 120, thr: 2 },
  { a: 'ст. 263 УК РФ, нарушение правил безопасности воздушного транспорта', o: 'нарушение правил полётов', lo: 12, hi: 60, thr: 3 }
];

const PASSIVE = [
  [['Распад кооперации: поставщики остались в других странах. Узлы −10.', S => { S.parts -= 10; }], ['Заказы упали, серия стоит. −6 млрд.', S => { S.money -= 6; }], ['Конструкторы уходят в коммерцию. Люди −8.', S => { S.people -= 8; }]],
  [['Серия выручает: небольшая партия. +10 млрд.', S => { S.money += 10; }], ['Задержка зарплат. Люди −6, инстанции −4.', S => { S.people -= 6; S.favor -= 4; }], ['Появились инвесторы с идеей «зато быстро». Аппетит +6.', S => { S.app += 6; }]],
  [['Кризис 1998 года: рубль обесценился, узлы подорожали. −15 млрд.', S => { S.money -= 15; }], ['Авиакомпании не платят. −8 млрд.', S => { S.money -= 8; }], ['Ушли лучшие испытатели. Люди −8.', S => { S.people -= 8; }]],
  [['Растут перевозки: авиакомпаниям нужны машины. +14 млрд.', S => { S.money += 14; }], ['Заговорили об объединении КБ в одну корпорацию. Инстанции +6.', S => { S.favor += 6; }], ['Рынок оживает, возвращаются люди. Люди +6.', S => { S.people += 6; }]],
  [['Мировой кризис: заказчики откладывают платежи. −10 млрд.', S => { S.money -= 10; }], ['Банки закрыли кредитные линии. Инстанции −4.', S => { S.favor -= 4; }], ['Перевозки сократились, заказы на ремонт горят. −6 млрд.', S => { S.money -= 6; }]],
  [['Рынок отскочил: новые договоры. +14 млрд.', S => { S.money += 14; }], ['Нашлись иностранные партнёры по узлам. Узлы +8.', S => { S.parts += 8; }], ['Государственная программа поддержки отрасли. +10 млрд.', S => { S.money += 10; }]],
  [['Зарубежный поставщик приостановил отгрузки. Узлы −12.', S => { S.parts -= 12; }], ['Заказчик требует отечественные узлы: проект −3%.', S => { S.proj.p -= 3; }], ['Специалисты ушли в смежные отрасли. Люди −8.', S => { S.people -= 8; }]],
  [['Ограничения на поставки электроники. Узлы −15.', S => { S.parts -= 15; }], ['Платёжные сложности с зарубежными партнёрами. −10 млрд.', S => { S.money -= 10; }], ['Параллельные поставки выручили. Узлы +10.', S => { S.parts += 10; }]],
  [['Первые серийные узлы отечественного производства. Узлы +10.', S => { S.parts += 10; }], ['Государственная программа импортозамещения: транш. +16 млрд.', S => { S.money += 16; }], ['Сертификационные испытания затягиваются: проект −3%.', S => { S.proj.p -= 3; }]]
];

const KIND = { n: 'нормально', g: 'повезло', b: 'плохо', a: 'абсурд' };
const say = (S, t) => { S.log.unshift(fmt(month(S)) + ': ' + t); S.log = S.log.slice(0, 300); if (S._lines) S._lines.push(t); };
export const odds = S => { const t = ep(month(S)).t, b = Math.min(.45, .18 * t), a = Math.min(.15, .05 * t), g = clamp(.22 / t, .1, .35); return { g, b, a, n: 1 - g - b - a }; };
const fate = S => { const o = odds(S), r = nxt(S); return r < o.a ? 'a' : r < o.a + o.b ? 'b' : r < o.a + o.b + o.g ? 'g' : 'n'; };
const clampAll = S => { S.people = clamp(S.people, 0, 100); S.parts = clamp(S.parts, 0, 100); S.favor = clamp(S.favor, 0, 100); S.app = clamp(S.app, 0, 100); S.imp = clamp(S.imp, 0, 100); S.proj.p = S.cert && S.cert[S.proj.n] ? clamp(S.proj.p, 0, 99.99) : testName(S) === S.proj.n ? Math.min(99.99, prog(S).h * 100 / PROG_H) : 0; S.ap = clamp(S.ap, 0, AP_MAX); };
export const Q = S => S.money > 0 ? Math.max(.25, Math.min(S.people, S.parts) / 100) * (S.jail ? .7 : 1) : .12;

// ---------- Эволюция техники ----------
// Четыре ветки поколений. Новое поколение открывается с определённого года (at — месяц от января 1991) и изучается в реальном времени.
// Каждое поколение даёт постоянный плюс, но требует содержания и меняет зависимость от импорта: прогресс не бесплатен.
// Если не развиваться, техника отстаёт от эпохи, и самолёты продаются хуже.
export const BRANCHES = [
  { k: 'frame', n: 'Планер и материалы', bonus: '+10% к цене самолёта', gens: [
    { n: 'Алюминиевые сплавы', at: 0 },
    { n: 'Современные сплавы и обработка', at: 96, cost: 30, T: 144, imp: 10 },
    { n: 'Композитное крыло', at: 228, cost: 55, T: 216, imp: 20 },
    { n: 'Отечественные композиты', at: 372, cost: 70, T: 288, imp: -25 }] },
  { k: 'engines', n: 'Двигатели', bonus: '−10% расход узлов', gens: [
    { n: 'Д-30КУ и ПС-90А', at: 0 },
    { n: 'ПС-90А2', at: 120, cost: 35, T: 144, imp: 5 },
    { n: 'ПД-14', at: 276, cost: 60, T: 240, imp: 15 },
    { n: 'ПД-8 и ПД-35', at: 372, cost: 70, T: 288, imp: -20 }] },
  { k: 'avionics', n: 'Авионика', bonus: '−10% убыль людей', gens: [
    { n: 'Бортинженер и стрелочные приборы', at: 0 },
    { n: 'Цифровая кабина без бортинженера', at: 60, cost: 30, T: 144, imp: 10, done: S => { S.people -= 6; return 'Бортинженеры уходят в запас. Люди −6.'; } },
    { n: 'Интегрированная модульная авионика', at: 204, cost: 55, T: 216, imp: 25 },
    { n: 'Отечественная электроника и авионика', at: 372, cost: 70, T: 288, imp: -30 }] },
  { k: 'prod', n: 'Производство', bonus: '+12% к скорости сборки', gens: [
    { n: 'Ручная сборка и макеты', at: 0 },
    { n: 'Станки с ЧПУ', at: 72, cost: 28, T: 144, imp: 10 },
    { n: 'Цифровое проектирование и двойник', at: 240, cost: 55, T: 216, imp: 15 },
    { n: 'Автоматизированная сборка', at: 372, cost: 70, T: 288, imp: -10 }] }
];
export function mods(S) {
  const mo = month(S), [f, en, av, pr] = S.tech; let obs = 0;
  BRANCHES.forEach((B, i) => { const top = B.gens.reduce((a, g, k) => g.at <= mo ? k : a, 0); obs += Math.max(0, top - S.tech[i] - 1); });
  return { price: (1 + .10 * f) * Math.max(.5, 1 - .08 * obs), partsUse: 1 - .10 * en, peopleUse: 1 - .10 * av, speed: 1 + .12 * pr, upkeep: .012 * (f + en + av + pr), obs };
}
export const nextGen = (S, b) => BRANCHES[b].gens[S.tech[b] + 1] || null;
export const genCost = (S, g) => Math.round(g.cost * ep(month(S)).cost);
export function startResearch(S, b) {
  if (S.off) return false;
  const g = BRANCHES[b] && nextGen(S, b); if (!g || S.dead || S.ap < 1 || S.research || g.at > month(S) || S.money < genCost(S, g)) return false;
  S.ap -= 1; S.money -= genCost(S, g); S.research = { b, left: g.T, tot: g.T };
  say(S, 'Начали изучать «' + g.n + '»: ' + BRANCHES[b].n + '. Около ' + Math.round(g.T / 6) + ' ч при полных силах.'); return true;
}
function finishResearch(S) {
  const b = S.research.b; S.tech[b]++; const g = BRANCHES[b].gens[S.tech[b]]; S.imp = clamp(S.imp + g.imp, 0, 100); S.research = null;
  say(S, 'Освоено: «' + g.n + '»' + (g.imp > 0 ? '. Зависимость от импорта +' + g.imp : g.imp < 0 ? '. Зависимость от импорта ' + g.imp : '') + '.');
  if (g.done) say(S, g.done(S));
}

// ---------- Контракты на поставку ----------
// sell — поставить заказчику N самолётов к сроку (аванс, премия к цене, штраф за срыв).
// aft — сервис и запчасти: раз в 6 часов отдаёте узлы за деньги.
// buy — поставщик раз в 6 часов привозит узлы по твёрдой цене, но может сорвать (особенно под ограничениями).
export const LIMIT = { buy: 5, sell: 3, mod: 2, aft: 4 }, MAX_ACTIVE = 14, CONTRACT_PERIOD = 36;
const CUST = [['Аэрофлот','Региональная авиакомпания','Минтранс'], ['Региональная авиакомпания','Грузовой перевозчик','Администрация области'], ['Авиакомпания с долгами','Государственный заказчик','Лизинговая контора'], ['Аэрофлот','Региональная авиакомпания','Лизинговая компания'], ['Аэрофлот','Лизинговая компания','Региональная авиакомпания'], ['Аэрофлот','ГТЛК','Региональная авиакомпания'], ['Аэрофлот','ГТЛК','Государственный заказчик'], ['Аэрофлот','ГТЛК','Спецзаказчик'], ['Аэрофлот','ГТЛК','Региональный перевозчик']];
const SUPP = ['Смежный завод', 'Приборный завод', 'Металлургический комбинат'];
function genContract(S, kind) {
  const mo = month(S), e = ep(mo), ci = epI(mo), m = mods(S), r = kind ? { sell: 0, aft: 40, buy: 70, mod: 100 }[kind] : rnd(S, 100);
  const o = { id: 'c' + Math.floor(nxt(S) * 1e6).toString(36), taken: false, ttl: 144, day: 1, miss: 0 };
  if (r < 40) { o.kind = 'sell'; o.cust = CUST[ci][rnd(S, 3)]; o.n = 1 + rnd(S, 2); o.per = Math.round(S.proj.price * e.inc * m.price * (1.25 + nxt(S) * .3)); o.adv = Math.round(o.per * o.n * .25); o.dl = Math.round(o.n * S.proj.T * (1.05 + nxt(S) * .45)); o.pen = o.adv + 10; o.left = o.n; }
  else if (r < 70) { o.kind = 'aft'; o.cust = CUST[ci][rnd(S, 3)]; o.q = 4 + rnd(S, 3); o.pay = Math.round(o.q * 1.4); o.left = 8 + rnd(S, 5); o.pen = 12; }
  else if (r >= 100) { o.kind = 'mod'; o.cust = CUST[ci][rnd(S, 3)]; o.q = 15 + rnd(S, 11); o.work = 36 + rnd(S, 37); o.dl = o.work * 3; o.pay = Math.round(o.q * 2.4 * e.inc); o.pen = 14; }
  else { o.kind = 'buy'; o.cust = e.sanc > 0 && rnd(S, 2) ? 'Параллельный поставщик' : SUPP[rnd(S, 3)]; o.q = 8 + rnd(S, 5); o.c = Math.round(o.q * .5); o.left = 6 + rnd(S, 5); }
  return o;
}
export const activeContracts = S => S.contracts.filter(c => c.taken);
export const contractNeed = (S, c) => c.kind === 'aft' ? (S.parts >= 10 ? '' : 'нужен запас узлов от 10') : c.kind === 'mod' ? (S.parts >= c.q ? '' : 'нужно узлов: ' + c.q) : c.kind === 'buy' ? (S.money >= 2 * c.c ? '' : 'не хватает денег') : '';
export function takeContract(S, id) {
  if (S.off) return false;
  const c = S.contracts.find(x => x.id === id); if (!c || c.taken || S.dead || S.ap < 1 || activeContracts(S).filter(x => x.kind === c.kind).length >= LIMIT[c.kind] || contractNeed(S, c)) return false;
  S.ap -= 1; if (c.kind === 'sell') c.dl += activeContracts(S).filter(x => x.kind === 'sell').reduce((a, x) => a + x.left, 0) * S.proj.T;
  c.taken = true; c.ttl = 999;
  if (c.kind === 'mod') { S.parts -= c.q; say(S, 'Модернизация для «' + c.cust + '»: узлы −' + c.q + '.'); return true; }
  if (c.kind === 'sell') { S.money += c.adv; say(S, 'Контракт: «' + c.cust + '», ' + c.n + ' самолёт(а), аванс +' + c.adv + ' млрд, срок около ' + Math.round(c.dl / 6) + ' ч.'); }
  else say(S, 'Контракт: «' + c.cust + '», ' + (c.kind === 'aft' ? 'сервис и запчасти' : 'поставка узлов вам') + ', ' + c.left + ' поставок раз в 6 часов.');
  return true;
}
export const cancelFine = c => c.kind === 'buy' ? 2 * c.c : c.pen;
export function cancelContract(S, id) {
  if (S.off) return false;
  const c = S.contracts.find(x => x.id === id); if (!c || !c.taken || S.dead) return false;
  S.money -= cancelFine(c); S.favor -= 4; S.contracts = S.contracts.filter(x => x !== c); clampAll(S);
  if (buffered(S)) { S.money = Math.max(0, S.money); S.favor = Math.max(30, S.favor); }
  say(S, 'Расторгли контракт с «' + c.cust + '». Штраф −' + cancelFine(c) + ' млрд, инстанции −4.'); return true;
}
function contractsTick(S, e) {
  const gone = [];
  for (const c of S.contracts) {
    if (!c.taken) { if (!c.day) { c.day = 1; c.ttl = 144; } c.ttl--; if (c.ttl <= 0) gone.push(c); continue; }
    if (c.kind === 'mod') {
      c.work -= clamp(S.people / 100, .3, 1); c.dl--;
      if (c.work <= 0) { S.money += c.pay; S.favor += 5; gain(S, 20); gone.push(c); say(S, 'Борт «' + c.cust + '» модернизирован: +' + c.pay + ' млрд, инстанции +5.'); }
      else if (late(S, c)) gone.push(c);
    }
    else if (c.kind === 'sell') { c.dl--; if (late(S, c)) gone.push(c); }
    else if (S.t % CONTRACT_PERIOD === 0) {
      if (c.kind === 'aft') {
        if (S.parts >= c.q) { S.parts -= c.q; S.money += c.pay; }
        else { c.miss++; S.favor -= 2; say(S, 'Не хватило узлов для сервиса «' + c.cust + '». Инстанции −2.'); if (c.miss >= 3) { S.money -= c.pen; S.favor -= 6; gone.push(c); say(S, '«' + c.cust + '» расторг сервисный контракт. Штраф −' + c.pen + ' млрд, инстанции −6.'); continue; } }
        if (--c.left <= 0) { S.favor += 4; gone.push(c); say(S, 'Сервисный контракт «' + c.cust + '» выполнен. Инстанции +4.'); }
      } else {
        const rel = clamp(.92 - e.sanc * .25 * (.5 + S.imp / 100), .5, .95);
        if (nxt(S) < rel) { S.parts += c.q; S.money -= c.c; } else { S.money -= Math.round(c.c / 2); c.miss++; say(S, '«' + c.cust + '» сорвал поставку узлов, предоплата пропала.'); }
        if (--c.left <= 0) { gone.push(c); say(S, 'Контракт на поставку узлов с «' + c.cust + '» завершён.'); }
      }
    }
  }
  if (gone.length) S.contracts = S.contracts.filter(c => !gone.includes(c));
  // по каждому виду всегда есть предложение, пока не достигнут лимит
  if (S.t % 6 === 0) for (const k in LIMIT) { const same = S.contracts.filter(c => c.kind === k); if (same.filter(c => c.taken).length < LIMIT[k] && !same.some(c => !c.taken)) S.contracts.push(genContract(S, k)); }
}

// ---------- Действия игрока (стоят единицу внимания) ----------
export const ACT_ORDER = ['hire', 'parts', 'favor', 'gig', 'pray', 'report'];
export const ACT = {
  hire: { t: 'Нанять людей', c: 5, d: 'Люди +12 и обычный набор проблем.', fx: {
    n: S => { S.people += 12; return 'Набрали инженеров. Люди +12.'; },
    g: S => { S.people += 20; return 'Вернулся ветеран и привёл учеников. Люди +20.'; },
    b: S => { S.people += 5; S.app += 4; return 'Взяли родственников нужных людей. Люди +5, аппетит +4.'; },
    a: S => { S.people += 12; S.favor += 8; S.app += 8; return 'Зять проверяющего зачислен в конструкторы. Люди +12, инстанции +8, аппетит +8.'; } } },
  parts: { t: 'Достать узлы', c: 5, d: 'Узлы +14, если повезёт с поставщиком.', fx: {
    n: S => { S.parts += 14; return 'Узлы нашлись. Узлы +14.'; },
    g: S => { S.parts += 24; return 'Склад закрывающегося завода отдали за копейки. Узлы +24.'; },
    b: S => { S.parts += 4; S.money -= 4; return 'Привезли не те узлы. Узлы +4, −4 млрд.'; },
    a: S => { S.parts += 14; S.proj.p -= 3; return 'Узлы с другими допусками, переделываем стыковку. Узлы +14, проект −3%.'; } } },
  favor: { t: 'Задобрить инстанции', c: 4, d: 'Доверие растёт, аппетит системы тоже.', fx: {
    n: S => { S.favor += 14; S.app += 8; return 'Согласования идут легче. Инстанции +14, аппетит +8.'; },
    g: S => { S.favor += 22; S.app += 6; return 'Вас запомнили с лучшей стороны. Инстанции +22, аппетит +6.'; },
    b: S => { S.app += 8; return 'Взяли и ничего не сделали. Аппетит +8.'; },
    a: S => { S.favor -= 10; S.force = true; return 'Проверяющий оказался честным и всё записал. Инстанции −10, жди проверку.'; } } },
  gig: { t: 'Взять халтуру', c: 0, d: 'Деньги за счёт людей и узлов. Всегда в минус по ресурсам.', fx: {
    n: S => { S.money += 14; S.people -= 3; S.parts -= 6; return 'Сделали ремонт на стороне. +14 млрд, люди −3, узлы −6.'; },
    g: S => { S.money += 22; S.people -= 3; S.parts -= 6; return 'Заказчик заплатил вперёд. +22 млрд, люди −3, узлы −6.'; },
    b: S => { S.money += 6; S.people -= 6; S.parts -= 8; return 'Недоплатили и ещё задержали. +6 млрд, люди −6, узлы −8.'; },
    a: S => { S.parts -= 12; return 'Заказчик исчез вместе с деталями. Узлы −12, денег нет.'; } } },
  test: { t: 'Лётные испытания', c: 3, d: 'Три барабана отказов.' },
  pray: { t: 'Помолиться', c: 0, d: 'Вернётся внимание, упадёт аппетит, или часовня: построить либо освятить.', fx: {} },
  report: { t: 'Подготовить отчёт', c: 0, d: 'Аппетит меняется на −15…+15. Как прочтут.', fx: {} }
};
function flight(S) {
  const f = [0, 0, 0].map(() => FAILS[rnd(S, FAILS.length)]); S.reels = f.map(x => x[0]);
  const T = temp(S), risk = Math.min(.5, (.07 + .05 * mods(S).obs + S.imp / 500) * T);
  if (nxt(S) < risk) {
    const red = RED[rnd(S, 3)], soft = buffered(S) ? 3 : 1; S.reels = [red, red, red];
    S.proj.p -= 8 / soft; S.money -= 12 / soft; S.parts -= 6 / soft; gain(S, 5);
    say(S, '[' + T + '] КРАСНЫЙ ОТКАЗ: ' + red + '.' + (soft > 1 ? ' Лётчики ещё не облетали, а приказ уже есть: так бывает в январе.' : '')); return;
  }
  const sev = f.reduce((a, x) => a + x[1], 0) + (ep(month(S)).t > 1.2 ? 1 : 0), n = testName(S) + ': ';
  if (sev <= 4) { S.proj.p += 6; say(S, '[повезло] ' + n + 'испытания прошли чисто. +5 ч.'); return; }
  else if (sev <= 6) { S.proj.p += 2; S.money -= 3; say(S, '[нормально] ' + n + 'замечания комиссии. +5 ч, −3 млрд.'); }
  else { S.proj.p -= 4; S.money -= 10; say(S, '[плохо] ' + n + 'тяжёлый отказ. +2 ч, −10 млрд.'); if (rnd(S, 4) === 0) { S.lost = (S.lost || 0) + 1; gain(S, 1); S.proj.p -= 12; S.money -= 25; say(S, '[абсурд] Посадка в поле. Опытный образец потерян: −25 млрд.'); } }
}
export function act(S, k) {
  if (S.off) return false;
  const a = ACT[k]; if (!a || S.dead || S.ap < 1) return false;
  if (k === 'gig' && S.jail) { say(S, 'Из-под стражи халтуру не возьмёшь.'); return false; }
  S.ap -= 1; S.money -= Math.round(a.c * ep(month(S)).cost);
  if (k === 'test') flight(S);
  else if (k === 'report') { const v = rnd(S, 31) - 15; S.app += v; say(S, 'Отчёт подан: аппетит ' + (v > 0 ? '+' : '') + v + '.'); }
  else if (k === 'pray') { // ровно один из трёх исходов
    const r = rnd(S, 4);
    if (r === 0) { S.ap += 1; say(S, 'Помолились: внимание вернулось.'); }
    else if (r === 1) { const v = 2 + rnd(S, 19); S.app = Math.max(0, S.app - v); say(S, 'Молитва услышана наверху: аппетит −' + v + '.'); }
    else if (r === 2) { S.money -= 12; say(S, 'Построили часовню у взлётной полосы. −12 млрд.'); }
    else { S.money -= 10; S.favor += 10; say(S, 'Часовню освятили при проверяющих. −10 млрд, инстанции +10.'); }
  }
  else { const f = fate(S); say(S, '[' + KIND[f] + '] ' + a.fx[f](S)); }
  if (k === 'test') S.app += 1;
  clampAll(S); if (buffered(S)) { S.money = Math.max(0, S.money); S.favor = Math.max(30, S.favor); } return true;
}

// ---------- События, на которые надо отреагировать ----------
const sit = S => {
  const a = ARTS[rnd(S, ARTS.length)], m = a.lo + rnd(S, a.hi - a.lo + 1);
  S.jail = { a: S.t >= 72 * 6 ? a.a : 'УК РСФСР: ' + a.o, tot: m * 6, left: m * 6, thr: a.thr, tried: false, months: m };
  S.people -= 10; S.favor -= 15; say(S, 'Вы сели. ' + S.jail.a + ': ' + fmtM(m) + ' (около ' + m + ' ч реального времени). Внимания выдают меньше, халтура закрыта.');
};
export const EVDEF = {
  check: { t: 'Проверка', d: 'Комиссия нашла перерасход и странные траты. Чистого выхода нет.', def: 1, ch: [
    { l: 'Решить вопрос', s: '−25 млрд, аппетит +10. Сработает не всегда.', need: S => S.money >= 25 && !S.ev.f.b, run: S => {
      S.money -= 25; S.app += 10;
      if (nxt(S) < clamp(.55 + S.favor / 300, .4, .8)) { S.favor += 5; say(S, 'Проверку закрыли вопросом на 25 млрд. Аппетит +10.'); return true; }
      S.ev.f.b = 1; say(S, 'Деньги взяли, а проверяющий всё равно доложил. Остались козёл отпущения и скамья.'); return false; } },
    { l: 'Назначить виноватого', s: 'Шанс 65%. Люди −15, инстанции −10.', need: S => !S.ev.f.g, run: S => {
      if (nxt(S) < .65) { S.people -= 15; S.favor -= 10; say(S, 'Нашли виноватого. Часть людей потеряна.'); return true; }
      S.ev.f.g = 1; say(S, 'Козёл отпущения не нашёлся: виноватый оказался слишком нужным.'); return false; } },
    { l: 'Сесть самому', s: 'Статья и срок выпадают случайно.', need: () => true, run: S => { sit(S); return true; } }],
    auto: S => { const d = EVDEF.check; if (!d.ch[1].need(S) || !d.ch[1].run(S)) { if (S.ev) sit(S); } } },
  order: { t: 'Срочный заказ', d: 'Авиакомпания просит срочную доработку машины.', def: 1, ch: [
    { l: 'Взять', s: '+18 млрд, люди −6, узлы −8.', need: () => true, run: S => { S.money += 18; S.people -= 6; S.parts -= 8; say(S, 'Взяли срочный заказ. +18 млрд, люди −6, узлы −8.'); return true; } },
    { l: 'Отказаться', s: 'Инстанции −4.', need: () => true, run: S => { S.favor -= 4; say(S, 'Отказались от срочного заказа. Инстанции −4.'); return true; } }] },
  supplier: { t: 'Поставщик срывает отгрузку', d: 'Партия узлов застряла, обещают «на днях».', def: 1, ch: [
    { l: 'Заплатить за срочность', s: '−10 млрд, узлы +10.', need: S => S.money >= 10, run: S => { S.money -= 10; S.parts += 10; say(S, 'Заплатили за срочную доставку. −10 млрд, узлы +10.'); return true; } },
    { l: 'Ждать', s: 'Узлы −10.', need: () => true, run: S => { S.parts -= 10; say(S, 'Ждали, узлы не пришли. Узлы −10.'); return true; } }] },
  engineer: { t: 'Уходит ведущий инженер', d: 'Его зовут в частную фирму.', def: 1, ch: [
    { l: 'Повысить зарплату', s: '−8 млрд.', need: S => S.money >= 8, run: S => { S.money -= 8; say(S, 'Инженера удержали. −8 млрд.'); return true; } },
    { l: 'Отпустить', s: 'Люди −10.', need: () => true, run: S => { S.people -= 10; say(S, 'Инженер ушёл. Люди −10.'); return true; } }] },
  ministry: { t: 'Приехали из министерства', d: 'Хотят посмотреть цех и «поговорить о перспективах».', def: 1, ch: [
    { l: 'Принять как положено', s: '−5 млрд, инстанции +10, аппетит +6.', need: S => S.money >= 5, run: S => { S.money -= 5; S.favor += 10; S.app += 6; say(S, 'Приняли как положено. −5 млрд, инстанции +10, аппетит +6.'); return true; } },
    { l: 'Показать цех и всё', s: 'Инстанции −2.', need: () => true, run: S => { S.favor -= 2; say(S, 'Показали цех как есть. Инстанции −2.'); return true; } }] },
  grant: { t: 'Транш на развитие', d: 'Госпрограмма предлагает деньги под отчётность.', def: 1, ch: [
    { l: 'Взять', s: '+20 млрд, аппетит +10.', need: () => true, run: S => { S.money += 20; S.app += 10; say(S, 'Взяли транш. +20 млрд, аппетит +10.'); return true; } },
    { l: 'Не брать', s: 'Инстанции +4.', need: () => true, run: S => { S.favor += 4; say(S, 'От транша отказались: меньше отчётов. Инстанции +4.'); return true; } }] }
};
const EV_POOL = ['order', 'supplier', 'engineer', 'ministry', 'grant'];
export const EV_TICKS = 6;
// Сколько часов даётся на решение: бумажные дела ждут дольше, аварийные как раньше
const EV_LONG = ['check', 'ministry', 'grant'];
export const evHours = id => EV_LONG.includes(id) ? 3 : 1;
const evTicks = id => EV_TICKS * evHours(id);
export const evTime = id => evHours(id) === 1 ? 'около часа' : 'около ' + evHours(id) + ' часов';
function openEvent(S, id) { S.ev = { id, ttl: evTicks(id), f: {} }; say(S, 'Зовут: ' + EVDEF[id].t + '. На решение ' + evTime(id) + '.'); }
export function choose(S, i) {
  if (S.off) return false;
  if (!S.ev || S.dead) return false; const d = EVDEF[S.ev.id], c = d.ch[i];
  if (!c || !c.need(S)) return false;
  const isCheck = S.ev.id === 'check', scape = /коз/i.test(c.l);
  const done = c.run(S); if (done !== false && isCheck) { S.checks = (S.checks || 0) + 1; S.good = (S.good || 0) + (scape ? 1 : 0); gain(S, 10); }
  if (done !== false) S.ev = null; else S.ev.ttl += 2;
  clampAll(S); return true;
}
function expire(S) {
  const d = EVDEF[S.ev.id]; say(S, 'Время вышло, решили без вас: ' + d.t + '.');
  if (d.auto) d.auto(S); else { const c = d.ch[d.def]; c.run(S); }
  S.ev = null;
}
export const UDO_TICKS = 144;
export const udoWait = S => S.jail && S.jail.triedAt != null ? Math.max(0, S.jail.triedAt + UDO_TICKS - S.t) : 0;
export function udo(S) {
  if (S.off) return false;
  const j = S.jail; if (!j || S.ap < 1 || udoWait(S) || S.dead) return false;
  if ((j.tot - j.left) * j.thr < j.tot) { say(S, 'Рано: УДО возможно после отбытия 1/' + j.thr + ' срока.'); return false; }
  S.ap -= 1; S.money -= 10; j.triedAt = S.t;
  if (nxt(S) < clamp(.3 + S.favor / 200, .3, .75)) { S.jail = null; say(S, 'УДО одобрено: вы на свободе.'); } else say(S, 'В УДО отказали. Снова подать можно через 24 часа.');
  clampAll(S); return true;
}
export function jailBribe(S) {
  if (S.off) return false;
  const j = S.jail; if (!j || S.ap < 1 || S.dead) return false;
  S.ap -= 1; S.money -= 40; S.app += 10;
  if (nxt(S) < .35) { S.jail = null; say(S, 'Вопрос о досрочном выходе решён за 40 млрд. Вы на свободе.'); } else { j.left += 72; say(S, 'Взятка за выход не сработала: добавили ещё 12 месяцев.'); }
  clampAll(S); return true;
}

// ---------- Ход времени ----------
function die(S, why, text) { S.dead = { why, t: S.t, text }; say(S, text); }
export function drift(S) {   // ожидаемое изменение за тик без событий и доходов, для подсказок «через сколько кончится»
  const mo = month(S), e = ep(mo), h = hardOf(mo), m = mods(S), hit = e.sanc * (.3 + S.imp / 50);   // чем больше импорта в технике, тем больнее ограничения
  return { money: -((.10 + .05 * e.cost) * h + m.upkeep), people: -(e.leak / 100) * h * m.peopleUse, parts: -((e.dec + 6 * hit) / 100) * h * m.partsUse, favor: -(.02 + (S.app > 60 ? .03 : 0)) * h };
}
// Заводские выходные: 8 часов подряд. Начало (час UTC) выбирает игрок, по умолчанию 23:00 по Москве.
export const NIGHT_H = 8;
export const nightStart = (S, ms) => S.nsNext != null && ms >= S.nsAt ? S.nsNext : S.ns == null ? 20 : S.ns;
export const isNight = (ms, start = 20) => (Math.floor(ms / 36e5) - start + 48) % 24 < NIGHT_H;
// Новые часы действуют через сутки, чтобы нельзя было замораживать завод по желанию.
export function setNight(S, start, now) { S.ns = nightStart(S, now); S.nsNext = start; S.nsAt = now + 864e5; }
export const wall = S => S.w == null ? S.t : S.w;
function shift(S, lo, hi, who) {
  if (!S.cert || !S.cert[S.proj.n] || S.dead) return;
  const v = (lo + rnd(S, hi - lo + 1)) / 10; S.proj.p = Math.min(99.99, S.proj.p + v); say(S, who + ': проект +' + v + '%.');
}
// Опоздание: четверть штрафа сразу и ещё по четверти каждые 6 часов, через сутки контракт сорван
export const LATE_STEP = 36, LATE_MAX = 144;
function late(S, c) {
  if (c.dl > 0) return false;
  const over = -c.dl, q = Math.max(1, Math.round(c.pen / 4));
  if (over >= LATE_MAX) { S.money -= q * 2; S.favor -= 6; say(S, 'Контракт «' + c.cust + '» сорван после суток опоздания: ещё −' + q * 2 + ' млрд, инстанции −6.'); return true; }
  if (over % LATE_STEP === 0) { S.money -= q; S.favor -= 1; say(S, '«' + c.cust + '»: опоздание ' + over / 6 + ' ч, штраф −' + q + ' млрд.'); }
  return false;
}
// 4. ход выполнения: доля и сколько тиков ещё нужно
export function contractState(S, c) {
  if (c.kind === 'mod') { const w0 = Math.max(c.work0 || 0, c.work); c.work0 = w0; return { pct: 100 * (1 - c.work / w0), need: c.work / clamp(S.people / 100, .3, 1) }; }
  const list = S.contracts.filter(x => x.taken && x.kind === 'sell'), before = list.slice(0, list.indexOf(c)).reduce((a, x) => a + x.left, 0);
  const p = before ? 0 : S.proj.p, rate = 125 / S.proj.T * Q(S) * mods(S).speed;
  return { pct: Math.min(100, ((c.n - c.left) * 100 + p) / c.n), need: Math.max(0, (before + c.left) * 100 - S.proj.p) / Math.max(rate, .001) };
}
// 5. календарь проверок: часть известна заранее, внезапные остаются
const calDate = (S, from) => from + 72 + rnd(S, 217);
function calendar(S) {
  if (!S.cal) { S.cal = []; S.appSeen = S.app; }
  while (S.cal.length < 3) S.cal.push(calDate(S, S.cal.length ? Math.max(...S.cal) : wall(S)));
  if (S.app <= S.appSeen - 2) { // аппетит снизили: расписание перекраивают
    S.cal = S.cal.filter(() => rnd(S, 3) > 0).map(t => Math.max(wall(S) + 12, t + rnd(S, 145) - 72));
    S.appSeen = S.app; say(S, 'Инспекции переписали график проверок.');
    calendar(S);
  } else if (S.app > S.appSeen) S.appSeen = S.app;
  S.cal.sort((a, b) => a - b);
}
function tick(S, away) {
  S.w = wall(S) + 1;
  if (isNight(S.tickAt, nightStart(S, S.tickAt))) { if (S.w % AP_TICKS === 0) shift(S, 5, 10, 'Ночная смена'); if (S.w % AP_TICKS === 0) S.ap = S.jail ? Math.min(AP_MAX, S.ap + 3) : AP_MAX;
    if (S.ev) S.ev.ttl = evTicks(S.ev.id); // ночью вызов не сгорает: утром на него снова полный срок
    return; }
  const mo = month(S), h = hardOf(mo), k = 1, d = drift(S), e = ep(mo);
  S.t++;
  const app0 = S.app, T = temp(S);
  if (S.t % 6 === 0) { gain(S, 2); remember(S); }
  if (S.t % 18 === 0) { // квартальная премия: прогресс = среднее Выживаемости и Эффективности
    const p = score(S).progress, b = Math.round(p / 10) * (promo(S.tickAt) ? 2 : 1);
    if (b > 0) { S.money += b; say(S, (promo(S.tickAt) ? 'Новогодняя двойная квартальная премия: +' : 'Квартальная премия: +') + b + ' млрд (прогресс ' + p + ').'); }
  }
  slot(S);
  if (S.w % AP_TICKS === 0) S.ap = S.jail ? Math.min(AP_MAX, S.ap + 3) : AP_MAX;
  if (S.w % AP_TICKS === 0) shift(S, 5, 50, 'Доработки за 4 часа');
  // производство: упирается в самое слабое звено
  const m = mods(S);
  S.proj.p += 125 / S.proj.T * Q(S) * m.speed; // сборка на четверть быстрее
  if (S.proj.p >= 100 && S.cert && S.cert[S.proj.n]) {
    const c = S.contracts.find(x => x.taken && x.kind === 'sell' && x.left > 0), inc = c ? c.per : Math.round(S.proj.price * e.inc * m.price);
    S.money += inc; S.built++; gain(S, 15); S.app += 3; S.favor += 4; say(S, 'Сдан самолёт «' + S.proj.n + '»' + (c ? ' по контракту «' + c.cust + '»' : '') + '. +' + inc + ' млрд, инстанции +4.');
    if (c && --c.left <= 0) { gain(S, 20); S.favor += 6; S.contracts = S.contracts.filter(x => x !== c); say(S, 'Контракт «' + c.cust + '» выполнен: поставлено ' + c.n + '. Инстанции +6.'); }
    S.proj = pickProject(S);
  }
  if (S.research) { S.research.left -= clamp(S.people / 100, .3, 1) * (S.money > 0 ? 1 : .3); if (S.research.left <= 0) finishResearch(S); }
  contractsTick(S, e);
  if (m.obs > S.obs) say(S, 'Иномарки и новая техника обгоняют: отставание от эпохи ' + m.obs + '. Самолёты продаются хуже.');
  S.obs = m.obs;
  S.money += d.money * k; S.people += d.people * k; S.parts += d.parts * k; S.favor += d.favor * k; S.app -= .03; if (S.appSeen != null) S.appSeen -= .03;
  S.peak = Math.max(S.peak, S.money);
  if (S.jail) { S.people -= .03 * k; S.jail.left--; if (S.jail.left <= 0) { S.jail = null; say(S, 'Срок отбыт: вы вышли на свободу.'); } }
  // события приходят всегда. Если игрока нет, срок решения истекает, и предприятие решает за вас, обычно хуже
  const slow = Q(S) < .35, pc = Math.min(.6, (.0012 + S.app / 60000 + (slow ? .004 : 0)) * h);
  const rCheck = nxt(S), rEv = nxt(S), rPas = nxt(S);
  if (S.ev) { S.ev.ttl--; if (S.ev.ttl <= 0) expire(S); }
  else if (!S.jail && mo >= 12 && S.cal && S.cal[0] <= S.w) { S.cal.shift(); openEvent(S, 'check'); }
  else if (!S.jail) { if (mo >= 12 && (S.force || (S.app >= APP_GATE && rCheck < pc / 2 * (2 - Math.min(1.5, T))))) { S.force = false; openEvent(S, 'check'); } else if (rEv < .07 * T) openEvent(S, EV_POOL[rnd(S, EV_POOL.length)]); }
  calendar(S);
  if (rPas < .05 * T) { const ev = PASSIVE[epI(month(S))][rnd(S, 3)]; say(S, ev[0]); ev[1](S); }
  clampAll(S);
  if (mo < 12) S.app = app0;
  if (buffered(S)) { S.money = Math.max(0, S.money); S.favor = Math.max(30, S.favor); }
  if (S.money < -DEBT) die(S, 'bankrupt', 'Банкротство: долги больше, чем может вынести предприятие.');
  else if (S.people <= 0) die(S, 'empty', 'КБ опустело: некому работать.');
  else { S.zeroFavor = S.favor <= 0 ? (S.zeroFavor | 0) + 1 : 0; if (S.zeroFavor >= 72) die(S, 'closed', 'Предприятие закрыто решением инстанций: доверия не осталось.'); }
}
export function touch(S, now) { S.seen = now; }
// Догоняет время до момента now. Возвращает, сколько тиков прошло. Если игрока долго не было, собирает отчёт «пока вас не было».
export function advance(S, now) {
  S.off = isNight(now, nightStart(S, now));
  if (S.dead) return 0;
  let n = Math.floor((now - S.tickAt) / TICK_MS); if (n <= 0) return 0;
  let skipped = 0; if (n > MAX_AWAY) { skipped = n - MAX_AWAY; S.tickAt += skipped * TICK_MS; n = MAX_AWAY; }
  let before = null, awayTicks = 0; S._lines = [];
  for (let i = 0; i < n && !S.dead; i++) {
    S.tickAt += TICK_MS; const away = S.tickAt > S.seen + PRESENT_MS;
    if (away && !before) before = { money: S.money, people: S.people, parts: S.parts, favor: S.favor, built: S.built };
    if (away) awayTicks++;
    tick(S, away);
  }
  if (awayTicks >= 6 && before) S.report = { ticks: awayTicks, skipped, d: { money: S.money - before.money, people: S.people - before.people, parts: S.parts - before.parts, favor: S.favor - before.favor, built: S.built - before.built }, lines: S._lines.slice(0, 6), dead: !!S.dead };
  delete S._lines; return n;
}
export function newEnterprise(seed, now) {
  const S = { v: VERSION, r: seed >>> 0, born: now, tickAt: now, seen: now, t: 0, money: 100, people: 70, parts: 60, favor: 50, app: 15, ap: AP_MAX, proj: null, built: 0, peak: 100,
    tech: [0, 0, 0, 0], imp: 0, research: null, contracts: [], obs: 0,
    ev: null, jail: null, dead: null, force: false, zeroFavor: 0, report: null, reels: ['—', '—', '—'], log: [] };
  S.proj = pickProject(S);
  S.contracts.push(genContract(S));
  S.log.push('Январь 1991. Союза нет, заказов нет, а предприятие живое и просит заботы. Всего всегда будет не хватать.');
  return S;
}
// Подсказки для интерфейса
export const mood = S => {
  if (S.dead) return 'Закрыто';
  const w = Math.min(S.people, S.parts, S.favor, S.money > 0 ? Math.min(100, S.money * 2) : 0);
  return S.jail ? 'Руководитель под стражей' : S.ev ? 'Зовут, ждут решения' : w < 15 ? 'Едва живо' : w < 35 ? 'Тревожное' : w < 60 ? 'Держится' : 'Бодрое';
};
export const etaHours = (v, perTick) => perTick < 0 ? Math.max(0, v) / -perTick / 6 : Infinity;
export const ageHours = S => S.t / 6;