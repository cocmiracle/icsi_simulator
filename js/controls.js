"use strict";
/* ============================================================ ОБЩО УПРАВЛЕНИЕ НА ЕТАПИТЕ (4.12)
   Правило (4.12): всяко действие се прави само на едно място. Тук са клавиатурата, бутоните „задръж“, мишката и
   пръстите в картината (влачене, щипване, Ctrl+колело, кратко щракване), размерът на картината и мащабът.
   Етапът казва само какво значи всяко нещо при него (STAGES[key]: keys, again, next, check, key, setObj…). */

/* ---------------- време и приемане на команди (етапи 1–5) */
const acceptsSt = o => !o.paused && o.session && (o.session.state === "ready" || o.session.state === "running");
const startSt = o => {
  if (o.session.state !== "ready") return;
  o.session.state = "running";
  const key = Object.keys(STAGES).find(k => STAGES[k].st() === o); REC.log("start", key, T("Времето тръгна"));
};

/* ---------------- картината: размер, мащаб, координати */
const FIELD_REF = 320 * 2.6;            // правоъгълен кадър 4:3 като на камерата: на 40x се виждат около 320 µm по ширина
const PIP_DRAG_MAX = 260;               // µm/s: пипетата следва мишката, но не по-бързо от манипулатор
function clampView(x, y, sc, w, h, m = 0.92) {    // пипетите остават в кадъра (m - каква част от половината)
  const hx = w / 2 / sc * m, hy = h / 2 / sc * m;
  return [Math.max(-hx, Math.min(hx, x)), Math.max(-hy, Math.min(hy, y))];
}
// размерът на платното по кутията му; връща [W, H, ctx]
// 4.12: размерът влиза в мащаба и в симулацията - записва се; в прегледа е размерът от записа (картината се вписва)
function fitCanvas(cv, boxId) {
  const r = $(boxId).getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const [W, H] = REC.replay ? REC.size(boxId) : [Math.max(200, r.width), Math.max(200, r.height)];
  if (!REC.replay) REC.size(boxId, W, H);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [W, H, g];
}
// 4.12: рисуване с функциите на друг етап в дадена картина (етап 5 - с тези на етапи 2 и 4): cv - картината на етапа
// ({ g, W, H }), into - къде да рисува; след това картината на етапа се връща
function drawInto(cv, into, fn) {
  const keep = { ...cv };
  Object.assign(cv, into);
  try { fn(); } finally { Object.assign(cv, keep); }
}
// при промяна на размера - наново, ако етапът е на екрана (кутията е scope + окончанието на етапа)
function watchScope(key, fn) {
  const g = STAGES[key], again = () => { if (!$(g.el).hidden) fn(); };
  REC.resizers[`scope${g.sfx}`] = again;                     // прегледът: смяна на размера от записа
  new ResizeObserver(again).observe($(`scope${g.sfx}`)); window.addEventListener("resize", again);
}
// пиксели на µm: увеличението на обектива спрямо ширината на картината (FIELD_REF)
const pxPerUm = (objs, i, W) => objs[i][1] * (W / FIELD_REF);
// точка (µm) -> екран; cam - кое е в средата на картината
const toScreen = (x, y, cx, cy, s, W, H) => [W / 2 + (x - cx) * s, H / 2 + (y - cy) * s];
const fromScreen = (x, y, cx, cy, s, W, H) => [cx + (x - W / 2) / s, cy + (y - H / 2) / s];     // обратното на toScreen

/* ---------------- 4.12: времето на симулацията - едно за всичко (кадри, подсказки, съобщения, „Следващ след…“).
   Идва от кадрите: на живо - от часовника на браузъра, в прегледа на записа - от записа; затова прегледът е точен. */
const SIM = { now: 0, frame: 0, jobs: [] };                   // now - ms от зареждането (през 0,1 ms); frame - кадри досега
const lastFrame = {};
// колко време мина от предишния кадър на id (s, най-много 0,05 - след пауза не скача)
function frameDt(id) { const dt = Math.min(0.05, (SIM.now - (lastFrame[id] ?? 0)) / 1000); lastFrame[id] = SIM.now; return dt; }
// fn след ms по времето на симулацията (вместо setTimeout); cancel(j) - отказ
function later(ms, fn) { const j = { at: SIM.now + ms, fn }; SIM.jobs.push(j); return j; }
const cancel = j => { if (j) j.fn = null; };
function runJobs() {
  if (!SIM.jobs.length) return;
  const due = SIM.jobs.filter(j => j.at <= SIM.now && j.fn); SIM.jobs = SIM.jobs.filter(j => j.at > SIM.now && j.fn);
  for (const j of due) j.fn();
}
// един кадър за всички етапи (в реда, в който вървяха досега): frame(dt) и рисуването - само етапът на екрана;
// времето се мери за всеки (след връщане в етап кадърът не „скача“); накрая фокусът (stages.js). draw = false - без рисуване
const FRAME_ORDER = ["s3", "t3", "s4", "s5", "s1"];
function frameStep(t, draw = true) {
  SIM.now = t; SIM.frame++;
  runJobs();
  for (const k of FRAME_ORDER) { const dt = frameDt(k); if (!$(STAGES[k].el).hidden) { STAGES[k].frame(dt); if (draw) drawStage(k); } }
  focusFrame();
  if (draw && demoOn()) demoFrame();                         // голямата картина (проектор, филм) - demo.js
}
// с голямата картина етапът се рисува веднъж, в нейния размер, а тук - намалено копие (demo.js)
const drawStage = k => { if (demoOn() && STAGES[k].cv) demoStage(k); else STAGES[k].draw(); };
// цикълът на браузъра: на живо - кадър по часовника (и се записва); в прегледа - кадрите от записа (record.js)
const T0 = performance.now();
function frameLoop(now) {
  requestAnimationFrame(frameLoop);                          // първо: грешка в кадъра не спира цикъла
  if (REC.replay) REC.drive(now);
  else { const t = Math.round((now - T0) * 10) / 10; REC.frameT(t); frameStep(t); }
}

/* ---------------- часовникът на етапа (4.12: едно място): тече, докато етапът работи; в „Изпит“ при лимита -
   „Времето изтече“: push - записва се неуспешен опит (0 точки), после onEnd (прозорецът с резултата) */
function clockStep(key, dt, limit, onEnd, push = true) {
  const o = STAGES[key].st(), ss = o.session;
  if (!ss || ss.state !== "running" || o.paused) return;
  ss.t += dt;
  if (GAME.practice || ss.t < limit) return;
  ss.t = limit;
  if (push) o.results.push({ n: o.results.length + 1, t: limit, ok: false, done: false, attempts: ss.attempts, score: 0 });
  onEnd();
  if (ss.state === "running") ss.state = "expired";
}

/* ---------------- клавишите като джойстик: +1 / 0 / −1 по една ос; bp, bn - натиснат бутон на екрана; Shift - фино */
function ax(keys, p, n, bp = false, bn = false) {
  const h = k => k != null && [].concat(k).some(x => keys.has(x));
  return ((h(p) || bp) ? 1 : 0) - ((h(n) || bn) ? 1 : 0);
}
const fineK = keys => keys.has("shift") ? FINE : 1;
const keyAx = (keys, tool, axis, bp = false, bn = false) => ax(keys, KEYMAP[tool][axis][0], KEYMAP[tool][axis][1], bp, bn);
const keyXY = (keys, tool) => [keyAx(keys, tool, "x"), keyAx(keys, tool, "y")];

/* ---------------- клавиатура: едно място за всички етапи */
for (const k of Object.keys(STAGES)) STAGES[k].keys = new Set();      // натиснатите клавиши на етапа
const ARROW_KEYS = [" ", "enter", "arrowup", "arrowdown", "arrowleft", "arrowright"];
document.addEventListener("keydown", e => {
  const key = uiNow(); if (!key) return;
  const g = STAGES[key], k = keyOf(e);
  if (helpIsOpen(key)) { if (k === "h" || k === "escape") { helpClose(key); e.preventDefault(); } return; }
  if (e.target && e.target.tagName === "INPUT" && k !== "tab" && k !== "enter") return;
  // Space и Enter не бива да „натискат“ и фокусирания бутон (иначе действието се удвоява)
  if (ARROW_KEYS.includes(k)) e.preventDefault();
  if (k === "h") { helpOpen(key); return; }
  g.keys.add(k);
  if (e.repeat) return;
  if (g.key && g.key(k, e)) return;                          // клавишите, които са само на етапа
  if (["1", "2", "3", "4", "5"].includes(k)) setObjective(g, +k - 1);
  else if (k === "r") g.again();
  else if (k === "m" && g.handKey) toggleHand(key);
  else if (k === "g" && g.suction) g.suction();
  else if (k === "enter") { if (!$(`result${g.sfx}`).hidden) g.next(); else g.check(e); }
});
document.addEventListener("keyup", e => { for (const k of Object.keys(STAGES)) STAGES[k].keys.delete(keyOf(e)); });

/* ---------------- бутоните на етапа: обектив −/+, „Меню“, „Помощ“ (имената по окончанието на етапа) */
for (const key of Object.keys(STAGES)) {
  const g = STAGES[key], s = g.sfx;
  $(`obj${s}Minus`).onclick = () => setObjective(g, g.st().obj - 1); $(`obj${s}Plus`).onclick = () => setObjective(g, g.st().obj + 1);
  $(`rb${s}Menu`).onclick = () => showMenu(); $(`rb${s}Help`).onclick = () => helpOpen(key);
}

/* ---------------- бутони „задръж“ (▼ ▲, засмукване…): натиснат остава, докато пръстът не се пусне, дори да мръдне */
const HELD = [];                                             // [обект, свойство] - пускат се, ако прозорецът загуби фокуса
// o - друг обект вместо състоянието на етапа (фокусът): тогава без проверка дали етапът приема команди
function holdBtn(el, key, prop, o = null) {
  const g = STAGES[key], st = () => o || g.st();
  HELD.push([st, prop]);
  el.addEventListener("pointerdown", e => {
    if (!o && !g.accepts()) return;
    e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
    st()[prop] = true; if (!o) g.start(); el.classList.add("on");
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => el.addEventListener(ev, () => { st()[prop] = false; el.classList.remove("on"); }));
}
bindFocusBtns();                                             // ▼ / ▲ на фокуса (stages.js)
// 4.12: бутоните от общия панел (ui.js: buildControls) - инструментът, ▼ / ▲, засмукване / изтласкване, смукане
for (const key of Object.keys(STAGES)) {
  const g = STAGES[key], s = g.sfx;
  for (const t of g.tools || []) { const b = modeBtn(key, t); if (b) b.onclick = () => setTool(key, t); }
  for (const [id, prop] of [["btnDown", "holdDown"], ["btnUp", "holdUp"], ["btnAsp", "holdAsp"], ["btnExp", "holdExp"]]) if ($(id + s)) holdBtn($(id + s), key, prop);
  if (g.suction) $(`btnSuction${s}`).onclick = () => g.suction();
}
window.addEventListener("blur", () => {
  for (const k of Object.keys(STAGES)) STAGES[k].keys.clear();
  for (const [st, prop] of HELD) st()[prop] = false;
});

/* ---------------- мишка и пръсти в картината */
// opt.down(x, y, e) - какво е хванато (режим) или null; opt.move(режим, dx, dy, x, y) - влачене в пиксели;
// opt.hover(x, y) - курсорът без натиснат бутон; opt.click(x0, y0) - кратко щракване без влачене
const CLICK_PX = 5, CLICK_MS = 350;
// 4.12: събитията от картината минават през едно място (scopeIn) в единиците на картината - така се записват и
// прегледът на записа ги подава пак (record.js), без да зависи от размера на екрана
const SCOPES = {};
function scopeIn(id, type, pid, x, y, f = {}) { if (!REC.replay) REC.ev("scope", id, type, pid, x, y, f); SCOPES[id](type, pid, x, y, f); }
function bindScope(cv, key, opt) {
  const g = STAGES[key], ptr = new Map();
  let drag = null, pinch = null, wheel = 0;
  const r2 = v => Math.round(v * 100) / 100;
  const xy = e => { const r = cv.getBoundingClientRect(); return [r2(e.clientX - r.left), r2(e.clientY - r.top)]; };
  SCOPES[cv.id] = (type, pid, x, y, f) => {
    if (type === "down") {
      if (!g.accepts()) return;
      ptr.set(pid, [x, y]);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; drag = null; cv.classList.remove("dragging"); return; }
      const mode = opt.down ? opt.down(x, y, f) : null;
      drag = { x, y, x0: x, y0: y, t0: SIM.now, mode };
      cv.classList.add("dragging"); cv.style.cursor = opt.hover && opt.hover(x, y) === "move" ? "move" : "grabbing";
    } else if (type === "move") {
      if (!ptr.has(pid)) return;
      ptr.set(pid, [x, y]);
      if (pinch && ptr.size >= 2) {                            // щипване: обективът
        const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d > pinch.d * 1.3) { setObjective(g, g.st().obj + 1); pinch.d = d; } else if (d < pinch.d / 1.3) { setObjective(g, g.st().obj - 1); pinch.d = d; }
        return;
      }
      if (!drag) return;
      const dx = x - drag.x, dy = y - drag.y;
      if (dx || dy) { g.start(); opt.move(drag.mode, dx, dy, x, y, drag); }
      drag.x = x; drag.y = y;
    } else if (type === "up" || type === "cancel") {
      if (drag && type === "up" && opt.click && ptr.size === 1 && g.accepts()
          && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < CLICK_PX && SIM.now - drag.t0 < CLICK_MS) opt.click(drag.x0, drag.y0);
      ptr.delete(pid); if (ptr.size < 2) pinch = null;
      if (!ptr.size) { drag = null; cv.classList.remove("dragging"); }
    } else if (type === "wheel") {
      // обикновеното превъртане (колело, Magic Mouse, тъчпад) не сменя обектива - само щипването (ctrlKey)
      wheel += f.dy; const step = 25;
      while (wheel <= -step) { setObjective(g, g.st().obj + 1); wheel += step; }
      while (wheel >= step) { setObjective(g, g.st().obj - 1); wheel -= step; }
    }
  };
  const live = e => !REC.replay;
  cv.addEventListener("pointerdown", e => {
    if (!live(e) || !g.accepts()) return;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    scopeIn(cv.id, "down", e.pointerId, ...xy(e), { shiftKey: e.shiftKey });
  });
  cv.addEventListener("pointermove", e => {
    if (!live(e)) return;
    const [x, y] = xy(e);
    if (!ptr.has(e.pointerId)) { if (e.pointerType === "mouse" && opt.hover) cv.style.cursor = opt.hover(x, y); return; }   // само курсорът
    scopeIn(cv.id, "move", e.pointerId, x, y);
  });
  for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, e => { if (live(e) && ptr.has(e.pointerId)) scopeIn(cv.id, ev === "pointerup" ? "up" : "cancel", e.pointerId, ...xy(e)); });
  cv.addEventListener("wheel", e => { if (!live(e) || !e.ctrlKey) return; e.preventDefault(); scopeIn(cv.id, "wheel", 0, 0, 0, { dy: e.deltaY }); }, { passive: false });
}
// кратко щракване докарва върха на иглата дотук (етапи 2 и 5, „Упражнение“ или ниво 1; rules.ini [stage2] click_aim)
const clickAimOn = () => (GAME.practice || lvl2() === 1) && CLICK_AIM2;
// етапът, който е на екрана (етап 5 ползва кода на етапи 2–4: така той приема командите и пуска времето)
const here = () => STAGES[uiNow()];
// движение на инструмент или блюдо: само ако етапът приема команди и има движение; времето тръгва; blocked() - забрана
function canMove(key, dx, dy, blocked = null) {
  const g = STAGES[key];
  if (!g.accepts() || (!dx && !dy) || (blocked && blocked())) return false;
  g.start(); return true;
}
// натрупаното влачене на иглата се изпълнява плавно, с най-много PIP_DRAG_MAX µm/s; спира, ако иглата опре в ръба
// 4.12: иглата на етапи 2, 4 и 5 следва мишката: o.pend - колко остава (µm); pendTo - щракване (до точката to)
const pendAdd = (o, dx, dy) => { o.pend = [(o.pend || [0, 0])[0] + dx, (o.pend || [0, 0])[1] + dy]; };
const pendTo = (o, to, from) => { o.pend = [to[0] - from[0], to[1] - from[1]]; };
const pendStep = (o, dt, move) => { o.pend = stepPending(o.pend || [0, 0], dt, move, () => T3.off); };   // върхът е T3.off и на трите етапа
// 4.12: стрелки / джойстик: посоката (dx, dy) с големина v µm (за кадъра) - move(mx, my); start - тръгва времето
function joy(dx, dy, v, move, start = null) {
  if (!dx && !dy) return;
  if (start) start();
  const n = Math.hypot(dx, dy); move(dx / n * v, dy / n * v);
}
function stepPending(pend, dt, move, pos) {
  const len = Math.hypot(pend[0], pend[1]);
  if (len < 1e-3) return pend;
  const step = Math.min(len, PIP_DRAG_MAX * dt), mx = pend[0] / len * step, my = pend[1] / len * step, before = [...pos()];
  move(mx, my);
  const after = pos();
  return after[0] === before[0] && after[1] === before[1] ? [0, 0] : [pend[0] - mx, pend[1] - my];
}
