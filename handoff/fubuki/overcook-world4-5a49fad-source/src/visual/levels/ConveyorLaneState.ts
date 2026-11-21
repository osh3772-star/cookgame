export interface ConveyorLaneConfig {
  readonly length: number;
  readonly speed: number;
  readonly spacing: number;
}

export interface ConveyorLaneEntry {
  readonly entityId: string;
  readonly progress: number;
  readonly atExit: boolean;
}

export class ConveyorLaneState {
  private readonly length: number;
  private readonly speed: number;
  private readonly spacing: number;
  private entries: { entityId: string; progress: number; atExit: boolean }[];

  constructor(config: ConveyorLaneConfig) {
    if (!Number.isFinite(config.length) || config.length <= 0) {
      throw new Error('length must be a finite positive number');
    }
    if (!Number.isFinite(config.speed) || config.speed <= 0) {
      throw new Error('speed must be a finite positive number');
    }
    if (!Number.isFinite(config.spacing) || config.spacing <= 0) {
      throw new Error('spacing must be a finite positive number');
    }
    if (config.spacing > config.length) {
      throw new Error('spacing must be <= length');
    }

    this.length = config.length;
    this.speed = config.speed;
    this.spacing = config.spacing;
    this.entries = [];
  }

  enqueue(entityId: string): boolean {
    if (typeof entityId !== 'string' || entityId.trim() === '') {
      return false;
    }
    if (this.entries.some(e => e.entityId === entityId)) {
      return false;
    }
    if (this.entries.length > 0) {
      const lastProgress = this.entries[this.entries.length - 1].progress;
      if (lastProgress < this.spacing / this.length) {
        return false;
      }
    }
    this.entries.push({
      entityId,
      progress: 0,
      atExit: false,
    });
    return true;
  }

  remove(entityId: string): boolean {
    const index = this.entries.findIndex(e => e.entityId === entityId);
    if (index === -1) {
      return false;
    }
    this.entries.splice(index, 1);
    return true;
  }

  update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;

    const moveAmount = this.speed * deltaSeconds / this.length;

    for (let i = 0; i < this.entries.length; i++) {
      const maxProgress =
        i === 0
          ? 1
          : Math.max(0, this.entries[i - 1].progress - this.spacing / this.length);
      this.entries[i].progress = Math.min(
        this.entries[i].progress + moveAmount,
        maxProgress
      );
      this.entries[i].progress = Math.max(0, this.entries[i].progress);

      // Mark atExit when head reaches the exit
      if (i === 0 && this.entries[i].progress >= 1) {
        this.entries[i].progress = 1;
        this.entries[i].atExit = true;
      }
    }
  }

  peekExit(): string | null {
    if (this.entries.length === 0) return null;
    const head = this.entries[0];
    if (head.atExit || head.progress >= 1) {
      return head.entityId;
    }
    return null;
  }

  takeExit(): string | null {
    if (this.entries.length === 0) return null;
    const head = this.entries[0];
    if (head.atExit || head.progress >= 1) {
      const id = head.entityId;
      this.entries.shift();
      return id;
    }
    return null;
  }

  getEntries(): readonly ConveyorLaneEntry[] {
    return this.entries.map(e => ({
      entityId: e.entityId,
      progress: e.progress,
      atExit: e.atExit,
    })) as readonly ConveyorLaneEntry[];
  }

  clear(): void {
    this.entries = [];
  }
}
