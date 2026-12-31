"use strict";
/* ============================================================ състояние */
const S = {
  side: -1,                 // -1: holding отляво (десняк), +1: отдясно (левак)
  n: 1,                     // брой ооцити в капката
  obj: 1,
  dish: [0, 0],             // центърът на капката спрямо центъра на полето (мястото на хванатата клетка)
  cells: [],
  omega: [0, 0, 0], omegaCell: null,
  placeNear: true, dishOk: nd => Math.hypot(nd[0], nd[1]) <= DROP_R - 60,     // 4.12: за общата капка (oocyte.js)
  suction: false,
  session: { t: 0, lapStart: 0, state: "ready", attempts: 0 },
  results: [],
  mode: "hold",
  pip: [0, 0], z: 40, holdDown: false, holdUp: false,
  inj: [120, 0], zi: 78, injPrev: [120, 0, 78], act: "hold",
  paused: true,
};
const limit = () => lim(3) * S.n;


// 4.9: в „Упражнение“ телцето започва видимо - близо до екватора (до 25°), но не на 12 или 6; rules.ini [stage3] practice_easy_start
let EASY_START3 = true;
// 27.11 (тестерите): [stage3] roll = no - ооцитът се върти само като часовник (около оста, перпендикулярна на зрителното
// поле); телцето е на екватора и винаги се вижда. yes - и търкаляне (телцето може да е над или под фокуса).
let ROLL3 = true;
let AIM_HINT2 = true;                            // 10.12: кръгче за прицелване под вдигнатия връх, само в „Упражнение“
// 12.12: ниво на трудност в етап 2 („Упражнение“): 1 - лесно (широка зона, повечето на дъното, по-бавни), 2 - реалистично;
// „Изпит“ - винаги 2. Знак за върха, едно рязко движение стига („Упражнение“), прицелване с щракване, начин на обездвижване.
let LEVEL2 = 1, TIP_MARK2 = true, PRACTICE_SINGLE2 = false, CLICK_AIM2 = false, IMMOB_MODE2 = "land";
// 14.12 (Тихомир): „Изпит“ - както „Упражнение“, ниво 1, но без ивицата за прицелване; [stage2] exam_level (1 или 2)
let EXAM_LEVEL2 = 1, EXAM_SINGLE2 = false;   // 17.12: в „Изпит“ пречупване с две движения; [stage2] exam_single_move
const lvl2 = () => GAME.practice ? LEVEL2 : EXAM_LEVEL2;
const landTol3 = () => lvl2() === 1 ? C3.LAND_TOL1 : C3.LAND_TOL;
const bevelA3 = () => axisPoint(C3.BEVEL_LEN);            // задният край на скосения връх (опира дъното от него до върха)
// 06.12 (Тихомир): при въртене само като часовник - по-силно (плъзгане ~80 µm по ооцита ≈ 2–3 часа); [stage3] clock_roll
let CLOCK_ROLL = 1.2;
const injSide = () => -S.side;                  // инжекционната пипета е от другата страна (десняк: отдясно)
const injOn = () => ROT3 !== "button";
function newSession() {
  S.F = Z2_EQ;                                           // фокусът: на екватора на ооцита
  HOLD3.reset(); INJ3.reset();                   // 4.10.1: нова клетка - здрави пипети (без натиск от предишната)
  S.pen = newPen("s3"); S.lastPen = null;
  if (typeof pend2 !== "undefined") { pend2.hold = [0, 0]; pend2.inj = [0, 0]; }
  S.dish = [0, 0]; S.pip = [0, 0]; S.z = Z2_START;
  S.inj = [injSide() * (ZONA_OUT + 90), 0]; S.zi = Z2_EQ; markInj();
  S.cells = placeCells(S.n);                                // 4.12: ооцитите и началната им ориентация - oocyte.js
  S.omega = [0, 0, 0]; S.omegaCell = null;
  S.suction = false;
  S.session = { t: 0, lapStart: 0, state: "ready", attempts: 0 };
  if (S.n > 1 || S.results.fatal) S.results = [];                  // 4.10: след голяма грешка - нов изпит
  S.obj = S.n > 1 ? 1 : 2;                                // 4.9: по-голямо увеличение, телцето се вижда по-ясно (20x; при няколко - 10x)
  if (rStart()) {                                         // 4.10: случаен старт
    S.obj = rPick(OBJ.length);
    // 4.10.1 (Тихомир): ооцитът е на дъното, работният фокус е около средата му; holding пипетата е дебела почти
    // колкото ооцита, затова е само над екватора (никога под него); инжекционната - над или под
    const o1 = rAmt(); let o2 = rOff();
    while (Math.abs(Math.abs(o2) - o1) < 8) o2 = rOff();                       // размазани различно
    S.z = Math.max(HOLD_FLOOR2, Math.min(Z2_MAX, Math.max(Z2_EQ, HOLD_FLOOR2) + o1)); S.zi = Math.max(5, Math.min(Z2I_MAX, Z2_EQ + o2)); markInj();
    if (rFocus()) S.F = [Z2_EQ, S.z, S.zi][injOn() ? rPick(3) : rPick(2)];
  }
  clearMsgs("s3"); ui();
}

/* ============================================================ ориентация и проверка */



/* ============================================================ движение */
function movePip2(dx, dy) {
  // джойстикът мести holding пипетата в зрителното поле; хванатата клетка я следва
  setPip(clampView(S.pip[0] + dx, S.pip[1] + dy, scale(), CV2.W, CV2.H));   // 14.12: и с хванат ооцит - и извън капката (нарушение)
}
function moveInj(dx, dy) {
  // джойстикът на дясната ръка мести инжекционната пипета в зрителното поле
  let [ix, iy] = clampView(S.inj[0] + dx, S.inj[1] + dy, scale(), CV2.W, CV2.H);
  S.inj = [ix, iy];                                // 12.12: и извън капката
}
const holdBroken2 = () => HOLD3.broken();

let HOLD_FLOOR2 = Z2_EQ;                                  // rules.ini [stage3] holding_floor_um
// двете пипети на етап 3 (общ клас Needle, 4.11): holding опира дъното при HOLD_FLOOR2 (с хванат ооцит - поне на екватора)
const HOLD3 = new Needle({ o: () => S, zKey: "z", bendKey: "bendHold", label: v => T`Holding: ${v}`, zMax: () => Z2_MAX, zero: () => HOLD_FLOOR2,
  floor: () => heldCell() ? Math.max(Z2_EQ, HOLD_FLOOR2) : HOLD_FLOOR2,
  kind: "hold", stage: "s3", pen: () => S.pen, slide: u => movePip2(-S.side * u, 0), tip: () => [tipX(), S.pip[1]], dir: () => S.side,
  lose: () => release(), swap: () => { S.z = Math.max(HOLD_FLOOR2, Z2_EQ) + 40; } });
const INJ3 = new Needle({ o: () => S, zKey: "zi", bendKey: "bendInj", label: v => T`Инжекционна: ${v}`, zMax: () => Z2I_MAX, floor: () => 0,
  kind: "needle", stage: "s3", pen: () => S.pen, slide: u => moveInj(S.side * u, 0), tip: () => S.inj, dir: () => -S.side,
  swap: () => { S.zi = Z2_EQ + 40; markInj(); }, bigTxt: () => T("Инжекционната игла се счупи от натиска в дъното.") });

/* ============================================================ вход */
const keys = STAGES.s3.keys;                               // 4.12: клавиатурата, мишката, мащабът - controls.js
const cv = document.getElementById("cv");
const CV2 = { g: cv.getContext("2d"), W: 0, H: 0 };      // 4.12: картината на етап 3 (g, W, H)
function fovR() { return Math.min(CV2.W, CV2.H) * 0.47; }
const scale = () => pxPerUm(OBJ2, S.obj, CV2.W);
const w2s = (x, y) => toScreen(x, y, 0, 0, scale(), CV2.W, CV2.H);
const startTimerIfReady = () => startSt(S);
const acceptsInput = () => acceptsSt(S);
// хващане: което е под мишката, това се мести (пипетите имат предимство пред блюдото)
const pend2 = { hold: [0, 0], inj: [0, 0] };
function pickAt2(x, y) {
  const s = scale(), p = fromScreen(x, y, 0, 0, s, CV2.W, CV2.H);
  if (injOn() && onTool(p, S.inj, injSide(), s)) return "needle";
  return onTool(p, [tipX(), S.pip[1]], S.side, s, HOLD_R) ? "hold" : "dish";
}
function applyPending2(dt) {
  pend2.hold = stepPending(pend2.hold, dt, movePip2, () => S.pip);
  pend2.inj = stepPending(pend2.inj, dt, moveInj, () => S.inj);
}
bindScope(cv, "s3", {                                         // 4.12: общо в controls.js
  // Shift или режим „Върти“ - върти ооцита (arcball); иначе хванатото става активно
  down: (x, y, e) => { if (ROT3 !== "pipette" && (S.mode === "rotate" || e.shiftKey)) return "rotate"; setTool("s3", pickAt2(x, y)); return S.mode; },
  hover: (x, y) => pickAt2(x, y) === "dish" ? "move" : "grab",
  move: (m, dx, dy, x, y, d) => {
    if (m === "rotate") { const t = target(); if (!t) noTarget(); else if (t.held) warnHeld(); else arcball(t, d.x, d.y, x, y); return; }
    const s = scale();
    if (m === "hold") { pend2.hold[0] += dx / s; pend2.hold[1] += dy / s; }
    else if (m === "needle" && injOn()) { pend2.inj[0] += dx / s; pend2.inj[1] += dy / s; }
    else moveDish(dx / s, dy / s);
  },
});


function setObj(i) { setObjective(STAGES.s3, i); }   // 4.10.1: времето тръгва и от обектива

function arcball(c, x0, y0, x1, y1) {
  // въображаема топка с размера на клетката: в средата търкаля, по ръба върти в равнината
  const [cx, cy] = w2s(c.pos[0], c.pos[1]);
  const R = Math.max(40, ZONA_OUT * scale());
  const map = (x, y) => {
    const a = (x - cx) / R, b = (y - cy) / R, d2 = a*a + b*b;
    if (d2 > 1) { const d = Math.sqrt(d2); return [a / d, b / d, 0]; }
    return [a, b, -Math.sqrt(1 - d2)];          // z навътре в екрана; горната повърхност е z < 0
  };
  const v0 = map(x0, y0), v1 = map(x1, y1);
  const ax = [v0[1]*v1[2] - v0[2]*v1[1], v0[2]*v1[0] - v0[0]*v1[2], v0[0]*v1[1] - v0[1]*v1[0]];
  const dot = Math.max(-1, Math.min(1, v0[0]*v1[0] + v0[1]*v1[1] + v0[2]*v1[2]));
  if (Math.hypot(ax[0], ax[1], ax[2]) > 1e-9) rotateCell(c, ax, Math.acos(dot));
}


function keyControl(dt) {
  if (!acceptsInput()) return;
  const has = k => keys.has(k);
  const fine = fineK(keys);
  const [px, py] = keyXY(keys, "hold");
  joy(px, py, PIP_SPEED2 * fine * dt, movePip2, startTimerIfReady);
  const [mx, my] = keyXY(keys, "dish");
  joy(mx, my, STAGE_SPEED * fine * dt, (x, y) => moveDish(x, y), startTimerIfReady);
  // бутоните ▼ / ▲ действат на избраната пипета; E/Q - holding, U/O - инжекционната
  const btnDz = ax(keys, null, null, S.holdUp, S.holdDown);
  const dz = keyAx(keys, "hold", "z") + (S.act === "hold" ? btnDz : 0);
  if (dz) startTimerIfReady();
  // 4.10.1 (Тихомир): holding пипетата е дебела почти колкото ооцита - стената ѝ опира дъното, когато оста е
  // около екватора (HOLD_FLOOR2); с хванат ооцит - също (ооцитът е на дъното). Натиск надолу оттам: плъзга се
  // напред, огъва се и се чупи, както инжекционната игла. 4.12: всеки кадър (както другите) - и новата идва сама
  HOLD3.drive(Math.sign(dz) * Z2_SPEED * fine * dt, dt);
  if (injOn()) {
    const keysInj = ROT3 === "pipette";          // при "both" клавишите въртят, пипетата е с мишка
    const [ix, iy] = keysInj ? keyXY(keys, "needle") : [0, 0];
    joy(ix, iy, INJ_SPEED * fine * dt, moveInj, startTimerIfReady);
    const dzi = (keysInj ? keyAx(keys, "needle", "z") : 0) + (S.act === "needle" ? btnDz : 0);
    INJ3.drive(Math.sign(dzi) * Z2_SPEED * fine * dt, dt);              // дъното: плъзгане, огъване, чупене
    if (dzi) startTimerIfReady();
  }
  if (ROT3 === "pipette") return;                    // ооцитът се върти само с пипетата (търкалянето - dropStep)
  const t = target();
  if (t !== S.omegaCell) { S.omega = [0, 0, 0]; S.omegaCell = t; }
  const rot = -keyAx(keys, "needle", "z"), [rr, rd] = keyXY(keys, "needle");   // в режим „въртене с клавиши“ - клавишите на иглата
  if (rot || rr || rd) { startTimerIfReady(); if (!t) noTarget(); else if (t.held) warnHeld(); }
  const k = (!t || t.held) ? 0 : fine;
  const goal = [MAX_SPIN * k * rd, -MAX_SPIN * k * rr, MAX_SPIN * k * rot];
  const a = 1 - Math.exp(-K_DAMP * dt);
  S.omega = S.omega.map((w, i) => w + (goal[i] - w) * a);
  const sp = Math.hypot(S.omega[0], S.omega[1], S.omega[2]);
  if (sp > 1e-4 && t) rotateCell(t, S.omega, sp * dt);
}

/* ============================================================ действия */
function check() {
  if (!checkBegin("s3")) return;
  const c = heldCell();
  if (!c) { checkFailed("s3", [T("Няма хваната клетка: докарай клетка до върха на пипетата и включи смукането.")], S.pen); return; }
  const ev = evaluate(c);
  if (!ev.ok) {
    if (ev.pen) penalize(S.pen, ev.pen);
    checkFailed("s3", ev.problems, S.pen); return;
  }
  const ss = S.session, lap = ss.t - ss.lapStart;
  c.done = true;
  c.doneIndex = S.cells.filter(x => x.done).length;
  S.results.push(checkRow("s3", S.results.length + 1, lap, { err: ev.err, tilt: ev.tilt, score: penScore(S.pen, false), pen: S.pen }));
  S.lastPen = S.pen; S.pen = newPen("s3");
  ss.lapStart = ss.t; ss.attempts = 0;
  checkOk("s3", [S.n === 1 ? T("Правилно!") : T`Клетка ${c.doneIndex} е готова.`]);
  if (S.cells.every(x => x.done)) { ss.state = "done"; showResult(true, ev); }
  else say([T`Клетка ${c.doneIndex} е готова за ${lap.toFixed(1)} s.`, T("Изключи смукането, отмести блюдото и хвани следващата.")], lap <= lim(3) ? "ok" : "warn", 3200);
  ui();
}

/* ============================================================ интерфейс */
// при успех: картата с резултата се показва няколко секунди и започва следващото упражнение
$("btnHelp").onclick = () => { const k = uiNow(); if (k) helpOpen(k); };
document.querySelectorAll(".fsBtn").forEach(b => { b.onclick = () => (fsActive() ? exitFS() : enterFS()); });
function applyRotationRule() {
  // показва само нужното според правилото за въртене
  $("vZiLbl").hidden = $("vZi").hidden = !injOn();
  if ($("shiftHint")) $("shiftHint").hidden = ROT3 === "pipette";
  document.querySelectorAll('#help [data-rot="pipette"]').forEach(el => el.hidden = !injOn());
  setTool("s3", S.mode);                                   // без иглата / въртенето - holding (ui.js)
}
$("btnCheck").onclick = check;
$("btnNew").onclick = newSession;
$("btnHand").onclick = () => toggleHand("s3");
$("resNext").onclick = newSession;

// избор в менюто: ръка и брой ооцити
bindChoice("pickHand", v => { S.side = +v; });
bindChoice("pickMode", v => { GAME.practice = v === "practice"; });

const onTool3 = m => cv.classList.toggle("rotating", m === "rotate");      // инструментът - общият setTool (ui.js)
function updateWhere() {
  setWhere("s3", T("Етап 3: ориентиране и хващане на ооцит"), [nOocytes(S.n)]);
}
function open3() {                                          // 4.12: общото отваряне - openStage (ui.js)
  S.n = CNT.s3; S.results = [];
  updateWhere();
  $("multiRows").hidden = S.n === 1;
  $("btnNew").textContent = S.n === 1 ? T("Нова клетка") : T("Нова капка");
  $("resNext").textContent = S.n === 1 ? T("Нова клетка") : T("Нова капка");
  $("timerTitle").textContent = S.n === 1 ? T("Време за клетката") : T("Време за текущата клетка");
  $("helpMulti").hidden = S.n === 1;
  resize(); newSession(); helpOpen("s3");
}

function showResult(ok, ev) {
  const ss = S.session, done = S.cells.filter(c => c.done).length;
  const good = S.results.filter(r => r.ok).length;
  let title, body;
  if (S.n === 1) {
    const r = S.results[S.results.length - 1];
    title = ok ? T`Правилно! Време: ${r.t.toFixed(1)} s` : T`Времето изтече (${lim(3)} s)`;
    body = ok
      ? T`${pointsLine(r.score)}<p>Отклонение на ориентацията: ${ev.err.toFixed(2)} ч (${(ev.err * 30).toFixed(0)}°)</p>
         <p>Телце извън фокус: ${Math.abs(ev.tilt).toFixed(0)}°</p><p>Опити: ${r.attempts}</p>`
      : T`<p>Проверки: ${ss.attempts}</p>`;
  } else {
    title = ok ? T`Капката е готова! ${done} клетки за ${ss.t.toFixed(1)} s` : T`Времето за капката изтече (${limit()} s)`;
    body = ok
      ? T`<p>В срок (до ${lim(3)} s на клетка): ${good} от ${done}</p><p>Средно: ${(ss.t / Math.max(1, done)).toFixed(1)} s на клетка</p>`
      : T`<p>Готови клетки: ${done} от ${S.n}</p>`;
  }
  resultBox("s3", ok, title, body, ok ? [S.n === 1 ? T("Следващата клетка") : T("Следващата капка"), newSession] : null);
}

// 4.9 (обратна връзка: телцето трудно се намира): с думи къде да се докосне и накъде да се търкаля. Вертикалното движение
// на върха търкаля ооцита около хоризонтална ос, перпендикулярна на мястото на допира - затова допирът трябва да е откъм
// телцето (или срещу него), от страната на иглата. Посоката (U или O) се пробва с малко завъртане, както в rollStep.
const ang2clock = a => Math.round(clockOf(a) % 12) || 12;          // цял час (oocyte.js: clockOf)
function rollAdvice(c) {
  if (!injOn()) return null;
  const [px, py, pz] = pbOffset(c), z0 = Math.abs(pz), sd = injSide();
  let cands = Math.hypot(px, py) < 0.15 * PB_D ? [sd > 0 ? 0 : Math.PI] : [Math.atan2(py, px), Math.atan2(py, px) + Math.PI];
  cands = cands.filter(a => Math.cos(a) * sd > -0.35);               // откъм иглата (иначе тръбата минава през клетката)
  if (!cands.length) cands = [sd > 0 ? 0 : Math.PI];
  const k = injContact(c), tipA = Math.atan2(k.dy, k.dx), touching = k.d <= ZONA_OUT + INJ_TIP_R + 4;
  // 31.10: ако върхът вече докосва ооцита и оттам търкалянето помага - само клавишът (докосва се откъдето е удобно)
  if (touching) {
    const n0 = [k.dx / k.d, k.dy / k.d, k.dz / k.d];
    const roll = up => { const ax = cross3(n0, tangent([0, 0, up ? -1 : 1], n0)[0]); return Math.hypot(...ax) < 1e-6 ? z0 : pbAfterRoll(c, ax); };
    const u = roll(true), d = roll(false);
    if (Math.min(u, d) < z0 - 0.5) return { key: u < d ? kUp("needle") : kDn("needle"), hour: ang2clock(tipA), here: true };
  }
  const diff = a => Math.abs(Math.atan2(Math.sin(a - tipA), Math.cos(a - tipA)));
  const at = cands.sort((a, b) => diff(a) - diff(b))[0];
  const n = [Math.cos(at), Math.sin(at), 0];
  const tryKey = up => pbAfterRoll(c, cross3(n, [0, 0, up ? -1 : 1]));   // U: върхът нагоре (z на клетката намалява)
  const key = tryKey(true) < tryKey(false) ? kUp("needle") : kDn("needle");
  return { key, hour: ang2clock(at), here: touching && diff(at) < 0.7 };
}
function rollHintUi(c, tilt) {
  const el = $("rollHint");
  if (c.held || Math.abs(tilt) <= TILT_TOL) { el.hidden = true; REPORT.s3.roll = ""; return; }
  const where = tilt >= 0 ? T("Телцето е под фокуса.") : T("Телцето е над фокуса.");
  const a = rollAdvice(c);
  el.textContent = where + " " + (!a ? T("Завърти ооцита с бутона „Върти“.")
    : a.here ? T`Задръж ${a.key}: търкаля се към екватора.`
    : T`Докосни ооцита с върха на иглата откъм ${a.hour} ч и задръж ${a.key}.`);
  el.hidden = false; REPORT.s3.roll = el.textContent;                 // и на големия екран (demo.js)
}
function ui() {
  if (S.pen) renderPen(S.session.state === "done" && S.lastPen ? S.lastPen : S.pen, "errs2", "score2", S.session.state === "expired", S.session.state !== "running");
  const t = target();
  if (t) {
    const h = pbClock(t), tilt = pbTilt(t);
    setRow("vClock", T`${h.toFixed(1)} ч`, orientErr(h) <= ORIENT_TOL_H ? "ok" : "");
    setRow("vTilt", `${tilt >= 0 ? "+" : "−"}${Math.abs(tilt).toFixed(0)}° ${tilt >= 0 ? T("(под)") : T("(над)")}`, Math.abs(tilt) <= TILT_TOL ? "ok" : "");
    rollHintUi(t, tilt);
    setRow("vDist", `${distToHold(t).toFixed(0)} µm`);
    setRow("vHeld", t.done ? T("готова") : t.held ? T("хваната") : T("свободна"), t.done || t.held ? "ok" : "");
  } else {
    const near = S.cells.length ? Math.min(...S.cells.map(c => distToHold(c))) : 0;
    setRow("vClock", "–"); setRow("vTilt", "–"); $("rollHint").hidden = true;
    setRow("vDist", S.cells.length ? `${near.toFixed(0)} µm` : "–");
    setRow("vHeld", T("няма до пипетата"));
  }
  const done = S.cells.filter(c => c.done).length;
  setRow("vDone", T`${done} от ${S.n}`, done === S.n && S.n > 0 ? "ok" : "");
  objUi("s3", "vObj");
  setRow("vZ", HOLD3.text(), zOk2() ? "ok" : "");
  setRow("vZi", INJ3.text(), Math.abs(S.zi - Z2_EQ) <= Z2_TOL ? "ok" : "");
  setRow("vSuction", S.suction ? T("вкл.") : T("изкл."), S.suction ? "on" : "");
  setRow("vHand", handWord());
  suctionUi("s3", S.suction);
  handBtnUi("s3");
  // таймер: голям брояч за текущата клетка
  const ss = S.session;
  $("timerTitle").textContent = GAME.practice ? T("Време (упражнение)") : (S.n === 1 ? T("Време за клетката") : T("Време за текущата клетка"));
  renderTimer("s3", ss.t - ss.lapStart, lim(3), ss.state === "done" ? ss.t : null);   // голям брояч за текущата клетка
  const rem = Math.max(0, limit() - ss.t);
  const total = T`общо остават ${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, "0")}`;
  renderStatus("s3", ss, {
    running: S.n === 1 ? runningTxt(ss) : GAME.practice ? T`Клетка ${Math.min(done + 1, S.n)} от ${S.n}, упражнение` : T`Клетка ${Math.min(done + 1, S.n)} от ${S.n}, ${total}`,
    done: S.n === 1 ? T("Клетката е готова") : T("Капката е готова") });
  renderResults("s3", T("Клетка"), T("Още няма завършени клетки"), S.n > 1 && (ss.state === "done" || ss.state === "expired") ? S.n : S.results.length,
    T`До ${lim(3)} s: ${S.results.filter(r => r.ok).length} от ${S.results.length}`);
}

/* ============================================================ рисуване */
function resize() { [CV2.W, CV2.H, CV2.g] = fitCanvas(cv, "scope"); }
watchScope("s3", resize);

const mix = (a, b, t) => `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

function draw() {
  const s = scale();
  CV2.g.fillStyle = C.oil; CV2.g.fillRect(0, 0, CV2.W, CV2.H);
  drawDrop(CV2.g, ...w2s(S.dish[0], S.dish[1]), DROP_R, s, C.medium);

  drawShards(CV2.g, "s3", p => w2s(...p), s, Math.min(1, Math.abs(S.F ?? Z2_EQ) / 60));
  const V = { P: p => w2s(p[0], p[1]), s, W: CV2.W, H: CV2.H, F: S.F ?? Z2_EQ, obj: S.obj };      // 4.12: изгледът за oocyte.js
  const arrowsTo = drawCells(CV2.g, V, S.cells, { target: S.n > 1 ? target() : null, arrows: true });
  drawPipette(s);
  if (injOn()) drawInjPipette(s);
  drawClockTicks(CV2.g, V, S.pip);
  drawScopeFrame(CV2.g, CV2.W, CV2.H, s);
  for (const [x, y, done] of arrowsTo) drawEdgeArrow(CV2.g, CV2.W, CV2.H, x, y, done ? "#7FD18B" : "#5CC8C2");   // стрелки към ооцитите извън кадъра
  hudStage(CV2.g, CV2.H, "s3");
}


// сперматозоидите са на дъното: колкото по-високо е фокусът, толкова по-бледи и размазани
function spermFocus(g, F, s, obj) {
  const dz = Math.max(0, (F ?? 0) - 1), px = dz * BLUR_PER_UM[obj] * s;
  g.globalAlpha = Math.max(0.2, 1 - dz / 35);
  if ("filter" in g && px > 0.6) g.filter = `blur(${Math.min(12, px).toFixed(1)}px)`;
}

// holding пипетата - общата drawHoldAt (needle.js, както в етапи 4 и 5); 4.12: без отделна рисувана, докато се зарежда снимката
function drawPipette(s) {
  const [tx, ty] = w2s(tipX(), S.pip[1]);
  drawHoldAt(CV2.g, tx, ty, S.side > 0, s, Math.abs(S.z - (S.F ?? Z2_EQ)), S.obj, holdBroken2(), CV2.W);
}

function drawInjPipette(s) {
  // общата игла, от другата страна на holding пипетата; извън екватора е размазана
  const [tx, ty] = w2s(S.inj[0], S.inj[1]);
  drawNeedle(CV2.g, { tx, ty, sd: injSide(), s, blur: Math.min(1, Math.abs(S.zi - (S.F ?? Z2_EQ)) / 50), W: CV2.W, ...needleLook(S.bendInj) });
}


/* ============================================================ цикъл */
function frame(dt) {                                        // 4.12: от общия цикъл (controls.js: frameLoop)
  if (!S.paused) {
    const ip = [...S.inj];
    applyPending2(dt);
    keyControl(dt);
    dropStep(dt, S, ip, holdBroken2());                    // 4.12: капката - oocyte.js (и за етап 5)
    clockStep("s3", dt, limit(), () => showResult(false), S.n === 1);
  }
  uiTick("s3", dt);
}

// избор на език: бутоните са от lang/languages.js; името на езика е на самия език (не се превежда)
(function langPicker() {
  // без папката lang (или с един език) изборът не се показва
  const g = $("pickLang"), list = I18N.langs;
  if (list.length < 2) { g.style.display = "none"; $("lblLang").style.display = "none"; return; }
  g.innerHTML = list.map(([c, n]) => `<button class="btn" data-v="${c}" aria-pressed="${c === I18N.lang}">${n}</button>`).join("");
  g.onclick = e => { const b = e.target.closest(".btn"); if (b && b.dataset.v !== I18N.lang) setLang(b.dataset.v); };
})();
// източниците на снимките - от списъка images/list.csv (images.js), групирани по вид и източник
(function buildCredits() {
  const seen = new Map();
  for (const r of (window.IMG_LIST || [])) {
    const key = r.group + "|" + r.source + "|" + r.license;
    if (!seen.has(key)) seen.set(key, r);
  }
  $("imgCredits").innerHTML = [...seen.values()].map(r =>
    `<li><b>${T(r.group)}</b>: ${T(r.source)} – ${r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${T(r.license)}</a>` : T(r.license)}</li>`).join("");
})();
