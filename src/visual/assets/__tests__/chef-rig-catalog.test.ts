import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  appearanceIdForChefRig,
  CHEF_RIG_CATALOG,
  CHEF_RIG_IDS,
  ChefRigLibrary,
  chefRigIdForAppearance,
  parseChefRigId,
  PILOT_REFERENCE_HEIGHT_U
} from '../ChefRigLibrary';

/**
 * The mounted GLBs must stay byte-identical to the verified handoff bundle
 * `oc2-chef-7-fk-rigs-v01-PC` (qa/SHA256SUMS, 37/37 verified by Datsu and re-verified
 * against the PC originals before copying). Hashes below are that bundle's sums.
 */
const BUNDLE_SHA256: Readonly<Record<string, string>> = {
  '01_glasses.glb': '741eab16421479e6f48c1e593dd810ad553c33f7362657f55854245d4c5115a9',
  '02_squirrel.glb': 'e0d2898ae48f93e39e5a36164f0c4ea8a354fde44c4472cdd61995150bba412f',
  '03_green_human.glb': 'ea81a29be5f4e3d9c64fdf035991c29609913e00e52cef15b8f4c62e27156e1d',
  '04_yellow_alien.glb': 'd97c42c4df127c5377009f76b0f6d0bd67c2d4acb4f9b64db0f594e95fed7ee3',
  '05_yellow_panda.glb': 'dc0c1f95ae2286c4d16f6c55dcf68b299f01a3ec77efb2d2179eabdf823cacf8',
  '06_brown_cat.glb': '980aa36f00ee13e914170b7a46beb14bab38f4b81bf98fb9c77289d5b315ffcc',
  '07_green_grandma.glb': '52b94dc5cd9e5c70764eb88de4d30a530cd782fa6b1f971c35832098b35c4fd7',
  '08_monkey.glb': '98d9340d562d0ebf0344b299934ab29a23c225d6660d60d68c0cd7ff9455469a',
  '09_walrus.glb': 'f0f760bcbbd9769ca3b9289a200ce60153b85861d8a10ae62edae6801b6ad1f8',
  '10_unicorn.glb': 'c493208015c7c3d44030221c906b773bba54d0d50426f202da11cf2694fb1fba'
};

describe('ChefRigLibrary catalog (oc2-chef-7-fk-rigs-v01 + Overcook_Chef3_FK_Rigs_v01)', () => {
  it('lists all ten rigs with unique ids and file names', () => {
    expect(CHEF_RIG_CATALOG).toHaveLength(10);
    expect(new Set(CHEF_RIG_CATALOG.map((c) => c.id)).size).toBe(10);
    expect(new Set(CHEF_RIG_CATALOG.map((c) => c.fileName)).size).toBe(10);
    expect([...CHEF_RIG_IDS].sort()).toEqual(CHEF_RIG_CATALOG.map((c) => c.id).sort());
  });

  it('parses only known rig ids from the ?chef= query value', () => {
    expect(parseChefRigId('glasses')).toBe('glasses');
    expect(parseChefRigId(' Green_Grandma ')).toBe('green_grandma');
    expect(parseChefRigId('monkey')).toBe('monkey');
    expect(parseChefRigId(' WALRUS ')).toBe('walrus');
    expect(parseChefRigId('unicorn')).toBe('unicorn');
    expect(parseChefRigId('unknown')).toBeNull();
    expect(parseChefRigId('')).toBeNull();
    expect(parseChefRigId(null)).toBeNull();
    expect(parseChefRigId(undefined)).toBeNull();
  });

  it('ships GLBs byte-identical to the verified handoff bundles', () => {
    for (const entry of CHEF_RIG_CATALOG) {
      const filePath = path.resolve(
        process.cwd(),
        'public/assets/chefs-fk-v0.1',
        entry.fileName
      );
      const buf = fs.readFileSync(filePath);
      const sha256 = createHash('sha256').update(buf).digest('hex');
      expect(sha256, entry.fileName).toBe(BUNDLE_SHA256[entry.fileName]);
    }
  });

  it('maps every 10-chef roster appearance id cleanly to and from its FK rig id', () => {
    const pairs = [
      ['glasses', 'glasses'],
      ['squirrel', 'squirrel'],
      ['human_green', 'green_human'],
      ['alien', 'yellow_alien'],
      ['panda', 'yellow_panda'],
      ['cat', 'brown_cat'],
      ['grandma', 'green_grandma'],
      ['monkey', 'monkey'],
      ['walrus', 'walrus'],
      ['unicorn', 'unicorn']
    ] as const;
    for (const [appearanceId, rigId] of pairs) {
      expect(chefRigIdForAppearance(appearanceId)).toBe(rigId);
      expect(chefRigIdForAppearance(rigId)).toBe(rigId);
      expect(appearanceIdForChefRig(rigId)).toBe(appearanceId);
    }
    expect(chefRigIdForAppearance('default')).toBeNull();
  });

  it('validates and instantiates all 10 FK-rig GLBs scaled to pilot height ~1.36u', async () => {
    const library = new ChefRigLibrary();
    for (const entry of CHEF_RIG_CATALOG) {
      const filePath = path.resolve(
        process.cwd(),
        'public/assets/chefs-fk-v0.1',
        entry.fileName
      );
      const bytes = fs.readFileSync(filePath);
      await library.registerFromBuffer(entry.id, Uint8Array.from(bytes).buffer);
      expect(library.isPreloaded(entry.id)).toBe(true);
      const restHeight = library.getRestHeight(entry.id)!;
      const scale = library.getUniformScaleTo136U(entry.id)!;
      expect(restHeight * scale).toBeCloseTo(PILOT_REFERENCE_HEIGHT_U, 4);
      const inst = library.instantiate(entry.id, `chef_${entry.id}`, 'blue');
      expect(inst.rigRoot.getObjectByName('carry_socket')).toBeTruthy();
      expect(inst.rigRoot.getObjectByName('hand_r_socket')).toBeTruthy();
      expect(inst.rigRoot.getObjectByName('hat_pivot')).toBeTruthy();
      inst.disposeInstanceOnly();
    }
    library.dispose();
  });
});
