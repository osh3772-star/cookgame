import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../Story23BasketAssetLoader', () => ({
  getStory23ShuttleBasketLoadError: () => null,
  getStory23ShuttleBasketLoadStatus: () => false,
  loadStory23ShuttleBasketAsset: () => new Promise(() => undefined)
}));

import { Story23SkyVisual } from '../Story23SkyVisual';

describe('Story23SkyVisual deck elevation (Bug D1)', () => {
  it('places left, right, and shuttle decks flush at world Y = 0 so chefs are never occluded', () => {
    const visual = new Story23SkyVisual(0);
    visual.root.updateMatrixWorld(true);

    expect(visual.leftKitchenGroup.position.y).toBe(0);
    expect(visual.rightKitchenGroup.position.y).toBe(0);
    expect(visual.shuttleGroup.position.y).toBe(0);

    for (const [label, group] of [
      ['leftKitchen', visual.leftKitchenGroup],
      ['rightKitchen', visual.rightKitchenGroup],
      ['shuttle', visual.shuttleGroup]
    ] as const) {
      const box = new THREE.Box3().setFromObject(group);
      expect(box.max.y, `${label} deck top must not rise above chef floor y=0`).toBeLessThanOrEqual(0.001);
      expect(box.max.y, `${label} deck top should sit flush at y=0`).toBeGreaterThanOrEqual(-0.005);
    }

    visual.dispose();
  });
});
