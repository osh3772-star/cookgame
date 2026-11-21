// Campaign catalog star bands measured from the original Story 1-6 level card
// (Story 1-6 verification pack, PS4 capture 163226.png: 200 / 240 / 340 + greyed 4th slot 1050).
import { describe, expect, it } from 'vitest';
import { getCampaignLevel } from '../CampaignLevelCatalog';

describe('Campaign catalog star bands (reference-measured)', () => {
  it('Story 1-6 carries the measured bands 200/240/340 plus the 4th slot at 1050', () => {
    const entry = getCampaignLevel('story-1-6');
    expect(entry).not.toBeNull();
    expect(entry?.starScoreThresholds).toEqual([200, 240, 340]);
    expect(entry?.fourthStarScoreThreshold).toBe(1050);
  });

  it('courses without a measured card carry no star bands', () => {
    for (const id of ['story-1-1', 'story-4-4', 'kevin-5', 'tutorial']) {
      const entry = getCampaignLevel(id);
      expect(entry, id).not.toBeNull();
      expect(entry?.starScoreThresholds, id).toBeUndefined();
      expect(entry?.fourthStarScoreThreshold, id).toBeUndefined();
    }
  });
});
