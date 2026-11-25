# Attribution Notice — Bistro Stool (`BistroStool.fbx`)

- **Source File**: `seating-stool_meshy6lite.glb` (MD5 `3b56335aac4dfc983f4e43246eb4f4a7`, `9,937,852` bytes)
- **Generator**: Generated with Meshy 6 Lite (free tier, 2026-11-24)
- **License**: **CC BY 4.0** (Creative Commons Attribution 4.0 International — https://creativecommons.org/licenses/by/4.0/)
- **Modifications Made in Unity Pipeline (`Tools/fix_meshy_stool_qc.py`)**:
  - Normalized height:diameter aspect ratio from `1.036` to `0.542` (`~0.48m` diameter × `~0.26m` height).
  - Decimated mesh from `146,970` triangles to `~5,800` game-ready triangles while preserving UVs and extracted wood-frame PBR maps (`StoolFrame_BaseMap.png`, `StoolFrame_Normal.png`).
  - Assigned upper seat cushion polygons (`z >= 72%` height) to a separate `StoolCushion` material slot for per-seat cushion color tinting.
