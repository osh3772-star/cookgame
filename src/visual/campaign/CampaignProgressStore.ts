import type {
  CampaignLevelProgress,
  CampaignRunResult,
  CampaignStorage
} from './campaign-progress-types';

export type {
  CampaignLevelProgress,
  CampaignRunResult,
  CampaignStorage
} from './campaign-progress-types';

const DEFAULT_STORAGE_KEY = 'overcook.campaign.v1';
const SCHEMA_VERSION = 1;

type CampaignLoadStatus = 'empty' | 'loaded' | 'invalid' | 'unavailable';

interface CampaignProgressFileV1 {
  readonly schemaVersion: 1;
  readonly levels: readonly CampaignLevelProgress[];
}

const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:[zZ]|([+-])(\d{2}):?(\d{2}))$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidLevelId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidStars(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 4)
  );
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;

  const match = ISO_TIMESTAMP_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (month < 1 || month > 12) return false;
  if (day < 1 || day > daysInMonth(year, month)) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;

  if (match[8]) {
    const offsetHour = Number(match[9]);
    const offsetMinute = Number(match[10]);
    if (offsetHour > 14 || offsetMinute > 59) return false;
    if (offsetHour === 14 && offsetMinute !== 0) return false;
  }

  return Number.isFinite(Date.parse(value));
}

function cloneProgress(progress: CampaignLevelProgress): CampaignLevelProgress {
  return { ...progress };
}

function parseStoredProgress(value: unknown): CampaignLevelProgress | null {
  if (!isRecord(value)) return null;

  const levelId = value.levelId;
  const bestScore = value.bestScore;
  const bestStars = value.bestStars;
  const completed = value.completed;
  const playCount = value.playCount;
  const lastPlayedAt = value.lastPlayedAt;

  if (!isValidLevelId(levelId)) return null;
  if (typeof bestScore !== 'number' || !Number.isFinite(bestScore) || bestScore < 0) {
    return null;
  }
  if (!isValidStars(bestStars)) return null;
  if (typeof completed !== 'boolean') return null;
  if (
    typeof playCount !== 'number' ||
    !Number.isInteger(playCount) ||
    playCount < 0
  ) {
    return null;
  }
  if (!isValidIsoTimestamp(lastPlayedAt)) return null;

  return {
    levelId,
    bestScore,
    bestStars,
    completed,
    playCount,
    lastPlayedAt
  };
}

function validateRunResult(result: CampaignRunResult): void {
  if (!isRecord(result)) {
    throw new Error('Invalid campaign run result');
  }
  if (!isValidLevelId(result.levelId)) {
    throw new Error('Invalid campaign run result: levelId must be a non-empty string');
  }
  if (
    typeof result.score !== 'number' ||
    !Number.isFinite(result.score) ||
    result.score < 0
  ) {
    throw new Error('Invalid campaign run result: score must be a finite number >= 0');
  }
  if (!isValidStars(result.stars)) {
    throw new Error('Invalid campaign run result: stars must be null or an integer from 0 to 4');
  }
  if (typeof result.completed !== 'boolean') {
    throw new Error('Invalid campaign run result: completed must be a boolean');
  }
  if (!isValidIsoTimestamp(result.playedAt)) {
    throw new Error('Invalid campaign run result: playedAt must be a valid ISO timestamp');
  }
}

export class CampaignProgressStore {
  private readonly storage: CampaignStorage | null;
  private readonly storageKey: string;
  private readonly levels = new Map<string, CampaignLevelProgress>();
  private loadStatus: CampaignLoadStatus;

  constructor(storage: CampaignStorage | null, key?: string) {
    this.storage = storage;
    this.storageKey = key ?? DEFAULT_STORAGE_KEY;
    this.loadStatus = storage === null ? 'unavailable' : 'empty';
    this.loadOnce();
  }

  public getLevel(levelId: string): CampaignLevelProgress | null {
    if (!isValidLevelId(levelId)) return null;
    const progress = this.levels.get(levelId);
    return progress ? cloneProgress(progress) : null;
  }

  public getAll(): readonly CampaignLevelProgress[] {
    return Array.from(this.levels.values(), cloneProgress);
  }

  public recordResult(result: CampaignRunResult): {
    readonly progress: CampaignLevelProgress;
    readonly persisted: boolean;
  } {
    validateRunResult(result);

    const previous = this.levels.get(result.levelId);
    const previousBestStars = previous?.bestStars ?? null;
    const bestStars =
      result.stars === null
        ? previousBestStars
        : previousBestStars === null
          ? result.stars
          : Math.max(previousBestStars, result.stars);

    const progress: CampaignLevelProgress = {
      levelId: result.levelId,
      bestScore: previous ? Math.max(previous.bestScore, result.score) : result.score,
      bestStars,
      completed: (previous?.completed ?? false) || result.completed,
      playCount: (previous?.playCount ?? 0) + 1,
      lastPlayedAt: result.playedAt
    };

    this.levels.set(result.levelId, progress);

    return {
      progress: cloneProgress(progress),
      persisted: this.persist()
    };
  }

  public getLoadStatus(): 'empty' | 'loaded' | 'invalid' | 'unavailable' {
    return this.loadStatus;
  }

  private loadOnce(): void {
    if (this.storage === null) {
      this.loadStatus = 'unavailable';
      return;
    }

    let raw: string | null;
    try {
      raw = this.storage.getItem(this.storageKey);
    } catch {
      this.loadStatus = 'unavailable';
      return;
    }

    if (raw === null) {
      this.loadStatus = 'empty';
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      this.loadStatus = 'invalid';
      return;
    }

    if (
      !isRecord(parsed) ||
      parsed.schemaVersion !== SCHEMA_VERSION ||
      !Array.isArray(parsed.levels)
    ) {
      this.loadStatus = 'invalid';
      return;
    }

    const seenLevelIds = new Set<string>();
    for (const entry of parsed.levels) {
      const progress = parseStoredProgress(entry);
      if (!progress || seenLevelIds.has(progress.levelId)) continue;
      seenLevelIds.add(progress.levelId);
      this.levels.set(progress.levelId, progress);
    }

    this.loadStatus = 'loaded';
  }

  private persist(): boolean {
    if (this.storage === null) return false;

    const file: CampaignProgressFileV1 = {
      schemaVersion: SCHEMA_VERSION,
      levels: this.getAll()
    };

    try {
      this.storage.setItem(this.storageKey, JSON.stringify(file));
      return true;
    } catch {
      return false;
    }
  }
}
