export type WoodCarryItem = 'wood_log' | 'chopped_wood' | null;

export interface WoodSupplySnapshot {
  readonly heldItem: WoodCarryItem;
  readonly chopProgress: number;
  readonly chopRequired: number;
}

export class KitchenWoodSupply {
  private heldItem: WoodCarryItem = null;
  private chopProgress = 0;
  private chopRequired: number;

  constructor(chopRequired = 3) {
    this.chopRequired = Number.isFinite(chopRequired) && chopRequired > 0 ? Math.ceil(chopRequired) : 3;
  }

  pickLog(): boolean {
    if (this.heldItem !== null) return false;
    this.heldItem = 'wood_log';
    this.chopProgress = 0;
    return true;
  }

  chop(): boolean {
    if (this.heldItem !== 'wood_log') return false;
    this.chopProgress += 1;
    if (this.chopProgress >= this.chopRequired) {
      this.heldItem = 'chopped_wood';
      this.chopProgress = this.chopRequired;
      return true;
    }
    return false;
  }

  consumeChoppedWood(): boolean {
    if (this.heldItem !== 'chopped_wood') return false;
    this.heldItem = null;
    this.chopProgress = 0;
    return true;
  }

  returnToSupply(): boolean {
    if (this.heldItem === null) return false;
    this.heldItem = null;
    this.chopProgress = 0;
    return true;
  }

  getSnapshot(): WoodSupplySnapshot {
    return { heldItem: this.heldItem, chopProgress: this.chopProgress, chopRequired: this.chopRequired };
  }

  reset(): void {
    this.heldItem = null;
    this.chopProgress = 0;
  }
}
