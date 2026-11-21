/**
 * Story 4-2 raft floor (pure). Walkable floor = the union of the two raft decks at their current
 * offsets; everything else is swamp water (no fall/respawn rule is added here). A chef footprint is
 * walkable only when its whole rim lies on deck, so the water gap blocks crossing while the rafts
 * are apart, and the touching rims (docked pose) form a seamless crossing without per-raft shrink.
 * Used for chef walkability, rider membership and WORLD floor-item platforms. DEV dimensions.
 */
import {
  story42RaftFloorRectAt,
  type Story42RaftFloorRectDev,
  type Story42RaftId,
  type Story42RaftOffset
} from './Story42KitchenLayout';

export type Story42Offsets = Readonly<Record<Story42RaftId, Story42RaftOffset>>;

export const STORY42_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
/** A chef/item rides a raft when its centre is at least this far inside that deck (DEV). */
export const STORY42_RIDER_INSET_DEV = 0.05;

const EPS = 1e-6;
const RIM_SAMPLES = 12;
const RAFTS: readonly Story42RaftId[] = ['northRaft', 'southRaft'];

function inside(x: number, z: number, r: Story42RaftFloorRectDev, inset = 0): boolean {
  return x >= r.minX + inset - EPS && x <= r.maxX - inset + EPS && z >= r.minZ + inset - EPS && z <= r.maxZ - inset + EPS;
}

export function story42DeckRects(offsets: Story42Offsets): Record<Story42RaftId, Story42RaftFloorRectDev> {
  return { northRaft: story42RaftFloorRectAt('northRaft', offsets.northRaft), southRaft: story42RaftFloorRectAt('southRaft', offsets.southRaft) };
}

/** Raft whose deck holds the point (north wins on an exact shared seam), or null over water. */
export function story42RaftAt(x: number, z: number, offsets: Story42Offsets, inset = 0): Story42RaftId | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const decks = story42DeckRects(offsets);
  return RAFTS.find((id) => inside(x, z, decks[id], inset)) ?? null;
}

export function isStory42PointOnDeck(x: number, z: number, offsets: Story42Offsets): boolean {
  return story42RaftAt(x, z, offsets) !== null;
}

/** Whole chef footprint on deck (either raft; across the seam only while the rims touch). */
export function isStory42PositionWalkable(
  x: number,
  z: number,
  offsets: Story42Offsets,
  radius = STORY42_WALK_FOOTPRINT_RADIUS_DEV
): boolean {
  if (!isStory42PointOnDeck(x, z, offsets)) return false;
  const r = Math.max(0, radius - EPS);
  for (let k = 0; k < RIM_SAMPLES && r > 0; k += 1) {
    const a = (k / RIM_SAMPLES) * Math.PI * 2;
    if (!isStory42PointOnDeck(x + Math.cos(a) * r, z + Math.sin(a) * r, offsets)) return false;
  }
  return true;
}

/** Platform id used for WORLD floor items riding a raft (flight floor sampling). */
export function story42PlatformId(raftId: Story42RaftId): string {
  return `story42_${raftId}`;
}

export function story42RaftIdFromPlatform(platformId: string): Story42RaftId | null {
  return RAFTS.find((id) => story42PlatformId(id) === platformId) ?? null;
}
