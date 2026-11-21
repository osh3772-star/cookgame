import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const evidence = 'evidence/kitchen34-v1/';
const release = 'build/submissions/kitchen34/1/';
const locked = JSON.parse(readFileSync('build/submissions/story-1-6/1/manifest.json', 'utf8'));
function fingerprint(path) {
  const data = readFileSync(path);
  return {path, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex')};
}
function run(args, allowed = [0]) {
  const child = spawnSync(process.execPath, args, {encoding:'utf8', maxBuffer: 16 * 1024 * 1024});
  if (!allowed.includes(child.status)) throw Error(args.join(' ')+'\n'+child.stderr+'\n'+child.stdout);
  return child;
}
function report(args, allowed) { return JSON.parse(run(args, allowed).stdout); }

const lockedCandidate = report(['fixtures/scenarios/t04/verify-candidate.mjs','--require-acceptance']);
assert.equal(lockedCandidate.component_prerequisites_met, true);
const oldInputs = locked.inputs.map(expected => {
  const actual = fingerprint(expected.path);
  assert.deepEqual(actual, expected);
  return actual;
});
const incoming = report(['build/assets/story-1-6/verify-incoming-packs.mjs','--base34-glb',release+'equipment.glb']);
assert.equal(incoming.optional_base34_expansion_check.valid, true);
const base34Kitchen = JSON.parse(readFileSync(release+'manifest.json','utf8'));
const frozenPalette = JSON.parse(readFileSync(release+'presentation-inputs.json','utf8'));
const browser = ['default','observed'].map((name, index) => {
  const file = evidence+name+'-keyboard.json';
  const data = JSON.parse(readFileSync(file,'utf8'));
  assert.equal(data.status,'PASS');
  const first = data.log[0];
  const delivery = data.log.find(item=>item.step==='served');
  const stages = [first, ...data.log.filter(item=>['balloon_storm','descent','sushi_restaurant_after_crash'].includes(item.step))];
  assert.deepEqual(stages.map(s=>s.mounts.externalStationCount),[12,12,12,16]);
  assert(stages.every(s=>s.mounts.proceduralFallbackCount===0));
  assert.equal(first.orders.length, index === 0 ? 3 : 2);
  assert.equal(first.time,250);
  assert.equal(delivery.receipts[0].scoreDelta,28);
  assert.equal(new Set(stages.flatMap(s=>s.hooks.map(h=>h[0]))).size,7);
  return {url:data.url,rule:data.rule,recordedAt:data.recordedAt,status:'PASS',trace:fingerprint(file),
    initialSeconds:first.time,initialCards:first.orders.length,receipt:delivery.receipts[0],
    returned:delivery.returned, registeredProps:first.mounts.registeredPropIds,
    stages:stages.map(s=>({id:s.stage, externalStations:s.mounts.externalStationCount,
      fallbacks:s.mounts.proceduralFallbackCount, hooks:s.hooks}))};
});
const typecheck = ['node_modules/typescript/bin/tsc','--noEmit'];
run(typecheck);
run([...typecheck,'--target','ES2022','--module','ESNext','--moduleResolution','bundler',
  '--resolveJsonModule','--skipLibCheck','--strict','--types','node',
  'fixtures/scenarios/kitchen34/preview.ts','fixtures/scenarios/kitchen34/assets.test.ts',
  'fixtures/scenarios/kitchen34/verify-heat-steps.ts','ops/domains/E/export_kitchen34_inputs.ts',
  'ops/domains/M/export-kitchen-work-clips.ts']);
const suite = report(['node_modules/vitest/vitest.mjs','run','--silent','--reporter=json']);
const scoped = suite.testResults.flatMap(file=>file.name.replaceAll('\\','/').endsWith('/kitchen34/assets.test.ts')
  ? file.assertionResults.map(r=>({name:r.title,status:r.status})) : []);
assert.equal(scoped.length,4);
const probe = report(['node_modules/vite-node/vite-node.mjs','fixtures/scenarios/kitchen34/verify-heat-steps.ts'],[0,1]);
const workClips = JSON.parse(readFileSync(release+'work-clips.json','utf8'));
const result = {recordedAt:new Date().toISOString(),release:base34Kitchen.release, releaseStatus:'PREPARED',
  scope:'Independent Story 1-6 keyboard/mount review and Base34 art/FX preparation, development-playable',
  story16Browser:'PASS',browser,
  locks:{T04:lockedCandidate.T04,T05:lockedCandidate.T05,sourceFiles:lockedCandidate.source_files,
    sourceSha256:lockedCandidate.source_sha256,stage2Files:lockedCandidate.stage2_files,
    stage2Sha256:lockedCandidate.stage2_sha256,T04Fixtures:lockedCandidate.fixture_files,story16Inputs:oldInputs},
  expansion:{binary:incoming.optional_base34_expansion_check,
    equipment:Object.keys(base34Kitchen.equipment),ingredients:Object.keys(frozenPalette.ingredients).length,
    variantRoots:Object.values(base34Kitchen.ingredients).reduce((n,states)=>n+Object.keys(states).length,0),
    workClips:workClips.clips.map(c=>({name:c.name,duration:c.duration,tracks:c.tracks.length})),
    cues:{PreparationImpact:'T03 chop timeline marker, current actor and run',ProcessWarning:'simulation',
      FoodRuined:'simulation',DishReturned:'simulation',WashCompleted:'simulation'},
    capture:fingerprint(evidence+'contact-sheet.png'),
    checkedArtifacts:['equipment.glb','equipment.blend','ingredients.glb','ingredients.blend','work-clips.json',
      'manifest.json','presentation-inputs.json'].map(p=>fingerprint(release+p)),
    runtimeSources:['Kitchen34AssetLibrary','KitchenWorkClips','KitchenPresentationFx'].map(n=>fingerprint('src/visual/fx/'+n+'.ts'))},
  verification:{typecheck:'PASS',fixtureTypecheck:'PASS',vitestFiles:suite.testResults.length,
    passed:suite.numPassedTests,failed:suite.numFailedTests, expansionTests:scoped, K052:probe},
  inputs:['design/kitchen-logic-spec/Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md',
    'design/kitchen-logic-spec/Base34_Visual_Material_Spec.md','ops/domains/W/kitchen-logic-orchestration.json',
    'fixtures/web/story-1-6/main.ts','src/visual/story16/Story16PlayableApp.ts',
    'src/visual/kitchen/kitchen-simulation.ts','src/visual/kitchen/KitchenFullCatalogSandbox.ts',
    'src/visual/kitchen/KitchenVisualBridge.ts','contracts/clip-contract.json'].map(fingerprint)};
writeFileSync(evidence+'result.json', JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({story16:result.story16Browser,base34:result.expansion.binary.valid,
  vitest:result.verification.passed,K052:probe.status,output:evidence+'result.json'}));
if(probe.status!=='PASS') process.exitCode=1;

