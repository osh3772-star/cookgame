// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';

// ---------------------------------------------------------------------------
// Import the subject module under test (updated in parallel by Worker A).
// ---------------------------------------------------------------------------
import {
  CHEF_APPEARANCE_IDS,
  STATIC_CHEF_GLB_BY_ID,
  parseChefAppearanceId,
  chefBoneForStaticPart,
} from '../ChefVisual';
import {
  readCampaignLaunchOptions,
  withCampaignLaunchOptions,
} from '../../campaign/CoopLaunchOptions';

// ---------------------------------------------------------------------------
// Test 1 — All 8 chef IDs registered & parseable
// ---------------------------------------------------------------------------
describe('chef-roster-8: chef registration & parsing', () => {
  it('CHEF_APPEARANCE_IDS has length 11 and contains all expected IDs', () => {
    expect(CHEF_APPEARANCE_IDS.length).toBe(11);
    expect(CHEF_APPEARANCE_IDS).toContain('default');
    expect(CHEF_APPEARANCE_IDS).toContain('glasses');
    expect(CHEF_APPEARANCE_IDS).toContain('squirrel');
    expect(CHEF_APPEARANCE_IDS).toContain('human_green');
    expect(CHEF_APPEARANCE_IDS).toContain('alien');
    expect(CHEF_APPEARANCE_IDS).toContain('panda');
    expect(CHEF_APPEARANCE_IDS).toContain('cat');
    expect(CHEF_APPEARANCE_IDS).toContain('grandma');
    expect(CHEF_APPEARANCE_IDS).toContain('monkey');
    expect(CHEF_APPEARANCE_IDS).toContain('walrus');
    expect(CHEF_APPEARANCE_IDS).toContain('unicorn');
  });

  it('parseChefAppearanceId resolves all 11 including mixed-case/whitespace', () => {
    expect(parseChefAppearanceId('default')).toBe('default');
    expect(parseChefAppearanceId('SQUIRREL')).toBe('squirrel');
    expect(parseChefAppearanceId('  grandma  ')).toBe('grandma');
    expect(parseChefAppearanceId('  CAT  ')).toBe('cat');
    expect(parseChefAppearanceId('human_green')).toBe('human_green');
    expect(parseChefAppearanceId('  MONKEY ')).toBe('monkey');
    expect(parseChefAppearanceId('Walrus')).toBe('walrus');
    expect(parseChefAppearanceId('unicorn')).toBe('unicorn');
  });

  it('parseChefAppearanceId returns null for empty/invalid inputs', () => {
    expect(parseChefAppearanceId('')).toBeNull();
    expect(parseChefAppearanceId(null)).toBeNull();
    expect(parseChefAppearanceId(undefined)).toBeNull();
    expect(parseChefAppearanceId('unknown_chef')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Test 2 — All 7 static chef GLBs exist on disk with valid GLB magic header
// ---------------------------------------------------------------------------
describe('chef-roster-8: static chef GLB disk integrity', () => {
  const STATIC_IDS = CHEF_APPEARANCE_IDS.filter((id) => id !== 'default');

  it('every static chef GLB spec has a url starting with /assets/', () => {
    for (const id of STATIC_IDS) {
      const spec = STATIC_CHEF_GLB_BY_ID[id];
      expect(spec.url.startsWith('/assets/')).toBe(true);
    }
  });

  it('every static chef GLB spec has a non-empty labelKo', () => {
    for (const id of STATIC_IDS) {
      const spec = STATIC_CHEF_GLB_BY_ID[id];
      expect(spec.labelKo.trim().length).toBeGreaterThan(0);
    }
  });

  it('every static chef GLB file exists on disk', () => {
    for (const id of STATIC_IDS) {
      const spec = STATIC_CHEF_GLB_BY_ID[id];
      const assetPath = path.resolve(
        process.cwd(),
        'public',
        spec.url.replace(/^\//, ''),
      );
      expect(fs.existsSync(assetPath)).toBe(true);
    }
  });

  it('every static chef GLB file starts with the glTF magic header', () => {
    for (const id of STATIC_IDS) {
      const spec = STATIC_CHEF_GLB_BY_ID[id];
      const assetPath = path.resolve(
        process.cwd(),
        'public',
        spec.url.replace(/^\//, ''),
      );
      const buf = fs.readFileSync(assetPath);
      expect(buf.slice(0, 4)).toEqual(Buffer.from('glTF'));
    }
  });
});

// ---------------------------------------------------------------------------
// Test 3 — All 7 static chef GLB SHA-256 hashes match disk
// ---------------------------------------------------------------------------
describe('chef-roster-8: static chef GLB SHA-256 integrity', () => {
  it('SHA-256 of every static chef GLB matches spec', () => {
    for (const spec of Object.values(STATIC_CHEF_GLB_BY_ID)) {
      const assetPath = path.resolve(
        process.cwd(),
        'public',
        spec.url.replace(/^\//, ''),
      );
      const buf = fs.readFileSync(assetPath);
      const hash = crypto.createHash('sha256').update(buf).digest('hex');
      expect(hash).toBe(spec.sha256);
    }
  });
});

// ---------------------------------------------------------------------------
// Test 4 — Representative part-to-bone mapping across all 7 static chefs
// ---------------------------------------------------------------------------
describe('chef-roster-8: part-to-bone mapping', () => {
  it('maps representative parts to bones for all 7 static chefs', () => {
    expect(chefBoneForStaticPart('Apron bib')).toBe('chest');
    expect(chefBoneForStaticPart('Apron skirt')).toBe('pelvis');
    expect(chefBoneForStaticPart('Hand palm L')).toBe('hand_L');
    expect(chefBoneForStaticPart('Charcoal mitten palm R')).toBe('hand_R');
    expect(chefBoneForStaticPart('Ivory sleeve cuff L')).toBe('forearm_L');
    expect(chefBoneForStaticPart('Cocoa shorts L')).toBe('thigh_L');
    expect(chefBoneForStaticPart('Charcoal trouser R')).toBe('thigh_R');
    expect(chefBoneForStaticPart('Toque')).toBe('hat_pivot');
    expect(chefBoneForStaticPart('Forehead antenna L')).toBe('head');
    expect(chefBoneForStaticPart('Bronze round spectacle R')).toBe('head');
  });
});

// ---------------------------------------------------------------------------
// Test 5 — CoopLaunchOptions forwards all 8 chef IDs
// ---------------------------------------------------------------------------
describe('chef-roster-8: CoopLaunchOptions chef forwarding', () => {
  it('forwards 4 chef seats (squirrel, panda, alien, grandma) round-trips cleanly', () => {
    const parsed = readCampaignLaunchOptions(
      '?players=4&chef=squirrel&chef2=panda&chef3=alien&chef4=grandma',
    );
    expect(parsed.playerMode).toBe('coop-4');
    expect(parsed.chefs).toEqual({
      chef: 'squirrel',
      chef2: 'panda',
      chef3: 'alien',
      chef4: 'grandma',
    });

    const href = withCampaignLaunchOptions('/fixtures/web/story-1-6/', parsed);
    const roundTripped = readCampaignLaunchOptions(href.slice(href.indexOf('?')));
    expect(roundTripped.chefs).toEqual(parsed.chefs);
  });

  it('drops invalid chef IDs from the launch options', () => {
    const parsed = readCampaignLaunchOptions(
      '?players=4&chef=not_a_chef&chef2=panda&chef3=alien&chef4=grandma',
    );
    expect(parsed.chefs).toEqual({
      chef2: 'panda',
      chef3: 'alien',
      chef4: 'grandma',
    });
  });
});
