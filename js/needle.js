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
// път през точките (P - към екрана, ако са в µm); close - затворен
function addPath(g, pts, P = null, close = false) {      // към текущия път (нов подпът)
  pts.forEach((p, i) => { const q = P ? P(p) : p; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); if (close) g.closePath();
}
function tracePath(g, pts, P = null, close = false) { g.beginPath(); addPath(g, pts, P, close); }
function needleOuter(d) { return Math.min(NEEDLE.MAX_R, NEEDLE.TIP_R + NEEDLE.TAPER * Math.max(0, d)); }
// 4.12: щракване върху иглата / holding пипетата (етапи 2, 3, 5): точката p и върхът tip са в µm; пипетата идва от посока
// dir (+1 - отдясно); r(разстояние от върха) - половината от дебелината ѝ (иглата - needleOuter, holding - HOLD_R); s - мащабът
const HOLD_R = () => HOLD_OD_UM / 2;
function onTool(p, tip, dir, s, r = needleOuter) { const grab = 12 / s, a = (p[0] - tip[0]) * dir; return a > -grab && Math.abs(p[1] - tip[1]) <= r(a) + grab; }
/* ---------------- сперматозоидът: едно рисуване за всички етапи (4.12; преди етапи 4 и 5 рисуваха опростен) */
// sp - сперматозоидът (формата на главата, дължината на опашката, подвижен ли е); за етап 4 без избран - нормален
const NORMAL_SP = { morph: "normal", motile: false, headScale: () => [1, 1], tailLen: () => C3.TAIL_LEN };
function headPoly(sp, c, heading, s) {
  const [ls, ws] = sp.headScale(), a = C3.HEAD_LEN * ls / 2, b = C3.HEAD_W * ws / 2, pts = [];
  for (let i = 0; i < 14; i++) {
    const t = 2 * Math.PI * i / 14, ra = sp.morph === "amorphous" ? sp.amorph[i % 10] : 1;
    const v = rot2([a * Math.cos(t) * ra, b * Math.sin(t) * ra * (Math.cos(t) > 0 ? 0.92 : 1)], heading);
    pts.push([c[0] + v[0] * s, c[1] + v[1] * s]);
  }
  return pts;
}
// изпънат по права (в иглата, в ооцита): глава в head, опашката към tailDir (+1 / -1 по x); coiled - свита (в цитоплазмата)
function spermPose(sp, head, tailDir, t, coiled = false) {
  const heading = Math.atan2(0, -tailDir), hl = C3.HEAD_LEN * sp.headScale()[0];
  const neck = [head[0] + tailDir * hl / 2, head[1]], midEnd = [neck[0] + tailDir * C3.MID_LEN, neck[1]];
  const L = coiled ? 22 : sp.tailLen(), pts = [midEnd];
  for (let i = 1; i <= C3.TAIL_SEG; i++) {
    const d = L * i / C3.TAIL_SEG;
    const lat = coiled ? 4.5 * Math.sin(0.45 * d) * Math.min(1, d / 10) : sp.motile ? 1.2 * Math.sin(C3.WAVE_K * d - C3.WAVE_W * t) : 0;
    pts.push([midEnd[0] + tailDir * d * (coiled ? 0.6 : 1), midEnd[1] + lat]);
  }
  return { head, heading, neck, pts };
}
// P(точка) -> екран; s - пиксели на µm; fade - в иглата (по-блед)
function drawSpermBody(g, P, s, sp, { head, heading, neck, pts }, fade) {
  g.lineCap = "round"; g.lineJoin = "round";
  g.strokeStyle = fade ? "rgba(92,94,88,0.75)" : COL3.tail; g.lineWidth = Math.max(1, 0.55 * s);
  tracePath(g, pts, P); g.stroke();
  g.strokeStyle = COL3.mid; g.lineWidth = Math.max(1, 1.0 * s);
  g.beginPath(); g.moveTo(...P(neck)); g.lineTo(...P(pts[0])); g.stroke();
  drawHead(g, sp, P(head), heading, s);
}
// главата (c - на екрана); и втората глава при „две глави“ (етап 2)
function drawHead(g, sp, c, heading, s) {
  tracePath(g, headPoly(sp, c, heading, s), null, true);
  g.fillStyle = sp.damaged ? COL3.damaged : COL3.head; g.fill();
  g.strokeStyle = COL3.headEdge; g.lineWidth = Math.max(1, 0.5 * s); g.stroke();
}
// размито рисуване (4.12: едно място): рисува се в k пъти по-малко платно и се разтяга; alpha - колко избледнява
const BLUR_BUFS = {};
function drawDownscaled(g, id, k, alpha, fn) {
  if (k <= 1.0001) { g.save(); g.globalAlpha *= alpha; fn(g); g.restore(); return; }
  const m = g.getTransform(), W = g.canvas.width / m.a, H = g.canvas.height / m.d;
  const w = Math.max(1, Math.ceil(W / k)), h = Math.max(1, Math.ceil(H / k));
  const c = BLUR_BUFS[id] || (BLUR_BUFS[id] = document.createElement("canvas"));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const b = c.getContext("2d"); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, w, h); b.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
  fn(b);
  g.save(); g.globalAlpha *= alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h, 0, 0, w * k, h * k); g.restore();
}
// сперматозоид в екранни координати: глава в (hx, hy), опашката към dirx; blur 0..1 - извън фокуса (заедно с иглата)
function drawSpermScreen(g, hx, hy, dirx, s, alpha, sp, coiled, blur = 0, dirIn = 1, t = 0) {
  const P = p => [hx + p[0] * s, hy + p[1] * s], pose = spermPose(sp || NORMAL_SP, [0, 0], dirx * dirIn, t, coiled);
  drawDownscaled(g, "sp", blur > 0.03 ? Math.max(1, blur * 14 / 1.2) : 1, alpha * (blur > 0.03 ? Math.max(0, 1 - 0.85 * blur) : 1),
    b => drawSpermBody(b, P, s, sp || NORMAL_SP, pose, true));
}
function drawNeedle(g, o) {
  // огънат нагоре връх: излиза от фокуса и отгоре изглежда по-къс; отчупен: по-къс, с назъбен край (29.10)
  // 4.11.2 (Тихомир, 30.12: „вижда се, че иглата е здрава“): отчупеният връх не се отмества, а се отрязва
  if (o.bend && !o.broken) {
    const cut = 6 * o.bend;
    o = Object.assign({}, o, { tx: o.tx + o.sd * cut * o.s, blur: Math.min(1, (o.blur || 0) + 0.8 * o.bend) });
  }
  const { tx, ty, sd, s } = o, blur = o.blur || 0, Wd = o.W || 1000;
  const brk = o.broken ? { cut: NEEDLE_BROKEN_UM * s, r: (needleOuter(NEEDLE_BROKEN_UM) + 0.5) * s, ri: Math.max(1, needleOuter(NEEDLE_BROKEN_UM) - NEEDLE.WALL) * s } : null;
  if (brk) { g.save(); localBroken(g, tx, ty, sd); clipBroken(g, brk.cut, brk.r); localBroken(g, tx, ty, sd, true); }
  const outer = needleOuter, inner = d => Math.max(outer(d) - NEEDLE.WALL - 0.012 * d, 1.8);
  const P = (dd, off) => [tx + sd * dd * s, ty + off * s];
  const ds = [0, NEEDLE.BEVEL]; let d = NEEDLE.BEVEL;
  while (d < 8000) { d = d * 1.25 + 4; ds.push(d); if (d * s > Wd * 1.5 + 60) break; }
  const tO = ds.map(dd => P(dd, -outer(dd))), tI = ds.map(dd => P(dd, -inner(dd)));
  const bI = ds.map(dd => P(dd, inner(dd))), bO = ds.map(dd => P(dd, outer(dd)));
  tO[0] = P(-NEEDLE.BEVEL * 0.5, -outer(0) * 0.4); tI[0] = P(0, -inner(0));
  bI[0] = P(NEEDLE.BEVEL, inner(NEEDLE.BEVEL)); bO[0] = P(NEEDLE.BEVEL, outer(NEEDLE.BEVEL));
  const poly = (pts, fill) => { tracePath(g, pts, null, true); g.fillStyle = fill; g.fill(); };
  const photo = drawNeedleSprite(g, o);
  if (!photo) {
  poly([...tO, ...tI.slice().reverse()], `rgba(92,95,88,${0.41 - 0.2 * blur})`);
  poly([...bI, ...bO.slice().reverse()], `rgba(92,95,88,${0.41 - 0.2 * blur})`);
  poly([...tI, ...bI.slice().reverse()], "rgba(250,250,244,0.16)");
  }
  if (o.cyto > 0.3) {                                  // засмуканата цитоплазма в канала
    g.save(); tracePath(g, [...tI, ...bI.slice().reverse()], null, true); g.clip();
    g.fillStyle = `rgba(${C.oopl.join(",")},0.95)`;
    g.fillRect(Math.min(tx, tx + sd * o.cyto * s), ty - NEEDLE.MAX_R * s, Math.abs(o.cyto * s), 2 * NEEDLE.MAX_R * s);
    g.restore();
  }
  for (const q of o.sperm || [])                       // {u, sp, dirIn}: главата е на u µm от върха
    drawSpermScreen(g, tx + sd * (Math.max(0, q.u) + 2.6) * s, ty, sd, s, 0.95, q.sp, false, blur, q.dirIn || 1);
  if (!photo) {
  const a = 1 - 0.6 * blur, w = Math.max(1, 0.8 * s) * (1 + 3 * blur);
  const line = (pts, col, alpha, lw) => { tracePath(g, pts); g.strokeStyle = `rgba(${col},${alpha})`; g.lineWidth = lw; g.stroke(); };
  line(tO, "252,252,246", a, w); line(bO, "78,80,74", a, w);
  line(tI, "78,80,74", a / 2, Math.max(1, w / 2)); line(bI, "252,252,246", a / 2, Math.max(1, w / 2));
  line([tO[0], bO[0]], "78,80,74", a, Math.max(1, w / 2));
  }
  if (o.pressedDot) { g.beginPath(); g.arc(tx, ty, Math.max(2, 1.2 * s), 0, 2 * Math.PI); g.fillStyle = "#3C3E3A"; g.fill(); }
  if (brk) {                                           // назъбеният край на отчупения връх
    g.restore(); g.save(); localBroken(g, tx, ty, sd); edgeBroken(g, brk.cut, brk.r, brk.ri, Math.max(1.2, 0.5 * s)); g.restore();
  }
}

/* ---------------- отчупен край (4.11.2, ОБЩО за инжекционната игла и holding пипетата, всички етапи) */
// Тихомир (30.12): „вижда се счупеното парче, но се вижда, че иглата е здрава – да се види откъде се е отчупило“.
// Всичко до cut пиксела от върха се отрязва по назъбена коса линия; r - половин дебелина там (px), ri - на лумена.
// Местни координати: върхът е в 0, тялото е към +x.
const NEEDLE_BROKEN_UM = 40;                                  // колко се отчупва от инжекционната игла (µm)
const BROKEN_JAG = [[-1.4, 0.1], [-1, 0.3], [-0.7, -0.05], [-0.35, 0.35], [0, 0.05], [0.3, 0.4], [0.65, 0.1], [1, 0.45], [1.4, 0.3]];
function localBroken(g, tx, ty, sd, back) {
  if (!back) { g.translate(tx, ty); if (sd < 0) g.scale(-1, 1); }
  else { if (sd < 0) g.scale(-1, 1); g.translate(-tx, -ty); }
}
function brokenLine(cut, r) { return BROKEN_JAG.map(([fy, fx]) => [cut + (0.5 * fy + fx) * r * 0.7, fy * r]); }
function clipBroken(g, cut, r) {
  const pts = brokenLine(cut, r), a = pts[0], b = pts[pts.length - 1];
  g.beginPath(); g.moveTo(a[0], -4 * r);
  for (const p of pts) g.lineTo(p[0], p[1]);
  g.lineTo(b[0], 4 * r); g.lineTo(1e5, 4 * r); g.lineTo(1e5, -4 * r); g.closePath(); g.clip();
}
function edgeBroken(g, cut, r, ri, lw) {
  // счупеното стъкло: тъмен назъбен ръб по стените; луменът остава отворен
  const pts = brokenLine(cut, r);
  g.save(); g.beginPath(); g.rect(-1e5, -r, 2e5, r - ri); g.rect(-1e5, ri, 2e5, r - ri); g.clip();
  tracePath(g, pts);
  g.strokeStyle = "rgba(40,41,37,0.9)"; g.lineWidth = lw; g.stroke(); g.restore();
}

/* ---------------- отчупеното парче (4.11, Тихомир 28.12: „не се вижда отчупената част“) */
// Пада на дъното до счупения връх и стои там до „Ново упражнение“. pos - в координатите на етапа; L - дължина, w - половин
// дебелина (µm); dir - накъде е била иглата (+1 / -1 по x); blur 0..1 - извън фокуса е по-блед
function newShard(tip, dir, L, w) { const off = (rnd() < 0.5 ? -1 : 1) * (w + 4 + rnd() * 4);
  return { pos: [tip[0] + dir * L * 0.55, tip[1] + off], ang: (rnd() - 0.5) * 0.6, L, w }; }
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

/* ---------------- кадърът на камерата (4.12: едно място за етапи 1–5): леко потъмняване към ъглите и мащабна скала */
function drawScopeFrame(g, W, H, s, vignette = true) {
  if (vignette) {
    const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2, vg = g.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.07)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  const tgt = Math.max(70, W * 0.12); let L = 10;
  for (const o of [10, 20, 50, 100, 200, 500]) if (Math.abs(o * s - tgt) < Math.abs(L * s - tgt)) L = o;
  const x1 = W - 28 - L * s, y = H - 24;
  g.strokeStyle = "#1E1E1E"; g.lineWidth = 4; g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 + L * s, y); g.stroke();
  g.fillStyle = "#1E1E1E"; g.font = '500 14px "IBM Plex Sans", sans-serif'; g.textAlign = "center"; g.textBaseline = "bottom";
  g.fillText(`${L} µm`, x1 + L * s / 2, y - 5);
}

// капка минерално олио (11.11): в средата (етап 2) - с отблясък; в ооцита (етап 4) - малка сферичка с тъмна стена
function drawOil(g, x, y, R, inCell = false) {
  g.beginPath(); g.arc(x, y, R, 0, 2 * Math.PI); g.fillStyle = inCell ? "rgba(235,230,205,0.6)" : "rgba(232,228,205,0.55)"; g.fill();
  g.lineWidth = inCell ? Math.max(1.5, 0.25 * R) : Math.max(2, 0.18 * R); g.strokeStyle = inCell ? "rgba(50,50,44,0.8)" : "rgba(55,55,48,0.75)"; g.stroke();
  if (!inCell) { g.beginPath(); g.arc(x - R * 0.3, y - R * 0.3, R * 0.18, 0, 2 * Math.PI); g.fillStyle = "rgba(255,255,255,0.5)"; g.fill(); }
}
// капка (PVP, с ооцитите): кръг с цвета на средата и ръб (етапи 1–5)
function drawDrop(g, x, y, R, s, fill) {
  g.beginPath(); g.arc(x, y, R * s, 0, 2 * Math.PI); g.fillStyle = fill; g.fill(); g.lineWidth = Math.max(2, 3 * s); g.strokeStyle = COL3.edge; g.stroke();
}
// стрелка по ръба на картината към (x, y) извън нея (ооцит, капка); label - надпис до стрелката
function drawEdgeArrow(g, W, H, x, y, fill, label = "") {
  const a = Math.atan2(y - H / 2, x - W / 2), m = label ? 30 : 14;
  const k = Math.min((W / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(a))), (H / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(a))));
  g.save(); g.translate(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k);
  g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -10); g.lineTo(-22, 10); g.closePath();
  g.fillStyle = fill; g.fill(); if (label) { g.strokeStyle = "#1E1E1E"; g.lineWidth = 1.5; g.stroke(); } g.rotate(-a);
  if (label) { g.font = '500 13px "IBM Plex Sans", sans-serif'; g.textAlign = "center"; g.fillStyle = "#1E1E1E"; g.fillText(label, -Math.cos(a) * 54, -Math.sin(a) * 40 + 4); }
  g.restore();
}

/* ---------------- инжекторът (4.12: едно място за етапи 2, 4 и 5) */
// команда: +1 засмукване (Space / бутон), -1 изтласкване (B / бутон); клавишите - на етапа, който е на екрана
const injCmd = o => ax(STAGES[uiNow()].keys, " ", "b", o.holdAsp, o.holdExp);
const injFine = () => fineK(STAGES[uiNow()].keys) < 1;
// силата (11.11, тестерите): колкото по-дълго се държи, толкова по-силно - от MIN до MAX за T секунди; Shift - слабо
const FLOW_RAMP = { MIN: 0.4, MAX: 2, T: 1.5 };
function injRamp(o, dir, dt, fine) {
  if (!dir || dir !== o.flowDir) { o.flowHold = 0; o.flowDir = dir; }
  else o.flowHold = (o.flowHold || 0) + dt;
  const k = FLOW_RAMP.MIN + (FLOW_RAMP.MAX - FLOW_RAMP.MIN) * Math.min(1, (o.flowHold || 0) / FLOW_RAMP.T);
  o.flowK = dir ? (fine ? Math.min(k, FLOW_RAMP.MIN) : k) : 0;
}
// показанието: посоката и силата (dir: +1 засмуква, -1 изтласква)
const injWord = (dir, k) => (dir > 0 ? T("засмукване") : dir < 0 ? T("изтласкване") : T("няма"))
  + (!dir ? "" : k < 0.8 ? T(" (слабо)") : k < 1.5 ? T(" (средно)") : T(" (силно)"));
const injCls = (dir, k) => dir ? (k >= 1.5 ? "warn" : "on") : "";

/* ---------------- обща игла / пипета (4.11) */
// Височината се пази в състоянието на етапа (S.z, S.zi, T3.z, U.z, S5.Z) - иглата само я чете и пише, затова старият
// код, който чете S.z и т.н., работи както досега. Натискът в дъното е в S.bendHold, S.bendInj, T3.bend, U.bend, S5.bend.
//   o()      - обектът на етапа;  zKey / bendKey - полетата за височината и за натиска
//   floor()  - при тази височина върхът опира дъното;  below - с колко под нея може да е оста (етапи 2 и 5: 0,01)
//   zero()   - от къде се мери показанието (0 = дъното; по подразбиране floor());  zMax() - най-високо
//   fresh()  - състояние на нова игла (по подразбиране {});  label(v) - редът в картината, напр. T`Игла: ${v}`
// 4.12 - всичко около дъното и счупването е тук, веднъж за всички игли и пипети (преди - отделно във всеки етап):
//   kind     - "needle" (инжекционна игла) или "hold" (holding пипета); клавишът за вдигане (up) е от KEYMAP
//   stage    - ключът на етапа (голямата грешка);  pen() - къде отиват точките
//   slide(u) - плъзгането напред по дъното (µm);  tip(), dir() - къде е върхът и накъде е тялото (за отчупеното парче)
//   shardAt(p) - точката на парчето в координатите на етапа (по подразбиране - същата)
//   lose()   - какво се губи при счупване (сперматозоидите в иглата, хванатият ооцит);  swap() - новата игла (височина…)
//   lost     - ред за изгубеното в съобщението;  bigTxt, swapTxt - ако съобщението е различно
const LOST_SPERM = () => T("Сперматозоидите в нея са изгубени.");     // иглите със сперматозоиди (етапи 2, 4, 5)
class Needle {
  constructor(c) { Object.assign(this, { below: 0, fresh: () => ({}), shardAt: p => p, lose: () => {}, swap: () => {}, shard: null }, c); }
  get up() { return kUp(this.kind); }                                       // клавишът за вдигане (KEYMAP)
  get z() { return this.o()[this.zKey]; }
  set z(v) { this.o()[this.zKey] = v; }
  get bend() { return this.o()[this.bendKey] || null; }                       // null - нова игла, още без натиск
  state() { const o = this.o(); return o[this.bendKey] || (o[this.bendKey] = this.fresh()); }
  reset() { this.o()[this.bendKey] = null; this.shard = null; }            // нова игла, без парче на дъното
  broken() { return !!(this.bend && this.bend.broken > 0); }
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
  // заповядано движение по височина с всичко около дъното: плъзгане, съобщения, огъване, счупване
  drive(dzUm, dt) {
    this.move(dzUm, dt, u => { this.slide(u); if (u > 0 && !this.state().bend) this.hintDrag(); }, () => this.breakNow(), () => this.hintBend());
  }
  hintDrag() {
    if (every("bottom", 3000)) say([T("Върхът опря дъното и се влачи напред."), T`Ако продължиш, ще се огъне нагоре и ще се счупи: вдигни я (${this.up}).`], "warn", 2600);
  }
  hintBend() {
    every("bottom", 0);                                    // след огъването - без „влачи се“ поне 3 s
    say(this.kind === "hold" ? [T("Holding пипетата се огъва!"), T`Още натиск ще я счупи: вдигни я (${this.up}).`]
                             : [T("Върхът се огъва нагоре!"), T`Още натиск ще счупи иглата: вдигни я (${this.up}).`], "warn", 2400);
  }
  breakNow() {
    const hold = this.kind === "hold";
    penalize(this.pen(), hold ? "holding_broken" : "needle_broken");
    this.shard = newShard(this.shardAt(this.tip()), this.dir(), hold ? HOLD_BROKEN_UM : NEEDLE_BROKEN_UM, hold ? 22 : needleOuter(NEEDLE_BROKEN_UM / 2));
    this.lose();
    this.state().onSwap = () => {
      this.swap();
      say(this.swapTxt ? this.swapTxt() : [hold ? T("Holding пипетата е сменена с нова, вдигната над дъното.") : T("Иглата е сменена с нова.")], "info", 2200);
    };
    const big = this.bigTxt ? this.bigTxt() : hold ? T("Holding пипетата се счупи от натиска в дъното.") : T("Иглата се счупи от натиска в дъното.");
    if (brokenBig(big, this.stage)) return;
    say(hold ? [T("Holding пипетата се счупи от натиска в дъното!"), T("Ооцитът е пуснат. След малко ще бъде сменена с нова.")]
             : [T("Иглата се счупи от натиска в дъното!"), ...(this.lost ? [this.lost()] : []), T("След малко ще бъде сменена с нова.")], "err", 2600);
  }
}
// отчупените парчета на етапа (всяка игла пази своето): toXY(p) - точка на етапа -> екран; blur - колко е извън фокуса
function drawShards(g, key, toXY, s, blur) {
  for (const n of STAGES[key].needles()) if (n.shard) { const [px, py] = toXY(n.shard.pos); drawShard(g, px, py, n.shard, s, blur); }
}
// показанията долу вляво в картината: фокусът и всяка игла на етапа (STAGES[..].needles)
function hudStage(g, H, key) {
  const stg = STAGES[key], o = stg.st();
  hudZ(g, H, [T`Фокус: ${zTxt(o.F ?? stg.F0())}`, ...stg.needles().map(n => n.label(zTxt(n.height)))]);
}

/* ---------------- holding пипетата (4.11.2: ОБЩА за етапи 3, 4 и 5; беше в етап 3 и отделно в етап 4) */
const HOLD_BROKEN_UM = 30;
/* ---------------- holding пипетата (етапи 3, 4, 5; 4.12 - тук от етап 3): спрайт от снимка от микроскопа в клиниката (непроменена, само изрязана) */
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
// flip - върхът сочи наляво; defocus - µm до фокуса; broken - отчупена (HOLD_BROKEN_UM от върха липсват); Wd - ширина на картината
function drawHoldAt(g, tx, ty, flip, s, defocus = 0, obj = 3, broken = false, Wd = 1000) {
  if (!holdLevels) return false;
  const k = HOLD_OD_UM * s / HOLD_SPRITE.od, need = defocus * BLUR_PER_UM[obj] * s / k;
  let lvl = holdLevels[0];
  for (const L of holdLevels) if (Math.abs(L.r - need) < Math.abs(lvl.r - need)) lvl = L;
  const tipX0 = HOLD_SPRITE.tip[0] + HOLD_EXT + lvl.p, tipY0 = HOLD_SPRITE.tip[1] + lvl.p;
  g.save(); g.translate(tx, ty); if (flip) g.scale(-1, 1);
  const r = HOLD_OD_UM / 2 * s, cut = HOLD_BROKEN_UM * s;
  if (broken) { g.scale(-1, 1); clipBroken(g, cut, r); g.scale(-1, 1); }    // тук тялото е към -x
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(lvl.c, -tipX0 * k, -tipY0 * k, lvl.c.width * k, lvl.c.height * k);
  const x0 = -tipX0 * k, reach = Wd * 1.6 + 60;
  if (x0 > -reach) g.drawImage(lvl.c, lvl.p + HOLD_EXT / 2, 0, 2, lvl.c.height, -reach, -tipY0 * k, x0 + reach + 2, lvl.c.height * k);
  g.restore();
  if (broken) { g.save(); g.translate(tx, ty); if (!flip) g.scale(-1, 1); edgeBroken(g, cut, r, r * 0.3, Math.max(1.5, 0.6 * s)); g.restore(); }
  return true;
}
