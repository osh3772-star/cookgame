import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  COURSE_DINER_PLACEMENTS_DEV,
  CourseDinerDecorator,
  DINER_GROUND_OFFSET_Y,
  DINER_MODEL_URLS,
  type DinerCourseKey,
  type DinerModelId
} from '../CourseDinerDecorator';
import { STORY52_MOVEMENT_BOUNDS_DEV } from '../Story52KitchenLayout';
import { SURF_KEVIN1_MOVEMENT_BOUNDS_DEV } from '../SurfKevin1KitchenLayout';

interface DinerManifestEntry {
  readonly id: string;
  readonly url: string;
  readonly byteSize: number;
  readonly sha256: string;
}

interface DinerManifestJson {
  readonly entries: Readonly<Record<string, DinerManifestEntry>>;
}

function isOutsideBoundsXZ(
  x: number,
  z: number,
  bounds: { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number },
  margin = 0.25
): boolean {
  return (
    x < bounds.minX - margin ||
    x > bounds.maxX + margin ||
    z < bounds.minZ - margin ||
    z > bounds.maxZ + margin
  );
}

describe('CourseDinerDecorator & diner-manifest staging', () => {
  it('verifies all 15 diner GLBs exist on disk and match DINER_MODEL_URLS and diner-manifest.json', () => {
    const manifestPath = path.resolve(process.cwd(), 'public/assets/diners/diner-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as DinerManifestJson;

    const modelIds = Object.keys(DINER_MODEL_URLS) as DinerModelId[];
    expect(modelIds).toHaveLength(15);

    for (const id of modelIds) {
      const url = DINER_MODEL_URLS[id];
      expect(url.startsWith('/assets/diners/')).toBe(true);
      const glbPath = path.resolve(process.cwd(), 'public', url.replace(/^\//, ''));
      expect(fs.existsSync(glbPath), `Missing GLB ${glbPath}`).toBe(true);
      expect(manifest.entries[id]).toBeDefined();
      expect(manifest.entries[id]!.url).toBe(url);
      expect(manifest.entries[id]!.byteSize).toBeGreaterThan(0);
      expect(typeof DINER_GROUND_OFFSET_Y[id]).toBe('number');
    }
  });

  it('keeps exterior diner placements strictly outside playable movement bounds', () => {
    for (const spec of COURSE_DINER_PLACEMENTS_DEV.story52) {
      expect(
        isOutsideBoundsXZ(spec.position[0], spec.position[2], STORY52_MOVEMENT_BOUNDS_DEV, 0.3)
      ).toBe(true);
    }
    for (const spec of COURSE_DINER_PLACEMENTS_DEV.surfKevin1) {
      expect(
        isOutsideBoundsXZ(spec.position[0], spec.position[2], SURF_KEVIN1_MOVEMENT_BOUNDS_DEV, 0.3)
      ).toBe(true);
    }
    // Generic W1 urban bounds |x|<=3.9, |z|<=3.5
    for (const key of ['story11', 'story12', 'story13'] as const) {
      for (const spec of COURSE_DINER_PLACEMENTS_DEV[key]) {
        expect(
          isOutsideBoundsXZ(spec.position[0], spec.position[2], { minX: -3.9, maxX: 3.9, minZ: -3.5, maxZ: 3.5 }, 0.3)
        ).toBe(true);
      }
    }
  });

  it('activates, updates, and disposes cleanly in headless Node for every diner course', () => {
    const decorator = new CourseDinerDecorator();
    const keys = Object.keys(COURSE_DINER_PLACEMENTS_DEV) as DinerCourseKey[];
    expect(keys.length).toBeGreaterThanOrEqual(25);

    for (const key of keys) {
      decorator.setActiveCourse(key);
      expect(decorator.getActiveCourseKey()).toBe(key);
      expect(decorator.getActiveDinerCount()).toBe(COURSE_DINER_PLACEMENTS_DEV[key].length);
      expect(decorator.root.children.length).toBe(COURSE_DINER_PLACEMENTS_DEV[key].length);
      decorator.update(1.25, 1 / 60);
    }

    decorator.setActiveCourse(null);
    expect(decorator.getActiveCourseKey()).toBeNull();
    expect(decorator.getActiveDinerCount()).toBe(0);
    expect(decorator.root.children.length).toBe(0);

    decorator.dispose();
    decorator.setActiveCourse('story11');
    expect(decorator.getActiveDinerCount()).toBe(0);
  });
});
