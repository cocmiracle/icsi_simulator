"use strict";
/* ============================================================ правила (rules.ini) */
function parseIni(text) {
  const out = {}; let sec = "";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[;#].*$/, "").trim();
    if (!line) continue;
    const m = line.match(/^\[(.+)\]$/);
    if (m) { sec = m[1].trim().toLowerCase(); out[sec] = out[sec] || {}; continue; }
    const kv = line.match(/^([^=]+)=(.*)$/);
    if (kv && sec) out[sec][kv[1].trim().toLowerCase()] = kv[2].trim();
  }
  return out;
}
function applyRules(r) {
  const num = (sec, key, lo, hi, cur) => {
    const v = parseFloat(((r[sec] || {})[key] ?? ""));
    return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : cur;
  };
  LIMIT = num("general", "time_limit_s", 10, 600, LIMIT);
  for (const st of [1, 2, 3, 4, 5]) { const v = parseFloat(((r["stage" + st] || {}).time_limit_s ?? "")); if (Number.isFinite(v)) LIM[st] = Math.max(10, Math.min(1800, v)); }
  const cn = (sec, key, k) => { const v = parseInt(((r[sec] || {})[key] ?? ""), 10); if (Number.isFinite(v)) CNT[k] = v; };
  cn("stage1", "oocytes", "s1"); cn("stage2", "sperm", "s2"); cn("stage3", "oocytes", "s3");
  cn("stage4", "oocytes", "s4"); cn("stage5", "oocytes", "s5"); cn("stage5", "sperm", "s5sperm");
  AUTO_NEXT_S = num("general", "auto_next_s", 0, 30, AUTO_NEXT_S);
  C3.SPEED = [num("stage2", "sperm_speed_min", 0, 100, C3.SPEED[0]), num("stage2", "sperm_speed_max", 0, 100, C3.SPEED[1])];
  C3.SPEED_K = num("stage2", "practice_speed_factor", 0.05, 3, C3.SPEED_K);
  C3.EXAM_SPEED_K = num("stage2", "exam_speed_factor", 0.05, 3, C3.EXAM_SPEED_K);
  C3.LAND_TOL = num("stage2", "land_tol_um", 1, 15, C3.LAND_TOL);
  C3.LAND_TOL1 = num("stage2", "level1_land_tol_um", 1, 30, C3.LAND_TOL1);
  C3.WAIT_K = num("stage2", "wait_factor", 0, 1, C3.WAIT_K);
  C3.NEEDLE_BLUR_MAX = num("stage2", "needle_blur_max", 0, 1, C3.NEEDLE_BLUR_MAX);
  BEND.HOLD_S = num("stage2", "land_pause_s", 0, 3, BEND.HOLD_S);
  { const st2 = r.stage2 || {}, yes = v => /^(yes|да|1|true|on)$/i.test(String(v).trim());
    if (st2.practice_level != null) LEVEL2 = num("stage2", "practice_level", 1, 2, LEVEL2) >= 2 ? 2 : 1;
    if (st2.exam_level != null) EXAM_LEVEL2 = num("stage2", "exam_level", 1, 2, EXAM_LEVEL2) >= 2 ? 2 : 1;
    if (st2.exam_single_move != null) EXAM_SINGLE2 = yes(st2.exam_single_move);
    if (st2.tip_marker != null) TIP_MARK2 = yes(st2.tip_marker);
    if (st2.practice_single_move != null) PRACTICE_SINGLE2 = yes(st2.practice_single_move);
    if (st2.click_aim != null) CLICK_AIM2 = yes(st2.click_aim);
    if (st2.immobilize != null) IMMOB_MODE2 = /slide/i.test(st2.immobilize) ? "slide" : "land"; }
  { const v = (r.stage2 || {}).aim_hint; if (v != null) AIM_HINT2 = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  C3.DEPTH = num("stage2", "drop_depth_um", 20, 300, C3.DEPTH);
  C3.BOTTOM_SHARE = num("stage2", "bottom_share", 0, 1, C3.BOTTOM_SHARE);
  C3.NORMAL_SHARE = num("stage2", "normal_share", 0, 1, C3.NORMAL_SHARE);
  C3.IMMOTILE = num("stage2", "immotile_share", 0, 1, C3.IMMOTILE);
  C3.IMMOB_ZONE = [num("stage2", "immob_from", 0, 1, C3.IMMOB_ZONE[0]), num("stage2", "immob_to", 0, 1, C3.IMMOB_ZONE[1])];
  C3.SNAP_SPEED = num("stage2", "snap_speed_um_s", 5, 200, C3.SNAP_SPEED); C3.SNAP_OK = num("stage2", "snap_success", 0, 1, C3.SNAP_OK);
  C3.MIN_ANGLE = num("stage2", "min_angle_deg", 0, 90, C3.MIN_ANGLE); C3.STUN_SHARE = num("stage2", "stunned_share", 0, 1, C3.STUN_SHARE);
  C3.SLOW_SHARE = num("stage2", "slow_share", 0, 1, C3.SLOW_SHARE); C3.FAST_SHARE = num("stage2", "fast_share", 0, 1, C3.FAST_SHARE);
  C3.CIRCLE_SHARE = num("stage2", "circle_share", 0, 1, C3.CIRCLE_SHARE); C3.WALL_LEAVE = num("stage2", "wall_leave", 0, 5, C3.WALL_LEAVE);
  C3.HEAD_MIN = num("stage2", "head_min_um", 0, 500, C3.HEAD_MIN);
  C3.HEAD_MAX = num("stage2", "head_max_um", 0, 500, C3.HEAD_MAX);
  C3.ASP_RANGE = num("stage2", "aspiration_range_um", 3, 60, C3.ASP_RANGE); C3.ASP_Z = num("stage2", "aspiration_height_um", 2, 60, C3.ASP_Z);
  C3.IN_SWIM = num("stage2", "in_needle_swim_um_s", 0, 50, C3.IN_SWIM); C3.IN_DRIFT = num("stage2", "in_needle_drift_um", 1, 200, C3.IN_DRIFT);
  { const v = (r.stage2 || {}).extra_sperm; if (v != null) C3.EXTRA = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  ORIENT_TOL_H = num("stage3", "orient_tol_h", 0.05, 6, ORIENT_TOL_H);
  DEMO.base = num("demo", "text_scale", 0.5, 3, DEMO.base);                               // [demo] text_scale
  { const v = (r.record || {}).enabled; if (v != null) recEnable(/^(yes|да|1|true|on)$/i.test(String(v).trim())); }   // [record] enabled
  DEMO.msgMs = num("demo", "message_s", 2, 60, DEMO.msgMs / 1000) * 1000;                // [demo] message_s - съобщението на големия екран
  { const v = (r.demo || {}).enabled; if (v != null) $("menuDemo").hidden = !/^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  TILT_TOL = num("stage3", "tilt_tol_deg", 1, 90, TILT_TOL);
  Z2_TOL = num("stage3", "equator_tol_um", 1, 100, Z2_TOL);
  HOLD_FLOOR2 = num("stage3", "holding_floor_um", 0, 150, HOLD_FLOOR2);
  FOC.min = -num("focus", "below_bottom_um", 0, 200, -FOC.min);
  CAPTURE = num("stage3", "capture_um", 5, 200, CAPTURE);
  { const v = (r.stage3 || {}).practice_easy_start; if (v != null) EASY_START3 = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  { const v = (r.stage3 || {}).roll; if (v != null) ROLL3 = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  CLOCK_ROLL = num("stage3", "clock_roll", 0.1, 5, CLOCK_ROLL);
  const sc = r.scoring || {}, n = (k, cur) => { const v = parseFloat(sc[k] ?? ""); return Number.isFinite(v) && v >= 0 ? v : cur; };
  SCORE.start = n("start_points", SCORE.start); SCORE.pass = n("pass_score", SCORE.pass);
  for (const k of Object.keys(SCORE.s2)) SCORE.s2[k] = n("sperm_" + k, SCORE.s2[k]);
  for (const k of Object.keys(SCORE.s3)) SCORE.s3[k] = n("oocyte_" + k, SCORE.s3[k]);
  for (const k of Object.keys(SCORE.s4)) SCORE.s4[k] = n("injection_" + k, SCORE.s4[k]);
  for (const k of Object.keys(SCORE.s1)) SCORE.s1[k] = n("selection_" + k, SCORE.s1[k]);
  const fr = r.focus || {}, fs = parseFloat(fr.speed_um_s ?? "");
  if (Number.isFinite(fs) && fs > 0 && fs <= 200) FOC.speed = fs;
  if (fr.wheel != null) FOC.wheel = /^(yes|да|1|true|on)$/i.test(String(fr.wheel).trim());
  const s1r = r.stage1 || {}, n1 = (k, cur) => { const v = parseFloat(s1r[k] ?? ""); return Number.isFinite(v) && v >= 0 && v <= 1 ? v : cur; };
  C1.IMMATURE = n1("immature_share", C1.IMMATURE); C1.DEGEN = n1("degenerate_share", C1.DEGEN); C1.CLEAN = n1("no_anomaly_share", C1.CLEAN);
  { const v = parseFloat(s1r.orient_tol_h ?? ""); if (Number.isFinite(v) && v > 0 && v <= 6) C1.ORIENT_TOL_H = v; }

  // скала [grades]: „от колко точки нагоре = оценка“
  const gr = Object.entries(r.grades || {}).map(([k, v]) => [parseFloat(k), String(v).trim()]).filter(([k, v]) => Number.isFinite(k) && v);
  if (gr.length) GRADES = gr.sort((a, b) => b[0] - a[0]);
  // „издържан“ започва от най-ниската оценка над тази от 0 точки (ако има такава)
  const passFrom = GRADES.length ? (GRADES[GRADES.length - 1][0] === 0 ? (GRADES[GRADES.length - 2] || [0])[0] : GRADES[GRADES.length - 1][0]) : SCORE.pass;
  if (GRADES.length > 1 && passFrom !== SCORE.pass) {
    GAME.rulesWarn = T`Внимание: скалата [grades] започва „издържан“ от ${passFrom}, а pass_score е ${SCORE.pass}.`;
    console.warn(GAME.rulesWarn);
  }
  const s5r = r.stage5 || {}, w5 = k => { const v = parseFloat(s5r[k] ?? ""); return Number.isFinite(v) && v >= 0 ? v : null; };
  for (const [k, key] of [["sperm", "weight_sperm"], ["oocyte", "weight_oocyte"], ["injection", "weight_injection"]]) { const v = w5(key); if (v !== null) C5.W[k] = v; }
  const s4r = r.stage4 || {}, n4 = (k, lo, hi, cur) => { const v = parseFloat(s4r[k] ?? ""); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : cur; };
  C4.ZONA_BREAK = n4("zona_break_um", 2, 40, C4.ZONA_BREAK); C4.MEM_BREAK = n4("membrane_break_um", 1, 40, C4.MEM_BREAK);
  C4.LYSIS = n4("lysis_um", 5, 150, C4.LYSIS); C4.MEDIUM_TOL = n4("medium_tol_um", 2, 100, C4.MEDIUM_TOL); C4.HEIGHT_TOL = n4("height_tol_um", 2, 40, C4.HEIGHT_TOL);
  { const v = (r.stage4 || {}).off_equator_free; if (v != null) C4.OFF_EQ_FREE = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  C4.DEPTH_MIN = n4("sperm_depth_min", 0, 1, C4.DEPTH_MIN); C4.DEPTH_MAX = n4("sperm_depth_max", 0, 1, C4.DEPTH_MAX);
  C4.ENTRY_BAND = n4("entry_band_um", 0, 80, C4.ENTRY_BAND); C4.MEM_PUSH = n4("membrane_push_break", 0, 1, C4.MEM_PUSH);
  C4.PB_JITTER = n4("pb_jitter_deg", 0, 45, C4.PB_JITTER); C4.SPERM_U = n4("sperm_start_um", 2, 30, C4.SPERM_U);
  { const g = r.general || {}, yn = v => /^(yes|да|1|true|on)$/i.test(String(v).trim());
    if (g.random_start_practice != null) RSTART.practice = yn(g.random_start_practice);
    if (g.random_start_exam != null) RSTART.exam = yn(g.random_start_exam);
    if (g.random_focus_practice != null) RSTART.focusPractice = yn(g.random_focus_practice);
    const a = parseFloat(g.random_defocus_min_um ?? ""), b = parseFloat(g.random_defocus_max_um ?? "");
    if (Number.isFinite(a) && a >= 0 && a <= 100) RSTART.min = a;
    if (Number.isFinite(b) && b >= RSTART.min && b <= 120) RSTART.max = b; }
  { const v = sc.big_error_broken_needle; if (v != null) BIG.broken = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  { const v = sc.big_error_exam; if (v != null) BIG.exam = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  { const v = sc.big_error_practice; if (v != null) BIG.practice = /^(yes|да|1|true|on)$/i.test(String(v).trim()); }
  const smx = parseInt(((r.stage2 || {}).sperm_max ?? ""), 10);
  if (Number.isFinite(smx)) C3.LOAD_MAX = Math.max(1, Math.min(3, smx));
  renderCnt(); updLimTexts();
  const odv = parseFloat(((r.stage3 || {}).holding_od_um ?? ""));
  if (Number.isFinite(odv) && odv >= 30 && odv <= 250) HOLD_OD_UM = odv;
  const rot = ((r.stage3 || {}).rotation || "").toLowerCase();
  if (["pipette", "button", "both"].includes(rot)) ROT3 = rot;
  applyRotationRule();
  const lg = ((r.general || {}).language || "").toLowerCase();
  if (lg && !I18N.chosen && lg !== I18N.lang && I18N.langs.some(x => x[0] === lg)) {     // [general] language
    const u = new URL(location.href); u.searchParams.delete("lang"); u.hash = "lang=" + lg; location.replace(u.toString()); location.reload(); return;
  }
  const mode = ((r.general || {}).default_mode || "").toLowerCase();
  if (mode === "practice" || mode === "exam") {
    GAME.practice = mode === "practice";
    document.querySelectorAll("#pickMode .btn").forEach(b => b.setAttribute("aria-pressed", (b.dataset.v === "practice") === GAME.practice));
  }
}
// правилата от rules.ini (текстът се пази в записа - прегледът ги прилага в същия кадър, без да чете файла)
function rulesApply(text) {
  REC.ev("rules", text);
  applyRules(parseIni(text));
  GAME.rulesSource = "rules.ini";
  $("rulesSrc").textContent = T("Правила: rules.ini") + (GAME.rulesWarn ? " ⚠" : "");
  if (GAME.rulesWarn) $("rulesSrc").title = GAME.rulesWarn;
}
(async () => {
  if (REC.replay || !/^https?:$/.test(location.protocol)) return;      // прегледът - от записа; отворена като файл - вградените
  try {
    const res = await fetch("rules.ini", { cache: "no-store" });
    if (res.ok) rulesApply(await res.text());
  } catch (e) { /* няма файл - остават вградените */ }
})();
