import { KitchenSimulation } from '../../../src/visual/kitchen/kitchen-simulation';
import { ActionEventDispatcher } from '../../../src/visual/timeline/ActionEventDispatcher';
import type { DispatchedActionEvent } from '../../../src/visual/contracts-bridge';
import contract from '../../../contracts/clip-contract.json';

export const policy = {
  profile:'development-playable' as const, activeRecipeIds:['base.sashimi.fish'],
  prepDurationTicks:3, processDurationsTicks:{boil:4}, returnDelayTicks:3,
  washDurationTicks:2, requiresWashOnReturn:true, orderLifetimeTicks:200
};

export function startRice() {
  const sim = new KitchenSimulation(policy);
  sim.addActor('chef');
  sim.addStation('rice','ingredient_crate','rice');
  sim.addStation('hob','hob');
  sim.spawnContainer('pot','pot','hob');
  sim.pickupFromCrate('chef','rice');
  sim.insertHeldIngredientIntoContainer('chef','hob','boil');
  return sim;
}

export function workAndServe() {
  const sim = new KitchenSimulation(policy);
  sim.addActor('chef');
  sim.addStation('fish','ingredient_crate','fish');
  sim.addStation('board','chopping_board');
  sim.addStation('counter','counter');
  sim.addStation('return','return_station');
  sim.addStation('sink','sink');
  sim.spawnContainer('plate','plate','counter');
  sim.addOrder('order','base.sashimi.fish');
  const fish=sim.pickupFromCrate('chef','fish');
  sim.placeHeldOnStation('chef','board');
  const clip=contract.clips.chop;
  const impact=clip.events.find(e=>e.kind==='impact')!;
  const event = {...impact, kind:'impact' as const, fxKind:'chop_chips' as const};
  const run={actorId:'chef',runId:1,clipName:'chop' as const,loop:true,durationSec:clip.durationSec,
    events:[event],runElapsedSec:0};
  const crossed=new ActionEventDispatcher().collectCrossedEvents(run,clip.durationSec)[0];
  const marker: DispatchedActionEvent={...crossed,worldPosition:[0,.84,0],worldQuaternion:[0,0,0,1]};
  sim.workOnBoard('chef','board',3);
  sim.pickupEntity('chef','board');
  sim.insertHeldIngredientIntoContainer('chef','counter');
  sim.pickupEntity('chef','counter');
  sim.serveHeldDish('chef','submission',0);
  sim.serveHeldDish('chef','submission',0);
  sim.tick(3);
  sim.pickupEntity('chef','return');
  sim.placeHeldOnStation('chef','sink');
  sim.washAtSink('chef','sink',2);
  return {sim,marker,binding:{actorId:'chef',runId:1,ingredientId:fish.entityId,stationId:'board',simulationTick:0}};
}

