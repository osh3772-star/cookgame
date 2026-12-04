using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private Transform _castleTable;
        private Vector3 _castleTableScale = Vector3.one;

        // Courtyard dressing animated in DressCastle (presentation only, fixed-size, no per-frame allocation).
        private const int CastleMaxFlames = 8, CastleMaxBanners = 2;
        private readonly Transform[] _castleFlames = new Transform[CastleMaxFlames];
        private readonly Vector3[] _castleFlameScale = new Vector3[CastleMaxFlames];
        private int _castleFlameCount;
        private readonly Transform[] _castleBanners = new Transform[CastleMaxBanners];
        private int _castleBannerCount;

        private void BuildCastle(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#2B3245");
            Floor(Oc2Palette.Hex("#3A4258"), 40f, -3.2f);
            var table = Art("MgCastleTable", Vector3.zero);
            if (table != null)
            {
                _castleTable = table.transform;
                _castleTableScale = Vector3.one * (L.radius / CastleShoveGame.TableRadius);
            }
            else
            {
                _castleTable = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.15f, 0f), new Vector3(L.radius * 2f, 0.15f, L.radius * 2f), Oc2Palette.Hex("#F3E2B8"), 0.75f, 0f, 0f, "ButterTable").transform;
                _castleTableScale = _castleTable.localScale;
                MgVisuals.Prim(PrimitiveType.Cylinder, _castleTable, new Vector3(0f, -1.3f, 0f), new Vector3(1.03f, 0.8f, 1.03f), Oc2Palette.Hex("#8A5A36"), 0.3f);
            }
            if (Art("MgCastlePedestal", Vector3.zero) == null)
                MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -1.9f, 0f), new Vector3(1.2f, 1.5f, 1.2f), Oc2Palette.Hex("#6B4428"), 0.3f);
            Color torchLight = Oc2Palette.Hex("#FFB061");
            for (int i = 0; i < 8; i++)
            {
                float a = i * Mathf.PI / 4f;
                Vector3 p = new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * (L.radius + 2.6f);
                float flameY;
                if (Art("MgTorch", p + new Vector3(0f, -3.2f, 0f), 1.8f, i * 45f) != null)
                    flameY = 0.15f;   // MgTorch flame sits 1.86 m up the model, x1.8 from the floor at -3.2
                else
                {
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, p + new Vector3(0f, -1.2f, 0f), new Vector3(0.25f, 1.6f, 0.25f), Oc2Palette.Hex("#D9C7A0"), 0.3f);
                    MgVisuals.Prim(PrimitiveType.Sphere, _root, p + new Vector3(0f, 0.55f, 0f), Vector3.one * 0.22f, Oc2Palette.Hex("#FFB347"), 0.3f, 0f, 2.5f);
                    flameY = 0.55f;
                }
                // The five torches the camera sees (sides and far half) carry a flickering flame light;
                // the three on the camera side are off screen and stay unlit to keep the light budget.
                if (Mathf.Sin(a) > -0.1f) Glow(new Vector3(p.x, flameY + 0.1f, p.z), torchLight, 5.5f, 3f, 0.22f);
            }
            BuildCastleCourtyard();
        }

        private void DressCastle(MgFrame f, float dt)
        {
            AnimateCastleCourtyard();
            if (_castleTable == null) return;
            // The butter table melts: draw the radius the rules are using.
            float k = CastleShoveGame.RadiusFrom(f.header) / CastleShoveGame.TableRadius;
            _castleTable.localScale = new Vector3(_castleTableScale.x * k, _castleTableScale.y, _castleTableScale.z * k);
        }

        // ------------------------------------------------------------------
        // Dusk courtyard set dressing (presentation only; fixed, deterministic layout)
        // ------------------------------------------------------------------
        // The camera looks from -z toward +z and down onto the table (r 5 at y 0, floor at -3.2).
        // Tall pieces stand on the far side (curtain wall z 10-11, gate, corner towers) and at the
        // left/right edges (|x| >= 9); the camera side (z < 0) only gets flat or < 0.6 m details.

        private const float CastleFloorY = -3.2f;

        private void BuildCastleCourtyard()
        {
            _castleFlameCount = 0;
            _castleBannerCount = 0;
            Color blue = MgVisuals.SlotColors[0], coral = MgVisuals.SlotColors[1];

            // Ceremonial round carpet under the table: a wine field with a gold border that frames the
            // table edge and shows more of itself as the butter melts.
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -3.2f, 0f), new Vector3(14.2f, 0.008f, 14.2f), Oc2Palette.Hex("#B88F3E"), 0.45f, 0.3f, 0f, "CastleRugBorder");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -3.19f, 0f), new Vector3(13.7f, 0.01f, 13.7f), Oc2Palette.Hex("#4E1E2C"), 0.15f, 0f, 0f, "CastleRug");

            // ---- Far side: curtain wall with a gate, flanking braziers and slot-coloured banners.
            var wall = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0f, 10.5f), new Vector3(40f, 6.4f, 1f), Oc2Palette.Hex("#3A4158"), 0.2f, 0f, 0f, "CastleWall");
            MgEnvironment.Surface(wall, MgGround.Tiles, "#2E3447", "#4A536C", new Vector2(12.5f, 4f), 0.18f);
            for (int s = -1; s <= 1; s += 2)
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(s * 11.1f, -2.975f, 9.9f), new Vector3(17.8f, 0.45f, 0.3f), Oc2Palette.Hex("#262B3A"), 0.2f, 0f, 0f, "CastleWallPlinth");
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -1.45f, 9.97f), new Vector3(3f, 3.5f, 0.08f), Oc2Palette.Hex("#120E16"), 0.1f, 0f, 0f, "CastleGateRecess");
            var door = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -1.55f, 9.9f), new Vector3(3.3f, 2.5f, 0.1f), Oc2Palette.Hex("#4E3524"), 0.25f, 0f, 0f, "CastleGateDoor");
            door.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);   // planks run vertically
            MgEnvironment.Surface(door, MgGround.Planks, "#3A281B", "#6A4A30", Vector2.one, 0.25f);
            Color iron = Oc2Palette.Hex("#2F3139");
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -2.5f, 9.83f), new Vector3(2.5f, 0.12f, 0.04f), iron, 0.45f, 0.6f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -1.0f, 9.83f), new Vector3(2.5f, 0.12f, 0.04f), iron, 0.45f, 0.6f);
            for (int s = -1; s <= 1; s += 2)
            {
                var pier = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(s * 1.85f, -1.05f, 9.85f), new Vector3(0.7f, 4.3f, 0.7f), Oc2Palette.Hex("#5A6178"), 0.2f, 0f, 0f, "CastleGatePier");
                MgEnvironment.Surface(pier, MgGround.Tiles, "#4A5068", "#6E7690", new Vector2(0.45f, 2.7f), 0.18f);
            }
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -3.12f, 9.5f), new Vector3(3.8f, 0.16f, 0.9f), Oc2Palette.Hex("#565D74"), 0.2f, 0f, 0f, "CastleGateStep");
            CastleBrazier(new Vector3(-2.6f, CastleFloorY, 9f), 1f);
            CastleBrazier(new Vector3(2.6f, CastleFloorY, 9f), 1f);
            Glow(new Vector3(0f, -1.5f, 8.6f), Oc2Palette.Hex("#FFB36B"), 6.5f, 3.2f, 0.2f);
            // Blue hangs on the blue chef's (left) half, coral on the right; tips stop just above the floor.
            CastleBannerCloth(_root, new Vector3(-7.2f, 0f, 9.96f), blue, 1.15f, 2.15f, 0.5f);
            CastleBannerCloth(_root, new Vector3(-4.4f, 0f, 9.96f), blue, 1.15f, 2.15f, 0.5f);
            CastleBannerCloth(_root, new Vector3(4.4f, 0f, 9.96f), coral, 1.15f, 2.15f, 0.5f);
            CastleBannerCloth(_root, new Vector3(7.2f, 0f, 9.96f), coral, 1.15f, 2.15f, 0.5f);

            // Corner watchtowers against the wall ends.
            Prop("PennantTower", new Vector3(-11f, CastleFloorY, 8.6f), 1.75f, 25f);
            Prop("PennantTower", new Vector3(11f, CastleFloorY, 8.6f), 1.75f, -25f);

            // Left corner: castle stores (barrel stack and a crate) between the tower and the banners.
            CastleBarrel(new Vector3(-8.75f, CastleFloorY + 0.45f, 9.45f), false, 0f);
            CastleBarrel(new Vector3(-8.05f, CastleFloorY + 0.45f, 9.6f), false, 0f);
            CastleBarrel(new Vector3(-8.4f, CastleFloorY + 1.2f, 9.52f), true, 0f);
            // Right corner: the banquet's produce cart.
            Prop("OrchardCart", new Vector3(8.7f, CastleFloorY, 9.1f), 1f, 190f);

            // ---- Left side: blue standard, brazier, flower urn and a rock outcrop at the courtyard edge.
            // x 10.8: the whole swaying cloth and its finial stay inside the left screen edge, above the brazier.
            CastleStandard(new Vector3(-10.8f, CastleFloorY, 5f), -25f, blue);
            CastleBrazier(new Vector3(-9.4f, CastleFloorY, 3f), 1.05f);
            Glow(new Vector3(-9.4f, -1.6f, 3f), Oc2Palette.Hex("#FF9440"), 6f, 3f, 0.28f);
            Prop("StoneKitchenUrn", new Vector3(-9.6f, CastleFloorY, 6.2f), 0.95f, Jitter(9101, 0f, 360f));
            CastleCrate(new Vector3(-10.5f, CastleFloorY, 6.5f), 0.7f, 18f);
            CastleCrate(new Vector3(-10.5f, CastleFloorY + 0.7f, 6.5f), 0.42f, 41f);
            Prop("QuarryEscarpment", new Vector3(-12.5f, CastleFloorY, 2f), 1.6f, Jitter(9102, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(-11.2f, CastleFloorY, 0.3f), 1.1f, Jitter(9103, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(-9.9f, CastleFloorY, -0.6f), 0.45f, Jitter(9104, 0f, 360f));

            // ---- Right side: coral standard, brazier, a serving counter with a stockpot, rocks.
            CastleStandard(new Vector3(10.8f, CastleFloorY, 5f), 25f, coral);
            CastleBrazier(new Vector3(9.4f, CastleFloorY, 3f), 1.05f);
            Glow(new Vector3(9.4f, -1.6f, 3f), Oc2Palette.Hex("#FF9440"), 6f, 3f, 0.28f);
            Prop("GalleyBench", new Vector3(9.9f, CastleFloorY, 6.5f), 1.3f, -70f);
            Prop("CopperStockpot", new Vector3(9.9f, CastleFloorY + 0.74f * 1.3f, 6.5f), 1.7f, 30f);
            Prop("TidalOutcrop", new Vector3(12.6f, CastleFloorY, 1.6f), 1.5f, Jitter(9105, 0f, 360f));
            Prop("QuarryEscarpment", new Vector3(11f, CastleFloorY, 0f), 0.95f, Jitter(9106, 0f, 360f));

            // ---- Camera side (low only): rain puddles that catch the torchlight, a dropped barrel, pans, pebbles.
            var puddleL = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-8.7f, -3.195f, -2.4f), new Vector3(2.6f, 0.006f, 1.6f), Oc2Palette.Hex("#2A3248"), 0.9f, 0f, 0f, "CastlePuddle");
            MgEnvironment.Water(puddleL, "#3A4766", "#7A8AB0", new Vector2(0.6f, 0.4f), new Vector2(0.01f, 0.006f));
            var puddleR = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(9f, -3.195f, -1.9f), new Vector3(2.2f, 0.006f, 1.4f), Oc2Palette.Hex("#2A3248"), 0.9f, 0f, 0f, "CastlePuddle");
            MgEnvironment.Water(puddleR, "#3A4766", "#7A8AB0", new Vector2(0.5f, 0.35f), new Vector2(-0.008f, 0.006f));
            CastleBarrel(new Vector3(-9.2f, CastleFloorY + 0.28f, -3.6f), true, 70f, 0.8f);
            Prop("TidalOutcrop", new Vector3(-7f, CastleFloorY, -3.7f), 0.42f, Jitter(9107, 0f, 360f));
            Prop("IronSkillet", new Vector3(7.5f, CastleFloorY, -3.3f), 1.6f, 40f);
            Prop("WireFryBasket", new Vector3(9.2f, CastleFloorY, -3.4f), 1.5f, -25f);
            Prop("TidalOutcrop", new Vector3(7.2f, CastleFloorY, -1.6f), 0.4f, Jitter(9108, 0f, 360f));
        }

        /// <summary>Iron fire bowl on a stem (about 1.4 m with flames at scale 1); its flames flicker in DressCastle.</summary>
        private void CastleBrazier(Vector3 foot, float scale)
        {
            Color iron = Oc2Palette.Hex("#2F3139");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, foot + new Vector3(0f, 0.05f, 0f) * scale, new Vector3(0.62f, 0.05f, 0.62f) * scale, iron, 0.45f, 0.6f, 0f, "BrazierFoot");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, foot + new Vector3(0f, 0.5f, 0f) * scale, new Vector3(0.16f, 0.42f, 0.16f) * scale, iron, 0.45f, 0.6f, 0f, "BrazierStem");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, foot + new Vector3(0f, 0.98f, 0f) * scale, new Vector3(1f, 0.14f, 1f) * scale, Oc2Palette.Hex("#3A3C46"), 0.5f, 0.65f, 0f, "BrazierBowl");
            MgVisuals.Prim(PrimitiveType.Sphere, _root, foot + new Vector3(0f, 1.1f, 0f) * scale, new Vector3(0.84f, 0.22f, 0.84f) * scale, Oc2Palette.Hex("#FF6A1F"), 0.3f, 0f, 2f, "BrazierCoals");
            CastleFlame(MgVisuals.Prim(PrimitiveType.Sphere, _root, foot + new Vector3(0f, 1.38f, 0f) * scale, new Vector3(0.42f, 0.62f, 0.42f) * scale, Oc2Palette.Hex("#FFA640"), 0.3f, 0f, 1.8f, "BrazierFlame"));
            CastleFlame(MgVisuals.Prim(PrimitiveType.Sphere, _root, foot + new Vector3(0.04f, 1.34f, -0.06f) * scale, new Vector3(0.24f, 0.44f, 0.24f) * scale, Oc2Palette.Hex("#FFE08A"), 0.3f, 0f, 2.4f, "BrazierFlameCore"));
        }

        private void CastleFlame(GameObject go)
        {
            if (go == null || _castleFlameCount >= CastleMaxFlames) return;
            _castleFlames[_castleFlameCount] = go.transform;
            _castleFlameScale[_castleFlameCount] = go.transform.localScale;
            _castleFlameCount++;
        }

        /// <summary>
        /// A hanging cloth banner whose top edge is at top (local to parent), with a pointed tail and a
        /// gold roundel at emblemAt (0 top .. 1 bottom edge). Faces -z, toward the camera.
        /// </summary>
        private static void CastleBannerCloth(Transform parent, Vector3 top, Color cloth, float width, float length, float emblemAt)
        {
            MgVisuals.Prim(PrimitiveType.Cube, parent, top + new Vector3(0f, -length * 0.5f, 0f), new Vector3(width, length, 0.05f), cloth, 0.2f, 0f, 0f, "BannerCloth");
            // A square turned 45 deg whose diagonal equals the width: the lower half is the swallow tip.
            var tip = MgVisuals.Prim(PrimitiveType.Cube, parent, top + new Vector3(0f, -length, 0f), new Vector3(width * 0.7071f, width * 0.7071f, 0.05f), cloth, 0.2f, 0f, 0f, "BannerTip");
            tip.transform.localRotation = Quaternion.Euler(0f, 0f, 45f);
            var roundel = MgVisuals.Prim(PrimitiveType.Cylinder, parent, top + new Vector3(0f, -length * emblemAt, -0.04f), new Vector3(width * 0.42f, 0.015f, width * 0.42f), MgVisuals.Gold, 0.6f, 0.8f, 0.15f, "BannerRoundel");
            roundel.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
        }

        /// <summary>A 4 m banner standard (pole, gold finial and crossbar) whose cloth sways gently.</summary>
        private void CastleStandard(Vector3 foot, float yaw, Color cloth)
        {
            var root = new GameObject("CastleStandard").transform;
            root.SetParent(_root, false);
            root.localPosition = foot;
            root.localRotation = Quaternion.Euler(0f, yaw, 0f);
            MgVisuals.Prim(PrimitiveType.Cylinder, root, new Vector3(0f, 2f, 0f), new Vector3(0.13f, 2f, 0.13f), Oc2Palette.Hex("#4A3020"), 0.3f);
            MgVisuals.Prim(PrimitiveType.Sphere, root, new Vector3(0f, 4.08f, 0f), Vector3.one * 0.24f, MgVisuals.Gold, 0.6f, 0.8f, 0.15f);
            var bar = MgVisuals.Prim(PrimitiveType.Cylinder, root, new Vector3(0f, 3.7f, -0.09f), new Vector3(0.07f, 0.68f, 0.07f), MgVisuals.Gold, 0.6f, 0.8f);
            bar.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
            var swing = new GameObject("BannerSwing").transform;
            swing.SetParent(root, false);
            swing.localPosition = new Vector3(0f, 3.7f, -0.12f);
            CastleBannerCloth(swing, Vector3.zero, cloth, 1.15f, 2.3f, 0.42f);
            if (_castleBannerCount < CastleMaxBanners) _castleBanners[_castleBannerCount++] = swing;
        }

        /// <summary>Wooden barrel with an iron hoop (0.9 m x 0.7 m at size 1); lying = on its side.</summary>
        private void CastleBarrel(Vector3 centre, bool lying, float yaw, float size = 1f)
        {
            Quaternion rot = Quaternion.Euler(0f, yaw, lying ? 90f : 0f);
            var body = MgVisuals.Prim(PrimitiveType.Cylinder, _root, centre, new Vector3(0.7f, 0.45f, 0.7f) * size, Oc2Palette.Hex("#7A4E2C"), 0.3f, 0f, 0f, "CastleBarrel");
            body.transform.localRotation = rot;
            var hoop = MgVisuals.Prim(PrimitiveType.Cylinder, _root, centre, new Vector3(0.74f, 0.035f, 0.74f) * size, Oc2Palette.Hex("#2F3139"), 0.45f, 0.6f);
            hoop.transform.localRotation = rot;
        }

        /// <summary>Plank crate standing on the floor at foot.</summary>
        private void CastleCrate(Vector3 foot, float size, float yaw)
        {
            var crate = MgVisuals.Prim(PrimitiveType.Cube, _root, foot + new Vector3(0f, size * 0.5f, 0f), Vector3.one * size, Oc2Palette.Hex("#8A6440"), 0.25f, 0f, 0f, "CastleCrate");
            crate.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
            MgEnvironment.Surface(crate, MgGround.Planks, "#6B4A2E", "#9A7248", new Vector2(1f, 0.6f), 0.25f);
        }

        /// <summary>Brazier flames breathe and the standards' cloths sway (real time, identical on host and guest in kind).</summary>
        private void AnimateCastleCourtyard()
        {
            float t = Time.unscaledTime;
            for (int i = 0; i < _castleFlameCount; i++)
            {
                var fl = _castleFlames[i];
                if (fl == null) continue;
                float n = Mathf.Sin(t * 9.1f + i * 1.7f) * 0.09f + Mathf.Sin(t * 23.3f + i * 2.9f) * 0.05f;
                Vector3 b = _castleFlameScale[i];
                fl.localScale = new Vector3(b.x * (1f - n * 0.5f), b.y * (1f + n), b.z * (1f - n * 0.5f));
            }
            for (int i = 0; i < _castleBannerCount; i++)
            {
                var sw = _castleBanners[i];
                if (sw == null) continue;
                // Positive x tilt only: the cloth swings toward the camera, never back through its pole.
                sw.localRotation = Quaternion.Euler(2f + Mathf.Sin(t * 1.3f + i * 2.1f) * 2f, 0f, Mathf.Sin(t * 0.8f + i * 1.3f) * 2.5f);
            }
        }
    }
}
