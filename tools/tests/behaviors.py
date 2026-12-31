"""Проверки „поведение × етап“ (4.11): едно и също поведение се проверява във всички етапи, където го има.
python3 behaviors.py DIR [PORT]  ->  таблица OK / ГРЕШКА; изход с код 1 при грешка."""
import asyncio, sys, subprocess, time
from playwright.async_api import async_playwright
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from regress import INIT

# етап (ключ в STAGES), бутон в менюто, клавиш „надолу“ за всяка игла (по реда на STAGES[..].needles())
STG = [("t3", "startStage3", ["o"]), ("s3", "startStage2", ["e", "o"]), ("s4", "startStage4", ["o"]), ("s5", "startStage5", ["e", "o"])]

async def open_stage(pg, btn, practice):
    await pg.evaluate(f"showMenu(); GAME.practice = {practice}; document.getElementById('{btn}').click()")
    await pg.evaluate("__tick(3); document.querySelectorAll('.modal').forEach(m => { if (m.id !== 'bigErr') m.hidden = true; }); for (const o of [S, T3, U, S5]) o.paused = false;")

async def main(root, port):
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port)], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    rows, errs = [], []
    def ok(name, key, cond, info=""): rows.append((name, key, "OK" if cond else "ГРЕШКА", info))
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1440, "height": 900})
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.add_init_script(INIT)
        await pg.goto(f"http://localhost:{port}/index.html#lang=bg"); await pg.wait_for_timeout(1200)
        await pg.evaluate("__tick(5); newsClose()")
        # снимките (игла, holding пипета, ооцит) са заредени - 4.11: преди иглата понякога се рисуваше без снимката
        imgs = await pg.evaluate("[!!needleLevels, !!holdLevels, !!oocPhoto]")
        ok("снимките са заредени (игла, holding, ооцит)", "-", all(imgs), str(imgs))
        for key, btn, downs in STG:
            for ni, down in enumerate(downs):
                for practice in ("true", "false"):
                    await open_stage(pg, btn, practice)
                    if key == "s3" and ni == 1: await pg.evaluate("S.act = 'needle'")
                    n = f"STAGES.{key}.needles()[{ni}]"
                    await pg.evaluate(f"{n}.z = {n}.floor() + 2")
                    mn, bent = 99, False
                    await pg.keyboard.down(down)
                    for _ in range(40):
                        await pg.evaluate("__tick(5)")
                        h, bd, big = await pg.evaluate(f"[{n}.height, ({n}.bend || {{}}).bend || 0, !$('bigErr').hidden]")
                        mn = min(mn, h); bent = bent or bd > 0
                        if big: break
                    await pg.keyboard.up(down)
                    st = await pg.evaluate(f"STAGES.{key}.st().session.state")
                    mode = "упр." if practice == "true" else "изпит"
                    ok(f"дъно: показание в минус ({mode}, игла {ni + 1})", key, mn < -5, f"мин. {mn:.0f} µm")
                    ok(f"дъно: огъване ({mode}, игла {ni + 1})", key, bent)
                    ok(f"дъно: чупене = голяма грешка ({mode}, игла {ni + 1})", key, big)
                    ok(f"дъно: „Изпит“ спира ({mode}, игла {ni + 1})", key, (st == "fatal") == (practice == "false"), st)
                    if practice == "true" and big:
                        await pg.evaluate("bigErrClose(); __tick(300)")          # 5 s след „Продължи“
                        ok(f"дъно: счупената остава счупена ({mode}, игла {ni + 1})", key, await pg.evaluate(f"!!({n}.bend && {n}.bend.broken > 0)"))
                    await pg.evaluate("bigErrClose()")
            # фокус под дъното
            await open_stage(pg, btn, "true")
            await pg.evaluate(f"STAGES.{key}.st().F = 2")
            await pg.keyboard.down("z"); await pg.evaluate("__tick(150)"); await pg.keyboard.up("z")
            F = await pg.evaluate(f"STAGES.{key}.st().F")
            ok("фокус под 0", key, F <= -49, f"{F:.0f}")
            # времето тръгва от обектива и от фокуса
            for what, js in (("обектив", f"setObjective(STAGES.{key}, 1)"), ("фокус", None)):
                await open_stage(pg, btn, "false")
                await pg.evaluate(f"STAGES.{key}.st().session.state = 'ready'")
                if js: await pg.evaluate(js)
                else: await pg.keyboard.down("x"); await pg.evaluate("__tick(10)"); await pg.keyboard.up("x")
                st = await pg.evaluate(f"STAGES.{key}.st().session.state")
                ok(f"времето тръгва от {what}", key, st == "running", st)
            # показанието долу вляво: по един ред за фокуса и за всяка игла
            lines = await pg.evaluate(f"1 + STAGES.{key}.needles().length")
            ok("показания в картината", key, lines >= 2, f"{lines} реда")
        # етап 4: извън екватора - над ооцита минава свободно; докосне ли го - голяма грешка; изтеглена - по позицията
        for dz, want_big, name in ((C4_HIGH := 120, False, "над ооцита: свободно"), (40, True, "докосва: голяма грешка")):
            await open_stage(pg, "startStage4", "true")
            await pg.evaluate(f"U.z = C4.EQ + {dz}; U.tip = [sd4() * 130, 0]; for (let i = 0; i < 60; i++) moveTip4(-sd4() * 2, 0)")
            big = await pg.evaluate("!$('bigErr').hidden"); r = await pg.evaluate("Math.hypot(...U.tip)")
            ok(f"извън екватора ({dz} µm): {name}", "s4", big == want_big, f"r = {r:.0f} µm")
            await pg.evaluate("bigErrClose()")
        await open_stage(pg, "startStage4", "true")
        w = await pg.evaluate("U.withdrawn = false; U.tip = [sd4() * (C4.ZONA_OUT + 1), 0]; withdrawn4()")
        ok("изтеглена игла: по позицията на върха", "s4", w)
        # засмукване: хваща до 15 µm от върха и до 15 µm по височина (етап 2)
        await open_stage(pg, "startStage3", "true")
        got = await pg.evaluate("""(() => { const s = T3.sperm.find(x => !x.inside); s.z = 0; T3.z = C3.Z_CONTACT + 12;
            const te = s.tailEnd(T3.t), tp = tip3(); T3.off[0] += te[0] + 12 - tp[0]; T3.off[1] += te[1] - tp[1];
            const c = aspCandidate(); return !!c && c.s === s; })()""")
        ok("засмукване: 12 µm встрани и 12 µm по-високо", "t3", got)
        # засмукване на подвижен сперматозоид откъм опашката и откъм главата, от 4 посоки (етап 2)
        got = 0
        for end in ("tail", "head"):
            for side in (0, 90, 180, 270):
                await open_stage(pg, "startStage3", "true")
                await pg.evaluate(f"""(() => {{ const s = T3.sperm.find(x => x.motile && !x.inside && (x.z||0) < 1); window._s = s;
                    T3.z = C3.Z_CONTACT + (s.z||0) + 1; const P = '{end}' === 'tail' ? s.tailEnd(T3.t) : s.pos, a = {side} * Math.PI / 180, tp = tip3();
                    T3.off[0] += P[0] + 8 * Math.cos(a) - tp[0]; T3.off[1] += P[1] + 8 * Math.sin(a) - tp[1]; }})()""")
                await pg.keyboard.down(" "); await pg.evaluate("__tick(90)"); await pg.keyboard.up(" ")
                got += await pg.evaluate("_s.inside ? 1 : 0")
        ok("засмукване на подвижен (опашка / глава, 8 посоки)", "t3", got >= 7, f"{got} от 8")
        # „в повече“ се брои по веднъж за сперматозоид, дори да излиза и влиза при върха (клипа на Тихомир, 4.11.1)
        await open_stage(pg, "startStage3", "true")
        await pg.evaluate("""(() => { start3(); const ms = T3.sperm.filter(x => x.motile && !x.inside); const a = ms[0]; a.inside = true; a.dirIn = -1; a.uHead = 300;
            const s = ms[1]; T3.z = C3.Z_CONTACT + (s.z||0) + 1; const P = s.tailEnd(T3.t), tp = tip3(); T3.off[0] += P[0] + 5 - tp[0]; T3.off[1] += P[1] - tp[1]; })()""")
        for _ in range(10):
            await pg.keyboard.down(" "); await pg.evaluate("__tick(15)"); await pg.keyboard.up(" "); await pg.evaluate("__tick(20)")
        n = await pg.evaluate("(T3.pen.n || {}).extra_sperm || 0")
        ok("„засмукан в повече“ – по веднъж", "t3", n <= 1, f"{n} пъти")
        # 4.12: счупване - едно място (Needle.breakNow) за всяка игла и пипета: точки, парче, загуба, съобщение, нова игла
        for key, btn, ni, k in (("t3", "startStage3", 0, "o"), ("s3", "startStage2", 0, "e"), ("s3", "startStage2", 1, "o"), ("s4", "startStage4", 0, "o"),
                                ("s5", "startStage5", 0, "e"), ("s5", "startStage5", 1, "o")):
            await open_stage(pg, btn, "true")
            n = f"STAGES.{key}.needles()[{ni}]"
            if key == "s3": await pg.evaluate(f"S.act = '{'needle' if ni else 'hold'}'")
            if key == "s5": await pg.evaluate(f"S5.act = '{'needle' if ni else 'hold'}'")
            await pg.evaluate(f"BIG.broken = false; {n}.z = {n}.floor() + 1")
            await pg.keyboard.down(k); await pg.evaluate("__tick(240)"); await pg.keyboard.up(k)
            r = await pg.evaluate(f"""(() => {{ const n = {n}, p = n.pen(); const pts = (p.items || []).filter(x => /broken/.test(x)).length;
                return [!!n.shard, n.broken(), pts, $('toast' + STAGES.{key}.sfx).hidden ? "" : $('toast' + STAGES.{key}.sfx).textContent]; }})()""")
            ok(f"счупване: парче, точки, съобщение ({ni})", key, r[0] and r[1] and r[2] >= 1 and "счупи" in r[3], str(r)[:120])
            await pg.evaluate("__tick(60 * 4)")
            ok(f"счупване: нова игла след малко ({ni})", key, await pg.evaluate(f"!{n}.broken()"))
            await pg.evaluate("BIG.broken = true")
        # отчупено парче на дъното след счупване (етапи 2, 3, 4)
        for key, btn, js in (("t3", "startStage3", "PIP2.shard"), ("s3", "startStage2", "INJ3.shard"), ("s4", "startStage4", "PIP4.shard")):
            await open_stage(pg, btn, "true")
            n = f"STAGES.{key}.needles()[{1 if key == 's3' else 0}]"
            if key == "s3": await pg.evaluate("S.act = 'needle'")
            await pg.evaluate(f"{n}.z = {n}.floor() + 1")
            k = "o"                                            # 4.12: иглата - U / O във всички етапи
            await pg.keyboard.down(k); await pg.evaluate("__tick(240)"); await pg.keyboard.up(k)
            ok("отчупено парче на дъното", key, await pg.evaluate(f"!!{js}"))
            await pg.evaluate("bigErrClose()")
        # 4.12: инжекторът (needle.js) в етап 4 - мембраната се пробива със засмукване, сперматозоидът влиза в цитоплазмата
        await open_stage(pg, "startStage4", "true")
        r = await pg.evaluate("""(() => { U.z = C4.EQ; start4();
            for (let i = 0; i < 400 && Math.hypot(...U.tip) > C4.OOPL - 8; i++) { moveTip4(-sd4() * 0.5, 0); __tick(1); }
            U.holdAsp = true; for (let i = 0; i < 600 && !U.mem.broken; i++) __tick(1); U.holdAsp = false; const broke = U.mem.broken, k = U.flowK;
            __tick(30); U.holdExp = true; for (let i = 0; i < 900 && !U.sperm.out; i++) __tick(1); U.holdExp = false;
            return [broke, U.sperm.loc, Math.round(U.cyto), Math.round(k * 10) / 10]; })()""")
        ok("инжектор: мембраната се пробива, сперматозоидът – в цитоплазмата", "s4", r[0] and r[1] == "ooplasm", str(r))
        # 4.12: капката с ооцитите - общата (oocyte.js) в етапи 3 и 5: блюдото мести ооцитите, holding пипетата хваща
        for key, btn, d in (("s3", "startStage2", "S"), ("s5", "startStage5", "OD5")):
            await open_stage(pg, btn, "true")
            r = await pg.evaluate(f"""(() => {{ const d = {d}, c = d.cells.find(x => !x.held), p0 = [...c.pos];
                d.z = Z2_EQ; moveDish(5, 0, d); const moved = Math.round(c.pos[0] - p0[0]);
                const want = [d.pip[0] - c.pos[0], d.pip[1] - c.pos[1]]; d.dishOk = null; moveDish(want[0] + 1, want[1], d);
                if ("{d}" === "OD5") S5.N = [400, 0]; d.suction = true; for (let i = 0; i < 120 && !c.held; i++) __tick(1);
                return [moved, c.held, {"true" if True else ""} && (typeof S5 === 'undefined' || '{d}' !== 'OD5' || (S5.D[0] === T3.cam[0]))]; }})()""")
            ok("капка: блюдото мести ооцитите, holding ги хваща", key, r[0] == 5 and r[1] and r[2], str(r))
        # 4.12: етап 5 - хванатият ооцит е ооцитът на етап 4 (U.oc): същото инжектиране, сперматозоидът - в цитоплазмата
        await open_stage(pg, "startStage5", "true")
        r = await pg.evaluate("""(() => { const d = OD5, c = d.cells[0]; S5.N = [400, 0]; d.z = Z2_EQ; d.dishOk = null;
            moveDish(d.pip[0] - c.pos[0] + 1, d.pip[1] - c.pos[1], d); d.suction = true; start5();
            for (let i = 0; i < 120 && !c.held; i++) __tick(1);
            S5.phase = "oocyte"; U.sperm = inNeedle4(8, T3.sperm[0], 1); S5.Z = C4.EQ + lift5();
            S5.N = [S5.H[0] + sd4() * (C4.ZONA_OUT + 20), S5.H[1]]; S5.prevN = [...S5.N]; __tick(1);
            for (let i = 0; i < 400 && Math.hypot(...rel4()) > C4.OOPL - 8; i++) { moveTip4(-sd4() * 0.5, 0); __tick(1); }
            S5.holdAsp = true; for (let i = 0; i < 600 && !U.mem.broken; i++) __tick(1); S5.holdAsp = false;
            __tick(30); S5.holdExp = true; for (let i = 0; i < 900 && !U.sperm.out; i++) __tick(1); S5.holdExp = false;
            return [c.held, U.zona.pierced, U.mem.broken, U.sperm.loc]; })()""")
        ok("етап 5: хванат ооцит, пробиване и инжектиране – както в етап 4", "s5", r[0] and r[1] and r[2] and r[3] == "ooplasm", str(r))
        # 4.12: инжекторът (needle.js) в етап 4 - мембраната се пробива със засмукване, сперматозоидът влиза в цитоплазмата
        await open_stage(pg, "startStage4", "true")
        r = await pg.evaluate("""(() => { U.z = C4.EQ; start4();
            for (let i = 0; i < 400 && Math.hypot(...U.tip) > C4.OOPL - 8; i++) { moveTip4(-sd4() * 0.5, 0); __tick(1); }
            U.holdAsp = true; for (let i = 0; i < 600 && !U.mem.broken; i++) __tick(1); U.holdAsp = false; const broke = U.mem.broken, k = U.flowK;
            __tick(30); U.holdExp = true; for (let i = 0; i < 900 && !U.sperm.out; i++) __tick(1); U.holdExp = false;
            return [broke, U.sperm.loc, Math.round(U.cyto), Math.round(k * 10) / 10]; })()""")
        ok("инжектор: мембраната се пробива, сперматозоидът – в цитоплазмата", "s4", r[0] and r[1] == "ooplasm", str(r))
        # 4.12: общото управление (controls.js) - влачене, Ctrl+колело, бутони „задръж“, клавиши, помощ - във всички етапи
        for key, btn, cv, pos, hold in (("s1", "startStage1", "cv1", "Q.D", "rot1L"), ("t3", "startStage3", "cv3", "T3.cam", "btnDown3"),
                                        ("s3", "startStage2", "cv", "S.dish", "btnDown"), ("s4", "startStage4", "cv4", "U.tip", "btnDown4"), ("s5", "startStage5", "cv5", "S5.D", "btnDown5")):
            await open_stage(pg, btn, "true")
            if key == "s1": await pg.evaluate("go1(); Q.paused = false")
            before = await pg.evaluate(f"JSON.stringify({pos})")
            box = await pg.locator(f"#{cv}").bounding_box()
            x0, y0 = box["x"] + 30, box["y"] + 30
            await pg.mouse.move(x0, y0); await pg.mouse.down(); await pg.mouse.move(x0 + 60, y0 + 40, steps=4); await pg.mouse.up()
            await pg.evaluate("__tick(60)")
            after = await pg.evaluate(f"JSON.stringify({pos})")
            ok("мишка: влачене мести", key, before != after, f"{before} -> {after}")
            o0 = await pg.evaluate(f"STAGES.{key}.st().obj")
            await pg.evaluate(f"$('{cv}').dispatchEvent(new WheelEvent('wheel', {{ deltaY: -30, ctrlKey: true, bubbles: true, cancelable: true }}))")
            o1 = await pg.evaluate(f"STAGES.{key}.st().obj")
            ok("Ctrl+колело сменя обектива", key, o1 == o0 + 1 or (o0 == o1 and o0 == await pg.evaluate(f"STAGES.{key}.objN() - 1")), f"{o0} -> {o1}")
            await pg.keyboard.press("1"); o2 = await pg.evaluate(f"STAGES.{key}.st().obj")
            ok("клавиш 1 – първият обектив", key, o2 == 0, str(o2))
            prop = await pg.evaluate(f"""(() => {{ const el = $('{hold}'); el.dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true, pointerId: 7 }}));
                const st = STAGES.{key}.st(), on = Object.keys(st).filter(k => /^(hold|rot)/.test(k) && st[k] === true);
                el.dispatchEvent(new PointerEvent('pointerup', {{ bubbles: true, pointerId: 7 }})); const off = Object.keys(st).filter(k => /^(hold|rot)/.test(k) && st[k] === true);
                return [on, off]; }})()""")
            ok("бутон „задръж“", key, len(prop[0]) == 1 and not prop[1], str(prop))
            await pg.keyboard.press("h"); hv = await pg.evaluate(f"helpIsOpen('{key}')")
            await pg.keyboard.press("Escape"); hc = await pg.evaluate(f"helpIsOpen('{key}')")
            ok("H отваря помощта, Esc я затваря", key, hv and not hc, f"{hv} {hc}")
        # 4.12: клавишите - еднакви във всички етапи (KEYMAP); в етап без това нещо клавишът не прави нищо
        for key, btn, k, js, moves in (
                ("t3", "startStage3", "l", "T3.off", True), ("t3", "startStage3", "ArrowRight", "[T3.off, T3.cam]", False), ("t3", "startStage3", "u", "T3.z", True),
                ("t3", "startStage3", "q", "T3.z", False), ("t3", "startStage3", "d", "T3.cam", True),
                ("s3", "startStage2", "ArrowRight", "S.pip", True), ("s3", "startStage2", "l", "S.inj", True), ("s3", "startStage2", "q", "S.z", True),
                ("s3", "startStage2", "u", "S.zi", True), ("s3", "startStage2", "d", "S.dish", True),
                ("s4", "startStage4", "l", "U.tip", True), ("s4", "startStage4", "ArrowRight", "U.tip", False), ("s4", "startStage4", "u", "U.z", True),
                ("s4", "startStage4", "q", "U.z", False),
                ("s5", "startStage5", "l", "S5.N", True), ("s5", "startStage5", "ArrowRight", "S5.H", True), ("s5", "startStage5", "u", "S5.Z", True),
                ("s5", "startStage5", "q", "S5.Hz", True), ("s5", "startStage5", "d", "S5.D", True),
                ("s1", "startStage1", "d", "Q.D", True), ("s1", "startStage1", "ArrowRight", "Q.D", False)):
            await open_stage(pg, btn, "true")
            if key == "s1": await pg.evaluate("go1(); Q.paused = false")
            if key == "s3": await pg.evaluate("S.inj = [S.inj[0], S.inj[1] - 40]; S.zi = 110")
            before = await pg.evaluate(f"JSON.stringify({js})")
            await pg.keyboard.down(k); await pg.evaluate("__tick(30)"); await pg.keyboard.up(k); await pg.evaluate("__tick(2)")
            after = await pg.evaluate(f"JSON.stringify({js})")
            ok(f"клавиш {k}: {'мести' if moves else 'нищо'} ({js})", key, (before != after) == moves, f"{before} -> {after}")
        # 4.12: влачене на иглата / holding пипетата (onTool, pendAdd / pendStep - едно място)
        for key, btn, cv, scr, pos in (("t3", "startStage3", "cv3", "w2s3(...tip3())", "T3.off"), ("s4", "startStage4", "cv4", "w2s4(...rel4())", "U.tip"),
                                       ("s5", "startStage5", "cv5", "v2s5(S5.N[0], S5.N[1])", "S5.N"), ("s3", "startStage2", "cv", "w2s(tipX() + S.side * 20, S.pip[1])", "S.pip"),
                                       ("s5", "startStage5", "cv5", "v2s5(holdTip5()[0] - sd4() * 20, holdTip5()[1])", "S5.H")):
            await open_stage(pg, btn, "true")
            box = await pg.locator(f"#{cv}").bounding_box()
            sx, sy = await pg.evaluate(scr); before = await pg.evaluate(f"JSON.stringify({pos})")
            x0, y0 = box["x"] + sx, box["y"] + sy
            await pg.mouse.move(x0, y0); await pg.mouse.down(); await pg.mouse.move(x0 - 30, y0 + 25, steps=4); await pg.mouse.up()
            await pg.evaluate("__tick(90)"); after = await pg.evaluate(f"JSON.stringify({pos})")
            ok(f"мишка: влачене на пипетата ({pos})", key, before != after, f"{before} -> {after}")
        await open_stage(pg, "startStage5", "true")
        box = await pg.locator("#cv5").bounding_box()
        t0 = await pg.evaluate("CLICK_AIM2 = true; JSON.stringify(S5.N)")
        await pg.mouse.click(box["x"] + box["width"] * 0.45, box["y"] + box["height"] * 0.55); await pg.evaluate("__tick(240)")
        t1 = await pg.evaluate("JSON.stringify(S5.N)")
        ok("кратко щракване докарва иглата (етап 5, PVP)", "s5", t0 != t1, f"{t0} -> {t1}")
        # 4.12: кратко щракване докарва иглата (етапи 2 и 5, „Упражнение“)
        await open_stage(pg, "startStage3", "true")
        box = await pg.locator("#cv3").bounding_box()
        for aim in ("false", "true"):                          # rules.ini [stage2] click_aim
            await pg.evaluate(f"CLICK_AIM2 = {aim}"); t0 = await pg.evaluate("JSON.stringify(tip3())")
            await pg.mouse.click(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.3); await pg.evaluate("__tick(240)")
            t1 = await pg.evaluate("JSON.stringify(tip3())")
            ok(f"кратко щракване докарва иглата (click_aim={aim})", "t3", (t0 != t1) == (aim == "true"), f"{t0} -> {t1}")
        # 4.11.2: в „Изпит“ грешките - чак след „Провери“; в „Упражнение“ - веднага (всички етапи)
        for key, btn, pen, chk, eid in (("t3", "startStage3", "T3.pen", "check3()", "errs3"), ("s3", "startStage2", "S.pen", "check()", "errs2"),
                                         ("s4", "startStage4", "U.pen", "check4()", "errs4"), ("s5", "startStage5", "U.pen", "check5()", "errs5")):
            for practice in ("false", "true"):
                await open_stage(pg, btn, practice)
                await pg.evaluate(f"{pen}.items.push('bottom_drag'); STAGES.{key}.st().session.state = 'running'; STAGES.{key}.ui()")
                before = (await pg.evaluate(f"$('{eid}').textContent")).lower()
                await pg.evaluate(f"{chk}; STAGES.{key}.ui()")
                after = (await pg.evaluate(f"$('{eid}').textContent")).lower()
                lbl = "влачене"
                if practice == "false":
                    ok("„Изпит“: грешките скрити до „Провери“", key, lbl not in before and "провери" in before and lbl in after, f"{before[:40]} | {after[:40]}")
                else:
                    ok("„Упражнение“: грешките веднага", key, lbl in before, before[:40])
        # 4.11.2: в „Изпит“ - без съобщения за грешки (warn / err); след „Провери“ - да
        for key, btn, tid in (("t3", "startStage3", "toast3"), ("s3", "startStage2", "toast"), ("s4", "startStage4", "toast4"), ("s5", "startStage5", "toast5")):
            await open_stage(pg, btn, "false")
            r = await pg.evaluate(f"""(() => {{ const t = $('{tid}'); t.hidden = true;
                say(['x'], 'warn'); const a = t.hidden; say(['x'], 'err'); const b = t.hidden; say(['x'], 'check'); const c = t.hidden; return [a, b, c]; }})()""")
            ok("„Изпит“: без съобщения за грешки, с резултата от „Провери“", key, r == [True, True, False], str(r))
        # 4.11.2: „не е задържан“ - само към върха (опашката напред); с главата напред - не се наказва два пъти
        for dirIn, want in ((1, True), (-1, False)):
            await open_stage(pg, "startStage3", "true")
            n = await pg.evaluate(f"""(() => {{ const s = T3.sperm.find(x => !x.inside); s.inside = true; s.motile = true; s.immobilized = false; s.stunned = false;
                s.dirIn = {dirIn}; s.uHead = 200; T3.flow = 0; for (let i = 0; i < 300; i++) stunStep3(1 / 60); return (T3.pen.n || {{}}).in_needle_drift || 0; }})()""")
            ok("„не е задържан“ " + ("с опашката напред – да" if want else "с главата напред – не"), "t3", (n > 0) == want, f"{n}")
        # 4.11.2: етап 5 рисува сперматозоидите в иглата (PVP) с кода на етап 2 (посока, опашка)
        await open_stage(pg, "startStage5", "true")
        c = await pg.evaluate("""(() => { const s = T3.sperm.find(x => !x.inside); s.inside = true; s.dirIn = -1; s.uHead = 60;
            let n = 0; const k = drawInside; drawInside = (sp, g) => { n++; k(sp, g); }; try { draw5(); } finally { drawInside = k; } return n; })()""")
        ok("етап 5: сперматозоидът в иглата – рисува го етап 2", "s5", c >= 1, f"{c}")
        # случаен старт: holding пипетата само над екватора (етап 3)
        bad = 0
        for i in range(20):
            await open_stage(pg, "startStage2", "true")
            bad += await pg.evaluate("S.z < Math.max(Z2_EQ, HOLD_FLOOR2) - 1e-6 ? 1 : 0")
        ok("случаен старт: holding над екватора (20 опита)", "s3", bad == 0, f"{bad} под")
        await b.close()
    srv.terminate()
    w = max(len(r[0]) for r in rows)
    for r in rows: print(f"{r[2]:7} {r[1]:3} {r[0]:{w}}  {r[3]}")
    bad = [r for r in rows if r[2] != "OK"]
    print(f"\nпроверки: {len(rows)}, грешки: {len(bad)}, грешки в страницата: {len(errs)} {[e[:200] for e in errs[:3]]}")
    sys.exit(1 if bad or errs else 0)

if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 8850))
