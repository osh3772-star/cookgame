import type {
  IStory16RuleModule,
  Story16BoxColliderXZ,
  Story16DeliveryScoreEntry,
  Story16FxHookSpec,
  Story16OrderCard,
  Story16PreparedIngredientId,
  Story16RecipeKind,
  Story16StageId,
  Story16StageLayout,
  Story16StationSpec,
  Story16UnmeasuredManifest
} from './story-1-6-types';

/**
 * Directly observed constants from `오버쿡2_본편1-6_검증레퍼런스팩_v03.zip` (`story-1-6-observations.json`).
 */
export const STORY_1_6_OBSERVED = {
  stageCode: 'OC2_STANDALONE_STORY_1_6',
  observedInitialHudRemainingSeconds: 250, // 04:10 (`163232.png`, `solo-ready-04-10.jpg`)
  observedInitialScore: 0,
  timerCountsDownBeforeFirstDelivery: true, // `solo-storyboard-L2-M0.jpg` 20-24s while score stays 0
  saladOrderVariants: [
    ['lettuce'],
    ['lettuce', 'tomato'],
    ['lettuce', 'tomato', 'cucumber']
  ] as readonly (readonly Story16PreparedIngredientId[])[],
  confirmedSushiOrder: ['nori', 'cooked_rice', 'cucumber'] as readonly Story16PreparedIngredientId[]
} as const;

/**
 * Explicit ledger of UNMEASURED mechanics kept null / UNMEASURED per verification guidelines.
 */
export const STORY_1_6_UNMEASURED_MANIFEST: Story16UnmeasuredManifest = {
  initialCountdownTrigger: 'UNMEASURED',
  automaticCrashTriggerSeconds: 'UNMEASURED',
  orderIntervalSeconds: 'UNMEASURED',
  orderRngRule: 'UNMEASURED',
  scoringFormula: 'UNMEASURED',
  tipFormula: 'UNMEASURED',
  penaltyFormula: 'UNMEASURED',
  comboMultiplierRule: 'UNMEASURED',
  fishSushiCardStatus: 'UNMEASURED_NEEDS_DIRECT_CARD_VERIFICATION'
};

export const STORY_1_6_REQUIRED_PROP_ROOT_IDS = [
  'cucumber_whole',
  'cucumber_chopped',
  'nori',
  'rice_raw',
  'cooked_rice',
  'sushi_cucumber',
  'dirty_plate'
] as const;

export const RECIPE_DEFINITIONS: Readonly<
  Record<
    Story16RecipeKind,
    {
      readonly labelKo: string;
      readonly requiredIngredients: readonly Story16PreparedIngredientId[];
      readonly sourceFrameRef: string;
    }
  >
> = {
  salad_lettuce: {
    labelKo: '양상추 샐러드',
    requiredIngredients: ['lettuce'],
    sourceFrameRef: '원본_PS4/163232.png'
  },
  salad_lettuce_tomato: {
    labelKo: '양상추+토마토 샐러드',
    requiredIngredients: ['lettuce', 'tomato'],
    sourceFrameRef: '원본_PS4/163232.png'
  },
  salad_lettuce_tomato_cucumber: {
    labelKo: '양상추+토마토+오이 샐러드',
    requiredIngredients: ['lettuce', 'tomato', 'cucumber'],
    sourceFrameRef: '원본_PS4/163240.png'
  },
  sushi_cucumber: {
    labelKo: '김+익힌 밥+오이 초밥',
    requiredIngredients: ['nori', 'cooked_rice', 'cucumber'],
    sourceFrameRef: '원본_PS4/163254.png · 163303.png'
  }
};

/**
 * Balloon deck station specs (Phase A: `balloon` / `balloon_storm` / `descent`).
 * Matches visible layout in `원본_PS4/163232.png` and storm island shift in `163240.png`:
 * - Top/North: Service pass + purple plate return
 * - Left island: chopping board, plate spot, second chopping board (moves inward in storm)
 * - Right crates: lettuce (top), tomato (mid), cucumber (bottom)
 * - Bottom/South: trash bin, sink, 2 plates, empty counter
 * - Center: balloon burner pit (hazard/obstacle)
 */
export const BALLOON_STATIONS: readonly Story16StationSpec[] = [
  {
    stationId: 'balloon_service_pass',
    stageGroup: 'balloon',
    kind: 'service_pass',
    labelKo: '배식대',
    position: [0.0, 0.8, -3.2],
    workPoint: [0.0, 0.82, -3.2],
    standPointXZ: [0.0, -2.35],
    sourceFrameRef: '원본_PS4/163232.png (top conveyor)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_plate_return',
    stageGroup: 'balloon',
    kind: 'plate_return',
    labelKo: '빈 접시 반납대',
    position: [1.3, 0.8, -3.2],
    workPoint: [1.3, 0.8, -3.2],
    standPointXZ: [1.3, -2.35],
    sourceFrameRef: '원본_PS4/163232.png (purple pad right of pass)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_chop_top',
    stageGroup: 'balloon',
    kind: 'chopping_board',
    labelKo: '도마 L1',
    position: [-2.4, 0.8, -1.5],
    workPoint: [-2.4, 0.84, -1.5],
    standPointXZ: [-1.55, -1.5],
    stormShiftPosition: [-1.1, 0.8, -1.4],
    sourceFrameRef: '원본_PS4/163232.png · 163240.png',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_plate_mid_left',
    stageGroup: 'balloon',
    kind: 'plate_spawn',
    labelKo: '접시 작업대 L2',
    position: [-2.4, 0.8, -0.4],
    workPoint: [-2.4, 0.8, -0.4],
    standPointXZ: [-1.55, -0.4],
    stormShiftPosition: [-1.1, 0.8, -0.3],
    sourceFrameRef: '원본_PS4/163232.png (white plate between boards)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_chop_bottom',
    stageGroup: 'balloon',
    kind: 'chopping_board',
    labelKo: '도마 L3',
    position: [-2.4, 0.8, 0.7],
    workPoint: [-2.4, 0.84, 0.7],
    standPointXZ: [-1.55, 0.7],
    stormShiftPosition: [-1.1, 0.8, 0.8],
    sourceFrameRef: '원본_PS4/163232.png · 163240.png',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_crate_lettuce',
    stageGroup: 'balloon',
    kind: 'crate',
    labelKo: '양상추 상자',
    position: [2.5, 0.8, -1.2],
    workPoint: [2.5, 0.8, -1.2],
    standPointXZ: [1.65, -1.2],
    crateIngredient: 'lettuce_whole',
    sourceFrameRef: '원본_PS4/163232.png (right top green crate)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_crate_tomato',
    stageGroup: 'balloon',
    kind: 'crate',
    labelKo: '토마토 상자',
    position: [2.5, 0.8, -0.2],
    workPoint: [2.5, 0.8, -0.2],
    standPointXZ: [1.65, -0.2],
    crateIngredient: 'tomato_whole',
    sourceFrameRef: '원본_PS4/163232.png (right middle red crate)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_crate_cucumber',
    stageGroup: 'balloon',
    kind: 'crate',
    labelKo: '오이 상자',
    position: [2.5, 0.8, 0.8],
    workPoint: [2.5, 0.8, 0.8],
    standPointXZ: [1.65, 0.8],
    crateIngredient: 'cucumber_whole',
    sourceFrameRef: '원본_PS4/163232.png (right bottom cucumber crate)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_trash',
    stageGroup: 'balloon',
    kind: 'trash',
    labelKo: '쓰레기통',
    position: [-2.4, 0.8, 2.5],
    workPoint: [-2.4, 0.8, 2.5],
    standPointXZ: [-2.4, 1.65],
    sourceFrameRef: '원본_PS4/163232.png (south row far left)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_sink',
    stageGroup: 'balloon',
    kind: 'sink',
    labelKo: '설거지통',
    position: [-1.1, 0.8, 2.5],
    workPoint: [-1.1, 0.8, 2.5],
    standPointXZ: [-1.1, 1.65],
    sourceFrameRef: '원본_PS4/163232.png (south sink)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_plate_south_1',
    stageGroup: 'balloon',
    kind: 'plate_spawn',
    labelKo: '접시 2',
    position: [0.1, 0.8, 2.5],
    workPoint: [0.1, 0.8, 2.5],
    standPointXZ: [0.1, 1.65],
    sourceFrameRef: '원본_PS4/163232.png (south plates)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'balloon_plate_south_2',
    stageGroup: 'balloon',
    kind: 'plate_spawn',
    labelKo: '접시 3',
    position: [1.1, 0.8, 2.5],
    workPoint: [1.1, 0.8, 2.5],
    standPointXZ: [1.1, 1.65],
    sourceFrameRef: '원본_PS4/163232.png (south plates)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  }
];

/**
 * Post-crash Sushi Restaurant station specs (Phase B: `sushi_restaurant_after_crash`, `163303.png`).
 * Preserves central vegetable island + bottom sink/trash, shifts service pass at north,
 * adds right-wall dual cooking pots for rice and dedicated nori/rice ingredient stations.
 */
export const RESTAURANT_STATIONS: readonly Story16StationSpec[] = [
  {
    stationId: 'restaurant_service_pass',
    stageGroup: 'restaurant',
    kind: 'service_pass',
    labelKo: '식당 배식대',
    position: [0.0, 0.8, -3.3],
    workPoint: [0.0, 0.82, -3.3],
    standPointXZ: [0.0, -2.4],
    sourceFrameRef: '원본_PS4/163303.png (top NEGI SUSHI pass)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_plate_return',
    stageGroup: 'restaurant',
    kind: 'plate_return',
    labelKo: '식당 접시 반납대',
    position: [1.2, 0.8, -3.3],
    workPoint: [1.2, 0.8, -3.3],
    standPointXZ: [1.2, -2.4],
    sourceFrameRef: '원본_PS4/163303.png (right of pass)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_plate_north',
    stageGroup: 'restaurant',
    kind: 'plate_spawn',
    labelKo: '식당 접시 1',
    position: [-1.2, 0.8, -3.3],
    workPoint: [-1.2, 0.8, -3.3],
    standPointXZ: [-1.2, -2.4],
    sourceFrameRef: '원본_PS4/163303.png (left of pass)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_chop_center',
    stageGroup: 'restaurant',
    kind: 'chopping_board',
    labelKo: '중앙 도마',
    position: [-1.1, 0.8, -0.3],
    workPoint: [-1.1, 0.84, -0.3],
    standPointXZ: [-1.95, -0.3],
    sourceFrameRef: '원본_PS4/163303.png (center plank chopping station)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_chop_south_1',
    stageGroup: 'restaurant',
    kind: 'chopping_board',
    labelKo: '남쪽 도마 1',
    position: [-0.6, 0.8, 2.7],
    workPoint: [-0.6, 0.84, 2.7],
    standPointXZ: [-0.6, 1.85],
    sourceFrameRef: '원본_PS4/163303.png (bottom row cutting board L)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_chop_south_2',
    stageGroup: 'restaurant',
    kind: 'chopping_board',
    labelKo: '남쪽 도마 2',
    position: [0.6, 0.8, 2.7],
    workPoint: [0.6, 0.84, 2.7],
    standPointXZ: [0.6, 1.85],
    sourceFrameRef: '원본_PS4/163303.png (bottom row cutting board R)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_crate_lettuce',
    stageGroup: 'restaurant',
    kind: 'crate',
    labelKo: '양상추 상자',
    position: [1.0, 0.8, -0.3],
    workPoint: [1.0, 0.8, -0.3],
    standPointXZ: [1.85, -0.3],
    crateIngredient: 'lettuce_whole',
    sourceFrameRef: '원본_PS4/163303.png (inner crate stack top)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_crate_tomato',
    stageGroup: 'restaurant',
    kind: 'crate',
    labelKo: '토마토 상자',
    position: [1.0, 0.8, 0.6],
    workPoint: [1.0, 0.8, 0.6],
    standPointXZ: [1.85, 0.6],
    crateIngredient: 'tomato_whole',
    sourceFrameRef: '원본_PS4/163303.png (inner crate stack mid)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_crate_cucumber',
    stageGroup: 'restaurant',
    kind: 'crate',
    labelKo: '오이 상자',
    position: [1.0, 0.8, 1.5],
    workPoint: [1.0, 0.8, 1.5],
    standPointXZ: [1.85, 1.5],
    crateIngredient: 'cucumber_whole',
    sourceFrameRef: '원본_PS4/163303.png (inner crate stack bottom)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_crate_nori',
    stageGroup: 'restaurant',
    kind: 'crate',
    labelKo: '김(노리) 상자',
    position: [-2.6, 0.8, -1.6],
    workPoint: [-2.6, 0.8, -1.6],
    standPointXZ: [-1.75, -1.6],
    crateIngredient: 'nori',
    sourceFrameRef: '원본_PS4/163303.png (left wall station — exact crate side estimated)',
    placementStatus: 'UNSEEN_BACK_ESTIMATED'
  },
  {
    stationId: 'restaurant_crate_rice',
    stageGroup: 'restaurant',
    kind: 'crate',
    labelKo: '생쌀 상자',
    position: [2.6, 0.8, -1.6],
    workPoint: [2.6, 0.8, -1.6],
    standPointXZ: [1.75, -1.6],
    crateIngredient: 'rice_raw',
    sourceFrameRef: '원본_PS4/163303.png (right-north sushi prep — exact side estimated)',
    placementStatus: 'UNSEEN_BACK_ESTIMATED'
  },
  {
    stationId: 'restaurant_stove_pot_1',
    stageGroup: 'restaurant',
    kind: 'stove_pot',
    labelKo: '밥솥 화구 1',
    position: [3.4, 0.8, 0.2],
    workPoint: [3.4, 0.96, 0.2],
    standPointXZ: [2.55, 0.2],
    fxHookId: 'fx_stove_pot_steam_1',
    sourceFrameRef: '원본_PS4/163303.png (right counter upper pot)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_stove_pot_2',
    stageGroup: 'restaurant',
    kind: 'stove_pot',
    labelKo: '밥솥 화구 2',
    position: [3.4, 0.8, 1.3],
    workPoint: [3.4, 0.96, 1.3],
    standPointXZ: [2.55, 1.3],
    fxHookId: 'fx_stove_pot_steam_2',
    sourceFrameRef: '원본_PS4/163303.png (right counter lower pot)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_plate_south',
    stageGroup: 'restaurant',
    kind: 'plate_spawn',
    labelKo: '식당 접시 2',
    position: [0.0, 0.8, 1.5],
    workPoint: [0.0, 0.8, 1.5],
    standPointXZ: [0.0, 0.65],
    sourceFrameRef: '원본_PS4/163303.png (middle-south counter)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_sink',
    stageGroup: 'restaurant',
    kind: 'sink',
    labelKo: '식당 설거지통',
    position: [-1.4, 0.8, 1.5],
    workPoint: [-1.4, 0.8, 1.5],
    standPointXZ: [-1.4, 0.65],
    sourceFrameRef: '원본_PS4/163303.png (middle-south sink)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  },
  {
    stationId: 'restaurant_trash',
    stageGroup: 'restaurant',
    kind: 'trash',
    labelKo: '식당 쓰레기통',
    position: [-2.4, 0.8, 1.5],
    workPoint: [-2.4, 0.8, 1.5],
    standPointXZ: [-2.4, 0.65],
    sourceFrameRef: '원본_PS4/163303.png (bottom-left trash)',
    placementStatus: 'FRAME_OBSERVED_APPROX_XZ'
  }
];

function computeStageColliders(stations: readonly Story16StationSpec[], stage: Story16StageId): Story16BoxColliderXZ[] {
  const half = 0.45;
  const boxes: Story16BoxColliderXZ[] = stations.map((s) => {
    const pos =
      stage === 'balloon_storm' && s.stormShiftPosition ? s.stormShiftPosition : s.position;
    return {
      id: `col_${s.stationId}`,
      minX: pos[0] - half,
      maxX: pos[0] + half,
      minZ: pos[2] - half,
      maxZ: pos[2] + half
    };
  });
  if (stage !== 'sushi_restaurant_after_crash') {
    boxes.push({
      id: 'col_balloon_burner_center',
      minX: -0.45,
      maxX: 0.45,
      minZ: -0.45,
      maxZ: 0.45
    });
  }
  return boxes;
}

export const STORY_1_6_FX_HOOKS: Readonly<Record<Story16StageId, readonly Story16FxHookSpec[]>> = {
  balloon: [
    {
      fxHookId: 'fx_balloon_burner_fire',
      stage: 'balloon',
      kind: 'burner_flame',
      anchorPosition: [0, 0.85, 0],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163232.png (center burner)'
    }
  ],
  balloon_storm: [
    {
      fxHookId: 'fx_balloon_burner_fire',
      stage: 'balloon_storm',
      kind: 'burner_flame',
      anchorPosition: [0, 0.85, 0],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163240.png'
    },
    {
      fxHookId: 'fx_storm_corner_fire_nw',
      stage: 'balloon_storm',
      kind: 'storm_fire',
      anchorPosition: [-3.2, 0.9, -3.2],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163240.png'
    },
    {
      fxHookId: 'fx_storm_corner_fire_ne',
      stage: 'balloon_storm',
      kind: 'storm_fire',
      anchorPosition: [3.2, 0.9, -3.2],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163240.png'
    }
  ],
  descent: [
    {
      fxHookId: 'fx_descent_envelope_fire',
      stage: 'descent',
      kind: 'descent_cloud_and_fire',
      anchorPosition: [0, 1.4, 0],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163254.png'
    }
  ],
  sushi_restaurant_after_crash: [
    {
      fxHookId: 'fx_stove_pot_steam_1',
      stage: 'sushi_restaurant_after_crash',
      kind: 'pot_steam',
      anchorPosition: [3.4, 1.08, 0.2],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163303.png'
    },
    {
      fxHookId: 'fx_stove_pot_steam_2',
      stage: 'sushi_restaurant_after_crash',
      kind: 'pot_steam',
      anchorPosition: [3.4, 1.08, 1.3],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163303.png'
    },
    {
      fxHookId: 'fx_restaurant_crash_fire',
      stage: 'sushi_restaurant_after_crash',
      kind: 'crash_floor_fire',
      anchorPosition: [-2.6, 0.25, 0.4],
      ownerExpected: 'Astra M',
      sourceFrameRef: '원본_PS4/163303.png'
    }
  ]
};

export function getStageLayout(stage: Story16StageId): Story16StageLayout {
  if (stage === 'sushi_restaurant_after_crash') {
    return {
      stage,
      titleKo: '4단계: 착지 후 스시 식당 (NEGI SUSHI)',
      boundsMinXZ: [-4.1, -3.5],
      boundsMaxXZ: [4.1, 3.3],
      initialSpawnXZ: [0.0, -1.2],
      colliders: computeStageColliders(RESTAURANT_STATIONS, stage),
      stations: RESTAURANT_STATIONS,
      fxHooks: STORY_1_6_FX_HOOKS[stage],
      sourceFrameRef: '원본_PS4/163303.png'
    };
  }

  const resolvedStations = BALLOON_STATIONS.map((s) =>
    stage === 'balloon_storm' && s.stormShiftPosition
      ? { ...s, position: s.stormShiftPosition, workPoint: [s.stormShiftPosition[0], s.workPoint[1], s.stormShiftPosition[2]] as const }
      : s
  );

  return {
    stage,
    titleKo:
      stage === 'balloon'
        ? '1단계: 초기 열기구 주방'
        : stage === 'balloon_storm'
          ? '2단계: 폭풍·화재 열기구'
          : '3단계: 구름 낙하 구간 (전환 중)',
    boundsMinXZ: [-3.4, -3.4],
    boundsMaxXZ: [3.4, 3.1],
    initialSpawnXZ: [0.0, 1.1],
    colliders: computeStageColliders(resolvedStations, stage),
    stations: resolvedStations,
    fxHooks: STORY_1_6_FX_HOOKS[stage],
    sourceFrameRef:
      stage === 'balloon'
        ? '원본_PS4/163232.png'
        : stage === 'balloon_storm'
          ? '원본_PS4/163240.png'
          : '원본_PS4/163254.png'
  };
}

export function buildOrderCard(
  orderId: string,
  recipeKind: Story16RecipeKind,
  remainingSec: number
): Story16OrderCard {
  const def = RECIPE_DEFINITIONS[recipeKind];
  return {
    orderId,
    recipeKind,
    labelKo: def.labelKo,
    requiredIngredients: [...def.requiredIngredients],
    createdAtRemainingSec: remainingSec,
    sourceFrameRef: def.sourceFrameRef,
    isTestInput: true
  };
}

/**
 * TEST-ONLY replaceable rule configuration module.
 * - Initial queue includes all 3 confirmed salad variants so players/testers can serve all 3 directly.
 * - Score deltas use the 2 observed solo sample deltas (0->48 for lettuce+tomato, 48->76 -> +28 for lettuce)
 *   only as test fixtures, while keeping general scoring/tip/penalty/combo formulas strictly UNMEASURED.
 */
export function createDefaultStory16TestRuleModule(): IStory16RuleModule {
  const testScoreMap: Readonly<Record<Story16RecipeKind, Story16DeliveryScoreEntry>> = {
    salad_lettuce_tomato: {
      delta: 48,
      isTestConfigOnly: true,
      note: 'TEST_FIXTURE_FROM_SOLO_SAMPLE (solo 0->48 @ 26s; general formula UNMEASURED)'
    },
    salad_lettuce: {
      delta: 28,
      isTestConfigOnly: true,
      note: 'TEST_FIXTURE_FROM_SOLO_SAMPLE (solo 48->76 @ 34s; general formula UNMEASURED)'
    },
    salad_lettuce_tomato_cucumber: {
      delta: 60,
      isTestConfigOnly: true,
      note: 'TEST_PLACEHOLDER (exact retail delta UNMEASURED)'
    },
    sushi_cucumber: {
      delta: 72,
      isTestConfigOnly: true,
      note: 'TEST_PLACEHOLDER (exact retail delta UNMEASURED)'
    }
  };

  return {
    ruleModuleId: 'story16_test_rules_v03_evidence',
    isTestConfigOnly: true,
    description:
      '테스트용 주문·점수 설정(실제 배수·팁·벌점·랜덤 주기 산식은 UNMEASURED · 별도 리서치 도착 시 모듈 교체 가능)',
    initialRemainingSeconds: STORY_1_6_OBSERVED.observedInitialHudRemainingSeconds,
    initialScore: STORY_1_6_OBSERVED.observedInitialScore,
    createInitialOrderQueue(currentRemainingSec: number): Story16OrderCard[] {
      return [
        buildOrderCard('ord_test_1', 'salad_lettuce', currentRemainingSec),
        buildOrderCard('ord_test_2', 'salad_lettuce_tomato', currentRemainingSec),
        buildOrderCard('ord_test_3', 'salad_lettuce_tomato_cucumber', currentRemainingSec)
      ];
    },
    onStageTransitionOrders(
      nextStage: Story16StageId,
      existingQueue: readonly Story16OrderCard[],
      currentRemainingSec: number,
      allocateOrderId: () => string
    ): Story16OrderCard[] {
      const preserved = [...existingQueue];
      // Preserve ALL existing cards and IDs. When entering descent or post-crash restaurant,
      // ensure a confirmed cucumber sushi card coexists with any remaining salad cards (`163254`/`163303`).
      if (nextStage === 'descent' || nextStage === 'sushi_restaurant_after_crash') {
        const alreadyHasCucumberSushi = preserved.some((c) => c.recipeKind === 'sushi_cucumber');
        if (!alreadyHasCucumberSushi) {
          preserved.push(buildOrderCard(allocateOrderId(), 'sushi_cucumber', currentRemainingSec));
        }
      }
      return preserved;
    },
    getDeliveryScore(recipeKind: Story16RecipeKind): Story16DeliveryScoreEntry {
      return testScoreMap[recipeKind];
    }
  };
}
