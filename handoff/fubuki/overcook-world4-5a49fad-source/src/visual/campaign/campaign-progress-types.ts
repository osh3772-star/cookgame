export interface CampaignStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface CampaignLevelProgress {
  readonly levelId: string;
  readonly bestScore: number;
  readonly bestStars: number | null;
  readonly completed: boolean;
  readonly playCount: number;
  readonly lastPlayedAt: string;
}

export interface CampaignRunResult {
  readonly levelId: string;
  readonly score: number;
  readonly stars: number | null;
  readonly completed: boolean;
  readonly playedAt: string;
}
