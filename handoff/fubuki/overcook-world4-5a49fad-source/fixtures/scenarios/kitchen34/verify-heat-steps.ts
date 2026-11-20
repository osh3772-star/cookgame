import { startRice } from './replay';

function run(steps: number[]) {
  const sim = startRice();
  sim.addStation('serving_counter', 'counter');
  sim.spawnContainer('plate', 'plate', 'serving_counter');
  for (const delta of steps) sim.tick(delta);
  const pot = sim.getRuntimeEntitiesSnapshot().containers.find(c => c.containerId === 'pot')!;
  const transitions = sim.getEventsSince().filter(e =>
    ['ProcessCompleted', 'ProcessWarning', 'FoodRuined'].includes(e.type)
  ).map(e => e.type);
  let transfer = 'OK';
  try {
    sim.transferContainerContentsToPlate('chef', 'pot', 'plate');
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    transfer = error.message;
  }
  return {steps, transitions, phase: pot.activeBatch?.heatState.phase, hasCookedFood: !!pot.completedFood, transfer};
}

const splitWarning = run([4, 2]);
const singleWarning = run([6]);
const splitRuined = run([4, 2, 1]);
const singleRuined = run([7]);
const expected = ['ProcessCompleted', 'ProcessWarning', 'FoodRuined'];
const ok = [splitWarning, singleWarning].every(r =>
  r.transitions.join() === expected.slice(0, 2).join() && r.hasCookedFood && r.transfer === 'OK'
) && [splitRuined, singleRuined].every(r =>
  r.transitions.join() === expected.join() && r.phase === 'ruined' && !r.hasCookedFood && r.transfer !== 'OK'
);
console.log(JSON.stringify({caseId: 'K052', profile: 'development-playable', status: ok ? 'PASS' : 'FAIL',
  splitWarning, singleWarning, splitRuined, singleRuined}, null, 2));
if (!ok) process.exitCode = 1;

