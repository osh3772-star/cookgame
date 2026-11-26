using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    // Prop slot table for the beach stages (beach-01 .. beach-13).
    //
    // Every stage lists one slot per planned beach prop with the exact local
    // position / yaw / uniform scale the finished model must take, plus the
    // prop's real-world size (footprint x/z, height y) so a placeholder can
    // stand in at true scale. Slots live on the sand margins outside the deck,
    // clear of chef paths and station sightlines; BeachShoreDressing keeps
    // scatter/rocks/tufts out of these footprints.
    //
    // SlotVisual.Existing    - a procedural silhouette already stands at (or
    //                          next to) the slot in BeachKitchenEnvironment
    //                          (palm-tree, beach-parasol, surfboard, beach-ball,
    //                          sandcastle, life-ring, starfish). Swapping in a
    //                          finished model = parent it to the slot anchor
    //                          and drop the procedural stand-in.
    // SlotVisual.Placeholder - no visual existed yet (beach-chair, tiki-torch,
    //                          ground coconut cluster). Build() renders a
    //                          true-scale primitive silhouette under the
    //                          anchor; swapping = delete the "placeholder"
    //                          child and parent the model to the same anchor.
    //
    // Anchors are created under a "PropSlots" group and named "slot/<prop>",
    // so the swap pass can find them with a name prefix search.
    internal enum SlotVisual
    {
        Existing,
        Placeholder
    }

    internal readonly struct BeachPropSlot
    {
        internal readonly string Prop;
        internal readonly Vector3 Position;   // local, y = 0 (sand/deck top)
        internal readonly float YawDeg;
        internal readonly float Scale;        // uniform, relative to PropSizes
        internal readonly SlotVisual Visual;
        internal readonly Vector3 Size;       // real size (x footprint, y height, z footprint) at scale 1

        internal BeachPropSlot(string prop, Vector3 position, float yawDeg, float scale, SlotVisual visual, Vector3 size)
        {
            Prop = prop;
            Position = position;
            YawDeg = yawDeg;
            Scale = scale;
            Visual = visual;
            Size = size;
        }

        internal float Radius => Mathf.Max(Size.x, Size.z) * 0.5f * Scale;
    }

    internal static class BeachPropSlots
    {
        // Real sizes of the planned prop set (metres, at slot scale 1).
        private static readonly Dictionary<string, Vector3> PropSizes = new Dictionary<string, Vector3>
        {
            { "palm-tree", new Vector3(1.70f, 2.00f, 1.70f) },
            { "beach-parasol", new Vector3(1.60f, 1.65f, 1.60f) },
            { "surfboard", new Vector3(0.50f, 1.60f, 0.20f) },
            { "beach-ball", new Vector3(0.55f, 0.55f, 0.55f) },
            { "sandcastle", new Vector3(0.85f, 0.70f, 0.85f) },
            { "life-ring", new Vector3(0.60f, 0.95f, 0.60f) },
            { "starfish", new Vector3(0.32f, 0.10f, 0.32f) },
            { "coconut", new Vector3(0.55f, 0.28f, 0.55f) },
            { "beach-chair", new Vector3(0.68f, 0.90f, 0.80f) },
            { "tiki-torch", new Vector3(0.30f, 1.60f, 0.30f) },
        };

        private static BeachPropSlot S(string prop, float x, float z, float yawDeg, float scale, SlotVisual visual)
        {
            string baseProp = prop.Split('#')[0];
            return new BeachPropSlot(prop, new Vector3(x, 0f, z), yawDeg, scale, visual, PropSizes[baseProp]);
        }

        // Per-stage slot data. Positions are room-local metres (same space the
        // stations use); the E/W slots mirror the procedural placements in
        // BeachKitchenEnvironment so the finished models land where the
        // silhouettes stand today.
        private static readonly Dictionary<string, BeachPropSlot[]> Table = new Dictionary<string, BeachPropSlot[]>
        {
            { "beach-01", new[]
            {
                S("palm-tree#1", -6.55f, 3.30f, 0.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.60f, -3.10f, 185.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.45f, 2.70f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.45f, -2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.35f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.40f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.15f, 1.95f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.25f, -2.15f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.25f, 1.70f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.50f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.63f, 2.00f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.25f, 3.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.30f, -4.75f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.55f, -4.75f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -5.97f, 4.45f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 5.97f, -4.45f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-02", new[]
            {
                S("palm-tree#1", -6.85f, 3.50f, 13.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.30f, 192.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 2.45f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.65f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.65f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.95f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-03", new[]
            {
                S("palm-tree#1", -6.85f, 3.50f, 26.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.30f, 199.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.40f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -3.00f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.55f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-04", new[]
            {
                S("palm-tree#1", -6.85f, 3.50f, 39.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.30f, 206.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 1.95f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.15f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.30f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.95f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-05", new[]
            {
                S("palm-tree#1", -6.85f, 3.50f, 12.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.30f, 213.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 2.45f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.65f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.65f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.55f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-06", new[]
            {
                S("palm-tree#1", -6.55f, 3.30f, 25.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.60f, -3.10f, 190.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.45f, 2.70f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.45f, -2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.35f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.40f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.15f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.25f, -2.40f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.25f, 1.70f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.50f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.63f, 2.00f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.25f, 3.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -3.00f, -4.75f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.95f, -4.75f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -5.97f, 4.45f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 5.97f, -4.45f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-07", new[]
            {
                S("palm-tree#1", -6.85f, 3.50f, 38.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.30f, 197.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 1.95f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.15f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.30f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.55f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-08", new[]
            {
                S("palm-tree#1", -7.10f, 3.60f, 11.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 7.15f, -3.40f, 204.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 7.00f, 3.00f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -7.00f, -3.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.90f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.95f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.70f, 2.45f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.80f, -2.65f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.80f, 2.00f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 7.05f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -6.18f, 2.30f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.80f, 3.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.65f, -5.05f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.95f, -5.05f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.52f, 4.75f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.52f, -4.75f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-09", new[]
            {
                S("palm-tree#1", -7.10f, 3.50f, 24.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 7.15f, -3.30f, 211.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 7.00f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -7.00f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.90f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.95f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.70f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.80f, -2.40f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.80f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 7.05f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -6.18f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.80f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -3.00f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.55f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.52f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.52f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-10", new[]
            {
                S("palm-tree#1", -6.85f, 3.50f, 37.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.30f, 188.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 1.95f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.15f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.30f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.95f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-11", new[]
            {
                S("palm-tree#1", -6.85f, 3.50f, 10.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.30f, 195.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.90f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 2.45f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.65f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.90f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.65f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.55f, -4.95f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.65f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-12", new[]
            {
                S("palm-tree#1", -7.30f, 3.70f, 23.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 7.35f, -3.50f, 202.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 7.20f, 3.10f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -7.20f, -3.30f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -7.10f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 7.15f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.90f, 2.20f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 7.00f, -2.40f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -7.00f, 2.10f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 7.25f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -6.38f, 2.40f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -7.00f, 4.05f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -3.00f, -5.15f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.95f, -5.15f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.72f, 4.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.72f, -4.85f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
            { "beach-13", new[]
            {
                S("palm-tree#1", -6.85f, 3.55f, 36.00f, 1.00f, SlotVisual.Existing),
                S("palm-tree#2", 6.90f, -3.35f, 209.00f, 1.05f, SlotVisual.Existing),
                S("beach-parasol#1", 6.75f, 2.95f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-parasol#2", -6.75f, -3.15f, 0.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#1", -6.65f, -1.20f, 15.00f, 1.00f, SlotVisual.Existing),
                S("surfboard#2", 6.70f, 1.60f, -12.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#1", -6.45f, 1.95f, 0.00f, 1.00f, SlotVisual.Existing),
                S("beach-ball#2", 6.55f, -2.15f, 0.00f, 1.00f, SlotVisual.Existing),
                S("sandcastle", -6.55f, 1.95f, 10.00f, 1.00f, SlotVisual.Existing),
                S("life-ring", 6.80f, 0.20f, 30.00f, 1.00f, SlotVisual.Existing),
                S("starfish", -5.93f, 2.25f, 0.00f, 1.00f, SlotVisual.Existing),
                S("coconut", -6.55f, 3.90f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#1", -2.30f, -5.00f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("beach-chair#2", 2.55f, -5.00f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#1", -6.27f, 4.70f, 0.00f, 1.00f, SlotVisual.Placeholder),
                S("tiki-torch#2", 6.27f, -4.70f, 0.00f, 1.00f, SlotVisual.Placeholder),
            } },
        };

        internal static BeachPropSlot[] SlotsFor(string courseId)
            => courseId != null && Table.TryGetValue(courseId, out var slots) ? slots : Array.Empty<BeachPropSlot>();

        internal static Transform Build(Transform root, KitchenCourseSpec course)
        {
            var slots = SlotsFor(course.courseId);
            if (slots.Length == 0) return null;
            var group = new GameObject("PropSlots");
            group.transform.SetParent(root, false);
            int variant = Mathf.Abs(course.courseId.GetHashCode()) % 3;
            foreach (var slot in slots)
            {
                var anchor = new GameObject("slot/" + slot.Prop);
                anchor.transform.SetParent(group.transform, false);
                anchor.transform.localPosition = slot.Position;
                anchor.transform.localRotation = Quaternion.Euler(0f, slot.YawDeg, 0f);
                anchor.transform.localScale = Vector3.one * slot.Scale;
                if (slot.Visual != SlotVisual.Placeholder) continue;
                var placeholder = new GameObject("placeholder");
                placeholder.transform.SetParent(anchor.transform, false);
                switch (slot.Prop.Split('#')[0])
                {
                    case "beach-chair": Chair(placeholder.transform, variant); break;
                    case "tiki-torch": Torch(placeholder.transform); break;
                    case "coconut": CoconutCluster(placeholder.transform); break;
                }
            }
            return group.transform;
        }

        // Deck chair silhouette (0.68 x 0.90 x 0.80), facing +Z: white frame,
        // fabric seat/back in the stage's parasol accent colours.
        private static void Chair(Transform parent, int variant)
        {
            string fabric = variant == 0 ? "#2E86AB" : variant == 1 ? "#E4572E" : "#F2C14E";
            for (int side = -1; side <= 1; side += 2)
                BeachShape.Block(parent, "placeholder chair leg", new Vector3(side * 0.29f, 0.15f, 0f),
                    new Vector3(0.05f, 0.30f, 0.70f), "#EDE6DA");
            var seat = BeachShape.Block(parent, "placeholder chair seat", new Vector3(0f, 0.32f, 0.03f),
                new Vector3(0.62f, 0.05f, 0.55f), fabric);
            seat.transform.localRotation = Quaternion.Euler(-6f, 0f, 0f);
            var back = BeachShape.Block(parent, "placeholder chair back", new Vector3(0f, 0.62f, -0.31f),
                new Vector3(0.62f, 0.60f, 0.05f), fabric);
            back.transform.localRotation = Quaternion.Euler(-18f, 0f, 0f);
        }

        // Tiki torch silhouette (0.30 x 1.60 x 0.30): bamboo pole, cup, flame.
        private static void Torch(Transform parent)
        {
            BeachShape.Shape(parent, "placeholder torch pole", PrimitiveType.Cylinder,
                new Vector3(0f, 0.675f, 0f), new Vector3(0.09f, 0.675f, 0.09f), "#C9A227");
            BeachShape.Shape(parent, "placeholder torch wrap", PrimitiveType.Cylinder,
                new Vector3(0f, 0.40f, 0f), new Vector3(0.11f, 0.03f, 0.11f), "#8A6238");
            BeachShape.Shape(parent, "placeholder torch wrap", PrimitiveType.Cylinder,
                new Vector3(0f, 0.90f, 0f), new Vector3(0.11f, 0.03f, 0.11f), "#8A6238");
            BeachShape.Shape(parent, "placeholder torch cup", PrimitiveType.Cylinder,
                new Vector3(0f, 1.42f, 0f), new Vector3(0.17f, 0.10f, 0.17f), "#6B4A2A");
            BeachShape.Shape(parent, "placeholder torch flame", PrimitiveType.Sphere,
                new Vector3(0f, 1.62f, 0f), new Vector3(0.13f, 0.24f, 0.13f), "#F08A3C");
            BeachShape.Shape(parent, "placeholder torch flame core", PrimitiveType.Sphere,
                new Vector3(0f, 1.60f, 0f), new Vector3(0.07f, 0.13f, 0.07f), "#F2C14E");
        }

        // Ground coconut cluster silhouette (0.55 x 0.28 x 0.55) for the base
        // of palm-tree#1; the canopy coconuts stay part of the palm visual.
        private static void CoconutCluster(Transform parent)
        {
            BeachShape.Shape(parent, "placeholder coconut", PrimitiveType.Sphere,
                new Vector3(0f, 0.11f, 0f), new Vector3(0.24f, 0.24f, 0.24f), "#6B4A2A");
            BeachShape.Shape(parent, "placeholder coconut", PrimitiveType.Sphere,
                new Vector3(0.20f, 0.10f, 0.12f), new Vector3(0.22f, 0.22f, 0.22f), "#6B4A2A");
            BeachShape.Shape(parent, "placeholder coconut", PrimitiveType.Sphere,
                new Vector3(-0.16f, 0.10f, 0.14f), new Vector3(0.21f, 0.21f, 0.21f), "#5D3F22");
            BeachShape.Shape(parent, "placeholder coconut", PrimitiveType.Sphere,
                new Vector3(0.08f, 0.09f, -0.16f), new Vector3(0.20f, 0.20f, 0.20f), "#7A8B3C");
        }
    }

    // Shared primitive painter for the beach dressing/slot code (same recipe
    // as BeachKitchenEnvironment.Shape: one shared URP/Lit material, per-
    // renderer tint via MaterialPropertyBlock, colliders stripped).
    internal static class BeachShape
    {
        private static Material _surface;
        private static readonly int BaseColor = Shader.PropertyToID("_BaseColor");

        internal static GameObject Block(Transform parent, string name, Vector3 position, Vector3 scale, string color)
            => Shape(parent, name, PrimitiveType.Cube, position, scale, color);

        internal static GameObject Panel(Transform parent, string name, float x, float z, float width, float depth,
            string color, float top)
            => Block(parent, name, new Vector3(x, top - 0.014f, z), new Vector3(width, 0.028f, depth), color);

        internal static GameObject Shape(Transform parent, string name, PrimitiveType type, Vector3 position, Vector3 scale, string color)
        {
            var shape = GameObject.CreatePrimitive(type);
            shape.name = name;
            UnityEngine.Object.DestroyImmediate(shape.GetComponent<Collider>());
            shape.transform.SetParent(parent, false);
            shape.transform.localPosition = position;
            shape.transform.localScale = scale;
            if (_surface == null)
            {
                _surface = new Material(Shader.Find("Universal Render Pipeline/Lit")) { name = "Beach dressing surface" };
                _surface.SetFloat("_Smoothness", 0.18f);
            }
            var renderer = shape.GetComponent<Renderer>();
            if (type == PrimitiveType.Cube && Oc2SurfaceMats.TryApply(renderer, name, scale, color))
                return shape;
            renderer.sharedMaterial = _surface;
            var tint = new MaterialPropertyBlock();
            tint.SetColor(BaseColor, Oc2Palette.Hex(color));
            renderer.SetPropertyBlock(tint);
            return shape;
        }
    }
}
