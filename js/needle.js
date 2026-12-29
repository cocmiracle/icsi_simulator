"use strict";
/* ============================================================ ИГЛИТЕ (общо за етапи 2-5; отделен файл от 4.11)
   Рисуване на инжекционната игла (снимка), натиск в дъното (плъзгане, огъване, чупене), показанията на височината. */
// ОБЩА инжекционна игла за всички етапи: тънко стъкло с бавно изтъняване и скосен връх, размазана
// извън фокуса; по желание засмукана цитоплазма и сперматозоид в канала. Мери се в µm, рисува се в екранни пиксели.
const NEEDLE = { TIP_R: 3.5, TAPER: 0.011, MAX_R: 22, WALL: 1.0, BEVEL: 5 };   // изтъняване по снимката от клиниката
// спрайт от снимка на инжекционната пипета (непроменена; записана като потъмняване и отблясъци спрямо фона
// на снимката, за да легне върху фона на симулатора); върхът е вляво, 5 пиксела на µm
const NEEDLE_SPRITE = { w: 1445, h: 140, tip: [30, 70], pxPerUm: 5, EXT: 700,
  dark: IMG["needle_dark"], light: IMG["needle_light"] };
let needleLevels = null;
(function loadNeedleSprite() {
  const a = new Image(), b = new Image(); let n = 0;
  const done = () => {
    if (++n < 2) return;
    const base = img => {                                // продължение на тръбата надясно (повтаря последната колона)
      const c = document.createElement("canvas"); c.width = NEEDLE_SPRITE.w + NEEDLE_SPRITE.EXT; c.height = NEEDLE_SPRITE.h;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      g.drawImage(img, NEEDLE_SPRITE.w - 3, 0, 2, NEEDLE_SPRITE.h, NEEDLE_SPRITE.w - 1, 0, NEEDLE_SPRITE.EXT + 1, NEEDLE_SPRITE.h);
      return c;
    };
    const bd = base(a), bl = base(b);
    needleLevels = [0, 2, 4, 7, 12, 20].map(r => { const d = blurCanvas(bd, r), l = blurCanvas(bl, r); return { r, p: d.p, dark: d.c, light: l.c }; });
  };
  a.onload = done; b.onload = done; a.src = NEEDLE_SPRITE.dark; b.src = NEEDLE_SPRITE.light;
})();
function drawNeedleSprite(g, o) {
  if (!needleLevels) return false;
  const { tx, ty, sd, s } = o, k = s / NEEDLE_SPRITE.pxPerUm, need = (o.blur || 0) * 14 / Math.max(k, 0.05);
  let lvl = needleLevels[0];
  for (const L of needleLevels) if (Math.abs(L.r - need) < Math.abs(lvl.r - need)) lvl = L;
  const x0 = -(NEEDLE_SPRITE.tip[0] + lvl.p) * k, y0 = -(NEEDLE_SPRITE.tip[1] + lvl.p) * k;
  const cw = lvl.dark.width * k, ch = lvl.dark.height * k, reach = (o.W || 1000) * 1.6;
  g.save(); g.translate(tx, ty); if (sd < 0) g.scale(-1, 1);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  for (const [layer, mode] of [["dark", "multiply"], ["light", "lighter"]]) {
    g.globalCompositeOperation = mode;
    g.drawImage(lvl[layer], x0, y0, cw, ch);
    if (x0 + cw < reach) {                               // тръбата продължава до ръба на екрана
      const c = lvl[layer], sx = c.width - lvl.p - 4;
      g.drawImage(c, sx, 0, 2, c.height, x0 + cw - (lvl.p + 4) * k, y0, reach - (x0 + cw) + (lvl.p + 4) * k, ch);
    }
  }
  g.restore();
  return true;
}
// ОБЩО за етапи 2, 3 и 5 – иглата в дъното, по разстояние (11.11, по тестерите): върхът опира дъното; при още натиск
// надолу 1) се плъзга напред до SLIDE_UM µm; 2) после се огъва - на екрана се мести назад и се размазва от върха към тялото;
// 3) след още (BREAK_UM - SLIDE_UM) µm се чупи. Натискът се натрупва (и на пресекулки - позицията на манипулатора остава);
// при вдигане иглата първо се връща по същия път до мястото, откъдето е тръгнала, и чак после се вдига (и размазва).
const BEND = { SLIDE_UM: 30, BREAK_UM: 50, BACK: 0.6, SWAP_S: 2.5, HOLD_S: 0.5 };   // HOLD_S: пауза при кацане (12.12)
// st: { p (натрупан натиск, µm), f (изместване напред, µm), bend (0..1), broken (оставащи s) }
// dzUm: заповяданото вертикално движение в този кадър (µm, < 0 надолу); atBottom: върхът опира дъното.
// Връща колко от dzUm да се приложи към височината (0, докато иглата е натисната или счупена).
function bottomMove(st, dzUm, atBottom, dt, slide, onBreak, onBend) {
  if (st.broken > 0) { st.broken -= dt; if (st.broken <= 0) { st.broken = 0; st.bend = 0; if (st.onSwap) st.onSwap(); } return 0; }
  st.p = st.p || 0; st.f = st.f || 0;
  // 12.12: върхът стига дъното и спира за HOLD_S, дори клавишът да е натиснат - чак после почва да се плъзга
  if (atBottom && !st.wasBottom) st.hold = BEND.HOLD_S;
  st.wasBottom = atBottom;
  if (st.hold > 0) { st.hold -= dt; if (dzUm < 0 && atBottom) return 0; }
  let rest = dzUm;
  if (dzUm < 0 && atBottom) { st.p += -dzUm; rest = 0; }                       // натиск: натрупва се
  else if (dzUm > 0 && st.p > 0) { const r = Math.min(dzUm, st.p); st.p -= r; rest = dzUm - r; }   // вдигане: обратният път
  else return dzUm;
  if (!onBreak) st.p = Math.min(st.p, BEND.SLIDE_UM);                          // holding пипетата не се чупи
  const f = st.p <= BEND.SLIDE_UM ? st.p : BEND.SLIDE_UM - (st.p - BEND.SLIDE_UM) * BEND.BACK;
  const was = st.bend || 0;
  st.bend = st.p <= BEND.SLIDE_UM ? 0 : Math.min(1, (st.p - BEND.SLIDE_UM) / (BEND.BREAK_UM - BEND.SLIDE_UM));
  slide(f - st.f); st.f = f;
  if (!was && st.bend > 0 && onBend && dzUm < 0) onBend();
  // 4.11 (Тихомир, 23.12): когато счупването е голяма грешка, иглата остава счупена (видимо) до „Ново упражнение“;
  // иначе - нова игла след SWAP_S
  if (onBreak && st.p >= BEND.BREAK_UM) { st.p = 0; st.f = 0; st.bend = 0; st.broken = BIG.broken ? Infinity : BEND.SWAP_S; onBreak(); }
  return rest;
}
const needleLook = st => st ? { bend: st.bend || 0, broken: st.broken > 0 } : {};
// 4.10.1 (Тихомир): показанието е положението на микроманипулатора - след дъното продължава в минус (натискът)
const zCmd = (z, st) => z - ((st && st.p) || 0);
// 4.10.1 (Тихомир): фокусът и височините се виждат и върху картината, в долния ляв ъгъл
function hudZ(g, H, lines) {
  g.save(); g.font = '500 13px "IBM Plex Sans", sans-serif'; g.textAlign = "left"; g.textBaseline = "alphabetic";
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + 16, h = 18 * lines.length + 8, x = 12, y = H - 12 - h;
  g.fillStyle = "rgba(255,255,255,0.72)"; g.fillRect(x, y, w, h);
  g.fillStyle = "#1E1E1E"; lines.forEach((l, i) => g.fillText(l, x + 8, y + 18 + 18 * i));
  g.restore();
}
const zTxt = v => `${v < -0.5 ? "−" + Math.abs(v).toFixed(0) : Math.max(0, v).toFixed(0)} µm`;
function needleOuter(d) { return Math.min(NEEDLE.MAX_R, NEEDLE.TIP_R + NEEDLE.TAPER * Math.max(0, d)); }
function drawSpermScreen(g, hx, hy, dirx, s, alpha, coiled, blur = 0) {
  if (blur > 0.03) {
    // 4.10.1: извън фокуса заедно с иглата - истински размазан (рисува се намален и после се увеличава с изглаждане)
    // и избледнява като иглата; 4.10 рисуваше бледи копия, които оставаха ясно видими (Тихомир, 20.12)
    const R = blur * 14, f = 1 / Math.max(1, R / 1.2), L = ((coiled ? 22 : 45) + 4) * s, pad = 2 * R + 6 * s;
    const x0 = Math.min(hx - 4 * s, hx + dirx * L) - pad, x1 = Math.max(hx + 4 * s, hx + dirx * L) + pad, y0 = hy - 6 * s - pad, y1 = hy + 6 * s + pad;
    const w = Math.max(2, Math.ceil((x1 - x0) * f)), h = Math.max(2, Math.ceil((y1 - y0) * f));
    const c = drawSpermScreen.off || (drawSpermScreen.off = document.createElement("canvas"));
    if (c.width < w) c.width = w; if (c.height < h) c.height = h;
    const o = c.getContext("2d");
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, w + 1, h + 1);
    o.setTransform(f, 0, 0, f, -x0 * f, -y0 * f);
    drawSpermScreen(o, hx, hy, dirx, s, 1, coiled, 0);
    g.save(); g.globalAlpha = alpha * Math.max(0, 1 - 0.85 * blur); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(c, 0, 0, w, h, x0, y0, w / f, h / f); g.restore();
    return;
  }
  // сперматозоид в екранни координати: глава и опашка по посока dirx; в цитоплазмата опашката е свита
  const L = coiled ? 22 : 45, amp = coiled ? 4.5 : 1.2, fq = coiled ? 0.45 : 0.25;
  g.save(); g.globalAlpha = alpha;
  g.strokeStyle = "rgba(60,58,50,0.85)"; g.lineWidth = Math.max(1, 0.5 * s);
  g.beginPath(); g.moveTo(hx + dirx * 2.6 * s, hy);
  for (let t = 0; t <= L; t += 1) g.lineTo(hx + dirx * (2.6 + t * (coiled ? 0.6 : 1)) * s, hy + Math.sin(t * fq) * Math.min(1, t / 10) * amp * s);
  g.stroke();
  g.fillStyle = "rgba(235,232,220,0.95)"; g.strokeStyle = "rgba(70,68,60,0.9)";
  g.beginPath(); g.ellipse(hx, hy, 2.6 * s, 1.6 * s, 0, 0, 2 * Math.PI); g.fill(); g.stroke();
  g.restore();
}
function drawNeedle(g, o) {
  // огънат нагоре връх: излиза от фокуса и отгоре изглежда по-къс; отчупен: по-къс, с назъбен край (29.10)
  if (o.bend || o.broken) {
    const cut = o.broken ? 16 : 6 * o.bend;
    o = Object.assign({}, o, { tx: o.tx + o.sd * cut * o.s, blur: o.broken ? (o.blur || 0) : Math.min(1, (o.blur || 0) + 0.8 * o.bend) });
  }
  const { tx, ty, sd, s } = o, blur = o.blur || 0, Wd = o.W || 1000;
  const outer = needleOuter, inner = d => Math.max(outer(d) - NEEDLE.WALL - 0.012 * d, 1.8);
  const P = (dd, off) => [tx + sd * dd * s, ty + off * s];
  const ds = [0, NEEDLE.BEVEL]; let d = NEEDLE.BEVEL;
  while (d < 8000) { d = d * 1.25 + 4; ds.push(d); if (d * s > Wd * 1.5 + 60) break; }
  const tO = ds.map(dd => P(dd, -outer(dd))), tI = ds.map(dd => P(dd, -inner(dd)));
  const bI = ds.map(dd => P(dd, inner(dd))), bO = ds.map(dd => P(dd, outer(dd)));
  tO[0] = P(-NEEDLE.BEVEL * 0.5, -outer(0) * 0.4); tI[0] = P(0, -inner(0));
  bI[0] = P(NEEDLE.BEVEL, inner(NEEDLE.BEVEL)); bO[0] = P(NEEDLE.BEVEL, outer(NEEDLE.BEVEL));
  const poly = (pts, fill) => { g.beginPath(); pts.forEach((pt, i) => i ? g.lineTo(...pt) : g.moveTo(...pt)); g.closePath(); g.fillStyle = fill; g.fill(); };
  const photo = drawNeedleSprite(g, o);
  if (!photo) {
  poly([...tO, ...tI.slice().reverse()], `rgba(92,95,88,${0.41 - 0.2 * blur})`);
  poly([...bI, ...bO.slice().reverse()], `rgba(92,95,88,${0.41 - 0.2 * blur})`);
  poly([...tI, ...bI.slice().reverse()], "rgba(250,250,244,0.16)");
  }
  if (o.cyto > 0.3) {                                  // засмуканата цитоплазма в канала
    g.save(); g.beginPath(); [...tI, ...bI.slice().reverse()].forEach((pt, i) => i ? g.lineTo(...pt) : g.moveTo(...pt)); g.closePath(); g.clip();
    g.fillStyle = `rgba(${C.oopl.join(",")},0.95)`;
    g.fillRect(Math.min(tx, tx + sd * o.cyto * s), ty - NEEDLE.MAX_R * s, Math.abs(o.cyto * s), 2 * NEEDLE.MAX_R * s);
    g.restore();
  }
  for (const u of (Array.isArray(o.sperm) ? o.sperm : o.sperm != null ? [o.sperm] : []))
    drawSpermScreen(g, tx + sd * (Math.max(0, u) + 2.6) * s, ty, sd, s, 0.95, false, blur);
  if (!photo) {
  const a = 1 - 0.6 * blur, w = Math.max(1, 0.8 * s) * (1 + 3 * blur);
  const line = (pts, col, alpha, lw) => { g.beginPath(); pts.forEach((pt, i) => i ? g.lineTo(...pt) : g.moveTo(...pt)); g.strokeStyle = `rgba(${col},${alpha})`; g.lineWidth = lw; g.stroke(); };
  line(tO, "252,252,246", a, w); line(bO, "78,80,74", a, w);
  line(tI, "78,80,74", a / 2, Math.max(1, w / 2)); line(bI, "252,252,246", a / 2, Math.max(1, w / 2));
  line([tO[0], bO[0]], "78,80,74", a, Math.max(1, w / 2));
  }
  if (o.pressedDot) { g.beginPath(); g.arc(tx, ty, Math.max(2, 1.2 * s), 0, 2 * Math.PI); g.fillStyle = "#3C3E3A"; g.fill(); }
  if (o.broken) {                                      // назъбеният край на отчупения връх
    const r = needleOuter(0) + 1, zz = [[0, -r], [-1.8, -r * 0.5], [1.2, -r * 0.1], [-1.5, r * 0.35], [0.8, r * 0.7], [0, r]];
    g.beginPath(); zz.forEach(([dx, dy], i) => { const x = tx + sd * dx * s, y = ty + dy * s; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = "rgba(60,62,58,0.9)"; g.lineWidth = Math.max(1.5, 0.9 * s); g.stroke();
  }
}

/* ---------------- отчупеното парче (4.11, Тихомир 28.12: „не се вижда отчупената част“) */
// Пада на дъното до счупения връх и стои там до „Ново упражнение“. pos - в координатите на етапа; L - дължина, w - половин
// дебелина (µm); dir - накъде е била иглата (+1 / -1 по x); blur 0..1 - извън фокуса е по-блед
function newShard(tip, dir, L, w) { const off = (Math.random() < 0.5 ? -1 : 1) * (w + 4 + Math.random() * 4);
  return { pos: [tip[0] + dir * L * 0.55, tip[1] + off], ang: (Math.random() - 0.5) * 0.6, L, w }; }
function drawShard(g, px, py, sh, s, blur = 0) {
  const L = sh.L * s, w = Math.max(1.5, sh.w * s);
  g.save(); g.translate(px, py); g.rotate(sh.ang); g.globalAlpha = Math.max(0.35, 1 - 0.6 * blur);
  g.fillStyle = "rgba(214,218,206,0.85)"; g.strokeStyle = "rgba(40,42,38,0.85)"; g.lineWidth = Math.max(1, 0.4 * s);
  g.beginPath(); g.moveTo(-L / 2, -w); g.lineTo(L / 2 - 0.15 * L, -w * 0.8); g.lineTo(L / 2, -w * 0.2); g.lineTo(L / 2 - 0.1 * L, w * 0.3);
  g.lineTo(L / 2 - 0.05 * L, w * 0.9); g.lineTo(-L / 2 + 0.08 * L, w); g.lineTo(-L / 2, w * 0.2); g.closePath(); g.fill(); g.stroke();
  if (sh.w > 6) { g.strokeStyle = "rgba(40,42,38,0.5)"; g.beginPath(); g.moveTo(-L / 2, -w * 0.35); g.lineTo(L / 2 - 0.12 * L, -w * 0.3);
    g.moveTo(-L / 2, w * 0.35); g.lineTo(L / 2 - 0.1 * L, w * 0.3); g.stroke(); }      // луменът на holding пипетата
  g.restore();
}

/* ---------------- обща игла / пипета (4.11) */
// Височината се пази в състоянието на етапа (S.z, S.zi, T3.z, U.z, S5.Z) - иглата само я чете и пише, затова старият
// код, който чете S.z и т.н., работи както досега. Натискът в дъното е в S.bendHold, S.bendInj, T3.bend, U.bend, S5.bend.
//   o()      - обектът на етапа;  zKey / bendKey - полетата за височината и за натиска
//   floor()  - при тази височина върхът опира дъното;  below - с колко под нея може да е оста (етапи 2 и 5: 0,01)
//   zero()   - от къде се мери показанието (0 = дъното; по подразбиране floor());  zMax() - най-високо
//   fresh()  - състояние на нова игла (по подразбиране {});  label(v) - редът в картината, напр. T`Игла: ${v}`
class Needle {
  constructor(c) { Object.assign(this, { below: 0, fresh: () => ({}) }, c); }
  get z() { return this.o()[this.zKey]; }
  set z(v) { this.o()[this.zKey] = v; }
  get bend() { return this.o()[this.bendKey] || null; }                       // null - нова игла, още без натиск
  state() { const o = this.o(); return o[this.bendKey] || (o[this.bendKey] = this.fresh()); }
  reset() { this.o()[this.bendKey] = null; }
  // заповядано движение нагоре (+) / надолу (-), µm за кадъра; на дъното - натиск: плъзгане напред, огъване, чупене
  move(dzUm, dt, slide, onBreak, onBend) {
    const fl = this.floor(), z = this.z;
    const r = bottomMove(this.state(), dzUm, z <= fl + (this.below ? 0 : 1e-6), dt, slide, onBreak, onBend);
    this.z = Math.max(Math.min(this.z, fl - this.below), Math.min(this.zMax(), this.z + r));
  }
  // показанието: положението на микроманипулатора - след дъното продължава в минус (4.10.1, Тихомир)
  get height() { return zCmd(this.z - (this.zero ? this.zero() : this.floor()), this.bend); }
  pressed() { return !!(this.bend && this.bend.p); }
  text(extra = "") { return zTxt(this.height) + (this.pressed() ? T(" (натиск в дъното)") : extra); }
  look() { return needleLook(this.bend); }
}
// показанията долу вляво в картината: фокусът и всяка игла на етапа (STAGES[..].needles)
function hudStage(g, H, key) {
  const stg = STAGES[key], o = stg.st();
  hudZ(g, H, [T`Фокус: ${zTxt(o.F ?? stg.F0())}`, ...stg.needles().map(n => n.label(zTxt(n.height)))]);
}
