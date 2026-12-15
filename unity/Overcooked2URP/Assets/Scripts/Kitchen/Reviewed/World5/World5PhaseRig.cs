using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Reviewed
{
    public interface IWorld5PhaseRig
    {
        int PhaseIndex { get; }
    }

    internal sealed class World5PhaseRig : IKitchenDynamicRig, IWorld5PhaseRig
    {
        internal const string CourseId = "course_story_7_6_vortex";
        private static readonly float[] PhaseStarts = { 0f, 105f, 215f };
        private static readonly string[] PhaseNamesKo = { "외계 행성", "우주 소용돌이", "마법 성" };
        private static string[] _phaseNamesCache;
        private static int _phaseNamesCacheVersion = -1;
        private static string[] PhaseNames
        {
            get
            {
                if (_phaseNamesCache == null || _phaseNamesCacheVersion != Oc2Loc.Version)
                {
                    var names = new string[PhaseNamesKo.Length];
                    for (int i = 0; i < names.Length; i++) names[i] = Oc2Loc.T(PhaseNamesKo[i]);
                    _phaseNamesCache = names;
                    _phaseNamesCacheVersion = Oc2Loc.Version;
                }
                return _phaseNamesCache;
            }
        }
        private static readonly Rect[][] Floors =
        {
            // Phase 1 (alien planet): scattered islands hopped via two stepping islets.
            new[] { Area(-5.95f, 0.42f, -0.88f, 3.24f), Area(-5.95f, -2.68f, -0.88f, 0.18f),
                    Area(0.88f, 0.30f, 5.95f, 2.70f), Area(0.88f, -3.24f, 5.95f, 0.05f),
                    Area(-1.35f, -0.62f, 0.42f, 0.82f), Area(0.28f, -0.68f, 1.98f, 0.88f) },
            new[] { Area(-6.30f, -2.13f, -1.23f, 3.79f), Area(1.23f, -3.79f, 6.30f, 2.15f), Area(-1.60f, -0.78f, 1.60f, 0.78f) },
            new[] { Area(-5.70f, -3.14f, -0.63f, 2.78f), Area(0.63f, -2.78f, 5.70f, 3.16f),
                    Area(-1.28f, 1.02f, 1.28f, 2.33f), Area(-1.28f, -2.33f, 1.28f, -1.02f) }
        };

        // Phase 3 (magic castle) mirror pair: mirrored through the stage centre,
        // matching the phase's 180-degree station flip.
        internal static readonly Vector3[] CastlePortals =
        {
            new Vector3(-4.35f, 0f, 0.15f),
            new Vector3(4.35f, 0f, -0.15f)
        };

        private readonly KitchenMatchDirector _match;
        private readonly Transform _root;
        private readonly World5PhaseScenery _scenery;
        private readonly World3CastleRig _castlePortals;
        private float _elapsed;
        private int _warnedPhase;

        public int PhaseIndex { get; private set; }

        public World5PhaseRig(KitchenMatchDirector match, Transform root, Light keyLight, Light fillLight)
        {
            if (root == null) throw new ArgumentNullException(nameof(root));
            if (match?.Course == null) throw new ArgumentNullException(nameof(match));
            _match = match;
            _root = root;
            _scenery = root.gameObject.AddComponent<World5PhaseScenery>();
            _scenery.Initialize(keyLight, fillLight);
            _scenery.ShowPhase(PhaseIndex, Floors[PhaseIndex]);
            var portalCourse = new KitchenCourseSpec
            {
                halfX = match.Course.halfX,
                halfZ = match.Course.halfZ,
                world3Castle = new World3CastleSpec { portals = CastlePortals }
            };
            _castlePortals = new World3CastleRig(portalCourse, root, Array.Empty<KitchenStation>());
        }

        public static KitchenCourseSpec CreateCourse() => new KitchenCourseSpec
        {
            stageId = "story-7-6", courseId = CourseId, titleKo = Oc2Loc.T("소용돌이 원정"), theme = KitchenTheme.World5,
            roundDurationSeconds = 310f, halfX = 6.34f, halfZ = 3.82f, gridStep = 0.95f,
            star1Threshold = 280, star2Threshold = 360, star3Threshold = 480, star4Threshold = 950,
            chef1Spawn = new Vector3(-3.62f, 0f, 0.6f), chef2Spawn = new Vector3(3.55f, 0f, -0.55f),
            recipes = new[]
            {
                Pasta("pasta_tomato", Oc2Loc.T("토마토 파스타"), "tomato", "tomato", 84, 85f),
                Pasta("pasta_beef", Oc2Loc.T("소고기 파스타"), "beef", "cooked_beef", 100, 100f),
                Pasta("pasta_mushroom", Oc2Loc.T("버섯 파스타"), "mushroom", "mushroom", 92, 92f),
            },
            stations = new[]
            {
                Station("exp_pasta", StationKind.Crate, -5.20f, 2.57f, "pasta"),
                Station("exp_tomato", StationKind.Crate, -4.06f, 2.57f, "tomato"),
                Station("exp_beef", StationKind.Crate, -2.92f, 2.57f, "beef"),
                Station("exp_mushroom", StationKind.Crate, -1.78f, 2.57f, "mushroom"),
                // Final QA step 4: seafood crates stand ready from the start;
                // their orders only join the menu in the final phase (below).
                Station("exp_fish", StationKind.Crate, -4.06f, 1.25f, "fish"),
                Station("exp_shrimp", StationKind.Crate, -2.92f, 1.25f, "shrimp"),
                Station("exp_chop1", StationKind.ChoppingBoard, -5.20f, 1.25f),
                Station("exp_chop2", StationKind.ChoppingBoard, -5.20f, -0.02f),
                Station("exp_handoff", StationKind.Counter, -2.05f, -1.70f),
                Station("exp_trash", StationKind.TrashBin, -5.20f, -1.88f),
                Station("exp_pot1", StationKind.StovePot, 1.73f, -2.58f),
                Station("exp_pot2", StationKind.StovePot, 2.88f, -2.58f),
                Station("exp_pan1", StationKind.StovePan, 4.03f, -2.58f),
                Station("exp_pan2", StationKind.StovePan, 5.18f, -2.58f),
                Station("exp_plate1", StationKind.Counter, 2.09f, 1.94f, plate: true),
                Station("exp_plate2", StationKind.Counter, 3.22f, 1.94f, plate: true),
                Station("exp_return", StationKind.PlateReturn, 5.18f, 0.60f),
                Station("exp_wash", StationKind.Sink, 5.18f, -0.60f),
                Station("exp_serve", StationKind.ServingPass, 4.56f, 1.98f),
                Station("exp_ext", StationKind.Counter, 5.18f, -1.56f, extinguisher: true),
            }
        };

        private static CourseRecipeSpec Pasta(string id, string title, string topping, string icon, int points, float patience)
            => new CourseRecipeSpec
            {
                recipeId = id, titleKo = title, basePoints = points, orderDuration = patience,
                requiredTokens = new[] { "pasta:cooked", topping + ":cooked" }, iconIds = new[] { "pasta", icon }
            };

        private static CourseStationSpec Station(string id, StationKind kind, float x, float z, string ingredient = null,
            bool plate = false, bool extinguisher = false) => new CourseStationSpec
        {
            stationId = id, kind = kind, crateIngredient = ingredient, position = new Vector3(x, 0f, z),
            yawDeg = z > 1.8f ? 180f : 0f, startsWithPlate = plate, startsWithExtinguisher = extinguisher,
            startsWithPot = kind == StationKind.StovePot, startsWithPan = kind == StationKind.StovePan,
            labelKo = ingredient != null ? Oc2CourseData.IngredientLabelsKo[ingredient] : kind switch
            {
                StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                StationKind.ServingPass => Oc2Loc.T("배식대"),
                StationKind.PlateReturn => Oc2Loc.T("접시 반환"),
                StationKind.Sink => Oc2Loc.T("싱크대"),
                StationKind.StovePot => Oc2Loc.T("냄비"),
                StationKind.StovePan => Oc2Loc.T("프라이팬"),
                StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                _ => extinguisher ? Oc2Loc.T("소화기") : Oc2Loc.T("작업대")
            }
        };

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            if (PhaseIndex == 2) _castlePortals.Step(dt, chefs);
            int next = PhaseIndex + 1;
            if (next >= PhaseStarts.Length) return;
            if (_elapsed >= PhaseStarts[next])
            {
                SwitchPhase(next, chefs);
            }
            else if (_warnedPhase != next && _elapsed >= PhaseStarts[next] - 5f)
            {
                _warnedPhase = next;
                _match.hudView?.ShowBanner(Oc2Loc.T("{0} 이동까지 5초", PhaseNames[next]), Oc2Palette.HudPanelNavy, 3f);
            }
        }

        private void SwitchPhase(int next, IList<ChefController> chefs)
        {
            int previous = PhaseIndex;
            // Final QA step 4: the final phase adds seafood pasta orders to
            // the menu (tickets already issued are unaffected — SelectOrderMenu
            // only changes what the order pool deals next).
            if (next == 2)
            {
                var menu = new List<CourseRecipeSpec>(_match.Course.recipes)
                {
                    Pasta("pasta_fish", Oc2Loc.T("생선 파스타"), "fish", "fish", 95, 92f),
                    Pasta("pasta_shrimp", Oc2Loc.T("새우 파스타"), "shrimp", "shrimp", 98, 92f)
                };
                _match.RecipeEngine.SelectOrderMenu(menu.ToArray());
            }
            _scenery.ShowPhase(next, Floors[next]);
            foreach (var station in _match.Stations)
            {
                station.transform.position = PhasePosition(station.Spec.position, next);
                station.transform.rotation = Quaternion.Euler(0f, station.Spec.yawDeg + (next == 2 ? 180f : 0f), 0f);
            }
            if (chefs != null)
                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    var anchor = chef.ChefIndex == 0 ? _match.Course.chef1Spawn : _match.Course.chef2Spawn;
                    chef.transform.position = SafePosition(chef.transform.position, anchor, previous, next, 0.29f);
                }
            foreach (var item in _match.FloorItems)
            {
                if (item == null) continue;
                item.transform.SetParent(_root, true);
                item.transform.position = SafePosition(item.transform.position, _match.Course.chef1Spawn, previous, next, 0.12f);
            }
            // Mid-flight ingredients land near the same logical station after the environment swaps.
            foreach (var thrown in _match.ThrownItems)
            {
                if (thrown != null) thrown.RemapFlight(p => SafePosition(p, _match.Course.chef1Spawn, previous, next, 0.12f));
            }
            _match.hudView?.ShowBanner(PhaseNames[next], Oc2Palette.StatusEmerald, 2.0f);
            Oc2AudioDirector.Instance.PlaySfx("round_go_01", 0.78f);
            // Commit the index last: if any step above throws, the old index
            // still matches the layout that is actually in place.
            PhaseIndex = next;
        }

        private Vector3 SafePosition(Vector3 position, Vector3 fallback, int oldPhase, int newPhase, float radius)
        {
            Vector3 origin = PhasePosition(OriginalPosition(position, oldPhase), newPhase);
            Vector3 point = World4RigUtil.NearestWalkable(origin, (x, z) =>
                IsSafe(new Vector3(x, position.y, z), radius), 2.7f);
            return IsSafe(point, radius) ? point : PhasePosition(new Vector3(fallback.x, position.y, fallback.z), newPhase);
        }

        private bool IsSafe(Vector3 point, float radius)
        {
            if (!ContainsFootprint(point, radius)) return false;
            float clearance = _match.Course.gridStep * 0.44f + radius;
            foreach (var station in _match.Stations)
            {
                Vector3 delta = point - station.transform.position;
                if (Mathf.Abs(delta.x) < clearance && Mathf.Abs(delta.z) < clearance) return false;
            }
            return true;
        }

        private static Vector3 PhasePosition(Vector3 position, int phase)
        {
            if (phase == 0) return position;
            if (phase == 2) return new Vector3(-position.x, position.y, -position.z);
            float side = Mathf.Clamp(position.x / 0.88f, -1f, 1f);
            return position + new Vector3(side * 0.35f, 0f, -side * 0.55f);
        }

        private static Vector3 OriginalPosition(Vector3 position, int phase)
        {
            if (phase == 0) return position;
            if (phase == 2) return PhasePosition(position, 2);
            float side = Mathf.Clamp(position.x / 1.23f, -1f, 1f);
            return position - new Vector3(side * 0.35f, 0f, -side * 0.55f);
        }

        private static Rect Area(float left, float near, float right, float far) => Rect.MinMaxRect(left, near, right, far);

        public bool IsWalkable(Vector3 position)
        {
            var point = new Vector2(position.x, position.z);
            foreach (var area in Floors[PhaseIndex])
                if (area.Contains(point)) return true;
            return false;
        }

        private bool ContainsFootprint(Vector3 p, float radius)
            => IsWalkable(p) && IsWalkable(p + Vector3.right * radius) && IsWalkable(p - Vector3.right * radius)
                && IsWalkable(p + Vector3.forward * radius) && IsWalkable(p - Vector3.forward * radius);

        // Cached delegate + radius field (no per-call closure / per-sample delegate).
        private float _clampRadius;
        private System.Func<float, float, bool> _footprint;
        private bool FootprintXZ(float x, float z) => ContainsFootprint(new Vector3(x, 0f, z), _clampRadius);

        public Vector3 ClampPosition(Vector3 prev, Vector3 next, float radius)
        {
            _clampRadius = radius;
            var Walkable = _footprint ??= FootprintXZ;
            // Sample long dash steps so movement never jumps the canal or a broken edge.
            int samples = Mathf.Max(1, Mathf.CeilToInt(Vector3.Distance(prev, next) / 0.20f));
            Vector3 safe = prev;
            for (int i = 1; i <= samples; i++)
                safe = World4RigUtil.SlideClamp(safe, Vector3.Lerp(prev, next, (float)i / samples), Walkable);
            return safe;
        }

        public Transform GetSurfaceParent(Vector3 worldPos) => IsWalkable(worldPos) ? _root : null;
    }
}
