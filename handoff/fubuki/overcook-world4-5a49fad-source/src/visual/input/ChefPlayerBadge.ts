// ChefPlayerBadge - 협동 셰프 번호·색상 표시 (Story 2-3)
// API: new ChefPlayerBadge(playerNumber: 1|2|3|4, options?: { headHeight?: number })
//      public readonly root: THREE.Group
//      setVisible(visible: boolean): void, dispose(): void
//
// root는 chef actorRoot에 붙일 local그룹, y0 발밑을 원점.
// 번호 P1/P2/P3/P4 는 CanvasTexture+Sprite 로 headHeight 기본1.55에 표시(최종높이는 앱이 override).
// 배경/외곽선 대비를 확보하고 실제 셰프색 blue/red/yellow/green을 일관되게 적용.
// 색만으로 구별하지 않고 숫자 표시 필수.
//
// 자체 RAF/timer/카메라/renderer/DOM event 금지. Sprite 기본billboard.
// 움직임·점프·platform은 부모 actorRoot를 따름.
// 기존 selected-chef ring을 삭제/수정하지 않고 새 badge는 coop에서만 앱이 생성/표시.
// 부모 scale 따른 개발크기 조정은 앱이 결정.
// Canvas가 없거나 context 생성 실패 시 번호 texture 실패 때문에 게임 전체를 깨지 않고
// 작은 컬러 ring fallback 유지. 공유 자료구조 있으면 double-dispose 피하고 반복 dispose 안전.

import * as THREE from 'three';

export type PlayerNumber = 1 | 2 | 3 | 4;

export interface PlayerBadgePalette {
  readonly bg: string;
  readonly ring: string;
  readonly text: string;
}

// 실제 배우 순서: 파랑/빨강/노랑/초록 (색+숫자 둘 다로 식별).
export const PLAYER_COLORS: ReadonlyMap<PlayerNumber, PlayerBadgePalette> = new Map([
  [1, { bg: '#3B82F6', ring: '#1D4ED8', text: '#FFFFFF' }],
  [2, { bg: '#EF4444', ring: '#B91C1C', text: '#FFFFFF' }],
  [3, { bg: '#EAB308', ring: '#92400E', text: '#111827' }],
  [4, { bg: '#22C55E', ring: '#15803D', text: '#FFFFFF' }],
]);

export interface ChefPlayerBadgeOptions {
  headHeight?: number;
}

// 1.55 기본 머리높이 기준. 부모 actorRoot scale 따라 앱이 최종 크기 조정.
const BASE_HEAD_HEIGHT = 1.55;

// 발밑 ground ring: y=+0.015, radius 0.34~0.39 작은 개발값
const GROUND_RING_RADIUS_INNER = 0.34;
const GROUND_RING_RADIUS_OUTER = 0.39;

// 배경 원: 스프라이트 배지 (번호 포함)
const BADGE_SPRITE_SIZE = 0.62;

export class ChefPlayerBadge {
  public readonly root: THREE.Group;

  private readonly faceGroup: THREE.Group;
  private readonly badgeSprite: THREE.Sprite;
  private readonly groundRing: THREE.Mesh;
  private visible = true;

  // disposeId: 같은 인스턴스가 두 번 dispose되었는지 추적 (shared resource 방지)
  private readonly disposeId = ChefPlayerBadge.acquireDisposeId();

  // Shared material/geometry pool: double-dispose 방지
  private static readonly ownedRingGeometry = new THREE.RingGeometry(
    GROUND_RING_RADIUS_INNER,
    GROUND_RING_RADIUS_OUTER,
    24
  );

  private static nextDisposeId = 0;
  private static acquireDisposeId(): number {
    return ChefPlayerBadge.nextDisposeId++;
  }

  private disposed = false;

  constructor(
    public readonly playerNumber: PlayerNumber,
    options: ChefPlayerBadgeOptions = {}
  ) {
    const headHeight = options.headHeight ?? BASE_HEAD_HEIGHT;

    // 1. root: local 그룹, y0 발밑을 원점
    this.root = new THREE.Group();
    this.root.name = `chef-badge-p${playerNumber}`;
    this.root.position.y = 0;

    // 2. faceGroup: 배지 그룹
    this.faceGroup = new THREE.Group();
    this.faceGroup.name = 'badge-face';
    this.root.add(this.faceGroup);

    // 3. 배지 스프라이트 (CanvasTexture + Sprite)
    const color = PLAYER_COLORS.get(playerNumber)!;
    const canvas = this._createNumberCanvas(playerNumber, color);
    const texture = this._makeTextureSafely(canvas);
    const material = texture
      ? new THREE.SpriteMaterial({ map: texture, depthTest: false })
      : null;

    this.badgeSprite = material
      ? new THREE.Sprite(material)
      : this._createFallbackSprite(color);

    this.badgeSprite.name = 'badge-number';
    this.faceGroup.add(this.badgeSprite);

    // 스프라이트 scale: 기본 크기 (headHeight 기반)
    // 배지 중심 기준 양쪽으로 BADGE_SPRITE_SIZE 만큼
    const scale = headHeight / BASE_HEAD_HEIGHT;
    this.badgeSprite.scale.set(
      BADGE_SPRITE_SIZE * scale,
      BADGE_SPRITE_SIZE * scale,
      1
    );
    // 배지는 faceGroup 중앙에 위치

    // 4. ground ring: 발밑 y=+0.015, 반지름 0.34/0.39
    const ringMat = new THREE.MeshBasicMaterial({
      color: color.ring,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.groundRing = new THREE.Mesh(
      ChefPlayerBadge.ownedRingGeometry.clone(),
      ringMat
    );
    this.groundRing.name = 'ground-ring';
    this.groundRing.position.y = 0.015;
    this.root.add(this.groundRing);

    // 초기 위치: faceGroup 중심에 맞춘 후 배지와 정렬
    this._updateScale(headHeight);
  }

  public setVisible(visible: boolean): void {
    if (this.disposed) return;
    this.visible = visible;
    this.root.visible = visible;
    if (this.badgeSprite.material) {
      this.badgeSprite.material.visible = visible;
    }
    this.groundRing.visible = visible;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // root 제거
    this.root.removeFromParent();

    // badgeSprite material 해제
    if (this.badgeSprite.material) {
      this.badgeSprite.material.dispose();
      this.badgeSprite.material = null;
    }
    this.badgeSprite = null as unknown as THREE.Sprite;

    // ground ring: geometry/material 해제
    if (this.groundRing.geometry) {
      this.groundRing.geometry.dispose();
      this.groundRing.geometry = null as unknown as THREE.BufferGeometry;
    }
    if (this.groundRing.material) {
      this.groundRing.material.dispose();
      this.groundRing.material = null as unknown as THREE.Material;
    }
    this.groundRing = null as unknown as THREE.Mesh;

    // faceGroup 비우기
    this.faceGroup.clear();
    this.faceGroup = null as unknown as THREE.Group;

    // root 비우기
    this.root.clear();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.root = null as unknown as THREE.Group;
  }

  private _updateScale(headHeight: number): void {
    if (this.disposed) return;
    const scale = headHeight / BASE_HEAD_HEIGHT;
    if (this.badgeSprite) {
      this.badgeSprite.scale.set(
        BADGE_SPRITE_SIZE * scale,
        BADGE_SPRITE_SIZE * scale,
        1
      );
    }
  }

  private _createNumberCanvas(playerNumber: PlayerNumber, color: PlayerBadgePalette): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const { bg, text } = color;

    // 배경 원
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 번호 텍스트
    ctx.fillStyle = text;
    ctx.font = '700 52px "Arial", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`P${playerNumber}`, 64, 64);

    return canvas;
  }

  private _makeTextureSafely(canvas: HTMLCanvasElement): THREE.CanvasTexture | null {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }
    try {
      // 사본으로 렌더링 시도: 기기가 하드웨어 context를 지원하지 않아도 텍스처는 생성 가능
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      const tempCtx = tempCanvas.getContext('2d');
      if (!tempCtx) return null;
      tempCtx.drawImage(canvas, 0, 0);

      const texture = new THREE.CanvasTexture(tempCanvas);
      texture.needsUpdate = true;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      return texture;
    } catch {
      return null;
    }
  }

  private _createFallbackSprite(color: PlayerBadgePalette): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const ring = new THREE.Mesh(
        ChefPlayerBadge.ownedRingGeometry,
        new THREE.MeshBasicMaterial({ color: color.ring })
      );
      ring.name = 'fallback-ring';
      this.root.add(ring);
      return ring as unknown as THREE.Sprite;
    }

    // 컬러 링 fallback: 번호 texture 없이 색상 링만 표시
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fillStyle = color.bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 4;
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    const material = new THREE.SpriteMaterial({ map: texture, depthTest: false });
    const sprite = new THREE.Sprite(material);
    sprite.name = 'fallback-ring-sprite';
    this.root.add(sprite);
    return sprite;
  }
}
