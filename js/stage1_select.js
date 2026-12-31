"use strict";
/* ============================================================ ЕТАП 1: преценка на ооцитите (снимки CC BY 4.0) */
const ST1_SPRITES = {"GV": {"w": 315, "h": 322, "c": [151.8, 168.6], "r": 96.7, "src": IMG["s1_GV"]}, "MI": {"w": 314, "h": 322, "c": [160.2, 161.4], "r": 108.7, "src": IMG["s1_MI"]}, "MII": {"w": 315, "h": 322, "c": [157.8, 169.8], "r": 91.0, "src": IMG["s1_MII"]}, "DEG": {"w": 315, "h": 322, "c": [173.4, 161.4], "r": 98.2, "src": IMG["s1_DEG"]}, "A_a": {"w": 280, "h": 242, "c": [136.2, 125.4], "r": 61.9, "src": IMG["s1_A_a"]}, "A_b": {"w": 287, "h": 242, "c": [143.4, 118.2], "r": 70.2, "src": IMG["s1_A_b"]}, "A_c": {"w": 286, "h": 242, "c": [141.0, 121.8], "r": 65.2, "src": IMG["s1_A_c"]}, "A_d": {"w": 286, "h": 242, "c": [139.8, 121.8], "r": 66.1, "src": IMG["s1_A_d"]}, "A_e": {"w": 287, "h": 242, "c": [143.4, 108.6], "r": 70.5, "src": IMG["s1_A_e"]}, "A_f": {"w": 287, "h": 242, "c": [149.4, 115.8], "r": 59.4, "src": IMG["s1_A_f"]}, "A_g": {"w": 273, "h": 242, "c": [133.8, 135.0], "r": 59.7, "src": IMG["s1_A_g"]}, "A_h": {"w": 280, "h": 240, "c": [144.6, 103.8], "r": 66.4, "src": IMG["s1_A_h"]}, "A_i": {"w": 287, "h": 240, "c": [155.4, 121.8], "r": 60.8, "src": IMG["s1_A_i"]}, "A_j": {"w": 286, "h": 240, "c": [139.8, 114.6], "r": 56.8, "src": IMG["s1_A_j"]}, "A_k": {"w": 286, "h": 240, "c": [133.8, 121.8], "r": 64.1, "src": IMG["s1_A_k"]}, "A_l": {"w": 287, "h": 240, "c": [143.4, 123.0], "r": 73.5, "src": IMG["s1_A_l"]}, "A_m": {"w": 287, "h": 240, "c": [149.4, 113.4], "r": 73.0, "src": IMG["s1_A_m"]}, "A_n": {"w": 273, "h": 240, "c": [142.2, 114.6], "r": 68.2, "src": IMG["s1_A_n"]}};
const ANOM1 = { b: T("Вакуола"), c: T("Гранулирана цитоплазма"), d: T("Тъмна цитоплазма"), e: T("SER клъстер"), f: T("Неравна мембрана"),
  g: T("Рефрактилно телце"), h: T("Овална zona"), i: T("Частици в PVS"), j: T("Голямо PVS"), k: T("Дебела zona"), l: T("Голямо полярно телце"),
  m: T("Малко полярно телце"), n: T("Фрагментирано полярно телце") };
const MAT1 = { MII: "MII", MI: "MI", GV: "GV", DEG: T("дегенериран") };
// DROP_R: капката на етап 1 е по-голяма, за да са ооцитите раздалечени и на 20x да се вижда по един (4.7)
const C1 = { IMMATURE: 0.2, DEGEN: 0.08, CLEAN: 0.31, DROP_R: 1150, STAGE_SPEED: 400, COUNT: 10, MAXN: 12, GAP: 380, ORIENT_TOL_H: 0.5 };
// къде е полярното телце на снимките на зрелите ооцити: ъгъл в градуси (0 = вдясно, 90 = надолу), по снимката;
// при липса - 270 (горе). Ориентирането на телцето на 12 или 6 часа се оценява при MII (4.9, по шефа)
const ST1_PB = { MII: 225, A_a: 268, A_b: 270, A_c: 280, A_d: 280, A_e: 272, A_f: 275, A_g: 270, A_h: 265, A_i: 270, A_j: 285, A_k: 270, A_l: 258, A_m: 280, A_n: 285 };
// часът и грешката - общите от oocyte.js (clockOf, orientErr), както в етапи 3 и 5
function pbClock1(o) { const a = ST1_PB[o.key] ?? 270; return clockOf((o.flip ? 180 - a : a) * Math.PI / 180 + o.rot); }
const pbOk1 = o => orientErr(pbClock1(o)) <= C1.ORIENT_TOL_H;     // rules.ini [stage1]
const Q = { obj: 2, D: [0, 0], items: [], sel: -1, paused: true, results: [] };
// подсказки „на какво да се гледа“ (бутон „Покажи отговора“, само в режим „Упражнение“); текстовете - за потвърждение от биолозите
const HINT_MAT1 = {
  MII: T("Зрял: има полярно телце в пространството под zona; не се вижда ядро."),
  MI: T("Незрял (MI): няма полярно телце и не се вижда ядро."),
  GV: T("Незрял (GV): в цитоплазмата се вижда голямо кръгло ядро (зародишен мехур)."),
  DEG: T("Дегенериран: тъмна, свита или разпадаща се цитоплазма."),
};
const HINT_ANOM1 = {
  b: T("кръгло прозрачно мехурче в цитоплазмата"), c: T("груба зърнистост на цитоплазмата, често по-тъмен център"),
  d: T("цялата цитоплазма е по-тъмна от обичайното"), e: T("плосък гладък диск в цитоплазмата"),
  f: T("очертанието на цитоплазмата не е гладко и кръгло"), g: T("малко ярко, пречупващо светлината телце в цитоплазмата"),
  h: T("zona pellucida е овална, а не кръгла"), i: T("зърна или отломки между мембраната и zona"),
  j: T("широко пространство между цитоплазмата и zona"), k: T("zona pellucida е по-дебела от обичайното"),
  l: T("полярното телце е необичайно голямо"), m: T("полярното телце е необичайно малко"), n: T("полярното телце е разпаднато на части"),
};
// скала за оценка: [от колко точки нагоре, име]; rules.ini [grades]
let GRADES = [[95, T("Отличен 6")], [87, T("Много добър 5")], [79, T("Добър 4")], [70, T("Среден 3")], [0, T("Слаб 2")]];
function gradeOf(points) { for (const [min, name] of GRADES) if (points >= min) return T(name); return ""; }

const CV1 = { g: null, W: 1, H: 1 };                  // 4.12: картината на етап 1 (g, W, H)
const imgs1 = {};
for (const [k, v] of Object.entries(ST1_SPRITES)) { const im = new Image(); im.src = v.src; imgs1[k] = im; }
const scale1 = () => pxPerUm(OBJ2, Q.obj, CV1.W);              // 4.12: мащабът, мишката, клавиатурата - controls.js
const v2s1 = (x, y) => toScreen(x, y, Q.D[0], Q.D[1], scale1(), CV1.W, CV1.H);
const accepts1 = () => !Q.paused && Q.session.state === "running";   // само след „Старт“
const limit1 = () => lim(1) * Q.items.length;
function start1() { /* хронометърът тръгва само от бутона „Старт“ (4.7) */ }
function go1() {
  if (!Q.session || Q.session.state !== "ready") return;
  Q.session.state = "running"; $("start1").hidden = true; lock1(); select1(Q.sel);
}
function lock1() {
  const locked = !Q.session || Q.session.state === "ready";
  $("q1Work").classList.toggle("locked", locked); $("q1Left").classList.toggle("locked", locked); $("btnCheck1").disabled = locked;
  $("obj1Minus").disabled = locked; $("obj1Plus").disabled = locked;
}
function makeItem1() {
  // зрялост и аномалии по честотата на живо (настройки в правилата)
  const r = rnd(); let mat = "MII";
  if (r < C1.DEGEN) mat = "DEG"; else if (r < C1.DEGEN + C1.IMMATURE) mat = rnd() < 0.5 ? "MI" : "GV";
  let key = mat, anom = [];
  if (mat === "MII") {
    if (rnd() < C1.CLEAN) key = rnd() < 0.5 ? "MII" : "A_a";
    else { const ks = Object.keys(ANOM1), a = ks[rPick(ks.length)]; key = "A_" + a; anom = [a]; }
  }
  return { key, mat, anom, rot: rnd() * 2 * Math.PI, flip: rnd() < 0.5, ans: { mat: null, anom: new Set(), none: false }, ok: false, shown: false };
}
function newEx1() {
  const n = Math.max(1, Math.min(C1.MAXN, CNT.s1));
  Q.items = [];
  // раздалечени ооцити; ако не се поберат, разстоянието постепенно намалява
  for (let gap = C1.GAP; Q.items.length < n && gap >= 2 * ZONA_OUT + 20; gap -= 40) {
    for (let k = 0; k < 4000 && Q.items.length < n; k++) {
      const rr = (C1.DROP_R - 170) * Math.sqrt(rnd()), a = rnd() * 2 * Math.PI, p = [rr * Math.cos(a), rr * Math.sin(a)];
      if (Q.items.some(o => Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1]) < gap)) continue;
      Q.items.push({ ...makeItem1(), pos: p });
    }
  }
  // номерата вървят отляво надясно, отгоре надолу - по-лесно се намират
  Q.items.sort((a, b) => (Math.round(a.pos[1] / 300) - Math.round(b.pos[1] / 300)) || (a.pos[0] - b.pos[0]));
  Q.items.forEach((o, i) => { o.no = i + 1; });
  Q.obj = 2; Q.D = [...Q.items[0].pos]; Q.sel = 0; Q.session = { t: 0, state: "ready" };
  clearMsgs("s1");
  $("start1Info").textContent = `${Q.items.length} ${Q.items.length === 1 ? T("ооцит") : T("ооцита")} · ` +
    (GAME.practice ? T("упражнение, без лимит") : T`${limit1()} s за всички`);
  $("start1").hidden = false;
  buildStrip1(); where1(); panel1(); lock1(); ui1();
}
function where1() {
  setWhere("s1", T("Етап 1: преценка на ооцитите"), [nOocytes(Q.items.length)]);
}
/* ---------------- оценката в дясната лента */
(function buildAnom1() {
  $("q1Anom").innerHTML = Object.entries(ANOM1).map(([k, v]) => `<label class="anom"><input type="checkbox" data-a="${k}"> ${v}</label>`).join("");
})();
function buildStrip1() {
  $("q1Strip").innerHTML = Q.items.map((o, i) => T`<button class="btn" data-i="${i}" title="Ооцит ${o.no}">${o.no}</button>`).join("");
}
$("q1Strip").addEventListener("click", e => { const b = e.target.closest(".btn"); if (b && accepts1()) select1(+b.dataset.i); });
function strip1() {
  $("q1Strip").querySelectorAll(".btn").forEach(b => {
    const o = Q.items[+b.dataset.i]; if (!o) return;
    b.setAttribute("aria-pressed", +b.dataset.i === Q.sel);
    b.classList.toggle("done", o.ok); b.classList.toggle("seen", !o.ok && answered1(o));
    b.textContent = o.ok ? `${o.no}✓` : String(o.no);
  });
}
function panel1() {
  const o = Q.items[Q.sel];
  $("q1Panel").hidden = !o;
  $("q1SelTitle").textContent = o ? T`Ооцит ${o.no} от ${Q.items.length}${o.ok ? " ✓" : ""}` : T("Избери ооцит");
  strip1();
  if (!o) return;
  $("q1Mat").querySelectorAll(".btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === o.ans.mat));
  // аномалиите се показват само при MII - иначе са скрити, за да не подвеждат
  $("q1AnomBox").hidden = o.ans.mat !== "MII";
  $("q1Orient").hidden = o.ans.mat !== "MII";
  $("q1None").checked = o.ans.none;
  $("q1Anom").querySelectorAll("input").forEach(c => { c.checked = o.ans.anom.has(c.dataset.a); });
  $("btnShow1").hidden = !GAME.practice;
  showAnswer1(o.shown);
}
function showAnswer1(on) {
  const o = Q.items[Q.sel], box = $("answer1");
  if (!o || !on) { box.hidden = true; return; }
  const parts = [T`<p><b>Вярно: ${MAT1[o.mat]}${o.mat === "MII" ? (o.anom.length ? " – " + o.anom.map(a => ANOM1[a].toLowerCase()).join(", ") : T(", без аномалии")) : ""}</b></p>`,
    `<p class="hint">${HINT_MAT1[o.mat]}</p>`];
  for (const a of o.anom) parts.push(`<p class="hint">${ANOM1[a]}: ${HINT_ANOM1[a]}.</p>`);
  if (o.mat === "MII") parts.push(`<p class="hint">${T`Полярното телце сега е на ${pbClock1(o).toFixed(1)} ч: завърти го на 12 или 6.`} ${T("Вретеното на делене е до полярното телце: на 12 или 6 часа иглата, която влиза на 3 часа, не го засяга.")}</p>`);
  box.innerHTML = parts.join(""); box.hidden = false;
}
$("btnShow1").onclick = () => { const o = Q.items[Q.sel]; if (!o || !accepts1() || !GAME.practice) return; o.shown = true; showAnswer1(true); };
function done1() {
  const o = Q.items[Q.sel]; if (!o || !accepts1()) return;
  if (!answered1(o)) {
    say([o.ans.mat ? T("Отбележи аномалиите или „Без аномалии“.") : T("Първо избери зрялостта.")], "warn", 2600); return;
  }
  o.ok = true;
  const n = Q.items.length, next = [...Array(n).keys()].map(k => (Q.sel + 1 + k) % n).find(i => !Q.items[i].ok);
  if (next === undefined) { check1(false); return; }
  select1(next);
}
$("btnDone1").onclick = () => done1();
$("btnStart1").onclick = () => go1();
$("q1Mat").querySelectorAll(".btn").forEach(b => { b.onclick = () => {
  const o = Q.items[Q.sel]; if (!o || !accepts1()) return;
  o.ans.mat = b.dataset.v;
  if (o.ans.mat !== "MII") { o.ans.anom.clear(); o.ans.none = false; }   // смяна от MII: аномалиите се изчистват
  panel1(); ui1();
}; });
$("q1None").onchange = e => { const o = Q.items[Q.sel]; if (!o || !accepts1()) { panel1(); return; } start1(); o.ans.none = e.target.checked; if (o.ans.none) o.ans.anom.clear(); panel1(); ui1(); };
$("q1Anom").addEventListener("change", e => {
  const o = Q.items[Q.sel], a = e.target.dataset.a; if (!o || !a) return;
  if (!accepts1()) { panel1(); return; }
  start1(); if (e.target.checked) { o.ans.anom.add(a); o.ans.none = false; } else o.ans.anom.delete(a); panel1(); ui1();
});
const answered1 = o => !!o.ans.mat && (o.ans.mat !== "MII" || o.ans.none || o.ans.anom.size > 0);
function select1(i) { Q.sel = i; const o = Q.items[i]; if (o) Q.D = [...o.pos]; panel1(); }
// оценка и отчет: всеки ооцит носи и дали е показан отговорът
/* ---------------- проверка и отчет */
function score1(o) {
  const SC = SCORE.s1, lost = [];
  if (!o.ans.mat) return { score: 0, lost: [[T("не е оценен"), 100]] };
  if (o.ans.mat !== o.mat) {
    if (o.mat !== "MII" && o.ans.mat === "MII") lost.push([T("незрял/дегенериран, определен като MII"), SC.immature_as_mii]);
    else if (o.mat === "MII") lost.push([T("MII, определен като незрял"), SC.mii_as_immature]);
    else lost.push([T("друга грешка в зрялостта"), SC.wrong_maturity]);
  }
  if (o.mat === "MII" && o.ans.mat === "MII") {
    for (const a of o.anom) if (!o.ans.anom.has(a)) lost.push([T`пропусната: ${ANOM1[a].toLowerCase()}`, SC.missed_anomaly]);
    for (const a of o.ans.anom) if (!o.anom.includes(a)) lost.push([T`излишна: ${ANOM1[a].toLowerCase()}`, SC.false_anomaly]);
    if (!pbOk1(o)) lost.push([T`телцето е на ${pbClock1(o).toFixed(1)} ч, не на 12 или 6`, SC.pb_position]);
  }
  return { score: Math.max(0, 100 - lost.reduce((x, l) => x + l[1], 0)), lost };
}
function check1(expired) {
  if (!expired) {
    if (!accepts1()) return;
    const missing = Q.items.filter(o => !answered1(o)).map(o => o.no);
    if (missing.length) { Q.missingToast = true; say([T`Не са оценени: ооцит ${missing.join(", ")}.`, T("За всеки отбележи зрялостта, а за MII и аномалиите (или „Без аномалии“).")], "warn", 3600); select1(missing[0] - 1); return; }
  }
  Q.session.state = expired ? "expired" : "done";
  const rows = Q.items.map(o => {
    const r = score1(o), ans = o.ans.mat ? MAT1[o.ans.mat] + (o.ans.mat === "MII" ? (o.ans.anom.size ? ": " + [...o.ans.anom].map(a => ANOM1[a].toLowerCase()).join(", ") : T(", без аномалии")) : "") : "–";
    const truth = MAT1[o.mat] + (o.mat === "MII" ? (o.anom.length ? ": " + o.anom.map(a => ANOM1[a].toLowerCase()).join(", ") : T(", без аномалии")) : "");
    o.score = r.score;
    return `<tr><td>${o.no}</td><td>${ans}${o.shown ? T(" <small>(показан отговор)</small>") : ""}</td><td>${truth}</td>${GAME.practice ? "" : `<td><b>${r.score}</b></td>`}</tr>`;
  });
  Q.results = Q.items.map(o => ({ n: o.no, score: o.score, done: true }));
  resultBox("s1", !expired, expired ? T`Времето изтече (${limit1()} s)` : T`Готово! ${Q.items.length} ${Q.items.length === 1 ? T("ооцит") : T("ооцита")} за ${Q.session.t.toFixed(1)} s`, T`<table class="report"><thead><tr><th>Ооцит</th><th>Твоята оценка</th><th>Вярно</th>${GAME.practice ? "" : T("<th>Точки</th>")}</tr></thead>
    <tbody>${rows.join("")}</tbody></table>${GAME.practice ? "" : `<p><b>${avgLine(Q.results, Q.items.length)}</b></p>`}`);
  panel1(); ui1();
}
/* ---------------- показания и рисуване */
function ui1() {
  if (!Q.session) return;
  const ss = Q.session;
  $("timerTitle1").textContent = GAME.practice ? T("Време (упражнение)") : T`Време за ${Q.items.length} ${Q.items.length === 1 ? T("ооцит") : T("ооцита")}`;
  renderTimer("s1", ss.t, limit1(), ss.state === "done" ? ss.t : null);
  renderStatus("s1", ss, { ready: T("Тръгва след „Старт“"), running: T("Оценявай ооцитите"), done: T("Готово") });
  setRow("q1Count", String(Q.items.length)); setRow("q1Done", T`${Q.items.filter(o => o.ok).length} от ${Q.items.length}`);
  if (Q.items.every(answered1) && Q.missingToast) { $("toast1").hidden = true; Q.missingToast = false; }
  const so = Q.items[Q.sel];
  if (so && so.ans.mat === "MII") {
    const ok = pbOk1(so); $("q1OrientNow").textContent = ok ? T("✓ на място") : T`сега: ${pbClock1(so).toFixed(1)} ч`;
    $("q1OrientNow").className = ok ? "hint ok" : "hint";
  }
  objUi("s1", "q1Obj");
}
function draw1() {
  const g = CV1.g, s = scale1();
  g.fillStyle = COL3.oil; g.fillRect(0, 0, CV1.W, CV1.H);
  drawDrop(g, ...v2s1(0, 0), C1.DROP_R, s, C.medium);
  const V = { P: p => v2s1(p[0], p[1]), s };                 // изгледът за oocyte.js
  Q.items.forEach((o, i) => {
    const sp = ST1_SPRITES[o.key], im = imgs1[o.key], [cx, cy] = v2s1(o.pos[0], o.pos[1]), k = s * OOPL / sp.r, R = ZONA_OUT * s;
    if (cx < -2 * R || cy < -2 * R || cx > CV1.W + 2 * R || cy > CV1.H + 2 * R) return;
    if (im.complete) {
      g.save(); g.translate(cx, cy); g.rotate(o.rot); if (o.flip) g.scale(-1, 1);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      g.drawImage(im, -sp.c[0] * k, -sp.c[1] * k, sp.w * k, sp.h * k); g.restore();
    }
    if (i === Q.sel) {
      drawRing(g, cx, cy, R + 6 * s);
      if (o.ans.mat === "MII") drawClockTicks(g, V, o.pos);   // марките 12 и 6 (като в етап 3)
    }
    drawBadge(g, cx, cy, R, o.no, o.ok);                      // номер; зелен, когато е оценен
  });
  drawScopeFrame(g, CV1.W, CV1.H, s, false);
}
/* ---------------- вход */
const cv1 = $("cv1");
function resize1() { [CV1.W, CV1.H, CV1.g] = fitCanvas(cv1, "scope1"); }
watchScope("s1", resize1);
bindScope(cv1, "s1", {                                        // 4.12: общо в controls.js - щракване избира ооцита, влачене мести блюдото
  down: (x, y) => {
    const s = scale1(), hit = Q.items.findIndex(o => { const [cx, cy] = v2s1(o.pos[0], o.pos[1]); return Math.hypot(x - cx, y - cy) < ZONA_OUT * s; });
    if (hit >= 0) { Q.sel = hit; panel1(); }
    return "dish";
  },
  move: (m, dx, dy) => { const s = scale1(); Q.D = [Q.D[0] - dx / s, Q.D[1] - dy / s]; },
});
function setObj1(i) { setObjective(STAGES.s1, i); }
for (const [id, prop] of [["rot1L", "rotL"], ["rot1R", "rotR"]]) holdBtn($(id), "s1", prop);
$("btnCheck1").onclick = () => check1(false);
$("btnNew1").onclick = () => newEx1(); $("res1Next").onclick = () => newEx1();
// „Какво ново“: от бутона в менюто; при първо отваряне на нова версия се показва веднъж само (4.9)
const NEWS_VER = APP_VER;                          // сменя се при всяко допълване - прозорецът се показва пак веднъж
function newsOpen() { $("news").hidden = false; $("newsClose").focus(); }
function newsClose() { $("news").hidden = true; try { localStorage.setItem("icsi_news", NEWS_VER); } catch (e) { /* няма достъп */ } }
$("menuNews").onclick = newsOpen; $("newsClose").onclick = newsClose;
$("news").addEventListener("click", e => { if (e.target === $("news")) newsClose(); });
document.addEventListener("keydown", e => { if (!$("news").hidden && (keyOf(e) === "escape" || keyOf(e) === "enter")) { e.preventDefault(); e.stopImmediatePropagation(); newsClose(); } }, true);
(function newsOnce() {
  // прегледът на запис: както е било при записа
  if (REC.replay) { if (REC.data.news) newsOpen(); return; }
  let seen = null; try { seen = localStorage.getItem("icsi_news"); } catch (e) { REC.data.news = false; return; }   // без памет - не досажда
  REC.data.news = seen !== NEWS_VER; if (REC.data.news) newsOpen();
})();
const keys1 = STAGES.s1.keys;
function open1() { resize1(); newEx1(); helpOpen("s1"); $("help1Close").textContent = T("Към упражнението"); }   // 4.12: openStage (ui.js)
function frame1(dt) {                                       // 4.12: от общия цикъл (controls.js: frameLoop)
  if (CV1.g && Q.session) {
    if (accepts1()) {
      const [dx, dy] = keyXY(keys1, "dish");
      joy(dx, dy, C1.STAGE_SPEED * dt, (mx, my) => { Q.D = [Q.D[0] + mx, Q.D[1] + my]; });
      // въртене на текущия ооцит (както се завърта с пипетата под микроскопа, тук в равнината на снимката)
      const rt = ax(keys1, "e", "q", Q.rotR, Q.rotL), o = Q.items[Q.sel];
      if (rt && o) o.rot += rt * (keys1.has("shift") ? 0.4 : 1.6) * dt;
    }
    const ss = Q.session;
    clockStep("s1", dt, limit1(), () => check1(true), false);
    uiTick("s1", dt);
  }
}
