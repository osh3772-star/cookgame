import * as THREE from 'three';
import { Story34CastleAssetLoader } from './Story34CastleAssetLoader';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';
import {
  STORY34_CENTER_FLOOR_Y_DEV,
  STORY34_CENTER_WALLS_DEV,
  STORY34_FLOOR_RECTS_DEV,
  STORY34_GRID_STEP_DEV,
  STORY34_PORTALS_DEV,
  STORY34_SOUTH_CHASM_DEV,
  type Story34PortalId
} from './Story34KitchenLayout';

type Triple = readonly [number, number, number];
interface BoxInstance { readonly size: Triple; readonly position: Triple; readonly rotation: Triple; }
interface PortalVisual {
  readonly anchor: THREE.Group;
  readonly surface: THREE.ShaderMaterial;
  flashStarted: number;
}

const ABYSS_Y_DEV = -1.6;
const TILE_THICKNESS = 0.065;
const PORTAL_FLASH_SECONDS_DEV = 0.45;
const PORTAL_VERTEX_SHADER = `
varying vec2 portalUv;
void main() {
  portalUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const PORTAL_FRAGMENT_SHADER = `
uniform vec3 portalColor;
uniform float simulationTime;
uniform float transitFlash;
varying vec2 portalUv;
void main() {
  vec2 p = (portalUv - 0.5) * 2.0;
  float radius = length(p);
  float angle = atan(p.y, p.x);
  float spiral = 0.5 + 0.5 * sin(angle * 3.0 - radius * 12.0 + simulationTime * 3.2);
  float filament = pow(spiral, 5.0) * (1.0 - smoothstep(0.72, 1.0, radius));
  float centre = exp(-radius * radius * 9.0);
  float edge = 1.0 - smoothstep(0.91, 1.0, radius);
  vec3 colour = mix(portalColor * 0.52, vec3(0.86, 0.99, 1.0), filament * 0.72 + centre * 0.36);
  colour = mix(colour, vec3(1.0), transitFlash * 0.7);
  gl_FragColor = vec4(colour, edge * (0.88 + transitFlash * 0.12));
}`;

/**
 * Fixed Story 3-4 castle, two L-shaped wings and four paired portal apertures.
 * Shared Layout owns floor/wall/portal positions. Metric dimensions, atmosphere and portal
 * animation are authored DEV; this class implements no collision, inventory or teleportation.
 * Interactive stations are mounted by Kitchen34InteractiveScene, never duplicated here.
 */
export class Story34CastleVisual {
  public readonly root = new THREE.Group();
  public readonly floorGroup = new THREE.Group();
  public readonly architectureGroup = new THREE.Group();
  public readonly portalsGroup = new THREE.Group();
  public readonly backdropGroup = new THREE.Group();
  public readonly fallbackBackdropGroup = new THREE.Group();

  private readonly assetLoader: Story34CastleAssetLoader;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly batches: THREE.InstancedMesh[] = [];
  private readonly boxInstances = new Map<string, {
    readonly material: THREE.Material; readonly parent: THREE.Group; readonly entries: BoxInstance[];
  }>();
  private boxParent: THREE.Group = this.architectureGroup;
  private readonly portals = new Map<Story34PortalId, PortalVisual>();
  private readonly proceduralPortalFrameMeshes: THREE.Mesh[] = [];
  private portalFrameAsset: LoadedOc2Glb25Asset | null = null;
  private readonly portalFrameInstances: THREE.Group[] = [];
  private readonly glowMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly flameMaterials: THREE.MeshStandardMaterial[] = [];
  private lastSimulationTime = 0;
  private disposed = false;

  constructor() {
    this.root.name = 'Story34CastleVisual';
    this.floorGroup.name = 'Story34FixedFloor';
    this.architectureGroup.name = 'Story34CastleArchitecture';
    this.portalsGroup.name = 'Story34FourPortals';
    this.backdropGroup.name = 'Story34Backdrop';
    this.fallbackBackdropGroup.name = 'Story34FallbackBackdrop';
    this.backdropGroup.add(this.fallbackBackdropGroup);
    this.root.add(this.floorGroup, this.architectureGroup, this.portalsGroup, this.backdropGroup);
    this.createFloor();
    this.createArchitecture();
    this.createChasm();
    this.createPortals();
    this.flushBoxes();
    this.setSimulationTime(0);
    this.assetLoader = new Story34CastleAssetLoader({
      onLoaded: () => {
        if (!this.disposed) this.fallbackBackdropGroup.visible = false;
      }
    });
    this.backdropGroup.add(this.assetLoader.root);
    void this.assetLoader.load();
    void this.loadPortalFrameGlbs();
  }

  public setSimulationTime(seconds: number): void {
    if (this.disposed || !Number.isFinite(seconds)) return;
    const time = Math.max(0, seconds);
    const rewound = time < this.lastSimulationTime;
    for (const portal of this.portals.values()) {
      if (rewound) portal.flashStarted = -Infinity;
      const elapsed = time - portal.flashStarted;
      portal.surface.uniforms.simulationTime.value = time;
      portal.surface.uniforms.transitFlash.value = elapsed >= 0 && elapsed < PORTAL_FLASH_SECONDS_DEV
        ? 1 - elapsed / PORTAL_FLASH_SECONDS_DEV : 0;
    }
    const pulse = 0.5 + Math.sin(time * 1.6) * 0.5;
    for (const material of this.glowMaterials) material.opacity = 0.38 + pulse * 0.12;
    for (const material of this.flameMaterials) material.emissiveIntensity = 0.85 + Math.sin(time * 3.3) * 0.12;
    this.lastSimulationTime = time;
  }

  public setAtmosphereTime(seconds: number): void { this.setSimulationTime(seconds); }

  /** Call once for the source and once for the destination after a committed transfer. */
  public flashPortalTransit(portalId: Story34PortalId, simulationSeconds: number): void {
    if (this.disposed || !Number.isFinite(simulationSeconds)) return;
    const portal = this.portals.get(portalId);
    if (!portal) return;
    portal.flashStarted = Math.max(0, simulationSeconds);
    portal.surface.uniforms.transitFlash.value = 1;
  }

  public getPortalAnchor(portalId: Story34PortalId): THREE.Group | null {
    return this.disposed ? null : this.portals.get(portalId)?.anchor ?? null;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const inst of this.portalFrameInstances) inst.removeFromParent();
    this.portalFrameInstances.length = 0;
    this.portalFrameAsset?.dispose();
    this.portalFrameAsset = null;
    this.proceduralPortalFrameMeshes.length = 0;
    this.assetLoader.dispose();
    this.root.removeFromParent();
    for (const batch of this.batches) batch.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.batches.length = 0;
    this.geometries.clear();
    this.materials.clear();
    this.boxInstances.clear();
    this.portals.clear();
    this.glowMaterials.length = 0;
    this.flameMaterials.length = 0;
    this.root.clear();
  }

  private ownGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }
  private ownMaterial<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    return material;
  }
  private stone(color: number, roughness = 0.9): THREE.MeshStandardMaterial {
    return this.ownMaterial(new THREE.MeshStandardMaterial({ color, roughness }));
  }

  /** Static boxes share one geometry and are batched by material to keep H255 draw calls low. */
  private box(size: Triple, position: Triple, material: THREE.Material, rotation: Triple = [0, 0, 0]): void {
    const key = this.boxParent.uuid + ':' + material.uuid;
    let batch = this.boxInstances.get(key);
    if (!batch) {
      batch = { material, parent: this.boxParent, entries: [] };
      this.boxInstances.set(key, batch);
    }
    batch.entries.push({ size, position, rotation });
  }

  private flushBoxes(): void {
    const geometry = this.ownGeometry(new THREE.BoxGeometry(1, 1, 1));
    const transform = new THREE.Object3D();
    for (const { material, parent, entries } of this.boxInstances.values()) {
      const batch = new THREE.InstancedMesh(geometry, material, entries.length);
      batch.name = 'Story34StaticMasonryBatch';
      entries.forEach((entry, i) => {
        transform.position.set(...entry.position);
        transform.rotation.set(...entry.rotation);
        transform.scale.set(...entry.size);
        transform.updateMatrix();
        batch.setMatrixAt(i, transform.matrix);
      });
      batch.instanceMatrix.needsUpdate = true;
      batch.receiveShadow = true;
      batch.castShadow = false;
      parent.add(batch);
      this.batches.push(batch);
    }
    this.boxInstances.clear();
  }

  private createFloor(): void {
    const grout = this.stone(0x5c6370);
    const foundation = this.stone(0x3a455d);
    const tileMaterials = [this.stone(0x979cab), this.stone(0x858d9e)];
    const half = STORY34_GRID_STEP_DEV * 0.5 - 0.012;
    const cut = STORY34_GRID_STEP_DEV * 0.17;
    const shape = new THREE.Shape();
    shape.moveTo(-half + cut, -half);
    shape.lineTo(half - cut, -half);
    shape.lineTo(half, -half + cut);
    shape.lineTo(half, half - cut);
    shape.lineTo(half - cut, half);
    shape.lineTo(-half + cut, half);
    shape.lineTo(-half, half - cut);
    shape.lineTo(-half, -half + cut);
    shape.closePath();
    const tileGeometry = this.ownGeometry(new THREE.ExtrudeGeometry(shape, {
      depth: TILE_THICKNESS, bevelEnabled: false, curveSegments: 1, steps: 1
    }));
    tileGeometry.rotateX(-Math.PI / 2);
    const tilePositions: Triple[][] = [[], []];
    for (const floor of STORY34_FLOOR_RECTS_DEV) {
      this.box([floor.width, 0.09, floor.depth], [floor.x, floor.y - 0.07, floor.z], grout);
      const height = floor.y - ABYSS_Y_DEV - 0.09;
      this.box([floor.width - 0.015, height, floor.depth - 0.015],
        [floor.x, ABYSS_Y_DEV + height / 2, floor.z], foundation);
      const columns = Math.round(floor.width / STORY34_GRID_STEP_DEV);
      const rows = Math.round(floor.depth / STORY34_GRID_STEP_DEV);
      for (let col = 0; col < columns; col += 1) {
        for (let row = 0; row < rows; row += 1) {
          tilePositions[(col + row) % 2].push([
            floor.minX + (col + 0.5) * STORY34_GRID_STEP_DEV,
            floor.y - TILE_THICKNESS,
            floor.minZ + (row + 0.5) * STORY34_GRID_STEP_DEV
          ]);
        }
      }
    }
    const matrix = new THREE.Matrix4();
    tilePositions.forEach((positions, colorIndex) => {
      const tiles = new THREE.InstancedMesh(tileGeometry, tileMaterials[colorIndex], positions.length);
      tiles.name = 'Story34OctagonalFloorTiles';
      positions.forEach((position, i) => tiles.setMatrixAt(i, matrix.makeTranslation(...position)));
      tiles.instanceMatrix.needsUpdate = true;
      tiles.receiveShadow = true;
      this.floorGroup.add(tiles);
      this.batches.push(tiles);
    });
  }

  private createArchitecture(): void {
    const wall = this.stone(0x444b62);
    const trim = this.stone(0x7c879c);
    const alternateBrick = this.stone(0x515a72);
    const timber = this.stone(0x624037);
    const gold = this.ownMaterial(new THREE.MeshStandardMaterial({ color: 0xb99046, roughness: 0.5, metalness: 0.45 }));
    const flame = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0xffc65e, emissive: 0xff7c22, emissiveIntensity: 0.85, roughness: 0.45
    }));
    this.flameMaterials.push(flame);

    // Visible centre enclosure walls follow the exact shared collision footprints without corner overlap.
    const enclosureTop = STORY34_CENTER_FLOOR_Y_DEV + 0.34;
    const southWall = STORY34_CENTER_WALLS_DEV.find((wallBounds) => wallBounds.id === 's34_center_south_wall');
    const southWallMinZ = southWall?.minZ ?? 0.64;
    const southTrimMinZ = southWallMinZ - 0.0175;
    for (const bounds of STORY34_CENTER_WALLS_DEV) {
      const width = bounds.maxX - bounds.minX;
      const isSouthWall = bounds.id === 's34_center_south_wall';
      const maxZ = isSouthWall ? bounds.maxZ : Math.min(bounds.maxZ, southWallMinZ);
      const depth = maxZ - bounds.minZ;
      const x = (bounds.minX + bounds.maxX) / 2;
      const z = (bounds.minZ + maxZ) / 2;
      this.box([width, enclosureTop + 0.08, depth], [x, (enclosureTop - 0.08) / 2, z], wall);
      const trimMinZ = bounds.minZ - 0.0175;
      const trimMaxZ = isSouthWall ? bounds.maxZ + 0.0175 : Math.min(bounds.maxZ + 0.0175, southTrimMinZ);
      this.box([width + 0.035, 0.09, trimMaxZ - trimMinZ], [x, enclosureTop + 0.045, (trimMinZ + trimMaxZ) / 2], trim);
    }

    // Stepped north wall stays behind each region, leaving every portal approach clear.
    this.boxParent = this.fallbackBackdropGroup;
    for (const bay of [
      { x: -3.85, width: 3.5, z: -2.27, baseY: 0 },
      { x: 0, width: 4.2, z: -2.97, baseY: STORY34_CENTER_FLOOR_Y_DEV },
      { x: 3.85, width: 3.5, z: -2.27, baseY: 0 }
    ]) {
      this.box([bay.width + 0.08, 2.6, 0.26], [bay.x, bay.baseY + 1.25, bay.z], wall);
      const brickWidth = 0.7;
      const rows = 7;
      const columns = Math.ceil(bay.width / brickWidth);
      for (let row = 0; row < rows; row += 1) {
        const offset = row % 2 === 0 ? 0 : -brickWidth / 2;
        for (let col = 0; col <= columns; col += 1) {
          const rawLeft = bay.x - bay.width / 2 + col * brickWidth + offset;
          const left = Math.max(rawLeft, bay.x - bay.width / 2);
          const right = Math.min(rawLeft + brickWidth, bay.x + bay.width / 2);
          if (right - left < 0.02) continue;
          this.box([right - left - 0.015, 0.31, 0.04],
            [(left + right) / 2, bay.baseY + 0.15 + row * 0.34, bay.z + 0.145],
            (row + col) % 3 === 0 ? alternateBrick : wall);
        }
      }
      this.box([bay.width, 0.1, 0.34], [bay.x, bay.baseY + 0.23, bay.z + 0.02], trim);
    }
    for (const side of [-1, 1]) {
      this.box([0.22, 1.45, 5.74], [side * 5.72, 0.65, 0.65], wall);
      this.box([0.27, 0.1, 5.74], [side * 5.72, 1.43, 0.65], trim);
      // Step-back bridge between center and side north bays sits cleanly above enclosure trim and outside inner portals.
      this.box([0.08, 0.665, 0.56], [side * 2.14, 1.4675, -2.62], wall);
      this.box([4.9, 0.22, 0.16], [side * 3.15, 0.1, 3.59], trim);
      for (const x of [side * 2.26, side * 5.48]) {
        this.box([0.14, 2.6, 0.14], [x, 1.28, -2.19], timber);
      }
      this.box([3.3, 0.12, 0.16], [side * 3.85, 2.5, -2.19], timber);
      this.box([1.55, 0.12, 0.14], [side * 4.82, 2.16, -2.17], timber, [0, 0, side * -0.48]);
      this.createWindow(side * 3.65, 1.0, -2.11, trim);
      for (const x of [side * 2.55, side * 4.95]) {
        this.box([0.1, 0.25, 0.1], [x, 1.4, -2.06], gold);
        this.box([0.22, 0.065, 0.16], [x, 1.51, -2.02], gold);
        this.box([0.08, 0.22, 0.08], [x, 1.65, -2.02], flame, [0, 0, side * 0.12]);
      }
      // Keep north-wall shelves and ornaments strictly behind `minZ = -2.10` (`z <= -2.11`).
      this.box([0.8, 0.07, 0.12], [side * 3.2, 0.96, -2.17], timber);
      for (let i = 0; i < 4; i += 1) {
        this.box([0.1, 0.24 + (i % 2) * 0.05, 0.1],
          [side * 3.2 - 0.25 + i * 0.16, 1.14, -2.17], i % 2 === 0 ? gold : alternateBrick);
      }
    }
    // Central wall sconces sit above the serving hatch; the hatch itself is a station model.
    for (const x of [-0.18, 0.18]) {
      this.box([0.065, 0.18, 0.09], [x, 2.75, -2.75], gold);
      this.box([0.065, 0.16, 0.065], [x, 2.9, -2.75], flame);
    }
    this.boxParent = this.architectureGroup;
  }

  private createWindow(x: number, y: number, z: number, frameMaterial: THREE.Material): void {
    const shape = new THREE.Shape();
    shape.moveTo(-0.32, 0);
    shape.lineTo(0.32, 0);
    shape.lineTo(0.32, 0.77);
    shape.quadraticCurveTo(0.32, 1.12, 0, 1.28);
    shape.quadraticCurveTo(-0.32, 1.12, -0.32, 0.77);
    shape.closePath();
    const glassMaterial = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x9ec9df, emissive: 0x628fbc, emissiveIntensity: 0.42, roughness: 0.4,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    const window = new THREE.Mesh(this.ownGeometry(new THREE.ShapeGeometry(shape, 10)), glassMaterial);
    window.position.set(x, y, z + 0.015);
    this.fallbackBackdropGroup.add(window);
    this.box([0.74, 0.09, 0.12], [x, y, z + 0.04], frameMaterial);
    this.box([0.055, 1.2, 0.075], [x, y + 0.6, z + 0.04], frameMaterial);
    this.box([0.59, 0.055, 0.075], [x, y + 0.53, z + 0.04], frameMaterial);
  }

  private createChasm(): void {
    const gap = STORY34_SOUTH_CHASM_DEV;
    const dark = this.ownMaterial(new THREE.MeshBasicMaterial({ color: 0x082336 }));
    const abyss = new THREE.Mesh(this.ownGeometry(new THREE.PlaneGeometry(18, 14)), dark);
    abyss.rotation.x = -Math.PI / 2;
    abyss.position.set(0, ABYSS_Y_DEV - 0.05, 0);
    this.floorGroup.add(abyss);
    const glow = this.ownMaterial(new THREE.MeshBasicMaterial({
      color: 0x20e9d1, transparent: true, opacity: 0.45, depthWrite: false
    }));
    this.glowMaterials.push(glow);
    const gapGlow = new THREE.Mesh(this.ownGeometry(new THREE.PlaneGeometry(
      gap.maxX - gap.minX - 0.02, gap.maxZ - gap.minZ
    )), glow);
    gapGlow.rotation.x = -Math.PI / 2;
    gapGlow.position.set((gap.minX + gap.maxX) / 2, ABYSS_Y_DEV + 0.04, (gap.minZ + gap.maxZ) / 2);
    this.floorGroup.add(gapGlow);
    const postMaterial = this.stone(0xb6a170, 0.6);
    const ropeMaterial = this.stone(0xc4af80);
    // Keep chasm fence posts inside the chasm lip (`|x| <= 0.69`, `z <= 2.74`) so bottom counters stay unobstructed.
    const postZ = [1.02, 1.92, 2.74];
    for (const x of [gap.minX + 0.05, gap.maxX - 0.05]) {
      for (const z of postZ) {
        this.box([0.1, 0.45, 0.1], [x, 0.225, z], postMaterial);
        this.box([0.14, 0.08, 0.14], [x, 0.48, z], postMaterial);
      }
      for (let i = 1; i < postZ.length; i += 1) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(x, 0.44, postZ[i - 1]),
          new THREE.Vector3(x, 0.23, (postZ[i - 1] + postZ[i]) / 2),
          new THREE.Vector3(x, 0.44, postZ[i])
        );
        const rope = new THREE.Mesh(this.ownGeometry(new THREE.TubeGeometry(curve, 8, 0.024, 5, false)), ropeMaterial);
        this.architectureGroup.add(rope);
      }
    }
  }

  private createPortals(): void {
    const gold = this.ownMaterial(new THREE.MeshStandardMaterial({ color: 0xd5b45e, roughness: 0.44, metalness: 0.5 }));
    const frameGeometry = this.ownGeometry(new THREE.TorusGeometry(0.5, 0.065, 8, 40));
    const surfaceGeometry = this.ownGeometry(new THREE.CircleGeometry(0.445, 40));
    const crownGeometry = this.ownGeometry(new THREE.SphereGeometry(0.06, 8, 6));
    for (const spec of Object.values(STORY34_PORTALS_DEV)) {
      const anchor = new THREE.Group();
      anchor.name = `Story34Portal_${spec.id}`;
      anchor.position.set(spec.center.x, spec.center.y, spec.center.z);
      const frame = new THREE.Mesh(frameGeometry, gold);
      frame.position.y = 0.6;
      frame.scale.set(0.72, 1.06, 1);
      this.proceduralPortalFrameMeshes.push(frame);
      anchor.add(frame);
      for (const x of [-0.15, 0, 0.15]) {
        const crown = new THREE.Mesh(crownGeometry, gold);
        crown.position.set(x, 1.16 + (x === 0 ? 0.055 : 0), 0);
        this.proceduralPortalFrameMeshes.push(crown);
        anchor.add(crown);
      }
      const surfaceMaterial = this.ownMaterial(new THREE.ShaderMaterial({
        uniforms: {
          portalColor: { value: new THREE.Color(spec.color) },
          simulationTime: { value: 0 }, transitFlash: { value: 0 }
        },
        vertexShader: PORTAL_VERTEX_SHADER, fragmentShader: PORTAL_FRAGMENT_SHADER,
        transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      }));
      const surface = new THREE.Mesh(surfaceGeometry, surfaceMaterial);
      surface.position.set(0, 0.6, 0.015);
      surface.scale.set(0.72, 1.06, 1);
      surface.renderOrder = 1;
      anchor.add(surface);
      this.portalsGroup.add(anchor);
      this.portals.set(spec.id, { anchor, surface: surfaceMaterial, flashStarted: -Infinity });
    }
  }

  private async loadPortalFrameGlbs(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s34-portal-brass-frame-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.portalFrameAsset = asset;
    for (const portal of this.portals.values()) {
      const frame = asset.create();
      if (!frame) continue;
      frame.name = `${portal.anchor.name}_BrassFrameGlb`;
      portal.anchor.add(frame);
      this.portalFrameInstances.push(frame);
    }
    if (this.portalFrameInstances.length > 0) {
      for (const mesh of this.proceduralPortalFrameMeshes) {
        mesh.visible = false;
      }
    }
  }
}
