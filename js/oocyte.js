"use strict";
/* ============================================================ ООЦИТЪТ (4.12: едно място за етапи 1, 3, 4 и 5)
   Моделът (makeCell - core.js), полярното телце (часове, наклон, грешка), въртенето и търкалянето, капката с ооцитите
   (подреждане, бутане от пипетите, сблъсъци, „остава в капката“), хващането с holding пипетата и оценката на ориентацията.
   Функциите за капката взимат d - състоянието ѝ (по подразбиране S, етап 3; етап 5 подава своето - OD5):
     cells, pip (центърът на хванатия ооцит пред holding пипетата), z (височината на holding), inj, zi (игла и височина),
     injPrev, injVel, dish (центърът на капката в изгледа), suction, side (ръката), pen (точките за ооцита),
     dishOk(nd) (докъде може да се мести блюдото), placeNear (един ооцит - близо до пипетата), onHold(c), canRelease() */
const startNow = () => { const k = uiNow(); if (k) STAGES[k].start(); };     // времето тръгва от действие с ооцита

/* ---------------- полярното телце: часове, наклон, грешка */

const pbOffset = c => mApply(c.M, [0, PB_D, 0]);

// посоката (радиани, 0 = вдясно, по часовника) -> часове на циферблата; 12 вместо 0
function clockOf(a) { const h = (((a + Math.PI / 2) / (2 * Math.PI) * 12) % 12 + 12) % 12; return h < 0.05 ? 12 : h; }
function pbClock(c) { const [x, y] = pbOffset(c); return clockOf(Math.atan2(y, x)); }

function pbTilt(c) { const z = pbOffset(c)[2]; return Math.asin(Math.max(-1, Math.min(1, z / PB_D))) * 180 / Math.PI; }

function orientErr(h) { const e12 = h === 12 ? 0 : Math.min(h, 12 - h), e6 = Math.abs(h - 6); return Math.min(e12, e6); }

// какво не е наред с ориентацията (етапи 3 и 5): problems - текстовете, pen - наказанието
function orientFaults(c) {
  const h = pbClock(c), tilt = pbTilt(c), err = orientErr(h);
  const fix = c.held ? T(": пусни клетката, поправи и я хвани отново") : "", p = [];
  let pen = null;
  if (Math.abs(tilt) > TILT_TOL) { pen = "pb_focus"; p.push(T`Полярното телце е ${tilt > 0 ? T("под") : T("над")} фокусната равнина (${Math.abs(tilt).toFixed(0)}°)${fix || T(": търкаляй клетката")}.`); }
  else if (err > ORIENT_TOL_H) { pen = "pb_position"; p.push(T`Полярното телце е на ${h.toFixed(1)} ч, трябва да е на 12 или 6${fix}.`); p.push(T("Вретеното на делене е до полярното телце: на 12 или 6 часа иглата, която влиза на 3 часа, не го засяга.")); }
  return { ok: !pen, problems: p, pen, h, err, tilt };
}
function evaluate(c) {                                     // етап 3: проверката на хванатия ооцит
  const o = orientFaults(c), p = [...o.problems];
  if (c.done) p.unshift(T("Тази клетка вече е готова. Пусни я и хвани следващата."));
  if (!c.held) p.push(T("Клетката не е хваната: докарай я до върха на пипетата и включи смукането."));
  return { ok: p.length === 0, problems: p, err: o.err, tilt: o.tilt, pen: o.pen };
}

/* ---------------- въртене */

// къде е била иглата (от там се смята движението ѝ - търкалянето, бутането)
const markInj = (d = S) => { d.injPrev = [d.inj[0], d.inj[1], d.zi]; };
// допирателната към клетката част на движението v (n - нормалата в точката на допира) и нормалната му част
function tangent(v, n) { const vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return [[v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]], vn]; }
// колко далеч от екватора (µm) ще е телцето след малко завъртане около оста ax (съветът за търкалянето, етап 3)
const pbAfterRoll = (c, ax, ang = 0.15) => Math.abs(mApply(qMat(qNorm(qMul(qAxisAngle(ax, ang), c.q))), [0, PB_D, 0])[2]);
function rotateCell(c, axis, ang) {
  if (!c || ang === 0) return;
  if (!ROLL3) {                                  // само около вертикалната ос: остава само тази част от въртенето
    const L = Math.hypot(axis[0], axis[1], axis[2]); if (L < 1e-9) return;
    ang *= axis[2] / L; axis = [0, 0, 1]; if (Math.abs(ang) < 1e-9) return;
  }
  c.q = qNorm(qMul(qAxisAngle(axis, ang), c.q)); c.M = qMat(c.q);
}

function clockStart(c) {                         // телцето на екватора, на случаен час, но не на 12 или 6
  for (let i = 0; i < 200; i++) { c.q = qAxisAngle([0, 0, 1], uni(0, 2 * Math.PI)); c.M = qMat(c.q); if (orientErr(pbClock(c)) >= 1.5) return; }
}

function easyStart(c) {
  for (let i = 0; i < 400; i++) {
    c.q = qRandom(); c.M = qMat(c.q);
    if (Math.abs(pbTilt(c)) <= 25 && orientErr(pbClock(c)) >= 1.5) return;
  }
}

// начало: при „само като часовник“ - телцето на екватора; в „Упражнение“ (практика) - видимо, не на 12 или 6
function orientStart(c) { if (!ROLL3) clockStart(c); else if (GAME.practice && EASY_START3) easyStart(c); }
const warnOnce = (lines, kind) => { if (every("warn2", 2500)) say(lines, kind, 2400); };
const warnHeld = () => warnOnce([T("Клетката е хваната и не може да се върти."), T("Изключи смукането, завърти я и я хвани отново.")], "warn");
const noTarget = () => warnOnce([T("Няма клетка до пипетата."), T("Докарай клетка до върха ѝ, за да я въртиш.")], "info");

/* ---------------- капката */
const tipX = (d = S) => d.pip[0] + d.side * ZONA_OUT;   // върхът на holding пипетата; хванатата клетка е в d.pip
const zOk2 = (d = S) => Math.abs(d.z - Z2_EQ) <= Z2_TOL;  // holding пипетата е на екватора на ооцита
const heldCell = (d = S) => d.cells.find(c => c.held) || null;
const distToHold = (c, d = S) => Math.hypot(c.pos[0] - d.pip[0], c.pos[1] - d.pip[1]);
function nearestCell(d = S) {                             // най-близкият ооцит до holding пипетата и колко е далеч
  let best = null, bd = Infinity;
  for (const c of d.cells) { const r = distToHold(c, d); if (r < bd) { best = c; bd = r; } }
  return [best, bd];
}
function target(d = S) { const h = heldCell(d); if (h) return h; const [c, r] = nearestCell(d); return r <= TARGET_RANGE ? c : null; }

// височината в µm над дъното -> ос z на ооцита (навътре в екрана); екваторът е z = 0
const hToZ = h => -(h - Z2_EQ);

// ооцитите в капката: един - близо до пипетата (етап 3); няколко - на случайни места около центъра на капката,
// не върху пипетата и не един върху друг; всеки със започващата ориентация (orientStart)
function placeCells(n, d = S) {
  let cells;
  if (n === 1 && d.placeNear) {
    const r = START_DIST[0] + rnd() * (START_DIST[1] - START_DIST[0]);
    const a = (d.side < 0 ? 0 : Math.PI) + (rnd() * 2 - 1) * START_ANG * Math.PI / 180;
    cells = [makeCell([d.pip[0] + r * Math.cos(a), d.pip[1] + r * Math.sin(a)], 900)];
  } else {
    const pts = [], tx = tipX(d), [cx, cy] = d.dish;
    for (let k = 0; k < 20000 && pts.length < n; k++) {
      const r = PLACE_R * Math.sqrt(rnd()), a = rnd() * 2 * Math.PI;
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      if (Math.hypot(x - d.pip[0], y - d.pip[1]) < ZONA_OUT * 2.4) continue;   // не точно на върха
      const beyond = d.side < 0 ? x <= tx : x >= tx, py = d.pip[1];
      const bx = beyond ? x : tx, by = Math.max(py - HOLD_R(), Math.min(y, py + HOLD_R()));
      if ((beyond && Math.abs(y - py) < HOLD_R()) || Math.hypot(x - bx, y - by) < ZONA_OUT + 10) continue; // не върху пипетата
      if (pts.some(p => Math.hypot(x - p[0], y - p[1]) < 2 * ZONA_OUT + MIN_GAP)) continue;
      pts.push([x, y]);
    }
    cells = pts.map(p => makeCell(p, n > 3 ? 520 : 900));
  }
  for (const c of cells) orientStart(c);
  return cells;
}
// блюдото (капката) и свободните клетки се движат заедно; хванатата остава на пипетата
function moveDish(dx, dy, d = S) {
  const nd = [d.dish[0] + dx, d.dish[1] + dy];
  if (d.dishOk && !d.dishOk(nd)) return;
  d.dish = nd;
  for (const c of d.cells) if (!c.held) { c.pos[0] += dx; c.pos[1] += dy; }
  resolveCollisions(d);
}

function injContact(c, od = S) {
  const dz = cellH(c) - od.zi, dx = od.inj[0] - c.pos[0], dy = od.inj[1] - c.pos[1];
  return { dx, dy, dz, d: Math.hypot(dx, dy, dz) };
}

function rollStep(od = S) {
  // върхът на инжекционната пипета докосва ооцита и се плъзга по повърхността му -> ооцитът се търкаля
  if (!injOn()) { markInj(od); return; }
  const v = [od.inj[0] - od.injPrev[0], od.inj[1] - od.injPrev[1], hToZ(od.zi) - hToZ(od.injPrev[2])];
  markInj(od);
  const moved = Math.hypot(v[0], v[1], v[2]);
  for (const c of od.cells) {
    const k = injContact(c, od);
    if (k.d > ZONA_OUT + INJ_TIP_R + 2 || k.d < 1e-6) continue;       // 2 µm: върхът е „опрян“
    const n = [k.dx / k.d, k.dy / k.d, k.dz / k.d];
    const [vt, vn] = tangent(v, n);
    const vtl = Math.hypot(vt[0], vt[1], vt[2]);
    if (vn > 0.5 * vtl) continue;                  // върхът се отдръпва: клетката не се върти и не го следва (4.9)
    if (moved > 0 && vtl > 0.05) {
      if (c.held) { warnHeld(); continue; }
      const pushing = vn < -0.3 * vtl;            // бута ооцита (не се плъзга по него): основно се мести, малко се върти
      rotateCell(c, cross3(n, vt),
                 (ROLL3 ? INJ_ROLL * (pushing ? 0.3 : 1) : CLOCK_ROLL * (pushing ? 0.8 : 1)) * vtl / ZONA_OUT);
      startNow();
      // върхът леко притиска ооцита, докато се плъзга: контактът се запазва (ооцитът следва върха настрани)
      if (vn < 0) {                                // само докато върхът натиска клетката (4.9: не залепва)
        const k2 = injContact(c, od), d0 = ZONA_OUT + INJ_TIP_R, rxy = Math.hypot(k2.dx, k2.dy);
        if (k2.d > d0 && rxy > 1e-6) {
          const want = Math.sqrt(Math.max(0, d0 * d0 - k2.dz * k2.dz));   // нужно хоризонтално разстояние
          const shift = Math.min(rxy - want, vtl);
          if (shift > 0) { c.pos[0] += k2.dx / rxy * shift; c.pos[1] += k2.dy / rxy * shift; }
        }
      }
    }
  }
}

function pushFromInj(c, od = S) {
  // ооцитът не минава през инжекционната игла: върхът и тръбата зад него (по-дебела назад), в 3D -
  // ако иглата е над или под клетката, минава свободно; иначе я бута настрани, а при нов удар клетката отскача леко (4.9)
  if (!injOn()) return;
  const sd = injSide(), L = Math.max(0, (c.pos[0] - od.inj[0]) * sd);           // L > 0: клетката е откъм тръбата
  const px = od.inj[0] + sd * L, py = od.inj[1];
  const R = ZONA_OUT + Math.min(NEEDLE.MAX_R, INJ_TIP_R + NEEDLE.TAPER * L), dz = cellH(c) - od.zi;
  if (Math.abs(dz) >= R) { c.touch = false; return; }
  const rh = Math.sqrt(R * R - dz * dz);
  let dx = c.pos[0] - px, dy = c.pos[1] - py, d = Math.hypot(dx, dy);
  if (d >= rh) { if (d > rh + 3) c.touch = false; return; }
  if (d < 1e-6) {                                     // точно по оста: бута се по посоката на движението на иглата
    const mv = od.injVel || [0, 0];
    if (L > 0) { dx = 0; dy = mv[1] < 0 ? -1 : 1; } else { dx = -sd; dy = 0; }
    d = 1;
  }
  const nx = dx / d, ny = dy / d;
  if (!c.touch) {                                     // нов допир: лек отскок според скоростта на удара
    const mv = od.injVel || [0, 0], vin = Math.max(0, mv[0] * nx + mv[1] * ny), b = Math.min(BOUNCE_MAX, BOUNCE_K * vin);
    if (!c.v) c.v = [0, 0];
    c.v[0] += nx * b; c.v[1] += ny * b;
    c.touch = true;
  }
  c.pos[0] = px + nx * rh; c.pos[1] = py + ny * rh;
}

function cellMotion(dt, od = S) {
  // отскокът затихва (триене в средата); пусната вдигната клетка бавно пада към дъното (4.9)
  const f = Math.exp(-BOUNCE_DAMP * dt);
  for (const c of od.cells) {
    if (c.held) { c.v = [0, 0]; continue; }
    if (c.v && (c.v[0] || c.v[1])) {
      c.pos[0] += c.v[0] * dt; c.pos[1] += c.v[1] * dt;
      c.v[0] *= f; c.v[1] *= f; if (Math.hypot(c.v[0], c.v[1]) < 0.5) c.v = [0, 0];
    }
    if (cellH(c) > Z2_EQ) c.h = Math.max(Z2_EQ, cellH(c) - SINK_SPEED * dt);
  }
}

function pushFromPipette(c, od = S) {
  const tx = tipX(od), p = c.pos, py = od.pip[1];
  const beyond = od.side < 0 ? p[0] <= tx : p[0] >= tx;
  const bx = beyond ? p[0] : tx, by = Math.max(py - HOLD_R(), Math.min(p[1], py + HOLD_R()));
  if (beyond && Math.abs(p[1] - py) < HOLD_R()) { p[0] = tx - od.side * ZONA_OUT; return; }
  let dx = p[0] - bx, dy = p[1] - by, d = Math.hypot(dx, dy);
  if (d < ZONA_OUT) {
    if (d < 1e-6) { dx = -od.side; dy = 0; d = 1; }
    p[0] = bx + dx / d * ZONA_OUT; p[1] = by + dy / d * ZONA_OUT;
  }
}

// 14.12 (Тихомир): ооцитът може да излезе от капката (бутнат с иглата или хванат с пипетата) - голямо нарушение:
// всички точки за упражнението/изпита (етапи 3 и 5)
function keepInDrop(c, od = S) {
  const rd = Math.hypot(c.pos[0] - od.dish[0], c.pos[1] - od.dish[1]);
  if (rd > DROP_R && !c.outDrop) { c.outDrop = true; dropOut2(od); }
  else if (rd < DROP_R - 10) c.outDrop = false;             // 4.10.1: върнат в капката - при ново излизане пак съобщение
}

function resolveCollisions(od = S) {
  for (let it = 0; it < 3; it++) {
    for (const c of od.cells) if (!c.held) { pushFromPipette(c, od); pushFromInj(c, od); keepInDrop(c, od); }
    for (let i = 0; i < od.cells.length; i++) for (let j = i + 1; j < od.cells.length; j++) {
      const a = od.cells[i], b = od.cells[j];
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

function rollOnBottom(od = S) {
  // ооцитът лежи на дъното: когато се премести спрямо блюдото (побутнат, притеглен), триенето го търкаля
  for (const c of od.cells) {
    const rel = [c.pos[0] - od.dish[0], c.pos[1] - od.dish[1]];
    if (c.rel && !c.held) {
      const dx = rel[0] - c.rel[0], dy = rel[1] - c.rel[1], d = Math.hypot(dx, dy);
      if (d > 1e-4) rotateCell(c, [dy, -dx, 0], ROLL2 * d / ZONA_OUT);
    }
    c.rel = rel;
  }
}

// 14.12 (Тихомир): ооцитът излезе от капката - голямо нарушение (етапи 3 и 5)
function dropOut2(d = S) {
  penalize(d.pen, "out_of_drop");
  if (bigError([T("Ооцитът излезе от капката!")])) return;
  say([T("Ооцитът излезе от капката!"), T("Това е голямо нарушение: всички точки се губят.")], "err", 3600);
}

/* ---------------- holding пипетата: смукане и хващане (етапи 3 и 5) */
function suctionStep(dt, d = S, broken = false) {
  if (!d.suction || broken) { for (const c of d.cells) c.held = false; return; }   // счупената не държи
  const h = heldCell(d);
  if (h) { h.pos = [...d.pip]; h.h = Math.max(Z2_EQ, d.z); return; }       // клетката следва пипетата и по височина (4.9)
  const [best, bd] = nearestCell(d);
  if (!best) return;
  if (bd >= CAPTURE) { if (bd < CAPTURE * 5) farHint2(bd); return; }      // смукането хваща само отблизо
  if (best.done) { if (every("cap", 3000)) say([T`Този ооцит вече е готов (клетка ${best.doneIndex}).`, T("Пусни смукането и хвани друг.")], "warn", 2600); return; }
  if (!zOk2(d)) { zHint2(d); return; }                    // пипетата не е на височината на клетката
  if (injOn() && Math.hypot(d.inj[0] - d.pip[0], d.inj[1] - d.pip[1]) < ZONA_OUT + 10) {    // иглата е там, където ще дойде ооцитът
    if (every("cap", 3000)) say([T("Иглата пречи: отдръпни я встрани от ооцита и тогава го хвани.")], "warn", 2600);
    return;
  }
  if (bd < 1.5) {
    best.held = true; best.pos = [...d.pip]; best.h = Math.max(Z2_EQ, d.z); best.v = [0, 0]; d.omega = [0, 0, 0];
    if (d.onHold) d.onHold(best);
    return;
  }
  const v = Math.min(SUCTION_SPEED * dt, bd);
  best.pos[0] -= (best.pos[0] - d.pip[0]) / bd * v; best.pos[1] -= (best.pos[1] - d.pip[1]) / bd * v;
}
// пускане: ооцитът остава в капката там, където е
function release(d = S) { d.suction = false; for (const c of d.cells) c.held = false; if (d.onRelease) d.onRelease(); }
// holding пипетата на ново място (вече в кадъра); хванатата клетка я следва; извън капката - нарушение
function setPip(p, d = S) {
  d.pip = p;
  const h = heldCell(d); if (h) { h.pos = [...p]; keepInDrop(h, d); }
  resolveCollisions(d);
}
// един кадър на капката: търкаляне от иглата (ip - къде беше иглата в началото на кадъра), смукане, отскок, сблъсъци,
// търкаляне по дъното; broken - holding пипетата е счупена
function dropStep(dt, d, ip, broken) {
  rollStep(d);
  d.injVel = dt > 0 ? [(d.inj[0] - ip[0]) / dt, (d.inj[1] - ip[1]) / dt] : [0, 0];
  suctionStep(dt, d, broken); cellMotion(dt, d); resolveCollisions(d); rollOnBottom(d);
}
// иглата опира свободен ооцит
const needleTouching = (d = S) => d.cells.some(c => !c.held && injContact(c, d).d < ZONA_OUT + INJ_TIP_R + 2);
// смукане вкл. / изкл.; пускането може да е забранено (етап 5: иглата е в ооцита)
function toggleSuction(d = S) {
  const g = STAGES[uiNow()];
  if (!g.accepts()) return;
  g.start();
  if (d.suction && d.canRelease && !d.canRelease()) return;
  if (d.suction) release(d); else d.suction = true;
  g.ui();
}

function farHint2(d) {
  if (every("far2", 3000)) {
    say([T`Ооцитът е на ${Math.round(d)} µm от holding пипетата.`, T("Доближи пипетата до zona: смукането хваща отблизо.")], "warn", 2600);
  }
}

function zHint2(d = S) {
  penalize(d.pen, "wrong_height");
  if (every("z2", 3000)) {
    say([d.z < Z2_EQ ? T`Пипетата е под екватора на ооцита: вдигни я (${kUp("hold")}).` : T`Пипетата е над екватора на ооцита: спусни я (${kDn("hold")}).`,
         T`Нужно е около ${Z2_EQ} µm над дъното.`], "warn", 2600);
  }
}

/* ---------------- рисуване (4.12: едно място за етапи 1, 3, 4 и 5) */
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
// контурът с вдлъбнатина (zona при натиск, фунията на мембраната): радиус r (µm), дълбочина amt около ъгъл a0, ширина width (рад);
// part - само деформираното място (за ръба)
function dentPts(cx, cy, s, r, amt, a0, width, part = false) {
  const pts = [];
  for (let i = part ? -60 : 0; i <= (part ? 60 : 240); i++) {
    const a = part ? a0 + i / 60 * width * 1.05 : i / 240 * 2 * Math.PI, d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
    const rr = r - amt * (Math.abs(d) < width ? Math.pow(1 - Math.abs(d) / width, 1.6) : 0);
    pts.push([cx + Math.cos(a) * rr * s, cy + Math.sin(a) * rr * s]);
  }
  return pts;
}
const funnelShape = f => [Math.min(f.inv, 2 * OOPL - 4), Math.min(0.9, 0.18 + f.inv / OOPL * 0.35)];   // дълбочина, ширина
function drawOocytePhoto(g, o) {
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
  const addRing = (r, amt, a0, width) => addPath(g, dentPts(cx, cy, s, r, amt, a0, width), null, true);
  const strokeDeformed = (r, amt, a0, width) => {          // контур само на деформираното място
    tracePath(g, dentPts(cx, cy, s, r, amt, a0, width, true)); g.strokeStyle = dark; g.lineWidth = edge; g.stroke();
  };
  if (o.dent && o.dent.amt > 0.3) {                                            // вдлъбнатина на zona при натиск
    g.beginPath(); addCircle(ZONA_OUT + 1.5); addRing(ZONA_OUT, o.dent.amt, o.dent.ang, 0.32); g.fillStyle = C.medium; g.fill("evenodd");
    strokeDeformed(ZONA_OUT, o.dent.amt, o.dent.ang, 0.32);
  }
  if (o.funnel && o.funnel.inv > 0.3) {                                        // фуния на мембраната около върха
    const [inv, wdt] = funnelShape(o.funnel);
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
  const ring = (r, amt, ang, width) => tracePath(g, dentPts(cx, cy, s, r, amt, ang, width), null, true);
  const round = r => { g.beginPath(); g.arc(cx, cy, r * s, 0, 2 * Math.PI); };
  if (oocPhoto) { drawOocytePhoto(g, o); return; }       // снимката; докато се зарежда - рисуваният
  if (dent) ring(ZONA_OUT, dent.amt, dent.ang, 0.32); else round(ZONA_OUT);
  g.fillStyle = C.zona; g.fill(); g.strokeStyle = C.zonaEdge; g.lineWidth = edge; g.stroke();
  if (dent) ring(ZONA_IN, dent.amt * 0.8, dent.ang, 0.36); else round(ZONA_IN);
  g.fillStyle = C.pvs; g.fill(); g.strokeStyle = C.zonaEdge; g.lineWidth = edge; g.stroke();
  const mem = () => { if (!fun) return round(OOPL); const [inv, w] = funnelShape(fun); ring(OOPL, inv, fun.ang, w); };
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

// V - изгледът: P(точка) -> екран, s - пиксели на µm, W, H, F - фокусът, obj - обективът
// номер до ооцита (етап 1 - всички, сив / зелен; етапи 3 и 5 - готовите, зелен)
function drawBadge(g, cx, cy, R, n, done) {
  const px = cx + R * 0.72, py = cy - R * 0.72;
  g.beginPath(); g.arc(px, py, 11, 0, 2 * Math.PI); g.fillStyle = done ? C.done : "rgba(40,44,48,0.75)"; g.fill();
  g.fillStyle = "#FFFFFF"; g.font = '600 13px "IBM Plex Sans", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), px, py + 0.5);
}
// тънък кръг около ооцита (избраният; този до пипетата)
function drawRing(g, cx, cy, r) { g.beginPath(); g.arc(cx, cy, r, 0, 2 * Math.PI); g.strokeStyle = C.target; g.lineWidth = 1.5; g.stroke(); }
// марките 12 и 6 около ооцита в c (на 4x са твърде малки и само пречат)
function drawClockTicks(g, V, c) {
  if (V.s < 0.5) return;
  const [cx, cy] = V.P(c), rIn = (ZONA_OUT + 3) * V.s, rOut = (ZONA_OUT + 18) * V.s;
  g.strokeStyle = C.ticks; g.fillStyle = C.ticks; g.lineWidth = 2; g.font = '600 15px "IBM Plex Sans", sans-serif'; g.textAlign = "center";
  g.beginPath(); g.moveTo(cx, cy - rIn); g.lineTo(cx, cy - rOut); g.stroke(); g.textBaseline = "bottom"; g.fillText("12", cx, cy - rOut - 3);
  g.beginPath(); g.moveTo(cx, cy + rIn); g.lineTo(cx, cy + rOut); g.stroke(); g.textBaseline = "top"; g.fillText("6", cx, cy + rOut + 3);
}
// ооцитите в капката: тялото (рязко или размазано според височината спрямо фокуса), номерата на готовите, кръг около
// този до пипетата (target); arrows - стрелки по ръба към тези извън кадъра; skip - кой не се рисува тук (хванатият в етап 5)
function drawCells(g, V, cells, { target = null, arrows = false, skip = null } = {}) {
  const R = ZONA_OUT * V.s, arrowsTo = [];
  for (const c of cells) {
    if (c === skip) continue;
    const [cx, cy] = V.P(c.pos);
    if (arrows && !(cx > 10 && cx < V.W - 10 && cy > 10 && cy < V.H - 10)) arrowsTo.push([cx, cy, c.done]);   // центърът е извън кадъра
    if (cx < -R || cy < -R || cx > V.W + R || cy > V.H + R) continue;
    drawOocyteBody(g, { cx, cy, s: V.s, M: c.M, granules: c.granules, focus: V.F - (cellH(c) - Z2_EQ), obj: V.obj, pbHint: GAME.practice && !c.done });
    if (c.done) drawBadge(g, cx, cy, R, c.doneIndex, true);
    if (c === target && !c.held) drawRing(g, cx, cy, R + 6 * V.s);
  }
  return arrowsTo;
}
