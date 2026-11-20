import * as THREE from 'three';

const RING_OUTER_INNER_RADIUS = 0.36;
const RING_OUTER_OUTER_RADIUS = 0.5;
const RING_INNER_INNER_RADIUS = 0.39;
const RING_INNER_OUTER_RADIUS = 0.47;
const RING_SEGMENTS = 32;
const RING_DARK_Y = 0.02;
const RING_BRIGHT_Y = 0.024;

const POINTER_RADIUS = 0.082;
const POINTER_HEIGHT = 0.16;
const POINTER_BASE_Y = 1.32;
const POINTER_BOB_AMPLITUDE = 0.04;
const POINTER_BOB_SPEED = 4.2;

const COLOR_BRIGHT_CYAN = 0x22d3ee;
const COLOR_DARK_OUTLINE = 0x0f2933;

const noopRaycast = (): void => {};

function isHierarchyVisible(node: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = node;
  while (current !== null) {
    if (!current.visible) {
      return false;
    }
    current = current.parent;
  }
  return true;
}

/**
 * World-space 3D active-chef selection indicator (underfoot ring + overhead pointer).
 * All Three.js resources and scratch vectors are pre-allocated once; non-interactive and raycast-safe.
 */
export class ChefSelectionMarker {
  readonly root: THREE.Group;

  private readonly pointerGroup: THREE.Group;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly tempWorldPos = new THREE.Vector3();

  private target: THREE.Object3D | null = null;
  private bobPhase = 0;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'ChefSelectionMarker';
    this.root.visible = false;
    this.root.raycast = noopRaycast;

    const outerRingGeo = this.trackGeo(
      new THREE.RingGeometry(RING_OUTER_INNER_RADIUS, RING_OUTER_OUTER_RADIUS, RING_SEGMENTS).rotateX(
        -Math.PI / 2,
      ),
    );
    const innerRingGeo = this.trackGeo(
      new THREE.RingGeometry(RING_INNER_INNER_RADIUS, RING_INNER_OUTER_RADIUS, RING_SEGMENTS).rotateX(
        -Math.PI / 2,
      ),
    );
    const outerRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: COLOR_DARK_OUTLINE,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const innerRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: COLOR_BRIGHT_CYAN,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    const outerRingMesh = this.createNonInteractiveMesh(outerRingGeo, outerRingMat, 'SelectionRingOutline');
    outerRingMesh.position.y = RING_DARK_Y;
    outerRingMesh.renderOrder = 2;

    const innerRingMesh = this.createNonInteractiveMesh(innerRingGeo, innerRingMat, 'SelectionRingFill');
    innerRingMesh.position.y = RING_BRIGHT_Y;
    innerRingMesh.renderOrder = 3;

    this.pointerGroup = new THREE.Group();
    this.pointerGroup.name = 'SelectionPointer';
    this.pointerGroup.position.y = POINTER_BASE_Y;
    this.pointerGroup.raycast = noopRaycast;

    const pointerGeo = this.trackGeo(
      new THREE.ConeGeometry(POINTER_RADIUS, POINTER_HEIGHT, 6).rotateX(Math.PI),
    );
    const pointerOutlineMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: COLOR_DARK_OUTLINE,
        side: THREE.BackSide,
        toneMapped: false,
      }),
    );
    const pointerFillMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: COLOR_BRIGHT_CYAN,
        toneMapped: false,
      }),
    );

    const pointerOutlineMesh = this.createNonInteractiveMesh(
      pointerGeo,
      pointerOutlineMat,
      'SelectionPointerOutline',
    );
    pointerOutlineMesh.scale.set(1.24, 1.18, 1.24);

    const pointerFillMesh = this.createNonInteractiveMesh(
      pointerGeo,
      pointerFillMat,
      'SelectionPointerFill',
    );

    this.pointerGroup.add(pointerOutlineMesh, pointerFillMesh);
    this.root.add(outerRingMesh, innerRingMesh, this.pointerGroup);
  }

  /**
   * Assigns or clears the followed chef object without modifying any target state or transforms.
   */
  setTarget(target: THREE.Object3D | null): void {
    if (this.disposed) {
      return;
    }
    this.target = target;
    this.syncTargetState();
  }

  /**
   * Updates target tracking visibility/position and applies gentle overhead pointer bobbing from caller dt.
   */
  update(deltaSeconds: number): void {
    if (this.disposed) {
      return;
    }
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return;
    }

    this.syncTargetState();
    if (!this.root.visible) {
      return;
    }

    const clampedDt = Math.min(deltaSeconds, 0.1);
    this.bobPhase = (this.bobPhase + clampedDt * POINTER_BOB_SPEED) % (Math.PI * 2);
    this.pointerGroup.position.y = POINTER_BASE_Y + Math.sin(this.bobPhase) * POINTER_BOB_AMPLITUDE;
  }

  /**
   * Detaches the marker root and disposes only self-owned GPU resources once; external targets stay untouched.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.target = null;
    this.root.visible = false;
    this.root.removeFromParent();

    for (const material of this.ownedMaterials) {
      material.dispose();
    }
    for (const geometry of this.ownedGeometries) {
      geometry.dispose();
    }
    this.ownedMaterials.length = 0;
    this.ownedGeometries.length = 0;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.push(geometry);
    return geometry;
  }

  private trackMat<T extends THREE.Material>(material: T): T {
    this.ownedMaterials.push(material);
    return material;
  }

  private createNonInteractiveMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    name: string,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.raycast = noopRaycast;
    return mesh;
  }

  private syncTargetState(): void {
    if (!this.target || !isHierarchyVisible(this.target)) {
      this.root.visible = false;
      return;
    }

    this.target.getWorldPosition(this.tempWorldPos);

    const parent = this.root.parent;
    if (parent) {
      parent.worldToLocal(this.tempWorldPos);
    }

    this.root.position.copy(this.tempWorldPos);
    this.root.visible = true;
  }
}
