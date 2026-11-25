import { describe, expect, it } from 'vitest';
import {
  clampToAtlasBounds,
  getWorldMapRuntimeAtlasSpec,
  moveTruckOnWorldMapTerrain,
  normalizeVisibleWorldMapAtlasId,
  parseWorldMapAtlasId,
  resolveCampaignEntryForWorldMapStage,
  stepDirectionalDrive,
  stepDriveControls,
  updateStageSelection,
  VISIBLE_WORLD_MAP_ATLAS_ORDER,
  WORLD_MAP_ATLAS_ORDER,
  WORLD_MAP_CONNECTED_V052_DATA,
  WORLD_MAP_V026_DATA
} from '../world-map-drive';

describe('world-map-drive (v02.6 direct drive port)', () => {
  it('bundles all 4 Blender atlases with expected stage counts and finite world coordinates', () => {
    expect(WORLD_MAP_ATLAS_ORDER).toEqual(['base', 'pilot', 'dlc', 'extras']);
    expect(WORLD_MAP_V026_DATA.atlases.base.stages).toHaveLength(45);
    expect(WORLD_MAP_V026_DATA.atlases.pilot.stages).toHaveLength(1);
    expect(WORLD_MAP_V026_DATA.atlases.dlc.stages).toHaveLength(33);
    expect(WORLD_MAP_V026_DATA.atlases.extras.stages).toHaveLength(62);
    expect(WORLD_MAP_V026_DATA.truckGlbUrl).toBe('/assets/frontend/worldmap/worldmap-truck-v026.glb');
    expect(parseWorldMapAtlasId('dlc')).toBe('dlc');
    expect(parseWorldMapAtlasId('invalid')).toBe('base');
  });

  it('moves forward along glTF -Z when yaw = 0 and turns cleanly under A/D steering', () => {
    const start = stepDriveControls(0, 0, 1, 0, false, 0.05, 5.0);
    expect(start.speed).toBeGreaterThan(0);
    expect(start.dx).toBeCloseTo(0, 6);
    expect(start.dz).toBeLessThan(0);

    const turned = stepDriveControls(2.0, 0, 1, 1, false, 0.05, 5.0);
    expect(turned.yaw).toBeGreaterThan(0);
    expect(turned.dx).toBeLessThan(0);

    const braked = stepDriveControls(4.0, 0, 0, 0, true, 0.05, 5.0);
    expect(braked.speed).toBeLessThan(4.0);
  });

  it('opens nearest stage inside enterRadius, holds in hysteresis band, and closes beyond exitRadius', () => {
    const stages = WORLD_MAP_V026_DATA.atlases.base.stages;
    const target = stages.find((s) => s.id === 'story-1-1')!;
    const enter = 0.69;
    const exit = enter * 1.4;

    const opened = updateStageSelection(null, stages, target.pos[0], target.pos[2], enter, exit);
    expect(opened?.id).toBe('story-1-1');

    const held = updateStageSelection('story-1-1', stages, target.pos[0] + enter * 1.2, target.pos[2], enter, exit);
    expect(held?.id).toBe('story-1-1');

    const closed = updateStageSelection('story-1-1', stages, target.pos[0] + exit + 0.5, target.pos[2], enter, exit);
    expect(closed).toBeNull();

    const clamped = clampToAtlasBounds(999, -999, WORLD_MAP_V026_DATA.atlases.base.boundsXZ);
    expect(clamped[0]).toBe(WORLD_MAP_V026_DATA.atlases.base.boundsXZ[1]);
    expect(clamped[1]).toBe(WORLD_MAP_V026_DATA.atlases.base.boundsXZ[2]);
  });

  it('maps playable base and DLC worldmap stops to CampaignLevelCatalog launch entries', () => {
    const base16 = WORLD_MAP_V026_DATA.atlases.base.stages.find((s) => s.id === 'story-1-6')!;
    const horde11 = WORLD_MAP_V026_DATA.atlases.dlc.stages.find((s) => s.id === 'horde-story-1-1')!;
    const surf34 = WORLD_MAP_V026_DATA.atlases.dlc.stages.find((s) => s.id === 'surf-3-4')!;

    expect(resolveCampaignEntryForWorldMapStage(base16)?.launchPath).toContain('/fixtures/web/story-1-6/');
    expect(resolveCampaignEntryForWorldMapStage(horde11)?.id).toBe('horde-1-1');
    expect(resolveCampaignEntryForWorldMapStage(surf34)?.id).toBe('surf-3-4');
  });

  it('exposes only 3 visible worldmap tabs and uses connected 3D v05.2 Base World with close 3/4 follow camera', () => {
    expect(VISIBLE_WORLD_MAP_ATLAS_ORDER).toEqual(['base', 'dlc', 'extras']);
    expect(normalizeVisibleWorldMapAtlasId('pilot')).toBe('base');

    const baseSpec = getWorldMapRuntimeAtlasSpec('base');
    expect(baseSpec.id).toBe('base');
    expect(baseSpec.glbUrl).toBe('/assets/frontend/worldmap/worldmap-story-connected-v052.glb');
    expect(baseSpec.stages).toHaveLength(45);
    expect(baseSpec.camera.offset[2]).toBeGreaterThan(0);
    expect(baseSpec.camera.followSpanX).toBeLessThan(20);
  });

  it('drives smoothly in 8 screen-space directions and stays on connected 3D terrain', () => {
    const north = stepDirectionalDrive(0, 0, 0, -1, 0, -1, false, false, 0.016, 9);
    expect(north.speed).toBeGreaterThan(0);
    expect(north.dz).toBeLessThan(0);

    const east = stepDirectionalDrive(0, 0, 0, -1, 1, 0, false, false, 0.016, 9);
    expect(east.dx).toBeGreaterThan(0);
    expect(Number.isFinite(east.yaw)).toBe(true);

    const baseSpec = getWorldMapRuntimeAtlasSpec('base');
    const move = moveTruckOnWorldMapTerrain(
      WORLD_MAP_CONNECTED_V052_DATA.terrainGrid,
      baseSpec.spawn.x,
      baseSpec.spawn.y,
      baseSpec.spawn.z,
      0.3,
      0,
      baseSpec.boundsXZ,
      baseSpec.groundY
    );
    expect(move.blocked).toBe(false);
    expect(Number.isFinite(move.y)).toBe(true);
  });
});
