using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private static readonly Color[] DishColors =
        {
            Oc2Palette.Hex("#F28B5B"), Oc2Palette.Hex("#F5A3A3"), Oc2Palette.Hex("#C0392B"), Oc2Palette.Hex("#3FA34D"), Oc2Palette.Hex("#F6D04D"),
        };

        // Lid hinge: the lid swings open about the plate's far rim (away from
        // the camera, which always looks from -Z), so an open lid never sits
        // between the camera and the dish.
        private const float LidHingeZ = 0.36f, LidOpenDeg = 105f;

        private Transform _orderSign;
        private Transform _orderDish;
        private int _orderKey = -1;

        private void BuildSushi(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#F2E6D0");
            Floor(Oc2Palette.Hex("#E8DCC8"), 40f, 0f);
            for (int i = 0; i < 64; i++)
            {
                Vector2 p = SushiMemoryGame.BeltPoint(i / 64f);
                Vector2 t = SushiMemoryGame.BeltPoint((i + 1) / 64f) - p;
                var seg = Art("MgBeltSegment", new Vector3(p.x, 0f, p.y));
                if (seg == null)
                    seg = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(p.x, 0.25f, p.y), new Vector3(0.95f, 0.5f, 0.55f), Oc2Palette.Hex("#3A3A40"), 0.6f, 0.4f);
                seg.transform.rotation = Quaternion.LookRotation(new Vector3(t.x, 0f, t.y)) * Quaternion.Euler(0f, 90f, 0f);
            }
            var mat = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, 0.02f, 0f), new Vector3(SushiMemoryGame.BeltA * 1.55f, 0.02f, SushiMemoryGame.BeltB * 1.5f), Oc2Palette.Hex("#D9B48A"), 0.3f);
            MgEnvironment.Surface(mat, MgGround.Tatami, "#B9AC7E", "#DCD0A2", Vector2.one, 0.2f);   // one tatami mat inside the belt

            // Floating order sign above the far side of the floor: shows the
            // ordered dish once the order is called (hidden while memorising).
            _orderSign = new GameObject("OrderSign").transform;
            _orderSign.SetParent(_root, false);
            _orderSign.localPosition = new Vector3(0f, 2.6f, 1.2f);
            var board = MgVisuals.Prim(PrimitiveType.Cylinder, _orderSign, Vector3.zero, new Vector3(1.5f, 0.04f, 1.5f), Color.white, 0.5f, 0f, 0f, "Board");
            board.transform.localRotation = Quaternion.Euler(-55f, 0f, 0f);
            var rim = MgVisuals.Prim(PrimitiveType.Cylinder, _orderSign, Vector3.zero, new Vector3(1.62f, 0.03f, 1.62f), MgVisuals.Gold, 0.6f, 0.6f, 0.6f, "Rim");
            rim.transform.localRotation = Quaternion.Euler(-55f, 0f, 0f);
            rim.transform.localPosition = new Vector3(0f, -0.01f, 0.012f);
            _orderSign.gameObject.SetActive(false);
        }

        private void DressSushi(MgFrame f, float dt)
        {
            if (_orderSign == null) return;
            int state = f.header[0];
            bool show = state == SushiMemoryGame.StateOrder || state == SushiMemoryGame.StateResolve;
            _orderSign.gameObject.SetActive(show);
            if (!show) return;
            int dish = f.header[1] % DishColors.Length;
            if (_orderKey != dish || _orderDish == null)
            {
                if (_orderDish != null) Object.Destroy(_orderDish.gameObject);
                _orderKey = dish;
                var holder = new GameObject("OrderDish").transform;
                holder.SetParent(_orderSign, false);
                holder.localRotation = Quaternion.Euler(-55f, 0f, 0f);
                holder.localPosition = new Vector3(0f, 0.03f, -0.02f);
                var d = Child($"MgSushi{dish}", holder, Vector3.zero, 3.2f, 180f);
                if (d == null) MgVisuals.Prim(PrimitiveType.Sphere, holder, new Vector3(0f, 0.15f, 0f), new Vector3(0.9f, 0.4f, 0.6f), DishColors[dish], 0.4f);
                _orderDish = holder;
            }
            _orderSign.localPosition = new Vector3(0f, 2.6f + Mathf.Sin(Time.time * 2f) * 0.08f, 1.2f);
        }

        private void CreateSushi(Transform t, MgEntityView e)
        {
            var plate = Child("MgSushiPlate", t, Vector3.zero);
            if (plate != null)
            {
                var lid = plate.transform.Find("Lid");
                if (lid != null)
                {
                    var ls = lid.gameObject.AddComponent<MgAnimState>();
                    ls.basePos = lid.localPosition;
                    ls.baseRot = lid.localRotation;
                }
            }
            else
            {
                MgVisuals.Prim(PrimitiveType.Cylinder, t, Vector3.zero, new Vector3(0.75f, 0.03f, 0.75f), Color.white, 0.7f).name = "Plate";
                MgVisuals.Prim(PrimitiveType.Sphere, t, new Vector3(0f, 0.05f, 0f), new Vector3(0.72f, 0.55f, 0.72f), Oc2Palette.Hex("#C9CED6"), 0.9f, 0.9f).name = "Lid";
            }
            var glowRing = MgVisuals.Prim(PrimitiveType.Cylinder, t, new Vector3(0f, -0.01f, 0f), new Vector3(0.95f, 0.005f, 0.95f), MgVisuals.Gold, 0.4f, 0f, 1.4f, "MatchGlow");
            glowRing.SetActive(false);
        }

        private static void UpdateSushi(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            bool open = (e.flags & SushiMemoryGame.FlagOpen) != 0;
            bool matched = (e.flags & SushiMemoryGame.FlagMatched) != 0;
            bool known = e.aux != 0xFF;
            var plate = t.Find("MgSushiPlate");
            Transform lid = plate != null ? plate.Find("Lid") : t.Find("Lid");
            if (lid != null)
            {
                var ls = lid.GetComponent<MgAnimState>();
                if (ls != null)
                {
                    ls.t = Mathf.MoveTowards(ls.t, open ? 1f : 0f, dt * 5f);
                    float k = Mathf.SmoothStep(0f, 1f, ls.t);
                    // Rotate the lid about the far rim; +X rotation tips its top away from the camera.
                    var q = Quaternion.Euler(LidOpenDeg * k, 0f, 0f);
                    Vector3 hinge = ls.basePos + new Vector3(0f, 0f, LidHingeZ);
                    lid.localPosition = hinge + q * new Vector3(0f, 0f, -LidHingeZ);
                    lid.localRotation = q * ls.baseRot;
                }
                else lid.gameObject.SetActive(!open);
            }
            var glow = t.Find("MatchGlow");
            if (glow != null) glow.gameObject.SetActive(matched);

            // Dish: spawn the matching sushi model (or the tinted fallback) once its identity is visible.
            int want = open && known ? e.aux % DishColors.Length : -1;
            if (anim == null || anim.key == want) return;
            anim.key = want;
            var old = t.Find("Dish");
            if (old != null) Object.Destroy(old.gameObject);
            if (want < 0) return;
            var dish = MgArt.Spawn($"MgSushi{want}", t, new Vector3(0f, 0.04f, 0f), 1.5f, 180f);
            if (dish == null)
                dish = MgVisuals.Prim(PrimitiveType.Sphere, t, new Vector3(0f, 0.1f, 0f), new Vector3(0.42f, 0.2f, 0.3f), DishColors[want], 0.4f);
            dish.name = "Dish";
        }
    }
}
