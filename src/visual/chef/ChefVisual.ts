import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  ClipEventTable,
  ClipName,
  DispatchedActionEvent,
  SocketName
} from '../contracts-bridge';
import {
  ActionEventDispatcher,
  type ActiveRunEventState
} from '../timeline/ActionEventDispatcher';
import { SecondaryMotion } from './SecondaryMotion';
import { CHEF_VARIANT_HEX } from '../assets/chef-instancing';

const LOCOMOTION_CLIPS: ReadonlySet<ClipName> = new Set([
  'idle',
  'walk',
  'carry_idle',
  'carry_walk'
]);

/**
 * Per-chef animation controller, runId tracker, socket accessor, and sub-frame event evaluator
 * (Cards T10, T11, B8.2, B8.3, E6, E7).
 */
export class ChefVisual {
  public readonly mixer: THREE.AnimationMixer;
  public readonly secondaryMotion: SecondaryMotion;

  private readonly actions = new Map<ClipName, THREE.AnimationAction>();
  private readonly sockets = new Map<SocketName, THREE.Object3D>();
  private readonly forwardGizmo: THREE.Object3D | null;

  private currentClip: ClipName = 'idle';
  private activeAction: THREE.AnimationAction | null = null;
  private activeRunId = 0;
  private runState: ActiveRunEventState | null = null;
  private gripOccurredInCurrentRun = false;
  private releaseOccurredInCurrentRun = false;

  private readonly posScratch = new THREE.Vector3();
  private readonly quatScratch = new THREE.Quaternion();

  constructor(
    public readonly actorId: string,
    public readonly actorRoot: THREE.Group,
    public readonly rigRoot: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    private readonly eventTable: ClipEventTable,
    private readonly dispatcher: ActionEventDispatcher
  ) {
    this.mixer = new THREE.AnimationMixer(rigRoot);

    for (const clip of clips) {
      const name = clip.name as ClipName;
      const action = this.mixer.clipAction(clip);
      const meta = this.eventTable.clips[name];
      if (meta && !meta.loop) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
      }
      this.actions.set(name, action);
    }

    for (const sockName of ['hand_r_socket', 'carry_socket', 'hat_pivot'] as const) {
      const sock = rigRoot.getObjectByName(sockName);
      if (sock) {
        this.sockets.set(sockName, sock);
      }
    }

    this.forwardGizmo = rigRoot.getObjectByName('forward_arrow_gizmo') ?? null;
    if (this.forwardGizmo) {
      this.forwardGizmo.visible = false;
    }

    this.secondaryMotion = new SecondaryMotion(this.sockets.get('hat_pivot') ?? null);
    this.transitionTo('idle', 0);
  }

  public getCurrentClip(): ClipName {
    return this.currentClip;
  }

  public getActiveRunId(): number {
    return this.activeRunId;
  }

  public isPlayingOneShotAction(): boolean {
    return !LOCOMOTION_CLIPS.has(this.currentClip);
  }

  public hasGripOccurredInRun(): boolean {
    return this.gripOccurredInCurrentRun;
  }

  public hasReleaseOccurredInRun(): boolean {
    return this.releaseOccurredInCurrentRun;
  }

  public getSocket(name: SocketName): THREE.Object3D | undefined {
    return this.sockets.get(name);
  }

  public setForwardGizmoVisible(visible: boolean): void {
    if (this.forwardGizmo) {
      this.forwardGizmo.visible = visible;
    }
  }

  /**
   * Updates base locomotion (`idle`, `walk`, `carry_idle`, `carry_walk`) without interrupting
   * an active non-locomotion action unless `force` is set.
   */
  public setLocomotion(isMoving: boolean, isCarrying: boolean, moveSpeedRatio = 1.0, force = false): void {
    if (!force && !LOCOMOTION_CLIPS.has(this.currentClip) && this.currentClip !== 'chop') {
      return;
    }
    if (!force && this.currentClip === 'chop') {
      return;
    }

    const desired: ClipName = isCarrying
      ? isMoving
        ? 'carry_walk'
        : 'carry_idle'
      : isMoving
        ? 'walk'
        : 'idle';

    if (this.currentClip !== desired) {
      this.transitionTo(desired, 0.10);
    }

    if (this.activeAction && (desired === 'walk' || desired === 'carry_walk')) {
      this.activeAction.timeScale = THREE.MathUtils.clamp(moveSpeedRatio, 0.65, 1.35);
    } else if (this.activeAction) {
      this.activeAction.timeScale = 1.0;
    }
  }

  /**
   * Starts an interactive action (`pickup`, `putdown`, `chop`, `throw`, or explicit clip from DevPanel).
   */
  public playAction(clipName: ClipName, crossfadeSec = 0.08): number {
    return this.transitionTo(clipName, crossfadeSec);
  }

  /**
   * Cancels the current action run, invalidating any remaining unfired events of that runId
   * and returning cleanly to locomotion matching `isCarrying` & `isMoving` (E7).
   */
  public cancelAction(isMoving: boolean, isCarrying: boolean): {
    cancelledClip: ClipName;
    gripOccurred: boolean;
    releaseOccurred: boolean;
  } {
    const prevClip = this.currentClip;
    const gripOccurred = this.gripOccurredInCurrentRun;
    const releaseOccurred = this.releaseOccurredInCurrentRun;
    this.setLocomotion(isMoving, isCarrying, 1.0, true);
    return {
      cancelledClip: prevClip,
      gripOccurred,
      releaseOccurred
    };
  }

  /**
   * Advances mixer & evaluates any crossed normalized events at their EXACT sub-frame timestamps
   * so socket world positions match the exact contact/release pose even at low FPS (E6, V09).
   */
  public stepAndEvaluateEvents(
    scaledDtSec: number,
    onEventImmediate?: (ev: DispatchedActionEvent) => void
  ): DispatchedActionEvent[] {
    if (scaledDtSec <= 0 || !this.runState) {
      return [];
    }

    const timeScale = this.activeAction ? this.activeAction.timeScale : 1.0;
    const effectiveClipDt = scaledDtSec * timeScale;
    const cursorBefore = this.runState.runElapsedSec;

    const pending = this.dispatcher.collectCrossedEvents(this.runState, effectiveClipDt);
    if (pending.length === 0) {
      this.mixer.update(scaledDtSec);
      return [];
    }

    const dispatched: DispatchedActionEvent[] = [];
    let clipTimeCursor = cursorBefore;

    for (const item of pending) {
      const subClipDelta = Math.max(0, item.triggerRunTimeSec - clipTimeCursor);
      const subMixerDelta = timeScale > 1e-6 ? subClipDelta / timeScale : 0;
      if (subMixerDelta > 0) {
        this.mixer.update(subMixerDelta);
      }
      clipTimeCursor = item.triggerRunTimeSec;

      this.actorRoot.updateMatrixWorld(true);

      if (item.event.kind === 'grip') this.gripOccurredInCurrentRun = true;
      if (item.event.kind === 'release') this.releaseOccurredInCurrentRun = true;

      const targetSocketName: SocketName =
        item.event.socketTarget ??
        (item.clipName === 'chop' ? 'hand_r_socket' : 'carry_socket');
      const sockObj = this.sockets.get(targetSocketName) ?? this.actorRoot;
      sockObj.getWorldPosition(this.posScratch);
      sockObj.getWorldQuaternion(this.quatScratch);

      const remainingRealSec =
        timeScale > 1e-6 ? item.remainingFrameSec / timeScale : item.remainingFrameSec;

      const evObj: DispatchedActionEvent = {
        dedupeKey: item.dedupeKey,
        actorId: this.actorId,
        runId: item.runId,
        cycle: item.cycle,
        clipName: item.clipName,
        event: item.event,
        worldPosition: [this.posScratch.x, this.posScratch.y, this.posScratch.z],
        worldQuaternion: [
          this.quatScratch.x,
          this.quatScratch.y,
          this.quatScratch.z,
          this.quatScratch.w
        ],
        remainingFrameSec: remainingRealSec
      };

      dispatched.push(evObj);
      if (onEventImmediate) {
        onEventImmediate(evObj);
      }
    }

    const leftoverClipTime = Math.max(0, cursorBefore + effectiveClipDt - clipTimeCursor);
    const leftoverMixerSec = timeScale > 1e-6 ? leftoverClipTime / timeScale : 0;
    if (leftoverMixerSec > 0) {
      this.mixer.update(leftoverMixerSec);
    }

    return dispatched;
  }

  /**
   * Used exclusively by PreviewController.seek(t) for pure state reconstruction without side effects.
   */
  public setDeterministicPose(clipName: ClipName, localClipTimeSec: number): void {
    this.mixer.stopAllAction();
    const action = this.actions.get(clipName);
    if (!action) return;
    this.currentClip = clipName;
    this.activeAction = action;
    action.reset();
    action.setEffectiveWeight(1);
    action.setEffectiveTimeScale(1);
    action.play();
    const meta = this.eventTable.clips[clipName];
    const dur = meta?.durationSec ?? action.getClip().duration;
    const clampedT = meta?.loop
      ? ((localClipTimeSec % dur) + dur) % dur
      : Math.min(Math.max(0, localClipTimeSec), dur);
    this.mixer.setTime(clampedT);
    this.secondaryMotion.reset();
    this.actorRoot.updateMatrixWorld(true);
  }

  public dispose(): void {
    // A look still attached to this rig releases its per-seat material here (detach is idempotent).
    liveAppearanceByRig.get(this.rigRoot)?.detach();
    this.dispatcher.clearActorHistory(this.actorId);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.rigRoot);
  }

  private transitionTo(clipName: ClipName, crossfadeSec: number): number {
    const nextAction = this.actions.get(clipName);
    if (!nextAction) {
      throw new Error(`ChefVisual(${this.actorId}): missing required clip '${clipName}'`);
    }

    this.activeRunId += 1;
    this.gripOccurredInCurrentRun = false;
    this.releaseOccurredInCurrentRun = false;

    const prevAction = this.activeAction;
    this.currentClip = clipName;
    this.activeAction = nextAction;

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      if (crossfadeSec > 0) {
        prevAction.crossFadeTo(nextAction, crossfadeSec, false);
      } else {
        prevAction.stop();
      }
    }

    const meta = this.eventTable.clips[clipName];
    this.runState = {
      actorId: this.actorId,
      runId: this.activeRunId,
      clipName,
      loop: meta?.loop ?? true,
      durationSec: meta?.durationSec ?? nextAction.getClip().duration,
      events: meta?.events ?? [],
      runElapsedSec: 0
    };

    return this.activeRunId;
  }
}

// ---------------------------------------------------------------------------------------------
// Chef appearance (character selection)
//
// The selected look is a *skin* over the existing chef rig: the cloned skeleton, its clips, mixer,
// sockets (`hand_r_socket`, `carry_socket`, `hat_pivot`) and every ChefVisual call stay exactly as
// they are, so movement, carrying, chopping and work clips are unchanged. A static (unrigged) chef
// GLB is cut into its named parts and each part rides one rig bone rigidly; only the default
// skinned body meshes are hidden while the alternative look is attached.
// ---------------------------------------------------------------------------------------------

/**
 * Query / selection ids shared with the chef-select screen and seat queries
 * (`chef=…`, `chef2..chef4=…`, online `chefId`).
 */
export type ChefAppearanceId =
  | 'default'
  | 'glasses'
  | 'squirrel'
  | 'human_green'
  | 'alien'
  | 'panda'
  | 'cat'
  | 'grandma'
  | 'monkey'
  | 'walrus'
  | 'unicorn';

/** Every look except the rigged default: a static (unskinned) chef GLB worn over the rig. */
export type StaticChefAppearanceId = Exclude<ChefAppearanceId, 'default'>;

export interface StaticChefGlbSpec {
  readonly id: StaticChefAppearanceId;
  readonly url: string;
  readonly sha256: string;
  readonly labelKo: string;
  readonly source: string;
}

export const CHEF_APPEARANCE_IDS: readonly ChefAppearanceId[] = [
  'default',
  'glasses',
  'squirrel',
  'human_green',
  'alien',
  'panda',
  'cat',
  'grandma',
  'monkey',
  'walrus',
  'unicorn',
];

const CHEF_APPEARANCE_ID_SET: ReadonlySet<string> = new Set(CHEF_APPEARANCE_IDS);

/** Trims and lower-cases; anything outside {@link CHEF_APPEARANCE_IDS} is `null`. */
export function parseChefAppearanceId(raw: string | null | undefined): ChefAppearanceId | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  return CHEF_APPEARANCE_ID_SET.has(normalized) ? (normalized as ChefAppearanceId) : null;
}

export function isStaticChefAppearanceId(id: ChefAppearanceId): id is StaticChefAppearanceId {
  return id !== 'default';
}

/**
 * Fubuki's lightweight glasses-chef candidate v0.2 (static Blender export: 56 named meshes, no
 * skin, no clips, faces +Z, feet at y=0). Same bytes as the frontend's copy, so it is not imported
 * twice; the hash pins that exact file.
 */
export const GLASSES_CHEF_GLB = {
  id: 'glasses' as const,
  url: '/assets/frontend/glasses.glb',
  sha256: '6187a996b4450806231f1426e25a05fb9369f356922a0c739b9cf77f678b9f21',
  source: '오버쿡2_안경셰프_경량후보_v0.2.glb'
};

/**
 * All static chef looks (staged under `public/assets/`; hashes pin the exact bytes). Each is an
 * unskinned Blender export with named parts, +Y up, facing +Z, feet at y≈0, ~2 units tall; the
 * template fit scales and grounds it on the rig, so the absolute size does not matter.
 */
export const STATIC_CHEF_GLB_BY_ID: Readonly<Record<StaticChefAppearanceId, StaticChefGlbSpec>> = {
  glasses: { ...GLASSES_CHEF_GLB, labelKo: '안경 셰프' },
  squirrel: {
    id: 'squirrel',
    url: '/assets/chefs/chef-squirrel.glb',
    sha256: '603fe3ba9e09fcc46bc2971e0f153024284ffa4b9bcaa1e0ce0cd190d7fd8f9a',
    labelKo: '빨강 다람쥐',
    source: 'chef-squirrel.glb'
  },
  human_green: {
    id: 'human_green',
    url: '/assets/chefs/chef-human-green.glb',
    sha256: 'fc7b73af8414a95c033ab0ddc1815f9cdeb382ea4b8caa6528a34ea1f2ed6fc6',
    labelKo: '초록 셰프',
    source: 'chef-human-green.glb'
  },
  alien: {
    id: 'alien',
    url: '/assets/chefs/chef-alien.glb',
    sha256: '275516cfd4dc6edad1316c345121ed4891a2457dbdc23b7e6f7cd2abcfe37fa0',
    labelKo: '노랑 외계인',
    source: 'chef-alien.glb'
  },
  panda: {
    id: 'panda',
    url: '/assets/chefs/chef-panda.glb',
    sha256: '1ec3e582f69a641070778d813dc3f8c9bc15fba7d18e3dc9ce4cbc3e3c7519a2',
    labelKo: '노랑 판다',
    source: 'chef-panda.glb'
  },
  cat: {
    id: 'cat',
    url: '/assets/chefs/chef-cat.glb',
    sha256: 'c7f9852a7b4088f935848386b0ca6ec8e957c53a063c713c084e0ae48bd97b06',
    labelKo: '갈색 고양이',
    source: 'chef-cat.glb'
  },
  grandma: {
    id: 'grandma',
    url: '/assets/chefs/chef-grandma.glb',
    sha256: '35d82ebcf3fe0af810a8b4c91970b9cba715cb65d73099520bb063474d339a6d',
    labelKo: '할머니 셰프',
    source: 'chef-grandma.glb'
  },
  monkey: {
    id: 'monkey',
    url: '/assets/chefs-fk-v0.1/08_monkey.glb',
    sha256: '98d9340d562d0ebf0344b299934ab29a23c225d6660d60d68c0cd7ff9455469a',
    labelKo: '원숭이 셰프',
    source: '08_monkey.glb'
  },
  walrus: {
    id: 'walrus',
    url: '/assets/chefs-fk-v0.1/09_walrus.glb',
    sha256: 'f0f760bcbbd9769ca3b9289a200ce60153b85861d8a10ae62edae6801b6ad1f8',
    labelKo: '바다코끼리 셰프',
    source: '09_walrus.glb'
  },
  unicorn: {
    id: 'unicorn',
    url: '/assets/chefs-fk-v0.1/10_unicorn.glb',
    sha256: 'c493208015c7c3d44030221c906b773bba54d0d50426f202da11cf2694fb1fba',
    labelKo: '유니콘 셰프',
    source: '10_unicorn.glb'
  }
};

/** Default chef body height used only if the rig has no measurable skinned body (DEV fallback). */
const DEFAULT_CHEF_BODY_HEIGHT_DEV = 1.36;

/** Every named node of a freshly cloned (never animated) chef rig, relative to the rig root. */
export type ChefRigRestPose = ReadonlyMap<string, THREE.Matrix4>;

/** Must run before the rig's mixer is first updated, i.e. right after instancing. */
export function captureChefRigRestPose(rigRoot: THREE.Object3D): ChefRigRestPose {
  rigRoot.updateMatrixWorld(true);
  const toRig = rigRoot.matrixWorld.clone().invert();
  const out = new Map<string, THREE.Matrix4>();
  rigRoot.traverse((node) => {
    if (node === rigRoot || !node.name || out.has(node.name)) return;
    out.set(node.name, toRig.clone().multiply(node.matrixWorld));
  });
  return out;
}

/** Hat parts (checked first: "Toque central forehead puff", "Thin dark inner hat rim"). */
const STATIC_PART_HAT_WORDS: ReadonlySet<string> = new Set(['toque', 'hat', 'chef_hat']);
/**
 * Face / hair / ear / antenna / spectacle words: these parts ride the head even when the name also
 * has a body word ("Front ivory curl 0 body", "Warm apricot button nose", "Fitted dark eye patch").
 */
const STATIC_PART_HEAD_WORDS: ReadonlySet<string> = new Set([
  'head', 'face', 'hair', 'curl', 'roll', 'bun', 'nape', 'fringe', 'forelock', 'temples',
  'ear', 'earpiece', 'antenna', 'eye', 'eyebrow', 'brow', 'eyelid', 'pupil', 'iris', 'glint',
  'glasses', 'spectacle', 'spectacles', 'bridge', 'muzzle', 'snout', 'nose', 'noseless',
  'cheek', 'whisker', 'chin', 'jaw', 'mouth', 'smile', 'tooth', 'bucktooth', 'tuft', 'forehead'
]);
/** Neck wear and the apron front (bib, its buttons and front straps). */
const STATIC_PART_CHEST_WORDS: ReadonlySet<string> = new Set([
  'scarf', 'neckerchief', 'collar', 'neck', 'knot', 'bib', 'button'
]);
const STATIC_PART_HAND_WORDS: ReadonlySet<string> = new Set([
  'hand', 'palm', 'finger', 'thumb', 'mitten', 'paw'
]);
/**
 * Lower sleeve end (cuff band / the arm extension below it) rides the forearm; a `hem` only with
 * `sleeve` ("Lemon sleeve hem L" — not "Sunflower yellow double hem tunic").
 */
const STATIC_PART_FOREARM_WORDS: ReadonlySet<string> = new Set(['cuff', 'extension', 'forearm']);
const STATIC_PART_UPPER_ARM_WORDS: ReadonlySet<string> = new Set(['sleeve', 'arm']);
const STATIC_PART_SHIN_WORDS: ReadonlySet<string> = new Set(['shin', 'calf']);
const STATIC_PART_LEG_WORDS: ReadonlySet<string> = new Set([
  'trouser', 'trousers', 'shorts', 'leg', 'pant', 'pants'
]);
const STATIC_PART_FOOT_WORDS: ReadonlySet<string> = new Set([
  'shoe', 'boot', 'boots', 'foot', 'sole', 'outsole'
]);
const STATIC_PART_SKIRT_WORDS: ReadonlySet<string> = new Set(['skirt', 'apron_skirt', 'tail']);
const STATIC_PART_TORSO_WORDS: ReadonlySet<string> = new Set([
  'tunic', 'waist', 'belt', 'sash', 'strap', 'torso', 'coat', 'uniform', 'body'
]);

/**
 * Rig bone for a static chef part, by the part's node name (spaces, underscores or GLTFLoader's
 * sanitised form). `L` parts sit on +X like the rig's `*_L` bones (checked across all 7 static
 * chefs: their `L` hands / shoes are at +X). Unknown names ride the head (the largest rigid mass).
 *
 * Bones of the shared chef rig: head, neck, chest, spine, pelvis, hat_pivot,
 * upper_arm/forearm/hand_{L,R}, thigh/shin/foot_{L,R}.
 */
export function chefBoneForStaticPart(rawName: string): string {
  const n = rawName.trim().replace(/\s+/g, '_');
  const side = /_([LR])\d*(?:\.\d+)?$/.exec(n)?.[1] ?? null;
  const sided = (base: string, fallback: string): string => (side ? `${base}_${side}` : fallback);
  const words = n
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0);
  const has = (set: ReadonlySet<string>): boolean => words.some((word) => set.has(word));
  const joined = words.join('_');

  if (has(STATIC_PART_HAT_WORDS) || joined.includes('chef_hat')) return 'hat_pivot';
  // A tail ("Tail • main rounded curl") hangs from the hips even with a hair word in its name;
  // neck-wear tails ("Scarf tail L") fall through to the chest below.
  if (words.includes('tail') && !has(STATIC_PART_CHEST_WORDS)) return 'pelvis';
  if (has(STATIC_PART_HEAD_WORDS)) return 'head';
  // "Scarf tail L" / "Neckerchief tail" are neck wear, not a tail.
  if (has(STATIC_PART_CHEST_WORDS)) return 'chest';
  // Apron front straps ("Visible apron strap front 1") sit on the chest like the bib.
  if (words.includes('apron') && words.includes('strap') && !words.includes('waist')) return 'chest';
  if (has(STATIC_PART_HAND_WORDS)) return sided('hand', 'chest');
  if (has(STATIC_PART_FOREARM_WORDS) || (words.includes('hem') && words.includes('sleeve'))) {
    return sided('forearm', 'chest');
  }
  if (has(STATIC_PART_UPPER_ARM_WORDS)) return sided('upper_arm', 'chest');
  if (has(STATIC_PART_SHIN_WORDS)) return sided('shin', 'pelvis');
  if (has(STATIC_PART_LEG_WORDS)) return sided('thigh', 'pelvis');
  if (has(STATIC_PART_FOOT_WORDS)) return sided('foot', 'pelvis');
  // Apron skirt and tails hang from the hips ("Tail • body attachment" included).
  if (has(STATIC_PART_SKIRT_WORDS) || joined.includes('apron_skirt')) return 'pelvis';
  if (has(STATIC_PART_TORSO_WORDS)) return 'spine';
  return 'head';
}

interface StaticChefPart {
  readonly name: string;
  readonly bone: string;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
  /** Part matrix in the source model's space. */
  readonly matrix: THREE.Matrix4;
}

interface MergedChefPart {
  readonly bone: string;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
  /** Matrix relative to the bone (identity when the part was merged into bone space). */
  readonly local: THREE.Matrix4;
}

export interface StaticChefAppearanceTemplate {
  readonly id: ChefAppearanceId;
  readonly partCount: number;
  readonly sourceHeight: number;
  readonly bonesUsed: readonly string[];
  /** Per rig layout (same rest pose + same fit share geometry). */
  readonly layoutCache: Map<string, readonly MergedChefPart[]>;
  readonly parts: readonly StaticChefPart[];
  readonly sourceMinY: number;
  dispose(): void;
}

/** Cuts a loaded static chef scene into rigid parts (geometry / materials stay owned by the scene). */
export function createStaticChefAppearanceTemplate(
  id: ChefAppearanceId,
  scene: THREE.Object3D
): StaticChefAppearanceTemplate {
  scene.updateMatrixWorld(true);
  const toSource = scene.matrixWorld.clone().invert();
  const parts: StaticChefPart[] = [];
  const bounds = new THREE.Box3();
  const ownedGeometries = new Set<THREE.BufferGeometry>();
  const ownedMaterials = new Set<THREE.Material>();
  const collectParts = (allowSkinned: boolean): void => {
    scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!allowSkinned && (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
      const name = String(mesh.userData?.name ?? mesh.name ?? '');
      const matrix = toSource.clone().multiply(mesh.matrixWorld);
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(matrix));
      ownedGeometries.add(mesh.geometry);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) ownedMaterials.add(m);
      parts.push({ name, bone: chefBoneForStaticPart(name), geometry: mesh.geometry, material: mesh.material, matrix });
    });
  };
  collectParts(false);
  // FK-rig-only chefs (e.g. monkey / walrus / unicorn) ship skinned meshes without separate
  // unskinned exports; fall back to their bind-pose meshes so static-attachment callers still work.
  if (parts.length === 0) collectParts(true);
  const height = bounds.isEmpty() ? 0 : bounds.max.y - bounds.min.y;
  if (parts.length === 0 || !(height > 0.05)) {
    throw new Error(`Chef appearance '${id}': no measurable static meshes in the GLB`);
  }
  const layoutCache = new Map<string, readonly MergedChefPart[]>();
  let disposed = false;
  return {
    id,
    partCount: parts.length,
    sourceHeight: height,
    sourceMinY: bounds.min.y,
    bonesUsed: [...new Set(parts.map((p) => p.bone))],
    layoutCache,
    parts,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const layout of layoutCache.values()) {
        for (const part of layout) if (!ownedGeometries.has(part.geometry)) part.geometry.dispose();
      }
      layoutCache.clear();
      for (const g of ownedGeometries) g.dispose();
      for (const m of ownedMaterials) m.dispose();
    }
  };
}

export interface ChefAppearanceAttachment {
  readonly id: ChefAppearanceId;
  readonly fitScale: number;
  readonly sourcePartCount: number;
  readonly meshCount: number;
  readonly hiddenDefaultMeshCount: number;
  /** True when the coat follows the seat colour through a per-seat material clone. */
  readonly seatTinted: boolean;
  detach(): void;
}

/** At most one live look per rig; a new attach or ChefVisual.dispose() detaches the old one. */
const liveAppearanceByRig = new WeakMap<THREE.Object3D, ChefAppearanceAttachment>();

/** Name of the per-chef seat colour material cloned by chef-instancing (`setColorVariant`). */
const SEAT_TINT_MATERIAL_NAME = 'mat_chef_cloth_tint';
/**
 * Coat material of each static look (coat body + sleeves share it); only this one is recoloured
 * per seat. Material names as authored in each GLB.
 */
const STATIC_LOOK_COAT_MATERIAL_BY_ID: Readonly<Record<StaticChefAppearanceId, RegExp>> = {
  glasses: /chef[\s_]*coat/i, // 'Chef coat | cobalt'
  squirrel: /^coat\b/i, // 'Coat • scarlet'
  human_green: /chef[\s_]*coat/i, // 'Chef coat | lime'
  alien: /^uniform\b/i, // 'Uniform | lemon yellow'
  panda: /^coat\b/i, // 'Coat | sunflower yellow'
  cat: /chef[\s_]*coat/i, // 'Chef coat | red'
  grandma: /^tunic\b/i, // 'Tunic | leaf green'
  monkey: /player[\s_]*red[\s_]*cotton/i, // 'Player Red cotton'
  walrus: /^red$/i, // 'red'
  unicorn: /glacier[\s_]*coat[\s_]*cloth/i // 'Glacier Coat Cloth'
};
const STATIC_LOOK_COAT_MATERIAL_FALLBACK = /chef[\s_]*coat/i;

function staticLookCoatPattern(id: ChefAppearanceId): RegExp {
  return isStaticChefAppearanceId(id) ? STATIC_LOOK_COAT_MATERIAL_BY_ID[id] : STATIC_LOOK_COAT_MATERIAL_FALLBACK;
}
/** Seat 1 (blue) keeps the look's own authored coat colour instead of the jacket blue. */
const DEFAULT_SEAT_TINT_HEX = new THREE.Color(CHEF_VARIANT_HEX.blue).getHex();

function findSeatTintMaterial(rigRoot: THREE.Object3D): THREE.MeshStandardMaterial | null {
  let found: THREE.MeshStandardMaterial | null = null;
  rigRoot.traverse((node) => {
    if (found) return;
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData?.chefAppearance) return;
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const standard = mat as THREE.MeshStandardMaterial;
      if (standard?.name === SEAT_TINT_MATERIAL_NAME && standard.color) {
        found = standard;
        return;
      }
    }
  });
  return found;
}

function isStaticLookCoat(
  material: THREE.Material | THREE.Material[],
  coatPattern: RegExp
): material is THREE.MeshStandardMaterial {
  return (
    !Array.isArray(material) &&
    coatPattern.test((material.name ?? '').trim()) &&
    (material as THREE.MeshStandardMaterial).color instanceof THREE.Color
  );
}

function sameMergeLayout(geometries: readonly THREE.BufferGeometry[]): boolean {
  const first = geometries[0];
  const keys = Object.keys(first.attributes).sort().join(',');
  const indexed = first.index !== null;
  return geometries.every(
    (g) => (g.index !== null) === indexed && Object.keys(g.attributes).sort().join(',') === keys
  );
}

function layoutFor(
  template: StaticChefAppearanceTemplate,
  rigRoot: THREE.Object3D,
  rest: ChefRigRestPose,
  fit: THREE.Matrix4
): readonly MergedChefPart[] {
  const boneOf = (bone: string): string => (rigRoot.getObjectByName(bone) && rest.has(bone) ? bone : '');
  const key = [
    fit.elements.map((v) => v.toFixed(5)).join(','),
    ...template.bonesUsed.map((b) => {
      const resolved = boneOf(b);
      return `${b}>${resolved}:${resolved ? rest.get(resolved)!.elements.map((v) => v.toFixed(5)).join(',') : ''}`;
    })
  ].join('|');
  const cached = template.layoutCache.get(key);
  if (cached) return cached;

  const groups = new Map<string, { bone: string; material: THREE.Material | THREE.Material[]; items: { geometry: THREE.BufferGeometry; local: THREE.Matrix4 }[] }>();
  for (const part of template.parts) {
    const bone = boneOf(part.bone);
    const boneRest = bone ? rest.get(bone)! : new THREE.Matrix4();
    const local = boneRest.clone().invert().multiply(fit).multiply(part.matrix);
    const groupKey = Array.isArray(part.material)
      ? `${bone}|multi|${part.name}|${groups.size}`
      : `${bone}|${part.material.uuid}`;
    let group = groups.get(groupKey);
    if (!group) {
      group = { bone, material: part.material, items: [] };
      groups.set(groupKey, group);
    }
    group.items.push({ geometry: part.geometry, local });
  }

  const out: MergedChefPart[] = [];
  for (const group of groups.values()) {
    const geometries = group.items.map((item) => item.geometry);
    if (!Array.isArray(group.material) && group.items.length > 1 && sameMergeLayout(geometries)) {
      const baked = group.items.map((item) => item.geometry.clone().applyMatrix4(item.local));
      const merged = mergeGeometries(baked, false);
      for (const g of baked) g.dispose();
      if (merged) {
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        out.push({ bone: group.bone, geometry: merged, material: group.material, local: new THREE.Matrix4() });
        continue;
      }
    }
    for (const item of group.items) {
      out.push({ bone: group.bone, geometry: item.geometry, material: group.material, local: item.local });
    }
  }
  template.layoutCache.set(key, out);
  return out;
}

/**
 * Puts a static chef look on an existing chef rig. The default skinned body is hidden (not
 * removed) and comes back on `detach()`. Fit: the source height is scaled to the default chef's
 * own bind-pose body height and grounded on its feet; axes already match (+Y up, +Z forward).
 */
export function attachStaticChefAppearance(
  rigRoot: THREE.Object3D,
  rest: ChefRigRestPose,
  template: StaticChefAppearanceTemplate
): ChefAppearanceAttachment {
  // Re-attach (glasses → default → glasses, or a repeated attach) must not stack looks or lose the
  // hidden default body: the previous look on this rig comes off first.
  liveAppearanceByRig.get(rigRoot)?.detach();
  const seatTint = findSeatTintMaterial(rigRoot);
  const defaultBody = new THREE.Box3();
  const hidden: THREE.Object3D[] = [];
  rigRoot.traverse((node) => {
    const skinned = node as THREE.SkinnedMesh;
    if (!skinned.isSkinnedMesh) return;
    if (!skinned.geometry.boundingBox) skinned.geometry.computeBoundingBox();
    const meshInRig = rest.get(skinned.name) ?? new THREE.Matrix4();
    if (skinned.geometry.boundingBox) {
      defaultBody.union(skinned.geometry.boundingBox.clone().applyMatrix4(meshInRig));
    }
    if (skinned.visible) hidden.push(skinned);
  });
  const targetHeight = defaultBody.isEmpty()
    ? DEFAULT_CHEF_BODY_HEIGHT_DEV
    : defaultBody.max.y - defaultBody.min.y;
  const groundY = defaultBody.isEmpty() ? 0 : defaultBody.min.y;
  const fitScale = targetHeight / template.sourceHeight;
  const fit = new THREE.Matrix4()
    .makeTranslation(0, groundY - template.sourceMinY * fitScale, 0)
    .multiply(new THREE.Matrix4().makeScale(fitScale, fitScale, fitScale));

  const layout = layoutFor(template, rigRoot, rest, fit);

  // Seat colour: one coat material clone per attachment (the shared template material is never
  // touched). It follows the rig's own seat tint every render, so a later setColorVariant applies
  // in any call order; the blue seat (1P) keeps the authored cobalt.
  const seat: {
    coat: THREE.MeshStandardMaterial | null;
    authoredColor: THREE.Color | null;
    lastTintHex: number;
  } = { coat: null, authoredColor: null, lastTintHex: -1 };
  const syncSeatCoat = (): void => {
    if (!seatTint || !seat.coat || !seat.authoredColor) return;
    const hex = seatTint.color.getHex();
    if (hex === seat.lastTintHex) return;
    seat.lastTintHex = hex;
    seat.coat.color.copy(hex === DEFAULT_SEAT_TINT_HEX ? seat.authoredColor : seatTint.color);
  };

  const meshes: THREE.Mesh[] = [];
  const coatPattern = staticLookCoatPattern(template.id);
  layout.forEach((part, index) => {
    const parent = (part.bone && rigRoot.getObjectByName(part.bone)) || rigRoot;
    let material: THREE.Material | THREE.Material[] = part.material;
    let seatCoated = false;
    if (seatTint && isStaticLookCoat(material, coatPattern)) {
      if (!seat.coat) {
        seat.authoredColor = material.color.clone();
        const clone = material.clone();
        clone.name = `${material.name} (seat)`;
        seat.coat = clone;
      }
      material = seat.coat;
      seatCoated = true;
    }
    const mesh = new THREE.Mesh(part.geometry, material);
    if (seatCoated) mesh.onBeforeRender = syncSeatCoat;
    mesh.name = `ChefAppearance_${template.id}_${part.bone || 'rig'}_${index}`;
    mesh.matrixAutoUpdate = true;
    part.local.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.chefAppearance = template.id;
    parent.add(mesh);
    meshes.push(mesh);
  });
  for (const node of hidden) node.visible = false;
  syncSeatCoat();

  let detached = false;
  const attachment: ChefAppearanceAttachment = {
    id: template.id,
    fitScale,
    sourcePartCount: template.partCount,
    meshCount: meshes.length,
    hiddenDefaultMeshCount: hidden.length,
    seatTinted: seat.coat !== null,
    detach() {
      if (detached) return;
      detached = true;
      for (const mesh of meshes) {
        mesh.onBeforeRender = THREE.Object3D.prototype.onBeforeRender;
        mesh.removeFromParent();
      }
      meshes.length = 0;
      for (const node of hidden) node.visible = true;
      // Only the per-seat clone made here; template geometry/materials stay with the template.
      seat.coat?.dispose();
      seat.coat = null;
      if (liveAppearanceByRig.get(rigRoot) === attachment) liveAppearanceByRig.delete(rigRoot);
    }
  };
  liveAppearanceByRig.set(rigRoot, attachment);
  return attachment;
}
