#!/usr/bin/env python3
"""Star target calculator (mirror of Scripts/Core/Oc2StarTargets.cs).

The game computes its star thresholds at runtime in Oc2StarTargets.ApplyTo.
This script repeats the same model so the numbers can be read and tuned
without opening Unity. It reads the tutorial and World 1-2 course builders
straight from Oc2CourseData.cs; the other worlds are built by helper code
that is not practical to parse here, so their table comes from the EditMode
test Oc2StarTargetsTests.LogDerivedStarTable (Unity console).

THESE VALUES COME FROM A THROUGHPUT MODEL, NOT FROM PLAY TESTING.

Model (all times in seconds, one chef):
  leg      = 1.1 * clamp((halfX + halfZ) / 8.15, 0.8, 1.6)   walk between two stations
  handle   = 0.35                                             one pick-up or put-down
  plate    = 2*leg + 2*handle (+ 1.35 wash + leg + 2*handle if plates come back dirty)
  token    chopped: 2*leg + 1.45 chop + 2*handle
           prepared/whole: leg + 2*handle
           cooked/fried/...: 3*leg (+1.45 if the ingredient must be chopped first) + 3*handle
           compound product (cake, dumpling, smoothie...): 2*leg + 3*handle + per part (leg + 2*handle [+1.45])
  dish     = plate + sum(token)       (cookers run in the background)
  dishes   = (round - 8 s startup [0 on hold-until-first-serve courses])
             / (avg dish * 1.12 if the layout moves) * 0.85 top efficiency
             * 1.35 for two players
  top      = dishes * avg base points + 20 (green tip) * streak multiplier sum
  stars    = 15% / 40% / 70% / 100% of top, rounded to 10 (4th star only where the course had one)
"""
import math
import re
import sys
from pathlib import Path

WALK_LEG = 1.1
REF_HALF_SUM = 8.15
MIN_WALK, MAX_WALK = 0.8, 1.6
HANDLE = 0.35
CHOP = 1.45
WASH = 1.35
STARTUP = 8.0
GIMMICK = 1.12
TOP_EFF = 0.85
TWO_PLAYER = 1.35
TIP_FRESH = 20
SHARES = (0.15, 0.40, 0.70, 1.00)

CHOPPABLE = {"lettuce", "tomato", "cucumber", "fish", "shrimp", "beef", "chicken", "potato",
             "mushroom", "cheese", "carrot", "chocolate", "honey", "strawberry", "banana",
             "pineapple", "watermelon", "pepperoni", "dried_fruit", "orange"}
CRATE = CHOPPABLE | {"rice", "nori", "pasta", "tortilla", "burger_bun", "dough", "flour", "egg",
                     "milk", "whipped_cream", "marshmallow"}
MOVING_THEMES = {"SkyBalloon", "ConveyorBistro", "SkyGondola", "RiverRafts", "SkyGondola22",
                 "SkyShuttle23", "MineChasm", "MineTurntable", "CityRoadSushi", "SwampRafts",
                 "SwampRiver", "SushiCross", "World3Water", "World5", "World6"}


def round10(v):
    return int(math.floor(v / 10.0 + 0.5)) * 10


def streak_sum(n):
    if n <= 0:
        return 0.0
    if n >= 3:
        return 4 * n - 6
    return n * (n + 1) / 2


def token_seconds(token, icons, leg):
    ident, _, state = token.partition(":")
    ident, state = ident.lower(), state.lower()
    if ident in CRATE:
        if state == "chopped":
            return 2 * leg + CHOP + 2 * HANDLE
        if state in ("prepared", "whole"):
            return leg + 2 * HANDLE
        return 3 * leg + (CHOP if ident in CHOPPABLE else 0) + 3 * HANDLE
    parts = [i[7:] if i.startswith("cooked_") else i for i in icons]
    parts = [p for p in parts if p in CRATE]
    if len(parts) < 2:
        n = 3 if ident.startswith("cake") or ident.startswith("pancake_") else 2
        parts = ["flour"] * n
    total = 2 * leg + 3 * HANDLE
    for p in parts:
        total += leg + 2 * HANDLE + (CHOP if p in CHOPPABLE else 0)
    return total


def stars(course, players, has_fourth):
    leg = WALK_LEG * max(MIN_WALK, min(MAX_WALK, (course["halfX"] + course["halfZ"]) / REF_HALF_SUM))
    recipes = course["recipes"]
    dish = 0.0
    base = 0.0
    for r in recipes:
        s = 2 * leg + 2 * HANDLE
        if not course["autoClean"]:
            s += WASH + leg + 2 * HANDLE
        s += sum(token_seconds(t, r["icons"], leg) for t in r["tokens"])
        dish += s
        base += r["points"]
    dish /= len(recipes)
    base /= len(recipes)
    playable = course["round"] - (0 if course["hold"] else STARTUP)
    dishes = playable / (dish * (GIMMICK if course["moving"] else 1.0)) * TOP_EFF
    if players >= 2:
        dishes *= TWO_PLAYER
    top = dishes * base + TIP_FRESH * streak_sum(dishes)
    s = [round10(top * x) for x in SHARES]
    s[0] = max(10, s[0])
    s[1] = max(s[0] + 10, s[1])
    s[2] = max(s[1] + 10, s[2])
    s[3] = max(s[2] + 10, s[3]) if has_fourth else 0
    return dish, dishes, top, s


RECIPE_RE = re.compile(
    r'Recipe\("[^"]+",\s*Oc2Loc\.T\("[^"]*"\),\s*new\[\]\s*\{([^}]*)\},\s*new\[\]\s*\{([^}]*)\},\s*(\d+),')
STR_RE = re.compile(r'"([^"]+)"')


def field(body, name, default=None):
    m = re.search(name + r"\s*=\s*([^,\n]+),", body)
    return m.group(1).strip() if m else default


def parse_courses(path):
    src = Path(path).read_text(encoding="utf-8-sig")
    builders = [("tutorial", "BuildTutorial")] + [
        (f"story-{w}-{s}", f"BuildStory{w}{s}") for w in (1, 2) for s in range(1, 7)]
    out = []
    for stage, fn in builders:
        start = src.find(f"private static KitchenCourseSpec {fn}()")
        if start < 0:
            continue
        end = src.find("private static KitchenCourseSpec Build", start + 10)
        body = src[start:end if end > 0 else len(src)]
        recipes = [{"tokens": STR_RE.findall(t), "icons": STR_RE.findall(i), "points": int(p)}
                   for t, i, p in RECIPE_RE.findall(body)]
        theme = (field(body, "theme", "") or "").replace("KitchenTheme.", "")
        out.append({
            "stage": stage,
            "round": float(field(body, "roundDurationSeconds").rstrip("f")),
            "halfX": float(field(body, "halfX").rstrip("f")),
            "halfZ": float(field(body, "halfZ").rstrip("f")),
            "hold": "HoldUntilFirstServe" in (field(body, "timerStartPolicy", "") or ""),
            "autoClean": (field(body, "autoCleanReturnedPlates", "false") == "true"),
            "moving": theme in MOVING_THEMES or "usesMovingGondola = true" in body or "floorBelts = new" in body,
            "fourth": int(field(body, "star4Threshold", "0") or 0) > 0,
            "ref": (field(body, "star1Threshold"), field(body, "star2Threshold"),
                    field(body, "star3Threshold"), field(body, "star4Threshold", "0")),
            "recipes": recipes,
        })
    return out


def main():
    root = Path(__file__).resolve().parents[2]
    src = root / "unity/Overcooked2URP/Assets/Scripts/Core/Oc2CourseData.cs"
    print("stage      | dish s | 1P dishes | 1P stars              | 2P stars              | reference (captured)")
    print("-----------|--------|-----------|-----------------------|-----------------------|---------------------")
    for c in parse_courses(sys.argv[1] if len(sys.argv) > 1 else src):
        d, n1, _, s1 = stars(c, 1, c["fourth"])
        _, n2, _, s2 = stars(c, 2, c["fourth"])
        fmt = lambda s: "/".join(str(x) for x in (s if s[3] else s[:3]))
        print(f"{c['stage']:<10} | {d:6.1f} | {n1:9.1f} | {fmt(s1):<21} | {fmt(s2):<21} | {'/'.join(c['ref'])}")


if __name__ == "__main__":
    main()
