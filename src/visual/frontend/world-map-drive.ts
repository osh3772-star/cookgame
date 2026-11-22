/**
 * Direct-drive Overworld World Map logic ported faithfully from
 * Overcook_WorldMap_Direct_Drive_v02_6 (`drive_core.py`, `atlas_config.py`, `follow_camera.py`).
 *
 * Coordinate conversion note:
 * Blender Z-up (x, y, z, yaw_ccw_about_+Z) maps to glTF / Three.js Y-up (x, z, -y):
 *   - Blender forward at yaw=0 is (-sin(yaw), +cos(yaw)) in XY
 *   - In Three.js (x' = x, z' = -y), forward becomes (-sin(yaw), -cos(yaw)) in XZ
 *   - Truck glTF rotation.y = yaw rotates its -Z windshield front to (-sin(yaw), -cos(yaw))!
 */
import worldMapV026Json from './worldmap-v026-data.json';
import { getAllCampaignLevels, type CampaignLevelEntry } from '../campaign/CampaignLevelCatalog';

export type WorldMapAtlasId = 'base' | 'pilot' | 'dlc' | 'extras';

export interface WorldMapStagePoint {
  readonly id: string;
  readonly label: string;
  readonly world: string;
  readonly kind: string;
  readonly courseId: string;
  readonly pos: readonly [number, number, number];
}

export interface WorldMapAtlasSpec {
  readonly id: WorldMapAtlasId;
  readonly title: string;
  readonly glbUrl: string;
  readonly boundsXZ: readonly [number, number, number, number];
  readonly groundY: number;
  readonly spawn: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
  };
  readonly truckScale: number;
  readonly enterRadius: number;
  readonly exitRadius: number;
  readonly topSpeed: number;
  readonly wheelRadius: number;
  readonly camera: {
    readonly position: readonly [number, number, number];
    readonly lookAt: readonly [number, number, number];
    readonly rotationX: number;
    readonly orthoScale: number;
  };
  readonly stages: readonly WorldMapStagePoint[];
}

export interface WorldMapDataBundle {
  readonly version: string;
  readonly truckGlbUrl: string;
  readonly atlases: Readonly<Record<WorldMapAtlasId, WorldMapAtlasSpec>>;
}

export const WORLD_MAP_V026_DATA = worldMapV026Json as unknown as WorldMapDataBundle;

export const WORLD_MAP_ATLAS_ORDER: readonly WorldMapAtlasId[] = ['base', 'pilot', 'dlc', 'extras'];

export function parseWorldMapAtlasId(raw: string | null | undefined): WorldMapAtlasId {
  if (raw === 'pilot' || raw === 'dlc' || raw === 'extras' || raw === 'base') return raw;
  return 'base';
}

export interface DriveControlsOutput {
  readonly speed: number;
  readonly yaw: number;
  readonly dx: number;
  readonly dz: number;
}

function toward(value: number, target: number, maxDelta: number): number {
  return target > value
    ? Math.min(value + maxDelta, target)
    : Math.max(value - maxDelta, target);
}

/** Deterministic steering/acceleration step matching `drive_core.step_controls` mapped to glTF XZ. */
export function stepDriveControls(
  speed: number,
  yaw: number,
  throttle: number,
  steer: number,
  brake: boolean,
  dt: number,
  topSpeed: number
): DriveControlsOutput {
  const clampedDt = Math.max(0, Math.min(0.075, Number.isFinite(dt) ? dt : 0));
  const rev = 0.58 * topSpeed;
  const tgt = brake ? 0 : throttle * (throttle >= 0 ? topSpeed : rev);
  const rate = topSpeed * (brake ? 5.8 : Math.abs(tgt) < Math.abs(speed) ? 3.9 : 2.4);
  const nextSpeed = toward(speed, tgt, rate * clampedDt);
  const spin = (nextSpeed < -0.035 ? -1 : 1) * (1.08 + 1.42 * Math.min(1, Math.abs(nextSpeed) / Math.max(0.01, topSpeed)));
  const nextYaw = yaw + steer * spin * clampedDt;
  const dx = -Math.sin(nextYaw) * nextSpeed * clampedDt;
  const dz = -Math.cos(nextYaw) * nextSpeed * clampedDt;
  return { speed: nextSpeed, yaw: nextYaw, dx, dz };
}

export function clampToAtlasBounds(
  x: number,
  z: number,
  boundsXZ: readonly [number, number, number, number]
): readonly [number, number] {
  const [minX, maxX, minZ, maxZ] = boundsXZ;
  return [
    Math.max(minX, Math.min(maxX, x)),
    Math.max(minZ, Math.min(maxZ, z))
  ];
}

/**
 * Proximity selection with enter/exit hysteresis band matching `drive_core.update_selection`.
 */
export function updateStageSelection(
  activeId: string | null,
  stages: readonly WorldMapStagePoint[],
  x: number,
  z: number,
  enterRadius: number,
  exitRadius: number
): WorldMapStagePoint | null {
  if (stages.length === 0) return null;
  let nearest = stages[0];
  let nearestDist = Math.hypot(x - nearest.pos[0], z - nearest.pos[2]);
  for (let i = 1; i < stages.length; i += 1) {
    const candidate = stages[i];
    const d = Math.hypot(x - candidate.pos[0], z - candidate.pos[2]);
    if (d < nearestDist || (Math.abs(d - nearestDist) < 1e-6 && candidate.id < nearest.id)) {
      nearest = candidate;
      nearestDist = d;
    }
  }
  if (activeId) {
    const active = stages.find((s) => s.id === activeId);
    if (active) {
      const activeDist = Math.hypot(x - active.pos[0], z - active.pos[2]);
      if (activeDist <= exitRadius) {
        if (
          nearest.id !== active.id &&
          nearestDist <= enterRadius &&
          nearestDist + 0.18 * enterRadius < activeDist
        ) {
          return nearest;
        }
        return active;
      }
    }
  }
  return nearestDist <= enterRadius ? nearest : null;
}

const DLC_STAGE_ID_ALIASES: Readonly<Record<string, string>> = {
  'horde-story-1-1': 'horde-1-1',
  'horde-story-1-2': 'horde-1-2',
  'horde-story-1-3': 'horde-1-3',
  'horde-story-2-1': 'horde-2-1',
  'horde-story-2-2': 'horde-2-2',
  'horde-story-2-3': 'horde-2-3',
  'horde-story-3-1': 'horde-3-1',
  'horde-story-3-2': 'horde-3-2',
  'horde-story-3-3': 'horde-3-3',
};

export function resolveCampaignEntryForWorldMapStage(
  stage: WorldMapStagePoint
): CampaignLevelEntry | null {
  const all = getAllCampaignLevels();
  const normalizedId = DLC_STAGE_ID_ALIASES[stage.id] ?? stage.id;
  return (
    all.find((entry) => entry.id === normalizedId) ??
    all.find((entry) => entry.id === stage.id) ??
    null
  );
}
