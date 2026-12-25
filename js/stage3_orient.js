"use strict";
/* ============================================================ състояние */
const S = {
  side: -1,                 // -1: holding отляво (десняк), +1: отдясно (левак)
  n: 1,                     // брой ооцити в капката
  obj: 1,
  dish: [0, 0],             // центърът на капката спрямо центъра на полето (мястото на хванатата клетка)
  cells: [],
  omega: [0, 0, 0], omegaCell: null,
  suction: false,
  session: { t: 0, lapStart: 0, state: "ready", attempts: 0 },
  results: [],
  mode: "pip",
  pip: [0, 0], z: 40, holdDown: false, holdUp: false,
  inj: [120, 0], zi: 78, injPrev: [120, 0, 78], activePip: "hold",
  paused: true,
};
const tipX = () => S.pip[0] + S.side * ZONA_OUT;   // върхът на holding пипетата; хванатата клетка е в S.pip
const zOk2 = () => Math.abs(S.z - Z2_EQ) <= Z2_TOL;       // пипетата е на екватора на ооцита
const limit = () => lim(3) * S.n;
const heldCell = () => S.cells.find(c => c.held) || null;

function placeCells(n) {
  if (n === 1) {
    const d = START_DIST[0] + Math.random() * (START_DIST[1] - START_DIST[0]);
    const a = (S.side < 0 ? 0 : Math.PI) + (Math.random()*2 - 1) * START_ANG * Math.PI / 180;
    return [makeCell([S.pip[0] + d * Math.cos(a), S.pip[1] + d * Math.sin(a)], 900)];
  }
  const pts = [], tx = tipX();
  for (let k = 0; k < 20000 && pts.length < n; k++) {
    const r = PLACE_R * Math.sqrt(Math.random()), a = Math.random() * 2 * Math.PI;
    const x = r * Math.cos(a), y = r * Math.sin(a);
    if (Math.hypot(x - S.pip[0], y - S.pip[1]) < ZONA_OUT * 2.4) continue;   // не точно на върха
    const beyond = S.side < 0 ? x <= tx : x >= tx, py = S.pip[1];
    const bx = beyond ? x : tx, by = Math.max(py - HOLD_OUT, Math.min(y, py + HOLD_OUT));
    if ((beyond && Math.abs(y - py) < HOLD_OUT) || Math.hypot(x - bx, y - by) < ZONA_OUT + 10) continue; // не върху пипетата
    if (pts.some(p => Math.hypot(x - p[0], y - p[1]) < 2 * ZONA_OUT + MIN_GAP)) continue;
    pts.push([x, y]);
  }
  return pts.map(p => makeCell(p, 520));
}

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
function clockStart(c) {                         // телцето на екватора, на случаен час, но не на 12 или 6
  for (let i = 0; i < 200; i++) { c.q = qAxisAngle([0, 0, 1], uni(0, 2 * Math.PI)); c.M = qMat(c.q); if (orientErr(pbClock(c)) >= 1.5) return; }
}
function easyStart(c) {
  for (let i = 0; i < 400; i++) {
    c.q = qRandom(); c.M = qMat(c.q);
    if (Math.abs(pbTilt(c)) <= 25 && orientErr(pbClock(c)) >= 1.5) return;
  }
}
const injSide = () => -S.side;                  // инжекционната пипета е от другата страна (десняк: отдясно)
const injOn = () => ROT3 !== "button";
function newSession() {
  S.F = Z2_EQ;                                           // фокусът: на екватора на ооцита
  HOLD3.reset(); INJ3.reset();                   // 4.10.1: нова клетка - здрави пипети (без натиск от предишната)
  S.pen = newPen("s3"); S.lastPen = null;
  if (typeof pend2 !== "undefined") { pend2.hold = [0, 0]; pend2.inj = [0, 0]; }
  if ($("toast")) $("toast").hidden = true;
  S.dish = [0, 0]; S.pip = [0, 0]; S.z = Z2_START;
  S.inj = [injSide() * (ZONA_OUT + 90), 0]; S.zi = Z2_EQ; S.injPrev = [S.inj[0], S.inj[1], S.zi];
  S.cells = placeCells(S.n);
  if (!ROLL3) for (const c of S.cells) clockStart(c);
  else if (GAME.practice && EASY_START3) for (const c of S.cells) easyStart(c);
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
    S.z = Math.max(HOLD_FLOOR2, Math.min(Z2_MAX, Math.max(Z2_EQ, HOLD_FLOOR2) + o1)); S.zi = Math.max(5, Math.min(Z2I_MAX, Z2_EQ + o2)); S.injPrev = [S.inj[0], S.inj[1], S.zi];
    if (rFocus()) S.F = [Z2_EQ, S.z, S.zi][injOn() ? rPick(3) : rPick(2)];
  }
  showLastCheck("lastCheck", null);
  hideResult(); ui();
}

/* ============================================================ ориентация и проверка */
const pbOffset = c => mApply(c.M, [0, PB_D, 0]);
function pbClock(c) {
  const [x, y] = pbOffset(c);
  const h = (((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI) * 12) % 12 + 12) % 12;
  return h < 0.05 ? 12 : h;
}
function pbTilt(c) { const z = pbOffset(c)[2]; return Math.asin(Math.max(-1, Math.min(1, z / PB_D))) * 180 / Math.PI; }
function orientErr(h) { const e12 = h === 12 ? 0 : Math.min(h, 12 - h), e6 = Math.abs(h - 6); return Math.min(e12, e6); }
const distToHold = c => Math.hypot(c.pos[0] - S.pip[0], c.pos[1] - S.pip[1]);

function target() {
  const h = heldCell();
  if (h) return h;
  let best = null, bd = TARGET_RANGE;
  for (const c of S.cells) { const d = distToHold(c); if (d <= bd) { best = c; bd = d; } }
  return best;
}

function evaluate(c) {
  const h = pbClock(c), tilt = pbTilt(c), err = orientErr(h);
  const fix = c.held ? T(": пусни клетката, поправи и я хвани отново") : "";
  const p = [];
  if (c.done) p.push(T("Тази клетка вече е готова. Пусни я и хвани следващата."));
  if (Math.abs(tilt) > TILT_TOL) p.push(T`Полярното телце е ${tilt > 0 ? T("под") : T("над")} фокусната равнина (${Math.abs(tilt).toFixed(0)}°)${fix || T(": търкаляй клетката")}.`);
  else if (err > ORIENT_TOL_H) { p.push(T`Полярното телце е на ${h.toFixed(1)} ч, трябва да е на 12 или 6${fix}.`); p.push(T("Вретеното на делене е до полярното телце: на 12 или 6 часа иглата, която влиза на 3 часа, не го засяга.")); }
  if (!c.held) p.push(T("Клетката не е хваната: докарай я до върха на пипетата и включи смукането."));
  return { ok: p.length === 0, problems: p, err, tilt };
}

/* ============================================================ движение */
function moveDish(dx, dy) {
  // блюдото (капката) и свободните клетки се движат заедно; хванатата остава на пипетата
  const nd = [S.dish[0] + dx, S.dish[1] + dy];
  if (Math.hypot(nd[0], nd[1]) > DROP_R - 60) return;
  S.dish = nd;
  for (const c of S.cells) if (!c.held) { c.pos[0] += dx; c.pos[1] += dy; }
  resolveCollisions();
}
function movePip2(dx, dy) {
  // джойстикът мести holding пипетата в зрителното поле; хванатата клетка я следва
  let [px, py] = clampView(S.pip[0] + dx, S.pip[1] + dy, scale(), W, H);
  S.pip = [px, py];                                        // 14.12: и с хванат ооцит - и извън капката (нарушение)
  const h = heldCell(); if (h) { h.pos = [px, py]; keepInDrop(h); }
  resolveCollisions();
}
function moveInj(dx, dy) {
  // джойстикът на дясната ръка мести инжекционната пипета в зрителното поле
  let [ix, iy] = clampView(S.inj[0] + dx, S.inj[1] + dy, scale(), W, H);
  S.inj = [ix, iy];                                // 12.12: и извън капката
}
// височината в µm над дъното -> ос z на ооцита (навътре в екрана); екваторът е z = 0
const hToZ = h => -(h - Z2_EQ);
function injContact(c) {
  const dz = cellH(c) - S.zi, dx = S.inj[0] - c.pos[0], dy = S.inj[1] - c.pos[1];
  return { dx, dy, dz, d: Math.hypot(dx, dy, dz) };
}
function rollStep() {
  // върхът на инжекционната пипета докосва ооцита и се плъзга по повърхността му -> ооцитът се търкаля
  if (!injOn()) { S.injPrev = [S.inj[0], S.inj[1], S.zi]; return; }
  const v = [S.inj[0] - S.injPrev[0], S.inj[1] - S.injPrev[1], hToZ(S.zi) - hToZ(S.injPrev[2])];
  S.injPrev = [S.inj[0], S.inj[1], S.zi];
  const moved = Math.hypot(v[0], v[1], v[2]);
  for (const c of S.cells) {
    const k = injContact(c);
    if (k.d > ZONA_OUT + INJ_TIP_R + 2 || k.d < 1e-6) continue;       // 2 µm: върхът е „опрян“
    const n = [k.dx / k.d, k.dy / k.d, k.dz / k.d];
    const vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    const vt = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]];
    const vtl = Math.hypot(vt[0], vt[1], vt[2]);
    if (vn > 0.5 * vtl) continue;                  // върхът се отдръпва: клетката не се върти и не го следва (4.9)
    if (moved > 0 && vtl > 0.05) {
      if (c.held) { warnHeld(); continue; }
      const pushing = vn < -0.3 * vtl;            // бута ооцита (не се плъзга по него): основно се мести, малко се върти
      rotateCell(c, [n[1] * vt[2] - n[2] * vt[1], n[2] * vt[0] - n[0] * vt[2], n[0] * vt[1] - n[1] * vt[0]],
                 (ROLL3 ? INJ_ROLL * (pushing ? 0.3 : 1) : CLOCK_ROLL * (pushing ? 0.8 : 1)) * vtl / ZONA_OUT);
      startTimerIfReady();
      // върхът леко притиска ооцита, докато се плъзга: контактът се запазва (ооцитът следва върха настрани)
      if (vn < 0) {                                // само докато върхът натиска клетката (4.9: не залепва)
        const k2 = injContact(c), d0 = ZONA_OUT + INJ_TIP_R, rxy = Math.hypot(k2.dx, k2.dy);
        if (k2.d > d0 && rxy > 1e-6) {
          const want = Math.sqrt(Math.max(0, d0 * d0 - k2.dz * k2.dz));   // нужно хоризонтално разстояние
          const shift = Math.min(rxy - want, vtl);
          if (shift > 0) { c.pos[0] += k2.dx / rxy * shift; c.pos[1] += k2.dy / rxy * shift; }
        }
      }
    }
  }
}
function pushFromInj(c) {
  // ооцитът не минава през инжекционната игла: върхът и тръбата зад него (по-дебела назад), в 3D -
  // ако иглата е над или под клетката, минава свободно; иначе я бута настрани, а при нов удар клетката отскача леко (4.9)
  if (!injOn()) return;
  const sd = injSide(), L = Math.max(0, (c.pos[0] - S.inj[0]) * sd);           // L > 0: клетката е откъм тръбата
  const px = S.inj[0] + sd * L, py = S.inj[1];
  const R = ZONA_OUT + Math.min(NEEDLE.MAX_R, INJ_TIP_R + NEEDLE.TAPER * L), dz = cellH(c) - S.zi;
  if (Math.abs(dz) >= R) { c.touch = false; return; }
  const rh = Math.sqrt(R * R - dz * dz);
  let dx = c.pos[0] - px, dy = c.pos[1] - py, d = Math.hypot(dx, dy);
  if (d >= rh) { if (d > rh + 3) c.touch = false; return; }
  if (d < 1e-6) {                                     // точно по оста: бута се по посоката на движението на иглата
    const mv = S.injVel || [0, 0];
    if (L > 0) { dx = 0; dy = mv[1] < 0 ? -1 : 1; } else { dx = -sd; dy = 0; }
    d = 1;
  }
  const nx = dx / d, ny = dy / d;
  if (!c.touch) {                                     // нов допир: лек отскок според скоростта на удара
    const mv = S.injVel || [0, 0], vin = Math.max(0, mv[0] * nx + mv[1] * ny), b = Math.min(BOUNCE_MAX, BOUNCE_K * vin);
    if (!c.v) c.v = [0, 0];
    c.v[0] += nx * b; c.v[1] += ny * b;
    c.touch = true;
  }
  c.pos[0] = px + nx * rh; c.pos[1] = py + ny * rh;
}
function cellMotion(dt) {
  // отскокът затихва (триене в средата); пусната вдигната клетка бавно пада към дъното (4.9)
  const f = Math.exp(-BOUNCE_DAMP * dt);
  for (const c of S.cells) {
    if (c.held) { c.v = [0, 0]; continue; }
    if (c.v && (c.v[0] || c.v[1])) {
      c.pos[0] += c.v[0] * dt; c.pos[1] += c.v[1] * dt;
      c.v[0] *= f; c.v[1] *= f; if (Math.hypot(c.v[0], c.v[1]) < 0.5) c.v = [0, 0];
    }
    if (cellH(c) > Z2_EQ) c.h = Math.max(Z2_EQ, cellH(c) - SINK_SPEED * dt);
  }
}
function pushFromPipette(c) {
  const tx = tipX(), p = c.pos, py = S.pip[1];
  const beyond = S.side < 0 ? p[0] <= tx : p[0] >= tx;
  const bx = beyond ? p[0] : tx, by = Math.max(py - HOLD_OUT, Math.min(p[1], py + HOLD_OUT));
  if (beyond && Math.abs(p[1] - py) < HOLD_OUT) { p[0] = tx - S.side * ZONA_OUT; return; }
  let dx = p[0] - bx, dy = p[1] - by, d = Math.hypot(dx, dy);
  if (d < ZONA_OUT) {
    if (d < 1e-6) { dx = -S.side; dy = 0; d = 1; }
    p[0] = bx + dx / d * ZONA_OUT; p[1] = by + dy / d * ZONA_OUT;
  }
}
// 14.12 (Тихомир): ооцитът може да излезе от капката (бутнат с иглата или хванат с пипетата) - голямо нарушение:
// всички точки за упражнението/изпита (етапи 3 и 5)
function keepInDrop(c) {
  const rd = Math.hypot(c.pos[0] - S.dish[0], c.pos[1] - S.dish[1]);
  if (rd > DROP_R && !c.outDrop) { c.outDrop = true; dropOut2(); }
  else if (rd < DROP_R - 10) c.outDrop = false;             // 4.10.1: върнат в капката - при ново излизане пак съобщение
}
function dropOut2() {
  const s5 = !$("stage5").hidden;
  penalize(s5 ? U.pen : S.pen, "out_of_drop");
  if (bigError([T("Ооцитът излезе от капката!")])) return;
  const m = [T("Ооцитът излезе от капката!"), T("Това е голямо нарушение: всички точки се губят.")];
  if (s5) toast5(m, "err", 3600); else toast(m, "err", 3600);
}
function resolveCollisions() {
  for (let it = 0; it < 3; it++) {
    for (const c of S.cells) if (!c.held) { pushFromPipette(c); pushFromInj(c); keepInDrop(c); }
    for (let i = 0; i < S.cells.length; i++) for (let j = i + 1; j < S.cells.length; j++) {
      const a = S.cells[i], b = S.cells[j];
      let dx = b.pos[0] - a.pos[0], dy = b.pos[1] - a.pos[1], d = Math.hypot(dx, dy);
      const min = 2 * ZONA_OUT;
      if (d >= min) continue;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      const push = min - d, ux = dx / d, uy = dy / d;
      if (a.held) { b.pos[0] += ux * push; b.pos[1] += uy * push; }
      else if (b.held) { a.pos[0] -= ux * push; a.pos[1] -= uy * push; }
      else { a.pos[0] -= ux * push / 2; a.pos[1] -= uy * push / 2; b.pos[0] += ux * push / 2; b.pos[1] += uy * push / 2; }
    }
  }
}
function rollOnBottom() {
  // ооцитът лежи на дъното: когато се премести спрямо блюдото (побутнат, притеглен), триенето го търкаля
  for (const c of S.cells) {
    const rel = [c.pos[0] - S.dish[0], c.pos[1] - S.dish[1]];
    if (c.rel && !c.held) {
      const dx = rel[0] - c.rel[0], dy = rel[1] - c.rel[1], d = Math.hypot(dx, dy);
      if (d > 1e-4) rotateCell(c, [dy, -dx, 0], ROLL2 * d / ZONA_OUT);
    }
    c.rel = rel;
  }
}
function rotateCell(c, axis, ang) {
  if (!c || ang === 0) return;
  if (!ROLL3) {                                  // само около вертикалната ос: остава само тази част от въртенето
    const L = Math.hypot(axis[0], axis[1], axis[2]); if (L < 1e-9) return;
    ang *= axis[2] / L; axis = [0, 0, 1]; if (Math.abs(ang) < 1e-9) return;
  }
  c.q = qNorm(qMul(qAxisAngle(axis, ang), c.q)); c.M = qMat(c.q);
}
const holdBroken2 = () => !!(S.bendHold && S.bendHold.broken > 0);
function suctionStep(dt) {
  if (!S.suction || holdBroken2()) { for (const c of S.cells) c.held = false; return; }   // счупената не държи
  const h = heldCell();
  if (h) { h.pos = [...S.pip]; h.h = Math.max(Z2_EQ, S.z); return; }      // клетката следва пипетата и по височина (4.9)
  let best = null, bd = Infinity;
  for (const c of S.cells) { const d = distToHold(c); if (d < bd) { best = c; bd = d; } }
  if (!best) return;
  if (bd < CAPTURE && !zOk2()) { zHint2(); return; }   // пипетата не е на височината на клетката
  if (bd >= CAPTURE && bd < CAPTURE * 5) farHint2(bd);  // смукането хваща само отблизо
  if (bd < 1.5) { best.held = true; best.pos = [...S.pip]; best.h = Math.max(Z2_EQ, S.z); best.v = [0, 0]; S.omega = [0, 0, 0]; return; }
  if (bd < CAPTURE) {
    const v = Math.min(SUCTION_SPEED * dt, bd);
    best.pos[0] -= (best.pos[0] - S.pip[0]) / bd * v; best.pos[1] -= (best.pos[1] - S.pip[1]) / bd * v;
  }
}

let lastFarHint2 = -1e9;
function farHint2(d) {
  const now = performance.now();
  if (now - lastFarHint2 > 3000) {
    lastFarHint2 = now;
    toast([T`Ооцитът е на ${Math.round(d)} µm от holding пипетата.`, T("Доближи пипетата до zona: смукането хваща отблизо.")], "warn", 2600);
  }
}
let lastZHint2 = -1e9;
function breakNeedle2() {
  penalize(S.pen, "needle_broken");
  if (brokenBig(T("Инжекционната игла се счупи от натиска в дъното."), "s3")) { S.bendInj.onSwap = () => { S.zi = Z2_EQ + 40; S.injPrev = [S.inj[0], S.inj[1], S.zi]; }; return; }
  toast([T("Иглата се счупи от натиска в дъното!"), T("След малко ще бъде сменена с нова, вдигната над дъното.")], "err", 2600);
  S.bendInj.onSwap = () => { S.zi = Z2_EQ + 40; S.injPrev = [S.inj[0], S.inj[1], S.zi]; toast([T("Иглата е сменена с нова.")], "info", 2000); };
}
let HOLD_FLOOR2 = Z2_EQ;                                  // rules.ini [stage3] holding_floor_um
// двете пипети на етап 3 (общ клас Needle, 4.11): holding опира дъното при HOLD_FLOOR2 (с хванат ооцит - поне на екватора)
const HOLD3 = new Needle({ o: () => S, zKey: "z", bendKey: "bendHold", label: v => T`Holding: ${v}`, zMax: () => Z2_MAX, zero: () => HOLD_FLOOR2,
  floor: () => heldCell() ? Math.max(Z2_EQ, HOLD_FLOOR2) : HOLD_FLOOR2 });
const INJ3 = new Needle({ o: () => S, zKey: "zi", bendKey: "bendInj", label: v => T`Инжекционна: ${v}`, zMax: () => Z2I_MAX, floor: () => 0,
  fresh: () => ({ onSwap: () => toast([T("Иглата е сменена с нова.")], "info", 2000) }) });
function breakHold2() {
  penalize(S.pen, "holding_broken");
  for (const c of S.cells) c.held = false; S.suction = false;
  S.bendHold.onSwap = () => { S.z = Math.max(HOLD_FLOOR2, Z2_EQ) + 40; toast([T("Holding пипетата е сменена с нова, вдигната над дъното.")], "info", 2200); };
  if (brokenBig(T("Holding пипетата се счупи от натиска в дъното."), "s3")) return;
  toast([T("Holding пипетата се счупи от натиска в дъното!"), T("Ооцитът е пуснат. След малко ще бъде сменена с нова.")], "err", 2600);
}
function bendHintHold2() { toast([T("Holding пипетата се огъва!"), T("Още натиск ще я счупи: вдигни я (Q).")], "warn", 2400); }
function bendHint2() { toast([T("Върхът се огъва нагоре!"), T("Още натиск ще счупи иглата: вдигни я (U).")], "warn", 2400); }
let lastBottomHint2 = 0;
function bottomHint2() {
  const now = performance.now();
  if (now - lastBottomHint2 < 3000) return;
  lastBottomHint2 = now;
  toast([T("Върхът опря дъното и се влачи напред."), T("Ако продължиш, ще се огъне нагоре и ще се счупи: вдигни я.")], "warn", 2600);
}
function zHint2() {
  penalize(S.pen, "wrong_height");
  const now = performance.now();
  if (now - lastZHint2 > 3000) {
    lastZHint2 = now;
    toast([S.z < Z2_EQ ? T("Пипетата е под екватора на ооцита: вдигни я (Q).") : T("Пипетата е над екватора на ооцита: спусни я (E)."),
           T`Нужно е около ${Z2_EQ} µm над дъното.`], "warn", 2600);
  }
}

/* ============================================================ вход */
const keys = new Set();
const cv = document.getElementById("cv"), ctx = cv.getContext("2d");
let W = 0, H = 0, DPR = 1;
// правоъгълен кадър 4:3 като на камерата: на 40x се виждат около 320 µm по ширина
const FIELD_REF = 320 * 2.6;
function fovR() { return Math.min(W, H) * 0.47; }
function scale() { return OBJ2[S.obj][1] * (W / FIELD_REF); }
function clampView(x, y, sc, w, h) {           // пипетите остават в кадъра
  const hx = w / 2 / sc * 0.92, hy = h / 2 / sc * 0.92;
  return [Math.max(-hx, Math.min(hx, x)), Math.max(-hy, Math.min(hy, y))];
}
const w2s = (x, y) => [W / 2 + x * scale(), H / 2 + y * scale()];

function startTimerIfReady() { if (S.session.state === "ready") S.session.state = "running"; }
function acceptsInput() { return !S.paused && (S.session.state === "ready" || S.session.state === "running"); }

// мишка, пръст, писалка; два пръста = увеличение
const pointers = new Map();
let drag = null, pinch = null;
// хващане: което е под мишката, това се мести (пипетите имат предимство пред блюдото)
const PIP_DRAG_MAX = 260;                              // µm/s: пипетата следва мишката, но не по-бързо от манипулатор
const pend2 = { hold: [0, 0], inj: [0, 0] };
function pickAt2(x, y) {
  const s = scale(), wx = (x - W / 2) / s, wy = (y - H / 2) / s, grab = 12 / s;
  if (injOn()) {
    const along = (wx - S.inj[0]) * injSide();
    if (along > -grab && Math.abs(wy - S.inj[1]) <= needleOuter(along) + grab) return "inj";
  }
  const alongH = (wx - tipX()) * S.side;
  if (alongH > -grab && Math.abs(wy - S.pip[1]) <= HOLD_OD_UM / 2 + grab / 2) return "pip";
  return "move";
}
function applyPending2(dt) {
  for (const [key, fn] of [["hold", movePip2], ["inj", moveInj]]) {
    const v = pend2[key], len = Math.hypot(v[0], v[1]);
    if (len < 1e-3) continue;
    const step = Math.min(len, PIP_DRAG_MAX * dt), mx = v[0] / len * step, my = v[1] / len * step;
    const before = key === "hold" ? [...S.pip] : [...S.inj];
    fn(mx, my);
    const after = key === "hold" ? S.pip : S.inj;
    if (after[0] === before[0] && after[1] === before[1]) pend2[key] = [0, 0];     // опряна в ръба - спира
    else pend2[key] = [v[0] - mx, v[1] - my];
  }
}
cv.addEventListener("pointerdown", e => {
  if (!acceptsInput()) return;
  cv.setPointerCapture(e.pointerId);
  const r = cv.getBoundingClientRect();
  pointers.set(e.pointerId, [e.clientX - r.left, e.clientY - r.top]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
    drag = null; cv.classList.remove("dragging");
    return;
  }
  drag = { x: e.clientX - r.left, y: e.clientY - r.top, rotate: ROT3 !== "pipette" && (S.mode === "rotate" || e.shiftKey) };
  if (!drag.rotate) setMode(pickAt2(drag.x, drag.y));          // хванатото става активно
  cv.classList.add("dragging"); cv.style.cursor = S.mode === "move" ? "move" : "grabbing";
});
cv.addEventListener("pointermove", e => {
  if (!pointers.has(e.pointerId)) {
    // без натиснат бутон: курсорът показва какво може да се хване
    if (e.pointerType === "mouse") { const r0 = cv.getBoundingClientRect(); cv.style.cursor = pickAt2(e.clientX - r0.left, e.clientY - r0.top) === "move" ? "move" : "grab"; }
    return;
  }
  const r = cv.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  pointers.set(e.pointerId, [x, y]);
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (d > pinch.d * 1.3) { setObj(S.obj + 1); pinch.d = d; }
    else if (d < pinch.d / 1.3) { setObj(S.obj - 1); pinch.d = d; }
    return;
  }
  if (!drag) return;
  const dx = x - drag.x, dy = y - drag.y;
  if (dx === 0 && dy === 0) return;
  startTimerIfReady();
  if (drag.rotate) {
    const t = target();
    if (!t) noTarget();
    else if (t.held) warnHeld();
    else arcball(t, drag.x, drag.y, x, y);
  } else {
    const s = scale();
    if (S.mode === "pip") { pend2.hold[0] += dx / s; pend2.hold[1] += dy / s; }
    else if (S.mode === "inj" && injOn()) { pend2.inj[0] += dx / s; pend2.inj[1] += dy / s; }
    else moveDish(dx / s, dy / s);
  }
  drag.x = x; drag.y = y;
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (pointers.size === 0) { drag = null; cv.classList.remove("dragging"); }
}
cv.addEventListener("pointerup", endPointer);
cv.addEventListener("pointercancel", endPointer);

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

let wheelAcc = 0;
cv.addEventListener("wheel", e => {
  // обикновеното превъртане (колело, Magic Mouse, тъчпад) не сменя обектива - само щипването (ctrlKey)
  if (!e.ctrlKey) return;
  e.preventDefault();
  wheelAcc += e.deltaY;
  const step = 25;
  while (wheelAcc <= -step) { setObj(S.obj + 1); wheelAcc += step; }
  while (wheelAcc >= step) { setObj(S.obj - 1); wheelAcc -= step; }
}, { passive: false });
function setObj(i) { setObjective(STAGES.s3, i); }   // 4.10.1: времето тръгва и от обектива

let lastWarn = -1e9;
function rateLimitedToast(lines, kind) {
  const now = performance.now();
  if (now - lastWarn > 2500) { lastWarn = now; toast(lines, kind, 2400); }
}
const warnHeld = () => rateLimitedToast([T("Клетката е хваната и не може да се върти."), T("Изключи смукането, завърти я и я хвани отново.")], "warn");
const noTarget = () => rateLimitedToast([T("Няма клетка до пипетата."), T("Докарай клетка до върха ѝ, за да я въртиш.")], "info");

document.addEventListener("keydown", e => {
  if (document.getElementById("stage").hidden) return;
  const k = keyOf(e);
  if (helpIsOpen()) { if (k === "h" || k === "escape") { closeHelp(); e.preventDefault(); } return; }
  // Space и Enter не бива да „натискат“ и фокусирания бутон (иначе действието се удвоява)
  if ([" ", "enter", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (k === "h") { openHelp(); return; }
  keys.add(k);
  if (e.repeat) return;
  if (["1", "2", "3", "4", "5"].includes(k)) setObj(+k - 1);
  else if (k === "r") newSession();
  else if (k === "m") toggleHand();
  else if (k === "g") toggleSuction();
  else if (k === "enter") { if (!$("result").hidden) newSession(); else check(); }
});
document.addEventListener("keyup", e => keys.delete(keyOf(e)));
window.addEventListener("blur", () => { keys.clear(); S.holdDown = S.holdUp = false; });

function keyControl(dt) {
  if (!acceptsInput()) return;
  const has = k => keys.has(k);
  const fine = has("shift") ? FINE : 1;
  const px = (has("arrowright") ? 1 : 0) - (has("arrowleft") ? 1 : 0), py = (has("arrowdown") ? 1 : 0) - (has("arrowup") ? 1 : 0);
  if (px || py) { startTimerIfReady(); const n = Math.hypot(px, py); movePip2(px / n * PIP_SPEED2 * fine * dt, py / n * PIP_SPEED2 * fine * dt); }
  const mx = (has("d") ? 1 : 0) - (has("a") ? 1 : 0), my = (has("s") ? 1 : 0) - (has("w") ? 1 : 0);
  if (mx || my) { startTimerIfReady(); const n = Math.hypot(mx, my); moveDish(mx / n * STAGE_SPEED * fine * dt, my / n * STAGE_SPEED * fine * dt); }
  // бутоните ▼ / ▲ действат на избраната пипета; E/Q - holding, U/O - инжекционната
  const btnDz = (S.holdUp ? 1 : 0) - (S.holdDown ? 1 : 0);
  const dz = (has("q") ? 1 : 0) - (has("e") ? 1 : 0) + (S.activePip === "hold" ? btnDz : 0);
  if (dz) {
    startTimerIfReady();
    // 4.10.1 (Тихомир): holding пипетата е дебела почти колкото ооцита - стената ѝ опира дъното, когато оста е
    // около екватора (HOLD_FLOOR2); с хванат ооцит - също (ооцитът е на дъното). Натиск надолу оттам: плъзга се
    // напред, огъва се и се чупи, както инжекционната игла.
    HOLD3.move(Math.sign(dz) * Z2_SPEED * fine * dt, dt,
               u => { movePip2(-S.side * u, 0); if (u > 0 && !S.bendHold.bend) bottomHint2(); }, breakHold2, bendHintHold2);
  }
  if (injOn()) {
    const keysInj = ROT3 === "pipette";          // при "both" клавишите въртят, пипетата е с мишка
    const ix = keysInj ? (has("l") ? 1 : 0) - (has("j") ? 1 : 0) : 0, iy = keysInj ? (has("k") ? 1 : 0) - (has("i") ? 1 : 0) : 0;
    if (ix || iy) { startTimerIfReady(); const n = Math.hypot(ix, iy); moveInj(ix / n * INJ_SPEED * fine * dt, iy / n * INJ_SPEED * fine * dt); }
    const dzi = (keysInj ? (has("u") ? 1 : 0) - (has("o") ? 1 : 0) : 0) + (S.activePip === "inj" ? btnDz : 0);
    INJ3.move(Math.sign(dzi) * Z2_SPEED * fine * dt, dt,                // дъното: плъзгане, огъване, чупене
              u => { moveInj(S.side * u, 0); if (u > 0 && !S.bendInj.bend) bottomHint2(); }, breakNeedle2, bendHint2);
    if (dzi) startTimerIfReady();
  }
  if (ROT3 === "pipette") { rollStep(); return; }   // ооцитът се върти само с пипетата
  rollStep();
  const t = target();
  if (t !== S.omegaCell) { S.omega = [0, 0, 0]; S.omegaCell = t; }
  const rot = (has("o") ? 1 : 0) - (has("u") ? 1 : 0);
  const rr = (has("l") ? 1 : 0) - (has("j") ? 1 : 0);
  const rd = (has("k") ? 1 : 0) - (has("i") ? 1 : 0);
  if (rot || rr || rd) { startTimerIfReady(); if (!t) noTarget(); else if (t.held) warnHeld(); }
  const k = (!t || t.held) ? 0 : fine;
  const goal = [MAX_SPIN * k * rd, -MAX_SPIN * k * rr, MAX_SPIN * k * rot];
  const a = 1 - Math.exp(-K_DAMP * dt);
  S.omega = S.omega.map((w, i) => w + (goal[i] - w) * a);
  const sp = Math.hypot(S.omega[0], S.omega[1], S.omega[2]);
  if (sp > 1e-4 && t) rotateCell(t, S.omega, sp * dt);
}

/* ============================================================ действия */
function toggleSuction() {
  if (!acceptsInput()) return;
  startTimerIfReady();
  S.suction = !S.suction;
  if (!S.suction) for (const c of S.cells) c.held = false;
  ui();
}
function syncHandMenu() {
  document.querySelectorAll("#pickHand .btn").forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === S.side));
}
function toggleHand() {
  if (S.session.state === "running") {
    toast([T("Смяната на ръката започва ново упражнение."), T("Натисни „Нова клетка“ и тогава я смени.")], "info", 2600);
    return;
  }
  S.side = -S.side; syncHandMenu();
  S.results = [];
  newSession(); updateWhere();
  toast([S.side < 0 ? T("Десняк: holding пипетата е отляво.") : T("Левак: holding пипетата е отдясно.")], "info", 1800);
}
function check() {
  if (!acceptsInput()) return;
  startTimerIfReady();
  const c = heldCell();
  if (!c) { penalize(S.pen, "failed_check"); const m = [T("Няма хваната клетка: докарай клетка до върха на пипетата и включи смукането.")]; toast(m, "err", 3200); showLastCheck("lastCheck", m, false); ui(); return; }
  S.session.attempts++;
  const ev = evaluate(c);
  if (!ev.ok) {
    penalize(S.pen, "failed_check");
    if (Math.abs(ev.tilt) > TILT_TOL) penalize(S.pen, "pb_focus");
    else if (ev.err > ORIENT_TOL_H) penalize(S.pen, "pb_position");
    toast(ev.problems, "err", 3800); showLastCheck("lastCheck", ev.problems, false); ui(); return;
  }
  const ss = S.session, lap = ss.t - ss.lapStart;
  c.done = true;
  c.doneIndex = S.cells.filter(x => x.done).length;
  S.results.push({ n: S.results.length + 1, t: lap, ok: lap <= lim(3), practice: GAME.practice, attempts: ss.attempts, err: ev.err, tilt: ev.tilt,
                   score: penScore(S.pen, false), pen: S.pen });
  S.lastPen = S.pen; S.pen = newPen("s3");
  ss.lapStart = ss.t; ss.attempts = 0;
  showLastCheck("lastCheck", [S.n === 1 ? T("Правилно!") : T`Клетка ${c.doneIndex} е готова.`], true);
  $("toast").hidden = true;
  if (S.cells.every(x => x.done)) { ss.state = "done"; showResult(true, ev); }
  else toast([T`Клетка ${c.doneIndex} е готова за ${lap.toFixed(1)} s.`, T("Изключи смукането, отмести блюдото и хвани следващата.")], lap <= lim(3) ? "ok" : "warn", 3200);
  ui();
}

/* ============================================================ интерфейс */
// при успех: картата с резултата се показва няколко секунди и започва следващото упражнение
let AUTO_NEXT_S = 3;
const autoNext = {};
function startAutoNext(key, countId, noun, fn) {
  stopAutoNext(key);
  let left = AUTO_NEXT_S;
  const el = $(countId);
  const tick = () => {
    if (left <= 0) { stopAutoNext(key); fn(); return; }
    el.textContent = T`${noun} започва след ${left} s…`; el.hidden = false; left--;
  };
  tick();
  autoNext[key] = setInterval(tick, 1000);
}
function stopAutoNext(key) { if (autoNext[key]) { clearInterval(autoNext[key]); autoNext[key] = 0; } }
function showLastCheck(id, lines, ok) {        // остава в десния панел до следващата проверка
  const el = $(id);
  if (!lines) { el.hidden = true; return; }
  el.className = "lastcheck" + (ok ? " ok" : "");
  el.innerHTML = T("<b>Последна проверка</b>") + lines.map(l => `<div>${l}</div>`).join("");
  el.hidden = false;
}
const help = $("help");
function helpIsOpen() { return !help.hidden; }
function openHelp() {
  applyRotationRule();
  $("helpHand").textContent = S.side < 0 ? T("Десняк: holding пипетата е отляво.") : T("Левак: holding пипетата е отдясно (огледално на десняк).");
  S.paused = true; help.hidden = false; $("helpClose").focus();
}
function closeHelp() { help.hidden = true; S.paused = false; }
help.addEventListener("click", e => { if (e.target === help) closeHelp(); });
$("helpClose").onclick = closeHelp;
$("btnHelp").onclick = () => (!$("stage1").hidden ? Q1open() : !$("stage5").hidden ? S5open() : !$("stage4").hidden ? U4open() : $("stage3").hidden ? openHelp() : S3open());
$("btnMenu").onclick = () => showMenu();
$("startStage2").onclick = () => { enterFS(); S.n = CNT.s3; showStage(); };
$("rbMenu").onclick = () => showMenu();
$("rbHelp").onclick = () => openHelp();
document.querySelectorAll(".fsBtn").forEach(b => { b.onclick = () => (fsActive() ? exitFS() : enterFS()); });
$("modeMove").onclick = () => setMode("move");
$("modePip").onclick = () => setMode("pip");
$("modeInj").onclick = () => setMode("inj");
function applyRotationRule() {
  // показва само нужното според правилото за въртене
  $("modeInj").hidden = !injOn();
  $("modeRotate").hidden = ROT3 === "pipette";
  $("modeMove").style.gridColumn = ROT3 === "pipette" ? "span 2" : "";      // без „Върти“ „Блюдо“ заема целия ред
  $("vZiLbl").hidden = $("vZi").hidden = !injOn();
  if ($("shiftHint")) $("shiftHint").hidden = ROT3 === "pipette";
  document.querySelectorAll('#help [data-rot="pipette"]').forEach(el => el.hidden = !injOn());
  document.querySelectorAll('#help [data-rot="pipette-keys"]').forEach(el => el.hidden = ROT3 !== "pipette");
  document.querySelectorAll('#help [data-rot="button"]').forEach(el => el.hidden = ROT3 === "pipette");
  if ((S.mode === "rotate" && ROT3 === "pipette") || (S.mode === "inj" && !injOn())) setMode("pip");
  zBtnLabels2();
}
$("modeRotate").onclick = () => setMode("rotate");
$("objMinus").onclick = () => setObj(S.obj - 1);
$("objPlus").onclick = () => setObj(S.obj + 1);
$("btnSuction").onclick = toggleSuction;
function holdBtn2(el, prop) {
  // натиснат бутон остава натиснат, докато пръстът/бутонът на мишката не се пусне, дори да мръдне
  const on = e => { if (!acceptsInput()) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
                    S[prop] = true; startTimerIfReady(); el.classList.add("on"); };
  const off = () => { S[prop] = false; el.classList.remove("on"); };
  el.addEventListener("pointerdown", on);
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => el.addEventListener(ev, off));
}
holdBtn2($("btnDown2"), "holdDown");
holdBtn2($("btnUp2"), "holdUp");
$("btnCheck").onclick = check;
$("btnNew").onclick = newSession;
$("btnHand").onclick = toggleHand;
$("resNext").onclick = newSession;

// избор в менюто: ръка и брой ооцити
function bindChoice(groupId, onPick) {
  const btns = [...document.querySelectorAll(`#${groupId} .btn`)];
  btns.forEach(b => b.onclick = () => {
    btns.forEach(x => x.setAttribute("aria-pressed", x === b));
    onPick(b.dataset.v);
  });
}
bindChoice("pickHand", v => { S.side = +v; });
bindChoice("pickMode", v => { GAME.practice = v === "practice"; });

function setMode(m) {
  S.mode = m;
  if (m === "pip") S.activePip = "hold";
  if (m === "inj") S.activePip = "inj";
  $("modeInj").setAttribute("aria-pressed", m === "inj");
  $("modePip").setAttribute("aria-pressed", m === "pip");
  $("modeMove").setAttribute("aria-pressed", m === "move");
  $("modeRotate").setAttribute("aria-pressed", m === "rotate");
  cv.classList.toggle("rotating", m === "rotate");
  zBtnLabels2();
}
function zBtnLabels2() {
  // ▼ / ▲ движат последната избрана пипета (и в режим „Блюдо“) - надписът казва коя (4.9)
  const who = !injOn() ? "" : `<small class="who">${S.activePip === "inj" ? T("инжекционната") : T("holding")}</small>`;
  $("btnDown2").innerHTML = T("▼ Спусни") + who; $("btnUp2").innerHTML = T("▲ Вдигни") + who;
  $("btnDown2").title = S.activePip === "inj" ? T("U, задръж") : T("E, задръж");
  $("btnUp2").title = S.activePip === "inj" ? T("O, задръж") : T("Q, задръж");
}
function updateWhere() {
  $("where").textContent = T`Етап 3: ориентиране и хващане на ооцит (${S.n === 1 ? T("1 ооцит") : S.n + T(" ооцита")}, ${S.side < 0 ? T("десняк") : T("левак")}${GAME.practice ? T(", упражнение") : ""})`;
  $("title2").textContent = $("where").textContent + T(" · версия 4.11");
}
function showMenu() {
  document.body.classList.remove("in-stage");
  $("menu").hidden = false; $("stage").hidden = true; $("stage3").hidden = true; if (window.T3) T3.paused = true;
  if ($("stage4")) { $("stage4").hidden = true; if (window.U) U.paused = true; stopAutoNext("s4"); }
  if ($("stage5")) { $("stage5").hidden = true; if (window.S5) S5.paused = true; TOAST4 = "toast4"; }
  if ($("stage1")) { $("stage1").hidden = true; if (window.Q) Q.paused = true; }
  stopAutoNext("s2"); stopAutoNext("s3");
  if ($("bigErr") && !$("bigErr").hidden) bigErrClose();
  $("btnMenu").hidden = true; $("btnHelp").hidden = true;
  $("where").textContent = T("Тренировка по етапи");
  S.paused = true;
}
function showStage() {
  document.body.classList.add("in-stage");
  $("menu").hidden = true; $("stage").hidden = false; $("stage4").hidden = true; $("stage5").hidden = true; $("stage1").hidden = true;
  $("btnMenu").hidden = false; $("btnHelp").hidden = false;
  S.results = [];
  updateWhere();
  $("multiRows").hidden = S.n === 1;
  $("btnNew").textContent = S.n === 1 ? T("Нова клетка") : T("Нова капка");
  $("resNext").textContent = S.n === 1 ? T("Нова клетка") : T("Нова капка");
  $("timerTitle").textContent = S.n === 1 ? T("Време за клетката") : T("Време за текущата клетка");
  $("helpMulti").hidden = S.n === 1;
  resize(); newSession(); openHelp();
}

let toastTimer = 0;
function toast(lines, kind, ms) {
  const t = $("toast");
  t.innerHTML = lines.map(l => `<div>${l}</div>`).join("");
  t.className = "toast " + (kind === "err" ? "" : kind);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
function showResult(ok, ev) {
  const ss = S.session, done = S.cells.filter(c => c.done).length;
  const good = S.results.filter(r => r.ok).length;
  if (S.n === 1) {
    const r = S.results[S.results.length - 1];
    $("resTitle").textContent = ok ? T`Правилно! Време: ${r.t.toFixed(1)} s` : T`Времето изтече (${lim(3)} s)`;
    $("resBody").innerHTML = ok
      ? T`${GAME.practice ? "" : T`<p><b>Точки: ${r.score} / ${SCORE.start}</b></p>`}<p>Отклонение на ориентацията: ${ev.err.toFixed(2)} ч (${(ev.err * 30).toFixed(0)}°)</p>
         <p>Телце извън фокус: ${Math.abs(ev.tilt).toFixed(0)}°</p><p>Опити: ${r.attempts}</p>`
      : T`<p>Проверки: ${ss.attempts}</p>`;
  } else {
    $("resTitle").textContent = ok ? T`Капката е готова! ${done} клетки за ${ss.t.toFixed(1)} s` : T`Времето за капката изтече (${limit()} s)`;
    $("resBody").innerHTML = ok
      ? T`<p>В срок (до ${lim(3)} s на клетка): ${good} от ${done}</p><p>Средно: ${(ss.t / Math.max(1, done)).toFixed(1)} s на клетка</p>`
      : T`<p>Готови клетки: ${done} от ${S.n}</p>`;
  }
  $("resTitle").className = ok ? "ok" : "bad";
  $("result").hidden = false;
  $("resAuto").hidden = true;
  if (ok) startAutoNext("s2", "resAuto", S.n === 1 ? T("Следващата клетка") : T("Следващата капка"), newSession);
  $("resNext").focus();
}
function hideResult() { $("result").hidden = true; stopAutoNext("s2"); }

const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
// 4.9 (обратна връзка: телцето трудно се намира): с думи къде да се докосне и накъде да се търкаля. Вертикалното движение
// на върха търкаля ооцита около хоризонтална ос, перпендикулярна на мястото на допира - затова допирът трябва да е откъм
// телцето (или срещу него), от страната на иглата. Посоката (U или O) се пробва с малко завъртане, както в rollStep.
const ang2clock = a => { const h = (((a + Math.PI / 2) / (2 * Math.PI) * 12) % 12 + 12) % 12; return Math.round(h) || 12; };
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
    const roll = up => { const v = [0, 0, up ? -1 : 1], vn = v[2] * n0[2], vt = [-vn * n0[0], -vn * n0[1], v[2] - vn * n0[2]];
      const ax = [n0[1] * vt[2] - n0[2] * vt[1], n0[2] * vt[0] - n0[0] * vt[2], n0[0] * vt[1] - n0[1] * vt[0]];
      if (Math.hypot(...ax) < 1e-6) return z0;
      return Math.abs(mApply(qMat(qNorm(qMul(qAxisAngle(ax, 0.15), c.q))), [0, PB_D, 0])[2]); };
    const u = roll(true), d = roll(false);
    if (Math.min(u, d) < z0 - 0.5) return { key: u < d ? "U" : "O", hour: ang2clock(tipA), here: true };
  }
  const diff = a => Math.abs(Math.atan2(Math.sin(a - tipA), Math.cos(a - tipA)));
  const at = cands.sort((a, b) => diff(a) - diff(b))[0];
  const n = [Math.cos(at), Math.sin(at), 0];
  const tryKey = up => {                                             // U: върхът нагоре (z на клетката намалява)
    const vt = [0, 0, up ? -1 : 1], ax = [n[1] * vt[2] - n[2] * vt[1], n[2] * vt[0] - n[0] * vt[2], n[0] * vt[1] - n[1] * vt[0]];
    return Math.abs(mApply(qMat(qNorm(qMul(qAxisAngle(ax, 0.15), c.q))), [0, PB_D, 0])[2]);
  };
  const key = tryKey(true) < tryKey(false) ? "U" : "O";
  return { key, hour: ang2clock(at), here: touching && diff(at) < 0.7 };
}
function rollHintUi(c, tilt) {
  const el = $("rollHint");
  if (c.held || Math.abs(tilt) <= TILT_TOL) { el.hidden = true; return; }
  const where = tilt >= 0 ? T("Телцето е под фокуса.") : T("Телцето е над фокуса.");
  const a = rollAdvice(c);
  el.textContent = where + " " + (!a ? T("Завърти ооцита с бутона „Върти“.")
    : a.here ? T`Задръж ${a.key}: търкаля се към екватора.`
    : T`Докосни ооцита с върха на иглата откъм ${a.hour} ч и задръж ${a.key}.`);
  el.hidden = false;
}
function setRow(id, text, cls) { const el = $(id); el.textContent = text; el.className = cls || ""; }
function ui() {
  if (S.pen) renderPen(S.session.state === "done" && S.lastPen ? S.lastPen : S.pen, "errs2", "score2", S.session.state === "expired");
  const t = target();
  if (t) {
    const h = pbClock(t), tilt = pbTilt(t);
    setRow("vClock", T`${h.toFixed(1)} ч`, orientErr(h) <= ORIENT_TOL_H ? "ok" : "");
    setRow("vTilt", `${tilt >= 0 ? "+" : "−"}${Math.abs(tilt).toFixed(0)}° ${tilt >= 0 ? T("(под)") : T("(над)")}`, Math.abs(tilt) <= TILT_TOL ? "ok" : "");
    rollHintUi(t, tilt);
    setRow("vDist", `${distToHold(t).toFixed(0)} µm`);
    setRow("vHeld", t.done ? T("готова") : t.held ? T("хваната") : T("свободна"), t.done || t.held ? "ok" : "");
  } else {
    const near = S.cells.length ? Math.min(...S.cells.map(distToHold)) : 0;
    setRow("vClock", "–"); setRow("vTilt", "–"); $("rollHint").hidden = true;
    setRow("vDist", S.cells.length ? `${near.toFixed(0)} µm` : "–");
    setRow("vHeld", T("няма до пипетата"));
  }
  const done = S.cells.filter(c => c.done).length;
  setRow("vDone", T`${done} от ${S.n}`, done === S.n && S.n > 0 ? "ok" : "");
  setRow("vObj", OBJ2[S.obj][0]);
  setRow("vZ", HOLD3.text(), zOk2() ? "ok" : "");
  setRow("vZi", INJ3.text(), Math.abs(S.zi - Z2_EQ) <= Z2_TOL ? "ok" : "");
  setRow("vSuction", S.suction ? T("вкл.") : T("изкл."), S.suction ? "on" : "");
  setRow("vHand", S.side < 0 ? T("десняк") : T("левак"));
  $("objOut").textContent = OBJ2[S.obj][0];
  $("btnSuction").setAttribute("aria-pressed", S.suction);
  $("btnSuction").textContent = S.suction ? T("Смукане: вкл.") : T("Смукане");
  $("btnHand").textContent = S.side < 0 ? T("Превключи на левак") : T("Превключи на десняк");
  $("btnHand").disabled = S.session.state === "running";
  $("btnHand").title = S.session.state === "running" ? T("Смяната на ръката започва ново упражнение") : "M";
  // таймер: голям брояч за текущата клетка
  const ss = S.session, lapLeft = lim(3) - (ss.t - ss.lapStart);
  const tEl = $("timer");
  $("timerTitle").textContent = GAME.practice ? T("Време (упражнение)") : (S.n === 1 ? T("Време за клетката") : T("Време за текущата клетка"));
  if (ss.state === "done") { tEl.textContent = `${ss.t.toFixed(1)} s`; tEl.className = "timer done"; }
  else if (GAME.practice) {                       // упражнение: брои нагоре, без лимит
    const lap = ss.t - ss.lapStart;
    tEl.textContent = fmtT(lap); tEl.className = "timer " + (lap > lim(3) ? "warn" : "");
  } else {
    tEl.textContent = lapLeft >= 0 ? fmtT(lapLeft) : `+${(-lapLeft).toFixed(1)}`;
    tEl.className = "timer " + (lapLeft <= T_CRIT ? "crit" : lapLeft <= T_WARN ? "warn" : "");
  }
  const rem = Math.max(0, limit() - ss.t);
  const total = T`общо остават ${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, "0")}`;
  $("tstatus").textContent = {
    ready: T("Тръгва при първото действие"),
    running: GAME.practice ? (S.n === 1 ? T`Упражнение, без лимит. Проверки: ${ss.attempts}` : T`Клетка ${Math.min(done + 1, S.n)} от ${S.n}, упражнение`)
      : (S.n === 1 ? T`Тече. Проверки: ${ss.attempts}` : T`Клетка ${Math.min(done + 1, S.n)} от ${S.n}, ${total}`),
    done: S.n === 1 ? T("Клетката е готова") : T("Капката е готова"),
    expired: T("Времето изтече"), fatal: fatalTxt(),
  }[ss.state];
  const list = $("results");
  if (S.results.length) {
    list.innerHTML = S.results.slice(-10).map(r =>
      T`<li class="${r.ok ? "ok" : r.practice ? "warn" : "bad"}"><span>Клетка ${r.n}</span><span>${r.t.toFixed(1)} s${r.practice ? "" : T`, ${r.score} т.`}</span></li>`).join("");
    $("inTime").textContent = avgLine(S.results, S.n > 1 && (ss.state === "done" || ss.state === "expired") ? S.n : S.results.length) ||
      T`До ${lim(3)} s: ${S.results.filter(r => r.ok).length} от ${S.results.length}`;
  } else {
    list.innerHTML = T('<li class="empty">Още няма завършени клетки</li>');
    $("inTime").textContent = "";
  }
}

/* ============================================================ рисуване */
function resize() {
  const box = $("scope").getBoundingClientRect();
  DPR = window.devicePixelRatio || 1;
  W = Math.max(200, box.width); H = Math.max(200, box.height);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
if (window.ResizeObserver) new ResizeObserver(resize).observe($("scope"));
window.addEventListener("resize", resize);

const mix = (a, b, t) => `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

function draw() {
  const s = scale();
  ctx.fillStyle = C.oil; ctx.fillRect(0, 0, W, H);
  const [dx, dy] = w2s(S.dish[0], S.dish[1]);
  ctx.beginPath(); ctx.arc(dx, dy, DROP_R * s, 0, 2 * Math.PI);
  ctx.fillStyle = C.medium; ctx.fill();
  ctx.lineWidth = Math.max(2, 3 * s); ctx.strokeStyle = C.dropEdge; ctx.stroke();

  for (const c of S.cells) drawOocyte(c, s);
  drawMarks(s);
  drawPipette(s);
  if (injOn()) drawInjPipette(s);
  drawTicks(s);
  drawVignette();
  drawScaleBar(s);
  drawOffscreen(s);
  hudStage(ctx, H, "s3");
}

function circle(x, y, r, fill, stroke, lw) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, 2 * Math.PI);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}

// сперматозоидите са на дъното: колкото по-високо е фокусът, толкова по-бледи и размазани
function spermFocus(g, F, s, obj) {
  const dz = Math.max(0, (F ?? 0) - 1), px = dz * BLUR_PER_UM[obj] * s;
  g.globalAlpha = Math.max(0.2, 1 - dz / 35);
  if ("filter" in g && px > 0.6) g.filter = `blur(${Math.min(12, px).toFixed(1)}px)`;
}

// ООЦИТ ОТ СНИМКИ (CC BY 4.0, BioMedical Engineering OnLine 2023, фиг. 1): тялото от MI ооцит, полярното
// телце отделно от MII ооцит, за да се мести при търкалянето; яркостта е приравнена към фона на симулатора
const OOC_PHOTO = { body: { w: 314, h: 322, c: [157, 158], ooplPx: 104, src: IMG["oocyte_body"] },
                    pb: { w: 48, h: 48, c: [24, 24], pxUm: 91 / 53, src: IMG["polar_body"] } };
let oocPhoto = null;
(function loadOocytePhoto() {
  const bi = new Image(), pi = new Image(); let n = 0;
  const done = () => {
    if (++n < 2) return;
    const c = document.createElement("canvas"); c.width = OOC_PHOTO.pb.w; c.height = OOC_PHOTO.pb.h; c.getContext("2d").drawImage(pi, 0, 0);
    const bc = document.createElement("canvas"); bc.width = OOC_PHOTO.body.w; bc.height = OOC_PHOTO.body.h; bc.getContext("2d").drawImage(bi, 0, 0);
    oocPhoto = { body: bi, bodyLv: [0, 2, 4, 7, 12, 20].map(r => blurCanvas(bc, r)), pb: [0, 2, 4, 7, 12].map(r => blurCanvas(c, r)) };
  };
  bi.onload = done; pi.onload = done; bi.src = OOC_PHOTO.body.src; pi.src = OOC_PHOTO.pb.src;
})();
function drawOocytePhoto(g, o, ring, round) {
  const { cx, cy, s, M } = o, k = s * OOPL / OOC_PHOTO.body.ooplPx;          // екранни пиксели на пиксел от снимката
  const vx = mApply(M, [1, 0, 0]), ang = Math.atan2(vx[1], vx[0]);            // завъртането в равнината
  g.save(); g.translate(cx, cy); g.rotate(ang); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  const F = o.focus ?? Z2_EQ, bpu = BLUR_PER_UM[o.obj ?? 3], pick = (lv, need) => lv.reduce((a, L) => Math.abs(L.r - need) < Math.abs(a.r - need) ? L : a, lv[0]);
  const bl = pick(oocPhoto.bodyLv, Math.abs(Z2_EQ - F) * bpu * s / k);          // тялото е на височината на екватора
  g.drawImage(bl.c, -(OOC_PHOTO.body.c[0] + bl.p) * k, -(OOC_PHOTO.body.c[1] + bl.p) * k, bl.c.width * k, bl.c.height * k);
  g.restore();
  const edge = Math.max(1, 1.2 * s), dark = "rgba(70,70,64,0.85)";
  // само клинът между кръга и деформирания контур (двата контура в един път, четно-нечетно)
  const addCircle = r => { g.moveTo(cx + r * s, cy); g.arc(cx, cy, r * s, 0, 2 * Math.PI); };
  const addRing = (r, amt, a0, width) => {
    for (let i = 0; i <= 240; i++) {
      const a = i / 240 * 2 * Math.PI, d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
      const kk = Math.abs(d) < width ? Math.pow(1 - Math.abs(d) / width, 1.6) : 0, rr = r - amt * kk;
      const x = cx + Math.cos(a) * rr * s, y = cy + Math.sin(a) * rr * s;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
  };
  const strokeDeformed = (r, amt, a0, width) => {          // контур само на деформираното място
    g.beginPath(); let started = false;
    for (let i = -60; i <= 60; i++) {
      const d = i / 60 * width * 1.05, a = a0 + d, kk = Math.abs(d) < width ? Math.pow(1 - Math.abs(d) / width, 1.6) : 0, rr = r - amt * kk;
      const x = cx + Math.cos(a) * rr * s, y = cy + Math.sin(a) * rr * s;
      started ? g.lineTo(x, y) : (g.moveTo(x, y), started = true);
    }
    g.strokeStyle = dark; g.lineWidth = edge; g.stroke();
  };
  if (o.dent && o.dent.amt > 0.3) {                                            // вдлъбнатина на zona при натиск
    g.beginPath(); addCircle(ZONA_OUT + 1.5); addRing(ZONA_OUT, o.dent.amt, o.dent.ang, 0.32); g.fillStyle = C.medium; g.fill("evenodd");
    strokeDeformed(ZONA_OUT, o.dent.amt, o.dent.ang, 0.32);
  }
  if (o.funnel && o.funnel.inv > 0.3) {                                        // фуния на мембраната около върха
    const inv = Math.min(o.funnel.inv, 2 * OOPL - 4), wdt = Math.min(0.9, 0.18 + o.funnel.inv / OOPL * 0.35);
    g.beginPath(); addCircle(OOPL); addRing(OOPL, inv, o.funnel.ang, wdt); g.fillStyle = "rgba(214,212,206,0.92)"; g.fill("evenodd");
    strokeDeformed(OOPL, inv, o.funnel.ang, wdt);
  }
  // полярното телце: остро във фокуса, размазано и по-бледо извън него
  const [x, y, z] = mApply(M, [0, PB_D, 0]), kp = s / OOC_PHOTO.pb.pxUm;
  const dzPB = Z2_EQ - z - F, focus = Math.max(0, 1 - Math.abs(dzPB) / (PB_D * 0.6));   // телцето е на своята височина
  const lv = pick(oocPhoto.pb, Math.abs(dzPB) * bpu * s / kp);
  g.save(); g.globalAlpha = 0.35 + 0.65 * focus; g.translate(cx + x * s, cy + y * s); g.rotate(Math.atan2(y, x) + Math.PI / 2);
  g.drawImage(lv.c, -(OOC_PHOTO.pb.c[0] + lv.p) * kp, -(OOC_PHOTO.pb.c[1] + lv.p) * kp, lv.c.width * kp, lv.c.height * kp);
  // 4.9 (обратна връзка: телцето се вижда трудно): по-ясен ръб, колкото по-рязко е - толкова по-ясен
  if (focus > 0.05) {
    g.beginPath(); g.arc(0, 0, PB_R * 1.05 * s, 0, 2 * Math.PI);
    g.globalAlpha = 0.55 * focus; g.strokeStyle = "rgba(55,55,50,1)"; g.lineWidth = Math.max(1, 0.7 * s); g.stroke();
  }
  g.restore();
  // само в „Упражнение“: тънък кръг около телцето, за да се намира по-лесно (в „Изпит“ го няма)
  if (o.pbHint) {
    g.save(); g.beginPath(); g.arc(cx + x * s, cy + y * s, Math.max(10, PB_R * 2.4 * s), 0, 2 * Math.PI);
    g.globalAlpha = 0.35 + 0.5 * focus; g.strokeStyle = C.target; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.stroke(); g.restore();
  }
}

// ОБЩ ооцит за всички етапи (3, 4, 5): zona, перивителиново пространство, цитоплазма с гранулите в 3D
// и полярно телце, което се върти с клетката; по желание вдлъбнатина на zona и фуния на мембраната
function drawOocyteBody(g, o) {
  const { cx, cy, s, M, granules } = o, edge = Math.max(1, 1.2 * s);
  const dent = o.dent && o.dent.amt > 0.3 ? o.dent : null, fun = o.funnel && o.funnel.inv > 0.3 ? o.funnel : null;
  const ring = (r, amt, ang, width) => {
    g.beginPath();
    for (let i = 0; i <= 240; i++) {
      const a = i / 240 * 2 * Math.PI, d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang));
      const k = Math.abs(d) < width ? Math.pow(1 - Math.abs(d) / width, 1.6) : 0, rr = r - amt * k;
      const x = cx + Math.cos(a) * rr * s, y = cy + Math.sin(a) * rr * s;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
  };
  const round = r => { g.beginPath(); g.arc(cx, cy, r * s, 0, 2 * Math.PI); };
  if (oocPhoto) { drawOocytePhoto(g, o, ring, round); return; }       // снимката; докато се зарежда - рисуваният
  if (dent) ring(ZONA_OUT, dent.amt, dent.ang, 0.32); else round(ZONA_OUT);
  g.fillStyle = C.zona; g.fill(); g.strokeStyle = C.zonaEdge; g.lineWidth = edge; g.stroke();
  if (dent) ring(ZONA_IN, dent.amt * 0.8, dent.ang, 0.36); else round(ZONA_IN);
  g.fillStyle = C.pvs; g.fill(); g.strokeStyle = C.zonaEdge; g.lineWidth = edge; g.stroke();
  const mem = () => fun ? ring(OOPL, Math.min(fun.inv, 2 * OOPL - 4), fun.ang, Math.min(0.9, 0.18 + fun.inv / OOPL * 0.35)) : round(OOPL);
  mem(); g.fillStyle = mix(C.oopl, C.oopl, 0); g.fill();
  g.save(); mem(); g.clip();
  const gr = OOPL * 0.95, every = s < 0.5 ? 3 : 1;          // на малко увеличение - по-малко гранули
  for (let i = 0; i < granules.length; i += every) {
    const gp = granules[i], [x, y, z] = mApply(M, gp.p), depth = Math.abs(z) / gr;
    const r = Math.min(GRAN_MAX_PX, Math.max(1, gp.size * s));
    g.fillStyle = mix(C.oopl, C.gran, (0.35 + 0.65 * gp.shade) * (1 - 0.8 * depth));
    const px = cx + x * s, py = cy + y * s;
    if (r <= 1.2) g.fillRect(px - r, py - r, 2 * r, 2 * r);
    else { g.beginPath(); g.arc(px, py, r, 0, 2 * Math.PI); g.fill(); }
  }
  g.restore();
  mem(); g.strokeStyle = mix(C.ooplEdge, C.ooplEdge, 0); g.lineWidth = edge; g.stroke();
  // полярното телце: във фокус ясно, извън фокус бледо и по-голямо, с мек контур
  const [x, y, z] = mApply(M, [0, PB_D, 0]);
  const focus = Math.max(0, 1 - Math.abs(z) / (PB_D * 0.6));
  const under = Math.hypot(x, y) < OOPL ? C.oopl : C.pvsRGB;
  const r = Math.max(3, PB_R * s * (1 + 0.6 * (1 - focus)));
  g.beginPath(); g.arc(cx + x * s, cy + y * s, r, 0, 2 * Math.PI);
  g.fillStyle = mix(under, C.pb, 0.45 + 0.55 * focus); g.fill();
  g.strokeStyle = mix(under, C.ooplEdge, 0.45 + 0.55 * focus); g.lineWidth = Math.max(1, edge * (1 + 1.5 * (1 - focus))); g.stroke();
}

function drawOocyte(c, s) {
  const [cx, cy] = w2s(c.pos[0], c.pos[1]), R = ZONA_OUT * s;
  if (cx < -R || cy < -R || cx > W + R || cy > H + R) return;      // извън екрана
  drawOocyteBody(ctx, { cx, cy, s, M: c.M, granules: c.granules, focus: (S.F ?? Z2_EQ) - (cellH(c) - Z2_EQ), obj: S.obj, pbHint: GAME.practice });
}
function drawMarks(s) {
  // зелен номер на готовите; тънък син кръг около клетката до пипетата (при няколко ооцита)
  for (const c of S.cells) {
    if (!c.done) continue;
    const [cx, cy] = w2s(c.pos[0], c.pos[1]);
    const px = cx + ZONA_OUT * s * 0.72, py = cy - ZONA_OUT * s * 0.72;
    circle(px, py, 11, C.done, null);
    ctx.fillStyle = "#FFFFFF"; ctx.font = '600 13px "IBM Plex Sans", sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(c.doneIndex), px, py + 0.5);
  }
  const t = target();
  if (S.n > 1 && t && !t.held) {
    const [cx, cy] = w2s(t.pos[0], t.pos[1]);
    circle(cx, cy, (ZONA_OUT + 6) * s, null, C.target, 1.5);
  }
}

/* ---------------- holding пипетата: спрайт от снимка от микроскопа в клиниката (непроменена, само изрязана) */
const HOLD_SPRITE = { w: 918, h: 626, tip: [912, 310], od: 592, src: IMG["holding"] };
let HOLD_OD_UM = 120;                                  // външен диаметър на holding пипетата (µm), по филмчетата; rules.ini: [stage3] holding_od_um
const BLUR_PER_UM = [0.05, 0.11, 0.17, 0.24, 0.24];    // размазване (µm) на µm извън фокуса, по обективи 4x-40x × 1,5
// 06.12: иглата се размазва по същото правило като сперматозоидите: рязко и двете = на една височина
const needleBlurPVP = (zTip, F, obj, s) => Math.min(C3.NEEDLE_BLUR_MAX, Math.abs(Math.max(0, zTip - C3.Z_CONTACT) - (F ?? 0)) * BLUR_PER_UM[obj] * s / 10);
const HOLD_EXT = 160;                                  // колко пиксела се продължава тръбата наляво (преди размиването)
let holdLevels = null;
(function loadHoldSprite() {
  const img = new Image();
  img.onload = () => {
    // основа: спрайтът + продължение на тръбата наляво (повтаря последната колона), после няколко степени на размиване
    const base = document.createElement("canvas"); base.width = HOLD_SPRITE.w + HOLD_EXT; base.height = HOLD_SPRITE.h;
    const b = base.getContext("2d");
    b.drawImage(img, 0, 0, 2, HOLD_SPRITE.h, 0, 0, HOLD_EXT + 1, HOLD_SPRITE.h);
    b.drawImage(img, HOLD_EXT, 0);
    holdLevels = [0, 3, 6, 10, 16, 26, 40].map(r => blurCanvas(base, r));
  };
  img.src = HOLD_SPRITE.src;
})();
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
const HOLD_BROKEN_UM = 30;                                   // 4.11: колко по-къса се вижда счупената holding пипета
function drawHoldingSprite(s) {
  if (!holdLevels) return false;
  const k = HOLD_OD_UM * s / HOLD_SPRITE.od;                  // екранни пиксели на пиксел от снимката
  const [tx, ty] = w2s(tipX() + (holdBroken2() ? S.side * HOLD_BROKEN_UM : 0), S.pip[1]);   // счупена - по-къса
  // размазване според разстоянието до фокуса (екватора) и обектива, в пиксели на снимката
  const need = Math.abs(S.z - (S.F ?? Z2_EQ)) * BLUR_PER_UM[S.obj] * s / k;
  let lvl = holdLevels[0];
  for (const L of holdLevels) if (Math.abs(L.r - need) < Math.abs(lvl.r - need)) lvl = L;
  const tipX0 = HOLD_SPRITE.tip[0] + HOLD_EXT + lvl.p, tipY0 = HOLD_SPRITE.tip[1] + lvl.p;
  ctx.save();
  ctx.translate(tx, ty);
  if (S.side > 0) ctx.scale(-1, 1);                          // огледална постановка: върхът сочи наляво
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(lvl.c, -tipX0 * k, -tipY0 * k, lvl.c.width * k, lvl.c.height * k);
  // тръбата продължава до ръба на екрана
  const x0 = -tipX0 * k, reach = W + 60;
  if (x0 > -reach) {
    const sx = lvl.p + HOLD_EXT / 2;
    ctx.drawImage(lvl.c, sx, 0, 2, lvl.c.height, -reach, -tipY0 * k, x0 + reach + 2, lvl.c.height * k);
  }
  ctx.restore();
  return true;
}

function drawPipette(s) {
  if (drawHoldingSprite(s)) return;                          // снимката; докато още се зарежда - рисуваната
  // прозрачно стъкло под Hoffman контраст: тъмни стени със светла ивица, светъл лумен,
  // горе светъл, долу тъмен контур; по-далеч от върха все по-размазана
  const side = S.side;
  const [tx, ty] = w2s(tipX() + (holdBroken2() ? S.side * HOLD_BROKEN_UM : 0), S.pip[1]);
  const blur = Math.min(1, Math.abs(S.z - Z2_EQ) / Z2_BLUR);    // фокусът е на екватора на ооцита
  const ro = HOLD_OUT * s, ri = HOLD_IN * s;
  const rr = (ro - ri) / 2;
  const wx = tx + side * rr;
  const far = side < 0 ? -20 : W + 20;
  const left = Math.min(far, wx), width = Math.abs(wx - far);
  if (heldCell()) {
    ctx.beginPath(); ctx.ellipse(tx, ty, ri * 0.9, ri * 0.9, 0, 0, 2 * Math.PI);
    ctx.fillStyle = C.zona; ctx.fill();
  }
  ctx.save();
  ctx.globalAlpha = 1 - 0.55 * blur;
  const wall = ro - ri;
  for (const y0 of [ty - ro, ty + ri]) {
    ctx.fillStyle = "rgba(92,95,88,0.41)"; ctx.fillRect(left, y0, width, wall);
    ctx.fillStyle = "rgba(238,239,231,0.49)"; ctx.fillRect(left, y0 + wall * 0.36, width, wall * 0.28);
  }
  ctx.fillStyle = "rgba(250,250,244,0.16)"; ctx.fillRect(left, ty - ri, width, 2 * ri);
  ctx.beginPath();
  ctx.ellipse(wx, ty, Math.max(1, rr), ro, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : 3 * Math.PI / 2);
  ctx.closePath();
  ctx.save(); ctx.clip();
  ctx.fillStyle = "rgba(92,95,88,0.41)"; ctx.fillRect(wx - rr - 2, ty - ro, 2 * rr + 4, ro - ri);
  ctx.fillRect(wx - rr - 2, ty + ri, 2 * rr + 4, ro - ri);
  ctx.restore();
  const tOpen = Math.asin(Math.min(1, ri / ro)), edge = Math.max(2, 1.8 * s);
  const arc = (a0, a1, col) => { ctx.beginPath(); ctx.ellipse(wx, ty, Math.max(1, rr), ro, 0, a0, a1); ctx.strokeStyle = col; ctx.lineWidth = edge; ctx.stroke(); };
  if (side < 0) { arc(-Math.PI / 2, -tOpen, "rgba(252,252,246,0.92)"); arc(tOpen, Math.PI / 2, "rgba(78,80,74,0.92)"); }
  else { arc(Math.PI + tOpen, 3 * Math.PI / 2, "rgba(252,252,246,0.92)"); arc(Math.PI / 2, Math.PI - tOpen, "rgba(78,80,74,0.92)"); }
  const step = 15;
  for (let d = rr / s; d < 3000; d += step) {
    const x1 = tx + side * d * s, x2 = tx + side * (d + step) * s;
    if (x1 < -20 || x1 > W + 20) break;
    const focus = (d < 120 ? 1 : Math.max(0.2, 1 - (d - 120) / 500)) * (1 - 0.7 * blur);
    const aOut = (80 + 175 * focus) / 255, aIn = aOut * 0.5;
    const wOut = Math.max(2, 1.8 * s * (1 + 2 * (1 - focus))), wIn = Math.max(1, wOut / 2);
    const line = (y, col, a, w) => { ctx.beginPath(); ctx.moveTo(x2, y); ctx.lineTo(x1, y); ctx.strokeStyle = `rgba(${col},${a})`; ctx.lineWidth = w; ctx.stroke(); };
    line(ty - ro, "252,252,246", aOut, wOut);
    line(ty + ro, "78,80,74", aOut, wOut);
    line(ty - ri, "78,80,74", aIn, wIn);
    line(ty + ri, "252,252,246", aIn, wIn);
  }
  ctx.restore();
}

function drawInjPipette(s) {
  // общата игла, от другата страна на holding пипетата; извън екватора е размазана
  const [tx, ty] = w2s(S.inj[0], S.inj[1]);
  drawNeedle(ctx, { tx, ty, sd: injSide(), s, blur: Math.min(1, Math.abs(S.zi - (S.F ?? Z2_EQ)) / 50), W, ...needleLook(S.bendInj) });
}
function drawTicks(s) {
  if (s < 0.5) return;                 // на 4x маркерите са твърде малки и само пречат
  const [cx, cy] = w2s(S.pip[0], S.pip[1]);
  const rIn = (ZONA_OUT + 3) * s, rOut = (ZONA_OUT + 18) * s;
  ctx.strokeStyle = C.ticks; ctx.fillStyle = C.ticks; ctx.lineWidth = 2;
  ctx.font = '600 15px "IBM Plex Sans", sans-serif'; ctx.textAlign = "center";
  ctx.beginPath(); ctx.moveTo(cx, cy - rIn); ctx.lineTo(cx, cy - rOut); ctx.stroke();
  ctx.textBaseline = "bottom"; ctx.fillText("12", cx, cy - rOut - 3);
  ctx.beginPath(); ctx.moveTo(cx, cy + rIn); ctx.lineTo(cx, cy + rOut); ctx.stroke();
  ctx.textBaseline = "top"; ctx.fillText("6", cx, cy + rOut + 3);
}

function drawVignette() {
  // камерата: леко потъмняване към ъглите, без кръгла рамка
  const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2;
  const g = ctx.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);      // съвсем леко, като на снимката от камерата
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.07)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function drawScaleBar(s) {
  const tgt = Math.max(70, W * 0.12);
  const opts = [10, 20, 50, 100, 200, 500];
  let L = opts[0];
  for (const o of opts) if (Math.abs(o * s - tgt) < Math.abs(L * s - tgt)) L = o;
  const px = L * s, x1 = W - 28 - px, y = H - 24;
  ctx.strokeStyle = "#1E1E1E"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x1 + px, y); ctx.stroke();
  ctx.fillStyle = "#1E1E1E"; ctx.font = '500 14px "IBM Plex Sans", sans-serif';
  ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(`${L} µm`, x1 + px / 2, y - 5);
}

function drawOffscreen(s) {
  // стрелки по ръба на кадъра към клетките извън него
  for (const c of S.cells) {
    const [x, y] = w2s(c.pos[0], c.pos[1]);
    if (x > 10 && x < W - 10 && y > 10 && y < H - 10) continue;
    const dx = x - W / 2, dy = y - H / 2, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    const k = Math.min((W / 2 - 14) / Math.max(1e-6, Math.abs(ux)), (H / 2 - 14) / Math.max(1e-6, Math.abs(uy)));
    const tip = [W / 2 + ux * k, H / 2 + uy * k];
    const base = [tip[0] - ux * 22, tip[1] - uy * 22];
    ctx.beginPath();
    ctx.moveTo(tip[0], tip[1]);
    ctx.lineTo(base[0] - uy * 10, base[1] + ux * 10);
    ctx.lineTo(base[0] + uy * 10, base[1] - ux * 10);
    ctx.closePath(); ctx.fillStyle = c.done ? "#7FD18B" : "#5CC8C2"; ctx.fill();
  }
}

/* ============================================================ цикъл */
let last = performance.now(), uiAcc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!$("stage").hidden) {
    if (!S.paused) {
      const ip = [...S.inj];
      applyPending2(dt);
      keyControl(dt);
      S.injVel = dt > 0 ? [(S.inj[0] - ip[0]) / dt, (S.inj[1] - ip[1]) / dt] : [0, 0];
      suctionStep(dt);
      cellMotion(dt);
      resolveCollisions();
      rollOnBottom();
      const ss = S.session;
      if (ss.state === "running") {
        ss.t += dt;
        if (!GAME.practice && ss.t >= limit()) {
          ss.t = limit(); ss.state = "expired";
          if (S.n === 1) S.results.push({ n: S.results.length + 1, t: lim(3), ok: false, attempts: ss.attempts, score: 0 });
          showResult(false);
        }
      }
    }
    draw();
    uiAcc += dt;
    if (uiAcc > 0.1) { ui(); uiAcc = 0; }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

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
