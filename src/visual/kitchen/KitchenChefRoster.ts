export interface ChefPoseSnapshot {
  readonly actorId: string;
  readonly position: readonly [number, number, number];
  readonly yaw: number;
}

export class KitchenChefRoster {
  private poses: ChefPoseSnapshot[] = [];
  private activeIndex: number = 0;
  private initialPoses: ChefPoseSnapshot[] = [];

  constructor(initialPoses: readonly [ChefPoseSnapshot, ChefPoseSnapshot]) {
    if (initialPoses.length !== 2) {
      throw new Error('KitchenChefRoster: initialPoses must have exactly 2 entries');
    }
    const [a, b] = initialPoses;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
      throw new Error('KitchenChefRoster: initialPoses must be objects');
    }
    if (typeof a.actorId !== 'string' || typeof b.actorId !== 'string') {
      throw new Error('KitchenChefRoster: actorId must be string');
    }
    if (a.actorId === '' || b.actorId === '') {
      throw new Error('KitchenChefRoster: actorId must not be empty');
    }
    if (a.actorId === b.actorId) {
      throw new Error('KitchenChefRoster: actorIds must differ');
    }
    if (!Number.isFinite(a.yaw) || !Number.isFinite(b.yaw)) {
      throw new Error('KitchenChefRoster: yaw must be finite');
    }
    const aPos = a.position;
    const bPos = b.position;
    if (!Array.isArray(aPos) || aPos.length !== 3 || !Number.isFinite(aPos[0]) || !Number.isFinite(aPos[1]) || !Number.isFinite(aPos[2])) {
      throw new Error('KitchenChefRoster: position must be finite [number,number,number]');
    }
    if (!Array.isArray(bPos) || bPos.length !== 3 || !Number.isFinite(bPos[0]) || !Number.isFinite(bPos[1]) || !Number.isFinite(bPos[2])) {
      throw new Error('KitchenChefRoster: position must be finite [number,number,number]');
    }
    this.initialPoses = [
      { actorId: a.actorId, position: [a.position[0], a.position[1], a.position[2]], yaw: a.yaw },
      { actorId: b.actorId, position: [b.position[0], b.position[1], b.position[2]], yaw: b.yaw },
    ];
    this.poses = this.initialPoses.map(p => ({ actorId: p.actorId, position: [...p.position], yaw: p.yaw }));
    this.activeIndex = 0;
  }

  getActiveActorId(): string {
    return this.poses[this.activeIndex].actorId;
  }

  getOtherActorId(): string {
    return this.poses[1 - this.activeIndex].actorId;
  }

  switchChef(): string {
    this.activeIndex = 1 - this.activeIndex;
    return this.getActiveActorId();
  }

  getPose(actorId: string): ChefPoseSnapshot | null {
    const pose = this.poses.find(p => p.actorId === actorId);
    if (!pose) return null;
    return { actorId: pose.actorId, position: [...pose.position], yaw: pose.yaw };
  }

  getAllPoses(): readonly ChefPoseSnapshot[] {
    return this.poses.map(p => ({ actorId: p.actorId, position: [...p.position], yaw: p.yaw }));
  }

  setPose(actorId: string, position: readonly [number, number, number], yaw: number): boolean {
    if (!Array.isArray(position) || position.length !== 3) return false;
    if (!Number.isFinite(position[0]) || !Number.isFinite(position[1]) || !Number.isFinite(position[2])) return false;
    if (!Number.isFinite(yaw)) return false;
    const idx = this.poses.findIndex(p => p.actorId === actorId);
    if (idx === -1) return false;
    this.poses[idx] = {
      actorId: this.poses[idx].actorId,
      position: [position[0], position[1], position[2]],
      yaw,
    };
    return true;
  }

  reset(): void {
    this.poses = this.initialPoses.map(p => ({ actorId: p.actorId, position: [...p.position], yaw: p.yaw }));
    this.activeIndex = 0;
  }
}
