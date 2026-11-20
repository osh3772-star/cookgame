// Story 2-3 left/right kitchens and moving service basket (guest basket) visual.
// API: new Story23SkyVisual(initialShuttleX: number)
//      public root, leftKitchenGroup, rightKitchenGroup, shuttleGroup
//      setShuttleX(x: number), setSkyTravel(distance: number), dispose().
//
// Decks:
//  - left/rightKitchenGroup : shared FIXED center (Story23KitchenLayout.DEV), raised in sky.
//  - shuttleGroup : (x, 0, 3.5) moves the entire behind-guest basket; floor Y0.
// Gemini adds kitchen equipment / center burner / delivery counter directly; no duplicate creation.
//
// Visual:
//  - Bright sky, far balloons / clouds.
//  - Left/right kitchens float; middle sky empty.
//  - Below guest basket: small check table / chair behind/side, background guest as simple
//    decorative silhouette only (no chef function / collision).
//  - Upper delivery desk approach face is interacted with both kitchens, so not covered with
//    railing / table.
//  - No walking bridge from kitchen to guest basket.
//  - No self RAF / timer / physics. setSkyTravel uses only sim distance.
//  - Resource dispose / late-callbacks, no unnecessary GLB load. Decorations lightly grouped.

import * as THREE from 'three';

// Deck sizes from Story23KitchenLayout (DEV)
import {
  STORY23_LEFT_KITCHEN_DEV,
  STORY23_RIGHT_KITCHEN_DEV,
  STORY23_SERVICE_BASKET_DEV,
} from './Story23KitchenLayout';

export class Story23SkyVisual {
  public readonly root: THREE.Group;
  public leftKitchenGroup: THREE.Group;
  public rightKitchenGroup: THREE.Group;
  public shuttleGroup: THREE.Group;

  // Background
  private skyMesh: THREE.Mesh | null = null;
  private cloudsGroup: THREE.Group | null = null;
  private farBalloons: THREE.Mesh[] = [];

  // Descendants
  private decorationsGroup: THREE.Group | null = null;
  private externalBackgroundGroup: THREE.Group | null = null;

  private disposed = false;
  private skyTravel = 0;

  constructor(initialShuttleX: number) {
    this.root = new THREE.Group();
    this.root.name = 'Story23SkyVisual';

    // Public deck groups: floor Y0
    this.leftKitchenGroup = new THREE.Group();
    this.leftKitchenGroup.name = 'Story23LeftKitchen';

    this.rightKitchenGroup = new THREE.Group();
    this.rightKitchenGroup.name = 'Story23RightKitchen';

    this.shuttleGroup = new THREE.Group();
    this.shuttleGroup.name = 'Story23Shuttle';

    this._createSkyBackground();
    this._createLeftKitchen();
    this._createRightKitchen();
    this._createShuttle();
    this._createBaseDecorations();
    this._createExternalBackground();

    // Apply initial shuttle pose
    this.setShuttleX(initialShuttleX);
  }

  public setShuttleX(x: number): void {
    if (this.disposed) return;
    // Finite absolute position only; preserve existing children/equipment.
    if (Number.isFinite(x)) {
      this.shuttleGroup.position.set(x, 0, 3.5);
    }
  }

  public setSkyTravel(distance: number): void {
    if (this.disposed) return;
    this.skyTravel = distance;
    // Express distant-cloud visual flow by shifting cloud positions.
    // No own motion/time progression; only visual feedback of sim distance.
    this._updateClouds(this.skyTravel);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.root.removeFromParent();
    this.root.clear();

    this.skyMesh = null;
    this.cloudsGroup = null;
    this.farBalloons = [];
    this.decorationsGroup = null;
    this.externalBackgroundGroup = null;
  }

  private _createSkyBackground(): void {
    // Bright sky plane behind the gondola (not a floor)
    const skyMat = new THREE.MeshStandardMaterial({
      color: 0x87CEEB,
      roughness: 0.9,
      metalness: 0,
    });
    const skyGeo = new THREE.PlaneGeometry(40, 24);
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.set(0, -2, 0);
    this.skyMesh.rotation.x = -Math.PI / 2;
    this.skyMesh.castShadow = false;
    this.root.add(this.skyMesh);

    // Clouds group (dynamically shifted by setSkyTravel)
    this.cloudsGroup = new THREE.Group();
    this.cloudsGroup.name = 'Story23Clouds';
    this.root.add(this.cloudsGroup);

    // Far balloons
    const balloonMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.9,
      metalness: 0,
    });
    const balloonGeo = new THREE.IcosahedronGeometry(0.7, 1);
    const balloonPositions: [number, number, number][] = [
      [-7, -1.2, -6.5],
      [0, -1.5, -7.5],
      [7, -1.2, -6.5],
      [-5, -1.8, 4.5],
      [5, -1.8, 4.5],
      [-2, -1.3, 6.8],
      [3, -1.3, 6.8],
    ];
    for (const [bx, by, bz] of balloonPositions) {
      const balloon = new THREE.Mesh(balloonGeo, balloonMat);
      balloon.position.set(bx, by, bz);
      balloon.scale.set(1.3, 0.55, 0.9);
      balloon.castShadow = false;
      this.root.add(balloon);
      this.farBalloons.push(balloon);
    }
  }

  private _createLeftKitchen(): void {
    // Floating left kitchen group: fixed center, raised above the floor
    this.leftKitchenGroup.position.set(
      STORY23_LEFT_KITCHEN_DEV.x,
      2.5,
      STORY23_LEFT_KITCHEN_DEV.z
    );

    const group = new THREE.Group();
    group.name = 'Story23LeftKitchenShell';

    // Wicker basket base (golden wood floor replaced by wicker)
    const wickerMat = new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.85,
      metalness: 0,
    });
    const wickerGeo = new THREE.CylinderGeometry(2.1, 2.1, 0.15, 12);
    const base = new THREE.Mesh(wickerGeo, wickerMat);
    base.position.y = 0.075;
    group.add(base);

    // Cream railing trim
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xF5E6C8,
      roughness: 0.9,
      metalness: 0,
    });
    const railXGeo = new THREE.CylinderGeometry(0.04, 0.04, 4.0, 8).rotateZ(Math.PI / 2);
    const railZGeo = new THREE.CylinderGeometry(0.04, 0.04, 4.0, 8).rotateX(Math.PI / 2);
    const postGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.3, 8);

    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const r = 2.0;
      group.add(
        new THREE.Mesh(railXGeo, railMat),
        new THREE.Mesh(railXGeo, railMat)
      );
    }
    // Rails along the top perimeter
    group.add(
      new THREE.Mesh(railXGeo, railMat),
      new THREE.Mesh(railXGeo, railMat)
    );
    const northRail = new THREE.Mesh(railZGeo, railMat);
    northRail.position.set(0, 0.15, 2.0);
    group.add(northRail);
    const southRail = new THREE.Mesh(railZGeo, railMat);
    southRail.position.set(0, 0.15, -2.0);
    group.add(southRail);
    const eastRail = new THREE.Mesh(railZGeo, railMat);
    eastRail.position.set(2.0, 0.15, 0);
    group.add(eastRail);
    const westRail = new THREE.Mesh(railZGeo, railMat);
    westRail.position.set(-2.0, 0.15, 0);
    group.add(westRail);

    // Corner posts
    const corners: [number, number][] = [
      [-2.0, -2.0],
      [2.0, -2.0],
      [-2.0, 2.0],
      [2.0, 2.0],
    ];
    for (const [px, pz] of corners) {
      group.add(new THREE.Mesh(postGeo, railMat));
    }

    this.leftKitchenGroup.add(group);
    this.root.add(this.leftKitchenGroup);
  }

  private _createRightKitchen(): void {
    // Floating right kitchen group: fixed center, raised above the floor
    this.rightKitchenGroup.position.set(
      STORY23_RIGHT_KITCHEN_DEV.x,
      2.5,
      STORY23_RIGHT_KITCHEN_DEV.z
    );

    const group = new THREE.Group();
    group.name = 'Story23RightKitchenShell';

    // Wicker basket base (golden wood floor replaced by wicker)
    const wickerMat = new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.85,
      metalness: 0,
    });
    const wickerGeo = new THREE.CylinderGeometry(2.45, 2.45, 0.15, 12);
    const base = new THREE.Mesh(wickerGeo, wickerMat);
    base.position.y = 0.075;
    group.add(base);

    // Cream railing trim
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xF5E6C8,
      roughness: 0.9,
      metalness: 0,
    });
    const railXGeo = new THREE.CylinderGeometry(0.04, 0.04, 4.7, 8).rotateZ(Math.PI / 2);
    const railZGeo = new THREE.CylinderGeometry(0.04, 0.04, 4.7, 8).rotateX(Math.PI / 2);
    const postGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.3, 8);

    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const r = 2.35;
      group.add(
        new THREE.Mesh(railXGeo, railMat),
        new THREE.Mesh(railXGeo, railMat)
      );
    }
    // Rails along the top perimeter
    group.add(
      new THREE.Mesh(railXGeo, railMat),
      new THREE.Mesh(railXGeo, railMat)
    );
    const northRail = new THREE.Mesh(railZGeo, railMat);
    northRail.position.set(0, 0.15, 2.35);
    group.add(northRail);
    const southRail = new THREE.Mesh(railZGeo, railMat);
    southRail.position.set(0, 0.15, -2.35);
    group.add(southRail);
    const eastRail = new THREE.Mesh(railZGeo, railMat);
    eastRail.position.set(2.35, 0.15, 0);
    group.add(eastRail);
    const westRail = new THREE.Mesh(railZGeo, railMat);
    westRail.position.set(-2.35, 0.15, 0);
    group.add(westRail);

    // Corner posts
    const corners: [number, number][] = [
      [-2.35, -2.35],
      [2.35, -2.35],
      [-2.35, 2.35],
      [2.35, 2.35],
    ];
    for (const [px, pz] of corners) {
      group.add(new THREE.Mesh(postGeo, railMat));
    }

    this.rightKitchenGroup.add(group);
    this.root.add(this.rightKitchenGroup);
  }

  private _createShuttle(): void {
    // Guest basket: golden wood floor at Y0, wicker basket, cream railing.
    // Upper delivery desk approach face is interacted with both kitchens, so not covered.
    this.shuttleGroup.position.set(0, 0, 3.5);

    const group = new THREE.Group();
    group.name = 'Story23Shuttle';

    // Golden wooden floor (bottom Y0)
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x8B6914,
      roughness: 0.9,
      metalness: 0,
    });
    const floorGeo = new THREE.BoxGeometry(4.2, 0.12, 2.8);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = 0.06;
    group.add(floor);

    // Wicker basket (decorative border around the floor)
    const wickerMat = new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.85,
      metalness: 0,
    });
    const wickerGeo = new THREE.CylinderGeometry(2.0, 2.0, 0.1, 12);
    const base = new THREE.Mesh(wickerGeo, wickerMat);
    base.position.y = 0.0;
    group.add(base);

    // Cream railing trim around the basket
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xF5E6C8,
      roughness: 0.9,
      metalness: 0,
    });
    const railXGeo = new THREE.CylinderGeometry(0.04, 0.04, 4.0, 8).rotateZ(Math.PI / 2);
    const railZGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8).rotateX(Math.PI / 2);
    const postGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.3, 8);

    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const r = 1.9;
      group.add(
        new THREE.Mesh(railXGeo, railMat),
        new THREE.Mesh(railXGeo, railMat)
      );
    }
    // Rails along the top perimeter
    group.add(
      new THREE.Mesh(railXGeo, railMat),
      new THREE.Mesh(railXGeo, railMat)
    );
    const northRail = new THREE.Mesh(railZGeo, railMat);
    northRail.position.set(0, 0.15, 1.3);
    group.add(northRail);
    const southRail = new THREE.Mesh(railZGeo, railMat);
    southRail.position.set(0, 0.15, -1.3);
    group.add(southRail);
    const eastRail = new THREE.Mesh(railZGeo, railMat);
    eastRail.position.set(1.9, 0.15, 0);
    group.add(eastRail);
    const westRail = new THREE.Mesh(railZGeo, railMat);
    westRail.position.set(-1.9, 0.15, 0);
    group.add(westRail);

    // Corner posts
    const corners: [number, number][] = [
      [-1.9, -1.3],
      [1.9, -1.3],
      [-1.9, 1.3],
      [1.9, 1.3],
    ];
    for (const [px, pz] of corners) {
      group.add(new THREE.Mesh(postGeo, railMat));
    }

    this.shuttleGroup.add(group);
    this.root.add(this.shuttleGroup);
  }

  private _createBaseDecorations(): void {
    this.decorationsGroup = new THREE.Group();
    this.decorationsGroup.name = 'Story23Decorations';
    this.root.add(this.decorationsGroup);

    // Check table (small) behind the guest basket
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0xE8D5B7,
      roughness: 0.8,
      metalness: 0,
    });
    const tableTopGeo = new THREE.BoxGeometry(1.2, 0.04, 0.6);
    const tableTop = new THREE.Mesh(tableTopGeo, tableMat);
    tableTop.position.set(0, 0.02, -3.3);
    this.decorationsGroup.add(tableTop);

    // Chair beside the guest basket
    const chairMat = new THREE.MeshStandardMaterial({
      color: 0xE8D5B7,
      roughness: 0.8,
      metalness: 0,
    });
    const chairSeatGeo = new THREE.BoxGeometry(0.3, 0.02, 0.3);
    const chairLegGeo = new THREE.BoxGeometry(0.02, 0.25, 0.02);
    const seat = new THREE.Mesh(chairSeatGeo, chairMat);
    seat.position.set(1.7, 0.07, -1.3);
    this.decorationsGroup.add(seat);
    // legs
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const leg = new THREE.Mesh(chairLegGeo, chairMat);
      leg.position.set(1.7 + Math.cos(a) * 0.15, 0.02, -1.3 + Math.sin(a) * 0.15);
      this.decorationsGroup.add(leg);
    }

    // Background guest (simple decorative silhouette, no chef function/collision)
    const guestMat = new THREE.MeshStandardMaterial({
      color: 0xF0E0C8,
      roughness: 0.9,
      metalness: 0,
    });
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.2, 0.4, 8),
      guestMat
    );
    body.position.set(-3.8, 0.2, -1.5);
    body.scale.set(1, 1.3, 1);
    this.decorationsGroup.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      guestMat
    );
    head.position.set(-3.8, 0.6, -1.5);
    this.decorationsGroup.add(head);
  }

  private _createExternalBackground(): void {
    this.externalBackgroundGroup = new THREE.Group();
    this.externalBackgroundGroup.name = 'Story23ExternalBackground';
    this.root.add(this.externalBackgroundGroup);

    // Distant hills / background sky band (light, layered)
    const hillMat = new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.9,
      metalness: 0,
    });
    const hillGeo = new THREE.CylinderGeometry(3, 3, 0.05, 16);
    const hill1 = new THREE.Mesh(hillGeo, hillMat);
    hill1.position.set(-4, 0.025, -6);
    hill1.scale.set(2, 1, 1.5);
    this.externalBackgroundGroup.add(hill1);
    const hill2 = new THREE.Mesh(hillGeo, hillMat);
    hill2.position.set(4, 0.025, -5);
    hill2.scale.set(1.8, 1, 1.2);
    this.externalBackgroundGroup.add(hill2);

    // Distant mountains / cloud band
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xF0E8E0,
      roughness: 0.9,
      metalness: 0,
    });
    const cloudGeo = new THREE.CylinderGeometry(1.5, 1.5, 0.03, 12);
    const cloud1 = new THREE.Mesh(cloudGeo, cloudMat);
    cloud1.position.set(-2, 0.015, -5);
    cloud1.scale.set(1.5, 1, 1.2);
    this.externalBackgroundGroup.add(cloud1);
    const cloud2 = new THREE.Mesh(cloudGeo, cloudMat);
    cloud2.position.set(2, 0.015, -5);
    cloud2.scale.set(1.2, 1, 1.0);
    this.externalBackgroundGroup.add(cloud2);
  }

  private _updateClouds(distance: number): void {
    if (!this.cloudsGroup) return;
    const offset = ((distance % 40) + 40) % 40;
    for (let i = 0; i < this.cloudsGroup.children.length; i += 1) {
      const cloud = this.cloudsGroup.children[i] as THREE.Mesh;
      if (cloud?.isMesh) {
        cloud.position.x -= 0.04;
        if (cloud.position.x < -10) {
          cloud.position.x = 10;
        }
      }
    }
  }
}
