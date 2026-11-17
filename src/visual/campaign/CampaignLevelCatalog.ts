export interface CampaignLevelEntry {
  readonly id: string;
  readonly campaign: 'base';
  readonly kind: 'tutorial' | 'story' | 'kevin';
  readonly world: number | null;
  readonly number: number;
  readonly title: string;
  readonly implementation: 'available' | 'planned';
  readonly launchPath: string | null;
}

function storyEntry(world: number, number: number): CampaignLevelEntry {
  const id = `story-${world}-${number}`;
  return {
    id,
    campaign: 'base',
    kind: 'story',
    world,
    number,
    title: `스토리 ${world}-${number}`,
    implementation: world === 1 && number === 6 ? 'available' : 'planned',
    launchPath: world === 1 && number === 6 ? '/fixtures/web/story-1-6/?quality=low' : null,
  };
}

function kevinEntry(kevinNumber: number): CampaignLevelEntry {
  return {
    id: `kevin-${kevinNumber}`,
    campaign: 'base',
    kind: 'kevin',
    world: null,
    number: kevinNumber,
    title: `Kevin ${kevinNumber}`,
    implementation: 'planned',
    launchPath: null,
  };
}

const BASE_CAMPAIGN_LEVELS: readonly CampaignLevelEntry[] = [
  // 튜토리얼
  {
    id: 'tutorial',
    campaign: 'base',
    kind: 'tutorial',
    world: null,
    number: 0,
    title: '튜토리얼',
    implementation: 'planned',
    launchPath: null,
  },
  // world1..6 각 story1..6 (36개)
  ...Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 6 }, (_, n) => storyEntry(w + 1, n + 1))
  ).flat(),
  // Kevin 1..8 (8개)
  ...Array.from({ length: 8 }, (_, i) => kevinEntry(i + 1)),
];

export function getBaseCampaignLevels(): readonly CampaignLevelEntry[] {
  return BASE_CAMPAIGN_LEVELS.map((entry) => ({ ...entry }));
}

export function getCampaignLevel(id: string): CampaignLevelEntry | null {
  if (!id) return null;
  const entry = BASE_CAMPAIGN_LEVELS.find((e) => e.id === id);
  return entry ? { ...entry } : null;
}
