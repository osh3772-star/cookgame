/** Pure planar geometry helpers for Story 2-6 rotating mine kitchen.

The turntable is a pivot-local disc of `TURNTABLE_RADIUS_DEV` centred on (0,0,0).
`fixedKitchenGroup` uses world coordinates; `turntableGroup` rotates around the
pivot. This module only holds pure geometry builders and walkability tests that do
not depend on the visual classes or the course state.

All dimensions are `_DEV` authored values. Final retail dimensions are not yet
established and must be read from the shared Layout or the course data when
available. No movement loop, floor-union or collider logic belongs here; those
live in the central scene/course integration.
*/
import type { StaticBoxXZ } from '../movement/MovementController';

/** Turntable disc half-extent (radius). Shared with the visual module. */
export const STORY26_TURNTABLE_RADIUS_DEV = 2.45;

/** Cart body length (north-south); 7-kan × 0.7 grid step. */
export const STORY26_CART_BODY_LEN_DEV = 4.9;

/** Cart body half-width (east-west). */
export const STORY26_CART_BODY_W_HALF_DEV = 2.45;

/** Turntable disc margin beyond the radius for the fixed floor. */
export const STORY26_FLOOR_MARGIN_DEV = 1.0;

/** Walking footprint radius of a chef disc (DEV). */
export const STORY26_WALK_FOOTPRINT_RADIUS_DEV = 0.16;

export interface Story26DiscRect {
  readonly id: string;
  readonly minR: number;
  readonly maxR: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface Story26CartTrackStation {
  readonly stationId: string;
  readonly z: number; // pivot-local, initial yaw zero
  readonly kind: 'pan' | 'plate' | 'rack';
}

export const STORY26_ROTATING_STATION_ZS_DEV: readonly number[] = [
  -2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1
];

export const STORY26_CART_TRACK_Z_DEV = 0;

export function story26DiscRect(r: number): Story26DiscRect {
  return {
    id: `s26_disc_${r}`,
    minR: Number((r - STORY26_FLOOR_MARGIN_DEV).toFixed(4)),
    maxR: Number((r + STORY26_FLOOR_MARGIN_DEV).toFixed(4)),
    minZ: Number((-STORY26_FLOOR_MARGIN_DEV).toFixed(4)),
    maxZ: Number((STORY26_FLOOR_MARGIN_DEV).toFixed(4))
  };
}

/**
 * Build an axis-aligned collider box centred on `(x, z)` with half-extents `(halfX, halfZ)`.
 * Used by the central collision world, not by the visual.
 */
export function createStory26StationColliderBox(
  id: string,
  x: number,
  z: number,
  halfX: number,
  halfZ: number
): StaticBoxXZ {
  return {
    id,
    minX: Number((x - halfX).toFixed(4)),
    maxX: Number((x + halfX).toFixed(4)),
    minZ: Number((z - halfZ).toFixed(4)),
    maxZ: Number((z + halfZ).toFixed(4))
  };
}
