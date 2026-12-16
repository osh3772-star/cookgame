#!/usr/bin/env python3
"""Star target calculator (mirror of Scripts/Core/Oc2StarTargets.cs).

The game computes its star thresholds at runtime in Oc2StarTargets.ApplyTo.
This script repeats the same model so the numbers can be read and tuned
without opening Unity. It reads the tutorial and World 1-2 course builders
straight from Oc2CourseData.cs; the other worlds are built by helper code
that is not practical to parse here, so their table comes from the EditMode
test Oc2StarTargetsTests.EveryPlayableStageHasRisingSoloAndDuoSets, which
prints every course to the Unity console.

Usage:  python3 tools/balance/star_targets.py [path/to/Oc2CourseData.cs]
        (no argument: the file inside this repository)

THESE VALUES COME FROM A SIMULATION, NOT FROM PLAY TESTING.

Model (2026-12-16 second pass):
  1. Work time per dish, one chef, perfect play (seconds):
       leg      = 1.1 * clamp((halfX + halfZ) / 8.15, 0.8, 1.6)   walk between two stations
       handle   = 0.35                                             one pick-up or put-down
       plate    = 2*leg + 2*handle (+ 1.35 wash + leg + 2*handle if plates come back dirty)
       token    chopped: 2*leg + 1.45 chop + 2*handle
                prepared/whole: leg + 2*handle
                cooked/fried/...: 3*leg (+1.45 if the ingredient must be chopped first) + 3*handle
                compound product (cake, dumpling...): 2*leg + 3*handle + per part (leg + 2*handle [+1.45])
       dish     = plate + sum(token), x1.12 on moving layouts, / 1.35 for two players
  2. The round is then played against the game's real order board
     (Oc2RecipeEngine: 3 opening orders, one more every 6 s up to 4, a served
     order is replaced at once, same seeded order bag, same tip bands, combo
     and expiry). The team always cooks the oldest order it can still finish
     in time. First dish starts after 8 s (0 on hold-until-first-serve courses).
  3. Skill = share of the perfect speed. Stars = simulated score at
       4 stars: 100%   3 stars: 85%   2 stars: 60%   1 star: 40% (30% on story-1-1)
     rounded DOWN to 10 so the target is reachable at that skill.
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
TWO_PLAYER = 1.35
SKILLS = (0.40, 0.60, 0.85, 1.00)   # star 1..4
FIRST_STAGE = "story-1-1"           # first real round: 1 star at 30% (Oc2StarTargets.FirstStageStar1Skill)
FIRST_STAGE_STAR1 = 0.30
STEP = 0.125

# Oc2RecipeEngine
MAX_ACTIVE = 4
SPAWN_INTERVAL = 6.0
TIP_FRESH_RATIO, TIP_LATE_RATIO = 0.5, 0.25
TIP_FRESH, TIP_MID, TIP_LATE = 20, 12, 6
EXPIRY = 15
COMBO_MIN_RATIO = TIP_FRESH_RATIO  # combo advances out of order only on a green card
MAX_TIP_MULT = 4

CHOPPABLE = {"lettuce", "tomato", "cucumber", "fish", "shrimp", "beef", "chicken", "potato",
             "mushroom", "cheese", "carrot", "chocolate", "honey", "strawberry", "banana",
             "pineapple", "watermelon", "pepperoni", "dried_fruit", "orange"}
CRATE = CHOPPABLE | {"rice", "nori", "pasta", "tortilla", "burger_bun", "dough", "flour", "egg",
                     "milk", "whipped_cream", "marshmallow"}
MOVING_THEMES = {"SkyBalloon", "ConveyorBistro", "SkyGondola", "RiverRafts", "SkyGondola22",
                 "SkyShuttle23", "MineChasm", "MineTurntable", "CityRoadSushi", "SwampRafts",
                 "SwampRiver", "SushiCross", "World3Water", "World5", "World6"}


class DotNetRandom:
    """System.Random(int seed), the seeded (legacy subtractive) algorithm used by Mono and .NET."""
    MBIG = 2147483647
    MSEED = 161803398

    def __init__(self, seed):
        sub = 2147483647 if seed == -2147483648 else abs(seed)
        mj = self.MSEED - sub
        a = [0] * 56
        a[55] = mj
        mk = 1
        ii = 0
        for i in range(1, 55):
            ii += 21
            if ii >= 55:
                ii -= 55
            a[ii] = mk
            mk = mj - mk
            if mk < 0:
                mk += self.MBIG
            mj = a[ii]
        for _ in range(4):
            for i in range(1, 56):
                n = i + 30
                if n >= 55:
                    n -= 55
                a[i] -= a[1 + n]
                if a[i] < 0:
                    a[i] += self.MBIG
        self.a, self.inext, self.inextp = a, 0, 21

    def _sample(self):
        i = self.inext + 1
        if i >= 56:
            i = 1
        j = self.inextp + 1
        if j >= 56:
            j = 1
        r = self.a[i] - self.a[j]
        if r == self.MBIG:
            r -= 1
        if r < 0:
            r += self.MBIG
        self.a[i] = r
        self.inext, self.inextp = i, j
        return r * (1.0 / self.MBIG)

    def next(self, max_value):
        return int(self._sample() * max_value)


def stable_hash(s):
    h = 2166136261
    for c in s:
        h ^= ord(c.lower())
        h = (h * 16777619) & 0xFFFFFFFF
    return h - (1 << 32) if h >= (1 << 31) else h


def token_key(recipe):
    return tuple(sorted(t.lower() for t in recipe["tokens"]))


def ratio_of(order):
    return max(0.0, min(1.0, order[1] / order[2])) if order[2] > 0 else 0.0


class Engine:
    """Order board and score ledger of Oc2RecipeEngine (no plates, only the ledger)."""

    def __init__(self, stage_id, recipes):
        seed = 0x0C02 ^ stable_hash(stage_id)
        self.rng = DotNetRandom(seed)
        self.menu = recipes
        self.bag = []
        self.orders = []  # [recipe, remaining, max]
        self.base = self.tip = self.expiry = 0
        self.combo = 0
        self.acc = 0.0
        for i in range(3):
            self._spawn(self.menu[i % len(self.menu)])

    def _spawn(self, r=None):
        if r is None:
            if not self.bag:
                for rec in self.menu:
                    self.bag += [rec] * max(1, rec.get("weight", 1))
                for i in range(len(self.bag) - 1, 0, -1):
                    j = self.rng.next(i + 1)
                    self.bag[i], self.bag[j] = self.bag[j], self.bag[i]
            r = self.bag.pop()
        self.orders.append([r, r["dur"], r["dur"]])

    @property
    def score(self):
        return max(0, self.base + self.tip - self.expiry)

    def tick(self, dt):
        for i in range(len(self.orders) - 1, -1, -1):
            self.orders[i][1] -= dt
            if self.orders[i][1] <= 0:
                del self.orders[i]
                self.expiry += EXPIRY
                self.combo = 0
        self.acc += dt
        while self.acc >= SPAWN_INTERVAL:
            self.acc -= SPAWN_INTERVAL
            if len(self.orders) < MAX_ACTIVE:
                self._spawn()

    def deliver(self, recipe):
        # Oldest matching order first (Oc2RecipeEngine.FindBestOrderIndex).
        key = token_key(recipe)
        best = next((i for i, o in enumerate(self.orders) if token_key(o[0]) == key), -1)
        if best < 0:
            return False
        o = self.orders[best]
        ratio = ratio_of(o)
        mult = min(MAX_TIP_MULT, 1 + self.combo)
        band = TIP_FRESH if ratio > TIP_FRESH_RATIO else TIP_MID if ratio > TIP_LATE_RATIO else TIP_LATE
        self.base += o[0]["points"]
        self.tip += band * mult
        if best == 0 or ratio > COMBO_MIN_RATIO:
            self.combo += 1
        del self.orders[best]
        if len(self.orders) < MAX_ACTIVE:
            self._spawn()
        return True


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


def dish_seconds(course, recipe):
    leg = WALK_LEG * max(MIN_WALK, min(MAX_WALK, (course["halfX"] + course["halfZ"]) / REF_HALF_SUM))
    s = 2 * leg + 2 * HANDLE
    if not course["autoClean"]:
        s += WASH + leg + 2 * HANDLE
    s += sum(token_seconds(t, recipe["icons"], leg) for t in recipe["tokens"])
    return s


def simulate(course, players, skill):
    eng = Engine(course["stage"], course["recipes"])
    factor = (GIMMICK if course["moving"] else 1.0) / (TWO_PLAYER if players >= 2 else 1.0) / skill
    seconds = {id(r): dish_seconds(course, r) * factor for r in course["recipes"]}
    ticks_for = {k: max(1, math.ceil(v / STEP - 1e-4)) for k, v in seconds.items()}
    hold = course["hold"]
    work_start = 0.0 if hold else STARTUP
    round_end = math.inf if hold else course["round"]
    elapsed, target, left = 0.0, None, 0
    while elapsed < round_end and elapsed < course["round"] * 4:
        eng.tick(STEP)
        elapsed += STEP
        if elapsed <= work_start:
            continue
        if target is None:
            for o in eng.orders:
                if o[1] > seconds[id(o[0])]:
                    target = o[0]
                    break
            if target is None and eng.orders:
                target = eng.orders[0][0]
            if target is None:
                continue
            left = ticks_for[id(target)]
        left -= 1
        if left <= 0:
            served = eng.deliver(target)
            target = None
            if served and hold and math.isinf(round_end):
                round_end = elapsed + course["round"]
    return eng.score


def stars(course, players, has_fourth):
    skills = ((FIRST_STAGE_STAR1,) + SKILLS[1:]) if course["stage"] == FIRST_STAGE else SKILLS
    raw = [simulate(course, players, s) for s in skills]
    s = [int(math.floor(v / 10.0)) * 10 for v in raw]
    s[0] = max(10, s[0])
    s[1] = max(s[0] + 10, s[1])
    s[2] = max(s[1] + 10, s[2])
    s[3] = max(s[2] + 10, s[3]) if has_fourth else 0
    return raw, s


RECIPE_RE = re.compile(
    r'Recipe\("([^"]+)",\s*Oc2Loc\.T\("[^"]*"\),\s*new\[\]\s*\{([^}]*)\},\s*new\[\]\s*\{([^}]*)\},\s*(\d+),\s*([\d.]+)f\)')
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
        recipes = [{"id": rid, "tokens": STR_RE.findall(t), "icons": STR_RE.findall(i),
                    "points": int(p), "dur": float(d), "weight": 1}
                   for rid, t, i, p, d in RECIPE_RE.findall(body)]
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
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else src
    if path.is_dir():
        path = path / "unity/Overcooked2URP/Assets/Scripts/Core/Oc2CourseData.cs"
    print("stage      | 1P stars              | 2P stars              | 1P sim 40/60/85/100%      | reference (captured)")
    print("-----------|-----------------------|-----------------------|---------------------------|---------------------")
    for c in parse_courses(path):
        r1, s1 = stars(c, 1, c["fourth"])
        _, s2 = stars(c, 2, c["fourth"])
        fmt = lambda s: "/".join(str(x) for x in (s if s[3] else s[:3]))
        sims = "/".join(str(x) for x in r1)
        print(f"{c['stage']:<10} | {fmt(s1):<21} | {fmt(s2):<21} | {sims:<25} | {'/'.join(c['ref'])}")


if __name__ == "__main__":
    main()
