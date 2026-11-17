// Run with Node. Exit 1 on an input error; --require-acceptance also exits 2
// when a component lead has not yet accepted the verified input.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const project = new URL('../../../', import.meta.url);
const expectedCandidate = '06603f8351faeea451bd5f2e5eb8f767bf169790e00ae27feeded2e2cb19b562';
// These five published hashes are separate from W's 38-file fingerprint.
const reviewedStage2 = 'a10d525c7c5015552c404b638185d9f51887fbdc9d16f752bed059abfe2132ed';
const reviewedFixture = {
  'art/fixtures/roundtrip.blend': '42f78c13dd92203738882b6e17c5583faa90b336b39cc97ec408d965e69288b7',
  'fixtures/assets/roundtrip/roundtrip.glb': 'de4f07a84a4b0ed2133c06b0ac554a554e555919da4b34e33234f128aca992fd',
  'fixtures/assets/roundtrip/walk-fixture.json': '08c055ff380a42580bbf6593bfc81b7263bf79119dac3ebf1b615e63c63e10fa'
};
const sha = data => createHash('sha256').update(data).digest('hex');
const bytes = path => readFileSync(fileURLToPath(new URL(path, project)));
const json = buffer => JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, ''));
const read = path => json(bytes(path));

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function latestRun(domain, task) {
  const base = 'ops/runs/' + domain + '/' + task + '/';
  const dirs = readdirSync(new URL(base, project), { withFileTypes: true });
  const epochs = dirs.filter(d => d.isDirectory() && /^[1-9]\d*$/.test(d.name)).map(d => Number(d.name));
  check(epochs.length > 0, 'No run for ' + domain + '/' + task);
  const epoch = Math.max(...epochs);
  const path = base + epoch + '/result.json';
  const raw = bytes(path);
  const record = json(raw);
  check(record.domain === domain && record.task_id === task && record.run_epoch === epoch, 'Run identity mismatch: ' + path);
  return { path, record, sha256: sha(raw) };
}

function verifyFile(path, expected) {
  const actual = sha(bytes(path));
  check(actual === expected, 'SHA-256 mismatch for ' + path + ': expected ' + expected + ', read ' + actual);
  return actual;
}

function verifyInventory(files) {
  const hash = createHash('sha256');
  for (const [path, expected] of Object.entries(files)) {
    hash.update(verifyFile(path, expected) + '  ' + path + '\n', 'utf8');
  }
  return hash.digest('hex');
}

function verify() {
  const web = latestRun('W', 'T05');
  const chef = latestRun('C', 'T04');
  const candidate = web.record.web_candidate;
  const sources = candidate.source_files;
  check(Object.keys(sources).length === 38, 'Expected the 38-file W candidate inventory');
  const fingerprint = verifyInventory(sources);
  check(fingerprint === candidate.source_sha256 && fingerprint === expectedCandidate,
    'W candidate mismatch: expected ' + expectedCandidate + ', declared ' + candidate.source_sha256 + ', read ' + fingerprint);
  const stage2 = verifyInventory(candidate.stage2_modules);
  check(Object.keys(candidate.stage2_modules).length === 5 && stage2 === reviewedStage2,
    'Stage 2 modules differ from the reviewed candidate: ' + stage2);
  const prior = read('evidence/T04-roundtrip/G1/source-files.json');
  const changed = Object.keys(sources).filter(path => sources[path] !== prior[path]);

  const wTask = read('ops/domains/W/tasks.json').tasks.T05;
  check(wTask.result === web.path && wTask.run_epoch === web.record.run_epoch &&
    wTask.status === web.record.status && wTask.acceptance_scope === web.record.acceptance_scope,
    'W ledger differs from ' + web.path);
  const intake = read('ops/runs/O/T04-intake/1/result.json');
  check(intake.spec_rev === chef.record.spec_rev && intake.spec_rev === web.record.spec_rev,
    'T04 intake and component records refer to different contract revisions');
  const targetHash = new Map(intake.files.map(file => [file.path, verifyFile(file.path, file.sha256)]));
  for (const [path, hash] of Object.entries(reviewedFixture)) {
    check(targetHash.get(path) === hash, 'T04 differs from the reviewed candidate: ' + path);
  }
  for (const file of chef.record.reconciliation?.verified_files ?? []) {
    check(targetHash.get(file.path) === file.sha256, 'C reconciliation differs for ' + file.path);
  }
  const { roundtrip_glb, walk_fixture_json } = web.record.verified_roundtrip_inputs;
  check(roundtrip_glb.path === 'fixtures/assets/roundtrip/roundtrip.glb' &&
    walk_fixture_json.path === 'fixtures/assets/roundtrip/walk-fixture.json' &&
    targetHash.get(roundtrip_glb.path) === roundtrip_glb.sha256 && targetHash.get(walk_fixture_json.path) === walk_fixture_json.sha256,
    'W references different roundtrip inputs');
  check(chef.record.artifact.glb_sha256 === roundtrip_glb.sha256 &&
    chef.record.artifact.blend_sha256 === targetHash.get('art/fixtures/roundtrip.blend') &&
    chef.record.artifact.zip_sha256 === intake.zip_sha256, 'C references a different fixture');

  const component = run => ({
    path: run.path, record_sha256: run.sha256, status: run.record.status,
    acceptance_scope: run.record.acceptance_scope ?? null
  });
  const prerequisitesMet = [web, chef].every(run =>
    run.record.status === 'ACCEPTED' && run.record.acceptance_scope === 'component');
  return {
    inputs_verified: true, T05: component(web), T04: component(chef),
    source_files: Object.keys(sources).length, source_sha256: fingerprint,
    changed_since_previous_Q: changed,
    stage2_files: Object.keys(candidate.stage2_modules).length, stage2_sha256: stage2,
    fixture_files: Object.fromEntries(targetHash), component_prerequisites_met: prerequisitesMet
  };
}

try {
  const args = process.argv.slice(2);
  check(args.every(arg => arg === '--require-acceptance'), 'Usage: node verify-candidate.mjs [--require-acceptance]');
  const result = verify();
  console.log(JSON.stringify(result, null, 2));
  if (args.includes('--require-acceptance') && !result.component_prerequisites_met) process.exitCode = 2;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
