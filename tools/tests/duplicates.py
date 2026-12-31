"""Пазач на правилото (4.12): всяко действие се прави само на едно място, веднъж.
Търси еднакви или почти еднакви функции в js/*.js (без коментари; имената без окончанието на етапа: keys3 = keys4).
python3 duplicates.py [ПРАГ=0.85]  -> списък; изход 1, ако има."""
import re, sys, os, glob, difflib, itertools
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
LIM = float(sys.argv[1]) if len(sys.argv) > 1 else 0.85
def strip(src):
    src = re.sub(r"/\*.*?\*/", " ", src, flags=re.S)
    return "\n".join(re.sub(r"(^|[^:\\])//.*$", r"\1", l) for l in src.split("\n"))
def funcs(path):
    src = strip(open(path, encoding="utf-8").read()); out = []
    for m in re.finditer(r"^(?:async )?function (\w+)\s*\([^)]*\)\s*\{|^const (\w+) = (?:\([^)]*\)|\w+) => \{", src, re.M):
        i = m.end(); d = 1
        while d and i < len(src):
            d += {"{": 1, "}": -1}.get(src[i], 0); i += 1
        body = src[m.end():i - 1]
        toks = re.findall(r"[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|\S", body)
        toks = [re.sub(r"(?<=[A-Za-z_])\d$", "", t) for t in toks]          # keys3 -> keys
        if len(toks) >= 25: out.append((os.path.relpath(path, ROOT), m.group(1) or m.group(2), toks))
    return out
allf = [f for p in sorted(glob.glob(os.path.join(ROOT, "js", "*.js"))) for f in funcs(p)]
bad = []
for (fa, na, ta), (fb, nb, tb) in itertools.combinations(allf, 2):
    if abs(len(ta) - len(tb)) > 0.3 * max(len(ta), len(tb)): continue
    r = difflib.SequenceMatcher(None, ta, tb, autojunk=False).ratio()
    if r >= LIM: bad.append((r, fa, na, fb, nb))
for r, fa, na, fb, nb in sorted(bad, reverse=True): print(f"{r:.2f}  {fa}:{na}  ~  {fb}:{nb}")
print(f"функции: {len(allf)}, подобни двойки (>= {LIM}): {len(bad)}")
sys.exit(1 if bad else 0)
