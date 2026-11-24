import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import manifestJson from '../../../../handoff/fubuki/oc2-glb-manifest-2026-11-21_v2.json';
import {
  flattenWrappedStageRoot,
  STORY16_AIRBORNE_STUDY_V02_GLB_URL
} from '../../fx/Story16StagePack';
import { adaptExternalStageScene } from '../../story16/Story16ExternalAdapter';
import { getStageLayout } from '../../story16/story-1-6-config';
import {
  loadOc2Glb25Asset,
  OC2_GLB25_DECISIONS,
  OC2_GLB25_MANIFEST
} from '../Oc2Glb25AssetLoader';
import { getKitchenRecipeTicketGuide } from '../../campaign/KitchenRecipeTicketGuide';

describe('oc2-glb25 manifest, assets, and root flattening', () => {
  it('ships all 25 GLBs in public/assets/astra with exact size, MD5, and SHA-256 matching v2 manifest', () => {
    expect(OC2_GLB25_MANIFEST).toHaveLength(25);
    expect(manifestJson.entries).toHaveLength(25);

    for (const manifestEntry of manifestJson.entries) {
      const codeEntry = OC2_GLB25_MANIFEST.find((item) => item.glbName === manifestEntry.glb_name);
      expect(codeEntry).toBeDefined();
      expect(codeEntry!.mapId).toBe(manifestEntry.map_id);
      expect(codeEntry!.courseId).toBe(manifestEntry.course_id);
      expect(codeEntry!.fileSizeBytes).toBe(manifestEntry.file_size_bytes);
      expect(codeEntry!.md5).toBe(manifestEntry.pc_md5);
      expect(codeEntry!.sha256).toBe(manifestEntry.sha256);
      expect(codeEntry!.url).toBe(`/assets/astra/${manifestEntry.glb_name}`);

      const publicPath = join('public/assets/astra', manifestEntry.glb_name);
      const st = statSync(publicPath);
      expect(st.size).toBe(manifestEntry.file_size_bytes);

      const bytes = readFileSync(publicPath);
      const md5 = createHash('md5').update(bytes).digest('hex');
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      expect(md5).toBe(manifestEntry.pc_md5);
      expect(sha256).toBe(manifestEntry.sha256);
    }
  });

  it('flattens S16_AirborneStudy wrapper in s16-airborne-study-v02.glb so all 17 balloon contract nodes sit at root level', async () => {
    expect(STORY16_AIRBORNE_STUDY_V02_GLB_URL).toBe('/assets/astra/s16-airborne-study-v02.glb');
    const bytes = readFileSync('public/assets/astra/s16-airborne-study-v02.glb');
    const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');

    expect(gltf.scene.children).toHaveLength(1);
    expect(gltf.scene.children[0].name).toBe(OC2_GLB25_DECISIONS.story16WrapperRootName);

    flattenWrappedStageRoot(gltf.scene);

    expect(gltf.scene.children).toHaveLength(17);
    expect(gltf.scene.getObjectByName(OC2_GLB25_DECISIONS.story16WrapperRootName)).toBeUndefined();
    expect(gltf.scene.getObjectByName('balloon_scenery')).toBeDefined();

    for (const stage of ['balloon', 'balloon_storm', 'descent'] as const) {
      const report = adaptExternalStageScene(gltf.scene, getStageLayout(stage));
      expect(report.missingStationIds).toEqual([]);
      expect(report.missingFxHookIds).toEqual([]);
      expect(report.externalSceneAttached).toBe(true);
    }
  });

  it('keeps the 7 confirmed engineering decisions and returns null safely in headless runtime', async () => {
    expect(OC2_GLB25_DECISIONS.story26TurntableScale).toBe(1.0);
    expect(OC2_GLB25_DECISIONS.story51PlankLanesScale).toBe(1.0);
    expect(OC2_GLB25_DECISIONS.horde12OvenScale).toBe(1.0);
    expect(OC2_GLB25_DECISIONS.story52BurnerHousingScale).toBe(0.8);
    expect(OC2_GLB25_DECISIONS.story41CurbRoadBoundaryX).toBe(2.1);
    expect(OC2_GLB25_DECISIONS.story22RoofVentParentGroup).toBe('Story22ExternalBackground');
    expect(OC2_GLB25_DECISIONS.story43MossWallParentGroup).toBe('Story43MossPerimeterWalls');
    expect(OC2_GLB25_DECISIONS.surf34BoardwalkParentGroup).toBe('surf34_boardwalk_trim_group');

    const result = await loadOc2Glb25Asset('s26-turntable-rail-trim-v01.glb');
    expect(result).toBeNull();
  });

  it('resolves Surf 3-4 DLC recipe ticket guides instead of returning unknown recipe labels', () => {
    for (const recipeId of [
      'surf.skewer.tomato_chicken',
      'surf.smoothie.banana',
      'surf.smoothie.banana_pineapple',
      'surf.smoothie.strawberry'
    ]) {
      const guide = getKitchenRecipeTicketGuide(recipeId);
      expect(guide).not.toBeNull();
      expect(guide!.ingredients.length).toBeGreaterThan(0);
    }
  });
});
