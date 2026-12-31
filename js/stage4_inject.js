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
const U = { paused: true, results: [], n: 1, load: 1, queue: [], oc: [0, 0], lift: () => 0, mode: "needle", act: "needle" };
// 4.12: микроскопът и иглата са общи за етапи 2, 4 и 5 - едно място за данните (състоянието на етап 2, T3): върхът на
// иглата в изгледа (tip), височината (z), фокусът (F), обективът (obj). Ооцитът е в U.oc (етап 4 - в средата; етап 5 -
// пред holding пипетата); U.lift() - колко е вдигнат (етап 5: хванат от вдигната holding пипета)
for (const [k, t] of [["tip", "off"], ["z", "z"], ["F", "F"], ["obj", "obj"], ["bend", "bend"], ["pend", "pend"]])
  Object.defineProperty(U, k, { get: () => T3[t], set: v => { T3[t] = v; }, enumerable: true });
const rel4 = () => [U.tip[0] - U.oc[0], U.tip[1] - U.oc[1]];     // върхът спрямо ооцита
const zr4 = () => U.z - U.lift();                                 // височината спрямо ооцита
const focus4 = () => U.F ?? C4.EQ;      // n: ооцити в серията; load: в иглата
const CV4 = { g: null, W: 1, H: 1 };                  // 4.12: картината на етап 4 (етап 5 рисува в своята с drawInto)
const keys4 = STAGES.s4.keys;                              // 4.12: клавиатурата, мишката, мащабът - controls.js
const sd4 = () => -S.side;                               // откъде идва иглата: +1 отдясно (десняк)
const scale4 = () => pxPerUm(OBJ2, U.obj, CV4.W);
const w2s4 = (x, y) => toScreen(x + U.oc[0], y + U.oc[1], 0, 0, scale4(), CV4.W, CV4.H);   // спрямо ооцита -> екран
const accepts4 = () => acceptsSt(U);

// 4.12: сперматозоидът в иглата на етап 4 - един запис навсякъде; sp - същият сперматозоид от етап 2 (етап 5),
// dirIn - влязъл с опашката (+1) или с главата (-1)
const inNeedle4 = (u, sp = null, dirIn = 1) => ({ u, sp, dirIn, out: false, none: false, loc: null, pos: null });
const noSperm4 = (out = false) => ({ u: 0, sp: null, dirIn: 1, out, none: true, loc: out ? "none" : null, pos: null });
// следващият от иглата (етапи 4 и 5); далеч от върха - съвет (иначе в ооцита ще влезе много среда)
function nextSperm4() {
  const q = U.queue.shift(); U.sperm = inNeedle4(q.u, q.sp, q.dirIn);
  if (q.u > 15) later(1200, () => say([T`Следващият сперматозоид е на ${q.u.toFixed(0)} µm от върха.`, T("Преди да влезеш в ооцита, изтласкай леко навън, докато дойде до върха.")], "info", 4200));
  return q;
}
// ново инжектиране (етапи 4 и 5): zona, мембраната, цитоплазмата и средата в иглата, олиото - отначало
function resetInj4() {
  U.zona = { pierced: false, dent: 0, ang: sd4() > 0 ? 0 : Math.PI }; U.mem = { broken: false, inv: 0, asp: 0, ang: U.zona.ang };
  U.cyto = 0; U.flow = 0; U.medIn = 0; U.oilIn = null; U.poly = false;
  U.opposite = false; U.damaged = false; everyReset("height4"); U.inside = false; U.withdrawn = false; U.reout = false;
}
const eqOk4 = () => Math.abs(zr4() - C4.EQ) <= C4.HEIGHT_TOL;      // иглата е на екватора на ооцита
// къде е сперматозоидът (показанията на етапи 4 и 5)
const spermLoc4 = () => ({ ooplasm: T("в цитоплазмата"), pvs: T("под мембраната"), out: T("извън ооцита") }[U.sperm.loc] || T("няма"));
function newCell4() {
  U.F = C4.EQ;
  stopAutoNext("s4");
  U.tip = [sd4() * (C4.ZONA_OUT + 45), 0]; U.z = C4.EQ; U.pend = [0, 0];
  resetInj4();
  if ((U.n > 1 && U.results.length >= U.n) || U.results.fatal) { U.results = []; U.queue = []; }      // серията е завършена или спряна: нова
  if (U.queue.length) nextSperm4();                      // следващият от иглата
  else {                                               // зареждане: по един за всеки оставащ ооцит, до избрания брой
    const left = Math.max(1, U.n - U.results.length), m = Math.max(1, Math.min(U.load, left));
    U.sperm = inNeedle4(C4.SPERM_U);
    U.queue = Array.from({ length: m - 1 }, (_, i) => ({ u: C4.SPERM_U + 28 * (i + 1) }));
  }
  U.pb = U.pb === 12 ? 6 : U.pb === 6 ? 12 : (rnd() < 0.5 ? 12 : 6);      // 4.10: при всеки опит - другото положение
  const jit = (rnd() * 2 - 1) * C4.PB_JITTER * Math.PI / 180;           // и малко встрани от 12 / 6
  U.cell = makeCell([0, 0], 900); U.cell.q = qMul(qAxisAngle([0, 0, 1], jit), U.pb === 6 ? [1, 0, 0, 0] : qAxisAngle([0, 0, 1], Math.PI)); U.cell.M = qMat(U.cell.q);
  PIP4.reset();
  if (rStart()) {                                         // 4.10: случаен старт - на фокус е ооцитът (с holding пипетата) или иглата
    U.obj = rPick(OBJ.length); U.z = Math.max(5, Math.min(160, C4.EQ + rOff()));
    if (rFocus()) U.F = rnd() < 0.5 ? C4.EQ : U.z;
  }
  U.session = { t: 0, state: "ready", attempts: 0 };
  U.pen = newPen("s4");
  clearMsgs("s4");
  where4(); ui4();
}
// иглата на етап 4 (общ клас Needle, 4.11)
const PIP4 = new Needle({ o: () => U, zKey: "z", bendKey: "bend", label: v => T`Игла: ${v}`, floor: () => 0, zMax: () => 160,
  kind: "needle", stage: "s4", pen: () => U.pen, slide: u => moveTip4(-sd4() * u, 0), tip: () => rel4(), dir: () => sd4(),
  lose: () => { U.sperm = noSperm4(); U.queue = []; U.cyto = 0; },     // сперматозоидите в нея се губят
  swap: () => { U.z = 20; U.sperm = inNeedle4(C4.SPERM_U); }, lost: LOST_SPERM,
  swapTxt: () => [T("Иглата е сменена с нова, със сперматозоид."), T`Вдигни я до екватора (${kUp("needle")}).`] });
function newSeries4() { U.results = []; U.queue = []; newCell4(); }
function queueStep4(queue, delta, held = true) {
  // 4.12: и за етап 5. Чакащите в иглата се движат с течността; излязъл, докато иглата е в ооцит с вече инжектиран -
  // два в един ооцит (връща true); иначе - изгубен в средата
  if (!queue.length || !delta) return false;
  for (const q of queue) q.u -= delta;
  let poly = false;
  while (queue.length && queue[0].u <= 0) {
    queue.shift();
    if (held && U.zona.pierced && Math.hypot(...rel4()) < C4.ZONA_OUT && U.sperm.out) {
      poly = true; penalize(U.pen, "two_sperm");
      say([T("Втори сперматозоид влезе в същия ооцит!"), T("Два сперматозоида в един ооцит: клетката е 0 точки.")], "err", 4200);
    } else { penalize(U.pen, "spilled"); say([T("Сперматозоид излезе от иглата в средата и е изгубен.")], "warn", 3000); }
  }
  return poly;
}
function where4() {
  setWhere("s4", T("Етап 4: инжектиране"), [U.n > 1 && nOocytes(U.n), nInNeedle(U.load)]);
}
const start4 = () => startSt(U);

/* ---------------- движение на иглата: zona, фунията на мембраната, отсрещната страна */
// докосва ли върхът (на височина U.z) ооцита - сечението на сферата на тази височина е по-малко от екватора
function contact4(p = rel4()) {
  const dz = zr4() - C4.EQ; if (Math.abs(dz) >= C4.ZONA_OUT + C4.TIP_R) return false;
  const rc = Math.sqrt(Math.max(0, (C4.ZONA_OUT + C4.TIP_R) ** 2 - dz * dz));
  return Math.hypot(p[0], p[1]) < rc;
}
// иглата е спусната (вдигната) върху ооцита отгоре (отдолу), без пробита zona - повреда (4.11; и в етап 5)
function offEqCheck4(zWas) {
  if (C4.OFF_EQ_FREE && U.cell && U.z !== zWas && !U.zona.pierced && !eqOk4() && contact4()) offEqContact4();
}
function offEqContact4() {
  penalize(U.pen, "off_equator");
  if (bigError([T`Иглата докосна ооцита извън екватора (${(zr4() - C4.EQ) > 0 ? "+" : "−"}${Math.abs(zr4() - C4.EQ).toFixed(0)} µm) и го повреди.`,
                T`Иглата трябва да е на екватора (${kUD("needle")}), преди да доближи ооцита.`])) return;
  say([T("Иглата докосна ооцита извън екватора и го повреди!"), T`Иглата трябва да е на екватора (${kUD("needle")}), преди да доближи ооцита.`], "err", 3000);
}
function moveTip4(dx, dy) {                                 // 4.12: и за етап 5 (там ооцитът е пред holding пипетата)
  if (!canMove(uiNow(), dx, dy)) return;
  const a = clampView(U.tip[0] + dx, U.tip[1] + dy, scale4(), CV4.W, CV4.H, 0.95);      // остава в кадъра
  if (!U.cell) { U.tip = a; return; }                       // пред иглата няма ооцит (етап 5, преди да е хванат)
  const setTip = q => { U.tip = [q[0] + U.oc[0], q[1] + U.oc[1]]; };
  let p = [a[0] - U.oc[0], a[1] - U.oc[1]], r = Math.hypot(p[0], p[1]);           // спрямо ооцита
  const surf = C4.ZONA_OUT + C4.TIP_R;
  if (!U.zona.pierced && r < surf) {
    const inward = (p[0] * dx + p[1] * dy) < 0;
    if (!eqOk4() && C4.OFF_EQ_FREE) {
      // 4.11 (Тихомир, 23.12): извън екватора иглата се движи свободно; минава над (под) ооцита, ако на тази височина
      // не го докосва; докосне ли го - повреда, голяма грешка
      if (contact4(p)) { setTip(p); offEqContact4(); return; }
    } else if (!eqOk4()) {
      // не е на екватора: върхът се плъзга по zona, вместо да влезе ([stage4] off_equator_free = no - както до 4.10.1)
      p = [p[0] / r * surf, p[1] / r * surf]; r = surf;
      if (inward && every("height4", 2500)) {
        penalize(U.pen, "inj_height");
        say([T("Иглата не е на екватора и се плъзга по zona."), T`Нагласи височината (${kUD("needle")}) до около 78 µm.`], "warn", 2600);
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
          if (bigError([T`Пробиване извън зоната: ${Math.abs(ey).toFixed(0)} µm ${ey < 0 ? T("над") : T("под")} хоризонталната ос (позволено ±${C4.ENTRY_BAND} µm, откъм иглата).`])) { setTip(p); return; }
        }
        say(off > 35 ? [T("Zona е пробита, но далеч от 3 часа."), T("Влизай срещу holding пипетата, перпендикулярно на телцето.")] : [T("Zona е пробита.")], off > 35 ? "warn" : "info", 2200);
      }
    }
  } else if (!U.zona.pierced) U.zona.dent = 0;
  setTip(p);
  if (U.zona.pierced) {
    // мембраната: фуния около върха, докато не е пробита; дълбочината се мери по посоката на влизане
    const dir = [Math.cos(U.zona.ang), Math.sin(U.zona.ang)], s = p[0] * dir[0] + p[1] * dir[1];
    if (!U.mem.broken) U.mem.inv = Math.max(0, C4.OOPL + C4.TIP_R - s);
    if (!U.mem.broken && C4.MEM_PUSH > 0 && (C4.OOPL - s) / (2 * C4.OOPL) >= C4.MEM_PUSH) {   // 4.10: поддава и при натиск
      U.mem.broken = true; U.mem.inv = 0;
      say([T("Вътрешната мембрана поддаде: върхът е в цитоплазмата."), T("Не навлизай по-навътре – изтласкай сперматозоида.")], "info", 2600);
    }
    if (!U.opposite && s < -(C4.OOPL - 5)) {
      U.opposite = true; U.mem.broken = true; U.mem.inv = 0; penalize(U.pen, "opposite_membrane");
      say([T("Пробита е и отсрещната мембрана!"), T("Иглата стигна твърде далеч.")], "err", 3200);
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
  // 4.12: същият инжектор като в етап 2 (needle.js) - сила според задържането, Shift - слабо; тук flow < 0 е засмукване,
  // а течността в иглата следва командата с инерция (C4.TAU)
  const cmd = -injCmd(here().st());                         // бутоните - на етапа на екрана
  if (cmd && here().accepts()) here().start();
  injRamp(U, cmd, dt, injFine());
  U.flow += (cmd * C4.FLOW_MAX * (U.flowK || 0) - U.flow) * Math.min(1, dt / C4.TAU);
  if (Math.abs(U.flow) < 0.05) { U.flow = 0; return; }
  if (!here().accepts()) return;
  const col = U.flow * dt, r = Math.hypot(...rel4());
  U.lastCol = col;
  const inOoplasm = U.zona.pierced && r < C4.OOPL && U.mem.broken;
  if (col < 0) {                                        // засмукване
    const a = -col;
    if (inOoplasm) U.cyto += a;
    else if (U.zona.pierced && !U.mem.broken && U.mem.inv > 3) {
      U.mem.asp += a;
      if (U.mem.asp >= C4.MEM_BREAK) {
        U.mem.broken = true; U.mem.inv = 0; U.cyto += U.mem.asp;          // засмуканото е мембрана и цитоплазма, не среда
        say([T("Мембраната е пробита: цитоплазмата влиза в иглата."), T("Сега изтласкай сперматозоида.")], "info", 2600);
      }
    }
    if (U.cyto > C4.LYSIS && !U.damaged) {
      U.damaged = true; penalize(U.pen, "damaged");
      say([T("Засмукана е твърде много цитоплазма: ооцитът е увреден.")], "err", 3200);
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
        U.sperm.pos = [rel4()[0] - sd4() * 3, rel4()[1]];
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
        U.oilIn = [rel4()[0] - sd4() * 4, rel4()[1]]; penalize(U.pen, "oil_in_oocyte");
        say([T("В ооцита влезе минерално олио!"), T("Това е много лошо: всички точки за клетката се губят.")], "err", 3600);
      } else if (out > 0 && !inOoplasm) oilDrops3(out, [T3.cam[0] + U.tip[0], T3.cam[1] + U.tip[1]]);   // в координатите на блюдото
    }
  }
}

/* ---------------- проверка и резултат */
// 4.11 (Тихомир, 23.12: „каза, че не съм извадил иглата, а тя беше извадена“): проверява се и къде е върхът сега -
// навън от zona е изтеглена, дори флагът да не е вдигнат (напр. върхът спря точно до повърхността)
const withdrawn4 = () => U.withdrawn || Math.hypot(...rel4()) >= C4.ZONA_OUT;
// 4.12: проверката на инжектирането - една за етапи 4 и 5
function injProblems() {                                   // какво не е наред; празно - готово
  const p = [];
  if (!U.sperm.out) p.push(T("Сперматозоидът е още в иглата: пробий мембраната със засмукване и го изтласкай в цитоплазмата."));
  else if (U.sperm.loc === "pvs") p.push(T("Сперматозоидът не е в цитоплазмата: мембраната не беше пробита. Засмучи, докато цитоплазмата влезе в иглата, и чак тогава изтласкай."));
  else if (U.sperm.loc !== "ooplasm") p.push(T("Сперматозоидът е извън ооцита."));
  if (U.sperm.out && U.sperm.loc === "ooplasm" && !withdrawn4()) p.push(T("Изтегли иглата от ооцита и провери отново."));
  return p;
}
function injFailed() {                                     // наказанията при неуспешна проверка (и failed_check - checkFailed)
  if (!U.sperm.out || U.sperm.loc !== "ooplasm" && U.sperm.loc !== "pvs") penalize(U.pen, "not_delivered");
  if (U.sperm.loc === "pvs") penalize(U.pen, "no_breach");
}
function injNotes(poly) {                                  // бележките при успех (средата се наказва)
  const notes = [];
  { const dn = depthNote4(); if (dn) notes.push(dn); }
  if (U.medIn > C4.MEDIUM_TOL) { penalize(U.pen, "medium"); notes.push(T`Внимание: в ооцита влезе твърде много среда (${Math.round(U.medIn)} µm, до ${C4.MEDIUM_TOL}).`); }
  if (U.opposite) notes.push(T("Внимание: беше пробита и отсрещната мембрана."));
  if (poly) notes.push(T("Два сперматозоида в един ооцит: клетката е 0 точки."));
  if (U.damaged) notes.push(T("Внимание: засмукана беше твърде много цитоплазма."));
  return notes;
}
function check4() {
  if (!checkBegin("s4")) return;
  const p = injProblems();
  if (p.length) { injFailed(); checkFailed("s4", p, U.pen); return; }
  U.session.state = "done";
  const notes = injNotes(U.poly);
  checkOk("s4", [T("Правилно!"), ...notes]);
  U.results.push(checkRow("s4", U.results.length + 1, U.session.t, { score: penScore(U.pen, false) }));
  showResult4(true, notes);
  ui4();
}
function showResult4(ok, notes = []) {
  const fin = U.n > 1 && U.results.length >= U.n;        // серията е завършена
  let body = ok
    ? T`${pointsLine(penScore(U.pen, false))}<p>Сперматозоидът е в цитоплазмата, иглата е изтеглена.</p>
       <p>Среда в ооцита: ${Math.round(U.medIn)} µm</p>${notes.map(n => `<p>${n}</p>`).join("")}<p>Проверки: ${U.session.attempts}</p>`
    : T`<p>Инжектирането не е завършено навреме.</p>`;
  if (U.n > 1) body += T`<p><b>Серия: ${Math.min(U.results.length, U.n)} от ${U.n} ооцита.</b></p>` + (fin && !GAME.practice ? `<p><b>${avgLine(U.results, U.n)}</b></p>` : "");
  $("res4Next").textContent = fin ? T("Нова серия") : U.n > 1 ? T("Следваща клетка") : T("Нова клетка");
  resultBox("s4", ok, ok ? T`Готово! Време: ${U.session.t.toFixed(1)} s` : T`Времето изтече (${lim(4)} s)`, body, ok && !fin ? [T("Следващата клетка"), newCell4] : null);
}

/* ---------------- показания */
function ui4() {
  if (!U.session) return;
  const ss = U.session;
  $("timerTitle4").textContent = (GAME.practice ? T("Време (упражнение)") : T("Време")) + (U.n > 1 ? T` · клетка ${Math.min(U.results.length + (ss.state === "done" || ss.state === "expired" ? 0 : 1), U.n)} от ${U.n}` : "");
  $("btnNew4").textContent = U.n > 1 ? T("Нова серия") : T("Нова клетка");
  renderTimer("s4", ss.t, lim(4), ss.state === "done" ? ss.t : null);
  renderStatus("s4", ss, { done: T("Клетката е готова") });
  renderPen(U.pen, "errs4", "score4", ss.state === "expired", ss.state !== "running");
  const zok = eqOk4();
  setRow("w4Z", PIP4.text(zok ? T(" (екватор)") : ""), zok ? "ok" : "");
  setRow("w4Sp", (U.sperm.out ? spermLoc4() : T`в иглата, ${Math.max(0, U.sperm.u).toFixed(0)} µm от върха`) + (U.queue.length ? T` (+${U.queue.length} чакат)` : ""),
       U.sperm.out ? (U.sperm.loc === "ooplasm" ? "ok" : "bad") : "");
  setRow("w4Cy", `${U.cyto.toFixed(0)} µm`, U.cyto > C4.LYSIS * 0.7 ? "bad" : "");
  setRow("w4Flow", injWord(-Math.sign(Math.round(U.flow * 2)), U.flowK), injCls(-Math.sign(Math.round(U.flow * 2)), U.flowK));
  setRow("w4Zona", U.zona.pierced ? T("пробита") : U.zona.dent > 0.5 ? T`вдлъбната ${U.zona.dent.toFixed(0)} µm` : T("цяла"), U.zona.pierced ? "ok" : "");
  setRow("w4Mem", U.opposite ? T("пробита и отсреща") : U.mem.broken ? T("пробита") : U.mem.inv > 0.5 ? T`фуния ${U.mem.inv.toFixed(0)} µm` : T("цяла"),
       U.opposite ? "bad" : U.mem.broken ? "ok" : "");
  const [rx, ry] = rel4(), r = Math.hypot(rx, ry), sDir = rx * Math.cos(U.zona.ang) + ry * Math.sin(U.zona.ang);
  setRow("w4Depth", U.zona.pierced && r < C4.ZONA_OUT ? T`${Math.max(0, C4.ZONA_OUT - sDir).toFixed(0)} µm навътре (центърът е на ${C4.ZONA_OUT})` : "–");
  setRow("w4Med", `${U.medIn.toFixed(0)} µm`, U.medIn > C4.MEDIUM_TOL ? "bad" : "");
  objUi("s4", "w4Obj");
  setRow("w4Hand", handWord());
  renderResults("s4", T("Клетка"), T("Още няма завършени клетки"), U.results.length);
}

/* ---------------- рисуване */
function draw4() {
  const g = CV4.g, s = scale4();
  g.fillStyle = C.medium; g.fillRect(0, 0, CV4.W, CV4.H);
  // holding пипетата държи ооцита от другата страна
  const hsd = -sd4(), [htx, hty] = w2s4(hsd * (C4.ZONA_OUT + 1), 0);
  drawHoldAt(g, htx, hty, hsd > 0, s, Math.abs(C4.EQ - focus4()), U.obj, false, CV4.W);
  drawOocyte4(g, s);
  drawShards(g, "s4", p => w2s4(...p), s, Math.min(1, Math.abs(focus4()) / 60));
  drawNeedle4(g, s);
  drawScopeFrame(g, CV4.W, CV4.H, s);
  hudStage(g, CV4.H, "s4");
}
function drawOocyte4(g, s) {
  // общият ооцит (същият като в етап 3), с вдлъбнатината на zona и фунията на мембраната
  const [cx, cy] = w2s4(0, 0);
  drawOocyteBody(g, { cx, cy, s, M: U.cell.M, granules: U.cell.granules, focus: focus4(), obj: U.obj,
    dent: U.zona.pierced ? null : { amt: U.zona.dent, ang: U.zona.ang },
    funnel: U.mem.broken ? null : { inv: U.mem.inv, ang: U.mem.ang } });
  if (U.sperm.out && U.sperm.pos) drawSpermScreen(g, ...w2s4(U.sperm.pos[0], U.sperm.pos[1]), sd4(), s, 1, U.sperm.sp, U.sperm.loc === "ooplasm", 0, U.sperm.dirIn || 1);
  if (U.oilIn) drawOil(g, ...w2s4(U.oilIn[0], U.oilIn[1]), 5 * s, true);   // капчица олио в ооцита (needle.js)
}
function drawNeedle4(g, s) {
  // общата игла; размазана, ако не е на височината на фокуса; с цитоплазмата и сперматозоида вътре
  const [tx, ty] = w2s4(...rel4());
  drawNeedle(g, { tx, ty, sd: sd4(), s, blur: Math.min(1, Math.abs(U.z - focus4()) / 25), W: CV4.W, cyto: U.cyto,
                  sperm: [...(!U.sperm.out && !U.sperm.none ? [U.sperm] : []), ...U.queue], ...needleLook(U.bend) });
}

/* ---------------- вход */
const cv4 = $("cv4");
function resize4() { [CV4.W, CV4.H, CV4.g] = fitCanvas(cv4, "scope4"); }
watchScope("s4", resize4);
bindScope(cv4, "s4", {                                        // 4.12: общо в controls.js - влачене мести иглата
  hover: () => "grab",
  move: (m, dx, dy) => { const s = scale4(); pendAdd(U, dx / s, dy / s); },
});
function setObj4(i) { setObjective(STAGES.s4, i); }
$("btnCheck4").onclick = () => check4();
$("btnNew4").onclick = () => newSeries4();
$("res4Next").onclick = () => newCell4();
function open4() { U.oc = [0, 0]; U.lift = () => 0; U.obj = 3; U.n = CNT.s4; U.load = CNT.s4load; U.results = []; U.queue = []; resize4(); newCell4(); helpOpen("s4"); }   // 4.12: openStage (ui.js)

/* ---------------- цикъл */
function frame4(dt) {                                       // 4.12: от общия цикъл (controls.js: frameLoop)
  if (CV4.g && U.session) {
    if (accepts4()) {
      pendStep(U, dt, moveTip4);
      const fine = fineK(keys4);
      const [mx, my] = keyXY(keys4, "needle");
      joy(mx, my, C4.PIP_SPEED * fine * dt, moveTip4);
      const dz = keyAx(keys4, "needle", "z", U.holdUp, U.holdDown);
      if (dz) start4();
      // 4.10 (Тихомир): на дъното иглата се плъзга напред (към ооцита), после се огъва и се чупи - както в етапи 2, 3 и 5
      const zWas = U.z;
      PIP4.drive(dz * C4.Z_SPEED * fine * dt, dt);
      // 4.11: спусната (вдигната) върху ооцита отгоре (отдолу), без пробита zona - повреда
      offEqCheck4(zWas);
    }
    flow4(dt); if (queueStep4(U.queue, U.lastCol)) U.poly = true;
    if (U.sperm.out && U.sperm.loc === "out" && U.queue.length && accepts4()) {      // изтласкан в средата: изгубен, следващият
      penalize(U.pen, "spilled");
      nextSperm4();
      say([T("Сперматозоидът излезе в средата и е изгубен."), T("В иглата има още: продължи със следващия.")], "warn", 3200);
    }
    clockStep("s4", dt, lim(4), () => showResult4(false));
    uiTick("s4", dt);
  }
}
