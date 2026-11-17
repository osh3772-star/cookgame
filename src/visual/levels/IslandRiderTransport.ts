export interface IslandPlanarPose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface IslandRiderPose extends IslandPlanarPose {
  readonly actorId: string;
}

function isValidActorId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFinitePlanarPose(value: unknown): value is IslandPlanarPose {
  if (typeof value !== 'object' || value === null) return false;
  const pose = value as { readonly x?: unknown; readonly z?: unknown; readonly yaw?: unknown };
  return (
    typeof pose.x === 'number' &&
    typeof pose.z === 'number' &&
    typeof pose.yaw === 'number' &&
    Number.isFinite(pose.x) &&
    Number.isFinite(pose.z) &&
    Number.isFinite(pose.yaw)
  );
}

function normalizeYaw(yaw: number): number {
  const fullTurn = Math.PI * 2;
  let normalized = yaw % fullTurn;
  if (normalized > Math.PI) normalized -= fullTurn;
  if (normalized < -Math.PI) normalized += fullTurn;
  return normalized;
}

export class IslandRiderTransport {
  private readonly riders = new Map<string, IslandPlanarPose>();

  public setRider(
    actorId: string,
    worldPose: IslandPlanarPose,
    platformPose: IslandPlanarPose
  ): boolean {
    if (!isValidActorId(actorId)) return false;
    if (!isFinitePlanarPose(worldPose) || !isFinitePlanarPose(platformPose)) {
      return false;
    }

    const cos = Math.cos(platformPose.yaw);
    const sin = Math.sin(platformPose.yaw);
    const dx = worldPose.x - platformPose.x;
    const dz = worldPose.z - platformPose.z;
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    const localYaw = normalizeYaw(worldPose.yaw - platformPose.yaw);

    if (
      !Number.isFinite(localX) ||
      !Number.isFinite(localZ) ||
      !Number.isFinite(localYaw)
    ) {
      return false;
    }

    this.riders.set(actorId, { x: localX, z: localZ, yaw: localYaw });
    return true;
  }

  public removeRider(actorId: string): boolean {
    if (!isValidActorId(actorId)) return false;
    return this.riders.delete(actorId);
  }

  public getWorldPoses(platformPose: IslandPlanarPose): readonly IslandRiderPose[] {
    if (!isFinitePlanarPose(platformPose)) return [];

    const cos = Math.cos(platformPose.yaw);
    const sin = Math.sin(platformPose.yaw);
    const poses: IslandRiderPose[] = [];

    for (const [actorId, localPose] of this.riders) {
      poses.push({
        actorId,
        x: platformPose.x + localPose.x * cos + localPose.z * sin,
        z: platformPose.z - localPose.x * sin + localPose.z * cos,
        yaw: normalizeYaw(platformPose.yaw + localPose.yaw)
      });
    }

    return poses;
  }

  public clear(): void {
    this.riders.clear();
  }
}

export function isInsideIslandDisk(
  x: number,
  z: number,
  centerX: number,
  centerZ: number,
  radius: number,
  inset = 0
): boolean {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    !Number.isFinite(centerX) ||
    !Number.isFinite(centerZ) ||
    !Number.isFinite(radius) ||
    !Number.isFinite(inset)
  ) {
    return false;
  }

  if (radius <= 0 || inset < 0) return false;
  const effectiveRadius = radius - inset;
  if (effectiveRadius < 0) return false;

  const dx = x - centerX;
  const dz = z - centerZ;
  return dx * dx + dz * dz <= effectiveRadius * effectiveRadius;
}
