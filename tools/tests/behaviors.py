"""Проверки „поведение × етап“ (4.11): едно и също поведение се проверява във всички етапи, където го има.
python3 behaviors.py DIR [PORT]  ->  таблица OK / ГРЕШКА; изход с код 1 при грешка."""
import asyncio, sys, subprocess, time
from playwright.async_api import async_playwright
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from regress import INIT

# етап (ключ в STAGES), бутон в менюто, клавиш „надолу“ за всяка игла (по реда на STAGES[..].needles())
STG = [("t3", "startStage3", ["e"]), ("s3", "startStage2", ["e", "o"]), ("s4", "startStage4", ["o"]), ("s5", "startStage5", ["e", "o"])]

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
                    if key == "s3" and ni == 1: await pg.evaluate("S.activePip = 'inj'")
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
        # отчупено парче на дъното след счупване (етапи 2, 3, 4)
        for key, btn, js in (("t3", "startStage3", "T3.shard"), ("s3", "startStage2", "S.shardInj"), ("s4", "startStage4", "U.shard")):
            await open_stage(pg, btn, "true")
            n = f"STAGES.{key}.needles()[{1 if key == 's3' else 0}]"
            if key == "s3": await pg.evaluate("S.activePip = 'inj'")
            await pg.evaluate(f"{n}.z = {n}.floor() + 1")
            k = "o" if key in ("s3", "s4") else "e"
            await pg.keyboard.down(k); await pg.evaluate("__tick(240)"); await pg.keyboard.up(k)
            ok("отчупено парче на дъното", key, await pg.evaluate(f"!!{js}"))
            await pg.evaluate("bigErrClose()")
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
    print(f"\nпроверки: {len(rows)}, грешки: {len(bad)}, грешки в страницата: {len(errs)} {errs[:3]}")
    sys.exit(1 if bad or errs else 0)

if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 8850))
