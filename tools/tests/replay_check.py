"""4.12: записът и прегледът - едно и също. Във всеки етап: действия (клавиши, мишка, бутони) на живо, после прегледът
на записа от чисто зареждане; състоянието в края трябва да е еднакво. python3 replay_check.py DIR [PORT]"""
import asyncio, sys, subprocess, time, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from regress import INIT, SNAP, STEPS
from playwright.async_api import async_playwright

CAN = {"startStage1": "cv1", "startStage3": "cv3", "startStage2": "cv", "startStage4": "cv4", "startStage5": "cv5"}

async def main(root, port):
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port)], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    bad, errs = 0, []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for btn, cv in CAN.items():
            for practice in ("true", "false"):
                ctx = await b.new_context(viewport={"width": 1440, "height": 900})
                pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
                await pg.add_init_script(INIT)
                await pg.goto(f"http://localhost:{port}/index.html#lang=bg"); await pg.wait_for_timeout(800)
                await pg.evaluate("__tick(5)")
                if await pg.evaluate("!$('news').hidden"): await pg.click("#newsClose"); await pg.evaluate("__tick(3)")
                if practice == "true": await pg.click("#pickMode [data-v=practice]")
                await pg.evaluate("__tick(3)"); await pg.click(f"#{btn}"); await pg.evaluate("__tick(5)")
                await pg.keyboard.press("Escape"); await pg.evaluate("__tick(3)")       # помощта
                if btn == "startStage1": await pg.keyboard.press("Enter"); await pg.evaluate("__tick(3)")
                box = await pg.locator(f"#{cv}").bounding_box()
                for i, (k, n) in enumerate(STEPS):
                    await pg.keyboard.down(k if k != " " else "Space"); await pg.evaluate(f"__tick({n})"); await pg.keyboard.up(k if k != " " else "Space")
                    await pg.evaluate("__tick(3)")
                    if i % 5 == 2:                                                     # мишка: влачене и кратко щракване
                        x0, y0 = box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.5
                        await pg.mouse.move(x0, y0); await pg.mouse.down(); await pg.evaluate("__tick(2)")
                        await pg.mouse.move(x0 + 40, y0 + 25, steps=3); await pg.evaluate("__tick(2)"); await pg.mouse.up(); await pg.evaluate("__tick(5)")
                        await pg.mouse.click(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.6); await pg.evaluate("__tick(5)")
                    if i == 12 and await pg.evaluate("!$('bigErr').hidden"): await pg.click("#bigErrClose"); await pg.evaluate("__tick(3)")
                await pg.evaluate("__tick(30)")
                live = await pg.evaluate(SNAP); data = await pg.evaluate("JSON.stringify(REC.data)")
                n = await pg.evaluate("REC.data.frames.length")
                pg2 = await ctx.new_page(); pg2.on("pageerror", lambda e: errs.append("replay: " + str(e)))
                await pg2.set_viewport_size({"width": 1180, "height": 760})            # друг екран: размерът е от записа
                await pg2.add_init_script(INIT)
                await pg2.goto(f"http://localhost:{port}/index.html#lang=bg"); await pg2.evaluate("d => localStorage.setItem('icsi_rec_play', d)", data)
                await pg2.goto(f"http://localhost:{port}/index.html#replay&at={n}&lang=bg"); await pg2.reload(); await pg2.wait_for_timeout(800)
                for _ in range(60):
                    await pg2.evaluate("__tick(1)")
                    if await pg2.evaluate("REC.target == null && REC.i >= REC.times.length"): break
                rep = await pg2.evaluate(SNAP); i2 = await pg2.evaluate("REC.i")
                diff = [k for k in live if live[k] != rep.get(k)]
                ok = not diff and i2 == n
                if not ok: bad += 1
                print("OK " if ok else "ГРЕШКА", btn, practice, f"кадри {n}, събития {len(json.loads(data)['events'])}", diff[:3],
                      "" if ok else str({k: (str(live[k])[:200], str(rep.get(k))[:200]) for k in diff[:1]}))
                await ctx.close()
        await b.close()
    srv.terminate()
    print("записи:", len(CAN) * 2, "разлики:", bad, "грешки в страницата:", len(errs), errs[:3])

if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 8870))
