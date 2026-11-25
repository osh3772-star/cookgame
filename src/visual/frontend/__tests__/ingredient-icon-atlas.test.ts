// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

// ---------------------------------------------------------------------------
// Import the subject module under test (created in parallel).
// ---------------------------------------------------------------------------
import {
  getAllIngredientIconIds,
  resolveIngredientIcon,
  renderIngredientIconHtml,
  createIngredientIconElement,
} from '../ingredient-icon-atlas';

// ---------------------------------------------------------------------------
// Test 1 — Non-empty catalog & disk asset existence
// ---------------------------------------------------------------------------
describe('ingredient-icon-atlas: catalog integrity', () => {
  it('getAllIngredientIconIds returns a non-empty list', () => {
    const ids = getAllIngredientIconIds();
    expect(ids.length).toBeGreaterThan(0);
  });

  it('every catalog id resolves to a non-null sprite rect', () => {
    const ids = getAllIngredientIconIds();
    for (const id of ids) {
      const rect = resolveIngredientIcon(id);
      expect(rect).not.toBeNull();
      expect(rect!.id).toBe(id);
    }
  });

  it('every asset url starts with /assets/frontend/ingredients/', () => {
    const ids = getAllIngredientIconIds();
    for (const id of ids) {
      const rect = resolveIngredientIcon(id)!;
      expect(rect.url.startsWith('/assets/frontend/ingredients/')).toBe(true);
    }
  });

  it('every disk asset file exists at public/ingredients/<url>', () => {
    const ids = getAllIngredientIconIds();
    for (const id of ids) {
      const rect = resolveIngredientIcon(id)!;
      const assetPath = path.resolve(process.cwd(), 'public', rect.url.replace(/^\//, ''));
      expect(fs.existsSync(assetPath)).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Test 2 — Valid sprite rect bounds
// ---------------------------------------------------------------------------
describe('ingredient-icon-atlas: sprite rect bounds', () => {
  it('every rect has sane dimensions and is within sheet bounds', () => {
    const ids = getAllIngredientIconIds();
    for (const id of ids) {
      const rect = resolveIngredientIcon(id)!;
      expect(rect.sheetWidth).toBeGreaterThan(0);
      expect(rect.sheetHeight).toBeGreaterThan(0);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(rect.sheetWidth);
      expect(rect.y + rect.height).toBeLessThanOrEqual(rect.sheetHeight);
      expect(rect.labelKo.trim().length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// Test 3 — Core campaign & Story 1-6 tokens resolve
// ---------------------------------------------------------------------------
describe('ingredient-icon-atlas: core token resolution', () => {
  const CORE_TOKENS = [
    'lettuce', 'lettuce_whole', 'tomato', 'tomato_whole', 'cucumber',
    'cucumber_whole', 'fish', 'shrimp', 'rice', 'nori', 'beef', 'cheese',
    'bun', 'chicken', 'flour', 'egg', 'chocolate', 'pot', 'pan', 'plate',
    'knife', 'board', 'oven', 'mixer', 'steamer',
  ] as const;

  it.each(CORE_TOKENS)('resolves %s', (token) => {
    const rect = resolveIngredientIcon(token);
    expect(rect).not.toBeNull();
    expect(rect!.id).toBe(token);
  });
});

// ---------------------------------------------------------------------------
// Test 4 — Token normalization & state suffixes
// ---------------------------------------------------------------------------
describe('ingredient-icon-atlas: token normalization', () => {
  it('state-suffixed tokens resolve without throwing', () => {
    expect(resolveIngredientIcon('fish:chopped')).not.toBeNull();
    expect(resolveIngredientIcon('beef:cooked')).not.toBeNull();
    expect(resolveIngredientIcon('tomato:burnt')).not.toBeNull();
  });

  it('mixed-case and trailing-whitespace tokens resolve', () => {
    expect(resolveIngredientIcon('LETtuce ')).not.toBeNull();
  });

  it('blend:egg resolves', () => {
    expect(resolveIngredientIcon('blend:egg')).not.toBeNull();
  });

  it('empty string returns null', () => {
    expect(resolveIngredientIcon('')).toBeNull();
  });

  it('unknown token returns null', () => {
    expect(resolveIngredientIcon('nonexistent_ingredient_xyz')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Test 5 — renderIngredientIconHtml output & safety
// ---------------------------------------------------------------------------
describe('ingredient-icon-atlas: renderIngredientIconHtml', () => {
  it('returns a non-empty html string with the expected attrs', () => {
    const html = renderIngredientIconHtml('lettuce', 28, 'test-cls');
    expect(html.length).toBeGreaterThan(0);
    expect(html).toContain('test-cls');
    expect(html).toContain('/assets/frontend/ingredients/');
  });

  it('returns an empty string for unknown tokens', () => {
    expect(renderIngredientIconHtml('nonexistent_ingredient_xyz')).toBe('');
  });

  it('special characters in extraClass do not break the html attribute', () => {
    const html = renderIngredientIconHtml('lettuce', 28, 'safe" onclick="evil');
    expect(html.length).toBeGreaterThan(0);
    expect(html).not.toContain('onclick="evil"');
  });
});

// ---------------------------------------------------------------------------
// Test 6 — createIngredientIconElement DOM output
// ---------------------------------------------------------------------------
describe('ingredient-icon-atlas: createIngredientIconElement', () => {
  it('returns an HTMLElement with label classes', () => {
    const el = createIngredientIconElement('tomato', 32, 'dom-cls');
    expect(el).not.toBeNull();
    if (el !== null) {
      expect(el instanceof HTMLElement).toBe(true);
      expect(el.classList.contains('dom-cls')).toBe(true);
      expect(el.getAttribute('title') ?? el.getAttribute('aria-label')).not.toBeNull();
    }
  });

  it('returns null for unknown tokens', () => {
    expect(createIngredientIconElement('nonexistent_ingredient_xyz')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Test 7 — Blender 5.3 3D-rendered ingredients (07-blender-3d-ingredients.png)
// ---------------------------------------------------------------------------
describe('ingredient-icon-atlas: blender 3d ingredient sprites', () => {
  const BLENDER_3D_TOKENS = ['pasta', 'potato', 'onion', 'leek', 'mushroom', 'pepperoni'] as const;

  it.each(BLENDER_3D_TOKENS)('resolves %s to 07-blender-3d-ingredients.png', (token) => {
    const rect = resolveIngredientIcon(token);
    expect(rect).not.toBeNull();
    expect(rect!.id).toBe(token);
    expect(rect!.url).toBe('/assets/frontend/ingredients/07-blender-3d-ingredients.png');
    expect(rect!.sheetWidth).toBe(768);
    expect(rect!.sheetHeight).toBe(512);
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(768);
    expect(rect!.y + rect!.height).toBeLessThanOrEqual(512);
  });

  it('resolves newly added pasta/produce aliases', () => {
    expect(resolveIngredientIcon('noodles')?.id).toBe('pasta');
    expect(resolveIngredientIcon('dry_pasta')?.id).toBe('pasta');
    expect(resolveIngredientIcon('russet_potato')?.id).toBe('potato');
    expect(resolveIngredientIcon('yellow_onion')?.id).toBe('onion');
    expect(resolveIngredientIcon('sliced_mushroom')?.id).toBe('mushroom');
    expect(resolveIngredientIcon('sausage')?.id).toBe('pepperoni');
  });
});
