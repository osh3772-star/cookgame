#!/usr/bin/env python3
"""
Generate high-DPI, analytically anti-aliased (SDF) Overcooked! 2 storybook wood,
stitched parchment, and glossy 3D beveled button 9-slice UI sprites for the World Map
Explore HUD using pure NumPy + stdlib PNG encoding (zero external deps).

Output directory:
  unity/Overcooked2URP/Assets/Resources/Sprites/WorldMapHud/
"""
import math
import struct
import zlib
from pathlib import Path
import numpy as np

OUT_DIR = (
    Path(__file__).resolve().parents[1]
    / "Assets"
    / "Resources"
    / "Sprites"
    / "WorldMapHud"
)
OUT_DIR.mkdir(parents=True, exist_ok=True)


def write_png_rgba(path: Path, rgba: np.ndarray) -> None:
    """Writes an (H, W, 4) uint8 RGBA array to a PNG file."""
    h, w, c = rgba.shape
    assert c == 4 and rgba.dtype == np.uint8
    raw = b"".join(b"\x00" + rgba[y].tobytes() for y in range(h))

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)


def make_grid(w: int, h: int):
    x = np.arange(w, dtype=np.float32)[None, :] + 0.5
    y = np.arange(h, dtype=np.float32)[:, None] + 0.5
    return x, y


def sdf_rrect(x, y, x0, y0, x1, y1, r):
    """Exact signed distance to a rounded rectangle (negative inside, positive outside)."""
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y0 + y1)
    hx = max(0.0, 0.5 * (x1 - x0) - r)
    hy = max(0.0, 0.5 * (y1 - y0) - r)
    qx = np.abs(x - cx) - hx
    qy = np.abs(y - cy) - hy
    outside = np.hypot(np.maximum(qx, 0.0), np.maximum(qy, 0.0))
    inside = np.minimum(np.maximum(qx, qy), 0.0)
    return outside + inside - r


def smoothstep(edge0, edge1, val):
    t = np.clip((val - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def fill_alpha(d, aa=0.75):
    """Anti-aliased interior coverage from SDF distance."""
    return 1.0 - smoothstep(-aa, aa, d)


def stroke_alpha(d, half_w, aa=0.75):
    """Anti-aliased stroke centered on d == 0."""
    return 1.0 - smoothstep(half_w - aa, half_w + aa, np.abs(d))


def over(dst: np.ndarray, src_rgb, src_a) -> np.ndarray:
    """Standard Porter-Duff alpha-over compositing in float32 [0..1]."""
    a_s = np.clip(src_a, 0.0, 1.0)[..., None]
    a_d = dst[..., 3:4]
    out_a = a_s + a_d * (1.0 - a_s)
    safe_a = np.maximum(out_a, 1e-6)
    rgb_s = src_rgb if np.ndim(src_rgb) == 3 else np.broadcast_to(np.asarray(src_rgb, dtype=np.float32), dst[..., :3].shape)
    out_rgb = (rgb_s * a_s + dst[..., :3] * a_d * (1.0 - a_s)) / safe_a
    out = np.empty_like(dst)
    out[..., :3] = out_rgb
    out[..., 3:4] = out_a
    return out


def vgrad(h, w, y, y0, y1, top_rgb, bot_rgb):
    t = np.clip((y - y0) / max(1.0, (y1 - y0)), 0.0, 1.0)[..., None]
    c0 = np.asarray(top_rgb, dtype=np.float32) / 255.0
    c1 = np.asarray(bot_rgb, dtype=np.float32) / 255.0
    return np.broadcast_to(c0 + (c1 - c0) * t, (h, w, 3)).copy()


def wood_mod(rgb, x, y, strength=0.045, phase=0.0):
    g = (
        np.sin(y * 0.42 + np.sin(x * 0.032 + phase) * 1.1) * 0.55
        + np.sin(y * 0.95 + np.cos(x * 0.055 + 1.4 + phase) * 0.7) * 0.30
        + np.sin(y * 0.16 + phase) * 0.25
    )
    return np.clip(rgb + g[..., None] * strength, 0.0, 1.0)


def paper_mod(rgb, x, y, seed=17):
    rng = np.random.default_rng(seed)
    h, w, _ = rgb.shape
    n = rng.normal(0.0, 0.011, size=(h, w, 1)).astype(np.float32)
    # Soft warm horizontal parchment fiber wave
    wave = (np.sin(y * 0.22 + np.sin(x * 0.04) * 0.6) * 0.008)[..., None]
    out = rgb + n + wave
    return np.clip(out, 0.0, 1.0)


def draw_rivet(canvas, x, y, cx, cy, r):
    dist = np.hypot(x - cx, y - cy)
    # Dark recessed bezel shadow
    sh_d = np.hypot(x - cx, y - (cy + 1.0))
    canvas = over(canvas, (46 / 255, 24 / 255, 11 / 255), fill_alpha(sh_d - (r + 1.2)) * 0.85)
    # Brushed gold dome
    t = np.clip((y - (cy - r)) / (2.0 * r), 0.0, 1.0)
    c_top = np.array([252, 218, 126], dtype=np.float32) / 255.0
    c_bot = np.array([180, 118, 34], dtype=np.float32) / 255.0
    dome_rgb = c_top + (c_bot - c_top) * t[..., None]
    canvas = over(canvas, dome_rgb, fill_alpha(dist - r))
    # Specular dot
    sp_d = np.hypot(x - (cx - r * 0.30), y - (cy - r * 0.30))
    canvas = over(canvas, (1.0, 0.98, 0.88), fill_alpha(sp_d - r * 0.36) * 0.92)
    return canvas


def drop_shadow(canvas, d_box, blur=6.5, alpha=0.52, color=(28 / 255, 12 / 255, 5 / 255)):
    # Smooth SDF shadow falloff
    s_a = (1.0 - smoothstep(-1.0, blur, d_box)) * alpha
    return over(canvas, color, s_a)


def save_canvas(canvas: np.ndarray, filename: str) -> None:
    rgba = np.clip(np.round(canvas * 255.0), 0, 255).astype(np.uint8)
    path = OUT_DIR / filename
    write_png_rgba(path, rgba)
    h, w, _ = rgba.shape
    print(f"Wrote {filename:26s} {w}x{h} ({path.stat().st_size:,} bytes)")


def build_wood_topbar():
    """Carved warm walnut-oak bar for TopNavBar (256x96, 9-slice border 34,22,34,24)."""
    w, h = 256, 96
    x, y = make_grid(w, h)
    x0, y0, x1, y1, r = 6.0, 4.0, w - 6.0, h - 9.0, 17.0
    canvas = np.zeros((h, w, 4), dtype=np.float32)

    d_sh = sdf_rrect(x, y - 4.0, x0, y0, x1, y1, r)
    canvas = drop_shadow(canvas, d_sh, blur=6.5, alpha=0.55)

    d_outer = sdf_rrect(x, y, x0, y0, x1, y1, r)
    rim_rgb = vgrad(h, w, y, y0, y1, (148, 94, 48), (74, 41, 20))
    rim_rgb = wood_mod(rim_rgb, x, y, 0.035, 0.3)
    canvas = over(canvas, rim_rgb, fill_alpha(d_outer))
    # Dark espresso edge outline
    canvas = over(canvas, (46 / 255, 24 / 255, 11 / 255), stroke_alpha(d_outer + 1.0, 1.2))
    # Brushed gold inset pinstripe
    canvas = over(canvas, (238 / 255, 190 / 255, 96 / 255), stroke_alpha(d_outer + 3.0, 1.0) * 0.85)

    # Recessed main walnut plank
    d_inner = sdf_rrect(x, y, x0 + 5.5, y0 + 5.5, x1 - 5.5, y1 - 6.0, r - 4.5)
    plank_rgb = vgrad(h, w, y, y0 + 5.5, y1 - 6.0, (96, 58, 33), (62, 36, 20))
    plank_rgb = wood_mod(plank_rgb, x, y, 0.042, 1.7)
    canvas = over(canvas, plank_rgb, fill_alpha(d_inner))
    # Soft top warm highlight inside plank
    d_sheen = sdf_rrect(x, y, x0 + 9.0, y0 + 7.5, x1 - 9.0, y0 + 18.0, 5.0)
    sheen_t = np.clip(1.0 - (y - (y0 + 7.5)) / 10.5, 0.0, 1.0)
    canvas = over(canvas, (1.0, 0.88, 0.68), fill_alpha(d_sheen) * sheen_t * 0.18)
    canvas = over(canvas, (38 / 255, 20 / 255, 10 / 255), stroke_alpha(d_inner + 0.5, 0.9) * 0.8)

    for rx, ry in ((x0 + 14, y0 + 14), (x1 - 14, y0 + 14), (x0 + 14, y1 - 14), (x1 - 14, y1 - 14)):
        canvas = draw_rivet(canvas, x, y, rx, ry, 3.6)

    save_canvas(canvas, "wm_wood_topbar.png")


def build_parchment_card():
    """Hero storybook wood-framed stitched cream parchment card for StageEntryCard (280x192, border 42,36,42,40)."""
    w, h = 280, 192
    x, y = make_grid(w, h)
    x0, y0, x1, y1, r = 8.0, 5.0, w - 8.0, h - 12.0, 22.0
    canvas = np.zeros((h, w, 4), dtype=np.float32)

    d_sh = sdf_rrect(x, y - 6.0, x0, y0, x1, y1, r)
    canvas = drop_shadow(canvas, d_sh, blur=8.5, alpha=0.60)

    # Carved mahogany-oak outer wooden frame
    d_outer = sdf_rrect(x, y, x0, y0, x1, y1, r)
    frame_rgb = vgrad(h, w, y, y0, y1, (172, 110, 54), (98, 56, 26))
    frame_rgb = wood_mod(frame_rgb, x, y, 0.045, 2.2)
    canvas = over(canvas, frame_rgb, fill_alpha(d_outer))
    canvas = over(canvas, (58 / 255, 30 / 255, 13 / 255), stroke_alpha(d_outer + 1.0, 1.4))
    # Warm gold top-bevel trim on wooden frame
    canvas = over(canvas, (250 / 255, 208 / 255, 120 / 255), stroke_alpha(d_outer + 3.2, 1.1) * 0.78)

    # Dark carved inner wood lip
    d_groove = sdf_rrect(x, y, x0 + 10.0, y0 + 9.0, x1 - 10.0, y1 - 11.0, r - 8.0)
    groove_rgb = vgrad(h, w, y, y0 + 9.0, y1 - 11.0, (70, 38, 18), (126, 78, 38))
    canvas = over(canvas, groove_rgb, fill_alpha(d_groove))

    # Sunlit cream recipe parchment interior
    d_paper = sdf_rrect(x, y, x0 + 13.0, y0 + 12.0, x1 - 13.0, y1 - 14.0, r - 10.0)
    parch_rgb = vgrad(h, w, y, y0 + 12.0, y1 - 14.0, (255, 251, 238), (243, 227, 194))
    parch_rgb = paper_mod(parch_rgb, x, y, seed=37)
    canvas = over(canvas, parch_rgb, fill_alpha(d_paper))

    # Crisp parchment edge & warm inner decorative frame line
    canvas = over(canvas, (206 / 255, 168 / 255, 112 / 255), stroke_alpha(d_paper + 0.8, 0.9) * 0.85)
    d_stitch = sdf_rrect(x, y, x0 + 18.5, y0 + 17.5, x1 - 18.5, y1 - 19.5, r - 13.5)
    # Dashed stitch effect along perimeter using periodic angle/position
    dash = ((np.floor((x + y) / 5.5).astype(np.int32) & 1) == 0).astype(np.float32)
    canvas = over(canvas, (200 / 255, 158 / 255, 100 / 255), stroke_alpha(d_stitch, 0.75) * (0.35 + 0.40 * dash))

    # 4 corner brass rivets on wooden frame
    for rx, ry in ((x0 + 17, y0 + 16), (x1 - 17, y0 + 16), (x0 + 17, y1 - 18), (x1 - 17, y1 - 18)):
        canvas = draw_rivet(canvas, x, y, rx, ry, 4.0)

    save_canvas(canvas, "wm_parchment_card.png")


def build_wood_tray():
    """Carved warm oak tray for ChefRosterCard, DriveHintPill & QuickStageStrips (200x112, border 30,22,30,24)."""
    w, h = 200, 112
    x, y = make_grid(w, h)
    x0, y0, x1, y1, r = 6.0, 4.0, w - 6.0, h - 8.0, 17.0
    canvas = np.zeros((h, w, 4), dtype=np.float32)

    d_sh = sdf_rrect(x, y - 4.0, x0, y0, x1, y1, r)
    canvas = drop_shadow(canvas, d_sh, blur=6.0, alpha=0.55)

    d_outer = sdf_rrect(x, y, x0, y0, x1, y1, r)
    rim_rgb = vgrad(h, w, y, y0, y1, (162, 104, 52), (88, 50, 24))
    rim_rgb = wood_mod(rim_rgb, x, y, 0.038, 0.9)
    canvas = over(canvas, rim_rgb, fill_alpha(d_outer))
    canvas = over(canvas, (52 / 255, 27 / 255, 12 / 255), stroke_alpha(d_outer + 0.9, 1.2))
    canvas = over(canvas, (242 / 255, 196 / 255, 108 / 255), stroke_alpha(d_outer + 2.8, 0.9) * 0.75)

    d_inner = sdf_rrect(x, y, x0 + 6.0, y0 + 6.0, x1 - 6.0, y1 - 7.0, r - 5.0)
    tray_rgb = vgrad(h, w, y, y0 + 6.0, y1 - 7.0, (70, 43, 26), (44, 26, 15))
    tray_rgb = wood_mod(tray_rgb, x, y, 0.032, 3.1)
    canvas = over(canvas, tray_rgb, fill_alpha(d_inner))
    canvas = over(canvas, (30 / 255, 16 / 255, 9 / 255), stroke_alpha(d_inner + 0.5, 0.9) * 0.85)

    save_canvas(canvas, "wm_wood_tray.png")


def build_star_plaque():
    """Brushed-gold rimmed espresso wooden medallion for StarsPill (220x76, border 34,20,34,22)."""
    w, h = 220, 76
    x, y = make_grid(w, h)
    x0, y0, x1, y1, r = 6.0, 4.0, w - 6.0, h - 8.0, 28.0
    canvas = np.zeros((h, w, 4), dtype=np.float32)

    d_sh = sdf_rrect(x, y - 3.5, x0, y0, x1, y1, r)
    canvas = drop_shadow(canvas, d_sh, blur=5.5, alpha=0.56)

    d_outer = sdf_rrect(x, y, x0, y0, x1, y1, r)
    gold_rgb = vgrad(h, w, y, y0, y1, (255, 224, 118), (194, 124, 28))
    canvas = over(canvas, gold_rgb, fill_alpha(d_outer))
    canvas = over(canvas, (94 / 255, 50 / 255, 12 / 255), stroke_alpha(d_outer + 0.9, 1.15))

    d_inner = sdf_rrect(x, y, x0 + 5.0, y0 + 5.0, x1 - 5.0, y1 - 6.0, r - 5.0)
    core_rgb = vgrad(h, w, y, y0 + 5.0, y1 - 6.0, (92, 54, 29), (50, 28, 14))
    core_rgb = wood_mod(core_rgb, x, y, 0.025, 0.5)
    canvas = over(canvas, core_rgb, fill_alpha(d_inner))

    d_sheen = sdf_rrect(x, y, x0 + 12.0, y0 + 8.0, x1 - 12.0, y0 + 21.0, 7.0)
    sheen_t = np.clip(1.0 - (y - (y0 + 8.0)) / 13.0, 0.0, 1.0)
    canvas = over(canvas, (1.0, 0.92, 0.72), fill_alpha(d_sheen) * sheen_t * 0.20)
    canvas = over(canvas, (38 / 255, 20 / 255, 9 / 255), stroke_alpha(d_inner + 0.5, 0.85) * 0.8)

    save_canvas(canvas, "wm_star_plaque.png")


def build_glossy_button(filename, top_rgb, bot_rgb, lip_rgb, rim_rgb=(255, 248, 232), outline_rgb=(48, 26, 12), gloss_alpha=0.45, w=160, h=80, pressed=False):
    """Tactile 3D Overcooked! 2 glossy pill button with thick cream border, specular sheen & 3D lip."""
    x, y = make_grid(w, h)
    pad_top = 6.0 if pressed else 4.0
    pad_bot = 6.0 if pressed else 8.0
    x0, y0, x1, y1, r = 5.0, pad_top, w - 5.0, h - pad_bot, 17.0
    canvas = np.zeros((h, w, 4), dtype=np.float32)

    if not pressed:
        d_sh = sdf_rrect(x, y - 3.5, x0, y0, x1, y1, r)
        canvas = drop_shadow(canvas, d_sh, blur=5.0, alpha=0.50)

    # Thick crisp warm-cream outer rim
    d_outer = sdf_rrect(x, y, x0, y0, x1, y1, r)
    rim_bot = tuple(int(c * 0.88) for c in rim_rgb)
    canvas = over(canvas, vgrad(h, w, y, y0, y1, rim_rgb, rim_bot), fill_alpha(d_outer))
    canvas = over(canvas, tuple(c / 255.0 for c in outline_rgb), stroke_alpha(d_outer + 0.8, 1.15) * 0.92)

    # 3D bottom lip inside cream border
    bx0, by0, bx1, by1, br = x0 + 4.0, y0 + 4.0, x1 - 4.0, y1 - 4.0, r - 3.5
    d_lip = sdf_rrect(x, y, bx0, by0, bx1, by1, br)
    lip_dark = tuple(max(0, int(c * 0.78)) for c in lip_rgb)
    canvas = over(canvas, vgrad(h, w, y, by0, by1, lip_rgb, lip_dark), fill_alpha(d_lip))

    # Raised top face (leaves bottom 3D lip visible)
    lip_h = 2.0 if pressed else 5.5
    fy1 = by1 - lip_h
    d_face = sdf_rrect(x, y, bx0, by0, bx1, fy1, br)
    canvas = over(canvas, vgrad(h, w, y, by0, fy1, top_rgb, bot_rgb), fill_alpha(d_face))

    # Candy-gloss specular sheen on top half
    fh = fy1 - by0
    gx0, gy0, gx1, gy1 = bx0 + 6.0, by0 + 2.5, bx1 - 6.0, by0 + fh * 0.48
    d_gloss = sdf_rrect(x, y, gx0, gy0, gx1, gy1, max(4.0, br - 5.0))
    gt = np.clip(1.0 - (y - gy0) / max(1.0, (gy1 - gy0)), 0.0, 1.0)
    canvas = over(canvas, (1.0, 1.0, 1.0), fill_alpha(d_gloss) * (0.12 + 0.88 * gt) * gloss_alpha)

    # Crisp subtle top inner highlight line
    canvas = over(canvas, (1.0, 1.0, 1.0), stroke_alpha(d_face + 0.6, 0.7) * 0.28)

    save_canvas(canvas, filename)


def build_badge_ribbon():
    """White-tintable glossy pill ribbon badge for StageKindBadge (160x52, border 22,12,22,14)."""
    w, h = 160, 52
    x, y = make_grid(w, h)
    x0, y0, x1, y1, r = 4.0, 3.0, w - 4.0, h - 6.0, 20.0
    canvas = np.zeros((h, w, 4), dtype=np.float32)

    d_sh = sdf_rrect(x, y - 2.5, x0, y0, x1, y1, r)
    canvas = drop_shadow(canvas, d_sh, blur=4.0, alpha=0.38, color=(0.0, 0.0, 0.0))

    d_outer = sdf_rrect(x, y, x0, y0, x1, y1, r)
    # Neutral bright white-to-light-cool body so Unity Image.color tints richly
    canvas = over(canvas, vgrad(h, w, y, y0, y1, (255, 255, 255), (212, 218, 224)), fill_alpha(d_outer))

    # Top gloss sheen
    d_gl = sdf_rrect(x, y, x0 + 7.0, y0 + 2.5, x1 - 7.0, y0 + 18.0, 11.0)
    gt = np.clip(1.0 - (y - (y0 + 2.5)) / 15.5, 0.0, 1.0)
    canvas = over(canvas, (1.0, 1.0, 1.0), fill_alpha(d_gl) * gt * 0.42)

    # Crisp white outer edge + subtle dark inner rim
    canvas = over(canvas, (1.0, 1.0, 1.0), stroke_alpha(d_outer + 0.9, 1.1) * 0.85)
    canvas = over(canvas, (0.0, 0.0, 0.0), stroke_alpha(d_outer + 2.2, 0.7) * 0.20)

    save_canvas(canvas, "wm_badge_ribbon.png")


def build_accent_pill():
    """Small crisp white-tintable rounded bar/tag for 1P/2P pills and stage card world stripe (48x48, border 12,12,12,12)."""
    w, h = 48, 48
    x, y = make_grid(w, h)
    d = sdf_rrect(x, y, 2.0, 2.0, w - 2.0, h - 2.0, 10.0)
    canvas = np.zeros((h, w, 4), dtype=np.float32)
    canvas = over(canvas, vgrad(h, w, y, 2.0, h - 2.0, (255, 255, 255), (235, 238, 242)), fill_alpha(d))
    save_canvas(canvas, "wm_accent_pill.png")


def main():
    print(f"Generating SDF anti-aliased World Map HUD sprites into {OUT_DIR} ...")
    build_wood_topbar()
    build_parchment_card()
    build_wood_tray()
    build_star_plaque()
    build_badge_ribbon()
    build_accent_pill()

    # World Tabs (220x74, border 28,18,28,20)
    build_glossy_button(
        "wm_tab_idle.png",
        top_rgb=(92, 66, 48),
        bot_rgb=(58, 40, 28),
        lip_rgb=(36, 22, 14),
        rim_rgb=(194, 154, 106),
        outline_rgb=(42, 24, 13),
        gloss_alpha=0.22,
        w=220,
        h=74,
    )
    build_glossy_button(
        "wm_tab_active.png",
        top_rgb=(255, 198, 64),
        bot_rgb=(234, 124, 20),
        lip_rgb=(172, 76, 10),
        rim_rgb=(255, 249, 228),
        outline_rgb=(108, 46, 8),
        gloss_alpha=0.50,
        w=220,
        h=74,
    )
    build_glossy_button(
        "wm_tab_pressed.png",
        top_rgb=(228, 136, 26),
        bot_rgb=(186, 92, 14),
        lip_rgb=(132, 56, 8),
        rim_rgb=(248, 232, 196),
        outline_rgb=(96, 40, 8),
        gloss_alpha=0.28,
        w=220,
        h=74,
        pressed=True,
    )

    # Glossy 3D Buttons (160x80, border 26,20,26,24)
    build_glossy_button(
        "wm_btn_emerald.png",
        top_rgb=(66, 214, 110),
        bot_rgb=(26, 158, 70),
        lip_rgb=(16, 106, 46),
        rim_rgb=(255, 249, 232),
        outline_rgb=(18, 70, 32),
        gloss_alpha=0.48,
    )
    build_glossy_button(
        "wm_btn_blue.png",
        top_rgb=(56, 158, 252),
        bot_rgb=(22, 102, 214),
        lip_rgb=(14, 66, 156),
        rim_rgb=(255, 249, 232),
        outline_rgb=(14, 42, 98),
        gloss_alpha=0.46,
    )
    build_glossy_button(
        "wm_btn_coral.png",
        top_rgb=(252, 98, 82),
        bot_rgb=(212, 46, 42),
        lip_rgb=(146, 24, 24),
        rim_rgb=(255, 249, 232),
        outline_rgb=(94, 16, 18),
        gloss_alpha=0.46,
    )
    build_glossy_button(
        "wm_btn_slate.png",
        top_rgb=(108, 80, 58),
        bot_rgb=(68, 48, 34),
        lip_rgb=(42, 28, 18),
        rim_rgb=(238, 210, 160),
        outline_rgb=(44, 26, 14),
        gloss_alpha=0.28,
    )
    build_glossy_button(
        "wm_btn_disabled.png",
        top_rgb=(146, 142, 136),
        bot_rgb=(108, 104, 98),
        lip_rgb=(76, 72, 68),
        rim_rgb=(224, 218, 208),
        outline_rgb=(64, 60, 56),
        gloss_alpha=0.20,
    )
    # Compact beveled slate-wood pill for quick-stage strips (120x48, border 18,12,18,11)
    build_glossy_button(
        "wm_btn_pill_sm.png",
        top_rgb=(110, 82, 60),
        bot_rgb=(70, 50, 36),
        lip_rgb=(44, 30, 19),
        rim_rgb=(234, 206, 158),
        outline_rgb=(44, 26, 14),
        gloss_alpha=0.26,
        w=120,
        h=48,
    )
    print("Done! All 15 stylized Overcooked 2 World Map HUD sprites generated.")


if __name__ == "__main__":
    main()
