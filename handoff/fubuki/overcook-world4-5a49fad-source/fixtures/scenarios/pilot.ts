import { KitchenDemoApp } from '../../src/visual/integration/KitchenDemoApp';
import { KitchenFxSystem } from '../../src/visual/fx/KitchenFxSystem';
import type {Vec3Tuple} from '../../contracts/runtime-contract';
import { startPilotPatrol } from './pilot-route';

async function inspectPilot(): Promise<void> {
  const stage = document.getElementById('canvas-stage');
  if (!stage) throw new Error('Missing canvas-stage');
  const layout = await (await fetch('/__review/environment.json')).json();
  const steam: Vec3Tuple = layout.stations.find((s: {id:string}) => s.id === 'N2_stove_pot').fx_emitter.world_position;
  const app = new KitchenDemoApp(stage, undefined, parent => new KitchenFxSystem(parent,steam,(id,target)=>{
    const type=id.replace(/_\d+$/, '');
    for (const name of [type+'_chopped',type+'_whole',type]) {
      const prop=parent.getObjectByName(name);
      if (prop?.visible) {
        prop.getWorldPosition(target);
        return true;
      }
    }
    return false;
  }));
  Object.assign(window,{__KITCHEN_DEMO__:app});
  await app.init('/__review/active.json');
  if (new URLSearchParams(location.search).get('scenario') === 'patrol60') startPilotPatrol(app);
  window.addEventListener('pagehide',event => { if (!event.persisted) app.dispose(); });
}

void inspectPilot();
