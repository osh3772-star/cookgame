import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Story43FloorVisual } from '../Story43FloorVisual';
import { STORY43_CHASM_DEV, STORY43_FLOOR_RECTS_DEV } from '../Story43KitchenLayout';
import { Story44FloorVisual } from '../Story44FloorVisual';
import { STORY44_FLOOR_RECTS_DEV } from '../Story44KitchenLayout';

describe('Story 4-3 and 4-4 floor visuals (Bug D5)', () => {
  it('Story43FloorVisual renders every authored floor rect flush at/below y=0 and leaves the central chasm open', () => {
    const visual = new Story43FloorVisual();
    visual.root.updateMatrixWorld(true);

    for (const rect of STORY43_FLOOR_RECTS_DEV) {
      const obj = visual.root.getObjectByName(rect.id);
      expect(obj, rect.id).toBeTruthy();
      const box = new THREE.Box3().setFromObject(obj!);
      expect(box.min.x).toBeCloseTo(rect.minX, 3);
      expect(box.max.x).toBeCloseTo(rect.maxX, 3);
      expect(box.min.z).toBeCloseTo(rect.minZ, 3);
      expect(box.max.z).toBeCloseTo(rect.maxZ, 3);
      if (rect.kind === 'conveyor_bridge') {
        expect(box.max.y).toBeCloseTo(-0.004, 4);
      } else {
        expect(box.max.y).toBeCloseTo(0, 4);
      }
    }

    const chasmWater = visual.root.getObjectByName('s43_swamp_chasm_water');
    expect(chasmWater).toBeTruthy();
    const chasmBox = new THREE.Box3().setFromObject(chasmWater!);
    expect(chasmBox.max.y).toBeLessThan(-0.4);
    expect(chasmBox.min.x).toBeLessThanOrEqual(STORY43_CHASM_DEV.minX);
    expect(chasmBox.max.x).toBeGreaterThanOrEqual(STORY43_CHASM_DEV.maxX);

    visual.dispose();
    expect(visual.root.children).toHaveLength(0);
  });

  it('Story44FloorVisual renders both temple islands at y=0 and leaves the river channel open under the rope bridges', () => {
    const visual = new Story44FloorVisual();
    visual.root.updateMatrixWorld(true);

    for (const side of ['leftKitchen', 'rightKitchen'] as const) {
      const rect = STORY44_FLOOR_RECTS_DEV[side];
      const obj = visual.root.getObjectByName(rect.id);
      expect(obj, rect.id).toBeTruthy();
      const box = new THREE.Box3().setFromObject(obj!);
      expect(box.min.x).toBeCloseTo(rect.minX, 3);
      expect(box.max.x).toBeCloseTo(rect.maxX, 3);
      expect(box.min.z).toBeCloseTo(rect.minZ, 3);
      expect(box.max.z).toBeCloseTo(rect.maxZ, 3);
      expect(box.max.y).toBeCloseTo(0, 4);
    }

    expect(visual.root.getObjectByName(STORY44_FLOOR_RECTS_DEV.northBridge.id)).toBeUndefined();
    expect(visual.root.getObjectByName(STORY44_FLOOR_RECTS_DEV.southBridge.id)).toBeUndefined();

    const river = visual.root.getObjectByName('s44_swamp_river_channel');
    expect(river).toBeTruthy();
    const riverBox = new THREE.Box3().setFromObject(river!);
    expect(riverBox.max.y).toBeLessThan(-0.4);

    for (const curbName of ['s44_left_outer_rail_curb', 's44_right_outer_rail_curb'] as const) {
      const curb = visual.root.getObjectByName(curbName);
      expect(curb, curbName).toBeTruthy();
      const curbBox = new THREE.Box3().setFromObject(curb!);
      expect(curbBox.max.y).toBeLessThan(0);
      expect(curbBox.max.y).toBeGreaterThan(-0.02);
    }

    visual.dispose();
    expect(visual.root.children).toHaveLength(0);
  });
});
