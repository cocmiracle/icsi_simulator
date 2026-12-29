"use strict";
/* ============================================================ ЕТАП 5: цялата процедура (вариант Б, стъпка 1) */
// едно блюдо: капка PVP с център (0, 0) и капка с ооцита вдясно; пипетите стоят на място в изгледа,
// блюдото се мести; D = точката от блюдото в центъра на изгледа (µm). Ползват се двигателите на етапи 2 и 4.
// JERK: над тази скорост на иглата (µm/s) сперматозоидът мръдва към върха; JERK_CONTACT - същото при удар в ооцита
const C5 = { OO_DROP: [1300 + DROP_R, 0], OO_DROP_R: DROP_R, CAPTURE: 30, STAGE_SPEED: 400, Z_MAX: 200, JERK: 140, JERK_CONTACT: 70,
             W: { sperm: 30, oocyte: 30, injection: 40 } };
const S5 = { obj: 2, D: [0, 0], N: [0, 0], Z: 4, H: [0, 0], Hz: 78, results: [], paused: true, act: "pip" };
let W5 = 1, H5 = 1, ctx5 = null, pend5 = [0, 0], toast5Timer = 0;
const keys5 = new Set();
const scale5 = () => OBJ2[S5.obj][1] * (W5 / FIELD_REF);
const v2s5 = (x, y) => [W5 / 2 + x * scale5(), H5 / 2 + y * scale5()];          // изглед (µm) -> екран
const d2v5 = (x, y) => [x - S5.D[0], y - S5.D[1]];                           // блюдо -> изглед
// 4.11 (Тихомир, 23.12: „трябва управление на лявата пипета“): holding пипетата се движи (стрелките) и вдига / спуска (Q / E),
// както в етап 3; S5.H - къде е хванатият ооцит (центърът пред пипетата) в изгледа, S5.Hz - височината на оста ѝ
const holdTip5 = () => [S5.H[0] - sd4() * (C4.ZONA_OUT + 1), S5.H[1]];
// иглата спрямо хванатия ооцит (кодът на етап 4 смята с ооцит в началото на координатите и на височина C4.EQ)
const rel5 = () => [S5.N[0] - S5.H[0], S5.N[1] - S5.H[1]];
const zrel5 = () => S5.Z - (S5.held ? Math.max(0, S5.Hz - C4.EQ) : 0);
const accepts5 = () => !S5.paused && (S5.session.state === "ready" || S5.session.state === "running");

function weights5() {                                    // тежестите на трите части, сведени до 100
  const a = C5.W.sperm, o = C5.W.oocyte, b = C5.W.injection, t = a + o + b;
  return t > 0 ? [a / t, o / t, b / t] : [1 / 3, 1 / 3, 1 / 3];
}
function cellScore5(expired) {
  if (expired || S5.poly) return 0;                          // два сперматозоида в един ооцит: като изтекло време
  const [ws, wo, wi] = weights5();
  return Math.round(penScore(T3.pen, false) * ws + penScore(S5.penO, false) * wo + penScore(U.pen, false) * wi);
}
function placeOocytes5(n) {
  // ооцитите в капката: на случайни места, без да се застъпват, всеки със случайна ориентация
  const out = [];
  for (let k = 0; k < 6000 && out.length < n; k++) {
    const r = (C5.OO_DROP_R - 170) * Math.sqrt(Math.random()), a = Math.random() * 2 * Math.PI;
    const p = [C5.OO_DROP[0] + r * Math.cos(a), C5.OO_DROP[1] + r * Math.sin(a)];
    if (out.some(o => Math.hypot(o.oo[0] - p[0], o.oo[1] - p[1]) < 2 * ZONA_OUT + 50)) continue;
    out.push({ cell: makeCell([0, 0], n > 3 ? 520 : 900), oo: p, done: false, doneIndex: 0 });
  }
  return out;
}
const limit5 = () => lim(5) * S5.n;                        // общо: по една минута на клетка
function resetPart5() {
  // следващата клетка: нов сперматозоид, ново инжектиране, нови точки
  S5.phase = "pvp"; S5.spermInfo = null;
  T3.pen = newPen("s2"); U.pen = newPen("s4"); S5.penO = newPen("s3"); S5.orientDone = false;
  U.zona = { pierced: false, dent: 0, ang: sd4() > 0 ? 0 : Math.PI }; U.mem = { broken: false, inv: 0, asp: 0, ang: U.zona.ang };
  U.cyto = 0; U.flow = 0; U.medIn = 0; U.oilIn = null; U.sperm = { u: 0, out: false, none: true, loc: null, pos: null };
  U.opposite = false; U.damaged = false; U.heightWarn = 0; U.inside = false; U.withdrawn = false; U.holdAsp = U.holdExp = false; U.reout = false;
  S5.injPrev = null; S5.prevN = [...S5.N]; S5.driftWarn = 0; S5.poly = false;
  if (S5.session) S5.session.lap = S5.session.t;
  if (S5.queue && S5.queue.length) promoteNext5();      // следващият сперматозоид вече е в иглата
}
function spermPens5(sp) {
  // точките за качеството на сперматозоида отиват при ооцита, в който е инжектиран
  const k = [];
  if (sp.morph !== "normal") k.push("bad_morphology");
  if (!sp.wasMotile) k.push("immotile");
  if (sp.dirIn < 0) k.push("head_first");
  if (!sp.immobilized && sp.wasMotile) k.push("failed_check");
  return k;
}
function promoteNext5() {
  const q = S5.queue.shift();
  U.sperm = { u: q.u, out: false, none: false, loc: null, pos: null };
  for (const k of q.pens) penalize(T3.pen, k);
  S5.spermInfo = q.info; S5.phase = "oocyte";
  if (q.u > 15)                                          // далеч от върха: иначе в ооцита ще влезе много среда
    setTimeout(() => toast5([T`Следващият сперматозоид е на ${q.u.toFixed(0)} µm от върха.`, T("Преди да влезеш в ооцита, изтласкай леко в капката, докато дойде до върха.")], "info", 4200), 1500);
}
function queueStep5(delta) {
  // останалите в иглата се движат с течността; ако някой излезе, докато иглата е в ооцита с вече инжектиран - два в един ооцит
  if (!S5.queue.length || !delta) return;
  for (const q of S5.queue) q.u -= delta;
  while (S5.queue.length && S5.queue[0].u <= 0) {
    S5.queue.shift();
    const r = Math.hypot(...rel5());
    if (S5.held && U.zona.pierced && r < C4.ZONA_OUT && U.sperm.out) {
      S5.poly = true;
      toast5([T("Втори сперматозоид влезе в същия ооцит!"), T("Два сперматозоида в един ооцит: клетката е 0 точки.")], "err", 4200);
    } else toast5([T("Сперматозоид излезе от иглата в средата и е изгубен.")], "warn", 3000);
  }
}
function newCell5() {
  T3.shard = null; T3.oilDrops = []; T3.oil = null; S5.F = 0; S5.obj = 0;                                  // 11.11: на 4x се виждат и двете капки                                              // започва в PVP: фокусът на дъното
  // ново упражнение: цялото блюдо отначало
  stopAutoNext("s5");
  S5.n = CNT.s5;
  S5.session = { t: 0, state: "ready", attempts: 0, lap: 0 }; S5.holdHint = false;
  S5.results = [];
  S5.D = [0, 0]; S5.N = [sd4() * 40, 0]; S5.Z = 4; pend5 = [0, 0]; PIP5.reset();
  S5.shards = [];
  S5.H = [0, 0]; S5.Hz = Math.max(C4.EQ, HOLD_FLOOR2); HOLD5.reset();          // 4.11: holding - на екватора (случаен старт - над него)
  if (rStart()) {                                         // 4.10: случаен старт - на фокус е дъното на PVP или иглата
    S5.obj = rPick(OBJ.length); S5.Z = Math.min(C5.Z_MAX, 4 + rAmt());
    S5.Hz = Math.min(C5.Z_MAX, Math.max(C4.EQ, HOLD_FLOOR2) + rAmt());       // 4.11: и holding пипетата
    if (rFocus()) S5.F = [0, S5.Z, S5.Hz][rPick(3)];
  }
  S5.mode = "pip"; S5.act = "pip"; S5.suction = false; S5.held = false; S5.heldCell = null; $("btnHold5").setAttribute("aria-pressed", false);
  S5.cells = placeOocytes5(S5.n);
  // двигателят на етап 2 (сперматозоидите)
  // в капката: поне по един годен сперматозоид за всеки ооцит
  T3.n = CNT.s5sperm; T3.load = CNT.s5load; T3.sperm = makeSperm(Math.max(T3.n, S5.n + 2), Math.max(4, S5.n, T3.load)); T3.t = 0; T3.cam = [...S5.D]; T3.off = [...S5.N]; T3.prevTip = tip3();
  S5.queue = [];
  T3.z = S5.Z; T3.flow = 0; T3.bottomDrag = 0; T3.session = S5.session; T3.paused = false;
  // двигателят на етап 4 (zona, мембрана, инжектор); ооцитът е този, който е хванат
  U.session = S5.session; U.paused = false; U.cell = null; U.tip = [...S5.N]; U.z = S5.Z;
  resetPart5();
  $("result5").hidden = true; $("toast5").hidden = true; showLastCheck("lastCheck5", null);
  setMode5("pip"); where5(); ui5();
}
function where5() {
  $("where").textContent = T`Етап 5: цялата процедура (${S.side < 0 ? T("десняк") : T("левак")}${GAME.practice ? T(", упражнение") : ""})`;
  $("title5").textContent = $("where").textContent + T(" · версия 4.11.1");
}
function start5() { if (S5.session.state === "ready") S5.session.state = "running"; }
function toast5(lines, kind, ms) {
  const t = $("toast5");
  t.innerHTML = lines.map(l => `<div>${l}</div>`).join("");
  t.className = "toast " + (kind === "err" ? "" : kind);
  t.hidden = false; clearTimeout(toast5Timer);
  toast5Timer = setTimeout(() => { t.hidden = true; }, ms || 3000);
}
function setMode5(m) {
  S5.mode = m; if (m !== "dish") S5.act = m;             // 4.11: ▼ / ▲ действат на избраната пипета (holding или игла)
  for (const [id, k] of [["mode5Hold", "hold"], ["mode5Pip", "pip"], ["mode5Dish", "dish"]]) $(id).setAttribute("aria-pressed", m === k);
  $("btnDown5").title = S5.act === "hold" ? T("E, задръж") : T("O, задръж");
  $("btnUp5").title = S5.act === "hold" ? T("Q, задръж") : T("U, задръж");
}
// 4.11 (Тихомир, 23.12: „няма ооцити“): капка извън картината - стрелка в края на картината към нея (WASD мести блюдото)
function edgeArrows5(g) {
  const s = scale5();
  for (const [c, r, label] of [[[0, 0], C3.DROP_R, T("PVP")], [C5.OO_DROP, C5.OO_DROP_R, T("Ооцити")]]) {
    const vx = c[0] - S5.D[0], vy = c[1] - S5.D[1], [sx, sy] = v2s5(vx, vy), R = r * s;
    if (sx + R > 0 && sx - R < W5 && sy + R > 0 && sy - R < H5) continue;          // поне част от капката се вижда
    const a = Math.atan2(sy - H5 / 2, sx - W5 / 2), m = 46;
    const k = Math.min((W5 / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(a))), (H5 / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(a))));
    const x = W5 / 2 + Math.cos(a) * k, y = H5 / 2 + Math.sin(a) * k;
    g.save(); g.translate(x, y);
    g.fillStyle = "rgba(255,255,255,0.8)"; g.strokeStyle = "#1E1E1E"; g.lineWidth = 1.5;
    g.rotate(a); g.beginPath(); g.moveTo(16, 0); g.lineTo(-8, -11); g.lineTo(-8, 11); g.closePath(); g.fill(); g.stroke(); g.rotate(-a);
    g.font = '500 13px "IBM Plex Sans", sans-serif'; g.textAlign = "center"; g.fillStyle = "#1E1E1E";
    g.fillText(label, -Math.cos(a) * 30, -Math.sin(a) * 26 + 4);
    g.restore();
  }
}
function inPVP5(dishPt) { return Math.hypot(dishPt[0], dishPt[1]) <= C3.DROP_R; }
function inOoDrop5(dishPt) { return Math.hypot(dishPt[0] - C5.OO_DROP[0], dishPt[1] - C5.OO_DROP[1]) <= C5.OO_DROP_R; }
const tipDish5 = () => [S5.D[0] + S5.N[0], S5.D[1] + S5.N[1]];

/* ---------------- движение */
function moveNeedle5(dx, dy) {
  if (!accepts5() || (!dx && !dy)) return;
  start5();
  if (S5.held) {                                       // при хванат ооцит: zona, фуния, отсрещна мембрана (етап 4)
    U.tip = rel5(); U.z = zrel5(); moveTip4(dx, dy); S5.N = [U.tip[0] + S5.H[0], U.tip[1] + S5.H[1]];
  } else {
    S5.N = clampView(S5.N[0] + dx, S5.N[1] + dy, scale5(), W5, H5);
  }
}
function moveHold5(dx, dy) {
  if (!accepts5() || (!dx && !dy)) return;
  if (U.zona.pierced && U.inside) {
    if (performance.now() - (S5.dishWarn || 0) > 2500) { S5.dishWarn = performance.now(); toast5([T("Иглата е в ооцита: изтегли я, преди да местиш holding пипетата.")], "warn", 2400); }
    return;
  }
  start5();
  S5.H = clampView(S5.H[0] + dx, S5.H[1] + dy, scale5(), W5, H5);
}
function moveDish5(dx, dy) {
  if (!accepts5() || (!dx && !dy)) return;
  if (U.zona.pierced && U.inside) {
    if (performance.now() - (S5.dishWarn || 0) > 2500) { S5.dishWarn = performance.now(); toast5([T("Иглата е в ооцита: изтегли я, преди да местиш блюдото.")], "warn", 2400); }
    return;
  }
  start5();
  S5.D = [S5.D[0] - dx, S5.D[1] - dy];                 // блюдото надясно = изгледът наляво в блюдото
}
function toggleHold5() {
  if (!accepts5()) return;
  start5(); S5.suction = !S5.suction;
  $("btnHold5").setAttribute("aria-pressed", S5.suction);
  if (!S5.suction && S5.heldCell) {                      // пускане: ооцитът остава в блюдото там, където е
    if (U.zona.pierced && U.inside) { S5.suction = true; $("btnHold5").setAttribute("aria-pressed", true); toast5([T("Първо изтегли иглата от ооцита.")], "warn", 2200); return; }
    release5();
  }
}
function release5() {
  const o = S5.heldCell; if (!o) return;
  o.oo = [S5.D[0] + S5.H[0], S5.D[1] + S5.H[1]]; S5.heldCell = null; S5.held = false;
  S5.suction = false; $("btnHold5").setAttribute("aria-pressed", false);
}
function nearestOocyte5() {
  let best = null, bd = Infinity;
  for (const o of S5.cells) { const ov = d2v5(o.oo[0], o.oo[1]), d = Math.hypot(ov[0] - S5.H[0], ov[1] - S5.H[1]); if (d < bd) { bd = d; best = o; } }
  return [best, bd];
}
function holdStep5(dt) {
  if (!S5.suction || S5.heldCell) return;
  const [o, d] = nearestOocyte5();
  if (!o) return;
  const ov0 = d2v5(o.oo[0], o.oo[1]), ov = [ov0[0] - S5.H[0], ov0[1] - S5.H[1]];   // спрямо holding пипетата
  if (d < C5.CAPTURE && o.done) {
    if (performance.now() - (S5.capWarn || 0) > 3000) { S5.capWarn = performance.now(); toast5([T`Този ооцит вече е инжектиран (клетка ${o.doneIndex}).`, T("Пусни смукането и хвани друг.")], "warn", 2600); }
    return;
  }
  if (d < C5.CAPTURE && S5.Hz > Math.max(C4.EQ, HOLD_FLOOR2) + Z2_TOL) {          // 4.11: holding пипетата е над ооцита
    if (performance.now() - (S5.capWarn || 0) > 3000) { S5.capWarn = performance.now(); toast5([T("Holding пипетата е над ооцита: спусни я до екватора (E), за да го хване.")], "warn", 2600); }
    return;
  }
  if (holdBroken5()) return;
  if (d < C5.CAPTURE && Math.hypot(...rel5()) < C4.ZONA_OUT + 10) {      // иглата е там, където ще дойде ооцитът
    if (performance.now() - (S5.capWarn || 0) > 3000) { S5.capWarn = performance.now(); toast5([T("Иглата пречи: отдръпни я встрани от ооцита и тогава го хвани.")], "warn", 2600); }
    return;
  }
  if (d < C5.CAPTURE) {
    const k = Math.min(1, dt * 6); o.oo = [o.oo[0] - ov[0] * k, o.oo[1] - ov[1] * k];
    if (d < 1) {
      S5.heldCell = o; S5.held = true; U.cell = o.cell;
      if (o.findT == null) o.findT = S5.session.t - (S5.session.lap || 0);      // време до намирането (11.11)
      toast5([T("Ооцитът е хванат. Вдигни иглата до екватора (около 78 µm) и инжектирай.")], "info", 2600);
    }
  } else if (d < C5.CAPTURE * 4 && performance.now() - (S5.capWarn || 0) > 3000) {
    S5.capWarn = performance.now(); toast5([T`Ооцитът е на ${Math.round(d)} µm от holding пипетата.`, T("Премести блюдото така, че ооцитът да опре в нея.")], "warn", 2400);
  }
}
function orientStep5(dt) {
  // всички ооцити в капката: бутане, търкаляне с иглата, сблъсъци помежду им, търкаляне по дъното
  const cs = S5.cells;
  for (const o of cs) { const c = o.cell; c.held = o === S5.heldCell; c.pos = c.held ? [...S5.H] : [o.oo[0] - S5.D[0], o.oo[1] - S5.D[1]]; }
  S.cells = cs.map(o => o.cell); S.pip = [...S5.H]; S.z = Z2_EQ; S.inj = [...S5.N]; S.zi = S5.Z;
  S.dish = [C5.OO_DROP[0] - S5.D[0], C5.OO_DROP[1] - S5.D[1]];          // капката с ооцитите (в изгледа)
  S.injPrev = S5.injPrev || [S.inj[0], S.inj[1], S.zi];
  // скоростта на иглата - за лекия отскок при удар (4.9, общо с етап 3)
  S.injVel = dt > 0 && S5.injPrev ? [(S.inj[0] - S5.injPrev[0]) / dt, (S.inj[1] - S5.injPrev[1]) / dt] : [0, 0];
  rollStep(); cellMotion(dt || 0); resolveCollisions(); rollOnBottom();
  for (const o of cs) if (!o.cell.held) o.oo = [o.cell.pos[0] + S5.D[0], o.cell.pos[1] + S5.D[1]];
  S5.injPrev = S.injPrev;
  let contact = false;
  for (const o of cs) if (!o.cell.held && injContact(o.cell).d < ZONA_OUT + INJ_TIP_R + 2) contact = true;
  return { contact };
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
    U.sperm = { u: 0, out: true, none: true, loc: "none", pos: null };
    penalize(T3.pen, "lost"); S5.phase = "pvp";
    S5.queue = S5.queue.filter(q => q.u > 0);
    if (S5.queue.length) promoteNext5();
    toast5([T("Сперматозоидът излезе от иглата при резко движение."), S5.phase === "pvp" ? T("Върни се в PVP капката за нов.") : T("Следващият в иглата става първи.")], "err", 3600);
  } else if (performance.now() - S5.driftWarn > 2500) {
    S5.driftWarn = performance.now();
    toast5([T`Сперматозоидът мръдна към върха (${Math.max(0, U.sperm.u).toFixed(0)} µm).`, T("Мести иглата по-плавно, особено когато търкаляш ооцита.")], "warn", 2600);
  }
}
// ориентацията се оценява в момента, в който иглата пробие zona
function orientCheck5() {
  if (S5.orientDone || !S5.held || !U.zona.pierced) return;
  S5.orientDone = true;
  const h = pbClock(U.cell), tilt = pbTilt(U.cell), err = orientErr(h);
  if (Math.abs(tilt) > TILT_TOL) penalize(S5.penO, "pb_focus");
  else if (err > ORIENT_TOL_H) penalize(S5.penO, "pb_position");
  const ok = Math.abs(tilt) <= TILT_TOL && err <= ORIENT_TOL_H;
  toast5(ok ? [T`Ориентацията е добра: телцето е на ${h.toFixed(1)} ч, във фокуса.`]
            : [T`Ориентацията не е добра: телцето е на ${h.toFixed(1)} ч, ${Math.abs(tilt).toFixed(0)}° от фокуса.`, T("Трябва да е на 12 или 6 часа, в екватора.")], ok ? "info" : "warn", 3200);
}

// пренасяне на сперматозоида от етап 2 към етап 4, щом иглата влезе в капката с ооцита
function handoff5() {
  if (S5.phase !== "pvp" || !inOoDrop5(tipDish5())) return;
  S5.phase = "oocyte";
  if (!S5.holdHint) {                                     // 27.11 (тестерите): не се разбираше как се хваща; 4.11 - пипетата вече се мести
    S5.holdHint = true;
    setTimeout(() => toast5([T("Доближи ооцит до holding пипетата: местиш блюдото (WASD) или пипетата (стрелките)."), T("Holding пипетата трябва да е на екватора (E / Q).")], "info", 4500), 3500);
  }
  const sp = insideSperm(), all = insideList();
  if (!sp) { U.sperm = { u: 0, out: true, none: true, loc: "none", pos: null }; toast5([T("В иглата няма сперматозоид."), T("Върни се в PVP капката и засмучи.")], "warn", 3000); S5.phase = "pvp"; return; }
  // оценката на сперматозоида: точките отиват в неговия дял
  const ev = evaluate3();
  for (const k of spermPens5(sp)) penalize(T3.pen, k);
  S5.spermInfo = { morph: sp.morph, ok: ev.ok, problems: ev.problems };
  U.sperm = { u: Math.max(2, Math.min(40, sp.uHead)), out: false, none: false, loc: null, pos: null };
  // останалите в иглата чакат за следващите ооцити
  S5.queue = all.slice(1).map(x => ({ u: Math.max(U.sperm.u + 6, x.uHead), pens: spermPens5(x), info: { morph: x.morph, problems: [] } }));
  T3.sperm = T3.sperm.filter(x => !x.inside);              // вече са в иглата на етап 4
}

/* ---------------- проверка и резултат */
function check5() {
  if (!accepts5()) return;
  start5(); S5.session.attempts++;
  const p = [];
  if (S5.phase === "pvp") p.push(T("Засмучи сперматозоид в PVP капката и го пренеси до капката с ооцитите."));
  else if (!S5.held) p.push(T("Хвани ооцит с holding пипетата (G), преди да инжектираш."));
  else {
    if (!U.sperm.out) p.push(T("Сперматозоидът е още в иглата: пробий мембраната със засмукване и го изтласкай."));
    else if (U.sperm.loc === "pvs") p.push(T("Сперматозоидът не е в цитоплазмата: мембраната не беше пробита."));
    else if (U.sperm.loc !== "ooplasm") p.push(T("Сперматозоидът е извън ооцита."));
    if (U.sperm.out && U.sperm.loc === "ooplasm" && !withdrawn4()) p.push(T("Изтегли иглата от ооцита и провери отново."));
  }
  if (p.length) {
    penalize(U.pen, "failed_check");
    if (S5.held && (!U.sperm.out || U.sperm.loc === "out")) penalize(U.pen, "not_delivered");
    if (U.sperm.loc === "pvs") penalize(U.pen, "no_breach");
    toast5(p, "err", 4200); showLastCheck("lastCheck5", p, false); ui5(); return;
  }
  // клетката е готова: записва се, ооцитът се пуска и остава отбелязан в капката
  const notes5 = [];
  { const dn = depthNote4(); if (dn) notes5.push(dn); }
  if (U.medIn > C4.MEDIUM_TOL) { penalize(U.pen, "medium"); notes5.push(T`Твърде много среда в ооцита (${Math.round(U.medIn)} µm, до ${C4.MEDIUM_TOL}).`); }
  if (S5.poly) notes5.push(T("Два сперматозоида в един ооцит: клетката е 0 точки."));
  const sp = penScore(T3.pen, false), ori = penScore(S5.penO, false), inj = penScore(U.pen, false), cell = cellScore5(false);
  const o = S5.heldCell; o.done = true; o.doneIndex = S5.results.length + 1;
  const t = S5.session.t - (S5.session.lap || 0);
  S5.results.push({ n: o.doneIndex, t, ok: t <= lim(5), done: true, practice: GAME.practice, score: cell, sp, ori, inj, poly: S5.poly, find: o.findT });
  release5();
  showLastCheck("lastCheck5", [S5.poly ? T`Клетка ${o.doneIndex} от ${S5.n} е завършена, но с 0 точки.` : T`Правилно! Клетка ${o.doneIndex} от ${S5.n} е готова.`, ...notes5], !S5.poly);
  if (S5.results.length >= S5.n) { S5.session.state = "done"; $("toast5").hidden = true; showReport5(false); }
  else {
    resetPart5();
    const far = S5.phase === "oocyte" && U.sperm.u > 15;
    toast5([T`Клетка ${o.doneIndex} от ${S5.n} е готова.`,
            S5.phase !== "oocyte" ? T("Следващата: нов сперматозоид от PVP, после друг ооцит.")
            : far ? T`Следващият сперматозоид е на ${Math.round(U.sperm.u)} µm от върха: докарай го до върха с малко изтласкване навън, преди да влезеш, иначе в ооцита ще отиде много среда.`
                  : T("Следващият сперматозоид е в иглата: хвани друг ооцит.")], far ? "warn" : "info", far ? 5200 : 3600);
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
  $("res5Title").textContent = expired ? T`Времето изтече (${limit5()} s)` : T`Готово! ${S5.n} ${S5.n === 1 ? T("клетка") : T("клетки")} за ${S5.session.t.toFixed(1)} s`;
  $("res5Title").className = expired ? "bad" : "ok";
  $("res5Body").innerHTML = GAME.practice
    ? T`<p>Упражнение: ${S5.results.length} от ${S5.n} клетки за ${S5.session.t.toFixed(1)} s.</p>`
    : T`<table class="report"><thead><tr><th>Клетка</th><th>Време</th><th>Сперм. ${Math.round(ws * 100)}%</th><th>Ориент. ${Math.round(wo * 100)}%</th><th>Инж. ${Math.round(wi * 100)}%</th><th>Общо</th></tr></thead>
       <tbody>${rows.join("")}</tbody></table><p><b>${avgLine(S5.results, S5.n)}</b></p>`;
  const fs = S5.results.filter(r => r.find != null).map(r => r.find);
  if (fs.length) $("res5Body").innerHTML += `<p>${T`Намиране на ооцита: средно ${(fs.reduce((a, b) => a + b, 0) / fs.length).toFixed(1)} s (от ${Math.min(...fs).toFixed(1)} до ${Math.max(...fs).toFixed(1)} s)`}</p>`;
  $("result5").hidden = false;
}
function ui5() {
  if (!S5.session) return;
  const ss = S5.session, rem = Math.max(0, limit5() - ss.t), tEl = $("timer5");
  $("timerTitle5").textContent = GAME.practice ? T("Време (упражнение)") : T`Време за ${S5.n === 1 ? T("клетката") : S5.n + T(" клетки")}`;
  if (ss.state === "done") { tEl.textContent = `${ss.t.toFixed(1)} s`; tEl.className = "timer done"; }
  else if (GAME.practice) { tEl.textContent = fmtT(ss.t); tEl.className = "timer " + (ss.t > limit5() ? "warn" : ""); }
  else { tEl.textContent = fmtT(rem); tEl.className = "timer " + (rem <= T_CRIT ? "crit" : rem <= T_WARN ? "warn" : ""); }
  const cellNo = T`Клетка ${Math.min(S5.n, S5.results.length + 1)} от ${S5.n}: `;
  $("tstatus5").textContent = { ready: T("Тръгва при първото действие"), running: cellNo + (S5.phase === "pvp" ? T("сперматозоид от PVP") : S5.held ? T("инжектиране") : T("ориентиране и хващане")),
    done: T("Клетката е готова"), expired: T("Времето изтече"), fatal: fatalTxt() }[ss.state];
  // точки и грешки от двете части
  const rows = [];
  for (const [label, pen] of [[T("Сперматозоид"), T3.pen], [T("Ориентиране"), S5.penO], [T("Инжектиране"), U.pen]]) {
    const t = SCORE[pen.stage];
    for (const k of pen.items) rows.push([`${label}: ${penLbl(pen, k, (PEN_LABEL[k] || k).toLowerCase())}`, penVal(pen, k)]);
    if (pen.checks) rows.push([T`${label}: неуспешни проверки (${pen.checks})`, Math.min(t.failed_check_max, pen.checks * t.failed_check)]);
  }
  $("errs5").innerHTML = rows.length ? rows.map(([l, v]) => `<li><span>${l}</span>${GAME.practice ? "" : `<span class="pts">−${v}</span>`}</li>`).join("") : T('<li class="empty">Няма</li>');
  const el = $("score5");
  if (GAME.practice) { el.className = "score"; el.innerHTML = T("Упражнение<small>грешките се показват без точки</small>"); }
  else { const sc = cellScore5(ss.state === "expired"); el.className = "score " + (sc >= SCORE.pass ? "good" : "low"); el.innerHTML = T`${sc} / 100<small>за клетката (сперматозоид, ориентиране, инжектиране)</small>`; }
  // показания
  const td = tipDish5(), where = inPVP5(td) ? "PVP" : inOoDrop5(td) ? T("капката с ооцита") : T("масло между капките");
  set4("w5Where", where); set4("w5Obj", OBJ2[S5.obj][0]); $("obj5Out").textContent = OBJ2[S5.obj][0];
  const zok = Math.abs(zrel5() - C4.EQ) <= C4.HEIGHT_TOL;            // спрямо хванатия ооцит (4.11)
  set4("w5Z", PIP5.text(pressed3() && S5.phase === "pvp" ? T(", допира") : zok ? T(" (екватор)") : ""), (pressed3() && S5.phase === "pvp") || zok ? "ok" : "");
  set4("w5HZ", HOLD5.text(Math.abs(S5.Hz - Math.max(C4.EQ, HOLD_FLOOR2)) <= Z2_TOL ? T(" (екватор)") : ""), Math.abs(S5.Hz - Math.max(C4.EQ, HOLD_FLOOR2)) <= Z2_TOL ? "ok" : "");
  const ins = S5.phase === "pvp" ? insideSperm() : null;
  set4("w5Sp", S5.phase === "pvp" ? (ins ? (T3.load > 1 ? T`в иглата: ${insideList().length} от ${T3.load}` : T("в иглата")) : T("няма")) : U.sperm.out ? { ooplasm: T("в цитоплазмата"), pvs: T("под мембраната"), out: T("извън ооцита"), none: T("няма") }[U.sperm.loc] || T("няма") : T("в иглата"),
       (S5.phase !== "pvp" && U.sperm.out) ? (U.sperm.loc === "ooplasm" ? "ok" : "bad") : "");
  const fl = S5.phase === "pvp" ? T3.flow : -U.flow;
  set4("w5Flow", fl > 0.05 ? T("засмуква") : fl < -0.05 ? T("изтласква") : T("няма"));
  set4("w5Hold", S5.held ? T("хванат") : S5.suction ? T("смукане, още не е хванат") : T("свободен"), S5.held ? "ok" : "");
  const [nearO, nearD] = S5.cells && S5.cells.length ? nearestOocyte5() : [null, Infinity];
  const pbCell = S5.heldCell ? S5.heldCell.cell : nearO && nearD < 250 && !nearO.done ? nearO.cell : null;
  if (!pbCell) set4("w5Pb", "–");
  else {
    const h = pbClock(pbCell), tl = pbTilt(pbCell), good = orientErr(h) <= ORIENT_TOL_H && Math.abs(tl) <= TILT_TOL;
    set4("w5Pb", T`${h.toFixed(1)} ч, ${Math.abs(tl) < 3 ? T("във фокуса") : Math.abs(tl).toFixed(0) + "° " + (tl > 0 ? T("под") : T("над"))}`, good ? "ok" : "");
  }
  set4("w5Mem", `${U.zona.pierced ? T("пробита") : T("цяла")} / ${U.opposite ? T("пробита и отсреща") : U.mem.broken ? T("пробита") : U.mem.inv > 0.5 ? T`фуния ${U.mem.inv.toFixed(0)} µm` : T("цяла")}`, U.opposite ? "bad" : "");
  set4("w5Med", `${U.medIn.toFixed(0)} µm`, U.medIn > C4.MEDIUM_TOL ? "bad" : "");
  $("results5").innerHTML = S5.results.length ? S5.results.slice(-10).map(x =>
    T`<li class="${x.ok ? "ok" : x.practice ? "warn" : "bad"}"><span>Клетка ${x.n}</span><span>${x.done ? x.t.toFixed(1) + " s" : T("изтекло")}${x.practice ? "" : T`, ${x.score} т.`}</span></li>`).join("")
    : T('<li class="empty">Още няма завършени клетки</li>');
  $("inTime5").textContent = avgLine(S5.results, ss.state === "done" || ss.state === "expired" ? S5.n : S5.results.length);
}

/* ---------------- рисуване: едно блюдо, двете капки, пипетите, ооцитът */
function draw5() {
  const g = ctx5, s = scale5();
  g.fillStyle = COL3.oil; g.fillRect(0, 0, W5, H5);
  const drop = (c, r, fill) => { const [x, y] = v2s5(...d2v5(c[0], c[1])); g.beginPath(); g.arc(x, y, r * s, 0, 2 * Math.PI); g.fillStyle = fill; g.fill(); g.lineWidth = Math.max(2, 3 * s); g.strokeStyle = COL3.edge; g.stroke(); };
  drop([0, 0], C3.DROP_R, COL3.pvp);
  drop(C5.OO_DROP, C5.OO_DROP_R, C.medium);
  // сперматозоидите (рисува ги етап 2 в нашата картина)
  const keep = [ctx3, W3, H3, T3.obj, [...T3.cam]];
  ctx3 = g; W3 = W5; H3 = H5; T3.obj = S5.obj; T3.cam = [...S5.D];
  drawFreeAll3(S5.F ?? 0);
  [ctx3, W3, H3, T3.obj] = keep; T3.cam = keep[4];
  // holding пипетата и ооцитът (рисува ги етап 4, отместено в изгледа)
  const keep4 = [ctx4, W4, H4, U.obj, [...OFF4], FOCUS4, [...U.tip], U.z];
  ctx4 = g; W4 = W5; H4 = H5; U.obj = S5.obj;
  const inOo = inOoDrop5(tipDish5()) || S5.held;
  FOCUS4 = S5.F ?? 0;                                   // фокусът се върти от обучаемия (Z / X)                          // фокусът: на дъното в PVP, на екватора при ооцита
  const ht = holdTip5(), [hx, hy] = v2s5(ht[0] - (holdBroken5() ? sd4() * HOLD_BROKEN_UM : 0), ht[1]);   // счупена - по-къса
  drawHoldAt(g, hx, hy, -sd4() > 0, s, Math.abs(S5.Hz - FOCUS4), S5.obj);
  for (const o of S5.cells) {
    if (o === S5.heldCell) { OFF4 = [...S5.H]; drawOocyte4(g, s); continue; }
    const [cx, cy] = v2s5(...d2v5(o.oo[0], o.oo[1])), R = ZONA_OUT * s;
    if (cx < -R || cy < -R || cx > W5 + R || cy > H5 + R) continue;
    drawOocyteBody(g, { cx, cy, s, M: o.cell.M, granules: o.cell.granules, focus: FOCUS4, obj: S5.obj, pbHint: GAME.practice && !o.done });
    if (o.done) {                                      // готовите: зелено число
      const px = cx + R * 0.72, py = cy - R * 0.72;
      g.beginPath(); g.arc(px, py, 11, 0, 2 * Math.PI); g.fillStyle = C.done; g.fill();
      g.fillStyle = "#FFFFFF"; g.font = '600 13px "IBM Plex Sans", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(o.doneIndex), px, py + 0.5);
    }
  }
  // иглата (с цитоплазмата и сперматозоида вътре)
  OFF4 = [0, 0]; U.tip = [...S5.N]; U.z = S5.Z;
  // в иглата: в PVP - засмуканите там; при ооцита - текущият и чакащите
  const list = S5.phase === "pvp" ? insideList().map(x => x.uHead)
             : [...(!U.sperm.out && !U.sperm.none ? [U.sperm.u] : []), ...S5.queue.map(q => q.u)];
  const [ntx, nty] = w2s4(U.tip[0], U.tip[1]);
  drawNeedle(g, { tx: ntx, ty: nty, sd: sd4(), s, blur: S5.phase === "pvp" ? needleBlurPVP(S5.Z, S5.F, S5.obj, s) : Math.min(1, Math.abs(U.z - FOCUS4) / 25), W: W4, cyto: U.cyto, sperm: list, ...needleLook(S5.bend) });
  if (S5.phase === "pvp") drawAim3(g, ntx, nty, s);
  vignetteScale4(g, s);
  // отчупените парчета (T3.shard - на иглата; всички в координатите на блюдото)
  for (const sh of [...(S5.shards || []), ...(T3.shard ? [T3.shard] : [])]) { const [px, py] = v2s5(sh.pos[0] - S5.D[0], sh.pos[1] - S5.D[1]); drawShard(g, px, py, sh, s, Math.min(1, Math.abs(FOCUS4) / 60)); }
  hudStage(g, H4, "s5");
  edgeArrows5(g);
  [ctx4, W4, H4, U.obj] = keep4; OFF4 = keep4[4]; FOCUS4 = keep4[5];
  if (!S5.held) { U.tip = keep4[6]; U.z = keep4[7]; } else { U.tip = rel5(); U.z = zrel5(); }   // спрямо хванатия ооцит
}

/* ---------------- вход */
const cv5 = $("cv5");
function resize5() {
  const r = $("scope5").getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  W5 = Math.max(1, r.width); H5 = Math.max(1, r.height);
  cv5.width = Math.round(W5 * dpr); cv5.height = Math.round(H5 * dpr);
  ctx5 = cv5.getContext("2d"); ctx5.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(() => { if (!$("stage5").hidden) resize5(); }).observe($("scope5"));
function pickAt5(x, y) {
  const s = scale5(), vx = (x - W5 / 2) / s, vy = (y - H5 / 2) / s, grab = 12 / s, along = (vx - S5.N[0]) * sd4();
  if (along > -grab && Math.abs(vy - S5.N[1]) <= needleOuter(along) + grab) return "pip";
  const ht = holdTip5(), hal = (ht[0] - vx) * sd4();     // holding пипетата: от върха назад (навън от ооцита)
  return hal > -grab && Math.abs(vy - ht[1]) <= HOLD_OUT + grab ? "hold" : "dish";
}
const ptr5 = new Map(); let drag5 = null;
cv5.addEventListener("pointerdown", e => {
  if (!accepts5()) return;
  cv5.setPointerCapture(e.pointerId); ptr5.set(e.pointerId, 1);
  const r = cv5.getBoundingClientRect(); drag5 = { x: e.clientX - r.left, y: e.clientY - r.top };
  drag5.x0 = drag5.x; drag5.y0 = drag5.y; drag5.t0 = performance.now();
  setMode5(pickAt5(drag5.x, drag5.y)); cv5.style.cursor = S5.mode === "dish" ? "move" : "grabbing";
});
cv5.addEventListener("pointermove", e => {
  const r = cv5.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (!ptr5.has(e.pointerId)) { if (e.pointerType === "mouse") cv5.style.cursor = pickAt5(x, y) === "dish" ? "move" : "grab"; return; }
  if (!drag5) return;
  const s = scale5(), dx = (x - drag5.x) / s, dy = (y - drag5.y) / s; drag5 = { x, y };
  if (S5.mode === "pip") { pend5[0] += dx; pend5[1] += dy; } else if (S5.mode === "hold") moveHold5(dx, dy); else moveDish5(dx, dy);
});
const end5 = e => {
  // 4.10 (като етап 2): в PVP капката кратко щракване докарва върха на иглата до това място (височината остава)
  if (drag5 && e.type === "pointerup" && (GAME.practice || lvl2() === 1) && CLICK_AIM2 && accepts5() && ptr5.size === 1
      && S5.phase === "pvp" && inPVP5(tipDish5()) && Math.hypot(drag5.x - drag5.x0, drag5.y - drag5.y0) < 5 && performance.now() - drag5.t0 < 350) {
    const s = scale5(), vx = (drag5.x0 - W5 / 2) / s, vy = (drag5.y0 - H5 / 2) / s;
    start5(); pend5 = [vx - S5.N[0], vy - S5.N[1]];
  }
  ptr5.delete(e.pointerId); drag5 = null;
};
cv5.addEventListener("pointerup", end5); cv5.addEventListener("pointercancel", end5);
cv5.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); setObj5(S5.obj + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
// holding пипетата на етап 5 (4.11): като в етап 3 - стената ѝ опира дъното на екватора; натиск - плъзгане, огъване, чупене
const HOLD5 = new Needle({ o: () => S5, zKey: "Hz", bendKey: "bendHold", label: v => T`Holding: ${v}`, zMax: () => C5.Z_MAX,
  zero: () => HOLD_FLOOR2, floor: () => Math.max(C4.EQ, HOLD_FLOOR2) });
const holdBroken5 = () => !!(S5.bendHold && S5.bendHold.broken > 0);
function breakHold5() {
  penalize(U.pen, "holding_broken");
  { const h = holdTip5(), sh = newShard(h, -sd4(), HOLD_BROKEN_UM, 22); sh.pos = [sh.pos[0] + S5.D[0], sh.pos[1] + S5.D[1]]; S5.shards.push(sh); }
  if (S5.heldCell) release5();
  S5.suction = false; $("btnHold5").setAttribute("aria-pressed", false);
  S5.bendHold.onSwap = () => { S5.Hz = Math.max(C4.EQ, HOLD_FLOOR2) + 40; toast5([T("Holding пипетата е сменена с нова, вдигната над дъното.")], "info", 2200); };
  if (brokenBig(T("Holding пипетата се счупи от натиска в дъното."), "s5")) return;
  toast5([T("Holding пипетата се счупи от натиска в дъното!"), T("Ооцитът е пуснат. След малко ще бъде сменена с нова.")], "err", 2600);
}
// иглата на етап 5 (общ клас Needle, 4.11): в PVP показанието е височината на върха (както в етап 2), при ооцита - на оста
const PIP5 = new Needle({ o: () => S5, zKey: "Z", bendKey: "bend", label: v => T`Игла: ${v}`, floor: () => C3.Z_CONTACT, below: 0.01,
  zMax: () => C5.Z_MAX, zero: () => S5.phase === "pvp" ? C3.Z_CONTACT : 0 });
function setObj5(i) { setObjective(STAGES.s5, i); }
function hold5(el, prop) {
  const on = e => { if (!accepts5()) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {} S5[prop] = true; start5(); el.classList.add("on"); };
  const off = () => { S5[prop] = false; el.classList.remove("on"); };
  el.addEventListener("pointerdown", on);
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => el.addEventListener(ev, off));
}
hold5($("btnDown5"), "holdDown"); hold5($("btnUp5"), "holdUp"); hold5($("btnAsp5"), "holdAsp"); hold5($("btnExp5"), "holdExp");
$("mode5Pip").onclick = () => setMode5("pip"); $("mode5Dish").onclick = () => setMode5("dish"); $("mode5Hold").onclick = () => setMode5("hold");
$("obj5Minus").onclick = () => setObj5(S5.obj - 1); $("obj5Plus").onclick = () => setObj5(S5.obj + 1);
$("btnHold5").onclick = () => toggleHold5();
$("btnCheck5").onclick = () => check5();
$("btnNew5").onclick = () => newCell5(); $("res5Next").onclick = () => newCell5();
$("rb5Menu").onclick = () => showMenu(); $("rb5Help").onclick = () => S5open();
function S5open() {
  $("help5Hand").textContent = S.side < 0 ? T("Десняк: инжекционната пипета е отдясно, holding пипетата отляво.") : T("Огледална постановка: инжекционната пипета е отляво, holding пипетата отдясно.");
  S5.paused = true; $("help5").hidden = false; $("help5Close").focus();
}
function S5close() { $("help5").hidden = true; S5.paused = false; }
$("help5Close").onclick = () => S5close();
document.addEventListener("keydown", e => {
  if ($("stage5").hidden) return;
  const k = keyOf(e);
  if (!$("help5").hidden) { if (k === "h" || k === "escape") { S5close(); e.preventDefault(); } return; }
  if ([" ", "enter", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (k === "h") { S5open(); return; }
  keys5.add(k);
  if (e.repeat) return;
  if (["1", "2", "3", "4", "5"].includes(k)) setObj5(+k - 1);
  else if (k === "r") newCell5();
  else if (k === "g") toggleHold5();
  else if (k === "enter") { if (!$("result5").hidden) newCell5(); else check5(); }
});
document.addEventListener("keyup", e => keys5.delete(keyOf(e)));
$("startStage5").onclick = () => {
  enterFS();
  document.body.classList.add("in-stage");
  for (const id of ["menu", "stage", "stage3", "stage4", "stage1"]) $(id).hidden = true;
  $("stage5").hidden = false; $("btnMenu").hidden = false; $("btnHelp").hidden = false;
  if (window.T3) T3.paused = true; S.paused = true; U.paused = true;
  TOAST4 = "toast5"; S5.results = []; resize5(); newCell5(); levelUi3(); S5open();
};

/* ---------------- цикъл */
let last5 = performance.now();
function frame5(now) {
  const dt = Math.min(0.05, (now - last5) / 1000); last5 = now;
  if (!$("stage5").hidden && ctx5 && S5.session) {
    const has = k => keys5.has(k), fine = has("shift") ? 0.25 : 1;
    if (accepts5()) {
      const len = Math.hypot(pend5[0], pend5[1]);
      if (len > 1e-3) { const st = Math.min(len, PIP_DRAG_MAX * dt); moveNeedle5(pend5[0] / len * st, pend5[1] / len * st); pend5 = [pend5[0] - pend5[0] / len * st, pend5[1] - pend5[1] / len * st]; }
      // 4.11: както в етап 3 (и за двата джойстика) - стрелки / Q, E: holding пипетата; I J K L / U, O: инжекционната игла
      const mx = (has("l") ? 1 : 0) - (has("j") ? 1 : 0), my = (has("k") ? 1 : 0) - (has("i") ? 1 : 0);
      if (mx || my) { const n = Math.hypot(mx, my); moveNeedle5(mx / n * C3.PIP_SPEED * fine * dt, my / n * C3.PIP_SPEED * fine * dt); }
      const hx = (has("arrowright") ? 1 : 0) - (has("arrowleft") ? 1 : 0), hy = (has("arrowdown") ? 1 : 0) - (has("arrowup") ? 1 : 0);
      if (hx || hy) { const n = Math.hypot(hx, hy); moveHold5(hx / n * PIP_SPEED2 * fine * dt, hy / n * PIP_SPEED2 * fine * dt); }
      const dx = (has("d") ? 1 : 0) - (has("a") ? 1 : 0), dy = (has("s") ? 1 : 0) - (has("w") ? 1 : 0);
      if (dx || dy) { const n = Math.hypot(dx, dy); moveDish5(dx / n * C5.STAGE_SPEED * fine * dt, dy / n * C5.STAGE_SPEED * fine * dt); }
      const btn = (S5.holdUp ? 1 : 0) - (S5.holdDown ? 1 : 0);
      const dzh = (has("q") ? 1 : 0) - (has("e") ? 1 : 0) + (S5.act === "hold" ? btn : 0);
      if (dzh) start5();
      HOLD5.move(Math.sign(dzh) * Z2_SPEED * fine * dt, dt,
                 u => { moveHold5(sd4() * u, 0); if (u > 0 && !S5.bendHold.bend) dragHint3(); }, breakHold5, bendHintHold2);
      const dz = (has("u") ? 1 : 0) - (has("o") ? 1 : 0) + (S5.act === "hold" ? 0 : btn);
      if (dz) start5();
      PIP5.move(dz * C4.Z_SPEED * fine * dt, dt,
                u => { moveNeedle5(-sd4() * u, 0); if (u > 0 && !S5.bend.bend) dragHint3(); }, () => breakNeedle3(S5.bend, z => { S5.Z = z; }), bendHint3);
    }
    const asp = keys5.has(" ") || S5.holdAsp, exp = keys5.has("b") || S5.holdExp;
    // сперматозоидите в PVP (етап 2)
    T3.cam = [...S5.D]; T3.off = [...S5.N]; T3.z = S5.Z; T3.paused = S5.paused;
    T3.flow = S5.phase === "pvp" && accepts5() ? (asp && !exp ? 1 : exp && !asp ? -1 : 0) : 0;
    flowRamp3(T3.flow, dt, fine < 1);
    if (T3.flow) start5();
    if (!S5.paused) sim3(dt, fine < 1);
    if (events3.length) { const [lines, kind] = events3[events3.length - 1]; toast5(lines, kind); events3 = []; }
    handoff5();
    const o5 = S5.paused ? { contact: false } : orientStep5(dt);
    driftStep5(dt, o5.contact);
    holdStep5(dt);
    // инжекторът при ооцита (етап 4)
    if (S5.phase === "oocyte") {
      U.tip = S5.held ? rel5() : [...S5.N]; U.z = zrel5(); U.holdAsp = asp; U.holdExp = exp; U.paused = S5.paused;
      // 4.11: спусната върху хванатия ооцит извън екватора - повреда (както в етап 4)
      if (S5.held && C4.OFF_EQ_FREE && accepts5() && S5.Z !== S5.zPrev && !U.zona.pierced && Math.abs(U.z - C4.EQ) > C4.HEIGHT_TOL && contact4()) offEqContact4();
      S5.zPrev = S5.Z;
      // инжекторът работи и извън ооцита: така следващият сперматозоид се докарва до върха в капката
      flow4(dt); queueStep5(U.lastCol);
      if (S5.held) orientCheck5();
      else if (U.sperm.out && !U.sperm.none) {            // изтласкан в капката, а не в ооцит: изгубен
        U.sperm = { u: 0, out: true, none: true, loc: "none", pos: null };
        penalize(T3.pen, "lost");
        toast5([T("Сперматозоидът излезе от иглата в капката и е изгубен."), S5.queue.length ? T("В иглата има още: продължи с него.") : T("Върни се в PVP за нов.")], "warn", 3200);
        if (S5.queue.length) promoteNext5(); else S5.phase = "pvp";
      }
    }
    const ss = S5.session;
    if (ss.state === "running" && !S5.paused) {
      ss.t += dt;
      if (!GAME.practice && ss.t >= limit5()) {
        ss.t = limit5(); ss.state = "expired";                    // незавършените клетки получават 0
        showReport5(true);
      }
    }
    draw5(); ui5();
  }
  requestAnimationFrame(frame5);
}
requestAnimationFrame(frame5);
