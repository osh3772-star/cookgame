import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function sha256File(relPath) {
  return createHash('sha256').update(readFileSync(path.join(root, relPath))).digest('hex');
}

function readJson(relPath) {
  const full = path.join(root, relPath);
  const raw = readFileSync(full, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function collectFiles(dirRel) {
  const out = [];
  const walk = (abs) => {
    for (const entry of readdirSync(abs)) {
      const full = path.join(abs, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else {
        out.push(path.relative(root, full).replace(/\\/g, '/'));
      }
    }
  };
  walk(path.join(root, dirRel));
  return out;
}

function main() {
  const contracts = readJson('ops/domains/W/story-1-6-handoff-contracts.json');
  const ruleTemplate = readJson('public/assets/story-1-6/rule-pack-template.json');
  const projectState = readJson('ops/project-state.json');
  const t04 = readJson('ops/runs/C/T04/1/result.json');
  const t05 = readJson('ops/runs/W/T05/1/result.json');
  const dT07 = readJson('ops/runs/D/T07/1/result.json');

  const errors = [];
  if (contracts.astraE_requiredAssets?.balloonStations?.length !== 12) {
    errors.push('Expected 12 balloonStations in story-1-6-handoff-contracts.json');
  }
  if (contracts.astraE_requiredAssets?.restaurantStations?.length !== 16) {
    errors.push('Expected 16 restaurantStations in story-1-6-handoff-contracts.json');
  }
  if (contracts.astraE_requiredAssets?.requiredNewPropRootIds?.length !== 7) {
    errors.push('Expected 7 requiredNewPropRootIds in story-1-6-handoff-contracts.json');
  }
  if (contracts.astraM_fxHooks?.length !== 7) {
    errors.push('Expected 7 astraM_fxHooks in story-1-6-handoff-contracts.json');
  }
  if (contracts.unmeasuredFieldsRemainingForR?.length !== 9) {
    errors.push('Expected 9 unmeasuredFieldsRemainingForR in story-1-6-handoff-contracts.json');
  }
  if (ruleTemplate.initialRemainingSeconds !== 250 || ruleTemplate.initialScore !== 0) {
    errors.push('rule-pack-template.json must keep observed 250s / 0 score start');
  }
  if (ruleTemplate.isTestConfigOnly !== true) {
    errors.push('rule-pack-template.json must declare isTestConfigOnly: true');
  }
  if (ruleTemplate.measuredOverrides !== undefined) {
    errors.push('rule-pack-template.json must not hardcode active measuredOverrides');
  }

  const bannedToken = 'requestAnimation' + 'Frame';
  const checkedFiles = [...collectFiles('src/visual/story16'), ...collectFiles('src/visual/kitchen')];
  const rafViolations = [];
  for (const rel of checkedFiles) {
    const content = readFileSync(path.join(root, rel), 'utf8');
    if (content.includes(bannedToken)) {
      rafViolations.push(rel);
    }
  }
  if (rafViolations.length > 0) {
    errors.push(`Single-RAF guard violation in: ${rafViolations.join(', ')}`);
  }

  const rObserved = readJson('public/assets/story-1-6/story-1-6-r-observed-salad.rules.json');
  if (
    rObserved.initialRemainingSeconds !== 250 ||
    rObserved.initialScore !== 0 ||
    rObserved.initialOrders?.length !== 2
  ) {
    errors.push('story-1-6-r-observed-salad.rules.json must declare 250s, 0 score, 2 salad orders');
  }

  const measTemplate = readJson('public/assets/story-1-6/measurement-register-template.json');
  if (measTemplate.schemaVersion !== '1.0' || !Array.isArray(measTemplate.entries)) {
    errors.push('measurement-register-template.json must declare schemaVersion 1.0 and entries array');
  }
  if (!existsSync(path.join(root, 'design/kitchen-logic-spec/Base34_Visual_Material_Spec.md'))) {
    errors.push('Missing design/kitchen-logic-spec/Base34_Visual_Material_Spec.md');
  }

  const emManifest = readJson('build/submissions/story-1-6/1/manifest.json');
  const pinnedMismatches = [];
  for (const inp of emManifest.inputs ?? []) {
    const actual = sha256File(inp.path);
    if (actual !== inp.sha256) {
      pinnedMismatches.push(`${inp.path}: expected ${inp.sha256}, got ${actual}`);
    }
  }
  if (pinnedMismatches.length > 0) {
    errors.push(`Astra E/M pinned input hash mismatch: ${pinnedMismatches.join('; ')}`);
  }

  if (errors.length > 0) {
    console.error(JSON.stringify({ handoff_verified: false, errors }, null, 2));
    process.exitCode = 1;
    return;
  }

  console.log(
    JSON.stringify(
      {
        handoff_verified: true,
        story16_and_kitchen_file_count: checkedFiles.length,
        single_raf_violations: rafViolations,
        em_manifest_pinned_inputs_intact: pinnedMismatches.length === 0,
        contracts_summary: {
          balloon_stations: contracts.astraE_requiredAssets.balloonStations.length,
          restaurant_stations: contracts.astraE_requiredAssets.restaurantStations.length,
          required_new_props: contracts.astraE_requiredAssets.requiredNewPropRootIds.length,
          fx_hooks: contracts.astraM_fxHooks.length,
          unmeasured_fields_for_r: contracts.unmeasuredFieldsRemainingForR.length
        },
        parallel_gate_snapshot_read_only: {
          phase: projectState.phase,
          g1_status: projectState.gates?.G1?.status ?? 'UNKNOWN',
          c_t04_status: t04.status,
          w_t05_status: t05.status,
          d_t07_status: dT07.status
        }
      },
      null,
      2
    )
  );
}

main();
