import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = 'true';
      }
    }
  }
  return args;
}

function readJson(relPath) {
  const full = path.isAbsolute(relPath) ? relPath : path.join(root, relPath);
  return JSON.parse(readFileSync(full, 'utf8').replace(/^\uFEFF/, ''));
}

function parseGlbJsonChunk(relOrAbsPath) {
  const full = path.isAbsolute(relOrAbsPath) ? relOrAbsPath : path.join(root, relOrAbsPath);
  const buf = readFileSync(full);
  if (buf.length < 20) {
    throw new Error(`GLB too small: ${relOrAbsPath}`);
  }
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  if (magic !== 0x46546c67 || version !== 2) {
    throw new Error(`Invalid GLB header in ${relOrAbsPath}: magic=0x${magic.toString(16)} version=${version}`);
  }
  const chunkLength = buf.readUInt32LE(12);
  const chunkType = buf.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a) {
    throw new Error(`Expected JSON chunk (0x4E4F534A) first in ${relOrAbsPath}`);
  }
  const jsonText = buf.subarray(20, 20 + chunkLength).toString('utf8');
  return {
    sha256: createHash('sha256').update(buf).digest('hex'),
    byteLength: buf.length,
    gltf: JSON.parse(jsonText)
  };
}

function countGltfTriangles(gltf) {
  const accessors = gltf.accessors ?? [];
  const meshes = gltf.meshes ?? [];
  let total = 0;
  for (const mesh of meshes) {
    for (const prim of mesh.primitives ?? []) {
      const mode = prim.mode ?? 4;
      if (mode !== 4) continue;
      if (typeof prim.indices === 'number' && accessors[prim.indices]) {
        total += Math.floor((accessors[prim.indices].count ?? 0) / 3);
      } else if (prim.attributes && typeof prim.attributes.POSITION === 'number' && accessors[prim.attributes.POSITION]) {
        total += Math.floor((accessors[prim.attributes.POSITION].count ?? 0) / 3);
      }
    }
  }
  return total;
}

function getWorldTranslationEstimate(nodes, targetName) {
  const parentMap = new Map();
  nodes.forEach((n, idx) => {
    for (const childIdx of n.children ?? []) {
      parentMap.set(childIdx, idx);
    }
  });
  const targetIdx = nodes.findIndex((n) => n.name === targetName);
  if (targetIdx < 0) return null;

  let x = 0;
  let y = 0;
  let z = 0;
  let cur = targetIdx;
  const visited = new Set();
  while (cur !== undefined && !visited.has(cur)) {
    visited.add(cur);
    const n = nodes[cur];
    if (Array.isArray(n.translation)) {
      if (typeof n.translation[0] === 'number') x += n.translation[0];
      if (typeof n.translation[1] === 'number') y += n.translation[1];
      if (typeof n.translation[2] === 'number') z += n.translation[2];
    }
    cur = parentMap.get(cur);
  }
  return {
    x: Number(x.toFixed(6)),
    y: Number(y.toFixed(6)),
    z: Number(z.toFixed(6))
  };
}

function extractMeasurementIdsFromCatalog() {
  const src = readFileSync(path.join(root, 'src/visual/kitchen/kitchen-catalog-data.ts'), 'utf8');
  const matches = [...src.matchAll(/measurementId:\s*'(M-[A-Z0-9-]+)'/g)].map((m) => m[1]);
  return new Set(matches);
}

function inspectChefGlb(chefPath, counterSurfaceY = 0.8) {
  const parsed = parseGlbJsonChunk(chefPath);
  const nodes = parsed.gltf.nodes ?? [];
  const nodeNames = new Set(nodes.map((n) => n.name).filter(Boolean));
  const requiredSockets = ['hand_r_socket', 'carry_socket', 'hat_pivot'];
  const missingSockets = requiredSockets.filter((s) => !nodeNames.has(s));
  const triangles = countGltfTriangles(parsed.gltf);
  const materials = parsed.gltf.materials ?? [];
  const carrySocketWorldPos = getWorldTranslationEstimate(nodes, 'carry_socket');
  const carrySocketWorldY = carrySocketWorldPos?.y ?? null;
  const carrySocketWorldZ = carrySocketWorldPos?.z ?? null;
  const suggestedCarryGripOffsetY =
    carrySocketWorldY !== null ? Number((carrySocketWorldY - counterSurfaceY).toFixed(6)) : null;

  return {
    path: chefPath,
    sha256: parsed.sha256,
    byteLength: parsed.byteLength,
    nodeCount: nodes.length,
    meshCount: (parsed.gltf.meshes ?? []).length,
    materialCount: materials.length,
    triangles,
    within6000TriBudget: triangles <= 6000,
    missingSockets,
    carrySocketWorldY,
    carrySocketWorldZ,
    suggestedCarryGripOffsetY,
    t08ProxyOffsetDecomposition: {
      counterSurfaceY,
      t08CarryWorldY: 0.52,
      verticalDeltaY: 0.28,
      forwardOffsetZ: 0.082,
      euclideanDistance3D: Number(Math.hypot(0.28, 0.082).toFixed(9))
    }
  };
}

function inspectStory16AstraEmPacks(contracts) {
  const baseDir = 'build/submissions/story-1-6/1';
  const balloonParsed = parseGlbJsonChunk(`${baseDir}/balloon.glb`);
  const restaurantParsed = parseGlbJsonChunk(`${baseDir}/restaurant.glb`);
  const propsParsed = parseGlbJsonChunk(`${baseDir}/props.glb`);

  const balloonNodes = new Set((balloonParsed.gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  const restaurantNodes = new Set((restaurantParsed.gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  const propsNodes = new Set((propsParsed.gltf.nodes ?? []).map((n) => n.name).filter(Boolean));

  const missingBalloonStations = (contracts.astraE_requiredAssets?.balloonStations ?? [])
    .map((s) => s.stationId)
    .filter((id) => !balloonNodes.has(id));
  const missingRestaurantStations = (contracts.astraE_requiredAssets?.restaurantStations ?? [])
    .map((s) => s.stationId)
    .filter((id) => !restaurantNodes.has(id));
  const missingPropRoots = (contracts.astraE_requiredAssets?.requiredNewPropRootIds ?? []).filter(
    (id) => !propsNodes.has(id)
  );

  return {
    balloonSha256: balloonParsed.sha256,
    restaurantSha256: restaurantParsed.sha256,
    propsSha256: propsParsed.sha256,
    missingBalloonStations,
    missingRestaurantStations,
    missingPropRoots,
    allStory16NodesPresent:
      missingBalloonStations.length === 0 &&
      missingRestaurantStations.length === 0 &&
      missingPropRoots.length === 0
  };
}

function inspectMeasurementPack(measPath) {
  const pack = readJson(measPath);
  const validIds = extractMeasurementIdsFromCatalog();
  const errors = [];
  let measuredCount = 0;
  let partialObservationCount = 0;
  let notRunCount = 0;
  let entryCount = 0;

  if (pack.rows && typeof pack.rows === 'object' && !Array.isArray(pack.rows)) {
    if (pack.schemaVersion !== 1 && pack.schemaVersion !== '1.0') {
      errors.push(`Unsupported schemaVersion: ${pack.schemaVersion}`);
    }
    const entries = Object.entries(pack.rows);
    entryCount = entries.length;
    for (const [key, e] of entries) {
      if (!validIds.has(key)) {
        errors.push(`Unknown measurementId: ${key}`);
      }
      if (e.status === 'MEASURED') {
        measuredCount += 1;
        const okArr = Array.isArray(e.evidence) && e.evidence.length > 0;
        const okEvRef =
          e.evidenceRef &&
          typeof e.evidenceRef.videoId === 'string' &&
          e.evidenceRef.videoId.trim().length > 0;
        if (!okArr && !okEvRef) {
          errors.push(`MEASURED entry missing evidence: ${key}`);
        }
      } else if (e.status === 'PARTIAL_OBSERVATION') {
        partialObservationCount += 1;
      } else {
        notRunCount += 1;
      }
    }
  } else {
    if (pack.schemaVersion !== '1.0') {
      errors.push(`Unsupported schemaVersion: ${pack.schemaVersion}`);
    }
    if (!pack.packId || typeof pack.packId !== 'string') {
      errors.push('Missing packId');
    }
    if (!Array.isArray(pack.entries)) {
      errors.push('entries must be an array');
    } else {
      entryCount = pack.entries.length;
      for (const e of pack.entries) {
        if (!validIds.has(e.measurementId)) {
          errors.push(`Unknown measurementId: ${e.measurementId}`);
        }
        if (e.status === 'MEASURED') {
          measuredCount += 1;
          const okEv =
            e.evidenceRef &&
            typeof e.evidenceRef.videoId === 'string' &&
            e.evidenceRef.videoId.trim().length > 0 &&
            Array.isArray(e.evidenceRef.frameRange) &&
            e.evidenceRef.frameRange.length === 2 &&
            e.evidenceRef.frameRange[1] >= e.evidenceRef.frameRange[0];
          if (!okEv) {
            errors.push(`MEASURED entry missing valid evidenceRef: ${e.measurementId}`);
          }
        } else if (e.status === 'PARTIAL_OBSERVATION') {
          partialObservationCount += 1;
        } else {
          notRunCount += 1;
        }
      }
    }
  }

  return {
    path: measPath,
    packId: pack.packId ?? pack.scope ?? null,
    entryCount,
    measuredCount,
    partialObservationCount,
    notRunCount,
    errors,
    valid: errors.length === 0
  };
}

function inspectOptionalPack(relPath, requiredIds) {
  const full = path.isAbsolute(relPath) ? relPath : path.join(root, relPath);
  if (!existsSync(full)) {
    return { path: relPath, provided: false, valid: false, errors: [`File not found: ${relPath}`] };
  }
  const parsed = parseGlbJsonChunk(full);
  const nodeNames = new Set((parsed.gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  const missing = requiredIds.filter((id) => !nodeNames.has(id));
  return {
    path: relPath,
    provided: true,
    sha256: parsed.sha256,
    triangles: countGltfTriangles(parsed.gltf),
    matchedIds: requiredIds.filter((id) => nodeNames.has(id)),
    missingIds: missing,
    valid: missing.length === 0
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const contracts = readJson('ops/domains/W/story-1-6-handoff-contracts.json');
  const chefGlbPath = args['chef-glb'] ?? 'fixtures/assets/roundtrip/roundtrip.glb';
  const measPath = args.measurements ?? 'public/assets/story-1-6/measurement-register-template.json';

  const astraStory16 = inspectStory16AstraEmPacks(contracts);
  const chefReport = inspectChefGlb(chefGlbPath);
  const measurementReport = inspectMeasurementPack(measPath);

  const errors = [];
  if (!astraStory16.allStory16NodesPresent) {
    errors.push('Missing nodes in Astra E/M story-1-6 submission GLBs');
  }
  if (!chefReport.within6000TriBudget) {
    errors.push(`Chef GLB exceeds 6,000 tris: ${chefReport.triangles}`);
  }
  if (!measurementReport.valid) {
    errors.push(...measurementReport.errors);
  }

  let base34Report = null;
  if (args['base34-glb']) {
    const base34AnchorsAndContainers = [
      'anchor_station_crate',
      'anchor_station_counter',
      'anchor_station_chopping_board',
      'anchor_station_hob',
      'anchor_station_pan_hob',
      'anchor_station_deep_fryer',
      'anchor_station_oven',
      'anchor_station_stand_mixer',
      'anchor_station_steamer',
      'anchor_station_serving',
      'anchor_station_return',
      'anchor_station_sink',
      'plate',
      'bowl',
      'mug',
      'platter',
      'pot',
      'pan',
      'mixing_bowl',
      'bamboo_steamer',
      'fry_basket'
    ];
    base34Report = inspectOptionalPack(args['base34-glb'], base34AnchorsAndContainers);
    if (!base34Report.valid) {
      errors.push(`Missing base34 anchors/containers: ${base34Report.missingIds.join(', ')}`);
    }
  }

  let dlcReport = null;
  if (args['dlc-glb']) {
    const dlcRequiredRoots = [
      'anchor_station_trash_bin',
      'anchor_station_blender',
      'anchor_station_grill',
      'anchor_station_sauce_dispenser',
      'anchor_station_drink_dispenser',
      'fire_extinguisher',
      'blender_pitcher',
      'bellows',
      'fuel_bucket',
      'wood_log',
      'coal_bucket'
    ];
    dlcReport = inspectOptionalPack(args['dlc-glb'], dlcRequiredRoots);
    if (!dlcReport.valid) {
      errors.push(`Missing DLC appliance/prop roots: ${dlcReport.missingIds.join(', ')}`);
    }
  }

  let candidate12Report = null;
  if (args['props12-glb']) {
    const slots12 = [
      'lettuce_whole',
      'lettuce_chopped',
      'tomato_whole',
      'tomato_chopped',
      'cucumber_whole',
      'cucumber_chopped',
      'chopping_board_surface',
      'knife',
      'plate'
    ];
    candidate12Report = inspectOptionalPack(args['props12-glb'], slots12);
    if (!candidate12Report.valid) {
      errors.push(`Missing 12th candidate prop roots: ${candidate12Report.missingIds.join(', ')}`);
    }
  }

  const output = {
    incoming_packs_verified: errors.length === 0,
    astra_em_story16: astraStory16,
    chef_glb_check: chefReport,
    measurement_pack_check: measurementReport,
    optional_base34_expansion_check: base34Report,
    optional_dlc_expansion_check: dlcReport,
    optional_12th_candidate_props_check: candidate12Report,
    errors
  };

  console.log(JSON.stringify(output, null, 2));
  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main();
