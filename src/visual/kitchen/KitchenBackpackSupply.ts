export interface BackpackSupplySnapshot {
  readonly ownerActorId: string;
  readonly ingredientId: string;
  readonly stock: number | null;
  readonly capacity: number | null;
}

export class KitchenBackpackSupply {
  private ownerActorId: string;
  private ingredientId: string;
  private capacity: number | null;
  private stock: number | null;
  private initialOwnerActorId: string;
  private initialStock: number | null;
  private infinite: boolean;

  constructor(ownerActorId: string, ingredientId: string, capacity?: number | null) {
    this.ownerActorId = ownerActorId;
    this.ingredientId = ingredientId;
    this.initialOwnerActorId = ownerActorId;
    this.infinite = false;

    if (capacity === undefined || capacity === null) {
      this.capacity = null;
      this.stock = null;
      this.infinite = true;
      this.initialStock = null;
      return;
    }

    if (!Number.isFinite(capacity)) {
      this.capacity = 0;
      this.stock = 0;
      this.initialStock = 0;
      return;
    }

    this.capacity = Math.floor(capacity);
    if (this.capacity < 0) this.capacity = 0;
    this.stock = this.capacity;
    this.initialStock = this.capacity;
  }

  takeFor(requesterActorId: string): string | null {
    if (requesterActorId === '' || requesterActorId === this.ownerActorId) {
      return null;
    }
    if (this.stock !== null && this.stock <= 0) {
      return null;
    }
    if (this.stock !== null) {
      this.stock -= 1;
    }
    return this.ingredientId;
  }

  setOwner(ownerActorId: string): void {
    this.ownerActorId = ownerActorId;
  }

  refill(): void {
    this.stock = this.capacity;
  }

  reset(): void {
    this.ownerActorId = this.initialOwnerActorId;
    this.stock = this.initialStock;
  }

  getSnapshot(): BackpackSupplySnapshot {
    return {
      ownerActorId: this.ownerActorId,
      ingredientId: this.ingredientId,
      stock: this.stock,
      capacity: this.capacity,
    };
  }
}
