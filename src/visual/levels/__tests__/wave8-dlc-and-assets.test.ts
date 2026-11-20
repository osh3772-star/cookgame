// @vitest-environment node

import { existsSync, readFileSync } from 'fs';
import { createHash } from 'crypto';
import { describe, expect, it } from 'vitest';
import {
  getBaseCampaignLevels,
  getHordeCampaignLevels,
  getSurfCampaignLevels,
  getCampaignLevel,
} from '../../campaign/CampaignLevelCatalog';
import {
  STORY16_W12_SALAD_PROPS_GLB_URL,
  STORY16_W12_SALAD_PROPS_GLB_SHA256,
} from '../../story16/Story16SaladPropsAssetLoader';
import {
  STORY33_STONE_FLOOR_GLB_URL,
  STORY33_STONE_FLOOR_GLB_SHA256,
} from '../../levels/Story33StoneFloorAssetLoader';

function sha256File(filePath: string): string {
  const buffer = readFileSync(filePath);
  return createHash('sha256').update(buffer).digest('hex');
}

function readFirstBytes(filePath: string, count: number): Buffer {
  return readFileSync(filePath).subarray(0, count);
}

describe('Wave 8-D: Asset integrity and DLC catalog tests', () => {
  it('Wave 12 Salad Props GLB integrity', () => {
    expect(STORY16_W12_SALAD_PROPS_GLB_URL).toBe('/assets/story-1-6/w12-salad-props.glb');
    const filePath = 'public' + STORY16_W12_SALAD_PROPS_GLB_URL;
    expect(existsSync(filePath)).toBe(true);
    const magicBytes = readFirstBytes(filePath, 4);
    expect(magicBytes[0]).toBe(0x67);
    expect(magicBytes[1]).toBe(0x6C);
    expect(magicBytes[2]).toBe(0x54);
    expect(magicBytes[3]).toBe(0x46);
    expect(sha256File(filePath)).toBe(STORY16_W12_SALAD_PROPS_GLB_SHA256);
  });

  it('Story 3-3 Stone Floor GLB integrity', () => {
    expect(STORY33_STONE_FLOOR_GLB_URL).toBe('/assets/astra/story33-floor-seam-8x4.glb');
    const filePath = 'public' + STORY33_STONE_FLOOR_GLB_URL;
    expect(existsSync(filePath)).toBe(true);
    const magicBytes = readFirstBytes(filePath, 4);
    expect(magicBytes[0]).toBe(0x67);
    expect(magicBytes[1]).toBe(0x6C);
    expect(magicBytes[2]).toBe(0x54);
    expect(magicBytes[3]).toBe(0x46);
    expect(sha256File(filePath)).toBe(STORY33_STONE_FLOOR_GLB_SHA256);
  });

  it('New DLC entries in CampaignLevelCatalog', () => {
    const horde12 = getCampaignLevel('horde-1-2');
    expect(horde12).not.toBeNull();
    expect(horde12?.campaign).toBe('hangry_horde');
    expect(horde12?.launchPath).toContain('course_dlc_hangry_horde_1_2_roast');

    const surfKevin1 = getCampaignLevel('surf-kevin-1');
    expect(surfKevin1).not.toBeNull();
    expect(surfKevin1?.campaign).toBe('surf_n_turf');
    expect(surfKevin1?.launchPath).toContain('course_surf_kevin_1_pool_platform');

    expect(getHordeCampaignLevels().length).toBeGreaterThanOrEqual(2);
    expect(getSurfCampaignLevels().length).toBeGreaterThanOrEqual(2);
  });

  it('Base campaign catalog stability', () => {
    const baseLevels = getBaseCampaignLevels();
    const baseIds = baseLevels.map((entry) => entry.id);

    expect(baseIds).toContain('story-1-1');
    expect(baseIds).toContain('story-1-6');
    expect(baseIds).not.toContain('horde-1-2');
    expect(baseIds).not.toContain('surf-kevin-1');
  });
});
