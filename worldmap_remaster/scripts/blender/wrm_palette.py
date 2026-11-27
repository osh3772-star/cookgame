"""Centralized Stylized Miniature Diorama color palette & biome tables (Section 5 & 10).

All hex colors are sRGB; helper `srgb_to_linear` converts accurately to Blender scene-linear RGBA.
No neon grass, no oversaturated flat primaries, no crushed black shadows.
"""

def hex_to_srgb(h: str):
    h = h.lstrip("#")
    return (
        int(h[0:2], 16) / 255.0,
        int(h[2:4], 16) / 255.0,
        int(h[4:6], 16) / 255.0,
    )


def _s2l(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear(h: str, alpha: float = 1.0):
    r, g, b = hex_to_srgb(h)
    return (_s2l(r), _s2l(g), _s2l(b), alpha)


# Master Palette (sRGB hex, anchored to Section 5 spec + biome harmony)
PALETTE_HEX = {
    # Core Grassland / Home Valley (Section 5 anchors)
    "grass_base": "#83B95E",
    "grass_sunlit": "#B0D47C",
    "grass_meadow": "#6EA752",
    "foliage_dark": "#426D47",
    "foliage_mid": "#5D9450",
    "foliage_bright": "#8CC462",
    "foliage_warm": "#B4C95A",
    "blossom_pink": "#F0A6BD",
    "blossom_deep": "#D6779B",
    "soil_cliff": "#B68C60",
    "soil_deep": "#8A6342",
    "cliff_strata_light": "#CFA97E",
    "cliff_strata_dark": "#7B5B40",
    "rock_warm": "#8E877E",
    "rock_cool": "#6F7882",
    "rock_moss": "#668955",

    # Architecture (Cozy Storybook / Tiny Glade / Link's Awakening)
    "wall_cream": "#F2DDB5",
    "wall_plaster_warm": "#EFE1C6",
    "wall_coral": "#DE7A61",
    "wall_sage": "#9BB89D",
    "wall_sky": "#9FC6DC",
    "wall_ochre": "#E4B86E",
    "roof_terracotta": "#C66A4B",
    "roof_terracotta_dark": "#9E4C34",
    "roof_slate": "#4B6175",
    "roof_cobalt": "#3D6A96",
    "roof_teal": "#3A848E",
    "roof_forest": "#447A53",
    "roof_plum": "#6D4F85",
    "roof_thatch": "#D4AE62",
    "timber_oak": "#8B5E3C",
    "timber_dark": "#5A3C26",
    "timber_warm": "#B57D4C",
    "stone_castle": "#C8CFD6",
    "stone_castle_trim": "#E2E6EA",
    "stone_castle_shadow": "#7D8996",
    "window_warm_glow": "#FFE099",
    "window_glass": "#4B738A",
    "window_frame": "#F5EAD4",
    "awning_red": "#D94D43",
    "awning_cream": "#FBF3E0",
    "awning_blue": "#3B88B8",
    "awning_mint": "#4BA898",
    "brass_gold": "#E6B44C",
    "iron_dark": "#3E4650",
    "banner_royal": "#C93B3B",

    # Roads & Paths
    "road_asphalt": "#65727A",
    "road_cobble": "#8A8B8E",
    "road_curb": "#C5BEB0",
    "road_dash": "#F2E7CA",
    "road_dirt": "#BD9466",
    "road_plank": "#A67346",

    # Water & Clouds
    "water_shallow": "#55B9C8",
    "water_mid": "#3494B4",
    "water_deep": "#216A91",
    "water_foam": "#EDF9FB",
    "cloud_top": "#F9FBFE",
    "cloud_mid": "#DCEAF5",
    "cloud_underside": "#9EBDD6",
    "cloud_gold_rim": "#E6C17A",

    # World 2: Sky & Crystal Mines
    "mine_rock": "#9B6D4B",
    "mine_rock_dark": "#6B4A34",
    "mine_timber": "#7A4F30",
    "crystal_cyan": "#4EE3F5",
    "crystal_emerald": "#4CE08A",
    "crystal_amethyst": "#B46CF5",

    # World 3: Deep Forest & River
    "forest_grass": "#588E49",
    "forest_pine_dark": "#2F5841",
    "forest_pine_mid": "#417351",
    "forest_pine_tip": "#5E9664",
    "forest_cliff": "#9D7B52",

    # World 4: Twilight Marsh & Lantern City
    "marsh_ground": "#5A7D68",
    "marsh_bog": "#3D5E57",
    "marsh_cliff": "#675776",
    "marsh_lantern": "#FFB44C",
    "marsh_pagoda_red": "#B83B3B",
    "marsh_pagoda_roof": "#3B4A5E",
    "mushroom_cap": "#D85A4A",
    "mushroom_glow": "#8CF0D4",

    # World 5 / 7: Arcane Highlands & Red Mesa
    "arcane_grass": "#6E9E58",
    "arcane_purple": "#7C5DA8",
    "arcane_ramp": "#9874C8",
    "mesa_red": "#C46348",
    "mesa_ochre": "#D48858",
    "wizard_roof": "#494787",

    # World 6 / 8: Cosmic Observatory & Starlight Plateau
    "cosmos_ground": "#505A88",
    "cosmos_plateau": "#A85652",
    "cosmos_dome": "#4A6E9E",
    "cosmos_gold": "#F0C15A",
    "cosmos_glow": "#74D4FF",

    # Beach Archipelago (13 Beach Stages)
    "beach_sand": "#F1D89F",
    "beach_sand_wet": "#CFAF74",
    "beach_coral_pink": "#EB7B78",
    "beach_coral_orange": "#F09952",
    "beach_palm_trunk": "#9E744B",
    "beach_palm_frond": "#5CA44A",
    "beach_lighthouse_red": "#D9463E",
    "beach_lighthouse_white": "#FAF6EC",
    "beach_pier_wood": "#B88554",
    "beach_boat_teal": "#3AA2B8",
    "beach_boat_yellow": "#F2C14E",

    # Food Truck (Hero Vehicle)
    "truck_body_cream": "#F8F1E1",
    "truck_body_red": "#E34A3B",
    "truck_accent_yellow": "#F7B538",
    "truck_bumper_chrome": "#DCE3EA",
    "truck_tire_rubber": "#2A2F36",
    "truck_rim_silver": "#D4DCE3",
    "truck_glass": "#5B95B8",
    "truck_headlight": "#FFF2B2",
    "truck_taillight": "#E83A30",
    "truck_copper_pot": "#D97C46",
    "truck_pontoon_vermilion": "#EA5238",
    "truck_pontoon_stripe": "#F9E9C6",
}


# PBR roughness / metallic presets for stylized tactile miniature look
MATERIAL_PRESETS = {
    "grass":      {"roughness": 0.86, "metallic": 0.00},
    "foliage":    {"roughness": 0.78, "metallic": 0.00},
    "soil":       {"roughness": 0.88, "metallic": 0.00},
    "rock":       {"roughness": 0.82, "metallic": 0.00},
    "plaster":    {"roughness": 0.76, "metallic": 0.00},
    "roof_tile":  {"roughness": 0.68, "metallic": 0.00},
    "roof_metal": {"roughness": 0.42, "metallic": 0.35},
    "timber":     {"roughness": 0.74, "metallic": 0.00},
    "road":       {"roughness": 0.80, "metallic": 0.00},
    "sand":       {"roughness": 0.85, "metallic": 0.00},
    "cloud":      {"roughness": 0.90, "metallic": 0.00},
    "water":      {"roughness": 0.16, "metallic": 0.05},
    "glass":      {"roughness": 0.18, "metallic": 0.10},
    "paint":      {"roughness": 0.36, "metallic": 0.05},
    "chrome":     {"roughness": 0.24, "metallic": 0.88},
    "brass":      {"roughness": 0.32, "metallic": 0.82},
    "rubber":     {"roughness": 0.84, "metallic": 0.00},
    "crystal":    {"roughness": 0.20, "metallic": 0.05},
    "fabric":     {"roughness": 0.85, "metallic": 0.00},
}
