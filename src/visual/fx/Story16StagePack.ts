import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { adaptExternalStageScene, type ExternalStageMountReport } from '../story16/Story16ExternalAdapter';
import { getStageLayout } from '../story16/story-1-6-config';
import type { Story16PlayableApp } from '../story16/Story16PlayableApp';
import type { Story16StageId } from '../story16/story-1-6-types';
import { disposeStory16Objects, Story16StageFx } from './Story16StageFx';

export const story16AssetUrls = {
  balloon: new URL('../../../build/submissions/story-1-6/1/balloon.glb', import.meta.url).href,
  restaurant: new URL('../../../build/submissions/story-1-6/1/restaurant.glb', import.meta.url).href,
  props: new URL('../../../build/submissions/story-1-6/1/props.glb', import.meta.url).href
};
type AssetUrls = typeof story16AssetUrls;

type StageGroup = 'balloon' | 'restaurant';
type PlayableHost = Pick<Story16PlayableApp, 'engine' | 'clock' | 'registerExternalPropPack' |
  'mountExternalStageScene' | 'setExternalFxHookHandler'>;

interface Backdrop {
  readonly stage: Story16StageId;
  readonly root: THREE.Group;
  release(): void;
}

/**
 * W clones each station separately at floor level. Use the stationary pass's clone lifecycle
 * to attach the authored backdrop to the same stage and share the host's rocking transform.
 */
class ServicePassTemplate extends THREE.Group {
  onStageMount?: (stage: THREE.Object3D) => () => void;

  override copy(source: THREE.Object3D, recursive = true): this {
    super.copy(source, recursive);
    if (!(source instanceof ServicePassTemplate) || !source.onStageMount) return this;
    const mount = source.onStageMount;
    const onCloneAdded = () => {
      this.removeEventListener('added', onCloneAdded);
      const wrapper = this.parent!;
      const onStationAdded = () => {
        wrapper.removeEventListener('added', onStationAdded);
        const release = mount(wrapper.parent!);
        const onRemoved = () => {
          wrapper.removeEventListener('removed', onRemoved);
          release();
        };
        wrapper.addEventListener('removed', onRemoved);
      };
      wrapper.addEventListener('added', onStationAdded);
    };
    this.addEventListener('added', onCloneAdded);
    return this;
  }
}

export class Story16StagePack {
  private backdrop?: Backdrop;
  private host?: PlayableHost;
  private disposed = false;

  constructor(private readonly balloon: THREE.Group, private readonly restaurant: THREE.Group,
              private readonly props: THREE.Group) {}

  private attachBackdrop(stageGroup: THREE.Object3D, source: THREE.Group, group: StageGroup,
                         host: PlayableHost): () => void {
    if (this.disposed) return () => {};
    const layout = host.engine.getActiveLayout();
    const fallback = stageGroup.getObjectByName('stage_floor_' + layout.stage);
    if (!fallback) {
      return () => {};
    }
    const root = new THREE.Group();
    root.name = 'astra_backdrop_' + layout.stage;
    root.add(source.getObjectByName(group + '_scenery')!.clone(true));
    for (const hook of layout.fxHooks) root.add(source.getObjectByName(hook.fxHookId)!.clone(false));
    let clockMesh: THREE.Mesh | undefined;
    root.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = obj.receiveShadow = true;
        obj.renderOrder = -5;
        clockMesh ??= obj;
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map(m => m.clone());
        } else if (obj.material) {
          obj.material = obj.material.clone();
        }
      }
    });
    if (!clockMesh) throw new Error('Empty Story 1-6 scenery');
    this.tuneBackdropMaterials(root, layout.stage);
    const fx = new Story16StageFx(root, layout);
    clockMesh.renderOrder = -5;
    clockMesh.onBeforeRender = () => {
      fx.sample(host.clock.getElapsedSec());
      root.updateWorldMatrix(false, true);
    };
    const wasVisible = fallback.visible;
    this.backdrop?.release();
    fallback.visible = false;
    stageGroup.add(root);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      fallback.visible = wasVisible;
      root.removeFromParent();
      fx.dispose();
      disposeStory16Objects([root]);
      if (this.backdrop?.root === root) this.backdrop = undefined;
    };
    this.backdrop = {stage: layout.stage, root, release};
    return release;
  }

  private tuneBackdropMaterials(root: THREE.Group, stage: Story16StageId): void {
    root.traverse(obj => {
      if (!(obj instanceof THREE.Mesh) || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!('color' in mat) || !(mat.color instanceof THREE.Color)) continue;
        if (stage === 'balloon_storm') {
          // Stormy weathering: darken diffuse, shift towards cool slate, wet sheen
          mat.color.multiplyScalar(0.72).lerp(new THREE.Color('#334155'), 0.2);
          if ('roughness' in mat && typeof mat.roughness === 'number') {
            mat.roughness = Math.max(0.28, mat.roughness * 0.65);
          }
        } else if (stage === 'descent') {
          // Sunset hazard: warm amber-crimson rim glow
          mat.color.multiplyScalar(0.85).lerp(new THREE.Color('#c2410c'), 0.22);
          if ('emissive' in mat && mat.emissive instanceof THREE.Color) {
            mat.emissive.set('#7c2d12');
            if ('emissiveIntensity' in mat) (mat as any).emissiveIntensity = 0.25;
          }
        } else if (stage === 'sushi_restaurant_after_crash') {
          // Interior restaurant: deepen background walls for foreground contrast, boost neon
          const name = (obj.name || '').toLowerCase();
          if (name.includes('neon') || name.includes('sign')) {
            if ('emissive' in mat && mat.emissive instanceof THREE.Color) {
              mat.emissive.set('#06b6d4');
              if ('emissiveIntensity' in mat) (mat as any).emissiveIntensity = 1.4;
            }
          } else {
            mat.color.multiplyScalar(0.88);
          }
        }
      }
    });
  }

  /** Call once after app.init(). W retains ownership of stage switching, item state, input and the frame loop. */
  mount(host: PlayableHost): ExternalStageMountReport[] {
    if (this.disposed || this.host) throw new Error('Stage pack is disposed or already mounted');
    const sets = [['balloon', this.balloon], ['restaurant', this.restaurant]] as const;
    const stages = ['balloon', 'balloon_storm', 'descent', 'sushi_restaurant_after_crash'] as const;
    const reports = stages.map(stage => adaptExternalStageScene(
      stage === 'sushi_restaurant_after_crash' ? this.restaurant : this.balloon, getStageLayout(stage)));
    for (const report of reports) {
      const missing = [...report.missingStationIds, ...report.missingFxHookIds];
      if (missing.length) throw new Error('Incomplete Story 1-6 GLB: ' + missing.join(', '));
    }
    for (const [group, tree] of sets) {
      if (!tree.getObjectByName(group + '_scenery')) throw new Error('Missing ' + group + ' scenery');
    }
    const registered = host.registerExternalPropPack(this.props);
    if (registered.length !== 7) throw new Error('Incomplete Story 1-6 prop pack');
    if (this.disposed) {
      this.dispose();
      return [];
    }
    this.host = host;
    host.setExternalFxHookHandler((id, kind, point, stage) => {
      const anchor = this.backdrop?.stage === stage ? this.backdrop.root.getObjectByName(id) : undefined;
      if (anchor?.userData.kind === kind) anchor.position.fromArray(point);
    });
    for (const [group, tree] of sets) {
      const pass = tree.getObjectByName(group + '_service_pass')!;
      const parent = pass.parent!;
      const template = new ServicePassTemplate().copy(pass);
      template.onStageMount = stage => this.attachBackdrop(stage, tree, group, host);
      parent.remove(pass);
      parent.add(template);
      host.mountExternalStageScene(group, tree);
    }
    if (this.disposed) {
      this.dispose();
      return [];
    }
    return reports;
  }

  /** Independent transforms, shared library geometry. Detach review instances before disposing. */
  createProp(id: string): THREE.Object3D | null {
    if (this.disposed) throw new Error('Stage pack has been disposed');
    const name = id === 'cucumber' ? 'cucumber_chopped' : id;
    return this.props.children.find(obj => obj.name === name)?.clone(true) ?? null;
  }

  /** Dispose the playable host before its asset pack, as W holds registered station templates. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.host?.setExternalFxHookHandler(null);
    this.backdrop?.release();
    disposeStory16Objects([this.balloon, this.restaurant, this.props]);
  }
}

export async function loadStory16StagePack(urls: AssetUrls = story16AssetUrls): Promise<Story16StagePack> {
  const loader = new GLTFLoader();
  const results = await Promise.allSettled([urls.balloon, urls.restaurant, urls.props].map(url => loader.loadAsync(url)));
  const loaded = results.flatMap(r => r.status === 'fulfilled' ? [r.value.scene] : []);
  const failure = results.find(r => r.status === 'rejected');
  if (failure?.status === 'rejected') {
    disposeStory16Objects(loaded);
    throw failure.reason;
  }
  return new Story16StagePack(loaded[0], loaded[1], loaded[2]);
}

