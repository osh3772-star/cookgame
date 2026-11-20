import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  adaptExternalStageScene,
  registerStory16Backdrop,
  type ExternalStageMountReport,
  type MountedStory16Backdrop
} from '../story16/Story16ExternalAdapter';
import { getStageLayout } from '../story16/story-1-6-config';
import type { Story16PlayableApp } from '../story16/Story16PlayableApp';
import type { Story16StageId, Story16StageLayout } from '../story16/story-1-6-types';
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

interface Backdrop extends MountedStory16Backdrop {
  readonly stage: Story16StageId;
  readonly root: THREE.Group;
}

export class Story16StagePack {
  private backdrop?: Backdrop;
  private host?: PlayableHost;
  private readonly unregisterBackdrops: (() => void)[] = [];
  private disposed = false;

  constructor(private readonly balloon: THREE.Group, private readonly restaurant: THREE.Group,
              private readonly props: THREE.Group) {}

  private attachBackdrop(
    stageGroup: THREE.Object3D,
    fallback: THREE.Object3D,
    layout: Story16StageLayout,
    source: THREE.Group,
    group: StageGroup,
    host: PlayableHost
  ): Backdrop | null {
    if (this.disposed) return null;
    this.backdrop?.release();
    const root = new THREE.Group();
    root.name = 'astra_backdrop_' + layout.stage;
    root.add(source.getObjectByName(group + '_scenery')!.clone(true));
    const steamByStation: { stationId: string; anchor: THREE.Object3D }[] = [];
    for (const hook of layout.fxHooks) {
      const anchor = source.getObjectByName(hook.fxHookId)!.clone(false);
      root.add(anchor);
      if (hook.kind === 'pot_steam') {
        const station = layout.stations.find((item) => item.fxHookId === hook.fxHookId);
        anchor.visible = false;
        if (station) steamByStation.push({ stationId: station.stationId, anchor });
      }
    }
    let clockMesh: THREE.Mesh | undefined;
    root.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = obj.receiveShadow = true;
        clockMesh ??= obj;
      }
    });
    if (!clockMesh) throw new Error('Empty Story 1-6 scenery');
    const samplerMesh = clockMesh;
    const fx = new Story16StageFx(root, layout);
    samplerMesh.renderOrder = -5;
    samplerMesh.onBeforeRender = () => {
      fx.sample(host.clock.getElapsedSec());
      root.updateWorldMatrix(false, true);
    };
    const wasVisible = fallback.visible;
    fallback.visible = false;
    stageGroup.add(root);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      fallback.visible = wasVisible;
      root.removeFromParent();
      samplerMesh.onBeforeRender = () => {};
      fx.dispose();
      if (this.backdrop?.root === root) this.backdrop = undefined;
    };
    this.backdrop = {
      stage: layout.stage,
      root,
      release,
      syncCooking(stations) {
        if (released) return;
        for (const { stationId, anchor } of steamByStation) {
          anchor.visible = Boolean(stations.find((station) => station.stationId === stationId)?.cookingState);
        }
      }
    };
    return this.backdrop;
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
    this.host = host;
    host.setExternalFxHookHandler((id, kind, point, stage) => {
      const anchor = this.backdrop?.stage === stage ? this.backdrop.root.getObjectByName(id) : undefined;
      if (anchor?.userData.kind === kind) anchor.position.fromArray(point);
    });
    for (const [group, tree] of sets) {
      this.unregisterBackdrops.push(registerStory16Backdrop(
        tree,
        (parent, fallback, layout) => this.attachBackdrop(parent, fallback, layout, tree, group, host)
      ));
      host.mountExternalStageScene(group, tree);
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
    for (const unregister of this.unregisterBackdrops.splice(0)) unregister();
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

