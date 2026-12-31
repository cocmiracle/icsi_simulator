"use strict";
/* ============================================================ ЕТАП 5: цялата процедура (вариант Б, стъпка 1) */
// едно блюдо: капка PVP с център (0, 0) и капка с ооцита вдясно; пипетите стоят на място в изгледа,
// блюдото се мести; D = точката от блюдото в центъра на изгледа (µm). Ползват се двигателите на етапи 2 и 4.
// JERK: над тази скорост на иглата (µm/s) сперматозоидът мръдва към върха; JERK_CONTACT - същото при удар в ооцита
const C5 = { OO_DROP: [1300 + DROP_R, 0], OO_DROP_R: DROP_R, CAPTURE: 30, STAGE_SPEED: 400, Z_MAX: 200, JERK: 140, JERK_CONTACT: 70,
             W: { sperm: 30, oocyte: 30, injection: 40 } };
const S5 = { H: [0, 0], Hz: 78, results: [], paused: true, mode: "needle", act: "needle" };
// 4.12: PVP капката, иглата и обективът на етап 5 са състоянието на етап 2 (T3) - едно място за данните, без копиране
// всеки кадър: D - мястото от блюдото в средата на изгледа (T3.cam), N - върхът на иглата в изгледа (T3.off), Z - височината
for (const [k, t] of [["D", "cam"], ["N", "off"], ["Z", "z"], ["obj", "obj"], ["F", "F"], ["bend", "bend"], ["pend", "pend"]])
  Object.defineProperty(S5, k, { get: () => T3[t], set: v => { T3[t] = v; }, enumerable: true });
// сперматозоидите в иглата и „два в един ооцит“ - тези на етап 4 (U)
for (const k of ["queue", "poly"]) Object.defineProperty(S5, k, { get: () => U[k], set: v => { U[k] = v; }, enumerable: true });
// 4.12: капката с ооцитите на етап 5 - същото като в етап 3 (oocyte.js); d за общите функции, без копиране:
// pip - центърът на хванатия ооцит пред holding пипетата (S5.H), z - височината ѝ (S5.Hz), inj / zi - иглата,
// dish - центърът на капката в изгледа (от S5.D), pen - точките за ориентирането
const OD5 = {
  get pip() { return S5.H; }, set pip(v) { S5.H = v; }, get z() { return S5.Hz; }, set z(v) { S5.Hz = v; },
  get inj() { return S5.N; }, get zi() { return S5.Z; }, get side() { return S.side; }, get pen() { return S5.penO; },
  get dish() { return [C5.OO_DROP[0] - S5.D[0], C5.OO_DROP[1] - S5.D[1]]; }, set dish(v) { S5.D = [C5.OO_DROP[0] - v[0], C5.OO_DROP[1] - v[1]]; },
  cells: [], suction: false, injPrev: [0, 0, 0], injVel: [0, 0], omega: [0, 0, 0],
  canRelease: () => { if (!(U.zona.pierced && U.inside)) return true; say([T("Първо изтегли иглата от ооцита.")], "warn", 2200); return false; },
  onRelease: () => { U.cell = null; },
  onHold: c => {
    if (c.findT == null) c.findT = S5.session.t - (S5.session.lap || 0);      // време до намирането (11.11)
    U.cell = c; say([T("Ооцитът е хванат. Вдигни иглата до екватора (около 78 µm) и инжектирай.")], "info", 2600);
  },
};
Object.defineProperty(S5, "cells", { get: () => OD5.cells, enumerable: true });
Object.defineProperty(S5, "suction", { get: () => OD5.suction, enumerable: true });
Object.defineProperty(S5, "heldCell", { get: () => heldCell(OD5), enumerable: true });
Object.defineProperty(S5, "held", { get: () => !!heldCell(OD5), enumerable: true });
const CV5 = { g: null, W: 1, H: 1 };                  // 4.12: картината на етап 5 (g, W, H)
const keys5 = STAGES.s5.keys;                              // 4.12: клавиатурата, мишката, мащабът - controls.js
const scale5 = () => pxPerUm(OBJ2, S5.obj, CV5.W);
const v2s5 = (x, y) => toScreen(x, y, 0, 0, scale5(), CV5.W, CV5.H);          // изглед (µm) -> екран
const d2v5 = (x, y) => [x - S5.D[0], y - S5.D[1]];                           // блюдо -> изглед
// 4.11 (Тихомир, 23.12: „трябва управление на лявата пипета“): holding пипетата се движи (стрелките) и вдига / спуска (Q / E),
// както в етап 3; S5.H - къде е хванатият ооцит (центърът пред пипетата) в изгледа, S5.Hz - височината на оста ѝ
const holdTip5 = () => [S5.H[0] - sd4() * (C4.ZONA_OUT + 1), S5.H[1]];
// иглата спрямо хванатия ооцит (кодът на етап 4 смята с ооцит в началото на координатите и на височина C4.EQ)
// 4.12: H - центърът на хванатия ооцит = ооцитът на етап 4 (U.oc); вдигната holding пипета вдига и него (U.lift)
Object.defineProperty(S5, "H", { get: () => U.oc, set: v => { U.oc = v; }, enumerable: true });
const lift5 = () => S5.held ? Math.max(0, S5.Hz - C4.EQ) : 0;
const accepts5 = () => acceptsSt(S5);

function weights5() {                                    // тежестите на трите части, сведени до 100
  const a = C5.W.sperm, o = C5.W.oocyte, b = C5.W.injection, t = a + o + b;
  return t > 0 ? [a / t, o / t, b / t] : [1 / 3, 1 / 3, 1 / 3];
}
function cellScore5(expired, [p3, pO, pU] = [T3.pen, S5.penO, U.pen]) {
  if (expired || S5.poly) return 0;                          // два сперматозоида в един ооцит: като изтекло време
  const [ws, wo, wi] = weights5();
  return Math.round(penScore(p3, false) * ws + penScore(pO, false) * wo + penScore(pU, false) * wi);
}
const limit5 = () => lim(5) * S5.n;                        // общо: по една минута на клетка
function resetPart5() {
  // следващата клетка: нов сперматозоид, ново инжектиране, нови точки
  S5.phase = "pvp"; S5.spermInfo = null;
  T3.pen = newPen("s2"); U.pen = newPen("s4"); S5.penO = newPen("s3"); S5.orientDone = false;
  resetInj4(); U.sperm = noSperm4();                       // етап 4
  markInj(OD5); S5.prevN = [...S5.N]; everyReset("drift5");
  if (S5.session) S5.session.lap = S5.session.t;
  if (S5.queue && S5.queue.length) promoteNext5();      // следващият сперматозоид вече е в иглата
}
// точките за качеството на сперматозоида отиват при ооцита, в който е инжектиран (таблицата - етап 2, SPERM_FAULTS)
const spermPens5 = sp => spermPens(sp, true);
function promoteNext5() {
  const q = nextSperm4();                                // етап 4
  for (const k of q.pens) penalize(T3.pen, k);
  S5.spermInfo = q.info; S5.phase = "oocyte";
}
function newCell5() {
  T3.oilDrops = []; T3.oil = null; S5.F = 0; S5.obj = 0;                                  // 11.11: на 4x се виждат и двете капки                                              // започва в PVP: фокусът на дъното
  // ново упражнение: цялото блюдо отначало
  stopAutoNext("s5");
  S5.n = CNT.s5;
  S5.session = { t: 0, state: "ready", attempts: 0, lap: 0 }; S5.holdHint = false;
  S5.results = [];
  S5.D = [0, 0]; S5.N = [sd4() * 40, 0]; S5.Z = 4; S5.pend = [0, 0]; PIP5.reset();
  S5.H = [0, 0]; S5.Hz = Math.max(C4.EQ, HOLD_FLOOR2); HOLD5.reset();          // 4.11: holding - на екватора (случаен старт - над него)
  if (rStart()) {                                         // 4.10: случаен старт - на фокус е дъното на PVP или иглата
    S5.obj = rPick(OBJ.length); S5.Z = Math.min(C5.Z_MAX, 4 + rAmt());
    S5.Hz = Math.min(C5.Z_MAX, Math.max(C4.EQ, HOLD_FLOOR2) + rAmt());       // 4.11: и holding пипетата
    if (rFocus()) S5.F = [0, S5.Z, S5.Hz][rPick(3)];
  }
  OD5.suction = false;
  OD5.cells = placeCells(S5.n, OD5);                             // 4.12: както в етап 3 (oocyte.js)
  // двигателят на етап 2 (сперматозоидите)
  // в капката: поне по един годен сперматозоид за всеки ооцит
  T3.n = CNT.s5sperm; T3.load = CNT.s5load; T3.sperm = makeSperm(Math.max(T3.n, S5.n + 2), Math.max(4, S5.n, T3.load)); T3.t = 0; T3.prevTip = tip3();
  S5.queue = [];
  T3.flow = 0; T3.bottomDrag = 0; T3.session = S5.session;
  // двигателят на етап 4 (zona, мембрана, инжектор); ооцитът е този, който е хванат
  U.session = S5.session; U.cell = null;
  resetPart5();
  clearMsgs("s5");
  setTool("s5", "needle"); where5(); ui5();
}
// къде е върхът на иглата (показанията и стъпката на големия екран)
const dropName5 = () => inPVP3() ? "PVP" : inOoDrop5(tip3()) ? T("капката с ооцита") : T("масло между капките");
function where5() {
  setWhere("s5", T("Етап 5: цялата процедура"));
}
const start5 = () => startSt(S5);
// 4.11 (Тихомир, 23.12: „няма ооцити“): капка извън картината - стрелка в края на картината към нея (WASD мести блюдото)
function edgeArrows5(g) {
  for (const [c, r, label] of [[[0, 0], C3.DROP_R, T("PVP")], [C5.OO_DROP, C5.OO_DROP_R, T("Ооцити")]]) {
    const [sx, sy] = v2s5(...d2v5(c[0], c[1])), R = r * scale5();
    if (!(sx + R > 0 && sx - R < CV5.W && sy + R > 0 && sy - R < CV5.H)) drawEdgeArrow(g, CV5.W, CV5.H, sx, sy, "rgba(255,255,255,0.8)", label);
  }
}
function inOoDrop5(dishPt) { return Math.hypot(dishPt[0] - C5.OO_DROP[0], dishPt[1] - C5.OO_DROP[1]) <= C5.OO_DROP_R; }

/* ---------------- движение */
// иглата е в ооцита: не се мести нищо друго (съобщение най-много веднъж на 2,5 s)
function needleIn5(msg) { if (!(U.zona.pierced && U.inside)) return false; if (every("inside5", 2500)) say([msg], "warn", 2400); return true; }
function moveHold5(dx, dy) {
  if (!canMove("s5", dx, dy, () => needleIn5(T("Иглата е в ооцита: изтегли я, преди да местиш holding пипетата.")))) return;
  setPip(clampView(S5.H[0] + dx, S5.H[1] + dy, scale5(), CV5.W, CV5.H), OD5);
}
function moveDish5(dx, dy) {
  if (!canMove("s5", dx, dy, () => needleIn5(T("Иглата е в ооцита: изтегли я, преди да местиш блюдото.")))) return;
  moveDish(dx, dy, OD5);                                // блюдото надясно = изгледът наляво в блюдото (oocyte.js)
}
function driftStep5(dt, contact) {
  const speed = Math.hypot(S5.N[0] - S5.prevN[0], S5.N[1] - S5.prevN[1]) / Math.max(dt, 1e-3);
  S5.prevN = [...S5.N];
  if (S5.phase !== "oocyte" || U.sperm.out || U.sperm.none) return;
  let drift = Math.max(0, speed - C5.JERK) * dt * 0.12;
  if (contact) drift += Math.max(0, speed - C5.JERK_CONTACT) * dt * 0.4;
  if (drift <= 0) return;
  U.sperm.u -= drift; for (const q of S5.queue) q.u -= drift;
  if (U.sperm.u < 0) {
    U.sperm = noSperm4(true);
    penalize(T3.pen, "lost"); S5.phase = "pvp";
    S5.queue = S5.queue.filter(q => q.u > 0);
    if (S5.queue.length) promoteNext5();
    say([T("Сперматозоидът излезе от иглата при резко движение."), S5.phase === "pvp" ? T("Върни се в PVP капката за нов.") : T("Следващият в иглата става първи.")], "err", 3600);
  } else if (every("drift5", 2500)) {
    say([T`Сперматозоидът мръдна към върха (${Math.max(0, U.sperm.u).toFixed(0)} µm).`, T("Мести иглата по-плавно, особено когато търкаляш ооцита.")], "warn", 2600);
  }
}
// ориентацията се оценява в момента, в който иглата пробие zona
function orientCheck5() {
  if (S5.orientDone || !S5.held || !U.zona.pierced) return;
  S5.orientDone = true;
  const o = orientFaults(U.cell);                               // 4.12: както в етап 3 (oocyte.js)
  if (o.pen) penalize(S5.penO, o.pen);
  say(o.ok ? [T`Ориентацията е добра: телцето е на ${o.h.toFixed(1)} ч, във фокуса.`] : o.problems, o.ok ? "info" : "warn", 3200);
}

// пренасяне на сперматозоида от етап 2 към етап 4, щом иглата влезе в капката с ооцита
function handoff5() {
  if (S5.phase !== "pvp" || !inOoDrop5(tip3())) return;
  S5.phase = "oocyte";
  if (!S5.holdHint) {                                     // 27.11 (тестерите): не се разбираше как се хваща; 4.11 - пипетата вече се мести
    S5.holdHint = true;
    later(3500, () => say([T`Доближи ооцит до holding пипетата: местиш блюдото (${kMove("dish")}) или пипетата (${kMove("hold")}).`, T`Holding пипетата трябва да е на екватора (${kUD("hold")}).`], "info", 4500));
  }
  const sp = insideSperm(), all = insideList();
  if (!sp) { U.sperm = noSperm4(true); say([T("В иглата няма сперматозоид."), T("Върни се в PVP капката и засмучи.")], "warn", 3000); S5.phase = "pvp"; return; }
  // оценката на сперматозоида: точките отиват в неговия дял
  const ev = evaluate3();
  for (const k of spermPens5(sp)) penalize(T3.pen, k);
  S5.spermInfo = { morph: sp.morph, ok: ev.ok, problems: ev.problems };
  U.sperm = inNeedle4(Math.max(2, Math.min(40, sp.uHead)), sp, sp.dirIn);
  // останалите в иглата чакат за следващите ооцити
  S5.queue = all.slice(1).map(x => ({ u: Math.max(U.sperm.u + 6, x.uHead), sp: x, dirIn: x.dirIn, pens: spermPens5(x), info: { morph: x.morph, problems: [] } }));
  T3.sperm = T3.sperm.filter(x => !x.inside);              // вече са в иглата на етап 4
}

/* ---------------- проверка и резултат */
function check5() {
  if (!checkBegin("s5")) return;
  const p = [];
  if (S5.phase === "pvp") p.push(T("Засмучи сперматозоид в PVP капката и го пренеси до капката с ооцитите."));
  else if (!S5.held) p.push(T("Хвани ооцит с holding пипетата (G), преди да инжектираш."));
  else p.push(...injProblems());                             // 4.12: същата проверка като в етап 4
  if (p.length) {
    if (S5.held) injFailed();
    checkFailed("s5", p, U.pen, T3.pen, S5.penO); return;
  }
  // клетката е готова: записва се, ооцитът се пуска и остава отбелязан в капката
  const notes5 = injNotes(S5.poly);
  const sp = penScore(T3.pen, false), ori = penScore(S5.penO, false), inj = penScore(U.pen, false), cell = cellScore5(false);
  const o = S5.heldCell; o.done = true; o.doneIndex = S5.results.length + 1;
  const t = S5.session.t - (S5.session.lap || 0);
  S5.results.push(checkRow("s5", o.doneIndex, t, { score: cell, sp, ori, inj, poly: S5.poly, find: o.findT }));
  release(OD5);
  checkOk("s5", [S5.poly ? T`Клетка ${o.doneIndex} от ${S5.n} е завършена, но с 0 точки.` : T`Правилно! Клетка ${o.doneIndex} от ${S5.n} е готова.`, ...notes5], !S5.poly);
  if (S5.results.length >= S5.n) { S5.session.state = "done"; $("toast5").hidden = true; showReport5(false); }
  else {
    resetPart5();
    say([T`Клетка ${o.doneIndex} от ${S5.n} е готова.`, S5.phase !== "oocyte" ? T("Следващата: нов сперматозоид от PVP, после друг ооцит.")
         : T("Следващият сперматозоид е в иглата: хвани друг ооцит.")], "info", 3600);   // далеч от върха - съветът на nextSperm4 (етап 4)
  }
  ui5();
}
function showReport5(expired) {
  // отчет клетка по клетка: време и точки по части, средна оценка
  const rows = [];
  for (let i = 1; i <= S5.n; i++) {
    const r = S5.results.find(x => x.n === i && x.done);
    rows.push(r ? `<tr><td>${i}</td><td>${r.t.toFixed(1)} s</td><td>${r.sp}</td><td>${r.ori}</td><td>${r.inj}</td><td><b>${r.score}</b>${r.poly ? T(" (2 сперм.)") : ""}</td></tr>`
                : T`<tr><td>${i}</td><td>не е завършена</td><td>–</td><td>–</td><td>–</td><td><b>0</b></td></tr>`);
  }
  const [ws, wo, wi] = weights5();
  let body = GAME.practice
    ? T`<p>Упражнение: ${S5.results.length} от ${S5.n} клетки за ${S5.session.t.toFixed(1)} s.</p>`
    : T`<table class="report"><thead><tr><th>Клетка</th><th>Време</th><th>Сперм. ${Math.round(ws * 100)}%</th><th>Ориент. ${Math.round(wo * 100)}%</th><th>Инж. ${Math.round(wi * 100)}%</th><th>Общо</th></tr></thead>
       <tbody>${rows.join("")}</tbody></table><p><b>${avgLine(S5.results, S5.n)}</b></p>`;
  const fs = S5.results.filter(r => r.find != null).map(r => r.find);
  if (fs.length) body += `<p>${T`Намиране на ооцита: средно ${(fs.reduce((a, b) => a + b, 0) / fs.length).toFixed(1)} s (от ${Math.min(...fs).toFixed(1)} до ${Math.max(...fs).toFixed(1)} s)`}</p>`;
  resultBox("s5", !expired, expired ? T`Времето изтече (${limit5()} s)` : T`Готово! ${S5.n} ${S5.n === 1 ? T("клетка") : T("клетки")} за ${S5.session.t.toFixed(1)} s`, body);
}
function ui5() {
  if (!S5.session) return;
  const ss = S5.session;
  $("timerTitle5").textContent = GAME.practice ? T("Време (упражнение)") : T`Време за ${S5.n === 1 ? T("клетката") : S5.n + T(" клетки")}`;
  renderTimer("s5", ss.t, limit5(), ss.state === "done" ? ss.t : null);
  const cellNo = T`Клетка ${Math.min(S5.n, S5.results.length + 1)} от ${S5.n}: `;
  renderStatus("s5", ss, { running: cellNo + (S5.phase === "pvp" ? T("сперматозоид от PVP") : S5.held ? T("инжектиране") : T("ориентиране и хващане")),
    done: T("Клетката е готова") });
  // точки и грешки от двете части
  renderPens([[T("Сперматозоид"), T3.pen], [T("Ориентиране"), S5.penO], [T("Инжектиране"), U.pen]], "errs5", "score5",
    ss.state === "expired", ss.state !== "running", v => cellScore5(ss.state === "expired", v), T("за клетката (сперматозоид, ориентиране, инжектиране)"));
  // показания
  const where = dropName5();
  setRow("w5Where", where); objUi("s5", "w5Obj");
  const zok = eqOk4();                                         // спрямо хванатия ооцит (4.11)
  setRow("w5Z", PIP5.text(pressed3() && S5.phase === "pvp" ? T(", допира") : zok ? T(" (екватор)") : ""), (pressed3() && S5.phase === "pvp") || zok ? "ok" : "");
  setRow("w5HZ", HOLD5.text(Math.abs(S5.Hz - Math.max(C4.EQ, HOLD_FLOOR2)) <= Z2_TOL ? T(" (екватор)") : ""), Math.abs(S5.Hz - Math.max(C4.EQ, HOLD_FLOOR2)) <= Z2_TOL ? "ok" : "");
  const ins = S5.phase === "pvp" ? insideSperm() : null;
  setRow("w5Sp", S5.phase === "pvp" ? (ins ? (T3.load > 1 ? T`в иглата: ${insideList().length} от ${T3.load}` : T("в иглата")) : T("няма")) : U.sperm.out ? spermLoc4() : T("в иглата"),
       (S5.phase !== "pvp" && U.sperm.out) ? (U.sperm.loc === "ooplasm" ? "ok" : "bad") : "");
  const [fd, fk] = S5.phase === "pvp" ? [T3.flow, T3.flowK] : [-Math.sign(Math.round(U.flow * 10)), U.flowK];
  setRow("w5Flow", injWord(fd, fk), injCls(fd, fk));
  suctionUi("s5", OD5.suction);
  setRow("w5Hold", S5.held ? T("хванат") : S5.suction ? T("смукане, още не е хванат") : T("свободен"), S5.held ? "ok" : "");
  const [nearO, nearD] = nearestCell(OD5);
  const pbCell = S5.heldCell || (nearO && nearD < 250 && !nearO.done ? nearO : null);
  if (!pbCell) setRow("w5Pb", "–");
  else {
    const h = pbClock(pbCell), tl = pbTilt(pbCell), good = orientErr(h) <= ORIENT_TOL_H && Math.abs(tl) <= TILT_TOL;
    setRow("w5Pb", T`${h.toFixed(1)} ч, ${Math.abs(tl) < 3 ? T("във фокуса") : Math.abs(tl).toFixed(0) + "° " + (tl > 0 ? T("под") : T("над"))}`, good ? "ok" : "");
  }
  setRow("w5Mem", `${U.zona.pierced ? T("пробита") : T("цяла")} / ${U.opposite ? T("пробита и отсреща") : U.mem.broken ? T("пробита") : U.mem.inv > 0.5 ? T`фуния ${U.mem.inv.toFixed(0)} µm` : T("цяла")}`, U.opposite ? "bad" : "");
  setRow("w5Med", `${U.medIn.toFixed(0)} µm`, U.medIn > C4.MEDIUM_TOL ? "bad" : "");
  renderResults("s5", T("Клетка"), T("Още няма завършени клетки"), ss.state === "done" || ss.state === "expired" ? S5.n : S5.results.length);
}

/* ---------------- рисуване: едно блюдо, двете капки, пипетите, ооцитът */
function draw5() {
  const g = CV5.g, s = scale5();
  g.fillStyle = COL3.oil; g.fillRect(0, 0, CV5.W, CV5.H);
  drawDrop(g, ...v2s5(...d2v5(0, 0)), C3.DROP_R, s, COL3.pvp);
  drawDrop(g, ...v2s5(...d2v5(C5.OO_DROP[0], C5.OO_DROP[1])), C5.OO_DROP_R, s, C.medium);
  const into = { g, W: CV5.W, H: CV5.H };                             // 4.12: функциите на етапи 2 и 4 рисуват в нашата картина
  drawInto(CV3, into, () => drawFreeAll3(S5.F));                // сперматозоидите в PVP (етап 2)
  const ht = holdTip5(), [hx, hy] = v2s5(ht[0], ht[1]);
  drawHoldAt(g, hx, hy, -sd4() > 0, s, Math.abs(S5.Hz - (S5.F ?? 0)), S5.obj, holdBroken5(), CV5.W);
  drawCells(g, { P: p => v2s5(p[0], p[1]), s, W: CV5.W, H: CV5.H, F: S5.F ?? 0, obj: S5.obj }, S5.cells, { skip: S5.heldCell });   // oocyte.js
  // хванатият ооцит и иглата: в PVP - както в етап 2 (със сперматозоидите в нея и прицела), при ооцита - както в етап 4
  if (S5.phase === "pvp") drawInto(CV3, into, () => { if (S5.heldCell) drawInto(CV4, into, () => drawOocyte4(g, s)); drawPipette3(); drawInsideAll3(); drawAim3(g, ...v2s5(S5.N[0], S5.N[1]), s); });
  else drawInto(CV4, into, () => { if (S5.heldCell) drawOocyte4(g, s); drawNeedle4(g, s); });
  drawScopeFrame(g, CV5.W, CV5.H, s);
  // отчупените парчета (в координатите на блюдото)
  drawShards(g, "s5", p => v2s5(p[0] - S5.D[0], p[1] - S5.D[1]), s, Math.min(1, Math.abs((S5.F ?? 0)) / 60));
  hudStage(g, CV5.H, "s5");
  edgeArrows5(g);
}

/* ---------------- вход */
const cv5 = $("cv5");
function resize5() { [CV5.W, CV5.H, CV5.g] = fitCanvas(cv5, "scope5"); }
watchScope("s5", resize5);
const at5 = (x, y) => fromScreen(x, y, 0, 0, scale5(), CV5.W, CV5.H);              // екран -> изглед
function pickAt5(x, y) {
  const s = scale5(), p = at5(x, y);
  if (onTool(p, S5.N, sd4(), s)) return "needle";
  return onTool(p, holdTip5(), -sd4(), s, HOLD_R) ? "hold" : "dish";          // holding пипетата идва от другата страна
}
bindScope(cv5, "s5", {                                        // 4.12: общо в controls.js
  down: (x, y) => { setTool("s5", pickAt5(x, y)); return S5.mode; },
  hover: (x, y) => pickAt5(x, y) === "dish" ? "move" : "grab",
  move: (m, dx, dy) => { const s = scale5(); dx /= s; dy /= s; if (m === "needle") pendAdd(S5, dx, dy); else if (m === "hold") moveHold5(dx, dy); else moveDish5(dx, dy); },
  // 4.10 (като етап 2): в PVP капката кратко щракване докарва върха на иглата до това място (височината остава)
  click: (x, y) => { if (!clickAimOn() || S5.phase !== "pvp" || !inPVP3()) return; start5(); pendTo(S5, at5(x, y), S5.N); },
});
// holding пипетата на етап 5 (4.11): като в етап 3 - стената ѝ опира дъното на екватора; натиск - плъзгане, огъване, чупене
const HOLD5 = new Needle({ o: () => S5, zKey: "Hz", bendKey: "bendHold", label: v => T`Holding: ${v}`, zMax: () => C5.Z_MAX,
  zero: () => HOLD_FLOOR2, floor: () => Math.max(C4.EQ, HOLD_FLOOR2),
  kind: "hold", stage: "s5", pen: () => U.pen, slide: u => moveHold5(sd4() * u, 0), tip: () => holdTip5(), dir: () => -sd4(),
  shardAt: p => [p[0] + S5.D[0], p[1] + S5.D[1]],
  lose: () => release(OD5),
  swap: () => { S5.Hz = Math.max(C4.EQ, HOLD_FLOOR2) + 40; } });
const holdBroken5 = () => HOLD5.broken();
// иглата на етап 5 (общ клас Needle, 4.11): в PVP показанието е височината на върха (както в етап 2), при ооцита - на оста
const PIP5 = new Needle({ o: () => S5, zKey: "Z", bendKey: "bend", label: v => T`Игла: ${v}`, floor: () => C3.Z_CONTACT, below: 0.01,
  zMax: () => C5.Z_MAX, zero: () => S5.phase === "pvp" ? C3.Z_CONTACT : 0,
  kind: "needle", stage: "s5", pen: () => T3.pen, slide: u => moveTip4(-sd4() * u, 0), tip: () => tip3(), dir: () => side3(),
  lose: lose3, swap: () => { S5.Z = 20; }, lost: LOST_SPERM });
function setObj5(i) { setObjective(STAGES.s5, i); }
$("btnCheck5").onclick = () => check5();
$("btnNew5").onclick = () => newCell5(); $("res5Next").onclick = () => newCell5();
function open5() { U.lift = lift5; S5.results = []; resize5(); newCell5(); levelUi3(); helpOpen("s5"); }   // 4.12: openStage (ui.js)

/* ---------------- цикъл */
function frame5(dt) {                                       // 4.12: от общия цикъл (controls.js: frameLoop)
  if (CV5.g && S5.session) {
    const fine = fineK(keys5), ip5 = [...S5.N];    // ip5 - къде беше иглата (търкалянето)
    if (accepts5()) {
      pendStep(S5, dt, moveTip4);
      // 4.11: както в етап 3 (и за двата джойстика) - стрелки / Q, E: holding пипетата; I J K L / U, O: инжекционната игла
      const [mx, my] = keyXY(keys5, "needle");
      joy(mx, my, C3.PIP_SPEED * fine * dt, moveTip4);
      const [hx, hy] = keyXY(keys5, "hold");
      joy(hx, hy, PIP_SPEED2 * fine * dt, moveHold5);
      const [dx, dy] = keyXY(keys5, "dish");
      joy(dx, dy, C5.STAGE_SPEED * fine * dt, moveDish5);
      const btn = ax(keys5, null, null, S5.holdUp, S5.holdDown);
      const dzh = keyAx(keys5, "hold", "z") + (S5.act === "hold" ? btn : 0);
      if (dzh) start5();
      HOLD5.drive(Math.sign(dzh) * Z2_SPEED * fine * dt, dt);
      const dz = keyAx(keys5, "needle", "z") + (S5.act === "hold" ? 0 : btn);
      if (dz) start5();
      PIP5.drive(dz * C4.Z_SPEED * fine * dt, dt);
    }
    const cmd = injCmd(S5);                                       // 4.12: един инжектор (needle.js) - в PVP и при ооцита
    // сперматозоидите в PVP (етап 2)
    T3.flow = S5.phase === "pvp" && accepts5() ? cmd : 0;
    injRamp(T3, T3.flow, dt, fine < 1);
    if (T3.flow) start5();
    if (!S5.paused) sim3(dt, fine < 1);
    handoff5();
    if (!S5.paused) dropStep(dt, OD5, ip5, holdBroken5());    // 4.12: капката с ооцитите - както в етап 3
    driftStep5(dt, needleTouching(OD5));
    // инжекторът при ооцита (етап 4)
    if (S5.phase === "oocyte") {
      if (accepts5()) offEqCheck4(S5.zPrev);                  // 4.11: спусната върху хванатия ооцит извън екватора (етап 4)
      S5.zPrev = S5.Z;
      // инжекторът работи и извън ооцита: така следващият сперматозоид се докарва до върха в капката
      flow4(dt); if (queueStep4(S5.queue, U.lastCol, S5.held)) S5.poly = true;
      if (S5.held) orientCheck5();
      else if (U.sperm.out && !U.sperm.none) {            // изтласкан в капката, а не в ооцит: изгубен
        U.sperm = noSperm4(true);
        penalize(T3.pen, "lost");
        say([T("Сперматозоидът излезе от иглата в капката и е изгубен."), S5.queue.length ? T("В иглата има още: продължи с него.") : T("Върни се в PVP за нов.")], "warn", 3200);
        if (S5.queue.length) promoteNext5(); else S5.phase = "pvp";
      }
    }
    clockStep("s5", dt, limit5(), () => showReport5(true), false);     // незавършените клетки получават 0
    uiTick("s5", dt);
  }
}
