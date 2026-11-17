import * as THREE from 'three';
import {
  STORY11_CORNER_COUNTERS_DEV,
  STORY11_FLOOR_DRAINS_DEV,
  STORY11_PLATE_RETURN_SPOT_XZ_DEV,
  STORY11_ROOM_BOUNDS_DEV,
} from './Story11KitchenCourse';

/**
 * Stylized procedural Three.js room decor for Story 1-1 ("스토리 1-1 · 사시미 주방").
 * Builds checkered kitchen tiles, flat floor drains, corner timber counters, purple clean-plate
 * return pad indicator, north restaurant doorway & awnings, outer dining deck hints, and a very low
 * unobstructive bottom foreground curb. Uses zero external assets, timers, RAFs, or audio.
 */
export class Story11KitchenVisual {
  public readonly root: THREE.Group;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story11KitchenVisual';

    this.buildTileFloor();
    this.buildFloorDrains();
    this.buildCornerCounters();
    this.buildPlateReturnIndicator();
    this.buildRestaurantSurround();
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private makeMaterial(
    color: number,
    roughness: number,
    metalness = 0.05,
    emissive = 0x000000,
    emissiveIntensity = 0
  ): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity,
    });
    this.ownedMaterials.push(mat);
    return mat;
  }

  private makeMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: readonly [number, number, number],
    rot?: readonly [number, number, number],
    receiveShadow = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.proceduralOwned = true;
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) {
      mesh.rotation.set(rot[0], rot[1], rot[2]);
    }
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }

  private buildTileFloor(): void {
    const floorMat = this.makeMaterial(0xeae2d3, 0.82);
    const tileDarkMat = this.makeMaterial(0xd3c7b4, 0.85);
    const baseFloorGeo = this.trackGeo(new THREE.PlaneGeometry(7.8, 7.0));
    this.root.add(this.makeMesh(baseFloorGeo, floorMat, [0, 0, 0], [-Math.PI / 2, 0, 0], true));

    const step = STORY11_ROOM_BOUNDS_DEV.gridStep;
    const tileGeo = this.trackGeo(new THREE.PlaneGeometry(step * 0.96, step * 0.96));
    for (let ix = -5; ix <= 5; ix += 1) {
      for (let iz = -4; iz <= 4; iz += 1) {
        if ((ix + iz) % 2 === 0) continue;
        const tx = ix * step;
        const tz = iz * step;
        if (Math.abs(tx) > 3.55 || Math.abs(tz) > 3.15) continue;
        this.root.add(this.makeMesh(tileGeo, tileDarkMat, [tx, 0.002, tz], [-Math.PI / 2, 0, 0], true));
      }
    }
  }

  private buildFloorDrains(): void {
    const frameMat = this.makeMaterial(0x525d6b, 0.5, 0.45);
    const slotMat = this.makeMaterial(0x1e293b, 0.75, 0.15);
    const frameGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 0.004, 0.5));
    const barGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.006, 0.045));

    for (const [dx, dz] of STORY11_FLOOR_DRAINS_DEV) {
      this.root.add(this.makeMesh(frameGeo, frameMat, [dx, 0.002, dz], undefined, true));
      for (let i = -2; i <= 2; i += 1) {
        this.root.add(this.makeMesh(barGeo, slotMat, [dx, 0.003, dz + i * 0.09]));
      }
    }
  }

  private buildCornerCounters(): void {
    const bodyMat = this.makeMaterial(0x8f6543, 0.7);
    const topMat = this.makeMaterial(0xd2a878, 0.55);
    const trimMat = this.makeMaterial(0x5c3c22, 0.78);
    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.74, 0.68));
    const topGeo = this.trackGeo(new THREE.BoxGeometry(0.7, 0.06, 0.7));
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(0.72, 0.1, 0.72));

    for (const c of STORY11_CORNER_COUNTERS_DEV) {
      this.root.add(
        this.makeMesh(trimGeo, trimMat, [c.x, 0.05, c.z]),
        this.makeMesh(bodyGeo, bodyMat, [c.x, 0.41, c.z]),
        this.makeMesh(topGeo, topMat, [c.x, 0.77, c.z])
      );
    }
  }

  private buildPlateReturnIndicator(): void {
    const [rx, rz] = STORY11_PLATE_RETURN_SPOT_XZ_DEV;
    const purpleMat = this.makeMaterial(0x7c3aed, 0.45, 0.1, 0x6d28d9, 0.28);
    const discMat = this.makeMaterial(0xdbeafe, 0.4, 0.05);
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.22, 0.28, 24));
    const discGeo = this.trackGeo(new THREE.CircleGeometry(0.22, 24));

    this.root.add(
      this.makeMesh(discGeo, discMat, [rx, 0.842, rz], [-Math.PI / 2, 0, 0]),
      this.makeMesh(ringGeo, purpleMat, [rx, 0.844, rz], [-Math.PI / 2, 0, 0])
    );
  }

  private buildRestaurantSurround(): void {
    const timberDarkMat = this.makeMaterial(0x4a2518, 0.8);
    const awningMat = this.makeMaterial(0x1f2937, 0.82);
    const stoneWallMat = this.makeMaterial(0x7c8591, 0.86);
    const outerDeckMat = this.makeMaterial(0xb49f86, 0.88);
    const matDarkMat = this.makeMaterial(0x312e2b, 0.9);
    const lanternMat = this.makeMaterial(0xd946ef, 0.45, 0.05, 0xc026d3, 0.45);
    const tableMat = this.makeMaterial(0x6e472b, 0.75);
    const curbMat = this.makeMaterial(0x9ca3af, 0.88);

    // Exterior patio / restaurant aisle strips beyond walls (non-walkable backdrop)
    const sidePatioGeo = this.trackGeo(new THREE.PlaneGeometry(2.6, 8.6));
    this.root.add(
      this.makeMesh(sidePatioGeo, outerDeckMat, [-5.25, -0.02, -0.2], [-Math.PI / 2, 0, 0], true),
      this.makeMesh(sidePatioGeo, outerDeckMat, [5.25, -0.02, -0.2], [-Math.PI / 2, 0, 0], true)
    );
    const northPatioGeo = this.trackGeo(new THREE.PlaneGeometry(13.1, 2.2));
    this.root.add(
      this.makeMesh(northPatioGeo, outerDeckMat, [0, -0.02, -4.6], [-Math.PI / 2, 0, 0], true)
    );

    // North timber header & sloped black awnings strictly behind north row (never blocks stations)
    const northBeamGeo = this.trackGeo(new THREE.BoxGeometry(7.9, 0.36, 0.42));
    const northSideWallGeo = this.trackGeo(new THREE.BoxGeometry(2.85, 0.95, 0.24));
    const awningGeo = this.trackGeo(new THREE.BoxGeometry(2.75, 0.1, 0.65));
    this.root.add(
      this.makeMesh(northBeamGeo, timberDarkMat, [0, 1.38, -3.28]),
      this.makeMesh(northSideWallGeo, timberDarkMat, [-2.42, 0.62, -3.32]),
      this.makeMesh(northSideWallGeo, timberDarkMat, [2.42, 0.62, -3.32]),
      this.makeMesh(awningGeo, awningMat, [-2.42, 1.15, -3.08], [0.22, 0, 0]),
      this.makeMesh(awningGeo, awningMat, [2.42, 1.15, -3.08], [0.22, 0, 0])
    );

    // North central doorway canopy, welcome mat & decorative restaurant emblem/sign
    const doorArchMatGeo = this.trackGeo(new THREE.BoxGeometry(1.45, 0.015, 0.72));
    const norenGeo = this.trackGeo(new THREE.BoxGeometry(1.5, 0.42, 0.14));
    const signGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.75, 0.08));
    this.root.add(
      this.makeMesh(doorArchMatGeo, matDarkMat, [0, 0.008, -2.74]),
      this.makeMesh(norenGeo, awningMat, [0, 1.28, -3.12]),
      this.makeMesh(signGeo, lanternMat, [0.95, 1.12, -3.14])
    );

    // Side low stone/timber parapet walls outside kitchen perimeter
    const sideWallGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.92, 6.2));
    this.root.add(
      this.makeMesh(sideWallGeo, stoneWallMat, [-3.84, 0.46, -0.04]),
      this.makeMesh(sideWallGeo, stoneWallMat, [3.84, 0.46, -0.04])
    );

    // Simple decorative patron dining tables strictly outside gameplay bounds (|x| > 4.6)
    const tableGeo = this.trackGeo(new THREE.BoxGeometry(0.75, 0.56, 0.75));
    const seatGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.32));
    for (const [tx, tz] of [
      [-4.85, -1.3],
      [-4.85, 1.3],
      [4.85, -1.4],
      [4.85, 1.2],
    ] as const) {
      this.root.add(
        this.makeMesh(tableGeo, tableMat, [tx, 0.28, tz]),
        this.makeMesh(seatGeo, timberDarkMat, [tx, 0.18, tz - 0.58]),
        this.makeMesh(seatGeo, timberDarkMat, [tx, 0.18, tz + 0.58])
      );
    }

    // Very low bottom foreground curb so bottom chopping boards & center floor remain unobstructed
    const southCurbGeo = this.trackGeo(new THREE.BoxGeometry(8.2, 0.06, 0.42));
    this.root.add(this.makeMesh(southCurbGeo, curbMat, [0, 0.03, 3.68], undefined, true));
  }

  public dispose(): void {
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      child.removeFromParent();
    }
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
  }
}
