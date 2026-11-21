import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

// Headless: the restaurant environment must never fetch.
vi.mock('../RestaurantEnvironmentAsset', () => ({
  RestaurantEnvironmentPart: {},
  loadRestaurantEnvironmentAsset: () => new Promise(() => undefined)
}));

import { Story11KitchenVisual } from '../Story11KitchenVisual';
import { STORY11_CORNER_COUNTERS_DEV } from '../Story11KitchenCourse';

function makeModel(): THREE.Object3D {
  // A 0.9 x 0.8 x 0.9 counter whose origin is off-centre, to prove the fit re-centres it.
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), new THREE.MeshBasicMaterial());
  mesh.position.set(0.1, 0.4, -0.05);
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

function cornerNodes(root: THREE.Object3D): { models: THREE.Object3D[]; boxes: THREE.Mesh[] } {
  const models: THREE.Object3D[] = [];
  const boxes: THREE.Mesh[] = [];
  for (const child of root.children) {
    if (child.name.startsWith('Story11CornerCounter_')) models.push(child);
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry instanceof THREE.BoxGeometry) {
      const p = mesh.geometry.parameters;
      if (p.width === 0.68 && p.height === 0.74) boxes.push(mesh);
    }
  }
  return { models, boxes };
}

describe('Story11KitchenVisual corner counters', () => {
  it('keeps the box counters when no factory is given', () => {
    const visual = new Story11KitchenVisual();
    const { models, boxes } = cornerNodes(visual.root);
    expect(models).toHaveLength(0);
    expect(boxes).toHaveLength(STORY11_CORNER_COUNTERS_DEV.length);
    visual.dispose();
  });

  it('uses the injected model at the box footprint instead of the box', () => {
    const factory = vi.fn(makeModel);
    const visual = new Story11KitchenVisual({ createCornerCounter: factory });
    const { models, boxes } = cornerNodes(visual.root);
    expect(factory).toHaveBeenCalledTimes(STORY11_CORNER_COUNTERS_DEV.length);
    expect(boxes).toHaveLength(0);
    expect(models).toHaveLength(STORY11_CORNER_COUNTERS_DEV.length);

    models.forEach((model, i) => {
      const c = STORY11_CORNER_COUNTERS_DEV[i];
      visual.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      expect(size.x).toBeCloseTo(0.72, 3);
      expect(size.z).toBeCloseTo(0.72, 3);
      expect(size.y).toBeCloseTo(0.8, 3);
      expect(box.min.y).toBeCloseTo(0, 5);
      expect((box.min.x + box.max.x) / 2).toBeCloseTo(c.x, 3);
      expect((box.min.z + box.max.z) / 2).toBeCloseTo(c.z, 3);
      model.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) {
          expect(mesh.castShadow).toBe(true);
          expect(mesh.receiveShadow).toBe(true);
        }
      });
    });
    visual.dispose();
  });

  it('falls back to the boxes when the factory returns null or throws', () => {
    for (const createCornerCounter of [
      () => null,
      () => {
        throw new Error('no library');
      }
    ]) {
      const visual = new Story11KitchenVisual({ createCornerCounter });
      const { models, boxes } = cornerNodes(visual.root);
      expect(models).toHaveLength(0);
      expect(boxes).toHaveLength(STORY11_CORNER_COUNTERS_DEV.length);
      visual.dispose();
    }
  });
});
