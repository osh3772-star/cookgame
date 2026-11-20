//오버쿡드 2 프론트엔드 환경설정 저장소
//localStorage 키 'overcook.frontend.prefs.v1'에 안전하게 저장/로드한다.
//스토리지 불가·손상 JSON 시 안전한 기본값을 반환하며 모든 필드는 엄격 정규화한다.

export type FrontendQuality = 'low' | 'high';
export type FrontendCoopLayout = 'keyboard_pad' | 'pad_pad' | 'keyboard_keyboard';
export type FrontendSaveSlotId = 1 | 2 | 3;

export interface FrontendPrefs {
  readonly quality: FrontendQuality;
  readonly players: 1 | 2 | 3 | 4;
  readonly coop: FrontendCoopLayout;
  readonly volume: number; // 0 ~ 1
  readonly muted: boolean;
  readonly activeSlot: FrontendSaveSlotId;
}

const DEFAULT_PREFS: Readonly<FrontendPrefs> = {
  quality: 'low',
  players: 1,
  coop: 'keyboard_pad',
  volume: 0.25,
  muted: false,
  activeSlot: 1
};

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PREFS.volume;
  return Math.min(1, Math.max(0, value));
}

function normalizeQuality(value: unknown): FrontendQuality {
  return value === 'high' ? 'high' : 'low';
}

function normalizeCoopLayout(value: unknown): FrontendCoopLayout {
  if (value === 'pad_pad') return 'pad_pad';
  if (value === 'keyboard_keyboard') return 'keyboard_keyboard';
  return 'keyboard_pad';
}

function normalizePlayers(value: unknown): 1 | 2 | 3 | 4 {
  if (value === 2 || value === 3 || value === 4) return value;
  return 1;
}

function normalizeMuted(value: unknown): boolean {
  return value === true;
}

function normalizeActiveSlot(value: unknown): FrontendSaveSlotId {
  if (value === 2 || value === 3) return value;
  return 1;
}

function readPrefsFromStorage(storage: Storage | null): Partial<FrontendPrefs> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem('overcook.frontend.prefs.v1');
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as Partial<FrontendPrefs>;
    if (parsed === null || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function mergePrefs(base: FrontendPrefs, next: Partial<FrontendPrefs>): FrontendPrefs {
  return {
    quality: normalizeQuality(next?.quality ?? base.quality),
    players: normalizePlayers(next?.players ?? base.players),
    coop: normalizeCoopLayout(next?.coop ?? base.coop),
    volume: clampVolume(next?.volume ?? base.volume),
    muted: normalizeMuted(next?.muted ?? base.muted),
    activeSlot: normalizeActiveSlot(next?.activeSlot ?? base.activeSlot)
  };
}

export function getSlotStorageKey(slot: FrontendSaveSlotId): string {
  if (slot === 1) return 'oc2.campaign.progress.v1';
  if (slot === 2) return 'oc2.campaign.progress.v1.slot2';
  return 'oc2.campaign.progress.v1.slot3';
}

function getSafeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadFrontendPrefs(): FrontendPrefs {
  const raw = readPrefsFromStorage(getSafeLocalStorage());
  return mergePrefs(DEFAULT_PREFS, raw ?? {});
}

export function saveFrontendPrefs(patch: Partial<FrontendPrefs>): FrontendPrefs {
  const base = loadFrontendPrefs();
  const next = mergePrefs(base, patch ?? {});
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.setItem('overcook.frontend.prefs.v1', JSON.stringify(next));
    } catch {
      // 스토리지 쓰기 실패는 정규화된 반환값만 유지한다.
    }
  }
  return next;
}
