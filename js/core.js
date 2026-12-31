"use strict";
const $ = id => document.getElementById(id);
// 4.12: един генератор на случайни числа за целия симулатор (mulberry32) - с началото (RNG.seed) прегледът на записа
// повтаря упражнението точно; началото идва веднъж от Math.random при зареждане (или от записа)
// прегледът на запис (record.js): адрес с #replay - записът е в браузъра (icsi_rec_play)
const REPLAY_DATA = (() => { if (!/[#&]replay\b/.test(location.hash)) return null; try { return JSON.parse(localStorage.getItem("icsi_rec_play")); } catch (e) { return null; } })();
// записът (record.js): клавишите и бутоните - тези слушатели са първите в страницата (виждат всичко)
for (const type of ["keydown", "keyup", "pointerdown", "pointerup", "pointercancel", "click"]) window.addEventListener(type, e => recDom(e, type), true);
const RNG = { seed: REPLAY_DATA ? REPLAY_DATA.seed : (Math.random() * 4294967296) >>> 0, s: 0 };
RNG.s = RNG.seed;
function rndSeed(seed) { RNG.seed = RNG.s = seed >>> 0; }
function rnd() {
  let t = (RNG.s = (RNG.s + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const uni = (a, b) => a + rnd() * (b - a);                 // равномерно между a и b
const rPick = n => Math.floor(rnd() * n);                  // 0 … n − 1
// режим за всички етапи: „Изпит“ (лимит, обратно броене) или „Упражнение“ (без лимит, брои времето)
const GAME = { practice: false, rulesSource: T("вградени") };
// точки в режим „Изпит“: всяка клетка/сперматозоид започва със 100; всяка грешка се отнема веднъж,
// неуспешните проверки - всеки път, до таван; сумата на всички грешки в етапа е 100; изтекло време = 0
const SCORE = {
  start: 100, pass: 70,
  s2: { bad_morphology: 30, immotile: 25, damaged: 20, head_first: 10, bottom_drag: 5, failed_check: 5, failed_check_max: 10, out_of_drop: 10,
        lost: 30, needle_broken: 100, oil_drop: 20,
        // 4.10.1 (Тихомир): подвижен сперматозоид в иглата бяга (с опашката напред - към върха, с главата напред - навътре);
        // за всеки ~15 µm, които не е задържан, и за всеки засмукан в повече - точки (до *_max)
        in_needle_drift: 5, in_needle_drift_max: 20, extra_sperm: 10, extra_sperm_max: 100 },  // oil_drop: олио, изтласкано в капката                // lost: само в етап 5 - сперматозоидът излезе от иглата
  s3: { pb_position: 35, pb_focus: 35, wrong_height: 10, failed_check: 5, failed_check_max: 20, needle_broken: 100, out_of_drop: 100, holding_broken: 100 },
  s1: { immature_as_mii: 40, mii_as_immature: 30, wrong_maturity: 20, missed_anomaly: 15, false_anomaly: 10, pb_position: 15 },
  s4: { opposite_membrane: 25, damaged: 25, no_breach: 20, not_delivered: 15, medium: 5, inj_height: 5, failed_check: 5, failed_check_max: 5,
        two_sperm: 100, spilled: 15, oil_in_oocyte: 100, too_shallow: 10, too_deep: 10, out_of_drop: 100,
        released_out: 100, released_pvs: 100, re_puncture: 100, entry_zone: 100, needle_broken: 100, off_equator: 100, holding_broken: 100 },   // 4.10: големи грешки  // дълбочина (27.11)   // олио в ооцита: всички точки (11.11)                // два в един ооцит: клетката е 0; изгубен в средата (при няколко в иглата)
};
const PEN_LABEL = {
  bad_morphology: T("Сперматозоид с дефект на морфологията"), immotile: T("Неподвижен (нежизнеспособен) сперматозоид"),
  damaged: T("Повреден сперматозоид при обездвижването"), head_first: T("Влязъл с главата напред"), bottom_drag: T("Влачене на върха по дъното"),
  lost: T("Сперматозоидът излезе от иглата при резко движение"),
  in_needle_drift: T("Подвижен сперматозоид в иглата не е задържан"), extra_sperm: T("Засмукан сперматозоид в повече"),
  pb_position: T("Телцето не е на 12 или 6 часа"), pb_focus: T("Телцето е извън фокуса"), wrong_height: T("Хващане на грешна височина"),
  opposite_membrane: T("Пробита отсрещна мембрана"), damaged: T("Увреден ооцит (твърде много засмукване)"),
  no_breach: T("Изтласкване без потвърден пробив"), not_delivered: T("Сперматозоидът не е вкаран"), medium: T("Твърде много среда"),
  inj_height: T("Иглата не е на екватора при влизане"),
  two_sperm: T("Два сперматозоида в един ооцит"), spilled: T("Изгубен сперматозоид (излезе в средата)"),
  out_of_drop: T("Иглата излезе от капката"),
  needle_broken: T("Счупена игла (натиск в дъното)"), holding_broken: T("Счупена holding пипета (натиск в дъното)"),
  oil_drop: T("Изтласкано минерално олио в капката"), oil_in_oocyte: T("Минерално олио в ооцита"),
  out_of_drop: T("Ооцитът излезе от капката"),
  released_out: T("Сперматозоидът е изпуснат извън ооцита"), released_pvs: T("Сперматозоидът е изпуснат преди пробиване на вътрешната мембрана"),
  re_puncture: T("Ново пробиване след изтегляне на иглата"), entry_zone: T("Пробиване извън зоната около хоризонталната ос"), off_equator: T("Иглата докосна ооцита извън екватора"),
  too_shallow: T("Сперматозоидът е оставен твърде плитко"), too_deep: T("Сперматозоидът е оставен твърде дълбоко"),
};
// еднакви ключове с различен смисъл по етапи (напр. damaged): надписът на етапа има предимство
const PEN_LABEL_ST = { s2: { damaged: T("Повреден сперматозоид при обездвижването") }, s4: { damaged: T("Увреден ооцит (твърде много засмукване)") } };
const newPen = stage => ({ stage, items: [], checks: 0, n: {} });
// наказание, което се трупа (има ключ *_max в SCORE): брой × стойност, най-много *_max
function penVal(pen, k) {
  const t = SCORE[pen.stage], mx = t[k + "_max"];
  return mx != null && k !== "failed_check" ? Math.min(mx, ((pen.n || {})[k] || 1) * (t[k] || 0)) : (t[k] || 0);
}
const penLbl = (pen, k, l) => ((pen.n || {})[k] > 1 ? `${l} (${pen.n[k]})` : l);
function penalize(pen, key) {
  if (!pen) return;
  REC.log("pen", "", key === "failed_check" ? T("Неуспешна проверка") : PEN_LABEL[key] || key);
  if (key === "failed_check") { pen.checks++; return; }
  if (SCORE[pen.stage] && SCORE[pen.stage][key + "_max"] != null) { pen.n = pen.n || {}; pen.n[key] = (pen.n[key] || 0) + 1; }
  if (!pen.items.includes(key)) pen.items.push(key);
}
function penLost(pen) {
  const t = SCORE[pen.stage];
  return pen.items.reduce((a, k) => a + penVal(pen, k), 0) + Math.min(t.failed_check_max, pen.checks * t.failed_check);
}
const penScore = (pen, expired) => expired ? 0 : Math.max(0, SCORE.start - penLost(pen));
// 4.11.2 (Тихомир, 30.12): в „Изпит“ грешките и точките се виждат чак след „Провери“ (при всяко „Провери“ – натрупаното
// дотогава); в „Упражнение“ – веднага. Голямата грешка (прозорецът) – веднага и в двата режима.
function penSeen(...pens) { for (const p of pens) if (p) p.seen = { stage: p.stage, items: [...p.items], n: { ...(p.n || {}) }, checks: p.checks }; }
const penHidden = (pen, final) => !GAME.practice && !final && !pen.seen;
const penView = (pen, final) => GAME.practice || final ? pen : (pen.seen || { stage: pen.stage, items: [], n: {}, checks: 0 });
const examQuiet = kind => !GAME.practice && (kind === "err" || kind === "warn");   // съобщенията за грешки - само в „Упражнение“
const toastCls = kind => "toast " + (kind === "err" || kind === "check" ? "" : kind);
const HIDDEN_ERRS = () => T('<li class="empty">Ще се покажат при „Провери“</li>');
// 4.12: списъкът с грешки и точките - едно място за всички етапи. parts: [[част, тетрадка]] - етап 5 има три части
// („Сперматозоид: …“); другите - една, без име. score(тетрадки) - точките (етап 5 ги претегля по части)
function penRows(pen, part) {
  const t = SCORE[pen.stage], lbl = k => penLbl(pen, k, (PEN_LABEL_ST[pen.stage] || {})[k] || PEN_LABEL[k] || k);
  const rows = pen.items.map(k => [part ? `${part}: ${lbl(k).toLowerCase()}` : lbl(k), penVal(pen, k)]);
  if (pen.checks) rows.push([part ? T`${part}: неуспешни проверки (${pen.checks})` : T`Неуспешни проверки (${pen.checks})`, Math.min(t.failed_check_max, pen.checks * t.failed_check)]);
  return rows;
}
function renderPens(parts, errsId, scoreId, expired, final = expired, score = v => penScore(v[0], expired), note = null) {
  const hidden = parts.every(([, p]) => penHidden(p, final)), views = parts.map(([, p]) => penView(p, final));
  const rows = parts.flatMap(([part], i) => penRows(views[i], part));
  const rep = reportOf(errsId); rep.errs = hidden ? [] : rows.map(([l]) => l);
  $(errsId).innerHTML = hidden ? HIDDEN_ERRS() : rows.length
    ? rows.map(([l, v]) => `<li><span>${l}</span>${GAME.practice ? "" : `<span class="pts">−${v}</span>`}</li>`).join("")
    : T('<li class="empty">Няма</li>');
  const el = $(scoreId);
  if (GAME.practice) { el.className = "score"; el.innerHTML = T`Упражнение<small>грешките се показват без точки</small>`; rep.score = ""; return; }
  if (hidden) { el.className = "score"; el.innerHTML = T`– / ${SCORE.start}<small>точките се показват при „Провери“</small>`; rep.score = ""; return; }
  const sc = score(views); rep.score = `${sc} / ${SCORE.start}`;
  el.className = "score " + (sc >= SCORE.pass ? "good" : "low");
  el.innerHTML = `${sc} / ${SCORE.start}<small>${expired ? T("времето изтече: 0 точки") : note || T("точки за текущата клетка")}</small>`;
}
const renderPen = (pen, errsId, scoreId, expired, final = expired) => renderPens([[null, pen]], errsId, scoreId, expired, final);
function avgLine(results, total) {
  // средно от всички клетки (незавършените са 0) и дали е над прага; счупена игла = Слаб 2 за етапа (11.11, тестерите)
  if (!GAME.practice && results.fatal) return T`Голяма грешка: всички точки се губят – ${gradeOf(0)}, ${T("неиздържан")}`;
  if (!GAME.practice && results.broken) return T`Счупена игла: всички точки за етапа се губят – ${gradeOf(0)}, ${T("неиздържан")}`;
  if (GAME.practice || !results.length) return "";
  const sum = results.reduce((a, r) => a + (r.score || 0), 0), avg = Math.round(sum / Math.max(total, results.length));
  return T`Средно: ${avg} / ${SCORE.start} – ${gradeOf(avg)}, ${avg >= SCORE.pass ? T("издържан") : T("неиздържан")} (праг ${SCORE.pass})`;
}
// цял екран: влиза се с първото „Започни“ или с бутона; остава, докато не се излезе с Esc или бутона
const fsActive = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
// цял екран: obj - елементът или document, names - имената на функцията (със и без префикса на Safari)
function fsCall(obj, names, want) {
  const f = names.map(n => obj[n]).find(Boolean);
  if (f && fsActive() !== want) { try { const r = f.call(obj); if (r && r.catch) r.catch(() => {}); } catch (e) { /* не се поддържа */ } }
}
const enterFS = () => fsCall(document.documentElement, ["requestFullscreen", "webkitRequestFullscreen"], true);
const exitFS = () => fsCall(document, ["exitFullscreen", "webkitExitFullscreen"], false);
function updFsBtns() { document.querySelectorAll(".fsBtn").forEach(b => { b.textContent = fsActive() ? T("Изход от цял екран") : T("Цял екран"); }); }
document.addEventListener("fullscreenchange", updFsBtns);
document.addEventListener("webkitfullscreenchange", updFsBtns);
/* ============================================================ константи (µm, s) */
const ZONA_OUT = 78, ZONA_IN = 62, OOPL = 53, PB_R = 5, PB_D = 57;
const GRAN_SIZE = [0.3, 0.8], GRAN_MAX_PX = 2.2;
const DROP_R = 700;
// по-близо до реален микроскоп: на 4x се вижда цялата капка, на 40x клетката заема около половината поле
const OBJ = [["4x", 0.3], ["10x", 0.75], ["20x", 1.5], ["40x", 2.6]];
// етап 3 има и 40x с допълнителния увеличител 1,5x (като етап 2)
const OBJ2 = [...OBJ, ["40x × 1,5", 3.9]];
const BASE_FOV = 390;
let LIMIT = 60; const T_WARN = 20, T_CRIT = 10;
// време по етапи (rules.ini [stageN] time_limit_s); по подразбиране по лекаря: сперматозоид до 2 мин, ооцит до 1 мин, цялата процедура под 5 мин
const LIM = { 2: 120, 5: 300 };
const lim = st => LIM[st] ?? LIMIT;
function fmtLim(sec) { return sec % 60 === 0 && sec >= 120 ? T`${sec / 60} минути` : sec === 60 ? T("60 секунди") : T`${sec} секунди`; }
function updLimTexts() { document.querySelectorAll("[data-lim]").forEach(el => { el.textContent = fmtLim(lim(+el.dataset.lim)); }); }
// клавишите се разпознават по мястото им на клавиатурата: работят и при включена кирилица
function keyOf(e) {
  const c = e.code || "";
  if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(c)) return c.slice(5);
  if (c === "Space") return " ";
  return (e.key || "").toLowerCase();
}
let ORIENT_TOL_H = 0.5, TILT_TOL = 20;
let CAPTURE = 30; const SUCTION_SPEED = 90;
const STAGE_SPEED = 120, MAX_SPIN = Math.PI / 2, FINE = 0.2;
const K_DAMP = -Math.log(0.02);
const START_DIST = [190, 320], START_ANG = 95;
const PLACE_R = 480, MIN_GAP = 25, TARGET_RANGE = ZONA_OUT * 2.3;
// височина на holding пипетата: ооцитът лежи на дъното, екваторът му е на височина ~ радиуса му
// как се върти ооцитът (rules.ini, [stage3] rotation): "pipette" - с инжекционната пипета, "button" - с режим „Върти“ и клавиши, "both"
let ROT3 = "pipette";
const INJ_TIP_R = 3.6, INJ_SPEED = 80, INJ_ROLL = 0.35;   // 11.11: 0.9 -> 0.35, телцето не „изчезва“ при бутане   // върхът на инжекционната пипета (µm), скорост, „сцепление“ при търкаляне
let Z2_TOL = 15; const Z2_EQ = ZONA_OUT, Z2_START = ZONA_OUT,   // holding пипетата започва на екватора
     ROLL2 = 0.9, Z2_MAX = 150, Z2_SPEED = 40, PIP_SPEED2 = 80;
// 4.9 (обратна връзка по 4.8): инжекционната игла се вдига над клетката (горе тя е на 2 × 78 µm);
// върхът по дъното се плъзга напред; клетката отскача леко при удар; пусната вдигната клетка пада към дъното
const Z2I_MAX = 200, BOUNCE_K = 0.5, BOUNCE_MAX = 40, BOUNCE_DAMP = 6, SINK_SPEED = 30;
const cellH = c => c.h ?? Z2_EQ;                       // височина на екватора на клетката над дъното
const C = {
  oil: "rgb(166,165,161)", medium: "rgb(193,192,188)", dropEdge: "#78766A",   // фонът като до пипетата на снимката от камерата
  zona: "#ECEADF", zonaEdge: "#8C8A7D", pvs: "#DEDCD0", oopl: [172, 166, 148], gran: [150, 143, 127],
  ooplEdge: [120, 115, 100], pb: [190, 185, 166], pvsRGB: [222, 220, 208], ticks: "#2B6CB0",
  scope: "#0E141A", target: "#2B6CB0", done: "#2E7D3E",
};

/* ============================================================ кватерниони */
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const qMul = (a, b) => [
  a[0]*b[0] - a[1]*b[1] - a[2]*b[2] - a[3]*b[3],
  a[0]*b[1] + a[1]*b[0] + a[2]*b[3] - a[3]*b[2],
  a[0]*b[2] - a[1]*b[3] + a[2]*b[0] + a[3]*b[1],
  a[0]*b[3] + a[1]*b[2] - a[2]*b[1] + a[3]*b[0]];
const qNorm = q => { const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return q.map(c => c / n); };
const qAxisAngle = (ax, ang) => {
  const n = Math.hypot(ax[0], ax[1], ax[2]) || 1, s = Math.sin(ang / 2);
  return [Math.cos(ang / 2), ax[0] / n * s, ax[1] / n * s, ax[2] / n * s];
};
const qMat = ([w, x, y, z]) => [
  [1 - 2*(y*y + z*z), 2*(x*y - w*z), 2*(x*z + w*y)],
  [2*(x*y + w*z), 1 - 2*(x*x + z*z), 2*(y*z - w*x)],
  [2*(x*z - w*y), 2*(y*z + w*x), 1 - 2*(x*x + y*y)]];
const mApply = (m, v) => [
  m[0][0]*v[0] + m[0][1]*v[1] + m[0][2]*v[2],
  m[1][0]*v[0] + m[1][1]*v[1] + m[1][2]*v[2],
  m[2][0]*v[0] + m[2][1]*v[1] + m[2][2]*v[2]];
const qRandom = () => {
  const u1 = rnd(), u2 = rnd(), u3 = rnd();
  const a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
  return [a*Math.sin(2*Math.PI*u2), a*Math.cos(2*Math.PI*u2), b*Math.sin(2*Math.PI*u3), b*Math.cos(2*Math.PI*u3)];
};

/* ============================================================ клетки */
function makeGranules(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    let p;
    do { p = [rnd()*2 - 1, rnd()*2 - 1, rnd()*2 - 1]; } while (p[0]*p[0] + p[1]*p[1] + p[2]*p[2] > 1);
    const r = OOPL * 0.95;
    out.push({ p: [p[0]*r, p[1]*r, p[2]*r], size: GRAN_SIZE[0] + rnd()*(GRAN_SIZE[1] - GRAN_SIZE[0]), shade: rnd() });
  }
  return out;
}
function makeCell(pos, nGran) {
  const q = qRandom();
  const c = { pos, q, M: qMat(q), held: false, done: false, doneIndex: 0, granules: makeGranules(nGran), h: Z2_EQ, v: [0, 0], touch: false };
  if (!ROLL3) clockStart(c);                     // [stage3] roll = no: телцето на екватора (и в етап 5)
  return c;
}

// размиване на снимка (иглата, holding пипетата, ооцитът); в core.js от 4.11, защото снимките може да се заредят,
// преди да са заредени по-късните файлове (тогава иглата се рисуваше без снимката)
function blurCanvas(src, r) {
  // кутийно размиване (3 минавания), с поле около картинката, за да може да се разлее навън
  const p = Math.ceil(r * 3), c = document.createElement("canvas");
  c.width = src.width + 2 * p; c.height = src.height + 2 * p;
  const g = c.getContext("2d"); g.drawImage(src, p, p);
  if (r < 1) return { c, p, r };
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width, h = c.height;
  // умножаване по прозрачността, за да няма тъмни ореоли по ръба
  const buf = new Float32Array(d.length), tmp = new Float32Array(d.length);
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; buf[i] = d[i] * a; buf[i + 1] = d[i + 1] * a; buf[i + 2] = d[i + 2] * a; buf[i + 3] = d[i + 3]; }
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) for (let ch = 0; ch < 4; ch++) {
      const row = y * w; let acc = 0;
      for (let x = -r; x <= r; x++) acc += buf[(row + Math.min(w - 1, Math.max(0, x))) * 4 + ch];
      for (let x = 0; x < w; x++) {
        tmp[(row + x) * 4 + ch] = acc / (2 * r + 1);
        acc += buf[(row + Math.min(w - 1, x + r + 1)) * 4 + ch] - buf[(row + Math.max(0, x - r)) * 4 + ch];
      }
    }
    for (let x = 0; x < w; x++) for (let ch = 0; ch < 4; ch++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[(Math.min(h - 1, Math.max(0, y)) * w + x) * 4 + ch];
      for (let y = 0; y < h; y++) {
        buf[(y * w + x) * 4 + ch] = acc / (2 * r + 1);
        acc += tmp[(Math.min(h - 1, y + r + 1) * w + x) * 4 + ch] - tmp[(Math.max(0, y - r) * w + x) * 4 + ch];
      }
    }
  }
  for (let i = 0; i < d.length; i += 4) {
    const a = buf[i + 3], inv = a > 0 ? 255 / a : 0;
    d[i] = buf[i] * inv; d[i + 1] = buf[i + 1] * inv; d[i + 2] = buf[i + 2] * inv; d[i + 3] = a;
  }
  g.putImageData(im, 0, 0);
  return { c, p, r };
}
