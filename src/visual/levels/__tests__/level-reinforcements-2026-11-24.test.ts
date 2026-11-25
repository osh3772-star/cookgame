import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import {
  STORY16_AIRBORNE_STUDY_V02_GLB_URL,
  story16AssetUrls
} from '../../fx/Story16StagePack';
import { Story13KitchenVisual } from '../Story13KitchenVisual';
import { Story22SkyVisual } from '../Story22SkyVisual';
import { Story23SkyVisual } from '../Story23SkyVisual';
import { story43BeltTilePlacements } from '../Story43BeltTileAssetLoader';
import { STORY43_CONVEYOR_SEGMENTS_DEV } from '../Story43KitchenLayout';
import { Story46MineKitchenVisual } from '../Story46MineKitchenVisual';
import { Story51RaftSceneAdapter } from '../Story51RaftSceneAdapter';
import { Story52FireSceneAdapter } from '../Story52FireSceneAdapter';
import { Story65KitchenVisual } from '../Story65KitchenVisual';
import { Story66KitchenVisual } from '../Story66KitchenVisual';
import {
  classifyDishPlatingStyle,
  Kitchen34InteractiveScene
} from '../../kitchen/Kitchen34InteractiveScene';
import { KitchenCameraRig } from '../../camera/KitchenCameraRig';
import { fitAndPlaceNorthWallGlb } from '../KitchenRoomFrame';

describe('2026-11-24 game visual, gameplay & UI reinforcements', () => {
  it('points Story 1-6 balloon pack to v02 corrected asset URL', () => {
    expect(STORY16_AIRBORNE_STUDY_V02_GLB_URL).toBe('/assets/astra/s16-airborne-study-v02.glb');
    expect(story16AssetUrls.balloon).toBe('/assets/astra/s16-airborne-study-v02.glb');
  });

  it('places Story 1-3 north awning/wall at negative Z and lower curb at positive Z', () => {
    const visual = new Story13KitchenVisual();
    const northBack = visual.root.getObjectByName('NorthBack');
    const lowerCurb = visual.root.getObjectByName('LowerCurb');
    expect(northBack).toBeDefined();
    expect(lowerCurb).toBeDefined();
    for (const child of northBack!.children) {
      expect(child.position.z).toBeLessThan(0);
    }
    for (const child of lowerCurb!.children) {
      expect(child.position.z).toBeGreaterThan(0);
    }
    visual.dispose();
  });

  it('builds wider sky horizon beds and south dining terrace on Story 2-2 and Story 2-3', () => {
    const s22 = new Story22SkyVisual({
      serve: { x: -4.4, z: 0 },
      prep: { x: 0, z: 0 },
      cook: { x: 4.4, z: 0 }
    });
    expect(s22.root.getObjectByName('Story22SkyHorizonBed')).toBeDefined();
    let hasWideSkyBackdrop = false;
    s22.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry?.type === 'PlaneGeometry') {
        const params = (m.geometry as THREE.PlaneGeometry).parameters;
        if (params.width >= 90 && params.height >= 42) hasWideSkyBackdrop = true;
      }
    });
    expect(hasWideSkyBackdrop).toBe(true);
    s22.dispose();

    const s23 = new Story23SkyVisual(0);
    expect(s23.root.getObjectByName('Story23SkyHorizonBed')).toBeDefined();
    expect(s23.root.getObjectByName('Story23SouthGuestDiningTerrace')).toBeDefined();
    s23.dispose();
  });

  it('covers all 4 conveyor corner cells in Story 4-3 belt tile placements', () => {
    const placements = story43BeltTilePlacements(STORY43_CONVEYOR_SEGMENTS_DEV);
    const corners: readonly (readonly [number, number])[] = [
      [-5.95, -2.45],
      [5.95, -2.45],
      [-5.95, 2.45],
      [5.95, 2.45]
    ];
    for (const [cx, cz] of corners) {
      const hit = placements.some((p) => Math.hypot(p.x - cx, p.z - cz) < 0.08);
      expect(hit, `Missing corner tile at (${cx}, ${cz})`).toBe(true);
    }
  });

  it('skips duplicate procedural station plinths when Story 4-6 uses external stations', () => {
    const ext = new Story46MineKitchenVisual({ useExternalStations: true });
    expect(ext.stationAnchorRoot.children).toHaveLength(0);
    ext.dispose();
  });

  it('builds fixed quay bank decks in Story 5-1 and full basket deck + sky horizon in Story 5-2', () => {
    const s51 = new Story51RaftSceneAdapter({ loadShellGlb: false });
    expect(s51.root.getObjectByName('Story51LeftQuayDeck')).toBeDefined();
    expect(s51.root.getObjectByName('Story51RightQuayDeck')).toBeDefined();
    s51.dispose();

    const s52 = new Story52FireSceneAdapter({ loadAssets: true });
    expect(s52.root.getObjectByName('Story52MainBasketWoodDeck')).toBeDefined();
    expect(s52.root.getObjectByName('Story52SkyHorizonBed')).toBeDefined();
    s52.dispose();
  });

  it('mounts and disposes Story 6-5 and Story 6-6 runner visuals cleanly', () => {
    const s65 = new Story65KitchenVisual();
    expect(s65.root.name).toBe('Story65KitchenVisual');
    s65.dispose();

    const s66 = new Story66KitchenVisual();
    expect(s66.root.name).toBe('Story66KitchenVisual');
    s66.dispose();
  });

  it('classifies burger, pasta, burrito, and salad plating styles and mounts diners on course switch', () => {
    expect(classifyDishPlatingStyle(['bun', 'beef', 'cheese', 'lettuce'])).toBe('burger');
    expect(classifyDishPlatingStyle(['pasta', 'tomato'])).toBe('pasta');
    expect(classifyDishPlatingStyle(['tortilla', 'rice', 'beef'])).toBe('burrito');
    expect(classifyDishPlatingStyle(['lettuce', 'tomato', 'cucumber'])).toBe('ring');

    const scene = new Kitchen34InteractiveScene();
    expect(scene.rootGroup.getObjectByName('CourseDinerDecoratorRoot')).toBeDefined();
    scene.setStory11CourseActive(true);
    const diners = scene.rootGroup.getObjectByName('CourseDinerDecoratorRoot');
    expect(diners!.children.length).toBeGreaterThan(0);
    scene.setStory11CourseActive(false);
    expect(diners!.children).toHaveLength(0);
    scene.dispose();
  });

  it('applies bounded trauma camera shake that decays back to exact baseline pose', () => {
    const rig = new KitchenCameraRig();
    const cam = rig.getActiveCamera() as THREE.OrthographicCamera;
    const basePos = cam.position.clone();

    rig.addTrauma(0.5);
    expect(rig.getTrauma()).toBeCloseTo(0.5, 4);
    rig.update(0.016);
    expect(cam.position.distanceTo(basePos)).toBeGreaterThan(0);

    for (let i = 0; i < 40; i += 1) {
      rig.update(0.05);
    }
    expect(rig.getTrauma()).toBe(0);
    expect(cam.position.distanceTo(basePos)).toBeLessThan(1e-6);
    rig.dispose();
  });

  it('verifies all newly referenced UI/HUD/worldmap PNGs exist under public/assets/frontend/', () => {
    const requiredAssets = [
      'public/assets/frontend/hud/oc2-hud-order-oven-step-icon-v01.png',
      'public/assets/frontend/hud/oc2-hud-order-pot-step-icon-v01.png',
      'public/assets/frontend/hud/oc2-hud-order-skillet-step-icon-v01.png',
      'public/assets/frontend/hud/oc2-hud-score-spark-v01.png',
      'public/assets/frontend/hud/oc2-hud-station-fire-warning-tile-v01.png',
      'public/assets/frontend/hud/oc2-ui-new-chef-unlock-glint-v01.png',
      'public/assets/frontend/horde/oc2-ui-horde-wave-toast-badge-v01.png',
      'public/assets/frontend/horde/oc2-ui-horde-fortress-health-tower-v01.png',
      'public/assets/frontend/worldmap/oc2-ui-worldmap-home-marker-v01.png',
      'public/assets/frontend/worldmap/oc2-ui-worldmap-mode-badge-v01.png',
      'public/assets/frontend/ingredients/07-blender-3d-ingredients.png',
      'public/assets/frontend/ingredients/12-base-food-starters.png',
      'public/assets/astra/s16-airborne-study-v02.glb'
    ];
    for (const rel of requiredAssets) {
      expect(fs.existsSync(path.resolve(process.cwd(), rel)), `Missing staged asset ${rel}`).toBe(true);
    }
  });

  it('uses straight front-on camera yaw=0 and snaps Blender northwall GLBs flush behind room minZ', () => {
    const rig = new KitchenCameraRig();
    expect(rig.getYawRad()).toBe(0);
    rig.dispose();

    const sampleWall = new THREE.Mesh(new THREE.BoxGeometry(20, 4, 2));
    const roomBounds = { minX: -6, maxX: 6, minZ: -4, maxZ: 4 };
    fitAndPlaceNorthWallGlb(sampleWall, roomBounds, 0);
    sampleWall.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sampleWall);
    expect(box.max.z).toBeLessThanOrEqual(roomBounds.minZ + 1e-3);
    expect(box.max.z).toBeCloseTo(roomBounds.minZ - 0.02, 2);
    expect(box.min.y).toBeCloseTo(-0.08, 2);
  });

  it('verifies connected 3D worldmap and flush northwall GLBs exist with valid glTF binary headers', () => {
    const requiredGlbs = [
      'public/assets/frontend/worldmap/worldmap-story-connected-v052.glb',
      'public/assets/frontend/worldmap/worldmap-truck-pontoons-v052.glb',
      'public/assets/frontend/worldmap/worldmap-dlc-3d-v052.glb',
      'public/assets/frontend/worldmap/worldmap-extras-3d-v052.glb',
      'public/assets/astra/oc2-royal-castle-northwall-v1.glb',
      'public/assets/astra/oc2-fortress-throne-northwall-v1.glb',
      'public/assets/astra/oc2-mine-timber-northwall-v1.glb',
      'public/assets/astra/oc2-bistro-hall-northwall-v1.glb'
    ];
    for (const rel of requiredGlbs) {
      const full = path.resolve(process.cwd(), rel);
      expect(fs.existsSync(full), `Missing GLB ${rel}`).toBe(true);
      const header = fs.readFileSync(full).subarray(0, 4).toString('ascii');
      expect(header, `Invalid GLB header in ${rel}`).toBe('glTF');
    }
  });
});
