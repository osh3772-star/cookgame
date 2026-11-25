/**
 * Sprite atlas and token resolver for transparent RGBA ingredient and utensil icons
 * staged under `/assets/frontend/ingredients/`.
 *
 * Every rectangle in {@link INGREDIENT_SPRITE_RECTS} is measured against the staged
 * PNGs so `x, y, width, height` strictly stay within `[0, sheetWidth] x [0, sheetHeight]`
 * and isolate a single item without neighbor bleed.
 */

export interface IngredientSpriteRect {
  readonly id: string;
  readonly url: string;
  readonly sheetWidth: number;
  readonly sheetHeight: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly labelKo: string;
  readonly isFullImage?: boolean;
}

const INGREDIENTS_BASE_URL = '/assets/frontend/ingredients/';

const STATE_SUFFIX_PATTERN =
  /:(?:chopped|cooked|burnt|raw|fried|baked|steamed|boiled|sliced|prepared)$/u;

const INGREDIENT_SPRITE_LIST: readonly IngredientSpriteRect[] = [
  // ---- Salad produce (salad-produce-atlas.png, exact 512x512 grid) ----
  {
    id: 'lettuce_whole',
    url: `${INGREDIENTS_BASE_URL}salad-produce-atlas.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 0,
    y: 0,
    width: 512,
    height: 512,
    labelKo: '통 양상추',
  },
  {
    id: 'tomato_whole',
    url: `${INGREDIENTS_BASE_URL}salad-produce-atlas.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 512,
    y: 0,
    width: 512,
    height: 512,
    labelKo: '통 토마토',
  },
  {
    id: 'cucumber_whole',
    url: `${INGREDIENTS_BASE_URL}salad-produce-atlas.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 1024,
    y: 0,
    width: 512,
    height: 512,
    labelKo: '통 오이',
  },
  {
    id: 'lettuce',
    url: `${INGREDIENTS_BASE_URL}salad-produce-atlas.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 0,
    y: 512,
    width: 512,
    height: 512,
    labelKo: '손질 양상추',
  },
  {
    id: 'tomato',
    url: `${INGREDIENTS_BASE_URL}salad-produce-atlas.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 512,
    y: 512,
    width: 512,
    height: 512,
    labelKo: '손질 토마토',
  },
  {
    id: 'cucumber',
    url: `${INGREDIENTS_BASE_URL}salad-produce-atlas.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 1024,
    y: 512,
    width: 512,
    height: 512,
    labelKo: '손질 오이',
  },

  // ---- Stovetop & prep tools (02-stovetop-prep-tools.png) ----
  {
    id: 'pan',
    url: `${INGREDIENTS_BASE_URL}02-stovetop-prep-tools.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 149,
    y: 70,
    width: 585,
    height: 410,
    labelKo: '프라이팬',
  },
  {
    id: 'pot',
    url: `${INGREDIENTS_BASE_URL}02-stovetop-prep-tools.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 850,
    y: 83,
    width: 542,
    height: 392,
    labelKo: '냄비',
  },
  {
    id: 'board_with_knife',
    url: `${INGREDIENTS_BASE_URL}02-stovetop-prep-tools.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 122,
    y: 573,
    width: 581,
    height: 379,
    labelKo: '칼·도마',
  },

  // ---- Dedicated full-image prop assets ----
  {
    id: 'board',
    url: `${INGREDIENTS_BASE_URL}board-empty.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 0,
    y: 0,
    width: 1536,
    height: 1024,
    labelKo: '도마',
    isFullImage: true,
  },
  {
    id: 'knife',
    url: `${INGREDIENTS_BASE_URL}knife-chop.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 0,
    y: 0,
    width: 1536,
    height: 1024,
    labelKo: '칼',
    isFullImage: true,
  },
  {
    id: 'plate',
    url: `${INGREDIENTS_BASE_URL}plate-clean.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 0,
    y: 0,
    width: 1536,
    height: 1024,
    labelKo: '접시',
    isFullImage: true,
  },

  // ---- Burger pantry & separated bun components ----
  {
    id: 'bun',
    url: `${INGREDIENTS_BASE_URL}03-burger-pantry.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 242,
    y: 68,
    width: 366,
    height: 406,
    labelKo: '버거 번',
  },
  {
    id: 'cheese',
    url: `${INGREDIENTS_BASE_URL}03-burger-pantry.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 840,
    y: 136,
    width: 469,
    height: 325,
    labelKo: '치즈',
  },
  {
    id: 'beef_patty_raw',
    url: `${INGREDIENTS_BASE_URL}03-burger-pantry.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 231,
    y: 598,
    width: 412,
    height: 336,
    labelKo: '생 고기 패티',
  },
  {
    id: 'beef_patty',
    url: `${INGREDIENTS_BASE_URL}03-burger-pantry.png`,
    sheetWidth: 1536,
    sheetHeight: 1024,
    x: 876,
    y: 592,
    width: 419,
    height: 345,
    labelKo: '구운 고기 패티',
  },
  {
    id: 'bun_top',
    url: `${INGREDIENTS_BASE_URL}burger-components.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 175,
    y: 93,
    width: 804,
    height: 552,
    labelKo: '버거 윗빵',
  },
  {
    id: 'bun_bottom',
    url: `${INGREDIENTS_BASE_URL}burger-components.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 1231,
    y: 135,
    width: 735,
    height: 496,
    labelKo: '버거 밑빵',
  },

  // ---- Sushi pantry (04-sushi-pantry.png) ----
  {
    id: 'rice',
    url: `${INGREDIENTS_BASE_URL}04-sushi-pantry.png`,
    sheetWidth: 1672,
    sheetHeight: 941,
    x: 226,
    y: 116,
    width: 510,
    height: 307,
    labelKo: '쌀',
  },
  {
    id: 'cooked_rice',
    url: `${INGREDIENTS_BASE_URL}04-sushi-pantry.png`,
    sheetWidth: 1672,
    sheetHeight: 941,
    x: 920,
    y: 90,
    width: 467,
    height: 328,
    labelKo: '밥',
  },
  {
    id: 'nori',
    url: `${INGREDIENTS_BASE_URL}04-sushi-pantry.png`,
    sheetWidth: 1672,
    sheetHeight: 941,
    x: 212,
    y: 502,
    width: 531,
    height: 344,
    labelKo: '김',
  },
  {
    id: 'cucumber_sticks',
    url: `${INGREDIENTS_BASE_URL}04-sushi-pantry.png`,
    sheetWidth: 1672,
    sheetHeight: 941,
    x: 914,
    y: 504,
    width: 507,
    height: 359,
    labelKo: '채 썬 오이',
  },

  // ---- Wash & steam appliances (05-wash-and-steam.png + steamer-components.png) ----
  {
    id: 'sink',
    url: `${INGREDIENTS_BASE_URL}05-wash-and-steam.png`,
    sheetWidth: 1983,
    sheetHeight: 793,
    x: 88,
    y: 75,
    width: 769,
    height: 678,
    labelKo: '싱크대',
  },
  {
    id: 'steamer',
    url: `${INGREDIENTS_BASE_URL}05-wash-and-steam.png`,
    sheetWidth: 1983,
    sheetHeight: 793,
    x: 1189,
    y: 116,
    width: 698,
    height: 584,
    labelKo: '대나무 찜통',
  },
  {
    id: 'steamer_body',
    url: `${INGREDIENTS_BASE_URL}steamer-components.png`,
    sheetWidth: 1920,
    sheetHeight: 819,
    x: 146,
    y: 68,
    width: 660,
    height: 681,
    labelKo: '찜통 본체',
  },
  {
    id: 'steamer_lid',
    url: `${INGREDIENTS_BASE_URL}steamer-components.png`,
    sheetWidth: 1920,
    sheetHeight: 819,
    x: 1099,
    y: 100,
    width: 639,
    height: 620,
    labelKo: '찜통 뚜껑',
  },

  // ---- Proteins & Kevin 5 seafood/produce ----
  {
    id: 'beef',
    url: `${INGREDIENTS_BASE_URL}06-raw-pasta-proteins.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 178,
    y: 95,
    width: 742,
    height: 559,
    labelKo: '소고기',
  },
  {
    id: 'shrimp',
    url: `${INGREDIENTS_BASE_URL}06-raw-pasta-proteins.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 1369,
    y: 87,
    width: 579,
    height: 571,
    labelKo: '새우',
  },
  // ---- Blender 5.3 3D-rendered ingredients sheet (07-blender-3d-ingredients.png, 768x512) ----
  {
    id: 'pasta',
    url: `${INGREDIENTS_BASE_URL}07-blender-3d-ingredients.png`,
    sheetWidth: 768,
    sheetHeight: 512,
    x: 57,
    y: 70,
    width: 132,
    height: 127,
    labelKo: '파스타면',
  },
  {
    id: 'potato',
    url: `${INGREDIENTS_BASE_URL}07-blender-3d-ingredients.png`,
    sheetWidth: 768,
    sheetHeight: 512,
    x: 295,
    y: 66,
    width: 178,
    height: 124,
    labelKo: '감자',
  },
  {
    id: 'onion',
    url: `${INGREDIENTS_BASE_URL}07-blender-3d-ingredients.png`,
    sheetWidth: 768,
    sheetHeight: 512,
    x: 553,
    y: 41,
    width: 174,
    height: 182,
    labelKo: '양파',
  },
  {
    id: 'leek',
    url: `${INGREDIENTS_BASE_URL}07-blender-3d-ingredients.png`,
    sheetWidth: 768,
    sheetHeight: 512,
    x: 85,
    y: 279,
    width: 96,
    height: 187,
    labelKo: '리크',
  },
  {
    id: 'mushroom',
    url: `${INGREDIENTS_BASE_URL}07-blender-3d-ingredients.png`,
    sheetWidth: 768,
    sheetHeight: 512,
    x: 290,
    y: 288,
    width: 188,
    height: 174,
    labelKo: '버섯',
  },
  {
    id: 'pepperoni',
    url: `${INGREDIENTS_BASE_URL}07-blender-3d-ingredients.png`,
    sheetWidth: 768,
    sheetHeight: 512,
    x: 537,
    y: 320,
    width: 202,
    height: 127,
    labelKo: '페퍼로니',
  },
  {
    id: 'fish',
    url: `${INGREDIENTS_BASE_URL}kevin5-ingredients.png`,
    sheetWidth: 1312,
    sheetHeight: 1199,
    x: 705,
    y: 167,
    width: 501,
    height: 367,
    labelKo: '생선',
  },
  {
    id: 'carrot',
    url: `${INGREDIENTS_BASE_URL}kevin5-ingredients.png`,
    sheetWidth: 1312,
    sheetHeight: 1199,
    x: 722,
    y: 634,
    width: 451,
    height: 426,
    labelKo: '당근',
  },

  // ---- Kevin 5 prep parts (burner, counter) ----
  {
    id: 'counter',
    url: `${INGREDIENTS_BASE_URL}kevin5-prep-parts.png`,
    sheetWidth: 1774,
    sheetHeight: 887,
    x: 66,
    y: 50,
    width: 351,
    height: 373,
    labelKo: '조리대',
  },
  {
    id: 'burner',
    url: `${INGREDIENTS_BASE_URL}kevin5-prep-parts.png`,
    sheetWidth: 1774,
    sheetHeight: 887,
    x: 469,
    y: 522,
    width: 356,
    height: 305,
    labelKo: '버너',
  },

  // ---- Pizza prep (01-pizza-prep.png) ----
  {
    id: 'dough',
    url: `${INGREDIENTS_BASE_URL}01-pizza-prep.png`,
    sheetWidth: 1312,
    sheetHeight: 1199,
    x: 97,
    y: 124,
    width: 484,
    height: 380,
    labelKo: '피자 도우',
  },
  {
    id: 'pizza_base',
    url: `${INGREDIENTS_BASE_URL}01-pizza-prep.png`,
    sheetWidth: 1312,
    sheetHeight: 1199,
    x: 674,
    y: 69,
    width: 536,
    height: 470,
    labelKo: '피자 반죽판',
  },
  {
    id: 'cheese_wedge',
    url: `${INGREDIENTS_BASE_URL}01-pizza-prep.png`,
    sheetWidth: 1312,
    sheetHeight: 1199,
    x: 131,
    y: 699,
    width: 386,
    height: 366,
    labelKo: '치즈 덩어리',
  },
  {
    id: 'pizza',
    url: `${INGREDIENTS_BASE_URL}01-pizza-prep.png`,
    sheetWidth: 1312,
    sheetHeight: 1199,
    x: 628,
    y: 591,
    width: 585,
    height: 552,
    labelKo: '피자',
  },

  // ---- Cake pantry (02-cake-pantry.png) ----
  {
    id: 'flour',
    url: `${INGREDIENTS_BASE_URL}02-cake-pantry.png`,
    sheetWidth: 1448,
    sheetHeight: 1086,
    x: 172,
    y: 73,
    width: 405,
    height: 431,
    labelKo: '밀가루',
  },
  {
    id: 'egg',
    url: `${INGREDIENTS_BASE_URL}02-cake-pantry.png`,
    sheetWidth: 1448,
    sheetHeight: 1086,
    x: 855,
    y: 93,
    width: 340,
    height: 412,
    labelKo: '달걀',
  },
  {
    id: 'honey',
    url: `${INGREDIENTS_BASE_URL}02-cake-pantry.png`,
    sheetWidth: 1448,
    sheetHeight: 1086,
    x: 150,
    y: 580,
    width: 464,
    height: 431,
    labelKo: '꿀',
  },
  {
    id: 'chocolate',
    url: `${INGREDIENTS_BASE_URL}02-cake-pantry.png`,
    sheetWidth: 1448,
    sheetHeight: 1086,
    x: 815,
    y: 569,
    width: 497,
    height: 461,
    labelKo: '초콜릿',
  },

  // ---- Baking appliances & separated mixer/oven components ----
  {
    id: 'mixer',
    url: `${INGREDIENTS_BASE_URL}03-baking-appliances.png`,
    sheetWidth: 1774,
    sheetHeight: 887,
    x: 115,
    y: 96,
    width: 641,
    height: 747,
    labelKo: '믹서',
  },
  {
    id: 'oven',
    url: `${INGREDIENTS_BASE_URL}03-baking-appliances.png`,
    sheetWidth: 1774,
    sheetHeight: 887,
    x: 897,
    y: 39,
    width: 807,
    height: 802,
    labelKo: '오븐',
  },
  {
    id: 'mixer_body',
    url: `${INGREDIENTS_BASE_URL}mixer-components.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 93,
    y: 21,
    width: 570,
    height: 690,
    labelKo: '믹서 본체',
  },
  {
    id: 'mixer_bowl',
    url: `${INGREDIENTS_BASE_URL}mixer-components.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 834,
    y: 185,
    width: 526,
    height: 418,
    labelKo: '믹서 볼',
  },
  {
    id: 'mixer_whisk',
    url: `${INGREDIENTS_BASE_URL}mixer-components.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 1628,
    y: 165,
    width: 388,
    height: 457,
    labelKo: '믹서 거품기',
  },
  {
    id: 'oven_body',
    url: `${INGREDIENTS_BASE_URL}oven-components.png`,
    sheetWidth: 1774,
    sheetHeight: 887,
    x: 113,
    y: 38,
    width: 738,
    height: 818,
    labelKo: '오븐 본체',
  },
  {
    id: 'oven_door',
    url: `${INGREDIENTS_BASE_URL}oven-components.png`,
    sheetWidth: 1774,
    sheetHeight: 887,
    x: 1009,
    y: 228,
    width: 590,
    height: 592,
    labelKo: '오븐 문',
  },

  // ---- Chicken & wrap (04-raw-chicken-and-wrap.png) ----
  {
    id: 'chicken',
    url: `${INGREDIENTS_BASE_URL}04-raw-chicken-and-wrap.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 68,
    y: 163,
    width: 577,
    height: 445,
    labelKo: '닭고기',
  },
  {
    id: 'tortilla',
    url: `${INGREDIENTS_BASE_URL}04-raw-chicken-and-wrap.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 783,
    y: 142,
    width: 581,
    height: 457,
    labelKo: '토르티야',
  },
  {
    id: 'chicken_cooked',
    url: `${INGREDIENTS_BASE_URL}04-raw-chicken-and-wrap.png`,
    sheetWidth: 2172,
    sheetHeight: 724,
    x: 1519,
    y: 170,
    width: 588,
    height: 436,
    labelKo: '구운 닭고기',
  },
];

const SPRITE_BY_ID = new Map<string, IngredientSpriteRect>(
  INGREDIENT_SPRITE_LIST.map((entry) => [entry.id, entry])
);

const TOKEN_ALIASES: Readonly<Record<string, string>> = {
  // Produce / Sushi / Seafood
  fish_raw: 'fish',
  fish_fillet: 'fish',
  salmon: 'fish',
  sashimi: 'fish',
  prawn: 'shrimp',
  shrimp_raw: 'shrimp',
  rice_raw: 'rice',
  steamed_rice: 'cooked_rice',
  seaweed: 'nori',
  nori_sheet: 'nori',
  lettuce_chopped: 'lettuce',
  tomato_chopped: 'tomato',
  cucumber_chopped: 'cucumber',
  noodles: 'pasta',
  dry_pasta: 'pasta',
  cooked_pasta: 'pasta',
  boiled_pasta: 'pasta',
  russet_potato: 'potato',
  yellow_onion: 'onion',
  sliced_mushroom: 'mushroom',
  sausage: 'pepperoni',

  // Burger / Meat / Cheese
  meat: 'beef',
  steak: 'beef',
  beef_raw: 'beef',
  patty: 'beef_patty',
  burger_patty: 'beef_patty',
  patty_raw: 'beef_patty_raw',
  cheese_slice: 'cheese',
  burger_bun: 'bun',

  // Pizza / Wrap / Poultry
  pizza_dough: 'dough',
  chicken_raw: 'chicken',
  raw_chicken: 'chicken',
  grilled_chicken: 'chicken_cooked',
  cooked_chicken: 'chicken_cooked',
  wrap: 'tortilla',
  burrito_wrap: 'tortilla',

  // Utensils / Appliances
  boiling_pot: 'pot',
  hob: 'pot',
  frying_pan: 'pan',
  pan_hob: 'pan',
  stove: 'burner',
  cooktop: 'burner',
  chopping_board: 'board',
  cutting_board: 'board',
  board_empty: 'board',
  chop: 'knife',
  knife_chop: 'knife',
  clean_plate: 'plate',
  dish: 'plate',
  plate_clean: 'plate',
  wash: 'sink',
  bamboo_steamer: 'steamer',
  stand_mixer: 'mixer',
  mixing_bowl: 'mixer',
  worktop: 'counter',
};

const ALL_ICON_IDS: readonly string[] = Object.freeze(
  INGREDIENT_SPRITE_LIST.map((entry) => entry.id)
);

function normalizeIconToken(rawToken: string): string {
  if (typeof rawToken !== 'string') return '';
  let normalized = rawToken.trim().toLowerCase();
  if (!normalized) return '';

  if (normalized.startsWith('blend:')) {
    normalized = normalized.slice('blend:'.length).trim();
  }
  normalized = normalized.replace(STATE_SUFFIX_PATTERN, '');
  return normalized.trim();
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function normalizeSizePx(sizePx: number): number {
  return Number.isFinite(sizePx) && sizePx > 0 ? sizePx : 28;
}

function buildClassAttr(extraClass: string): string {
  const trimmed = extraClass.trim();
  return trimmed ? `ingredient-sprite-icon ${trimmed}` : 'ingredient-sprite-icon';
}

export function resolveIngredientIcon(token: string): IngredientSpriteRect | null {
  const normalized = normalizeIconToken(token);
  if (!normalized) return null;

  const canonical = TOKEN_ALIASES[normalized] ?? normalized;
  return SPRITE_BY_ID.get(canonical) ?? null;
}

export function renderIngredientIconHtml(
  token: string,
  sizePx = 28,
  extraClass = '',
): string {
  const rect = resolveIngredientIcon(token);
  if (!rect) return '';

  const size = normalizeSizePx(sizePx);
  const className = escapeHtmlAttr(buildClassAttr(extraClass));
  const label = escapeHtmlAttr(rect.labelKo);
  const url = escapeHtmlAttr(rect.url);

  if (rect.isFullImage) {
    const px = Math.round(size);
    const style = `display:inline-block;width:${px}px;height:${px}px;object-fit:contain;vertical-align:middle;`;
    return `<img class="${className}" src="${url}" alt="${label}" aria-label="${label}" title="${label}" draggable="false" style="${style}" />`;
  }

  const scale = size / Math.max(rect.width, rect.height);
  const drawWidth = Math.max(1, Math.round(rect.width * scale));
  const drawHeight = Math.max(1, Math.round(rect.height * scale));
  const bgWidth = (rect.sheetWidth * scale).toFixed(2);
  const bgHeight = (rect.sheetHeight * scale).toFixed(2);
  const bgPosX = (rect.x * scale).toFixed(2);
  const bgPosY = (rect.y * scale).toFixed(2);

  const style =
    `display:inline-block;width:${drawWidth}px;height:${drawHeight}px;vertical-align:middle;` +
    `background-image:url('${url}');background-repeat:no-repeat;` +
    `background-size:${bgWidth}px ${bgHeight}px;` +
    `background-position:-${bgPosX}px -${bgPosY}px;`;

  return `<span class="${className}" role="img" aria-label="${label}" title="${label}" style="${style}"></span>`;
}

export function createIngredientIconElement(
  token: string,
  sizePx = 28,
  extraClass = '',
): HTMLElement | null {
  if (typeof document === 'undefined') return null;

  const rect = resolveIngredientIcon(token);
  if (!rect) return null;

  const size = normalizeSizePx(sizePx);
  const className = buildClassAttr(extraClass);

  if (rect.isFullImage) {
    const img = document.createElement('img');
    const px = Math.round(size);
    img.className = className;
    img.src = rect.url;
    img.alt = rect.labelKo;
    img.setAttribute('aria-label', rect.labelKo);
    img.title = rect.labelKo;
    img.draggable = false;
    img.style.display = 'inline-block';
    img.style.width = `${px}px`;
    img.style.height = `${px}px`;
    img.style.objectFit = 'contain';
    img.style.verticalAlign = 'middle';
    return img;
  }

  const scale = size / Math.max(rect.width, rect.height);
  const drawWidth = Math.max(1, Math.round(rect.width * scale));
  const drawHeight = Math.max(1, Math.round(rect.height * scale));
  const bgWidth = (rect.sheetWidth * scale).toFixed(2);
  const bgHeight = (rect.sheetHeight * scale).toFixed(2);
  const bgPosX = (rect.x * scale).toFixed(2);
  const bgPosY = (rect.y * scale).toFixed(2);

  const span = document.createElement('span');
  span.className = className;
  span.setAttribute('role', 'img');
  span.setAttribute('aria-label', rect.labelKo);
  span.title = rect.labelKo;
  span.style.display = 'inline-block';
  span.style.width = `${drawWidth}px`;
  span.style.height = `${drawHeight}px`;
  span.style.verticalAlign = 'middle';
  span.style.backgroundImage = `url('${rect.url}')`;
  span.style.backgroundRepeat = 'no-repeat';
  span.style.backgroundSize = `${bgWidth}px ${bgHeight}px`;
  span.style.backgroundPosition = `-${bgPosX}px -${bgPosY}px`;
  return span;
}

export function getAllIngredientIconIds(): readonly string[] {
  return ALL_ICON_IDS;
}
