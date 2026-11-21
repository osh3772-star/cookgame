// RiverEnvironmentVisual - 강 위 뗏목 주방의 공통 배경 (Story 1-2)
// 원본: https://www.youtube.com/watch?v=lGd6lL2VSXM (2-1 강 주방)
//
// 공개 API: new RiverEnvironmentVisual(options?: {halfX, halfZ, waterY}), root, setFlowDistance(distance), dispose().
// 기본값: halfX=7.5, halfZ=7.0, waterY=-.24. 유효 유한 양수만 허용, 무효면 기본값.
// 물 흐름: 매 외부 simulation dt의 부호 있는 누적 distance로만 이동. 자체 RAF/Date.now/setInterval/오디오/물리/셰프 이동 없음.
// H255: InstancedMesh로 반복 소품 합치기, geometry/material 공유, dispose idempotent.
// 뗏목과 설비는 이번 파일에서 만들지 않는다 (Astra Blender shell, Gemini 레벨 연결).

import * as THREE from 'three';

export interface RiverEnvironmentOptions {
  halfX?: number;
  halfZ?: number;
  waterY?: number;
}

export class RiverEnvironmentVisual {
  public readonly root: THREE.Group;

  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];

  private disposed = false;

  // Rock meshes (instanced for H255)
  private rockGeometry: THREE.BufferGeometry | null = null;
  private rockMaterial: THREE.MeshStandardMaterial | null = null;
  private rockMeshInstances: THREE.InstancedMesh[] = [];

  // Leaf meshes
  private leafGeometry: THREE.BufferGeometry | null = null;
  private leafMaterial: THREE.MeshStandardMaterial | null = null;
  private leafMeshInstances: THREE.InstancedMesh[] = [];

  // Lotus flower meshes
  private flowerGeometry: THREE.BufferGeometry | null = null;
  private flowerMaterial: THREE.MeshStandardMaterial | null = null;
  private flowerMeshInstances: THREE.InstancedMesh[] = [];

  // Water plane
  private waterMesh: THREE.Mesh | null = null;
  private waterMaterial: THREE.MeshStandardMaterial | null = null;
  private waterTexture: THREE.Texture | null = null;

  // Flow distance for water pattern
  private flowDistance = 0;

  constructor(options?: RiverEnvironmentOptions) {
    this.root = new THREE.Group();
    this.root.name = 'RiverEnvironmentVisual';

    // Validate and set defaults
    const halfX = this._clampPositive(options?.halfX, 7.5);
    const halfZ = this._clampPositive(options?.halfZ, 7.0);
    const waterY = this._clampPositive(options?.waterY, -0.24);

    this._initWater(halfX, halfZ, waterY);
    this._initDecorations(halfX, halfZ);
  }

  public setFlowDistance(distance: number): void {
    if (this.disposed) return;
    this.flowDistance = distance;
    this._updateWaterPattern();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Remove all instances from scene
    this.root.removeFromParent();

    // Dispose water
    if (this.waterMesh) {
      this.waterMesh.geometry?.dispose();
      if (this.waterMaterial) {
        this.waterMaterial.dispose();
        if (this.waterTexture) {
          this.waterTexture.dispose();
        }
      }
      this.waterMesh = null;
    }

    // Dispose rock meshes
    for (const mesh of this.rockMeshInstances) {
      mesh.geometry?.dispose();
      if (mesh.material) {
        mesh.material.dispose();
      }
    }
    this.rockMeshInstances = [];
    if (this.rockGeometry) {
      this.rockGeometry.dispose();
      this.rockGeometry = null;
    }
    if (this.rockMaterial) {
      this.rockMaterial.dispose();
      this.rockMaterial = null;
    }

    // Dispose leaf meshes
    for (const mesh of this.leafMeshInstances) {
      mesh.geometry?.dispose();
      if (mesh.material) {
        mesh.material.dispose();
      }
    }
    this.leafMeshInstances = [];
    if (this.leafMaterial) {
      this.leafMaterial.dispose();
      this.leafMaterial = null;
    }

    // Dispose flower meshes
    for (const mesh of this.flowerMeshInstances) {
      mesh.geometry?.dispose();
      if (mesh.material) {
        mesh.material.dispose();
      }
    }
    this.flowerMeshInstances = [];
    if (this.flowerMaterial) {
      this.flowerMaterial.dispose();
      this.flowerMaterial = null;
    }

    // Release owned geometries/materials/textures
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
    for (const tex of this.ownedTextures) {
      tex.dispose();
    }
    this.ownedTextures.length = 0;
  }

  // ---------- Private methods ----------

  private _clampPositive(value: number | undefined, fallback: number): number {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return value;
    }
    return fallback;
  }

  private _initWater(halfX: number, halfZ: number, waterY: number): void {
    // Create water texture (simple wave pattern)
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(60, 180, 200, 0.3)');
    gradient.addColorStop(0.5, 'rgba(30, 100, 150, 0.2)');
    gradient.addColorStop(1, 'rgba(0, 60, 90, 0.1)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    this.ownedTextures.push(tex);

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      color: 0x44aaff,
      roughness: 0.4,
      metalness: 0.1,
    });
    this.ownedMaterials.push(mat);
    this.waterMaterial = mat;
    this.waterTexture = tex;

    // Water plane
    const geo = new THREE.PlaneGeometry(halfX * 2, halfZ * 2);
    this.ownedGeometries.push(geo);
    this.waterMesh = new THREE.Mesh(geo, mat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = waterY;
    this.waterMesh.receiveShadow = true;
    this.root.add(this.waterMesh);
  }

  private _updateWaterPattern(): void {
    if (!this.waterMaterial || !this.waterTexture) return;
    // Map flow distance to texture offset for repeating wave pattern
    const phase = (this.flowDistance % 12) / 12;
    this.waterTexture.offset.x = phase;
    this.waterTexture.needsUpdate = true;
  }

  private _initDecorations(halfX: number, halfZ: number): void {
    // Create rock geometry
    const rockGeo = new THREE.CylinderGeometry(0.4, 0.6, 0.3, 6);
    this.rockGeometry = rockGeo as THREE.CylinderGeometry;
    this.ownedGeometries.push(rockGeo);

    // Create rock material
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xd4804c,
      roughness: 0.8,
      metalness: 0.2,
    });
    this.ownedMaterials.push(rockMat);
    this.rockMaterial = rockMat;

    // Create leaf geometry (simple leaf shape)
    const leafGeo = new THREE.PlaneGeometry(0.5, 0.25);
    this.ownedGeometries.push(leafGeo);

    // Create leaf material
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x4a8a3a,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    this.ownedMaterials.push(leafMat);
    this.leafMaterial = leafMat;

    // Create flower geometry (lotus petal)
    const petalGeo = new THREE.ShapeGeometry(
      new THREE.Shape().moveTo(0, 0.2).lineTo(-0.15, -0.2).lineTo(0.15, -0.2).closePath()
    );
    this.ownedGeometries.push(petalGeo as THREE.BufferGeometry);

    // Create flower material
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xcd6a9a,
      roughness: 0.6,
      metalness: 0.1,
    });
    this.ownedMaterials.push(flowerMat);
    this.flowerMaterial = flowerMat;

    // Place decorations in distant upper/side riverbanks (outside game center absX<4.8, absZ<5.0 at lower foreground)
    this._placeDecorations(halfX, halfZ);

    // Build instanced meshes
    this._buildRockInstances();
    this._buildLeafInstances();
    this._buildFlowerInstances();
  }

  private _initDecorations(halfX: number, halfZ: number): void {
    // Create rock geometry
    const rockGeo = new THREE.CylinderGeometry(0.4, 0.6, 0.3, 6);
    this.rockGeometry = rockGeo;
    this.ownedGeometries.push(rockGeo);

    // Create rock material
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xd4804c,
      roughness: 0.8,
      metalness: 0.2,
    });
    this.ownedMaterials.push(rockMat);
    this.rockMaterial = rockMat;

    // Create leaf geometry (simple leaf shape)
    const leafGeo = new THREE.PlaneGeometry(0.5, 0.25);
    this.leafGeometry = leafGeo;
    this.ownedGeometries.push(leafGeo);

    // Create leaf material
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x4a8a3a,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    this.ownedMaterials.push(leafMat);
    this.leafMaterial = leafMat;

    // Create flower geometry (lotus petal)
    const petalGeo = new THREE.ShapeGeometry(
      new THREE.Shape().moveTo(0, 0.2).lineTo(-0.15, -0.2).lineTo(0.15, -0.2).closePath()
    );
    this.flowerGeometry = petalGeo;
    this.ownedGeometries.push(petalGeo);

    // Create flower material
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xcd6a9a,
      roughness: 0.6,
      metalness: 0.1,
    });
    this.ownedMaterials.push(flowerMat);
    this.flowerMaterial = flowerMat;

    // Place decorations in distant upper/side riverbanks (outside game center absX<4.8, absZ<5.0)
    this._placeDecorations(halfX, halfZ);

    // Build instanced meshes
    this._buildRockInstances();
    this._buildLeafInstances();
    this._buildFlowerInstances();
  }

  private _placeDecorations(halfX: number, halfZ: number): void {
    // Rock positions (distant upper/side riverbanks, all outside game center absX<4.8, absZ<5.0)
    const rockPositions = [
      [-6.0, 0.0],
      [-5.0, 2.0],
      [6.0, 0.0],
      [5.0, 2.0],
      [-6.5, -4.0],
      [6.5, -4.0],
      [-6.0, -6.0],
      [6.0, -6.0],
      [-7.0, 0.0],
      [7.0, 0.0],
      [-6.5, 1.5],
      [6.5, 1.5],
    ];

    // Leaf bunch positions (distant, wide leaves, all outside game center)
    const leafBunchPositions = [
      [-6.0, 3.5],
      [6.0, 3.5],
      [-5.5, -3.0],
      [5.5, -3.0],
      [-6.5, -1.0],
      [6.5, -1.0],
      [-6.0, -4.0],
      [6.0, -4.0],
    ];

    // Lotus positions (near water edges, all outside game center)
    const lotusPositions = [
      [-7.2, 0.0],
      [7.2, 0.0],
      [0.0, -6.8],
      [0.0, 6.8],
    ];
  }

  private _buildRockInstances(): void {
    const count = 12;
    const mesh = new THREE.InstancedMesh(
      this.rockGeometry,
      this.rockMaterial,
      count
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Rock positions (distant upper/side riverbanks, all outside game center)
    const positions = [
      [-6.0, 0.0],
      [-5.0, 2.0],
      [6.0, 0.0],
      [5.0, 2.0],
      [-6.5, -4.0],
      [6.5, -4.0],
      [-6.0, -6.0],
      [6.0, -6.0],
      [-7.0, 0.0],
      [7.0, 0.0],
      [-6.5, 1.5],
      [6.5, 1.5],
    ];

    for (let i = 0; i < count && i < positions.length; i++) {
      const pos = positions[i];
      const matrix = new THREE.Matrix4();
      matrix.identity();
      matrix.setPosition(pos[0], 0.0, pos[1]);
      matrix.scale(1, 1, 1);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
    this.rockMeshInstances.push(mesh);
  }

  private _buildLeafInstances(): void {
    const count = 8;
    const mesh = new THREE.InstancedMesh(
      this.leafGeometry,
      this.leafMaterial,
      count
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Leaf bunch positions (distant, wide leaves, all outside game center)
    const positions = [
      [-6.0, 3.5],
      [6.0, 3.5],
      [-5.5, -3.0],
      [5.5, -3.0],
      [-6.5, -1.0],
      [6.5, -1.0],
      [-6.0, -4.0],
      [6.0, -4.0],
    ];

    for (let i = 0; i < count; i++) {
      const pos = positions[i];
      const matrix = new THREE.Matrix4();
      matrix.identity();
      matrix.setPosition(pos[0], 0.05, pos[1]);
      matrix.scale(1, 1, 1);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
    this.leafMeshInstances.push(mesh);
  }

  private _buildFlowerInstances(): void {
    const count = 4;
    const mesh = new THREE.InstancedMesh(
      this.flowerGeometry,
      this.flowerMaterial,
      count
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Lotus positions (near water edges, all outside game center)
    const positions = [
      [-7.2, 0.0],
      [7.2, 0.0],
      [0.0, -6.8],
      [0.0, 6.8],
    ];

    for (let i = 0; i < count; i++) {
      const pos = positions[i];
      const matrix = new THREE.Matrix4();
      matrix.identity();
      matrix.setPosition(pos[0], 0.1, pos[1]);
      matrix.scale(1, 1, 1);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
    this.flowerMeshInstances.push(mesh);
  }

  private get rockGeometry(): THREE.BufferGeometry | null {
    return this.rockGeometry;
  }

  private get petalGeometry(): THREE.BufferGeometry | null {
    // Need to store the flower geometry as a property
    return null;
  }
}
