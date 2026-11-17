import {
  assembly,
  ingredient,
  mixture,
  prepared,
  processFood,
  type EvidenceRef,
  type FoodNode,
  type Operation,
  type VesselKind
} from './kitchen-core';

export interface IngredientCatalogEntry {
  readonly id: string;
  readonly labelKo: string;
  readonly sourcePackIds: readonly string[];
  readonly spawnState: 'whole' | 'ready' | 'unknown';
  readonly prepOperations: readonly string[];
  readonly allowedProcessOps: readonly Operation[];
  readonly edibleCarrier: boolean;
  readonly representativeUses: string;
  readonly evidence: readonly EvidenceRef[];
}

export interface DlcRecipeCandidate {
  readonly id: string;
  readonly packId: string;
  readonly labelKo: string;
  readonly food: FoodNode;
  readonly vessel: VesselKind;
  readonly status: 'catalog_candidate' | 'needs_measurement' | 'conflict';
  readonly notes: string;
  readonly evidence: readonly EvidenceRef[];
}

export interface MeasurementRegisterEntry {
  readonly measurementId: string;
  readonly category: 'PREP' | 'COOK' | 'ASSEMBLY' | 'ORDER' | 'SCORE' | 'DISH' | 'DLC' | 'MODE';
  readonly question: string;
  readonly targetField: string;
  readonly status: 'NOT_RUN' | 'MEASURED' | 'CONFLICT';
  readonly value: null;
}

const E_P01_P02: readonly EvidenceRef[] = [
  { sourceId: 'P01', grade: 'PRIMARY_GUIDE' },
  { sourceId: 'P02', grade: 'PRIMARY_GUIDE' }
];

/** Ch. 6.2: Normalized 22 priority base-game ingredients. */
export const BASE_22_INGREDIENTS: readonly IngredientCatalogEntry[] = [
  { id: 'fish', labelKo: '생선', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['pan', 'steam'], edibleCarrier: false, representativeUses: '사시미·초밥·파스타·생선찜', evidence: E_P01_P02 },
  { id: 'shrimp', labelKo: '새우', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['pan', 'steam'], edibleCarrier: false, representativeUses: '사시미·해산물 파스타·만두', evidence: E_P01_P02 },
  { id: 'rice', labelKo: '쌀', sourcePackIds: ['base'], spawnState: 'ready', prepOperations: [], allowedProcessOps: ['boil'], edibleCarrier: false, representativeUses: '초밥·부리토', evidence: E_P01_P02 },
  { id: 'nori', labelKo: '김', sourcePackIds: ['base'], spawnState: 'ready', prepOperations: [], allowedProcessOps: [], edibleCarrier: false, representativeUses: '초밥', evidence: E_P01_P02 },
  { id: 'lettuce', labelKo: '양상추', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: [], edibleCarrier: false, representativeUses: '샐러드·버거', evidence: E_P01_P02 },
  { id: 'tomato', labelKo: '토마토', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['pan'], edibleCarrier: false, representativeUses: '샐러드·버거·파스타·피자', evidence: E_P01_P02 },
  { id: 'cucumber', labelKo: '오이', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: [], edibleCarrier: false, representativeUses: '샐러드·초밥', evidence: E_P01_P02 },
  { id: 'pasta', labelKo: '파스타 면', sourcePackIds: ['base'], spawnState: 'ready', prepOperations: [], allowedProcessOps: ['boil'], edibleCarrier: false, representativeUses: '파스타', evidence: E_P01_P02 },
  { id: 'beef', labelKo: '소고기', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['pan', 'mix'], edibleCarrier: false, representativeUses: '버거·파스타·부리토·만두', evidence: E_P01_P02 },
  { id: 'chicken', labelKo: '닭고기', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['deep_fry', 'pan', 'bake'], edibleCarrier: false, representativeUses: '튀김·부리토·피자', evidence: E_P01_P02 },
  { id: 'mushroom', labelKo: '버섯', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['pan'], edibleCarrier: false, representativeUses: '파스타·부리토', evidence: E_P01_P02 },
  { id: 'potato', labelKo: '감자', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['deep_fry'], edibleCarrier: false, representativeUses: '감자튀김', evidence: E_P01_P02 },
  { id: 'burger_bun', labelKo: '버거 번', sourcePackIds: ['base'], spawnState: 'ready', prepOperations: [], allowedProcessOps: [], edibleCarrier: true, representativeUses: '버거의 먹는 받침', evidence: E_P01_P02 },
  { id: 'cheese', labelKo: '치즈', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['bake'], edibleCarrier: false, representativeUses: '버거·피자', evidence: E_P01_P02 },
  { id: 'tortilla', labelKo: '토르티야', sourcePackIds: ['base'], spawnState: 'ready', prepOperations: [], allowedProcessOps: [], edibleCarrier: true, representativeUses: '부리토의 먹는 받침', evidence: E_P01_P02 },
  { id: 'pizza_dough', labelKo: '피자 도우', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['bake'], edibleCarrier: true, representativeUses: '피자 바닥', evidence: E_P01_P02 },
  { id: 'pepperoni', labelKo: '페퍼로니', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['bake'], edibleCarrier: false, representativeUses: '피자 토핑', evidence: E_P01_P02 },
  { id: 'flour', labelKo: '밀가루', sourcePackIds: ['base'], spawnState: 'ready', prepOperations: [], allowedProcessOps: ['mix'], edibleCarrier: false, representativeUses: '만두·팬케이크·케이크', evidence: E_P01_P02 },
  { id: 'egg', labelKo: '달걀', sourcePackIds: ['base'], spawnState: 'ready', prepOperations: [], allowedProcessOps: ['mix'], edibleCarrier: false, representativeUses: '팬케이크·케이크', evidence: E_P01_P02 },
  { id: 'chocolate', labelKo: '초콜릿', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix'], edibleCarrier: false, representativeUses: '팬케이크·케이크', evidence: E_P01_P02 },
  { id: 'honey', labelKo: '꿀 재료', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix'], edibleCarrier: false, representativeUses: '케이크(기본 케이크 포함 필수)', evidence: [{ sourceId: 'P03', grade: 'PRIMARY_GUIDE' }] },
  { id: 'carrot', labelKo: '당근', sourcePackIds: ['base'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix'], edibleCarrier: false, representativeUses: '만두·케이크', evidence: E_P01_P02 }
];

/** Ch. 6.3: 31 additional DLC & seasonal ingredients with unmeasured preparation explicitly marked. */
export const DLC_31_INGREDIENTS: readonly IngredientCatalogEntry[] = [
  { id: 'milk', labelKo: '우유', sourcePackIds: ['christmas_cracker', 'suns_out_buns_out'], spawnState: 'ready', prepOperations: [], allowedProcessOps: ['boil', 'blend'], edibleCarrier: false, representativeUses: '핫초코·플로트', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'cream', labelKo: '크림', sourcePackIds: ['christmas_cracker'], spawnState: 'ready', prepOperations: [], allowedProcessOps: [], edibleCarrier: false, representativeUses: '핫초코 최종 토핑', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'marshmallow', labelKo: '마시멜로', sourcePackIds: ['christmas_cracker', 'campfire'], spawnState: 'unknown', prepOperations: ['grill'], allowedProcessOps: ['grill'], edibleCarrier: false, representativeUses: '핫초코·스모어', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'mixed_fruit', labelKo: '혼합 과일 재료(임시ID)', sourcePackIds: ['christmas_cracker'], spawnState: 'unknown', prepOperations: ['chop'], allowedProcessOps: ['mix', 'bake'], edibleCarrier: false, representativeUses: '민스파이·푸딩', evidence: [{ sourceId: 'P01', grade: 'UNMEASURED', note: '정확한 게임 내 명칭·손질 확인 필요' }] },
  { id: 'strawberry', labelKo: '딸기', sourcePackIds: ['surf_n_turf'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['blend', 'mix'], edibleCarrier: false, representativeUses: '스무디·팬케이크·스모어·월병 후보', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'banana', labelKo: '바나나', sourcePackIds: ['surf_n_turf', 'campfire'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['blend'], edibleCarrier: false, representativeUses: '스무디·스모어', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'watermelon', labelKo: '수박', sourcePackIds: ['surf_n_turf', 'moon_harvest'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['blend', 'mix'], edibleCarrier: false, representativeUses: '스무디·월병 후보', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'pineapple', labelKo: '파인애플', sourcePackIds: ['surf_n_turf'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['blend', 'grill'], edibleCarrier: false, representativeUses: '스무디·꼬치·더블 버거', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'orange', labelKo: '오렌지', sourcePackIds: ['christmas_cracker', 'chinese_new_year'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix'], edibleCarrier: false, representativeUses: '푸딩·과일 접시', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'peach', labelKo: '복숭아', sourcePackIds: ['chinese_new_year'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: [], edibleCarrier: false, representativeUses: '과일 접시', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'grape', labelKo: '포도', sourcePackIds: ['chinese_new_year'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: [], edibleCarrier: false, representativeUses: '과일 접시', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'noodles', labelKo: '훠궈용 면', sourcePackIds: ['chinese_new_year'], spawnState: 'ready', prepOperations: [], allowedProcessOps: ['boil'], edibleCarrier: false, representativeUses: '훠궈(pasta와 별도 ID)', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'bok_choy', labelKo: '청경채', sourcePackIds: ['chinese_new_year'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['boil'], edibleCarrier: false, representativeUses: '훠궈', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'graham_cracker', labelKo: '그레이엄 크래커', sourcePackIds: ['campfire'], spawnState: 'unknown', prepOperations: [], allowedProcessOps: [], edibleCarrier: true, representativeUses: '스모어 받침(세부 준비 확인)', evidence: [{ sourceId: 'P01', grade: 'UNMEASURED' }] },
  { id: 'bacon', labelKo: '베이컨', sourcePackIds: ['campfire'], spawnState: 'unknown', prepOperations: [], allowedProcessOps: ['pan'], edibleCarrier: false, representativeUses: '멀티팬 아침 식사', evidence: [{ sourceId: 'P01', grade: 'UNMEASURED' }] },
  { id: 'sausage', labelKo: '소시지', sourcePackIds: ['campfire', 'carnival'], spawnState: 'unknown', prepOperations: [], allowedProcessOps: ['pan', 'boil'], edibleCarrier: false, representativeUses: '아침 식사(팬)·핫도그(삶기)', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'beans', labelKo: '콩', sourcePackIds: ['campfire'], spawnState: 'ready', prepOperations: [], allowedProcessOps: ['pan'], edibleCarrier: false, representativeUses: '멀티팬 아침 식사', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'blueberry', labelKo: '블루베리', sourcePackIds: ['campfire'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix'], edibleCarrier: false, representativeUses: '블루베리 팬케이크', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'olive', labelKo: '올리브', sourcePackIds: ['campfire'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['bake'], edibleCarrier: false, representativeUses: '올리브 피자', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'onion', labelKo: '양파', sourcePackIds: ['hangry_horde', 'carnival', 'suns_out_buns_out'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['boil', 'deep_fry'], edibleCarrier: false, representativeUses: '수프·튀김 사이드·여름 샐러드', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'broccoli', labelKo: '브로콜리', sourcePackIds: ['hangry_horde'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['boil', 'bake'], edibleCarrier: false, representativeUses: '수프·로스트', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'leek', labelKo: '리크', sourcePackIds: ['hangry_horde'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['boil'], edibleCarrier: false, representativeUses: '수프', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'pork', labelKo: '돼지고기', sourcePackIds: ['hangry_horde'], spawnState: 'unknown', prepOperations: ['chop'], allowedProcessOps: ['bake'], edibleCarrier: false, representativeUses: '로스트 전용 준비 확인 필요', evidence: [{ sourceId: 'P01', grade: 'UNMEASURED' }] },
  { id: 'apple', labelKo: '사과', sourcePackIds: ['hangry_horde'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix', 'bake'], edibleCarrier: false, representativeUses: '과일 파이', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'blackberry', labelKo: '블랙베리', sourcePackIds: ['hangry_horde'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix', 'bake'], edibleCarrier: false, representativeUses: '과일 파이(blueberry와 엄격 구분)', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'cherry', labelKo: '체리', sourcePackIds: ['hangry_horde'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix', 'bake'], edibleCarrier: false, representativeUses: '과일 파이', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'hotdog_bun', labelKo: '핫도그 번', sourcePackIds: ['carnival'], spawnState: 'ready', prepOperations: [], allowedProcessOps: [], edibleCarrier: true, representativeUses: '핫도그(burger_bun과 구분)', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'raspberry', labelKo: '라즈베리', sourcePackIds: ['carnival'], spawnState: 'whole', prepOperations: ['chop'], allowedProcessOps: ['mix', 'deep_fry'], edibleCarrier: false, representativeUses: '도넛', evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }] },
  { id: 'corn', labelKo: '옥수수', sourcePackIds: ['suns_out_buns_out'], spawnState: 'unknown', prepOperations: ['chop'], allowedProcessOps: [], edibleCarrier: false, representativeUses: '여름 샐러드(손질 여부 측정)', evidence: [{ sourceId: 'P01', grade: 'UNMEASURED' }] },
  { id: 'ice', labelKo: '얼음', sourcePackIds: ['suns_out_buns_out'], spawnState: 'unknown', prepOperations: [], allowedProcessOps: ['blend'], edibleCarrier: false, representativeUses: '아이스크림 플로트', evidence: [{ sourceId: 'P01', grade: 'UNMEASURED' }] },
  { id: 'vanilla', labelKo: '바닐라', sourcePackIds: ['suns_out_buns_out'], spawnState: 'unknown', prepOperations: [], allowedProcessOps: ['blend'], edibleCarrier: false, representativeUses: '아이스크림 플로트', evidence: [{ sourceId: 'P01', grade: 'UNMEASURED' }] }
];

/** Base22 followed by DLC31 in catalog order (53 ids, no overlap). */
export const ALL_53_INGREDIENTS: readonly IngredientCatalogEntry[] = [
  ...BASE_22_INGREDIENTS,
  ...DLC_31_INGREDIENTS
];
export const INGREDIENT_CATALOG_BY_ID: ReadonlyMap<string, IngredientCatalogEntry> = new Map(
  ALL_53_INGREDIENTS.map((item) => [item.id, item])
);
export const DLC_31_INGREDIENT_ID_SET: ReadonlySet<string> = new Set(
  DLC_31_INGREDIENTS.map((item) => item.id)
);

/** Ch. 6.4: Source/drink dispenser outputs represented as modifier states. */
export const DISPENSER_MODIFIERS = [
  'ketchup',
  'mustard',
  'soda_red',
  'soda_yellow',
  'soda_green',
  'soda_orange',
  'soda_cherry'
] as const;
export type DispenserModifierId = (typeof DISPENSER_MODIFIERS)[number];
export const SAUCE_MODIFIERS: readonly DispenserModifierId[] = ['ketchup', 'mustard'];
export const SODA_MODIFIERS: readonly DispenserModifierId[] = [
  'soda_red',
  'soda_yellow',
  'soda_green',
  'soda_orange',
  'soda_cherry'
];
/** Korean UI labels for dispenser outputs. Colour words only; flavours/brands are not inferred (Ch. 6.4). */
export const DISPENSER_MODIFIER_LABELS: Readonly<Record<DispenserModifierId, string>> = {
  ketchup: '케첩',
  mustard: '머스터드',
  soda_red: '빨간 음료',
  soda_yellow: '노란 음료',
  soda_green: '초록 음료',
  soda_orange: '오렌지 탄산음료',
  soda_cherry: '체리 탄산음료'
};

/** Ch. 6.5: Non-food fuel and utility interaction objects. */
export const NON_FOOD_UTILITY_OBJECTS = [
  'wood_log',
  'chopped_wood',
  'coal',
  'coal_bucket',
  'fire_extinguisher',
  'water_pistol',
  'bellows',
  'ingredient_backpack'
] as const;

/** Ch. 10: DLC recipe catalog candidates keeping CONFLICT / catalogCandidate statuses explicit. */
export const DLC_RECIPE_CANDIDATES: readonly DlcRecipeCandidate[] = [
  {
    id: 'surf.smoothie.strawberry',
    packId: 'surf_n_turf',
    labelKo: '딸기 스무디 (딸기×3)',
    food: processFood('blend', mixture(prepared('strawberry'), prepared('strawberry'), prepared('strawberry'))),
    vessel: 'cup',
    status: 'needs_measurement',
    notes: '다중집합 수량 보존 필수',
    evidence: [{ sourceId: 'P03', grade: 'PRIMARY_GUIDE' }]
  },
  {
    id: 'surf.smoothie.banana_pineapple',
    packId: 'surf_n_turf',
    labelKo: '바나나·파인애플 스무디 (4재료)',
    food: processFood(
      'blend',
      mixture(prepared('banana'), prepared('banana'), prepared('pineapple'), prepared('pineapple'))
    ),
    vessel: 'cup',
    status: 'needs_measurement',
    notes: '블렌더 3개 용량 고정 금지(최소 4슬롯 검증)',
    evidence: [{ sourceId: 'P03', grade: 'PRIMARY_GUIDE' }]
  },
  {
    id: 'surf.smoothie.tropical',
    packId: 'surf_n_turf',
    labelKo: '열대 혼합 스무디 (4종)',
    food: processFood(
      'blend',
      mixture(prepared('banana'), prepared('watermelon'), prepared('strawberry'), prepared('pineapple'))
    ),
    vessel: 'cup',
    status: 'needs_measurement',
    notes: 'Ch. 10.2',
    evidence: [{ sourceId: 'P03', grade: 'PRIMARY_GUIDE' }]
  },
  {
    id: 'cny.hotpot.shrimp_single',
    packId: 'chinese_new_year',
    labelKo: '새우 훠궈 (싱글)',
    food: processFood('boil', assembly(ingredient('noodles'), prepared('bok_choy'), prepared('shrimp'))),
    vessel: 'plate',
    status: 'needs_measurement',
    notes: '싱글 vs 더블 단백질 수량 구분',
    evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }]
  },
  {
    id: 'cny.hotpot.shrimp_double',
    packId: 'chinese_new_year',
    labelKo: '새우 훠궈 (더블)',
    food: processFood(
      'boil',
      assembly(ingredient('noodles'), prepared('bok_choy'), prepared('shrimp'), prepared('shrimp'))
    ),
    vessel: 'plate',
    status: 'needs_measurement',
    notes: 'noodles는 pasta와 별도 ID 유지',
    evidence: [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }]
  },
  {
    id: 'horde.pie.apple_blackberry_conflict',
    packId: 'hangry_horde',
    labelKo: '사과·블랙베리(블루베리 표기 충돌) 파이',
    food: processFood(
      'bake',
      processFood('mix', mixture(ingredient('flour'), ingredient('egg'), prepared('apple'), prepared('blackberry')))
    ),
    vessel: 'plate',
    status: 'conflict',
    notes: '도감 내 blackberry vs blueberry 표기 충돌 미해결 — strict 프로필에서 차단',
    evidence: [{ sourceId: 'P01', grade: 'CONFLICT' }]
  },
  {
    id: 'moon.mooncake.chocolate_candidate',
    packId: 'moon_harvest',
    labelKo: '초콜릿 월병 (카탈로그 후보)',
    food: processFood(
      'bake',
      processFood('mix', mixture(ingredient('flour'), ingredient('egg'), prepared('chocolate')))
    ),
    vessel: 'plate',
    status: 'catalog_candidate',
    notes: '공식 변형 개수 확인 전 catalogCandidate 유지',
    evidence: [{ sourceId: 'S12', grade: 'CONFLICT' }]
  },
  ...buildStage5ApplianceCandidates()
];

/**
 * W-Stage 5: blender / grill / sauce / drink candidates from Ch. 10.2, 10.3, 10.13, 10.15 and 10.16.
 * Dispenser outputs (Ch. 6.4) enter the food tree as `ingredient` nodes whose ids are the modifier ids,
 * because the contract FoodNode has no modifier kind. Every entry stays `needs_measurement`.
 */
function buildStage5ApplianceCandidates(): DlcRecipeCandidate[] {
  const c = prepared;
  const i = ingredient;
  const blend = (...xs: FoodNode[]) => processFood('blend', mixture(...xs));
  const grill = (...xs: FoodNode[]) => processFood('grill', xs.length === 1 ? xs[0] : assembly(...xs));
  const P01: readonly EvidenceRef[] = [{ sourceId: 'P01', grade: 'PRIMARY_GUIDE' }];
  const P03: readonly EvidenceRef[] = [{ sourceId: 'P03', grade: 'PRIMARY_GUIDE' }];
  const P06: readonly EvidenceRef[] = [
    { sourceId: 'P01', grade: 'PRIMARY_GUIDE' },
    { sourceId: 'P06', grade: 'PRIMARY_GUIDE' }
  ];
  const S07: readonly EvidenceRef[] = [
    { sourceId: 'S07', grade: 'OFFICIAL' },
    { sourceId: 'P06', grade: 'PRIMARY_GUIDE', note: '음료 색 ID 목록은 도감 식별 목록(P01)' }
  ];
  const S10: readonly EvidenceRef[] = [
    { sourceId: 'S10', grade: 'OFFICIAL' },
    { sourceId: 'P01', grade: 'PRIMARY_GUIDE', note: '아이스크림 맛과 탄산음료 축 분리' }
  ];
  const out: DlcRecipeCandidate[] = [];
  const add = (
    id: string,
    packId: string,
    labelKo: string,
    food: FoodNode,
    vessel: VesselKind,
    notes: string,
    evidence: readonly EvidenceRef[]
  ) => out.push({ id, packId, labelKo, food, vessel, status: 'needs_measurement', notes, evidence });

  // Ch. 10.2 remaining single-fruit smoothies (×3 multiset preserved).
  add('surf.smoothie.banana', 'surf_n_turf', '바나나 스무디 (바나나×3)',
    blend(c('banana'), c('banana'), c('banana')), 'cup', '다중집합 수량 보존', P03);
  add('surf.smoothie.watermelon', 'surf_n_turf', '수박 스무디 (수박×3)',
    blend(c('watermelon'), c('watermelon'), c('watermelon')), 'cup', '다중집합 수량 보존', P03);

  // Ch. 10.3 skewer candidates: prepared ingredients through the grill path.
  const skewerNote = '꼬치 공정 순서·받침 미측정 (M-DLC-01 풀무·열원 미측정)';
  add('surf.skewer.pineapple_mushroom_tomato', 'surf_n_turf', '꼬치 (파인애플·버섯·토마토)',
    grill(c('pineapple'), c('mushroom'), c('tomato')), 'plate', skewerNote, P01);
  add('surf.skewer.pineapple_mushroom_beef', 'surf_n_turf', '꼬치 (파인애플·버섯·소고기)',
    grill(c('pineapple'), c('mushroom'), c('beef')), 'plate', skewerNote, P01);
  add('surf.skewer.tomato_chicken_beef', 'surf_n_turf', '꼬치 (토마토·닭고기·소고기)',
    grill(c('tomato'), c('chicken'), c('beef')), 'plate', skewerNote, P01);
  add('surf.skewer.tomato_chicken', 'surf_n_turf', '꼬치 (토마토·닭고기)',
    grill(c('tomato'), c('chicken')), 'plate', skewerNote, P01);

  // Ch. 10.13 hot dogs: boiled sausage path only (not the breakfast pan sausage).
  const hotdog = (...sauces: FoodNode[]) =>
    assembly(i('hotdog_bun'), processFood('boil', i('sausage')), ...sauces);
  const hotdogNote = '소스 1종당 1회 개발 정책 (M-DLC-07 분배 시간·중복 정책 미측정)';
  add('carnival.hotdog.plain', 'carnival', '핫도그 (기본)', hotdog(), 'plate', hotdogNote, P06);
  add('carnival.hotdog.ketchup', 'carnival', '핫도그 (케첩)', hotdog(i('ketchup')), 'plate', hotdogNote, P06);
  add('carnival.hotdog.mustard', 'carnival', '핫도그 (머스터드)', hotdog(i('mustard')), 'plate', hotdogNote, P06);
  add('carnival.hotdog.ketchup_mustard', 'carnival', '핫도그 (케첩·머스터드)',
    hotdog(i('ketchup'), i('mustard')), 'plate', hotdogNote, P06);

  // Ch. 10.15 set drinks: the drink as its own cup order; tray slots stay out of scope.
  for (const [soda, label] of [
    ['soda_red', '빨간 음료'],
    ['soda_yellow', '노란 음료'],
    ['soda_green', '초록 음료']
  ] as const) {
    add(`carnival.drink.${soda}`, 'carnival', `세트 음료 (${label})`, i(soda), 'cup',
      '세트 트레이 슬롯 미구현 — 컵 단독 주문 개발 후보 (M-DLC-07)', S07);
  }

  // Ch. 10.8 s'mores: cracker base + marshmallow roasted over the campfire (grill path) + topping.
  const smore = (topping: FoodNode) =>
    assembly(i('graham_cracker'), processFood('grill', i('marshmallow')), topping);
  const smoreNote = '크래커·마시멜로 손질 여부, 굽기 후 추가 위치 미측정 (M-DLC-02 연료 미측정)';
  add('campfire.smores.chocolate', 'campfire', '스모어 (초콜릿)', smore(c('chocolate')), 'plate', smoreNote, P01);
  add('campfire.smores.banana', 'campfire', '스모어 (바나나)', smore(c('banana')), 'plate', smoreNote, P01);

  // Ch. 10.16 floats: ice-cream flavour axis × soda axis, kept as two separate food elements.
  for (const [flavourKey, flavourLabel, flavour] of [
    ['vanilla', '바닐라', i('vanilla')],
    ['chocolate', '초콜릿', c('chocolate')]
  ] as const) {
    for (const [soda, sodaLabel] of [
      ['soda_orange', '오렌지'],
      ['soda_cherry', '체리']
    ] as const) {
      add(`summer.float.${flavourKey}_${soda.replace('soda_', '')}`, 'suns_out_buns_out',
        `아이스크림 플로트 (${flavourLabel}·${sodaLabel} 탄산)`,
        assembly(blend(i('ice'), i('milk'), flavour), i(soda)), 'cup',
        '얼음 손질·배치당 잔 수·탄산 투입 순서 미측정', S10);
    }
  }
  return out;
}

/** Ch. 22.2: All 40 empirical measurement experiments kept explicit as NOT_RUN until measured against retail builds. */
export const MEASUREMENT_REGISTER_40: readonly MeasurementRegisterEntry[] = [
  { measurementId: 'M-PREP-01', category: 'PREP', question: '재료별 준비 시간은?', targetField: 'prepDuration', status: 'NOT_RUN', value: null },
  { measurementId: 'M-PREP-02', category: 'PREP', question: '중단·이동 시 준비률 유지 여부', targetField: 'progressTransferPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-PREP-03', category: 'PREP', question: '2인 동시 작업 속도 변화', targetField: 'workerPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-PREP-04', category: 'PREP', question: '싱글 vs 협동 작업 속도 차이', targetField: 'playerCountProfile', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-01', category: 'COOK', question: '쌀·면·고기 공정별 조리 시간', targetField: 'processDuration', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-02', category: 'COOK', question: '부분 재료만으로 혼합 시작 가능 여부', targetField: 'partialProcessPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-03', category: 'COOK', question: '조리 중 재료 추가 시 진행률 함수', targetField: 'calibratedMergeFunction', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-04', category: 'COOK', question: '용기를 들었을 때 가열 중단 여부', targetField: 'heatRemovalPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-05', category: 'COOK', question: '완료 후 경고·탄 상태 진입 시점', targetField: 'warningRuinThresholds', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-06', category: 'COOK', question: '믹서·블렌더 과열 발생 여부', targetField: 'supportsOvercook', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-07', category: 'COOK', question: '오븐 삽입·개폐 지연 여부', targetField: 'activationDelay', status: 'NOT_RUN', value: null },
  { measurementId: 'M-COOK-08', category: 'COOK', question: '배치당 담기 가능 횟수', targetField: 'portionsPerBatch', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ASSEMBLY-01', category: 'ASSEMBLY', question: '피자 조립 시 도우 우선 필수 여부', targetField: 'baseRequiredPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ASSEMBLY-02', category: 'ASSEMBLY', question: '번·토르티야의 식기 없이 조립 허용 범위', targetField: 'allowedHosts', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ASSEMBLY-03', category: 'ASSEMBLY', question: '완료/가열 후 토핑 추가 허용 여부', targetField: 'postProcessAssembly', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ASSEMBLY-04', category: 'ASSEMBLY', question: '오조립 분리·폐기 가능 여부', targetField: 'reversibleAssembly', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ORDER-01', category: 'ORDER', question: '시작 주문 수·상한·생성 간격', targetField: 'generationPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ORDER-02', category: 'ORDER', question: '만료 주문 유지·재설정 동작', targetField: 'timeoutPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ORDER-03', category: 'ORDER', question: '동일 음식 복수 주문 중 선택 우선순위', targetField: 'orderSelectionPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ORDER-04', category: 'ORDER', question: '만료 재설정 후 팁 재계산 방식', targetField: 'tipAfterTimeout', status: 'NOT_RUN', value: null },
  { measurementId: 'M-ORDER-05', category: 'ORDER', question: '첫 제출 전 정지하는 시계 범위', targetField: 'clockStartPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-SCORE-01', category: 'SCORE', question: '본편 34개 실측 기본점수', targetField: 'baseScoreConfirmed', status: 'NOT_RUN', value: null },
  { measurementId: 'M-SCORE-02', category: 'SCORE', question: '팁 구간 및 반올림 테이블', targetField: 'tipLookupTable', status: 'NOT_RUN', value: null },
  { measurementId: 'M-SCORE-03', category: 'SCORE', question: '첫 성공·배율 상승 전환 조건', targetField: 'comboTransition', status: 'NOT_RUN', value: null },
  { measurementId: 'M-SCORE-04', category: 'SCORE', question: '순서를 어긴 정상 제출 시 처리', targetField: 'outOfOrderPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-SCORE-05', category: 'SCORE', question: '만료·오답 감점 실측값', targetField: 'penaltyValues', status: 'NOT_RUN', value: null },
  { measurementId: 'M-SCORE-06', category: 'SCORE', question: '화재·폐기·낙하의 직접 감점 없음 확인', targetField: 'directPenaltyWhitelist', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DISH-01', category: 'DISH', question: '식기별 반환 지연 시간', targetField: 'returnDelay', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DISH-02', category: 'DISH', question: '더미 세척(일괄 vs 1장씩) 및 중간 추가 규칙', targetField: 'stackWashPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DISH-03', category: 'DISH', question: '오답 제출 시 식기 반환·소비 처리', targetField: 'invalidServeReturn', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DISH-04', category: 'DISH', question: '필수 도구 낙하 후 복구 지연·위치', targetField: 'respawnPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-01', category: 'DLC', question: '풀무 가속 배율·지속 시간', targetField: 'bellowsPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-02', category: 'DLC', question: '장작 연료량·소모율·상한', targetField: 'woodFuelPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-03', category: 'DLC', question: '석탄 화로 기본/강화 속도', targetField: 'furnacePolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-04', category: 'DLC', question: '단두대 작업 단위·대기 시간', targetField: 'guillotinePolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-05', category: 'DLC', question: '재료 배낭 착용자 vs 타인 접근 규칙', targetField: 'backpackPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-06', category: 'DLC', question: '핫도그 양파 가열 경로(팬 vs 튀김)', targetField: 'hotdogOnionProcess', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-07', category: 'DLC', question: '소스·음료 기계 전환 및 분배 시간', targetField: 'dispenserPolicy', status: 'NOT_RUN', value: null },
  { measurementId: 'M-DLC-08', category: 'DLC', question: '월병·혼합 파이 충돌 변형 확정', targetField: 'conflictResolution', status: 'NOT_RUN', value: null },
  { measurementId: 'M-MODE-01', category: 'MODE', question: 'Survival 시간 보너스·Horde 적 수치', targetField: 'modeParameterProfile', status: 'NOT_RUN', value: null }
];
