"""Centralized Stylized Miniature Diorama color palette & biome tables (Section 5 & 10).

Calibrated for luminous, joyful Overcooked! 2 / Tiny Glade / Zelda: Link's Awakening visual
richness: sunlit spring greens, warm terracotta & ivory plaster, vibrant turquoise-azure ocean,
rich wood grains, and distinct biome color stories with zero muddy grey-greens or neon clipping.
All hex colors are sRGB; helper `hex_to_linear` converts accurately to Blender scene-linear RGBA.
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


# Master Palette (sRGB hex, anchored to Section 5 spec + joyous miniature diorama harmony)
PALETTE_HEX = {
    # Core Grassland / Home Valley (Section 5 anchors — lush sunlit spring meadow!)
    "grass_base": "#7CC052",
    "grass_sunlit": "#B2DD6E",
    "grass_meadow": "#5CA446",
    "foliage_dark": "#2F6B3E",
    "foliage_mid": "#4E9A48",
    "foliage_bright": "#88CF52",
    "foliage_warm": "#C2D84E",
    "foliage_autumn": "#E68A3E",
    "foliage_gold": "#F0B942",
    "blossom_pink": "#FCAEC8",
    "blossom_deep": "#E2729C",
    "soil_cliff": "#C4915C",
    "soil_deep": "#8A5E3B",
    "cliff_strata_light": "#D9AE7C",
    "cliff_strata_dark": "#7A5236",
    "rock_warm": "#998F82",
    "rock_cool": "#748292",
    "rock_moss": "#5E914C",

    # Architecture (Cozy Storybook / Tiny Glade / Link's Awakening)
    "wall_cream": "#F8E8C8",
    "wall_plaster_warm": "#F5E4C3",
    "wall_coral": "#E5775B",
    "wall_sage": "#96BD95",
    "wall_sky": "#99C9E4",
    "wall_ochre": "#EEBE68",
    "wall_lavender": "#D8CCF0",
    "roof_terracotta": "#D46442",
    "roof_terracotta_dark": "#A8452C",
    "roof_slate": "#455E78",
    "roof_cobalt": "#326CA4",
    "roof_teal": "#2C8A94",
    "roof_forest": "#3C7F50",
    "roof_plum": "#6F4A92",
    "roof_thatch": "#DEC06E",
    "timber_oak": "#8B5733",
    "timber_dark": "#54341E",
    "timber_warm": "#BD8248",
    "stone_castle": "#DCE1E6",
    "stone_castle_trim": "#F4EFE6",
    "stone_castle_shadow": "#7D8B9B",
    "window_warm_glow": "#FFE292",
    "window_glass": "#3C7092",
    "window_frame": "#FBF2DF",
    "awning_red": "#E2463B",
    "awning_cream": "#FFF6E3",
    "awning_blue": "#328CC8",
    "awning_mint": "#3CB39E",
    "awning_gold": "#F2BD42",
    "brass_gold": "#F2BC46",
    "iron_dark": "#363E4A",
    "banner_royal": "#D83438",

    # Roads & Paths (distinct per biome!)
    "road_asphalt": "#7C868E",
    "road_cobble": "#9A968E",
    "road_curb": "#DDD4C2",
    "road_dash": "#FFF4D8",
    "road_dirt": "#C99A64",
    "road_plank": "#AE7440",
    "road_forest_trail": "#B88B58",
    "road_slate_dark": "#566272",
    "road_sky_stone": "#DCE4F2",

    # Water & Clouds (vibrant luminous turquoise-azure!)
    "water_shallow": "#5BE3E8",
    "water_mid": "#2CA8DC",
    "water_deep": "#1E7CC0",
    "water_foam": "#F4FCFF",
    "cloud_top": "#FCFEFF",
    "cloud_mid": "#E2F0FC",
    "cloud_underside": "#A4C4E2",
    "cloud_gold_rim": "#F0C76B",

    # World 2: Sky & Crystal Mines
    "mine_rock": "#B47548",
    "mine_rock_dark": "#7B4D30",
    "mine_timber": "#7C4C28",
    "crystal_cyan": "#42EAFF",
    "crystal_emerald": "#3EE888",
    "crystal_amethyst": "#BE6CFF",
    "cactus_green": "#5CA04E",

    # World 3: Deep Forest & River
    "forest_grass": "#4D9446",
    "forest_pine_dark": "#265E3F",
    "forest_pine_mid": "#398251",
    "forest_pine_tip": "#67B866",
    "forest_cliff": "#A98052",

    # World 4: Twilight Marsh & Lantern Sushi City
    "marsh_ground": "#4E8B6E",
    "marsh_bog": "#34695A",
    "marsh_cliff": "#6A5C7E",
    "marsh_lantern": "#FFB444",
    "marsh_pagoda_red": "#CE3535",
    "marsh_pagoda_roof": "#33475E",
    "mushroom_cap": "#E24E42",
    "mushroom_glow": "#7CF7DC",
    "bamboo_green": "#6CB452",

    # World 5 / 7: Arcane Highlands & Red Mesa
    "arcane_grass": "#63A852",
    "arcane_purple": "#7E5BB4",
    "arcane_ramp": "#9B74D4",
    "mesa_red": "#D06046",
    "mesa_ochre": "#DF8D52",
    "wizard_roof": "#494294",

    # World 6 / 8: Cosmic Observatory & Starlight Plateau
    "cosmos_ground": "#495488",
    "cosmos_plateau": "#B25256",
    "cosmos_dome": "#3C6BA8",
    "cosmos_gold": "#F6C85A",
    "cosmos_glow": "#64DCFF",

    # Beach Archipelago (13 Beach Stages)
    "beach_sand": "#F8E0A2",
    "beach_sand_wet": "#D6B472",
    "beach_coral_pink": "#F27B7B",
    "beach_coral_orange": "#F79B4C",
    "beach_palm_trunk": "#A67646",
    "beach_palm_frond": "#54AE44",
    "beach_palm_hi": "#84CF52",
    "beach_lighthouse_red": "#E24038",
    "beach_lighthouse_white": "#FCF8EE",
    "beach_pier_wood": "#BE8852",
    "beach_boat_teal": "#32B0C6",
    "beach_boat_yellow": "#F8C848",

    # Food Truck (Hero Collectible Vehicle)
    "truck_body_cream": "#FCF5E6",
    "truck_body_red": "#EA4636",
    "truck_accent_yellow": "#FCC038",
    "truck_bumper_chrome": "#E6EDF4",
    "truck_tire_rubber": "#262B32",
    "truck_rim_silver": "#DCE4EC",
    "truck_glass": "#4EA0CC",
    "truck_interior": "#28323D",
    "truck_headlight": "#FFF4BC",
    "truck_taillight": "#F0362C",
    "truck_copper_pot": "#E27D42",
    "truck_pontoon_vermilion": "#F04D34",
    "truck_pontoon_stripe": "#FFF0CE",
}


# PBR roughness / metallic presets for tactile collectible miniature look
MATERIAL_PRESETS = {
    "grass":      {"roughness": 0.86, "metallic": 0.00},
    "foliage":    {"roughness": 0.76, "metallic": 0.00},
    "soil":       {"roughness": 0.88, "metallic": 0.00},
    "rock":       {"roughness": 0.80, "metallic": 0.00},
    "plaster":    {"roughness": 0.74, "metallic": 0.00},
    "roof_tile":  {"roughness": 0.64, "metallic": 0.00},
    "roof_metal": {"roughness": 0.36, "metallic": 0.42},
    "timber":     {"roughness": 0.72, "metallic": 0.00},
    "road":       {"roughness": 0.78, "metallic": 0.00},
    "sand":       {"roughness": 0.84, "metallic": 0.00},
    "cloud":      {"roughness": 0.90, "metallic": 0.00},
    "water":      {"roughness": 0.14, "metallic": 0.04},
    "glass":      {"roughness": 0.10, "metallic": 0.12},
    "paint":      {"roughness": 0.28, "metallic": 0.06},
    "chrome":     {"roughness": 0.18, "metallic": 0.92},
    "brass":      {"roughness": 0.26, "metallic": 0.86},
    "rubber":     {"roughness": 0.84, "metallic": 0.00},
    "crystal":    {"roughness": 0.16, "metallic": 0.08},
    "fabric":     {"roughness": 0.84, "metallic": 0.00},
}
