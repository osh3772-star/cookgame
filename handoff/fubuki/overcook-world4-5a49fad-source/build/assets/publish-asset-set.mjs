#!/usr/bin/env node
/**
 * Card T24-W — Immutable Asset-Set Publisher & SHA-256 / glTF Integrity Verifier.
 * Matches runtime-contract.proposal.ts & AssetStore.ts 1:1.
 *
 * Modes:
 *   1) Verify an existing set directory:
 *      node build/assets/publish-asset-set.mjs --verify public/assets/sets/proxy-v0.1
 *
 *   2) Assemble & publish a new immutable bundle from C/E/M submissions without overwriting prior sets:
 *      node build/assets/publish-asset-set.mjs --publish <assetSetId> \
 *        --chef-dir build/submissions/T24-C/1 \
 *        --env-dir build/submissions/T24-E/1 \
 *        --events-file art/animation/clip-events.json \
 *        [--activate]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const REQUIRED_CLIPS = [
  'idle',
  'walk',
  'carry_idle',
  'carry_walk',
  'pickup',
  'putdown',
  'chop',
  'throw'
];
const REQUIRED_SOCKETS = ['hand_r_socket', 'carry_socket', 'hat_pivot'];
const REQUIRED_ROLES = [
  'chef_glb',
  'kitchen_glb',
  'props_glb',
  'clip_events',
  'environment_manifest',
  'prop_manifest'
];

function sha256File(filePath) {
  const bytes = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

async function parseGlbFile(filePath) {
  const bytes = fs.readFileSync(filePath);
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.parse(ab, '', resolve, reject);
  });
}

function quantizeTrs(v) {
  if (!Number.isFinite(v)) {
    throw new Error(`[T24-W] Non-finite TRS component in rest-trs-v1: ${v}`);
  }
  const mag = Math.floor(Math.abs(v) * 1000000 + 0.5);
  if (mag === 0) return 0;
  return v < 0 ? -mag : mag;
}

function canonicalQuatQ(q) {
  const len = Math.hypot(q.x, q.y, q.z, q.w);
  if (len <= 0 || !Number.isFinite(len)) {
    throw new Error('[T24-W] Zero-length quaternion in rest-trs-v1');
  }
  let nx = q.x / len;
  let ny = q.y / len;
  let nz = q.z / len;
  let nw = q.w / len;
  for (const c of [quantizeTrs(nw), quantizeTrs(nx), quantizeTrs(ny), quantizeTrs(nz)]) {
    if (c !== 0) {
      if (c < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
        nw = -nw;
      }
      break;
    }
  }
  return [quantizeTrs(nx), quantizeTrs(ny), quantizeTrs(nz), quantizeTrs(nw)];
}

function computeRestTrsSignatures(chefScene) {
  const boundary = chefScene.getObjectByName('ChefRig') ?? chefScene;
  const included = new Set([boundary]);
  chefScene.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) {
      for (const bone of obj.skeleton.bones) {
        let cur = bone;
        while (cur) {
          included.add(cur);
          if (cur === boundary) break;
          cur = cur.parent;
        }
      }
    }
  });
  const toRow = (node) => [
    node === boundary ? 'ChefRig' : node.name,
    node === boundary ? null : (node.parent === boundary ? 'ChefRig' : node.parent?.name ?? null),
    [quantizeTrs(node.position.x), quantizeTrs(node.position.y), quantizeTrs(node.position.z)],
    canonicalQuatQ(node.quaternion),
    [quantizeTrs(node.scale.x), quantizeTrs(node.scale.y), quantizeTrs(node.scale.z)]
  ];
  const sortUnicode = (arr) => arr.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const rigRows = sortUnicode([...included].map(toRow));
  const rigSignature = crypto
    .createHash('sha256')
    .update(JSON.stringify(rigRows), 'utf8')
    .digest('hex');

  const sockRows = sortUnicode(
    REQUIRED_SOCKETS.map((sName) => chefScene.getObjectByName(sName))
      .filter(Boolean)
      .map(toRow)
  );
  const socketSignature = crypto
    .createHash('sha256')
    .update(JSON.stringify(sockRows), 'utf8')
    .digest('hex');

  return { rigSignature, socketSignature, rigRowCount: rigRows.length };
}

function resolveManifestEntryOnDisk(setDir, entryPath) {
  const cleanName = path.posix.basename(String(entryPath).replace(/\\/g, '/'));
  return path.join(setDir, cleanName);
}

export async function verifyAssetSetDirectory(dirPath) {
  const resolvedDir = path.resolve(dirPath);
  const manifestPath = path.join(resolvedDir, 'asset-set.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`[T24-W] Missing asset-set.json in ${resolvedDir}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!Array.isArray(manifest.files)) {
    throw new Error(`[T24-W] Invalid asset-set.json in ${resolvedDir}: 'files' must be an array`);
  }

  const byRole = new Map();
  const fileReport = {};

  for (const entry of manifest.files) {
    const diskPath = resolveManifestEntryOnDisk(resolvedDir, entry.path);
    if (!fs.existsSync(diskPath)) {
      throw new Error(
        `[T24-W] Missing declared file role='${entry.role}' (${entry.path}) at ${diskPath}`
      );
    }
    const actualSha = sha256File(diskPath);
    const actualBytes = fs.statSync(diskPath).size;
    if (actualSha.toLowerCase() !== String(entry.sha256).toLowerCase()) {
      throw new Error(
        `[T24-W] SHA-256 mismatch on '${entry.path}' (role=${entry.role}): expected ${entry.sha256}, got ${actualSha}`
      );
    }
    byRole.set(entry.role, { ...entry, diskPath, bytes: actualBytes });
    fileReport[entry.role] = {
      path: entry.path,
      bytes: actualBytes,
      sha256: actualSha
    };
  }

  for (const role of REQUIRED_ROLES) {
    if (!byRole.has(role)) {
      throw new Error(`[T24-W] AssetSet '${manifest.assetSetId}' missing required role '${role}'`);
    }
  }

  const clipEvents = JSON.parse(fs.readFileSync(byRole.get('clip_events').diskPath, 'utf8'));
  const chefEntry = byRole.get('chef_glb');
  if (
    clipEvents.assetSetId !== manifest.assetSetId ||
    String(clipEvents.targetChefGlbSha256).toLowerCase() !== String(chefEntry.sha256).toLowerCase()
  ) {
    throw new Error(
      `[T24-W] clip-events.json binding mismatch: (${clipEvents.assetSetId}, ${clipEvents.targetChefGlbSha256}) vs (${manifest.assetSetId}, ${chefEntry.sha256})`
    );
  }

  const chefGltf = await parseGlbFile(chefEntry.diskPath);
  const clipNames = chefGltf.animations.map((a) => a.name);
  for (const reqClip of REQUIRED_CLIPS) {
    if (!clipNames.includes(reqClip)) {
      throw new Error(
        `[T24-W] chef.glb missing required clip '${reqClip}' (found: ${clipNames.join(', ')})`
      );
    }
    if (!clipEvents.clips?.[reqClip]) {
      throw new Error(`[T24-W] clip-events.json missing metadata for '${reqClip}'`);
    }
  }

  for (const sockName of REQUIRED_SOCKETS) {
    const node = chefGltf.scene.getObjectByName(sockName);
    if (!node) {
      throw new Error(`[T24-W] chef.glb missing required socket '${sockName}'`);
    }
    let cur = node;
    while (cur) {
      const s = cur.scale;
      if (Math.abs(s.x - 1) > 1e-4 || Math.abs(s.y - 1) > 1e-4 || Math.abs(s.z - 1) > 1e-4) {
        throw new Error(
          `[T24-W] Non-unit scale [${s.x}, ${s.y}, ${s.z}] on '${cur.name}' along socket '${sockName}'`
        );
      }
      cur = cur.parent;
    }
  }

  const kitchenGltf = await parseGlbFile(byRole.get('kitchen_glb').diskPath);
  const propsGltf = await parseGlbFile(byRole.get('props_glb').diskPath);
  const propManifest = JSON.parse(fs.readFileSync(byRole.get('prop_manifest').diskPath, 'utf8'));
  const propItems = Array.isArray(propManifest.props) ? propManifest.props : [];
  for (const spec of propItems) {
    if (!propsGltf.scene.getObjectByName(spec.propId)) {
      throw new Error(
        `[T24-W] props.glb missing mesh root '${spec.propId}' declared in prop-manifest.json`
      );
    }
  }

  const totalBytes = Object.values(fileReport).reduce((sum, item) => sum + item.bytes, 0);
  const computedSignatures = computeRestTrsSignatures(chefGltf.scene);

  return {
    ok: true,
    assetSetId: manifest.assetSetId,
    isProxy: Boolean(manifest.isProxy),
    schemaVersion: manifest.schemaVersion,
    clipsVerified: REQUIRED_CLIPS.length,
    socketsVerified: REQUIRED_SOCKETS.length,
    kitchenNodes: kitchenGltf.scene.children.length,
    propDefinitions: propItems.length,
    totalBytes,
    restTrsV1: computedSignatures,
    files: fileReport
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith('--')) {
      const key = tok.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        out[key] = true;
      } else {
        out[key] = next;
        i++;
      }
    }
  }
  return out;
}

async function publishNewImmutableSet(args) {
  const assetSetId = String(args.publish);
  if (!assetSetId || assetSetId === 'true') {
    throw new Error('[T24-W] Provide --publish <assetSetId>');
  }

  const buildOutDir = path.resolve('build/assets', assetSetId);
  const publicOutDir = path.resolve('public/assets/sets', assetSetId);
  if (fs.existsSync(buildOutDir) || fs.existsSync(publicOutDir)) {
    throw new Error(
      `[T24-W] Immutability lock: assetSetId '${assetSetId}' already exists. Never overwrite published sets.`
    );
  }

  const chefDir = path.resolve(String(args['chef-dir'] ?? ''));
  const envDir = path.resolve(String(args['env-dir'] ?? ''));
  const eventsFile = path.resolve(String(args['events-file'] ?? ''));
  const envManifestPath = args['env-manifest']
    ? path.resolve(String(args['env-manifest']))
    : path.join(envDir, 'environment-manifest.json');
  const propManifestPath = args['prop-manifest']
    ? path.resolve(String(args['prop-manifest']))
    : path.join(envDir, 'prop-manifest.json');
  const fxPresetsPath = args['fx-presets'] ? path.resolve(String(args['fx-presets'])) : null;

  const roleSources = [
    { role: 'chef_glb', src: path.join(chefDir, 'chef.glb'), dest: 'chef.glb' },
    { role: 'kitchen_glb', src: path.join(envDir, 'kitchen.glb'), dest: 'kitchen.glb' },
    { role: 'props_glb', src: path.join(envDir, 'props.glb'), dest: 'props.glb' },
    { role: 'clip_events', src: eventsFile, dest: 'clip-events.json' },
    {
      role: 'environment_manifest',
      src: envManifestPath,
      dest: 'environment-manifest.json'
    },
    { role: 'prop_manifest', src: propManifestPath, dest: 'prop-manifest.json' }
  ];
  if (fxPresetsPath) {
    roleSources.push({ role: 'fx_presets', src: fxPresetsPath, dest: 'fx-presets.json' });
  }

  for (const item of roleSources) {
    if (!fs.existsSync(item.src)) {
      throw new Error(`[T24-W] Missing submission input role='${item.role}' at ${item.src}`);
    }
  }

  fs.mkdirSync(buildOutDir, { recursive: true });
  fs.mkdirSync(publicOutDir, { recursive: true });

  const chefSha = sha256File(path.join(chefDir, 'chef.glb'));
  const rawEvents = JSON.parse(fs.readFileSync(eventsFile, 'utf8'));
  const boundEvents = {
    ...rawEvents,
    assetSetId,
    targetChefGlbSha256: chefSha
  };
  const boundEventsStr = JSON.stringify(boundEvents, null, 2) + '\n';

  const manifestFiles = [];
  for (const item of roleSources) {
    const bDest = path.join(buildOutDir, item.dest);
    const pDest = path.join(publicOutDir, item.dest);
    if (item.role === 'clip_events') {
      fs.writeFileSync(bDest, boundEventsStr, 'utf8');
      fs.writeFileSync(pDest, boundEventsStr, 'utf8');
    } else {
      fs.copyFileSync(item.src, bDest);
      fs.copyFileSync(item.src, pDest);
    }
    manifestFiles.push({
      path: `/assets/sets/${assetSetId}/${item.dest}`,
      sha256: sha256File(pDest),
      role: item.role
    });
  }

  const manifest = {
    assetSetId,
    schemaVersion: '1.0',
    isProxy: Boolean(args.proxy),
    rigSignature: String(args['rig-signature'] ?? 'verified-submission'),
    geometryHash: String(args['geometry-hash'] ?? chefSha),
    socketSignature: String(args['socket-signature'] ?? 'hand_r_socket|carry_socket|hat_pivot'),
    environmentSpecRev: 'v0.3',
    files: manifestFiles
  };

  const manifestStr = JSON.stringify(manifest, null, 2) + '\n';
  fs.writeFileSync(path.join(buildOutDir, 'asset-set.json'), manifestStr, 'utf8');
  fs.writeFileSync(path.join(publicOutDir, 'asset-set.json'), manifestStr, 'utf8');

  const report = await verifyAssetSetDirectory(publicOutDir);

  if (args.activate) {
    const activePointer = {
      activeAssetSetId: assetSetId,
      manifestUrl: `/assets/sets/${assetSetId}/asset-set.json`,
      isProxy: Boolean(args.proxy)
    };
    fs.writeFileSync(
      path.resolve('public/assets/active-set.json'),
      JSON.stringify(activePointer, null, 2) + '\n',
      'utf8'
    );
  }

  return report;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve('build/assets/publish-asset-set.mjs').toLowerCase();

if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  (async () => {
    if (args.verify) {
      const target = args.verify === true ? 'public/assets/sets/proxy-v0.1' : String(args.verify);
      const res = await verifyAssetSetDirectory(target);
      console.log(JSON.stringify(res, null, 2));
    } else if (args.publish) {
      const res = await publishNewImmutableSet(args);
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.error(
        'Usage: node build/assets/publish-asset-set.mjs --verify <dir> | --publish <assetSetId> ...'
      );
      process.exit(1);
    }
  })().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
