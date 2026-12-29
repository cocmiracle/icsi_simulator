"use strict";
/* ============================================================ ЕТАП 3: сперматозоидът */
// на 60x главата на сперматозоида е достатъчно голяма за преценка на морфологията
// 40x с допълнителен увеличител 1,5x (optovar), както при много ICSI микроскопи = общо 600x
const OBJ3 = [...OBJ, ["40x × 1,5", 3.9]];
const MAG3 = [40, 100, 200, 400, 600];        // общо увеличение с окуляр 10x
const C3 = {
  DROP_R: 450, HEAD_LEN: 4.8, HEAD_W: 3.0, MID_LEN: 4.5, TAIL_LEN: 45, TAIL_SEG: 26,
  TAIL_AMP: 4.5, WAVE_K: 2 * Math.PI / 22, WAVE_W: 2 * Math.PI * 6, SPEED: [6, 15],   // в PVP сперматозоидите са бавни
  NORMAL_SHARE: 0.6, IMMOTILE: 0.12, IMMOB_ZONE: [0.05, 0.35], CONTACT: 2.5,      // 4.8: близо до главата (по шефа)
  // по-тънка игла: връх ~7 µm, бавно изтъняване (както при иглите за ICSI)
  INJ_TIP_R: 3.5, INJ_TAPER: 0.028, INJ_MAX_R: 22, INJ_WALL: 1.0, BEVEL: 5,
  STAGE_SPEED: 90, PIP_SPEED: 60, ASP_RANGE: 15, FLOW: 35, HEAD_MIN: 5, HEAD_MAX: 80,
  // 4.11 (Тихомир, 23.12: „засмуква само ако е точно до върха“): засмукването хваща от по-далеч - до ASP_RANGE µm от
  // върха във всяка посока (беше 10) и до ASP_Z µm по височина (беше Z_MATCH = 6). rules.ini [stage2] aspiration_*
  ASP_Z: 15, ASP_CAPTURE: 3,
  // скосът на иглата: най-ниската точка на скоса е ~3 µm под центъра на върха и опира дъното първа
  // иглата започва точно над дъното (гони се оттам, притиска се със спускане до 3 µm)
  Z_START: 4, Z_MAX: 60, Z_SPEED: 40, Z_CONTACT: 3.0, BEVEL_LEN: 6, Z_ASP: 6, Z_BLUR: 30, BOTTOM_DRAG: 80,
  SPERM_MIN: 2, SPERM_MAX: 30, SPERM_DEFAULT: 14,
  // 4.8 (по описанието на шефа): поведение при ръба, видове плуване, обездвижване с рязко движение, зашеметени
  WALL_LEAVE: 0.015,                              // при ръба: колко често (1/s) се отделя от него
  SLOW_SHARE: 0.15, FAST_SHARE: 0.15, SLOW: [2, 6], FAST: [15, 24], CIRCLE_SHARE: 0.08, CIRCLE_R: 10,
  SNAP_SPEED: 35, SNAP_OK: 0.9, MIN_ANGLE: 45, STUN_SHARE: 0.2, STUN_SPEED: 5,
  IN_SWIM: 6, IN_DRIFT: 15, EXTRA: true,             // 4.10.1: подвижен в иглата (µm/s; µm за наказание); засмукване в повече   // 27.11: по-лесно (беше 0.75 и 55°)
  SPEED_K: 0.5,                     // 27.11: в „Упражнение“ скоростите × 0.5 (по-лесно)
  EXAM_SPEED_K: 0.5,                // 06.12 (Тихомир): засега и в „Изпит“ × 0.5; 1 = истинската скорост
  SNAP_WINDOW: 1.0,
  LAND_TOL: 3.5,                    // 12.12: опашката се хваща под скосения връх (6 µm) до толкова µm встрани; [stage2] land_tol_um
  LAND_TOL1: 10,                    // ниво 1 („Упражнение“): по-широка зона; [stage2] level1_land_tol_um
  WAIT_K: 0.1,                      // „Упражнение“: сперматозоид под вдигнатия връх (зелено) плува толкова пъти по-бавно; [stage2] wait_factor
  NEEDLE_BLUR_MAX: 0.55,            // 12.12: вдигнатата игла се размазва най-много толкова (0..1) - върхът да се вижда; [stage2] needle_blur_max
  LOAD_MAX: 1,                                   // rules.ini [stage2] sperm_max: колко сперматозоида най-много в иглата
  // 4.9 (шефът, т. 8+): сперматозоидът е висок ~3 µm - иглата по-ниско го спира (плъзга се по нея), по-високо минава над него;
  // засмукване/изтласкване близо до него го мести и завърта (побутване), до NUDGE_R µm от върха, с NUDGE µm/s при върха
  SPERM_TOP: 3, NUDGE_R: 30, NUDGE: 30,
  // 12.11 (отговорите): капката е 100 µm и сперматозоидите плуват по цялата ѝ дебелина; неподвижните потъват на дъното.
  // Засмукват се, ако са на височината на върха (до Z_MATCH µm разлика); притискат се само на дъното (до Z_BOTTOM µm).
  DEPTH: 100, BOTTOM_SHARE: 0.35, SINK: 3, Z_MATCH: 6, Z_BOTTOM: 4,
};
C3.BODY_LEN = C3.HEAD_LEN / 2 + C3.MID_LEN + C3.TAIL_LEN;
const MORPH = { normal: T("нормална"), large: T("голяма глава"), small: T("малка глава"), amorphous: T("аморфна глава"), doublehead: T("двойна глава"),
  tapered: T("удължена (изтънена) глава"), double: T("двойна опашка"), coiled: T("навита опашка") };
const COL3 = { oil: "#C4C0AA", pvp: "#D2D1C6", edge: "#78766A", head: "#ECEBE2", headEdge: "#464842",
  mid: "#96968C", tail: "#5C5E58", damaged: "#78605A", target: "#2B6CB0" };

const rot2 = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const uni = (a, b) => a + Math.random() * (b - a);

const speedK3 = () => GAME.practice ? C3.SPEED_K : C3.EXAM_SPEED_K;   // [stage2] practice_ / exam_speed_factor
class Sperm {
  constructor(pos, morph, motile) {
    this.pos = pos; this.heading = uni(0, 2 * Math.PI); this.speed = uni(...C3.SPEED);
    // видове плуване: бавни, бързи, в кръг; двойна глава/опашка - бавно, в кръг или начупено
    const r = Math.random();
    if (r < C3.SLOW_SHARE) this.speed = uni(...C3.SLOW); else if (r < C3.SLOW_SHARE + C3.FAST_SHARE) this.speed = uni(...C3.FAST);
    this.swim = Math.random() < C3.CIRCLE_SHARE ? "circle" : "line"; this.spin = Math.random() < 0.5 ? -1 : 1; this.zig = uni(0.3, 0.8);
    if (morph === "double" || morph === "doublehead") { this.swim = Math.random() < 0.5 ? "circle" : "zigzag"; this.speed *= 0.5; }
    this.speed *= speedK3() * (lvl2() === 1 ? 0.6 : 1);             // [stage2] practice_speed_factor; ниво 1 - още по-бавно
    this.wall = false; this.wallDir = 1; this.pin = null; this.stunned = false; this.snapV = 0;
    this.turn = 0; this.phase = uni(0, 2 * Math.PI); this.morph = morph;
    this.wasMotile = motile; this.motile = motile; this.immobilized = false; this.damaged = false;
    this.kinkS = null; this.kinkDir = 1;
    this.inside = false; this.uHead = 0; this.dirIn = 1;          // dirIn +1: опашката е по-навътре
    // височина над дъното: неподвижните са на дъното; от подвижните част са до дъното, останалите - по цялата капка
    this.z = !motile ? 0 : Math.random() < (lvl2() === 1 ? 0.8 : C3.BOTTOM_SHARE) ? uni(0, 2) : uni(0, C3.DEPTH - 4);
    this.pitch = 0;                                                 // наклон нагоре/надолу при плуването
    this.amorph = Array.from({ length: 10 }, () => uni(0.7, 1.3));
  }
  headScale() { return { large: [1.5, 1.45], small: [0.62, 0.65], tapered: [1.35, 0.55] }[this.morph] || [1, 1]; }
  tailLen() { return C3.TAIL_LEN * (this.morph === "coiled" ? 0.55 : 1); }
  body(t, extra = 0, lateral = 0) {
    const b = [-Math.cos(this.heading), -Math.sin(this.heading)];
    const hl = C3.HEAD_LEN * this.headScale()[0];
    const neck = [this.pos[0] + b[0] * hl / 2, this.pos[1] + b[1] * hl / 2];
    const mid = [neck[0] + b[0] * C3.MID_LEN, neck[1] + b[1] * C3.MID_LEN];
    const pts = [mid], L = this.tailLen(), step = L / C3.TAIL_SEG;
    let d = b, x = mid[0], y = mid[1];
    for (let i = 1; i <= C3.TAIL_SEG; i++) {
      const s = i * step;
      if (this.morph === "coiled" && s > L * 0.35) d = rot2(d, 0.55);
      if (this.kinkS !== null && Math.abs(s - this.kinkS) < step / 2 + 1e-6) d = rot2(d, 0.6 * this.kinkDir);
      x += d[0] * step; y += d[1] * step;
      // 10.12: зашеметеният (след пречупването) слабо потрепва с опашка; обездвиженият лежи неподвижно
      const ampK = this.morph === "coiled" ? 0 : this.motile ? 1 : (this.stunned && this.immobilized) ? 0.25 : 0;
      const lat = ampK ? ampK * C3.TAIL_AMP * (s / L) * Math.sin(C3.WAVE_K * s - C3.WAVE_W * t * (this.motile ? 1 : 0.5) + this.phase + extra) : 0;
      const off = lat + lateral * s / L;
      pts.push([x - d[1] * off, y + d[0] * off]);
    }
    return { neck, pts };
  }
  tailEnd(t) { const p = this.body(t).pts; return p[p.length - 1]; }
  updateFree(dt) {
    if (!this.motile && !this.inside && !this.pin) this.z = Math.max(0, (this.z || 0) - C3.SINK * dt);   // потъва
    if (this.pin && this.motile && !this.inside) {                   // притиснат: мърда на място (06.12)
      this.heading = this.pin.h0 + 0.1 * Math.sin(T3.t * 11 + this.pos[0]); return;
    }
    if (!this.motile || this.inside || this.pin) return;              // притиснатата опашка го държи на място
    // нагоре-надолу: наклонът се мени случайно и се връща към хоризонтала; в дъното и горе се обръща
    // до дъното се задържат (плуват по повърхността, както край стената); рядко се откъсват нагоре
    const nearB = this.z < 3;
    this.pitch += (-this.pitch / (nearB ? 0.3 : 1.5)) * dt + (nearB ? 0.12 : 0.35) * Math.sqrt(dt) * gauss();
    this.pitch = Math.max(-0.5, Math.min(0.5, this.pitch));
    this.z = (this.z || 0) + Math.sin(this.pitch) * this.speed * dt;
    if (this.z < 0) { this.z = 0; this.pitch = Math.abs(this.pitch); }
    if (this.z > C3.DEPTH - 4) { this.z = C3.DEPTH - 4; this.pitch = -Math.abs(this.pitch); }
    const wrap = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    if (this.swim === "circle") this.heading += this.spin * this.speed / C3.CIRCLE_R * dt;       // кръг с радиус ~2 глави
    else if (this.swim === "zigzag") {                                                             // начупена линия
      this.zig -= dt; if (this.zig <= 0) { this.zig = uni(0.3, 0.8); this.heading += uni(0.8, 1.4) * (Math.random() < 0.5 ? -1 : 1); }
    } else {
      // завоят се мени случайно, но сам се връща към почти права линия (еднакво при 60 и 120 кадъра/с)
      this.turn += (-this.turn / 0.8) * dt + 0.55 * Math.sqrt(dt) * gauss();
      this.turn = Math.max(-0.8, Math.min(0.8, this.turn));
      this.heading += this.turn * dt;
    }
    const [x, y] = this.pos, R = C3.DROP_R - 20, r = Math.hypot(x, y), a = Math.atan2(y, x);
    if (this.swim === "line") {
      // при ръба се събират и го обхождат; рядко се отделят обратно навътре
      if (!this.wall && r > R - 60) {                // близо до ръба: завиват към него
        this.heading += Math.max(-1.5, Math.min(1.5, wrap(a - this.heading))) * dt * 1.2;
      }
      if (!this.wall && r > R) { this.wall = true; this.wallDir = Math.sin(this.heading - a) >= 0 ? 1 : -1; }
      if (this.wall) {
        const tan = a + this.wallDir * Math.PI / 2;
        this.heading += Math.max(-3, Math.min(3, wrap(tan - this.heading))) * dt * 3;
        if (Math.random() < C3.WALL_LEAVE * dt) { this.wall = false; this.heading = a + Math.PI + uni(-0.6, 0.6); }
      }
    }
    let nx = x + Math.cos(this.heading) * this.speed * dt, ny = y + Math.sin(this.heading) * this.speed * dt;
    const nr = Math.hypot(nx, ny);
    if (nr > R) { nx *= R / nr; ny *= R / nr; }                   // не излиза от капката
    this.pos = [nx, ny];
  }
}

const T3 = {
  n: C3.SPERM_DEFAULT, obj: 2, cam: [0, 0], off: [0, 0], prevTip: [0, 0],
  z: 10, mode: "pip", bottomDrag: 0, flow: 0, holdAsp: false, holdExp: false, holdDown: false, holdUp: false,
  sperm: [], t: 0, session: { t: 0, state: "ready", attempts: 0 }, results: [], paused: true,
  load: 1,                                       // колко сперматозоида се засмукват в иглата (избира обучаемият, до C3.LOAD_MAX)
};
window.T3 = T3;
const side3 = () => (S.side < 0 ? 1 : -1);          // десняк: инжекционната пипета е отдясно
const tip3 = () => [T3.cam[0] + T3.off[0], T3.cam[1] + T3.off[1]];
const axisPoint = u => { const t = tip3(); return [t[0] + side3() * u, t[1]]; };

function makeSperm(n, minGood = 4) {
  const out = [], abn = ["large", "small", "amorphous", "tapered", "double", "doublehead", "coiled"];
  const tp = tip3();
  for (let i = 0; i < n; i++) {
    let p;
    for (let k = 0; k < 200; k++) {
      const r = (C3.DROP_R - 70) * Math.sqrt(Math.random()), a = uni(0, 2 * Math.PI);
      p = [r * Math.cos(a), r * Math.sin(a)];
      if (Math.hypot(p[0] - tp[0], p[1] - tp[1]) > 90) break;
    }
    const morph = (i < minGood || Math.random() < C3.NORMAL_SHARE) ? "normal" : abn[Math.floor(Math.random() * abn.length)];
    const motile = !(i >= minGood && Math.random() < C3.IMMOTILE);      // първите minGood са годни: нормални и подвижни
    out.push(new Sperm(p, morph, motile));
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
function newDrop3() {
  T3.shard = null; T3.oilDrops = []; T3.oil = null; PIP2.reset();   // 4.10.1: нова капка - здрава игла
  T3.F = 0;                                              // фокусът: на дъното, при сперматозоидите
  T3.pen = newPen("s2");
  if (typeof pend3 !== "undefined") pend3 = [0, 0];
  $("toast3").hidden = true;
  T3.cam = [0, 0]; T3.off = [0, 0]; T3.prevTip = tip3(); T3.prevZ = T3.z;
  T3.sperm = makeSperm(T3.n, Math.max(4, T3.load)); T3.t = 0;
  T3.z = C3.Z_START; T3.flow = 0;
  T3.session = { t: 0, state: "ready", attempts: 0 };
  T3.obj = 2;
  if (rStart()) {                                         // 4.10: случаен старт - на фокус са сперматозоидите (дъното) или иглата
    T3.obj = rPick(OBJ.length); T3.z = Math.min(C3.Z_MAX, C3.Z_START + rAmt()); T3.prevZ = T3.z;
    if (rFocus()) T3.F = Math.random() < 0.5 ? 0 : T3.z;
  }
  levelUi3();
  showLastCheck("lastCheck3", null);
  stopAutoNext("s3");
  $("result3").hidden = true;
  ui3();
}
const insideList = () => T3.sperm.filter(s => s.inside).sort((a, b) => a.uHead - b.uHead);
const insideSperm = () => insideList()[0] || null;              // най-близкият до върха
const limit3 = () => lim(2) * T3.load;                           // по една минута на сперматозоид
function nearestFree(maxD = 70) {
  const tp = tip3(); let best = null, bd = maxD;
  for (const s of T3.sperm) {
    if (s.inside) continue;
    const pts = s.body(T3.t).pts;
    let d = Math.hypot(s.pos[0] - tp[0], s.pos[1] - tp[1]);
    for (let i = 0; i < pts.length; i += 4) d = Math.min(d, Math.hypot(pts[i][0] - tp[0], pts[i][1] - tp[1]));
    if (d < bd) { best = s; bd = d; }
  }
  return best;
}
let events3 = [];
// zFrom: от каква височина слиза върхът (10.12): сперматозоид под нея иглата сваля до дъното и го притиска;
// по-високо от нея - иглата е под него и не го докосва. Връща дали е докоснат сперматозоид.
function checkPress(a, b, zFrom = C3.Z_BOTTOM) {
  let touched = false;
  for (const s of T3.sperm) {
    if (s.inside || s.damaged || (s.z || 0) > Math.max(C3.Z_BOTTOM, zFrom)) continue;
    const { neck, pts } = s.body(T3.t);
    if (segDist(s.pos, a, b) < C3.CONTACT + C3.HEAD_W / 2 * s.headScale()[1] ||
        segDist(neck, a, b) < C3.CONTACT || segDist(pts[0], a, b) < C3.CONTACT) {
      s.damaged = true; s.motile = false; s.z = 0; touched = true;
      penalize(T3.pen, "damaged");
      events3.push([[T("Върхът удари главата или средната част:"), T("сперматозоидът е повреден. Избери друг.")], "err"]);
      continue;
    }
    if (s.immobilized || !s.motile || s.pin) continue;
    // 12.12: мястото, където опашката минава под скосения връх - най-близката точка, не първата в зоната
    let i = -1, md = landTol3();
    for (let j = 1; j < pts.length; j++) { const d = segDist(pts[j], a, b); if (d < md) { md = d; i = j; } }
    if (i > 0) {
      {
        touched = true;
        // иглата трябва да е почти напречно на опашката (иглата е по оста X)
        const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
        const ang = Math.acos(Math.min(1, Math.abs(dx) / Math.max(1e-6, Math.hypot(dx, dy)))) * 180 / Math.PI;
        if (ang < C3.MIN_ANGLE) { angleHint3(); continue; }
        // опашката е притисната към дъното: сперматозоидът мърда на място; пречупва се с движение напред и назад
        s.pin = { f: i / (pts.length - 1), at: [...b], h0: s.heading, dir: 0, t0: 0, bf: bendF3() }; s.snapV = 0;
        s.z = 0;                                         // иглата го е свалила до дъното
      }
    }
  }
  return touched;
}
let lastAngleHint = -1e9;
function dropStep3(b) {
  // върхът излезе от капката в маслото: грешка (отчита се веднъж за опита)
  const out = Math.hypot(b[0], b[1]) > C3.DROP_R, was = Math.hypot(T3.prevTip[0], T3.prevTip[1]) > C3.DROP_R;
  if (out && !was && !$("stage3").hidden) {
    penalize(T3.pen, "out_of_drop");
    events3.push([[T("Иглата излезе от капката в маслото!"), T("Върни я в PVP капката.")], "err"]);
  }
}
const bendF3 = () => { const b = !$("stage5").hidden ? S5.bend : T3.bend; return (b && b.f) || 0; };
// кацане до опашка, но не върху нея: подсказка (10.12)
let lastMissHint = -1e9;
function missHint3(b, zFrom) {
  let near = false;
  for (const s of T3.sperm) {
    if (s.inside || s.damaged || s.immobilized || !s.motile || (s.z || 0) > Math.max(C3.Z_BOTTOM, zFrom)) continue;
    const { pts } = s.body(T3.t);
    if (pts.some(p => Math.hypot(p[0] - b[0], p[1] - b[1]) < 15)) { near = true; break; }
  }
  const now = performance.now();
  if (near && now - lastMissHint > 2500) { lastMissHint = now; events3.push([[T("Върхът не е върху опашката."), T("Вдигни иглата, докарай върха над опашката и я спусни пак.")], "info"]); }
}
let lastSnapHint = -1e9;
function snapHint3() {
  const now = performance.now();
  if (now - lastSnapHint > 3000) { lastSnapHint = now; events3.push([[T("Само едно движение не стига."), T("Направи рязко движение напред и веднага назад (или назад и напред).")], "info"]); }
}
function angleHint3() {
  const now = performance.now();
  if (now - lastAngleHint > 3000) { lastAngleHint = now; events3.push([[T("Иглата трябва да е почти напречно на опашката."), T("Изчакай сперматозоида да се обърне или го побутни.")], "info"]); }
}
// притиснатата опашка: рязко движение на иглата назад или напред по оста ѝ я пречупва (докторът, 25.11)
function pinStep3(dt) {
  const tp = tip3(), v = side3() * (tp[0] - T3.prevTip[0]) / Math.max(dt, 1e-3);   // + напред (към върха), - назад
  const bf = bendF3();
  for (const s of T3.sperm) {
    if (!s.pin) continue;
    // плъзгането на иглата по дъното (натиск надолу) не е движение на ръката: не се брои за пречупване
    if (bf !== s.pin.bf) { s.pin.bf = bf; s.pin.at = [...tp]; s.snapV = 0; continue; }
    s.snapV = s.snapV * 0.6 + v * 0.4;
    const ax = Math.abs(tp[0] - s.pin.at[0]), ay = Math.abs(tp[1] - s.pin.at[1]);
    const away = ay > 6 || ax > 30;                       // по оста иглата може да се движи напред-назад
    const sharp = Math.abs(s.snapV) >= C3.SNAP_SPEED, sg = Math.sign(s.snapV);
    if (s.pin.dir && T3.t - s.pin.t0 > C3.SNAP_WINDOW) { s.pin.dir = 0; snapHint3(); }   // само едно движение
    let snap = false;
    if (sharp && pressed3()) {
      // 17.12 (Тихомир): в „Изпит“ - две движения (наляво и надясно), както е процедурата; в „Упражнение“ стига едно
      if ((PRACTICE_SINGLE2 && (GAME.practice || EXAM_SINGLE2)) || IMMOB_MODE2 === "slide") snap = true;   // едно рязко движение стига
      else if (!s.pin.dir) { s.pin.dir = sg; s.pin.t0 = T3.t; }
      else if (sg === -s.pin.dir) snap = true;           // второто движение - в обратна посока
    }
    if (snap) {
      const f = s.pin.f; s.pin = null;
      if (f < C3.IMMOB_ZONE[0]) {
        s.damaged = true; s.motile = false; penalize(T3.pen, "damaged");
        events3.push([[T("Твърде близо до главата:"), T("сперматозоидът е повреден. Избери друг.")], "err"]);
      } else if (f > C3.IMMOB_ZONE[1]) {
        events3.push([[T("Твърде далеч от главата: опашката не се пречупи."), T("Притисни по-близо до главата и опитай пак.")], "warn"]);
      } else if (Math.random() > C3.SNAP_OK) {
        events3.push([[T("Опашката не се пречупи – опитай пак."), T("Спусни иглата отгоре върху опашката и направи рязко движение напред и назад.")], "warn"]);
      } else {
        s.immobilized = true; s.motile = false; s.kinkS = f * s.tailLen(); s.kinkDir = Math.random() < 0.5 ? -1 : 1;
        s.stunned = Math.random() < C3.STUN_SHARE;             // понякога е само зашеметен
        events3.push([[T("Опашката е пречупена: сперматозоидът е обездвижен!"), T("Сега го засмучи с опашката напред.")], "ok"]);
      }
    } else if (!pressed3() || away) s.pin = null;              // иглата се вдигна или отмести: пуска го
  }
}
// зашеметеният сперматозоид в иглата плува към върха; засмукването го задържа; ако излезе - пак е подвижен.
// 4.10.1 (Тихомир, 20.12): и подвижният (необездвижен) плува: засмукан с опашката напред - към върха (задържа се със
// засмукване), с главата напред - навътре (връща се с изтласкване). Всеки IN_DRIFT µm без задържане - точки.
function stunStep3(dt) {
  const side = side3();
  for (const ins of insideList()) {
    const free = ins.motile && !ins.immobilized && C3.IN_SWIM > 0;
    if (!(ins.stunned && ins.dirIn > 0) && !free) continue;
    const d = ins.dirIn > 0 ? -1 : 1, v = (ins.stunned && ins.dirIn > 0 ? C3.STUN_SPEED : C3.IN_SWIM) * speedK3() * dt;
    ins.uHead = Math.min(600, ins.uHead + d * v);
    if (free) {
      if (!(T3.flow && Math.sign(T3.flow) === -d)) ins.drift = (ins.drift || 0) + v;   // не е задържан
      if (!ins.swimWarned) { ins.swimWarned = true;
        events3.push([d < 0 ? [T("Подвижният сперматозоид плува към върха и иска да излезе."), T("Засмуквай, за да го задържиш (отнемат се точки).")]
                            : [T("Подвижният сперматозоид, влязъл с главата напред, плува навътре в иглата."), T("Изтласквай, за да го върнеш (отнемат се точки).")], "warn"]); }
      if (ins.drift >= C3.IN_DRIFT) { ins.drift = 0; penalize(T3.pen, "in_needle_drift"); }
    }
    if (!free && !ins.stunWarned && ins.uHead > 0) { ins.stunWarned = true; events3.push([[T("Сперматозоидът е само зашеметен и плува към върха."), T("Засмуквай леко, за да го задържиш в иглата.")], "warn"]); }
    if (ins.uHead + C3.BODY_LEN < 0 && !(T3.flow > 0)) {   // 4.11: докато се засмуква, не излиза - течението е по-силно
      ins.inside = false; ins.pos = axisPoint(ins.uHead); ins.heading = Math.atan2(0, -side); ins.z = Math.max(0, T3.z - C3.Z_CONTACT);
      ins.stunned = false; ins.immobilized = false; ins.motile = true; ins.kinkS = null; ins.stunWarned = false;
      events3.push([free ? [T("Подвижният сперматозоид излезе от иглата и плува."), T("Обездвижи го, преди да го засмучеш.")]
                         : [T("Зашеметеният сперматозоид излезе от иглата и плува."), T("Обездвижи го отново.")], "warn"]);
    }
  }
}
const needleBroken3 = () => (!$("stage3").hidden && T3.bend && T3.bend.broken > 0) || (!$("stage5").hidden && S5.bend && S5.bend.broken > 0);
// сила на засмукване/изтласкване (11.11, тестерите): колкото по-дълго се държи клавишът, толкова по-силно - от 0.4 до 2
// за 1.5 s; твърде силно: сперматозоидът бързо минава през иглата и трудно се управлява, при изтласкване отива далеч
const FLOW_RAMP = { MIN: 0.4, MAX: 2, T: 1.5 };
function flowRamp3(dir, dt, fine) {
  if (!dir || dir !== T3.flowDir) { T3.flowHold = 0; T3.flowDir = dir; }
  else T3.flowHold = (T3.flowHold || 0) + dt;
  const k = FLOW_RAMP.MIN + (FLOW_RAMP.MAX - FLOW_RAMP.MIN) * Math.min(1, (T3.flowHold || 0) / FLOW_RAMP.T);
  T3.flowK = dir ? (fine ? Math.min(k, FLOW_RAMP.MIN) : k) : 0;
}
const flowWord3 = () => !T3.flow ? "" : T3.flowK < 0.8 ? T(" (слабо)") : T3.flowK < 1.5 ? T(" (средно)") : T(" (силно)");
// минерално олио (11.11): иглата е пълна с олио, а капките са покрити с олио. Засмукване с връх в олиото (извън капката)
// вкарва олио във върха; после засмукването в средата го отмества навътре (depth). При изтласкване олиото излиза след
// средата пред него: в капката - капки олио (по-тъмна, дебела стена, понякога няколко залепени); в ооцита - всички точки.
function tipInOil3() {
  if (!$("stage5").hidden) { const td = tipDish5(); return !inPVP5(td) && !inOoDrop5(td); }
  const b = tip3(); return Math.hypot(b[0], b[1]) > C3.DROP_R;
}
function oilStep3(v) {                                 // v: колко µm течност мина през върха (+ навътре, - навън)
  const o = T3.oil || (T3.oil = { len: 0, depth: 0, out: 0 });
  if (v > 0) {
    if (tipInOil3()) { o.len += v; o.depth = 0; }
    else if (o.len > 0) o.depth += v;
    return 0;
  }
  let e = -v;
  if (o.len <= 0) return 0;
  const d = Math.min(o.depth, e); o.depth -= d; e -= d;
  if (e <= 0) return 0;
  const out = Math.min(o.len, e); o.len -= out;
  return out;                                           // колко олио излезе от върха
}
function oilDrops3(amount, at) {
  // олиото излиза от върха като една капка, която расте, докато се изтласква; ако върхът се е преместил - нова до нея
  if (tipInOil3()) return;                              // в олиото - нищо не се вижда
  T3.oilDrops = T3.oilDrops || [];
  const ahead = [at[0] - side3() * 2, at[1]];
  let d = T3.oilDrops.length ? T3.oilDrops.at(-1) : null;
  if (!d || Math.hypot(d.pos[0] - ahead[0], d.pos[1] - ahead[1]) > d.r + 6) {
    d = { pos: [...ahead], r: 4 }; T3.oilDrops.push(d);
    if (T3.oilDrops.length > 30) T3.oilDrops.shift();
    penalize(T3.pen, "oil_drop");
    events3.push([[T("От иглата излезе минерално олио: капка олио в капката!"), T("Олио влиза, ако засмучеш с връх извън капката. Внимавай да не го вкараш в ооцита.")], "err"]);
  }
  d.r = Math.min(28, Math.cbrt(d.r ** 3 + 150 * amount));
  d.pos = [ahead[0] - side3() * d.r, ahead[1]];         // капката е пред върха и расте напред
}
function flow3(dt, fine) {
  if (needleBroken3()) return;                         // счупената игла не засмуква до смяната
  const v = C3.FLOW * (fine ? FINE : 1) * dt * (T3.flowK || 1), tp = tip3(), side = side3();
  if (T3.flow) { const out = oilStep3(T3.flow * v); if (out > 0) oilDrops3(out, tp); }
  const insList = insideList();
  if (insList.length && T3.flow) {
    for (const ins of insList) {                       // всички в иглата се движат заедно с течността
      ins.uHead += T3.flow * v;
      const uTail = ins.uHead + ins.dirIn * C3.BODY_LEN;
      if (Math.max(ins.uHead, uTail) < 0) {
        ins.inside = false; ins.z = Math.max(0, T3.z - C3.Z_CONTACT);
        ins.pos = axisPoint(ins.uHead - Math.max(0, (T3.flowK || 1) - 1) * 25);   // силно изтласкан - по-далеч (11.11)
        ins.heading = ins.dirIn > 0 ? Math.atan2(0, -side) : Math.atan2(0, side);
        events3.push([[T("Сперматозоидът е изтласкан от пипетата.")], "info"]);
      }
    }
  }
  if (T3.flow) nudge3(dt, fine);   // течението до върха мести и завърта сперматозоидите наоколо
  if (insList.length >= T3.load && !C3.EXTRA) return;  // иглата е пълна (4.10.1: по подразбиране може и в повече - с точки)
  if (T3.flow <= 0) return;
  const best = aspCandidate();
  if (!best) { heightHint3(); return; }
  const { s, end, d, te } = best, p = end === "head" ? s.pos : te;
  s.sucked = T3.t;
  if (d < C3.ASP_CAPTURE) {                            // 4.11: 3 µm (беше 1,5 - краят на биещата опашка рядко стигаше толкова близо)
    s.inside = true; s.motile = s.motile && !s.immobilized; s.drift = 0; s.swimWarned = false;
    if (insList.length >= T3.load && !s.extraPen) {     // 4.11.1 (клипа на Тихомир: „в повече (475)“): по веднъж за сперматозоид
      s.extraPen = true;
      penalize(T3.pen, "extra_sperm");
      events3.push([[T`Засмукан е сперматозоид в повече (трябват ${T3.load}).`, T("Отнемат се точки. Изтласкай излишния, ако не ти трябва.")], "warn"]);
    }
    if (end === "tail") { s.dirIn = 1; s.uHead = -C3.BODY_LEN + 1; }   // 4.11: опашката вече е 1 µm вътре
    else { s.dirIn = -1; s.uHead = 0; events3.push([[T("Влиза с главата напред: изтласкай"), T("и го засмучи откъм опашката.")], "warn"]); }
    return;
  }
  const k = Math.min(1, v / Math.max(d, 1e-6));
  s.pos = [s.pos[0] + (tp[0] - p[0]) * k, s.pos[1] + (tp[1] - p[1]) * k];
}
function nudge3(dt, fine) {
  // засмукване: към върха, изтласкване: от върха; по-силно отблизо. Краят, който е по-близо до върха, се мести повече,
  // затова сперматозоидът се и завърта - така се нагласява напречно на върха (4.9, по шефа)
  const tp = tip3(), R = C3.NUDGE_R, k = T3.flow * C3.NUDGE * (fine ? FINE : 1) * Math.min(1.5, T3.flowK || 1);
  const at = p => { const dx = tp[0] - p[0], dy = tp[1] - p[1], d = Math.hypot(dx, dy);
                    if (d >= R || d < 1e-6) return [0, 0]; const w = k * (1 - d / R) / d; return [dx * w, dy * w]; };
  for (const sp of T3.sperm) {
    if (sp.inside || sp.pin) continue;
    const hz = Math.max(0, 1 - Math.abs((sp.z || 0) - Math.max(0, T3.z - C3.Z_CONTACT)) / R);   // по височина
    if (hz <= 0) continue;
    const te = sp.tailEnd(T3.t), fh = at(sp.pos).map(v => v * hz), ft = at(te).map(v => v * hz);
    if (!fh[0] && !fh[1] && !ft[0] && !ft[1]) continue;
    const L = Math.max(1, Math.hypot(te[0] - sp.pos[0], te[1] - sp.pos[1])), b = [(te[0] - sp.pos[0]) / L, (te[1] - sp.pos[1]) / L];
    const mv = [(fh[0] + ft[0]) / 2, (fh[1] + ft[1]) / 2], dl = [ft[0] - fh[0], ft[1] - fh[1]];
    sp.pos = [sp.pos[0] + mv[0] * dt, sp.pos[1] + mv[1] * dt];
    sp.heading += (b[0] * dl[1] - b[1] * dl[0]) / L * dt * (sp.motile ? 0.2 : 1);   // подвижният иска да следва пътя си
  }
}
// кой сперматозоид ще влезе при засмукване: краят му е при върха; обездвиженият е с предимство
function aspCandidate() {
  const tp = tip3(); let best = null;
  for (const s of T3.sperm) {
    if (s.inside) continue;
    if (Math.abs((s.z || 0) - Math.max(0, T3.z - C3.Z_CONTACT)) > C3.ASP_Z) continue;   // на друга височина
    const hd = Math.hypot(s.pos[0] - tp[0], s.pos[1] - tp[1]);
    const te = s.tailEnd(T3.t), td = Math.hypot(te[0] - tp[0], te[1] - tp[1]);
    const [end, d] = hd <= td ? ["head", hd] : ["tail", td];
    if (d >= C3.ASP_RANGE) continue;
    const rank = d - (s.immobilized ? 100 : 0);
    if (!best || rank < best.rank) best = { s, end, d, te, rank };
  }
  return best;
}
let lastBendHint3 = -1e9;
function dragHint3() {
  const now = performance.now();
  if (now - lastBendHint3 > 3000) { lastBendHint3 = now; events3.push([[T("Върхът опря дъното и се влачи напред."), T("Ако продължиш, ще се огъне нагоре и ще се счупи: вдигни я (Q).")], "warn"]); }
}
function bendHint3() { lastBendHint3 = performance.now(); events3.push([[T("Върхът се огъва нагоре!"), T("Още натиск ще счупи иглата: вдигни я (Q).")], "warn"]); }
function breakNeedle3(st, setZ) {
  T3.shard = newShard(tip3(), side3(), 14, 2.5);       // 4.11: винаги (беше 60 %), до счупения връх
  // счупена игла: сперматозоидите в нея излизат и се губят; след малко - нова игла, вдигната над дъното
  penalize(T3.pen, "needle_broken");
  const big = brokenBig(T("Иглата се счупи от натиска в дъното."), !$("stage5").hidden ? "s5" : "t3");
  const tp = tip3();
  for (const sp of T3.sperm) if (sp.inside) { sp.inside = false; sp.pos = [tp[0] + uni(-6, 6), tp[1] + uni(-6, 6)]; }
  if (!big) events3.push([[T("Иглата се счупи от натиска в дъното!"), T("Сперматозоидите в нея са изгубени. След малко ще бъде сменена с нова.")], "err"]);
  st.onSwap = () => { setZ(20); events3.push([[T("Иглата е сменена с нова.")], "info"]); };
}
let lastHighHint = -1e9;
function heightHint3() {
  // наблизо има сперматозоид, но на друга височина: подсказка накъде (иглата и фокусът)
  const tp = tip3(), zt = Math.max(0, T3.z - C3.Z_CONTACT);
  let near = null, bd = C3.ASP_RANGE + 6;
  for (const sp of T3.sperm) {
    if (sp.inside) continue;
    const d = Math.hypot(sp.pos[0] - tp[0], sp.pos[1] - tp[1]);
    if (d < bd) { bd = d; near = sp; }
  }
  if (!near) return;
  const now = performance.now();
  if (now - lastHighHint < 3000) return;
  lastHighHint = now;
  const up = (near.z || 0) > zt;
  events3.push([[up ? T`Сперматозоидът е по-високо (около ${Math.round(near.z - zt)} µm над върха).` : T`Сперматозоидът е по-ниско (около ${Math.round(zt - near.z)} µm под върха).`,
                 up ? T("Вдигни иглата (Q) и фокуса (X).") : T("Спусни иглата (E) и фокуса (Z).")], "info"]);
}
function tipHighHint() {
  const now = performance.now();
  if (now - lastHighHint > 3000) { lastHighHint = now; events3.push([[T("Върхът е високо над дъното: засмукването"), T("не стига до сперматозоида. Спусни го (E).")], "warn"]); }
}
function evaluate3() {
  const list = insideList(), need = T3.load;
  if (!list.length) return { ok: false, problems: [need > 1 ? T`В пипетата няма сперматозоиди: засмучи ${need}.` : T("В пипетата няма сперматозоид: засмучи го.")], s: null, list };
  if (need > 1) {
    const p = [];
    list.forEach((sp, i) => {
      const one = spermProblems(sp, i === 0);
      if (one.length) p.push(T`Сперматозоид ${i + 1}${i === 0 ? T(" (до върха)") : ""}: ${one.join(" ")}`);
    });
    if (list.length < need) p.push(T`В пипетата са ${list.length} от ${need}: засмучи още ${need - list.length}.`);
    return { ok: p.length === 0, problems: p, s: list[0], list };
  }
  const s = list[0], p = [];
  const state = s.damaged ? T("повреден") : s.immobilized ? T("обездвижен") : s.wasMotile ? T("подвижен") : T("неподвижен от начало");
  const what = T`В пипетата: сперматозоид с ${s.morph === "normal" ? T("нормална морфология") : MORPH[s.morph]}, ${state}.`;
  if (s.morph !== "normal") p.push(T`Морфологията не е нормална (${MORPH[s.morph]}): изтласкай и избери друг.`);
  if (!s.wasMotile) p.push(T("Сперматозоидът е бил неподвижен от начало (вероятно нежизнеспособен)."));
  if (s.damaged) p.push(T("Сперматозоидът е повреден (притисната глава или средна част)."));
  else if (s.wasMotile && !s.immobilized) p.push(T("Не е обездвижен: спусни върха отгоре върху опашката (напречно, близо до главата) и направи рязко движение напред и назад."));
  if (s.dirIn < 0) p.push(T("Влязъл е с главата напред: трябва с опашката напред."));
  else if (s.uHead < C3.HEAD_MIN) p.push(T("Главата е още на върха: засмучи още малко."));
  else if (s.uHead > C3.HEAD_MAX) p.push(T`Твърде навътре (${s.uHead.toFixed(0)} µm): изтласкай малко.`);
  if (p.length) p.unshift(what);
  return { ok: p.length === 0, problems: p, s, list };
}
function spermProblems(s, first) {
  // кратко за един сперматозоид, когато в иглата са няколко
  const p = [];
  if (s.morph !== "normal") p.push(T`морфологията не е нормална (${MORPH[s.morph]}).`);
  if (!s.wasMotile) p.push(T("бил е неподвижен от начало."));
  if (s.damaged) p.push(T("повреден е."));
  else if (s.wasMotile && !s.immobilized) p.push(T("не е обездвижен."));
  if (s.dirIn < 0) p.push(T("влязъл е с главата напред."));
  else if (first && s.uHead < C3.HEAD_MIN) p.push(T("главата е още на върха: засмучи още малко."));
  else if (first && s.uHead > C3.HEAD_MAX) p.push(T`твърде навътре (${s.uHead.toFixed(0)} µm).`);
  return p;
}

/* ---------------- вход */
const cv3 = $("cv3"); let ctx3 = cv3.getContext("2d");      // етап 5 рисува сперматозоидите в своята картина
let W3 = 0, H3 = 0;
const fov3 = () => Math.min(W3, H3) * 0.47;
const scale3 = () => OBJ3[T3.obj][1] * (W3 / FIELD_REF);          // правоъгълен кадър, като в етап 3
const w2s3 = (x, y) => [W3 / 2 + (x - T3.cam[0]) * scale3(), H3 / 2 + (y - T3.cam[1]) * scale3()];
const accepts3 = () => !T3.paused && (T3.session.state === "ready" || T3.session.state === "running");
const start3 = () => { if (T3.session.state === "ready") T3.session.state = "running"; };
const pressed3 = () => T3.z <= C3.Z_CONTACT;      // долният ръб на скоса опира дъното
// иглата на етап 2 (общ клас Needle, 4.11): опира дъното при Z_CONTACT; показанието е височината на върха
const PIP2 = new Needle({ o: () => T3, zKey: "z", bendKey: "bend", label: v => T`Връх на иглата: ${v}`, floor: () => C3.Z_CONTACT, below: 0.01, zMax: () => C3.Z_MAX });
function movePip3(dx, dy) {                       // джойстикът мести пипетата в зрителното поле
  let [ox, oy] = clampView(T3.off[0] + dx, T3.off[1] + dy, scale3(), W3, H3);
  if (Math.hypot(T3.cam[0] + ox, T3.cam[1] + oy) <= C3.DROP_R + 160) T3.off = [ox, oy];      // може да излезе в маслото
}
function pipOuter(d) { return needleOuter(d); }                 // размерите на общата игла
function underPipette(p) {                         // точката е под тялото на пипетата
  const [tx, ty] = tip3(), d = side3() * (p[0] - tx);
  return d >= -1 && Math.abs(p[1] - ty) <= pipOuter(Math.max(0, d)) + 1.5;
}
function needleHits3(sp) {                          // иглата е на височината на сперматозоида (12.11: и над дъното)
  const d = Math.max(0, side3() * (sp.pos[0] - tip3()[0])), r = pipOuter(d);
  const zc = Math.max(0, T3.z - C3.Z_CONTACT) + r;       // оста на иглата над дъното
  return Math.abs(zc - ((sp.z || 0) + C3.SPERM_TOP / 2)) < r + C3.SPERM_TOP / 2;
}
function moveDish3(dx, dy) {           // блюдото надясно = изгледът (и върхът) наляво в блюдото
  const nc = [T3.cam[0] - dx, T3.cam[1] - dy];
  if (Math.hypot(nc[0] + T3.off[0], nc[1] + T3.off[1]) <= C3.DROP_R + 160) T3.cam = nc;
}
function setObj3(i) { setObjective(STAGES.t3, i); }

const ptr3 = new Map(); let drag3 = null, pinch3 = null;
let pend3 = [0, 0];
function pickAt3(x, y) {
  // иглата има предимство; всичко останало мести блюдото
  const s = scale3(), wx = T3.cam[0] + (x - W3 / 2) / s, wy = T3.cam[1] + (y - H3 / 2) / s, grab = 12 / s;
  const [tx, ty] = tip3(), along = (wx - tx) * side3();
  return along > -grab && Math.abs(wy - ty) <= pipOuter(Math.max(0, along)) + grab ? "pip" : "dish";
}
function applyPending3(dt) {
  const len = Math.hypot(pend3[0], pend3[1]);
  if (len < 1e-3) return;
  const step = Math.min(len, PIP_DRAG_MAX * dt), mx = pend3[0] / len * step, my = pend3[1] / len * step, before = [...T3.off];
  movePip3(mx, my);
  pend3 = T3.off[0] === before[0] && T3.off[1] === before[1] ? [0, 0] : [pend3[0] - mx, pend3[1] - my];
}
cv3.addEventListener("pointerdown", e => {
  if (!accepts3()) return;
  cv3.setPointerCapture(e.pointerId);
  const r = cv3.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  ptr3.set(e.pointerId, [x, y]);
  if (ptr3.size === 2) { const [a, b] = [...ptr3.values()]; pinch3 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; drag3 = null; return; }
  drag3 = { x, y, x0: x, y0: y, t0: performance.now() }; setMode3(pickAt3(x, y));   // хванатото става активно
  cv3.classList.add("dragging"); cv3.style.cursor = T3.mode === "pip" ? "grabbing" : "move";
});
cv3.addEventListener("pointermove", e => {
  if (!ptr3.has(e.pointerId)) {
    if (e.pointerType === "mouse") { const r0 = cv3.getBoundingClientRect(); cv3.style.cursor = pickAt3(e.clientX - r0.left, e.clientY - r0.top) === "pip" ? "grab" : "move"; }
    return;
  }
  const r = cv3.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  ptr3.set(e.pointerId, [x, y]);
  if (pinch3 && ptr3.size >= 2) {
    const [a, b] = [...ptr3.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (d > pinch3.d * 1.3) { setObj3(T3.obj + 1); pinch3.d = d; } else if (d < pinch3.d / 1.3) { setObj3(T3.obj - 1); pinch3.d = d; }
    return;
  }
  if (!drag3) return;
  const dx = x - drag3.x, dy = y - drag3.y;
  if (dx || dy) { start3(); const s = scale3(); if (T3.mode === "pip") { pend3[0] += dx / s; pend3[1] += dy / s; } else moveDish3(dx / s, dy / s); }
  drag3.x = x; drag3.y = y;
});
function end3(e) {
  // 12.12: „Упражнение“ - кратко щракване (без влачене) докарва върха на иглата до това място (височината остава)
  if (drag3 && e.type === "pointerup" && (GAME.practice || lvl2() === 1) && CLICK_AIM2 && accepts3() && ptr3.size === 1
      && Math.hypot(drag3.x - drag3.x0, drag3.y - drag3.y0) < 5 && performance.now() - drag3.t0 < 350) {
    const s = scale3(), wx = T3.cam[0] + (drag3.x0 - W3 / 2) / s, wy = T3.cam[1] + (drag3.y0 - H3 / 2) / s, tp = tip3();
    start3(); pend3 = [wx - tp[0], wy - tp[1]];
  }
  ptr3.delete(e.pointerId); if (ptr3.size < 2) pinch3 = null; if (!ptr3.size) { drag3 = null; cv3.classList.remove("dragging"); }
}
cv3.addEventListener("pointerup", end3); cv3.addEventListener("pointercancel", end3);
let wheel3 = 0;
cv3.addEventListener("wheel", e => {
  if (!e.ctrlKey) return;                          // само щипването сменя обектива
  e.preventDefault(); wheel3 += e.deltaY; const step = 25;
  while (wheel3 <= -step) { setObj3(T3.obj + 1); wheel3 += step; }
  while (wheel3 >= step) { setObj3(T3.obj - 1); wheel3 -= step; }
}, { passive: false });

const keys3 = new Set();
document.addEventListener("keydown", e => {
  if ($("stage3").hidden) return;
  const k = keyOf(e);
  if (!$("help3").hidden) { if (k === "h" || k === "escape") { S3close(); e.preventDefault(); } return; }
  if ([" ", "enter", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  keys3.add(k);
  if (e.repeat) return;
  if (k === "h") S3open();
  else if (["1", "2", "3", "4", "5"].includes(k)) setObj3(+k - 1);
  else if (k === "r") newDrop3();
  else if (k === "m") toggleHand3();
  else if (k === "enter") { if (!$("result3").hidden) newDrop3(); else check3(); }
});
document.addEventListener("keyup", e => keys3.delete(keyOf(e)));
window.addEventListener("blur", () => { keys3.clear(); T3.holdAsp = T3.holdExp = T3.holdDown = T3.holdUp = false; });

function holdButton(el, prop) {
  const on = e => { if (!accepts3()) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
                    T3[prop] = true; start3(); el.classList.add("on"); };
  const off = () => { T3[prop] = false; el.classList.remove("on"); };
  el.addEventListener("pointerdown", on);
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => el.addEventListener(ev, off));
}
holdButton($("btnAsp3"), "holdAsp");
holdButton($("btnExp3"), "holdExp");
holdButton($("btnDown3"), "holdDown");
holdButton($("btnUp3"), "holdUp");
function setMode3(m) {
  T3.mode = m;
  $("mode3Pip").setAttribute("aria-pressed", m === "pip");
  $("mode3Dish").setAttribute("aria-pressed", m === "dish");
}
$("mode3Pip").onclick = () => setMode3("pip");
$("mode3Dish").onclick = () => setMode3("dish");

function toggleHand3() {
  if (T3.session.state === "running") {
    toast3([T("Смяната на ръката започва ново упражнение."), T("Натисни „Нова капка“ и тогава я смени.")], "info", 2600);
    return;
  }
  S.side = -S.side;
  document.querySelectorAll("#pickHand .btn").forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === S.side));
  newDrop3(); where3();
  toast3([side3() > 0 ? T("Десняк: инжекционната пипета е отдясно.") : T("Левак: инжекционната пипета е отляво.")], "info", 1800);
}
function check3() {
  if (!accepts3()) return;
  start3();
  T3.session.attempts++;
  const ev = evaluate3();
  if (!ev.ok) {
    penalize(T3.pen, "failed_check");
    for (const sp of ev.list || []) {
      if (sp.morph !== "normal") penalize(T3.pen, "bad_morphology");
      if (!sp.wasMotile) penalize(T3.pen, "immotile");
      if (sp.dirIn < 0) penalize(T3.pen, "head_first");
    }
    toast3(ev.problems, "err", 4000); showLastCheck("lastCheck3", ev.problems, false); ui3(); return;
  }
  T3.session.state = "done";
  $("toast3").hidden = true;
  showLastCheck("lastCheck3", [T("Правилно!")], true);
  T3.results.push({ n: T3.results.length + 1, t: T3.session.t, ok: T3.session.t <= limit3(), done: true, practice: GAME.practice, attempts: T3.session.attempts, depth: ev.s.uHead,
                    score: penScore(T3.pen, false) });
  showResult3(true, ev.s);
  ui3();
}

/* ---------------- интерфейс */
$("obj3Minus").onclick = () => setObj3(T3.obj - 1);
$("obj3Plus").onclick = () => setObj3(T3.obj + 1);
$("btnCheck3").onclick = check3;
$("btnNew3").onclick = newDrop3;
$("res3Next").onclick = newDrop3;
$("btnHand3").onclick = toggleHand3;
function levelUi3() {
  // 4.10: бутонът „Ниво“ е и в етап 5 (същото ниво за обездвижването)
  for (const id of ["btnLevel3", "btnLevel5"]) {
    $(id).hidden = !GAME.practice;
    $(id).textContent = LEVEL2 === 1 ? T("Ниво 1 (лесно)") : T("Ниво 2 (реалистично)");
  }
}
$("btnLevel3").onclick = () => { LEVEL2 = LEVEL2 === 1 ? 2 : 1; levelUi3(); newDrop3(); };
$("btnLevel5").onclick = () => { LEVEL2 = LEVEL2 === 1 ? 2 : 1; levelUi3(); };        // в етап 5 - без ново блюдо
$("help3Close").onclick = () => S3close();
$("help3").addEventListener("click", e => { if (e.target === $("help3")) S3close(); });
function S3open() {
  $("help3Hand").textContent = S.side < 0 ? T("Десняк: инжекционната пипета е отдясно.") : T("Левак: инжекционната пипета е отляво (огледално на десняк).");
  T3.paused = true; $("help3").hidden = false; $("help3Close").focus();
}
function S3close() { $("help3").hidden = true; T3.paused = false; }
window.S3open = S3open;
function updLoadUI() { renderCnt(); }                 // числата в менюто: виж CNT
function where3() {
  $("where").textContent = T`Етап 2: сперматозоидът (${T3.n} сперматозоида${T3.load > 1 ? T`, ${T3.load} в иглата` : ""}, ${S.side < 0 ? T("десняк") : T("левак")}${GAME.practice ? T(", упражнение") : ""})`;
  $("title3").textContent = $("where").textContent + T(" · версия 4.11.1");
}
$("rb3Menu").onclick = () => showMenu();
$("rb3Help").onclick = () => S3open();
$("startStage3").onclick = () => {
  enterFS();
  document.body.classList.add("in-stage");
  $("menu").hidden = true; $("stage").hidden = true; $("stage3").hidden = false; $("stage4").hidden = true; $("stage5").hidden = true; $("stage1").hidden = true;
  $("btnMenu").hidden = false; $("btnHelp").hidden = false;
  T3.n = CNT.s2; T3.load = CNT.s2load;
  T3.results = []; where3(); resize3(); newDrop3(); S3open();
};

let toast3Timer = 0;
function toast3(lines, kind, ms) {
  const t = $("toast3");
  t.innerHTML = lines.map(l => `<div>${l}</div>`).join("");
  t.className = "toast " + (kind === "err" ? "" : kind);
  t.hidden = false; clearTimeout(toast3Timer);
  toast3Timer = setTimeout(() => { t.hidden = true; }, ms || 3000);
}
function showResult3(ok, sp) {
  $("res3Title").textContent = ok ? T`Готово! Време: ${T3.session.t.toFixed(1)} s` : T`Времето изтече (${limit3()} s)`;
  $("res3Title").className = ok ? "ok" : "bad";
  $("res3Body").innerHTML = ok
    ? T`${GAME.practice ? "" : T`<p><b>Точки: ${penScore(T3.pen, false)} / ${SCORE.start}</b></p>`}<p>Сперматозоид: нормален, обездвижен, с опашката напред</p><p>Главата е на ${sp.uHead.toFixed(0)} µm от върха</p><p>Проверки: ${T3.session.attempts}</p>`
    : T`<p>Проверки: ${T3.session.attempts}</p>`;
  $("result3").hidden = false; $("res3Auto").hidden = true;
  if (ok) startAutoNext("s3", "res3Auto", T("Следващата капка"), newDrop3);
  $("res3Next").focus();
}
function set3(id, text, cls) { const el = $(id); el.textContent = text; el.className = cls || ""; }
function ui3() {
  if (T3.pen) renderPen(T3.pen, "errs3", "score3", T3.session.state === "expired");
  const ins = insideSperm();
  set3("w3Z", PIP2.text(pressed3() ? T(", допира") : ""), pressed3() ? "ok" : "");
  set3("w3Flow", { 1: T("засмукване"), "-1": T("изтласкване"), 0: T("няма") }[T3.flow] + flowWord3(), T3.flow ? (T3.flowK >= 1.5 ? "warn" : "on") : "");
  if (ins) {
    set3("w3In", T3.load > 1 ? T`${insideList().length} от ${T3.load}` : T("да"), insideList().length >= T3.load ? "ok" : "");
    set3("w3Immob", ins.damaged ? T("повреден") : ins.immobilized ? T("да") : T("не"), ins.immobilized && !ins.damaged ? "ok" : "bad");
    set3("w3Dir", ins.dirIn > 0 ? T("опашката") : T("главата"), ins.dirIn > 0 ? "ok" : "bad");
    set3("w3Depth", `${ins.uHead.toFixed(0)} µm`, ins.uHead >= C3.HEAD_MIN && ins.uHead <= C3.HEAD_MAX ? "ok" : "");
  } else { set3("w3In", T("няма")); set3("w3Immob", "–"); set3("w3Dir", "–"); set3("w3Depth", "–"); }
  set3("w3Obj", OBJ3[T3.obj][0]);
  set3("w3Mag", `${MAG3[T3.obj]}x`);
  set3("w3Count", String(T3.sperm.length));
  set3("w3Immobs", String(T3.sperm.filter(s => s.immobilized).length));
  set3("w3Hand", S.side < 0 ? T("десняк") : T("левак"));
  $("obj3Out").textContent = OBJ3[T3.obj][0];
  $("btnHand3").textContent = S.side < 0 ? T("Превключи на левак") : T("Превключи на десняк");
  $("btnHand3").disabled = T3.session.state === "running";
  $("btnHand3").title = T3.session.state === "running" ? T("Смяната на ръката започва ново упражнение") : "M";
  const ss = T3.session, rem = Math.max(0, limit3() - ss.t), tEl = $("timer3");
  $("timerTitle3").textContent = GAME.practice ? T("Време (упражнение)") : T("Време");
  if (ss.state === "done") { tEl.textContent = `${ss.t.toFixed(1)} s`; tEl.className = "timer done"; }
  else if (GAME.practice) { tEl.textContent = fmtT(ss.t); tEl.className = "timer " + (ss.t > limit3() ? "warn" : ""); }
  else { tEl.textContent = fmtT(rem); tEl.className = "timer " + (rem <= T_CRIT ? "crit" : rem <= T_WARN ? "warn" : ""); }
  $("tstatus3").textContent = { ready: T("Тръгва при първото действие"),
    running: GAME.practice ? T`Упражнение, без лимит. Проверки: ${ss.attempts}` : T`Тече. Проверки: ${ss.attempts}`,
    done: T("Сперматозоидът е готов"), expired: T("Времето изтече"), fatal: fatalTxt() }[ss.state];
  const list = $("results3");
  if (T3.results.length || T3.results.fatal) {
    list.innerHTML = T3.results.slice(-10).map(r =>
      T`<li class="${r.ok ? "ok" : r.practice ? "warn" : "bad"}"><span>Опит ${r.n}</span><span>${r.done ? r.t.toFixed(1) + " s" : T("изтекло")}${r.practice ? "" : T`, ${r.score} т.`}</span></li>`).join("");
    $("inTime3").textContent = avgLine(T3.results, T3.results.length) || T`Успешни до ${limit3()} s: ${T3.results.filter(r => r.ok).length} от ${T3.results.length}`;
  } else { list.innerHTML = T('<li class="empty">Още няма завършени опити</li>'); $("inTime3").textContent = ""; }
}

/* ---------------- рисуване */
function resize3() {
  const box = $("scope3").getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  W3 = Math.max(200, box.width); H3 = Math.max(200, box.height);
  cv3.width = Math.round(W3 * dpr); cv3.height = Math.round(H3 * dpr);
  ctx3.setTransform(dpr, 0, 0, dpr, 0, 0);
}
if (window.ResizeObserver) new ResizeObserver(resize3).observe($("scope3"));
window.addEventListener("resize", resize3);

function headPoly(sp, c, heading, s) {
  const [ls, ws] = sp.headScale(), a = C3.HEAD_LEN * ls / 2, b = C3.HEAD_W * ws / 2, pts = [];
  for (let i = 0; i < 14; i++) {
    const t = 2 * Math.PI * i / 14, ra = sp.morph === "amorphous" ? sp.amorph[i % 10] : 1;
    const v = rot2([a * Math.cos(t) * ra, b * Math.sin(t) * ra * (Math.cos(t) > 0 ? 0.92 : 1)], heading);
    pts.push([c[0] + v[0] * s, c[1] + v[1] * s]);
  }
  return pts;
}
function drawSperm(sp, head, heading, neck, pts, fade) {
  const s = scale3(), g = ctx3;
  g.lineCap = "round"; g.lineJoin = "round";
  g.strokeStyle = fade ? "rgba(92,94,88,0.75)" : COL3.tail; g.lineWidth = Math.max(1, 0.55 * s);
  g.beginPath(); pts.forEach((p, i) => { const q = w2s3(...p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke();
  g.strokeStyle = COL3.mid; g.lineWidth = Math.max(1, 1.0 * s);
  g.beginPath(); g.moveTo(...w2s3(...neck)); g.lineTo(...w2s3(...pts[0])); g.stroke();
  const poly = headPoly(sp, w2s3(...head), heading, s);
  g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath();
  g.fillStyle = sp.damaged ? COL3.damaged : COL3.head; g.fill();
  g.strokeStyle = COL3.headEdge; g.lineWidth = Math.max(1, 0.5 * s); g.stroke();
}
// Всеки сперматозоид е ясен или размазан според разстоянието си до фокуса (капка 100 µm). За да е бързо (филтърът blur
// е скъп за всеки поотделно), размазаните се рисуват в малко платно и се разтягат: по-малко платно - по-размазано.
const BLUR_BUF3 = [null, null];
// 10.12: къде ще кацне вдигнатият връх; зелено - под него е опашка (в зоната близо до главата, напречно); жълто -
// опашка, но далеч от главата или почти успоредна; червено - глава. Само в „Упражнение“ и с [stage2] aim_hint = yes.
function aimState3() { const r = aimCalc3(); return r ? r.st : null; }
function aimCalc3() {
  T3.aimSp = null;
  if (T3.z <= C3.Z_CONTACT + 0.3 || !(GAME.practice ? AIM_HINT2 : lvl2() === 1)) return null;
  const b = tip3(), a = bevelA3(), zt = Math.max(0, T3.z - C3.Z_CONTACT), tol = landTol3();
  let st = "none";
  for (const s of T3.sperm) {
    if (s.inside || s.damaged || (s.z || 0) > zt + 1) continue;
    const { neck, pts } = s.body(T3.t);
    if (segDist(s.pos, a, b) < C3.CONTACT + C3.HEAD_W / 2 * s.headScale()[1] || segDist(neck, a, b) < C3.CONTACT || segDist(pts[0], a, b) < C3.CONTACT) return { st: "head" };
    if (s.immobilized || !s.motile) continue;
    let i = -1, md = tol;
    for (let j = 1; j < pts.length; j++) { const d = segDist(pts[j], a, b); if (d < md) { md = d; i = j; } }
    if (i > 0) {
      const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      const ang = Math.acos(Math.min(1, Math.abs(dx) / Math.max(1e-6, Math.hypot(dx, dy)))) * 180 / Math.PI;
      const f = i / (pts.length - 1);
      if (ang >= C3.MIN_ANGLE && f >= C3.IMMOB_ZONE[0] && f <= C3.IMMOB_ZONE[1]) { T3.aimSp = s; return { st: "ok", sp: s }; }
      st = "tail";
    }
  }
  return { st };
}
function drawAim3(g, x, y, s) {
  const raised = T3.z > C3.Z_CONTACT + 0.3;
  if (raised && TIP_MARK2) {                       // 12.12: знак за върха - вижда се и когато иглата е размазана
    g.save(); g.lineWidth = 3; g.strokeStyle = "rgba(255,255,255,0.8)";
    g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.stroke();
    g.lineWidth = 1.4; g.strokeStyle = "rgba(30,30,30,0.9)"; g.stroke(); g.restore();
  }
  if (!GAME.practice || !AIM_HINT2) return;            // 14.12: ивицата - само в „Упражнение“
  const st = aimState3();
  if (!st) return;
  const col = { ok: "46,158,74", tail: "224,161,0", head: "211,58,44", none: "255,255,255" }[st];
  // зоната, в която върхът ще хване опашката: под скосения връх (от върха 6 µm назад), широка 2 × допуска
  const tol = landTol3(), bx = x + side3() * C3.BEVEL_LEN * s, w = Math.max(10, 2 * tol * s);
  g.save(); g.lineCap = "round";
  g.beginPath(); g.moveTo(x, y); g.lineTo(bx, y);
  g.lineWidth = w; g.strokeStyle = `rgba(${col},${st === "none" ? 0.12 : 0.28})`; g.stroke();
  g.lineWidth = w + 3; g.globalCompositeOperation = "destination-over"; g.strokeStyle = `rgba(${col},${st === "none" ? 0.5 : 0.9})`; g.stroke();
  g.restore();
}
function drawFreeAll3(F) {
  F = F ?? 0;
  const s = scale3(), bins = [[], [], []];
  for (const sp of T3.sperm) {
    if (sp.inside) continue;
    const dz = Math.abs((sp.z || 0) - F), px = dz * BLUR_PER_UM[T3.obj] * s;
    bins[px < 1.5 ? 0 : px < 5 ? 1 : 2].push([sp, dz]);
  }
  [[2, 6], [1, 2.5]].forEach(([b, k], i) => {               // първо най-размазаните, после средните
    if (!bins[b].length) return;
    const w = Math.max(1, Math.ceil(W3 / k)), h = Math.max(1, Math.ceil(H3 / k));
    const c = BLUR_BUF3[i] || (BLUR_BUF3[i] = document.createElement("canvas"));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
    const keep = ctx3; ctx3 = g;
    try { for (const [sp, dz] of bins[b]) { g.globalAlpha = Math.max(0.2, 1 - dz / 35); drawFree(sp); } }
    finally { ctx3 = keep; }
    ctx3.save(); ctx3.imageSmoothingEnabled = true; ctx3.drawImage(c, 0, 0, W3, H3); ctx3.restore();
  });
  for (const [sp, dz] of bins[0]) { ctx3.save(); ctx3.globalAlpha = Math.max(0.2, 1 - dz / 35); drawFree(sp); ctx3.restore(); }
}
function drawFree(sp) {
  const { neck, pts } = sp.body(T3.t);
  drawSperm(sp, sp.pos, sp.heading, neck, pts, false);
  if (sp.morph === "doublehead") {                       // втора глава, леко встрани
    const off = rot2([0.6 * C3.HEAD_LEN, 1.4 * C3.HEAD_W], sp.heading), s = scale3(), g = ctx3;
    const poly = headPoly(sp, w2s3(sp.pos[0] + off[0] * 0.5, sp.pos[1] + off[1] * 0.5), sp.heading + 0.5, s);
    g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath();
    g.fillStyle = sp.damaged ? COL3.damaged : COL3.head; g.fill(); g.strokeStyle = COL3.headEdge; g.lineWidth = Math.max(1, 0.5 * s); g.stroke();
  }
  if (sp.morph === "double") {
    const p2 = sp.body(T3.t, Math.PI, 3).pts;
    ctx3.strokeStyle = COL3.tail; ctx3.lineWidth = Math.max(1, 0.55 * scale3());
    ctx3.beginPath(); p2.forEach((p, i) => { const q = w2s3(...p); i ? ctx3.lineTo(...q) : ctx3.moveTo(...q); }); ctx3.stroke();
  }
}
function drawInside(sp) {
  const side = side3(), head = axisPoint(sp.uHead), tailDir = side * sp.dirIn;
  const heading = Math.atan2(0, -tailDir), hl = C3.HEAD_LEN * sp.headScale()[0];
  const neck = [head[0] + tailDir * hl / 2, head[1]], midEnd = [neck[0] + tailDir * C3.MID_LEN, neck[1]];
  const L = sp.tailLen(), pts = [midEnd];
  for (let i = 1; i <= C3.TAIL_SEG; i++) {
    const lat = sp.motile ? 1.2 * Math.sin(C3.WAVE_K * i * L / C3.TAIL_SEG - C3.WAVE_W * T3.t) : 0;
    pts.push([midEnd[0] + tailDir * L * i / C3.TAIL_SEG, midEnd[1] + lat]);
  }
  drawSperm(sp, head, heading, neck, pts, true);
}
function drawInsideAll3() {
  // 4.10.1 (Тихомир, 20.12): сперматозоидите в иглата са размазани колкото иглата (при Z / X и при вдигната игла)
  const list = insideList(); if (!list.length) return;
  const bl = needleBlurPVP(T3.z, T3.F, T3.obj, scale3());
  if (bl <= 0.03) { for (const ins of list) drawInside(ins); return; }
  const k = Math.max(1, bl * 14 / 1.2), w = Math.max(1, Math.ceil(W3 / k)), h = Math.max(1, Math.ceil(H3 / k));
  const c = drawInsideAll3.buf || (drawInsideAll3.buf = document.createElement("canvas"));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
  const keep = ctx3; ctx3 = g;
  try { for (const ins of list) drawInside(ins); } finally { ctx3 = keep; }
  ctx3.save(); ctx3.globalAlpha = Math.max(0, 1 - 0.85 * bl); ctx3.imageSmoothingEnabled = true; ctx3.imageSmoothingQuality = "high";
  ctx3.drawImage(c, 0, 0, w, h, 0, 0, w * k, h * k); ctx3.restore();
}
function drawPipette3() {
  // общата игла; фокусът е на дъното: колкото по-високо е върхът, толкова по-размазана е
  const [tx, ty] = w2s3(...tip3());
  drawNeedle(ctx3, { tx, ty, sd: side3(), s: scale3(), blur: needleBlurPVP(T3.z, T3.F, T3.obj, scale3()), W: W3, pressedDot: pressed3(), ...needleLook(T3.bend) });
}
function draw3() {
  const g = ctx3, s = scale3();
  g.fillStyle = COL3.oil; g.fillRect(0, 0, W3, H3);
  const [dx, dy] = w2s3(0, 0);
  g.beginPath(); g.arc(dx, dy, C3.DROP_R * s, 0, 2 * Math.PI); g.fillStyle = COL3.pvp; g.fill();
  g.lineWidth = Math.max(2, 3 * s); g.strokeStyle = COL3.edge; g.stroke();
  for (const od of T3.oilDrops || []) {             // капки минерално олио: по-тъмна и по-дебела стена (11.11)
    const [ox, oy] = w2s3(...od.pos), R = od.r * s;
    g.beginPath(); g.arc(ox, oy, R, 0, 2 * Math.PI); g.fillStyle = "rgba(232,228,205,0.55)"; g.fill();
    g.lineWidth = Math.max(2, 0.18 * R); g.strokeStyle = "rgba(55,55,48,0.75)"; g.stroke();
    g.beginPath(); g.arc(ox - R * 0.3, oy - R * 0.3, R * 0.18, 0, 2 * Math.PI); g.fillStyle = "rgba(255,255,255,0.5)"; g.fill();
  }
  if (T3.shard) { const [px, py] = w2s3(...T3.shard.pos); drawShard(g, px, py, T3.shard, s, Math.min(1, Math.abs(T3.F ?? 0) / 30)); }   // на дъното
  const high = T3.z > 3;
  if (high) drawPipette3();                         // размазаната пипета е „зад“ фокусираните сперматозоиди
  drawFreeAll3(T3.F);
  const cand = insideList().length < T3.load || C3.EXTRA ? aspCandidate() : null;
  const near = cand ? cand.s : nearestFree();
  if (near) {
    const c = w2s3(...near.pos); g.beginPath(); g.arc(c[0], c[1], Math.max(10, 9 * s), 0, 2 * Math.PI);
    g.strokeStyle = cand ? "#2E7D3E" : COL3.target; g.lineWidth = cand ? 2.5 : 1.5; g.stroke();   // зелено: този ще се засмуче
  }
  if (!high) drawPipette3();
  drawInsideAll3();
  { const [ax, ay] = w2s3(...tip3()); drawAim3(g, ax, ay, s); }
  // кадър на камерата: леко потъмняване към ъглите
  const cx = W3 / 2, cy = H3 / 2, R = Math.hypot(W3, H3) / 2;
  const grad = g.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
  grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,0.07)");
  g.fillStyle = grad; g.fillRect(0, 0, W3, H3);
  // мащабна скала
  const tgt = Math.max(70, W3 * 0.12); let L = 10;
  for (const o of [10, 20, 50, 100, 200, 500]) if (Math.abs(o * s - tgt) < Math.abs(L * s - tgt)) L = o;
  const x1 = W3 - 28 - L * s, y = H3 - 24;
  g.strokeStyle = "#1E1E1E"; g.lineWidth = 4; g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 + L * s, y); g.stroke();
  g.fillStyle = "#1E1E1E"; g.font = '500 14px "IBM Plex Sans", sans-serif'; g.textAlign = "center"; g.textBaseline = "bottom";
  g.fillText(`${L} µm`, x1 + L * s / 2, y - 5);
  hudStage(g, H3, "t3");
}

/* ---------------- цикъл */
let last3 = performance.now(), ui3Acc = 0;
function frame3(now) {
  const dt = Math.min(0.05, (now - last3) / 1000); last3 = now;
  if (!$("stage3").hidden) {
    if (!T3.paused) {
      const has = k => keys3.has(k), fine = has("shift");
      if (accepts3()) {
        applyPending3(dt);
        const k = fine ? FINE : 1;
        const px = (has("arrowright") ? 1 : 0) - (has("arrowleft") ? 1 : 0), py = (has("arrowdown") ? 1 : 0) - (has("arrowup") ? 1 : 0);
        if (px || py) { start3(); const n = Math.hypot(px, py), v = C3.PIP_SPEED * k * dt; movePip3(px / n * v, py / n * v); }
        const dx = (has("d") ? 1 : 0) - (has("a") ? 1 : 0), dy = (has("s") ? 1 : 0) - (has("w") ? 1 : 0);
        if (dx || dy) { start3(); const n = Math.hypot(dx, dy), v = C3.STAGE_SPEED * k * dt; moveDish3(dx / n * v, dy / n * v); }
        const dz = ((has("q") || T3.holdUp) ? 1 : 0) - ((has("e") || T3.holdDown) ? 1 : 0);
        if (dz) start3();
        PIP2.move(dz * C3.Z_SPEED * k * dt, dt,
                  u => { movePip3(-side3() * u, 0); if (u > 0 && !T3.bend.bend) dragHint3(); }, () => breakNeedle3(T3.bend, z => { T3.z = z; }), bendHint3);
        const asp = has(" ") || T3.holdAsp, exp = has("b") || T3.holdExp;
        T3.flow = asp && !exp ? 1 : exp && !asp ? -1 : 0;
        flowRamp3(T3.flow, dt, fine);
        if (T3.flow) start3();
      } else T3.flow = 0;
      sim3(dt, fine);
      if (events3.length) { const [lines, kind] = events3[events3.length - 1]; toast3(lines, kind); events3 = []; }
      const ss = T3.session;
      if (ss.state === "running") {
        ss.t += dt;
        if (!GAME.practice && ss.t >= limit3()) {
          ss.t = limit3(); ss.state = "expired";
          T3.results.push({ n: T3.results.length + 1, t: limit3(), ok: false, attempts: ss.attempts, score: 0 });
          showResult3(false);
        }
      }
    }
    draw3();
    ui3Acc += dt; if (ui3Acc > 0.1) { ui3(); ui3Acc = 0; }
  }
  requestAnimationFrame(frame3);
}
// една стъпка на сперматозоидите, обездвижването и засмукването (етап 2 и етап 5)
function sim3(dt, fine) {
      T3.t += dt;
      for (const sp of T3.sperm) {
        // 4.11 (Тихомир, 28.12: „не мога да засмуча жив сперматозоид“): докато го засмуква, течението е по-силно от
        // плуването - не отплува (sucked: засмукван в последните 0,15 s)
        const sucked = sp.sucked != null && T3.t - sp.sucked < 0.15;
        sp.updateFree(sucked ? 0 : (GAME.practice || lvl2() === 1) && sp === T3.aimSp ? dt * C3.WAIT_K : dt);   // „чака“ иглата (12.12; и в „Изпит“, ниво 1 - 17.12)
        // иглата е препятствие, ако долният ѝ ръб е по-ниско от сперматозоида (~3 µm): той се удря и се плъзга покрай
        // стъклото; по-високо минава под нея (на фокус е той, иглата е размазана) - 4.9, по шефа
        const descending = T3.z < (T3.prevZ ?? T3.z) - 1e-6;   // 10.12: слизащата игла не бута встрани
        if (!sp.inside && !descending && !sucked && underPipette(sp.pos) && needleHits3(sp)) {   // засмукваният влиза в отвора
          const [tx, ty] = tip3(), d = Math.max(0, side3() * (sp.pos[0] - tx)), edge = pipOuter(d) + 2;
          sp.pos = [sp.pos[0], sp.pos[1] >= ty ? ty + edge : ty - edge];
          if (sp.motile && !sp.pin) {                    // завива покрай иглата - по посоката, която е по-близо
            const ax = Math.cos(sp.heading) >= 0 ? 0 : Math.PI, w = Math.atan2(Math.sin(ax - sp.heading), Math.cos(ax - sp.heading));
            sp.heading += w * Math.min(1, 4 * dt);
          }
        }
      }
      const b = tip3();
      aimCalc3();                                              // кой сперматозоид е под вдигнатия връх
      if (pressed3() && accepts3()) {
        const sd = side3();
        // 06.12 (Тихомир): иглата слиза ОТГОРЕ върху опашката - само в мига, в който върхът стигне дъното; ако върхът
        // вече е долу и се плъзга встрани, само бута сперматозоида (на неговата височина е) - не го притиска и не го чупи
        if ((T3.prevZ ?? 99) > C3.Z_CONTACT) {
          const zFrom = Math.max(0, Math.max(T3.zTop || 0, T3.prevZ ?? 0) - C3.Z_CONTACT);   // откъде слезе върхът
          if (IMMOB_MODE2 !== "slide" && !checkPress(bevelA3(), [b[0], b[1]], zFrom)) missHint3(b, zFrom);
        }
        // [stage2] immobilize = slide: както в 4.9.1 - и плъзгане на върха по дъното през опашката я притиска
        if (IMMOB_MODE2 === "slide") checkPress([T3.prevTip[0], T3.prevTip[1]], [b[0], b[1]]);
        for (const sp of T3.sperm) if (sp.pin) T3.bottomDrag = 0;     // при рязането влаченето не се брои
        // на живо върхът не се влачи по дъното при гонене - само кратко движение при рязането
        T3.bottomDrag += Math.hypot(b[0] - T3.prevTip[0], b[1] - T3.prevTip[1]);
        if (T3.bottomDrag > C3.BOTTOM_DRAG) {
          T3.bottomDrag = 0;
          penalize(T3.pen, "bottom_drag");
          events3.push([[T("Върхът се влачи по дъното. Докато доближаваш, дръж го 2–3 µm"), T("над дъното и го спусни само за рязането (Shift + E спуска бавно).")], "warn"]);
        }
      } else T3.bottomDrag = 0;
      if (accepts3()) { pinStep3(dt); stunStep3(dt); dropStep3(b); }
      T3.prevTip = b; T3.prevZ = T3.z;
      T3.zTop = pressed3() ? 0 : Math.max(T3.zTop || 0, T3.z);   // най-високо от последното кацане (10.12)
      if (accepts3()) flow3(dt, fine);
}
requestAnimationFrame(frame3);
