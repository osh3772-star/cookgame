using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Final QA step 2 attach points for the World 1 progression stages:
    /// the tutorial guide, story 1-2's pedestrians, story 1-3's sushi
    /// belt and story 1-6's storm phase transition. These rigs only steer
    /// progression and gimmicks - the order queue, plate circulation and
    /// the round clock stay owned by KitchenMatchDirector /
    /// Oc2RecipeEngine, which is what lets 1-6 swap its kitchen mid-round
    /// without resetting the match (the World 5-6 phase rig is the
    /// precedent).
    /// </summary>
    public static class World1Progression
    {
        public static bool IsWorld1Stage(string stageId)
            => stageId is "tutorial" or "story-1-2" or "story-1-3" or "story-1-6";

        public static IKitchenDynamicRig Attach(KitchenMatchDirector match, Transform root,
            Oc2AssetCatalog catalog, Light keyLight, Light fillLight)
        {
            return match.Course.stageId switch
            {
                "tutorial" => TutorialGuideRig.Attach(match, root),
                "story-1-2" => Story12PedestrianRig.Attach(match, root),
                "story-1-3" => Story13BeltRig.Attach(match, root),
                "story-1-6" => Story16BalloonRig.Attach(match, root),
                _ => null
            };
        }
    }

    /// <summary>
    /// Default rectangular-room rig behaviour shared by the World 1 rigs:
    /// the whole course rectangle is walkable, chefs clamp to its bounds and
    /// dropped items rest on the rig root (the environment root).
    /// </summary>
    public abstract class World1RigBase : MonoBehaviour, IKitchenDynamicRig
    {
        protected KitchenMatchDirector Match { get; private set; }

        protected void Init(KitchenMatchDirector match) => Match = match;

        public virtual void Step(float dt, IList<ChefController> chefs) { }

        public virtual bool IsWalkable(Vector3 worldPos)
        {
            var c = Match.Course;
            return Mathf.Abs(worldPos.x) <= c.halfX - 0.15f && Mathf.Abs(worldPos.z) <= c.halfZ - 0.15f;
        }

        public virtual Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            var c = Match.Course;
            return new Vector3(
                Mathf.Clamp(nextPos.x, -c.halfX + chefRadius, c.halfX - chefRadius), 0f,
                Mathf.Clamp(nextPos.z, -c.halfZ + chefRadius, c.halfZ - chefRadius));
        }

        public virtual Transform GetSurfaceParent(Vector3 worldPos) => IsWalkable(worldPos) ? transform : null;
    }

    /// <summary>
    /// Shared pedestrian: walks a straight lane back and forth, pausing at
    /// each end, and physically pushes chefs out of its body radius. Built
    /// for story 1-2's pier crowd (final QA step 2); the component is kept
    /// stage-agnostic so 4-1's road traffic (step 3) and the beach
    /// boardwalk crowd (step 6) reuse the same walker with other lanes.
    /// </summary>
    public sealed class PedestrianWalker : MonoBehaviour
    {
        private KitchenMatchDirector _director;
        private Vector3 _from;
        private Vector3 _to;
        private float _speed;
        private float _t;
        private int _dir = 1;
        private float _pauseTimer;
        private World3WaterArt _art;
        private readonly HashSet<ChefController> _touching = new HashSet<ChefController>();

        public Vector3 LaneFrom => _from;
        public Vector3 LaneTo => _to;
        public float LaneProgress => _t;
        public int PushCount { get; private set; }

        private const float BodyRadius = 0.34f;
        private const float PushPadding = 0.30f;

        public static PedestrianWalker Create(Transform parent, KitchenMatchDirector director,
            Vector3 from, Vector3 to, float speed, float startProgress, string bodyHex, string trimHex)
        {
            var go = new GameObject("Pedestrian");
            go.transform.SetParent(parent, false);
            var walker = go.AddComponent<PedestrianWalker>();
            walker._director = director;
            walker._from = from;
            walker._to = to;
            walker._speed = speed;
            walker._t = Mathf.Clamp01(startProgress);
            walker.transform.position = Vector3.Lerp(from, to, walker._t);
            walker.BuildFigure(bodyHex, trimHex);
            return walker;
        }

        private void BuildFigure(string bodyHex, string trimHex)
        {
            _art = new World3WaterArt();
            var body = _art.Paint(bodyHex);
            var trim = _art.Paint(trimHex);
            var skin = _art.Paint("#E8B98A");
            _art.Shape(transform, "Pedestrian body", PrimitiveType.Capsule,
                new Vector3(0f, 0.78f, 0f), new Vector3(0.52f, 0.78f, 0.52f), body);
            _art.Shape(transform, "Pedestrian head", PrimitiveType.Sphere,
                new Vector3(0f, 1.52f, 0f), new Vector3(0.42f, 0.42f, 0.42f), skin);
            _art.Shape(transform, "Pedestrian cap", PrimitiveType.Cylinder,
                new Vector3(0f, 1.70f, 0f), new Vector3(0.50f, 0.10f, 0.50f), trim);
        }

        private void Update()
        {
            if (_director == null || _director.State != KitchenMatchState.Playing) return;
            float dt = Time.deltaTime;

            if (_pauseTimer > 0f)
            {
                _pauseTimer -= dt;
            }
            else
            {
                float laneLength = Vector3.Distance(_from, _to);
                if (laneLength > 0.01f)
                {
                    _t += _dir * (_speed * dt / laneLength);
                    if (_t >= 1f) { _t = 1f; _dir = -1; _pauseTimer = 0.7f; }
                    else if (_t <= 0f) { _t = 0f; _dir = 1; _pauseTimer = 0.7f; }
                }
                transform.position = Vector3.Lerp(_from, _to, _t);
                Vector3 heading = (_to - _from) * _dir;
                if (heading.sqrMagnitude > 0.001f)
                    transform.rotation = Quaternion.LookRotation(new Vector3(heading.x, 0f, heading.z));
            }

            PushChefs();
        }

        // Chefs cannot walk through a pedestrian: anyone inside the body
        // radius is displaced to its edge (and counted once per contact).
        private void PushChefs()
        {
            if (_director.Chefs == null) return;
            float minDist = BodyRadius + PushPadding;
            for (int i = 0; i < _director.Chefs.Count; i++)
            {
                var chef = _director.Chefs[i];
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                Vector2 delta = new Vector2(p.x - transform.position.x, p.z - transform.position.z);
                float d = delta.magnitude;
                if (d >= minDist)
                {
                    _touching.Remove(chef);
                    continue;
                }
                Vector2 pushDir = d > 0.001f ? delta / d : new Vector2(transform.forward.x, transform.forward.z);
                Vector2 target = new Vector2(transform.position.x, transform.position.z) + pushDir * minDist;
                chef.transform.position = new Vector3(target.x, p.y, target.y);
                if (_touching.Add(chef)) PushCount++;
            }
        }

        private void OnDestroy() => _art?.Dispose();
    }

    public interface ITutorialGuideRig
    {
        int CurrentStepIndex { get; }
        bool IsComplete { get; }
        string CurrentStepTitleKo { get; }
    }

    /// <summary>
    /// Tutorial guided progression (final QA step 2). The tutorial is a
    /// learning sequence, not a score round: the guide walks the player
    /// through take -> chop -> plate -> serve on a lettuce salad, then
    /// unlocks the full order menu (including the lettuce+tomato+cucumber
    /// salad) and completes when that salad is served. Completion - not the
    /// score - decides the round.
    /// </summary>
    internal sealed class TutorialGuideRig : World1RigBase, ITutorialGuideRig
    {
        private static readonly string[] StepTitlesKo =
        {
            "양상추 상자에서 양상추를 집으세요",
            "도마에서 양상추를 썰어 주세요",
            "썬 양상추를 접시에 담아 주세요",
            "접시를 배식대에 내주세요",
            "오이 샐러드가 열렸습니다 — 썰고, 담고, 배식하세요",
            "튜토리얼 완료!"
        };
        private static string[] _stepTitlesCache;
        private static int _stepTitlesCacheVersion = -1;
        private static string[] StepTitles
        {
            get
            {
                if (_stepTitlesCache == null || _stepTitlesCacheVersion != Oc2Loc.Version)
                {
                    var names = new string[StepTitlesKo.Length];
                    for (int i = 0; i < names.Length; i++) names[i] = Oc2Loc.T(StepTitlesKo[i]);
                    _stepTitlesCache = names;
                    _stepTitlesCacheVersion = Oc2Loc.Version;
                }
                return _stepTitlesCache;
            }
        }

        private int _step;
        private int _bannerStep = -1;
        private bool _menuExpanded;

        public int CurrentStepIndex => _step;
        public bool IsComplete => _step >= StepTitles.Length - 1;
        public string CurrentStepTitleKo => StepTitles[Mathf.Clamp(_step, 0, StepTitles.Length - 1)];

        public static TutorialGuideRig Attach(KitchenMatchDirector match, Transform root)
        {
            var rig = root.gameObject.AddComponent<TutorialGuideRig>();
            rig.Init(match);
            // Guided phase: only the lettuce salad is ordered until the
            // first serve lands; then the full menu (tomato, trio) opens.
            var lettuceOnly = match.Course.recipes
                .Where(r => r.recipeId == "salad_lettuce").ToArray();
            if (lettuceOnly.Length > 0)
            {
                match.RecipeEngine.SelectOrderMenu(lettuceOnly);
                match.RecipeEngine.SeedInitialOrders();
            }
            match.RecipeEngine.OrderServed += rig.OnOrderServed;
            return rig;
        }

        public override void Step(float dt, IList<ChefController> chefs)
        {
            if (_bannerStep != _step)
            {
                _bannerStep = _step;
                Match.hudView?.ShowBanner(StepTitles[_step],
                    IsComplete ? Oc2Palette.StatusEmerald : Oc2Palette.HudPanelNavy, 3.4f);
            }

            switch (_step)
            {
                case 0:
                    if (Anywhere(d => d.kind == HeldItemKind.Ingredient && d.ingredientId == "lettuce"))
                        _step = 1;
                    break;
                case 1:
                    if (Anywhere(d => HasToken(d, "lettuce:chopped"))) _step = 2;
                    break;
                case 2:
                    if (Anywhere(d => d.kind == HeldItemKind.Plate && d.platedTokens.Contains("lettuce:chopped")))
                        _step = 3;
                    break;
                // Steps 3 and 4 advance through OnOrderServed.
            }
        }

        private void OnOrderServed(CourseRecipeSpec recipe)
        {
            if (_step == 3)
            {
                if (!_menuExpanded)
                {
                    _menuExpanded = true;
                    Match.RecipeEngine.SelectOrderMenu(Match.Course.recipes);
                }
                _step = 4;
            }
            else if (_step == 4 && recipe != null && recipe.recipeId == "salad_trio")
            {
                _step = 5;
                Match.hudView?.ShowBanner(StepTitles[5], Oc2Palette.StatusEmerald, 3.4f);
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("result_success_01", 0.9f);
                Match.ForceFinishRound(true);
            }
        }

        private bool Anywhere(Func<KitchenItemData, bool> pred)
        {
            foreach (var chef in Match.Chefs)
                if (chef != null && chef.HeldData != null && pred(chef.HeldData)) return true;
            foreach (var st in Match.Stations)
                if (st != null && st.Item != null && pred(st.Item)) return true;
            foreach (var fi in Match.FloorItems)
                if (fi != null && fi.Data != null && pred(fi.Data)) return true;
            return false;
        }

        private static bool HasToken(KitchenItemData d, string token)
        {
            if (d.kind == HeldItemKind.Ingredient) return d.CanonicalTokenEquals(token);
            if (d.kind == HeldItemKind.Plate) return d.platedTokens.Contains(token);
            return false;
        }

        private void OnDestroy()
        {
            if (Match != null && Match.RecipeEngine != null)
                Match.RecipeEngine.OrderServed -= OnOrderServed;
        }
    }

    public interface IStory12PedestrianRig
    {
        IReadOnlyList<PedestrianWalker> Pedestrians { get; }
    }

    /// <summary>
    /// Story 1-2 pier crowd (final QA step 2): two pedestrians cross the
    /// kitchen on the lanes between the centre island and the work rows,
    /// in opposite directions, and collide with the chefs.
    /// </summary>
    internal sealed class Story12PedestrianRig : World1RigBase, IStory12PedestrianRig
    {
        private readonly List<PedestrianWalker> _pedestrians = new List<PedestrianWalker>();

        public IReadOnlyList<PedestrianWalker> Pedestrians => _pedestrians;

        public static Story12PedestrianRig Attach(KitchenMatchDirector match, Transform root)
        {
            var rig = root.gameObject.AddComponent<Story12PedestrianRig>();
            rig.Init(match);
            float lane = match.Course.halfX + 0.7f;
            rig._pedestrians.Add(PedestrianWalker.Create(root, match,
                new Vector3(-lane, 0f, -1.70f), new Vector3(lane, 0f, -1.70f),
                0.95f, 0.15f, "#C65B4E", "#F2D16B"));
            rig._pedestrians.Add(PedestrianWalker.Create(root, match,
                new Vector3(lane, 0f, 1.70f), new Vector3(-lane, 0f, 1.70f),
                0.80f, 0.55f, "#4E7AC6", "#E8E4DA"));
            return rig;
        }
    }

    public interface IStory13BeltRig
    {
        Transform BeltRoot { get; }
    }

    /// <summary>
    /// Story 1-3 east sushi belt (final QA step 2 follow-up). Capture
    /// review of the reference round (layout start / mid / late frames of
    /// the same run) shows the black structure east of the right counter
    /// column is the restaurant's kaiten-sushi belt: diners sit beyond it,
    /// its surface stays empty for the whole round, and the level lists
    /// no conveyor hazard (the serving window is at the bottom left).
    /// It is furniture, not a conveyor - nothing is carried along it and
    /// chefs never stand on it - so this rig only dresses the strip and
    /// keeps the chefs west of its inner edge, where the reference work
    /// floor ends. It deliberately does NOT register a floor belt: the
    /// 1-4 belt mechanism (chefs and floor items carried) would be the
    /// wrong behaviour here.
    /// </summary>
    /// <summary>
    /// Story 1-3 sushi belt footprint. The right counter column stands at
    /// x = 3.15 (grid step 0.63), so its east face is ~3.47; the east
    /// wall's inner face is at ~4.29. The belt fills exactly that strip,
    /// the full height of the room.
    /// </summary>
    public static class Story13BeltGeometry
    {
        public const float BeltWestEdgeX = 3.47f;
        public const float BeltCenterX = 3.88f;
        public const float BeltNorthZ = 3.05f;
        public const float BeltSouthZ = -2.60f;
    }

    internal sealed class Story13BeltRig : World1RigBase, IStory13BeltRig
    {
        private World3WaterArt _art;
        private GameObject _beltRoot;

        public Transform BeltRoot => _beltRoot != null ? _beltRoot.transform : null;

        public static Story13BeltRig Attach(KitchenMatchDirector match, Transform root)
        {
            var rig = root.gameObject.AddComponent<Story13BeltRig>();
            rig.Init(match);
            rig.BuildBeltScenery(root);
            return rig;
        }

        public override bool IsWalkable(Vector3 worldPos)
            => base.IsWalkable(worldPos) && worldPos.x <= Story13BeltGeometry.BeltWestEdgeX - 0.15f;

        public override Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            var p = base.ClampPosition(prevPos, nextPos, chefRadius);
            float maxX = Story13BeltGeometry.BeltWestEdgeX - chefRadius;
            if (p.x > maxX) p.x = maxX;
            return p;
        }

        private void BuildBeltScenery(Transform root)
        {
            _art = new World3WaterArt();
            _beltRoot = new GameObject("Story13SushiBelt");
            _beltRoot.transform.SetParent(root, false);
            var g = _beltRoot.transform;

            var body = _art.Paint("#22252A", 0f, 0.42f);
            var top = _art.Paint("#2C3036", 0f, 0.50f);
            var seam = _art.Paint("#454B54", 0f, 0.35f);
            var emblem = _art.Paint("#D9DEE4", 0f, 0.30f);

            // Segmented dark panels at counter height, as in the captures.
            float length = Story13BeltGeometry.BeltNorthZ - Story13BeltGeometry.BeltSouthZ;
            const int segments = 4;
            float segLen = length / segments;
            for (int i = 0; i < segments; i++)
            {
                float z = Story13BeltGeometry.BeltNorthZ - segLen * (i + 0.5f);
                _art.Shape(g, $"Sushi belt panel {i + 1}", PrimitiveType.Cube,
                    new Vector3(Story13BeltGeometry.BeltCenterX, 0.46f, z), new Vector3(0.82f, 0.92f, segLen - 0.04f), body);
                _art.Shape(g, $"Sushi belt top {i + 1}", PrimitiveType.Cube,
                    new Vector3(Story13BeltGeometry.BeltCenterX, 0.935f, z), new Vector3(0.84f, 0.03f, segLen - 0.04f), top);
            }
            // Centre seam and the two pale fish emblems printed on the belt.
            _art.Shape(g, "Sushi belt seam", PrimitiveType.Cube,
                new Vector3(Story13BeltGeometry.BeltCenterX, 0.955f, (Story13BeltGeometry.BeltNorthZ + Story13BeltGeometry.BeltSouthZ) * 0.5f),
                new Vector3(0.06f, 0.012f, length), seam);
            foreach (float z in new[] { 1.15f, -0.85f })
            {
                _art.Shape(g, "Sushi belt fish emblem", PrimitiveType.Cylinder,
                    new Vector3(Story13BeltGeometry.BeltCenterX, 0.955f, z), new Vector3(0.52f, 0.012f, 0.52f), emblem);
            }
        }

        private void OnDestroy() => _art?.Dispose();
    }

    public interface IStory16PhaseRig
    {
        int PhaseIndex { get; }
        bool TransitionDone { get; }
        float TransitionAtSeconds { get; }
    }

    /// <summary>
    /// Story 1-6 storm transition (final QA step 2). Phase 1 is the balloon
    /// salad kitchen; at the storm mark the balloon goes down and the match
    /// continues in the sushi restaurant below: phase-2 stations swap in,
    /// the chefs fall to the restaurant floor, and the order menu switches
    /// to sushi. The match itself is never reloaded - the order queue,
    /// plate circulation and round clock carry over untouched, and salad
    /// tickets issued on the balloon stay active (the restaurant stocks
    /// the salad crates too, so they remain servable).
    /// </summary>
    internal sealed class Story16BalloonRig : World1RigBase, IStory16PhaseRig
    {
        public const float StormAtSeconds = 125f;
        private const float WarnBeforeSeconds = 5f;
        private static readonly Vector3 ParkPosition = new Vector3(100f, -30f, 0f);
        private static readonly Vector3 Phase2Chef1Anchor = new Vector3(-1.30f, 0f, 1.20f);
        private static readonly Vector3 Phase2Chef2Anchor = new Vector3(1.30f, 0f, -1.20f);

        private readonly List<KitchenStation> _phase1Only = new List<KitchenStation>();
        private readonly List<KitchenStation> _phase2 = new List<KitchenStation>();
        private GameObject _restaurantScenery;
        private World3WaterArt _art;
        private float _elapsed;
        private bool _warned;

        public int PhaseIndex { get; private set; }
        public bool TransitionDone => PhaseIndex == 1;
        public float TransitionAtSeconds => StormAtSeconds;

        public static Story16BalloonRig Attach(KitchenMatchDirector match, Transform root)
        {
            var rig = root.gameObject.AddComponent<Story16BalloonRig>();
            rig.Init(match);
            foreach (var st in match.Stations)
            {
                string id = st.Spec.stationId;
                if (id.StartsWith("bal2_", StringComparison.Ordinal))
                {
                    rig._phase2.Add(st);
                    st.transform.position = ParkPosition;
                }
                else if (id != "bal_serving" && id != "bal_return")
                {
                    rig._phase1Only.Add(st);
                }
            }
            rig.BuildRestaurantScenery(root);
            var salads = match.Course.recipes
                .Where(r => r.recipeId.StartsWith("salad_", StringComparison.Ordinal)).ToArray();
            if (salads.Length > 0)
            {
                match.RecipeEngine.SelectOrderMenu(salads);
                match.RecipeEngine.SeedInitialOrders();
            }
            return rig;
        }

        public override void Step(float dt, IList<ChefController> chefs)
        {
            if (PhaseIndex == 1) return;
            _elapsed += dt;
            if (!_warned && _elapsed >= StormAtSeconds - WarnBeforeSeconds)
            {
                _warned = true;
                Match.hudView?.ShowBanner(Oc2Loc.T("폭풍이 다가옵니다!"), Oc2Palette.StatusAmber, 3.2f);
                Oc2AudioDirector.Instance.PlaySfx("round_time_warning_01", 0.85f);
            }
            if (_elapsed >= StormAtSeconds) Transition(chefs);
        }

        private void Transition(IList<ChefController> chefs)
        {
            foreach (var st in _phase1Only) st.transform.position = ParkPosition;
            foreach (var st in _phase2) st.transform.position = st.Spec.position;
            if (_restaurantScenery != null) _restaurantScenery.SetActive(true);

            // The fall: both chefs come down with the balloon and land on
            // the restaurant floor; whatever they were holding stays held.
            if (chefs == null) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                if (chefs[i] == null) continue;
                chefs[i].transform.position = chefs[i].ChefIndex == 0 ? Phase2Chef1Anchor : Phase2Chef2Anchor;
            }
            foreach (var item in Match.FloorItems)
            {
                if (item == null) continue;
                item.transform.position = SafePosition(item.transform.position);
            }
            foreach (var thrown in Match.ThrownItems)
            {
                if (thrown != null) thrown.RemapFlight(p => SafePosition(p));
            }

            var sushi = Match.Course.recipes
                .Where(r => r.recipeId.StartsWith("sushi_", StringComparison.Ordinal)).ToArray();
            if (sushi.Length > 0) Match.RecipeEngine.SelectOrderMenu(sushi);

            if (Match.impulseSource != null) Match.impulseSource.GenerateImpulse(0.35f);
            Match.hudView?.ShowBanner(Oc2Loc.T("추락! 초밥 식당에 불시착했습니다"), Oc2Palette.StatusDanger, 3.2f);
            Oc2AudioDirector.Instance.PlaySfx("round_go_01", 0.85f);
            // Commit the index last: Step skips Transition while PhaseIndex is 1,
            // so a mid-transition failure must leave it at 0 to allow a retry.
            PhaseIndex = 1;
        }

        // Nearest point on the restaurant floor that is walkable and clear
        // of the now-active stations (phase-1 stations are parked away and
        // no longer block anything).
        private Vector3 SafePosition(Vector3 position)
        {
            if (IsClear(position)) return new Vector3(position.x, 0f, position.z);
            for (float r = 0.42f; r <= 2.6f; r += 0.36f)
            {
                for (int k = 0; k < 10; k++)
                {
                    float a = k * (Mathf.PI * 2f / 10f);
                    var candidate = new Vector3(position.x + Mathf.Cos(a) * r, 0f, position.z + Mathf.Sin(a) * r);
                    if (IsClear(candidate)) return candidate;
                }
            }
            return Phase2Chef1Anchor;
        }

        private bool IsClear(Vector3 point)
        {
            if (!IsWalkable(point)) return false;
            float clearance = Match.Course.gridStep * 0.44f + 0.16f;
            foreach (var st in Match.Stations)
            {
                Vector3 sp = st.transform.position;
                if (Mathf.Abs(sp.x) > Match.Course.halfX + 0.25f) continue; // parked
                if (Mathf.Abs(point.x - sp.x) < clearance && Mathf.Abs(point.z - sp.z) < clearance) return false;
            }
            return true;
        }

        private void BuildRestaurantScenery(Transform root)
        {
            _art = new World3WaterArt();
            _restaurantScenery = new GameObject("Story16RestaurantScenery");
            _restaurantScenery.transform.SetParent(root, false);
            var g = _restaurantScenery.transform;

            var floor = _art.Paint("#8A5A33", 0f, 0.35f);
            var wall = _art.Paint("#5A3B2A", 0f, 0.3f);
            var trim = _art.Paint("#C63B2E", 0f, 0.3f);
            var lantern = _art.Paint("#FF9E4F", 0.85f, 0.2f);
            var paper = _art.Paint("#F2E4C4", 0.15f, 0.4f);

            _art.Shape(g, "Restaurant floor", PrimitiveType.Cube,
                new Vector3(0f, 0.015f, 0f), new Vector3(8.7f, 0.05f, 8.5f), floor);
            _art.Shape(g, "Restaurant north wall", PrimitiveType.Cube,
                new Vector3(0f, 1.05f, 4.02f), new Vector3(8.7f, 2.1f, 0.24f), wall);
            _art.Shape(g, "Restaurant west wall", PrimitiveType.Cube,
                new Vector3(-4.28f, 0.85f, 0f), new Vector3(0.24f, 1.7f, 8.5f), wall);
            _art.Shape(g, "Restaurant east wall", PrimitiveType.Cube,
                new Vector3(4.28f, 0.85f, 0f), new Vector3(0.24f, 1.7f, 8.5f), wall);
            _art.Shape(g, "Noren sign board", PrimitiveType.Cube,
                new Vector3(0f, 1.78f, 3.86f), new Vector3(2.6f, 0.55f, 0.08f), trim);
            for (int i = 0; i < 4; i++)
            {
                float x = -3.15f + i * 2.1f;
                _art.Shape(g, "Paper lantern", PrimitiveType.Sphere,
                    new Vector3(x, 1.62f, 3.80f), new Vector3(0.34f, 0.42f, 0.34f), lantern);
                _art.Shape(g, "Noren strip", PrimitiveType.Cube,
                    new Vector3(x + 0.5f, 1.30f, 3.84f), new Vector3(0.62f, 0.5f, 0.05f), paper);
            }

            _restaurantScenery.SetActive(false);
        }

        private void OnDestroy() => _art?.Dispose();
    }
}
