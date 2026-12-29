"use strict";
/* ============================================================ ЕТАП 4: инжектиране */
// координати в µm: центърът на ооцита е (0, 0); височината е над дъното на блюдото
const C4 = {
  ZONA_OUT: 78, ZONA_IN: 62, OOPL: 53, PB_R: 6.5, PB_D: 57.5, EQ: 78, TIP_R: 3.5,
  ZONA_BREAK: 10, MEM_BREAK: 6, LYSIS: 35, MEDIUM_TOL: 20, HEIGHT_TOL: 10,        // rules.ini [stage4]
  OFF_EQ_FREE: true,                                   // 4.11: извън екватора - свободно; докосване = голяма грешка
  FLOW_MAX: 22, TAU: 0.35, PIP_SPEED: 60, Z_SPEED: 30, SPERM_U: 10,         // 4.10: сперматозоидът е малко по-навътре в иглата (беше 6)
  // 4.10 (Тихомир): пробиване само откъм иглата, до ±ENTRY_BAND µm от хоризонталната ос; вътрешната мембрана поддава и при
  // натиск, когато върхът стигне MEM_PUSH от пътя през цитоплазмата (0 - само със засмукване); PB_JITTER - телцето около 12 / 6
  ENTRY_BAND: 20, MEM_PUSH: 0.65, PB_JITTER: 15,
  // 27.11 (докторът): сперматозоидът се оставя малко след средата (около 2/3 навътре); 0 - мембраната откъм иглата, 1 - отсрещната
  DEPTH_MIN: 0.45, DEPTH_MAX: 0.8,                                           // rules.ini [stage4] sperm_depth_min / max
};
// колко навътре е оставен сперматозоидът (дял от цитоплазмата по пътя на иглата) и бележка/наказание, ако е извън зоната
function spermDepth4() { return U.sperm.pos ? (C4.OOPL - sd4() * U.sperm.pos[0]) / (2 * C4.OOPL) : null; }
function depthNote4() {
  const f = spermDepth4();
  if (f == null || U.sperm.loc !== "ooplasm") return null;
  const pct = Math.round(f * 100), lo = Math.round(C4.DEPTH_MIN * 100), hi = Math.round(C4.DEPTH_MAX * 100);
  if (f < C4.DEPTH_MIN) { penalize(U.pen, "too_shallow"); return T`Сперматозоидът е оставен твърде плитко: ${pct} % навътре (правилно: ${lo}–${hi} %, малко след средата).`; }
  if (f > C4.DEPTH_MAX) { penalize(U.pen, "too_deep"); return T`Сперматозоидът е оставен твърде дълбоко: ${pct} % навътре (правилно: ${lo}–${hi} %, малко след средата).`; }
  return null;
}
const U = { paused: true, obj: 3, results: [], n: 1, load: 1, queue: [] };      // n: ооцити в серията; load: в иглата
let W4 = 1, H4 = 1, ctx4 = null, toast4Timer = 0, pend4 = [0, 0];
const keys4 = new Set();
const sd4 = () => -S.side;                               // откъде идва иглата: +1 отдясно (десняк)
const scale4 = () => OBJ2[U.obj][1] * (W4 / FIELD_REF);
let OFF4 = [0, 0], FOCUS4 = 78, TOAST4 = "toast4";       // етап 5 мести ооцита в кадъра, фокуса и съобщенията
const w2s4 = (x, y) => [W4 / 2 + (x + OFF4[0]) * scale4(), H4 / 2 + (y + OFF4[1]) * scale4()];
const accepts4 = () => !U.paused && (U.session.state === "ready" || U.session.state === "running");

function newCell4() {
  U.F = C4.EQ;
  stopAutoNext("s4");
  const sd = sd4();
  U.tip = [sd * (C4.ZONA_OUT + 45), 0]; U.z = C4.EQ; pend4 = [0, 0];
  U.zona = { pierced: false, dent: 0, ang: sd > 0 ? 0 : Math.PI };
  U.mem = { broken: false, inv: 0, asp: 0, ang: U.zona.ang };
  U.cyto = 0; U.flow = 0; U.medIn = 0;
  U.poly = false;
  if ((U.n > 1 && U.results.length >= U.n) || U.results.fatal) { U.results = []; U.queue = []; }      // серията е завършена или спряна: нова
  if (U.queue.length) {                                  // следващият от иглата
    const q = U.queue.shift(); U.sperm = { u: q.u, out: false, loc: null, pos: null };
    if (q.u > 15) setTimeout(() => toast4([T`Следващият сперматозоид е на ${q.u.toFixed(0)} µm от върха.`, T("Преди да влезеш в ооцита, изтласкай леко навън, докато дойде до върха.")], "info", 4200), 900);
  } else {                                               // зареждане: по един за всеки оставащ ооцит, до избрания брой
    const left = Math.max(1, U.n - U.results.length), m = Math.max(1, Math.min(U.load, left));
    U.sperm = { u: C4.SPERM_U, out: false, loc: null, pos: null };
    U.queue = Array.from({ length: m - 1 }, (_, i) => ({ u: C4.SPERM_U + 28 * (i + 1) }));
  }
  U.opposite = false; U.damaged = false; U.heightWarn = 0; U.inside = false; U.withdrawn = false;
  U.pb = U.pb === 12 ? 6 : U.pb === 6 ? 12 : (Math.random() < 0.5 ? 12 : 6);      // 4.10: при всеки опит - другото положение
  const jit = (Math.random() * 2 - 1) * C4.PB_JITTER * Math.PI / 180;           // и малко встрани от 12 / 6
  U.cell = makeCell([0, 0], 900); U.cell.q = qMul(qAxisAngle([0, 0, 1], jit), U.pb === 6 ? [1, 0, 0, 0] : qAxisAngle([0, 0, 1], Math.PI)); U.cell.M = qMat(U.cell.q);
  U.reout = false; U.bend = {}; U.shard = null;
  if (rStart()) {                                         // 4.10: случаен старт - на фокус е ооцитът (с holding пипетата) или иглата
    U.obj = rPick(OBJ.length); U.z = Math.max(5, Math.min(160, C4.EQ + rOff()));
    if (rFocus()) U.F = Math.random() < 0.5 ? C4.EQ : U.z;
  }
  U.session = { t: 0, state: "ready", attempts: 0 };
  U.pen = newPen("s4");
  $("result4").hidden = true; $("toast4").hidden = true; showLastCheck("lastCheck4", null);
  where4(); ui4();
}
// иглата на етап 4 (общ клас Needle, 4.11)
const PIP4 = new Needle({ o: () => U, zKey: "z", bendKey: "bend", label: v => T`Игла: ${v}`, floor: () => 0, zMax: () => 160 });
function breakNeedle4() {
  // счупена игла: сперматозоидите в нея се губят; оценката за етапа е Слаб 2 (както в етапи 2, 3 и 5)
  penalize(U.pen, "needle_broken");
  U.shard = newShard(U.tip, sd4(), 14, 2.5);             // 4.11: отчупеното парче на дъното
  U.sperm = { u: 0, out: false, none: true, loc: null, pos: null }; U.queue = []; U.cyto = 0;
  if (!brokenBig(T("Иглата се счупи от натиска в дъното."), "s4")) toast4([T("Иглата се счупи от натиска в дъното!"), T("Сперматозоидите в нея са изгубени. След малко ще бъде сменена с нова.")], "err", 3000);
  U.bend.onSwap = () => {
    U.z = 20; U.sperm = { u: C4.SPERM_U, out: false, loc: null, pos: null };
    toast4([T("Иглата е сменена с нова, със сперматозоид."), T("Вдигни я до екватора (U).")], "info", 2600);
  };
}
function bendHint4() { toast4([T("Върхът се огъва нагоре!"), T("Още натиск ще счупи иглата: вдигни я (U).")], "warn", 2400); }
let lastBottomHint4 = 0;
function bottomHint4() {
  const now = performance.now();
  if (now - lastBottomHint4 < 3000) return;
  lastBottomHint4 = now;
  toast4([T("Върхът опря дъното и се влачи напред."), T("Ако продължиш, ще се огъне нагоре и ще се счупи: вдигни я.")], "warn", 2600);
}
function newSeries4() { U.results = []; U.queue = []; newCell4(); }
function queueStep4(delta) {
  // чакащите в иглата се движат с течността; излязъл, докато иглата е в ооцит с вече инжектиран - два в един ооцит
  if (!U.queue.length || !delta) return;
  for (const q of U.queue) q.u -= delta;
  while (U.queue.length && U.queue[0].u <= 0) {
    U.queue.shift();
    const r = Math.hypot(U.tip[0], U.tip[1]);
    if (U.zona.pierced && r < C4.ZONA_OUT && U.sperm.out) {
      U.poly = true; penalize(U.pen, "two_sperm");
      toast4([T("Втори сперматозоид влезе в същия ооцит!"), T("Два сперматозоида в един ооцит: клетката е 0 точки.")], "err", 4200);
    } else { penalize(U.pen, "spilled"); toast4([T("Сперматозоид излезе от иглата в средата и е изгубен.")], "warn", 3000); }
  }
}
function where4() {
  $("where").textContent = T`Етап 4: инжектиране (${U.n > 1 ? T`${U.n} ооцита, ` : ""}${U.load > 1 ? T`${U.load} в иглата, ` : ""}${S.side < 0 ? T("десняк") : T("левак")}${GAME.practice ? T(", упражнение") : ""})`;
  $("title4").textContent = $("where").textContent + T(" · версия 4.11.1");
}
function start4() { if (U.session.state === "ready") U.session.state = "running"; }
function toast4(lines, kind, ms) {
  const t = $(TOAST4);
  t.innerHTML = lines.map(l => `<div>${l}</div>`).join("");
  t.className = "toast " + (kind === "err" ? "" : kind);
  t.hidden = false; clearTimeout(toast4Timer);
  toast4Timer = setTimeout(() => { t.hidden = true; }, ms || 3000);
}

/* ---------------- движение на иглата: zona, фунията на мембраната, отсрещната страна */
// докосва ли върхът (на височина U.z) ооцита - сечението на сферата на тази височина е по-малко от екватора
function contact4(p = U.tip) {
  const dz = U.z - C4.EQ; if (Math.abs(dz) >= C4.ZONA_OUT + C4.TIP_R) return false;
  const rc = Math.sqrt(Math.max(0, (C4.ZONA_OUT + C4.TIP_R) ** 2 - dz * dz));
  return Math.hypot(p[0], p[1]) < rc;
}
function offEqContact4() {
  penalize(U.pen, "off_equator");
  if (bigError([T`Иглата докосна ооцита извън екватора (${(U.z - C4.EQ) > 0 ? "+" : "−"}${Math.abs(U.z - C4.EQ).toFixed(0)} µm) и го повреди.`,
                T("Иглата трябва да е на екватора (U / O), преди да доближи ооцита.")])) return;
  toast4([T("Иглата докосна ооцита извън екватора и го повреди!"), T("Иглата трябва да е на екватора (U / O), преди да доближи ооцита.")], "err", 3000);
}
function moveTip4(dx, dy) {
  if (!accepts4() || (!dx && !dy)) return;
  start4();
  let p = [U.tip[0] + dx, U.tip[1] + dy];
  const hx = W4 / 2 / scale4() * 0.95, hy = H4 / 2 / scale4() * 0.95;          // остава в кадъра
  p = [Math.max(-hx, Math.min(hx, p[0])), Math.max(-hy, Math.min(hy, p[1]))];
  let r = Math.hypot(p[0], p[1]);
  const surf = C4.ZONA_OUT + C4.TIP_R;
  if (!U.zona.pierced && r < surf) {
    const inward = (p[0] * dx + p[1] * dy) < 0;
    if (Math.abs(U.z - C4.EQ) > C4.HEIGHT_TOL && C4.OFF_EQ_FREE) {
      // 4.11 (Тихомир, 23.12): извън екватора иглата се движи свободно; минава над (под) ооцита, ако на тази височина
      // не го докосва; докосне ли го - повреда, голяма грешка
      if (contact4(p)) { U.tip = p; offEqContact4(); return; }
    } else if (Math.abs(U.z - C4.EQ) > C4.HEIGHT_TOL) {
      // не е на екватора: върхът се плъзга по zona, вместо да влезе ([stage4] off_equator_free = no - както до 4.10.1)
      p = [p[0] / r * surf, p[1] / r * surf]; r = surf;
      if (inward && performance.now() - U.heightWarn > 2500) {
        U.heightWarn = performance.now(); penalize(U.pen, "inj_height");
        toast4([T("Иглата не е на екватора и се плъзга по zona."), T("Нагласи височината (U / O) до около 78 µm.")], "warn", 2600);
      }
    } else {
      U.zona.dent = surf - r; U.zona.ang = Math.atan2(p[1], p[0]);
      if (U.zona.dent > C4.ZONA_BREAK) {
        U.zona.pierced = true; U.zona.dent = 0; U.mem.ang = U.zona.ang;
        const want = sd4() > 0 ? 0 : Math.PI;
        const off = Math.abs(Math.atan2(Math.sin(U.zona.ang - want), Math.cos(U.zona.ang - want))) * 180 / Math.PI;
        const ey = C4.ZONA_OUT * Math.sin(U.zona.ang), near = Math.cos(U.zona.ang) * sd4() > 0;
        if (C4.ENTRY_BAND > 0 && (!near || Math.abs(ey) > C4.ENTRY_BAND)) {          // 4.10: извън зоната за пробиване
          penalize(U.pen, "entry_zone");
          if (bigError([T`Пробиване извън зоната: ${Math.abs(ey).toFixed(0)} µm ${ey < 0 ? T("над") : T("под")} хоризонталната ос (позволено ±${C4.ENTRY_BAND} µm, откъм иглата).`])) { U.tip = p; return; }
        }
        toast4(off > 35 ? [T("Zona е пробита, но далеч от 3 часа."), T("Влизай срещу holding пипетата, перпендикулярно на телцето.")] : [T("Zona е пробита.")], off > 35 ? "warn" : "info", 2200);
      }
    }
  } else if (!U.zona.pierced) U.zona.dent = 0;
  U.tip = p;
  if (U.zona.pierced) {
    // мембраната: фуния около върха, докато не е пробита; дълбочината се мери по посоката на влизане
    const dir = [Math.cos(U.zona.ang), Math.sin(U.zona.ang)], s = p[0] * dir[0] + p[1] * dir[1];
    if (!U.mem.broken) U.mem.inv = Math.max(0, C4.OOPL + C4.TIP_R - s);
    if (!U.mem.broken && C4.MEM_PUSH > 0 && (C4.OOPL - s) / (2 * C4.OOPL) >= C4.MEM_PUSH) {   // 4.10: поддава и при натиск
      U.mem.broken = true; U.mem.inv = 0;
      toast4([T("Вътрешната мембрана поддаде: върхът е в цитоплазмата."), T("Не навлизай по-навътре – изтласкай сперматозоида.")], "info", 2600);
    }
    if (!U.opposite && s < -(C4.OOPL - 5)) {
      U.opposite = true; U.mem.broken = true; U.mem.inv = 0; penalize(U.pen, "opposite_membrane");
      toast4([T("Пробита е и отсрещната мембрана!"), T("Иглата стигна твърде далеч.")], "err", 3200);
    }
    if (r < C4.ZONA_OUT) {
      if (U.reout && !U.inside) {                       // 4.10: изтеглена навън и пак навътре - ново пробиване
        penalize(U.pen, "re_puncture");
        if (bigError([T("Иглата е изтеглена от ооцита и после пак е вкарана: ново пробиване.")])) { U.inside = true; return; }
      }
      U.inside = true;
    }
    if (U.inside && r > surf + 2) {                     // иглата е извън ооцита
      U.inside = false; U.mem.inv = 0; U.reout = true;
      if (U.sperm.out) U.withdrawn = true;
    }
  }
}

/* ---------------- маслен инжектор: засмукване и изтласкване с малко закъснение */
function flow4(dt) {
  U.lastCol = 0;                                         // с колко се е преместила течността в иглата (за етап 5)
  const cmd = (keys4.has(" ") || U.holdAsp ? -1 : 0) + (keys4.has("b") || U.holdExp ? 1 : 0);
  if (cmd && accepts4()) start4();
  U.flow += (cmd * C4.FLOW_MAX - U.flow) * Math.min(1, dt / C4.TAU);
  if (Math.abs(U.flow) < 0.05) { U.flow = 0; return; }
  if (!accepts4()) return;
  const col = U.flow * dt, r = Math.hypot(U.tip[0], U.tip[1]);
  U.lastCol = col;
  const inOoplasm = U.zona.pierced && r < C4.OOPL && U.mem.broken;
  if (col < 0) {                                        // засмукване
    const a = -col;
    if (inOoplasm) U.cyto += a;
    else if (U.zona.pierced && !U.mem.broken && U.mem.inv > 3) {
      U.mem.asp += a;
      if (U.mem.asp >= C4.MEM_BREAK) {
        U.mem.broken = true; U.mem.inv = 0; U.cyto += U.mem.asp;          // засмуканото е мембрана и цитоплазма, не среда
        toast4([T("Мембраната е пробита: цитоплазмата влиза в иглата."), T("Сега изтласкай сперматозоида.")], "info", 2600);
      }
    }
    if (U.cyto > C4.LYSIS && !U.damaged) {
      U.damaged = true; penalize(U.pen, "damaged");
      toast4([T("Засмукана е твърде много цитоплазма: ооцитът е увреден.")], "err", 3200);
    }
    if (!U.sperm.out) U.sperm.u += a;
  } else {                                              // изтласкване
    let e = col;
    // първо се връща цитоплазмата; тя бута напред и сперматозоида (между тях е само първоначалната среда)
    const back = Math.min(U.cyto, e); U.cyto -= back; e -= back;
    if (!U.sperm.out) U.sperm.u -= back;
    if (e > 0 && !U.sperm.out) {
      const before = U.sperm.u; U.sperm.u -= e;
      if (inOoplasm) U.medIn += Math.min(e, Math.max(0, before));
      if (U.sperm.u <= 0) {
        U.sperm.out = true;
        U.sperm.loc = inOoplasm ? "ooplasm" : (U.zona.pierced && r < C4.ZONA_IN) ? "pvs" : "out";
        U.sperm.pos = [U.tip[0] - sd4() * 3, U.tip[1]];
        e = -U.sperm.u;
        if (U.sperm.loc !== "ooplasm" && ($("stage5").hidden || S5.held)) {        // 4.10: голяма грешка
          const pvs = U.zona.pierced && r < C4.ZONA_OUT;
          penalize(U.pen, pvs ? "released_pvs" : "released_out");
          bigError([pvs ? T("Сперматозоидът е изпуснат, преди да е пробита вътрешната мембрана (между мембраните).")
                        : T("Сперматозоидът е изпуснат извън ооцита.")]);
        }
      } else e = 0;
    }
    if (e > 0 && inOoplasm) U.medIn += e;
    if (e > 0 && !$("stage5").hidden && T3.oil && T3.oil.len > 0) {           // зад средата има олио (засмукано извън капката)
      const out = oilStep3(-e);
      if (out > 0 && inOoplasm && !U.oilIn) {
        U.oilIn = [U.tip[0] - sd4() * 4, U.tip[1]]; penalize(U.pen, "oil_in_oocyte");
        toast4([T("В ооцита влезе минерално олио!"), T("Това е много лошо: всички точки за клетката се губят.")], "err", 3600);
      } else if (out > 0 && !inOoplasm) oilDrops3(out, [S5.D[0] + U.tip[0], S5.D[1] + U.tip[1]]);
    }
  }
}

/* ---------------- проверка и резултат */
// 4.11 (Тихомир, 23.12: „каза, че не съм извадил иглата, а тя беше извадена“): проверява се и къде е върхът сега -
// навън от zona е изтеглена, дори флагът да не е вдигнат (напр. върхът спря точно до повърхността)
const withdrawn4 = () => U.withdrawn || Math.hypot(U.tip[0], U.tip[1]) >= C4.ZONA_OUT;
function check4() {
  if (!accepts4()) return;
  start4(); U.session.attempts++;
  const p = [];
  if (!U.sperm.out) p.push(T("Сперматозоидът е още в иглата: пробий мембраната със засмукване и го изтласкай в цитоплазмата."));
  else if (U.sperm.loc === "pvs") p.push(T("Сперматозоидът не е в цитоплазмата: мембраната не беше пробита. Засмучи, докато цитоплазмата влезе в иглата, и чак тогава изтласкай."));
  else if (U.sperm.loc === "out") p.push(T("Сперматозоидът е извън ооцита."));
  if (U.sperm.out && U.sperm.loc === "ooplasm" && !withdrawn4()) p.push(T("Изтегли иглата от ооцита и провери отново."));
  if (p.length) {
    penalize(U.pen, "failed_check");
    if (!U.sperm.out || U.sperm.loc === "out") penalize(U.pen, "not_delivered");
    if (U.sperm.loc === "pvs") penalize(U.pen, "no_breach");
    toast4(p, "err", 4200); showLastCheck("lastCheck4", p, false); ui4(); return;
  }
  U.session.state = "done"; $("toast4").hidden = true;
  const notes = [];
  { const dn = depthNote4(); if (dn) notes.push(dn); }
  if (U.medIn > C4.MEDIUM_TOL) { penalize(U.pen, "medium"); notes.push(T`Внимание: в ооцита влезе твърде много среда (${Math.round(U.medIn)} µm, до ${C4.MEDIUM_TOL}).`); }
  if (U.opposite) notes.push(T("Внимание: беше пробита и отсрещната мембрана."));
  if (U.poly) notes.push(T("Два сперматозоида в един ооцит: клетката е 0 точки."));
  if (U.damaged) notes.push(T("Внимание: засмукана беше твърде много цитоплазма."));
  showLastCheck("lastCheck4", [T("Правилно!"), ...notes], true);
  U.results.push({ n: U.results.length + 1, t: U.session.t, ok: U.session.t <= lim(4), done: true, practice: GAME.practice,
                   attempts: U.session.attempts, score: penScore(U.pen, false) });
  showResult4(true, notes);
  ui4();
}
function showResult4(ok, notes = []) {
  $("res4Title").textContent = ok ? T`Готово! Време: ${U.session.t.toFixed(1)} s` : T`Времето изтече (${lim(4)} s)`;
  $("res4Title").className = ok ? "ok" : "bad";
  $("res4Body").innerHTML = ok
    ? T`${GAME.practice ? "" : T`<p><b>Точки: ${penScore(U.pen, false)} / ${SCORE.start}</b></p>`}<p>Сперматозоидът е в цитоплазмата, иглата е изтеглена.</p>
       <p>Среда в ооцита: ${Math.round(U.medIn)} µm</p>${notes.map(n => `<p>${n}</p>`).join("")}<p>Проверки: ${U.session.attempts}</p>`
    : T`<p>Инжектирането не е завършено навреме.</p>`;
  const fin = U.n > 1 && U.results.length >= U.n;        // серията е завършена
  if (U.n > 1) $("res4Body").innerHTML += T`<p><b>Серия: ${Math.min(U.results.length, U.n)} от ${U.n} ооцита.</b></p>` + (fin && !GAME.practice ? `<p><b>${avgLine(U.results, U.n)}</b></p>` : "");
  $("res4Next").textContent = fin ? T("Нова серия") : U.n > 1 ? T("Следваща клетка") : T("Нова клетка");
  $("result4").hidden = false;
  if (ok && !fin) startAutoNext("s4", "res4Auto", T("Следващата клетка"), newCell4);
  else $("res4Auto").hidden = true;
}

/* ---------------- показания */
function set4(id, text, cls) { const el = $(id); el.textContent = text; el.className = cls || ""; }
function ui4() {
  if (!U.session) return;
  const ss = U.session, rem = Math.max(0, lim(4) - ss.t), tEl = $("timer4");
  $("timerTitle4").textContent = (GAME.practice ? T("Време (упражнение)") : T("Време")) + (U.n > 1 ? T` · клетка ${Math.min(U.results.length + (ss.state === "done" || ss.state === "expired" ? 0 : 1), U.n)} от ${U.n}` : "");
  $("btnNew4").textContent = U.n > 1 ? T("Нова серия") : T("Нова клетка");
  if (ss.state === "done") { tEl.textContent = `${ss.t.toFixed(1)} s`; tEl.className = "timer done"; }
  else if (GAME.practice) { tEl.textContent = fmtT(ss.t); tEl.className = "timer " + (ss.t > lim(4) ? "warn" : ""); }
  else { tEl.textContent = fmtT(rem); tEl.className = "timer " + (rem <= T_CRIT ? "crit" : rem <= T_WARN ? "warn" : ""); }
  $("tstatus4").textContent = { ready: T("Тръгва при първото действие"), running: GAME.practice ? T`Упражнение, без лимит. Проверки: ${ss.attempts}` : T`Тече. Проверки: ${ss.attempts}`,
    done: T("Клетката е готова"), expired: T("Времето изтече"), fatal: fatalTxt() }[ss.state];
  renderPen(U.pen, "errs4", "score4", ss.state === "expired");
  const zok = Math.abs(U.z - C4.EQ) <= C4.HEIGHT_TOL;
  set4("w4Z", PIP4.text(zok ? T(" (екватор)") : ""), zok ? "ok" : "");
  set4("w4Sp", (U.sperm.out ? { ooplasm: T("в цитоплазмата"), pvs: T("под мембраната"), out: T("извън ооцита") }[U.sperm.loc] : T`в иглата, ${Math.max(0, U.sperm.u).toFixed(0)} µm от върха`) + (U.queue.length ? T` (+${U.queue.length} чакат)` : ""),
       U.sperm.out ? (U.sperm.loc === "ooplasm" ? "ok" : "bad") : "");
  set4("w4Cy", `${U.cyto.toFixed(0)} µm`, U.cyto > C4.LYSIS * 0.7 ? "bad" : "");
  set4("w4Flow", U.flow < -0.5 ? T("засмуква") : U.flow > 0.5 ? T("изтласква") : T("няма"));
  set4("w4Zona", U.zona.pierced ? T("пробита") : U.zona.dent > 0.5 ? T`вдлъбната ${U.zona.dent.toFixed(0)} µm` : T("цяла"), U.zona.pierced ? "ok" : "");
  set4("w4Mem", U.opposite ? T("пробита и отсреща") : U.mem.broken ? T("пробита") : U.mem.inv > 0.5 ? T`фуния ${U.mem.inv.toFixed(0)} µm` : T("цяла"),
       U.opposite ? "bad" : U.mem.broken ? "ok" : "");
  const r = Math.hypot(U.tip[0], U.tip[1]);
  const sDir = U.tip[0] * Math.cos(U.zona.ang) + U.tip[1] * Math.sin(U.zona.ang);
  set4("w4Depth", U.zona.pierced && r < C4.ZONA_OUT ? T`${Math.max(0, C4.ZONA_OUT - sDir).toFixed(0)} µm навътре (центърът е на ${C4.ZONA_OUT})` : "–");
  set4("w4Med", `${U.medIn.toFixed(0)} µm`, U.medIn > C4.MEDIUM_TOL ? "bad" : "");
  set4("w4Obj", OBJ2[U.obj][0]); $("obj4Out").textContent = OBJ2[U.obj][0];
  set4("w4Hand", S.side < 0 ? T("десняк") : T("левак"));
  const list = $("results4");
  list.innerHTML = U.results.length ? U.results.slice(-10).map(x =>
    T`<li class="${x.ok ? "ok" : x.practice ? "warn" : "bad"}"><span>Клетка ${x.n}</span><span>${x.done ? x.t.toFixed(1) + " s" : T("изтекло")}${x.practice ? "" : T`, ${x.score} т.`}</span></li>`).join("")
    : T('<li class="empty">Още няма завършени клетки</li>');
  $("inTime4").textContent = avgLine(U.results, U.results.length);
}

/* ---------------- рисуване */
function drawHoldAt(g, tx, ty, flip, s, defocus = 0, obj = 3) {
  if (!holdLevels) return;
  const k = HOLD_OD_UM * s / HOLD_SPRITE.od, need = defocus * BLUR_PER_UM[obj] * s / k;
  let lvl = holdLevels[0];
  for (const L of holdLevels) if (Math.abs(L.r - need) < Math.abs(lvl.r - need)) lvl = L;
  const tipX0 = HOLD_SPRITE.tip[0] + HOLD_EXT + lvl.p, tipY0 = HOLD_SPRITE.tip[1] + lvl.p;
  g.save(); g.translate(tx, ty); if (flip) g.scale(-1, 1);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(lvl.c, -tipX0 * k, -tipY0 * k, lvl.c.width * k, lvl.c.height * k);
  const x0 = -tipX0 * k, reach = W4 + 60;
  if (x0 > -reach) g.drawImage(lvl.c, lvl.p + HOLD_EXT / 2, 0, 2, lvl.c.height, -reach, -tipY0 * k, x0 + reach + 2, lvl.c.height * k);
  g.restore();
}
function drawSpermAt(g, x, y, dirx, s, alpha, coiled) {
  const [hx, hy] = w2s4(x, y);
  drawSpermScreen(g, hx, hy, dirx, s, alpha, coiled);
}
function draw4() {
  const g = ctx4, s = scale4();
  FOCUS4 = U.F ?? C4.EQ;
  g.fillStyle = C.medium; g.fillRect(0, 0, W4, H4);
  // holding пипетата държи ооцита от другата страна
  const hsd = -sd4(), [htx, hty] = w2s4(hsd * (C4.ZONA_OUT + 1), 0);
  drawHoldAt(g, htx, hty, hsd > 0, s, Math.abs(C4.EQ - FOCUS4), U.obj);
  drawOocyte4(g, s);
  if (U.shard) { const [px, py] = w2s4(...U.shard.pos); drawShard(g, px, py, U.shard, s, Math.min(1, Math.abs(FOCUS4) / 60)); }
  drawNeedle4(g, s);
  vignetteScale4(g, s);
  hudStage(g, H4, "s4");
}
function drawOocyte4(g, s) {
  // общият ооцит (същият като в етап 3), с вдлъбнатината на zona и фунията на мембраната
  const [cx, cy] = w2s4(0, 0);
  drawOocyteBody(g, { cx, cy, s, M: U.cell.M, granules: U.cell.granules, focus: FOCUS4, obj: U.obj,
    dent: U.zona.pierced ? null : { amt: U.zona.dent, ang: U.zona.ang },
    funnel: U.mem.broken ? null : { inv: U.mem.inv, ang: U.mem.ang } });
  if (U.sperm.out && U.sperm.pos) drawSpermAt(g, U.sperm.pos[0], U.sperm.pos[1], sd4(), s, 1, U.sperm.loc === "ooplasm");
  if (U.oilIn) {                                       // капчица олио в ооцита (11.11): малка сферичка с тъмна стена
    const [ox, oy] = w2s4(U.oilIn[0], U.oilIn[1]), R = 5 * s;
    g.beginPath(); g.arc(ox, oy, R, 0, 2 * Math.PI); g.fillStyle = "rgba(235,230,205,0.6)"; g.fill();
    g.lineWidth = Math.max(1.5, 0.25 * R); g.strokeStyle = "rgba(50,50,44,0.8)"; g.stroke();
  }
}
function drawNeedle4(g, s) {
  // общата игла; размазана, ако не е на височината на фокуса; с цитоплазмата и сперматозоида вътре
  const [tx, ty] = w2s4(U.tip[0], U.tip[1]);
  drawNeedle(g, { tx, ty, sd: sd4(), s, blur: Math.min(1, Math.abs(U.z - FOCUS4) / 25), W: W4, cyto: U.cyto,
                  sperm: [...(!U.sperm.out && !U.sperm.none ? [U.sperm.u] : []), ...U.queue.map(q => q.u)], ...needleLook(U.bend) });
}
function vignetteScale4(g, s) {
  // мащаб и леко потъмняване към краищата
  const cx = W4 / 2, cy = H4 / 2, R = Math.hypot(W4, H4) / 2, vg = g.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.07)"); g.fillStyle = vg; g.fillRect(0, 0, W4, H4);
  let L = 10; for (const o of [10, 20, 50, 100, 200, 500]) if (Math.abs(o * s - W4 * 0.12) < Math.abs(L * s - W4 * 0.12)) L = o;
  g.strokeStyle = "#1E1E1E"; g.lineWidth = 3; g.beginPath(); g.moveTo(W4 - 28 - L * s, H4 - 24); g.lineTo(W4 - 28, H4 - 24); g.stroke();
  g.fillStyle = "#1E1E1E"; g.font = '500 13px "IBM Plex Sans", sans-serif'; g.textAlign = "center"; g.textBaseline = "bottom";
  g.fillText(`${L} µm`, W4 - 28 - L * s / 2, H4 - 28);
}

/* ---------------- вход */
const cv4 = $("cv4");
function resize4() {
  const r = $("scope4").getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  W4 = Math.max(1, r.width); H4 = Math.max(1, r.height);
  cv4.width = Math.round(W4 * dpr); cv4.height = Math.round(H4 * dpr);
  ctx4 = cv4.getContext("2d"); ctx4.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(() => { if (!$("stage4").hidden) resize4(); }).observe($("scope4"));
const ptr4 = new Map(); let drag4 = null;
cv4.addEventListener("pointerdown", e => {
  if (!accepts4()) return;
  cv4.setPointerCapture(e.pointerId); ptr4.set(e.pointerId, 1);
  const r = cv4.getBoundingClientRect(); drag4 = { x: e.clientX - r.left, y: e.clientY - r.top };
  cv4.style.cursor = "grabbing";
});
cv4.addEventListener("pointermove", e => {
  if (!ptr4.has(e.pointerId)) { if (e.pointerType === "mouse") cv4.style.cursor = "grab"; return; }
  const r = cv4.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (drag4) { const s = scale4(); pend4[0] += (x - drag4.x) / s; pend4[1] += (y - drag4.y) / s; drag4 = { x, y }; }
});
const end4 = e => { ptr4.delete(e.pointerId); drag4 = null; cv4.style.cursor = "grab"; };
cv4.addEventListener("pointerup", end4); cv4.addEventListener("pointercancel", end4);
cv4.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); setObj4(U.obj + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
function setObj4(i) { setObjective(STAGES.s4, i); }
function hold4(el, prop) {
  const on = e => { if (!accepts4()) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {} U[prop] = true; start4(); el.classList.add("on"); };
  const off = () => { U[prop] = false; el.classList.remove("on"); };
  el.addEventListener("pointerdown", on);
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => el.addEventListener(ev, off));
}
hold4($("btnDown4"), "holdDown"); hold4($("btnUp4"), "holdUp"); hold4($("btnAsp4"), "holdAsp"); hold4($("btnExp4"), "holdExp");
$("obj4Minus").onclick = () => setObj4(U.obj - 1); $("obj4Plus").onclick = () => setObj4(U.obj + 1);
$("btnCheck4").onclick = () => check4();
$("btnNew4").onclick = () => newSeries4();
$("res4Next").onclick = () => newCell4();
$("rb4Menu").onclick = () => showMenu();
$("rb4Help").onclick = () => U4open();
function U4open() {
  $("help4Hand").textContent = S.side < 0 ? T("Десняк: инжекционната пипета е отдясно, влиза на 3 часа.") : T("Огледална постановка: инжекционната пипета е отляво, влиза на 9 часа.");
  U.paused = true; $("help4").hidden = false; $("help4Close").focus();
}
function U4close() { $("help4").hidden = true; U.paused = false; }
$("help4Close").onclick = () => U4close();
document.addEventListener("keydown", e => {
  if ($("stage4").hidden) return;
  const k = keyOf(e);
  if (!$("help4").hidden) { if (k === "h" || k === "escape") { U4close(); e.preventDefault(); } return; }
  if ([" ", "enter", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (k === "h") { U4open(); return; }
  keys4.add(k);
  if (e.repeat) return;
  if (["1", "2", "3", "4", "5"].includes(k)) setObj4(+k - 1);
  else if (k === "r") newSeries4();
  else if (k === "enter") { if (!$("result4").hidden) newCell4(); else check4(); }
});
document.addEventListener("keyup", e => keys4.delete(keyOf(e)));
$("startStage4").onclick = () => {
  enterFS();
  document.body.classList.add("in-stage");
  $("menu").hidden = true; $("stage").hidden = true; $("stage3").hidden = true; $("stage4").hidden = false; $("stage5").hidden = true; $("stage1").hidden = true; TOAST4 = "toast4";
  $("btnMenu").hidden = false; $("btnHelp").hidden = false;
  if (window.T3) T3.paused = true; S.paused = true;
  U.n = CNT.s4; U.load = CNT.s4load; U.results = []; U.queue = []; resize4(); newCell4(); U4open();
};

/* ---------------- цикъл */
let last4 = performance.now();
function frame4(now) {
  const dt = Math.min(0.05, (now - last4) / 1000); last4 = now;
  if (!$("stage4").hidden && ctx4 && U.session) {
    if (accepts4()) {
      const len = Math.hypot(pend4[0], pend4[1]);
      if (len > 1e-3) { const st = Math.min(len, PIP_DRAG_MAX * dt); moveTip4(pend4[0] / len * st, pend4[1] / len * st); pend4 = [pend4[0] - pend4[0] / len * st, pend4[1] - pend4[1] / len * st]; }
      const fine = keys4.has("shift") ? 0.25 : 1;
      const mx = ((keys4.has("arrowright") || keys4.has("l")) ? 1 : 0) - ((keys4.has("arrowleft") || keys4.has("j")) ? 1 : 0);
      const my = ((keys4.has("arrowdown") || keys4.has("k")) ? 1 : 0) - ((keys4.has("arrowup") || keys4.has("i")) ? 1 : 0);
      if (mx || my) { const n = Math.hypot(mx, my); moveTip4(mx / n * C4.PIP_SPEED * fine * dt, my / n * C4.PIP_SPEED * fine * dt); }
      const dz = ((keys4.has("u") || U.holdUp) ? 1 : 0) - ((keys4.has("o") || U.holdDown) ? 1 : 0);
      if (dz) start4();
      // 4.10 (Тихомир): на дъното иглата се плъзга напред (към ооцита), после се огъва и се чупи - както в етапи 2, 3 и 5
      const zWas = U.z;
      PIP4.move(dz * C4.Z_SPEED * fine * dt, dt,
                u => { moveTip4(-sd4() * u, 0); if (u > 0 && !U.bend.bend) bottomHint4(); }, breakNeedle4, bendHint4);
      // 4.11: спусната (вдигната) върху ооцита отгоре (отдолу), без пробита zona - повреда
      if (C4.OFF_EQ_FREE && U.z !== zWas && !U.zona.pierced && Math.abs(U.z - C4.EQ) > C4.HEIGHT_TOL && contact4()) offEqContact4();
    }
    flow4(dt); queueStep4(U.lastCol);
    if (U.sperm.out && U.sperm.loc === "out" && U.queue.length && accepts4()) {      // изтласкан в средата: изгубен, следващият
      penalize(U.pen, "spilled");
      const q = U.queue.shift(); U.sperm = { u: q.u, out: false, loc: null, pos: null };
      toast4([T("Сперматозоидът излезе в средата и е изгубен."), T("В иглата има още: продължи със следващия.")], "warn", 3200);
    }
    const ss = U.session;
    if (ss.state === "running" && !U.paused) {
      ss.t += dt;
      if (!GAME.practice && ss.t >= lim(4)) {
        ss.t = lim(4); ss.state = "expired";
        U.results.push({ n: U.results.length + 1, t: lim(4), ok: false, attempts: ss.attempts, score: 0 });
        showResult4(false);
      }
    }
    draw4(); ui4();
  }
  requestAnimationFrame(frame4);
}
requestAnimationFrame(frame4);
