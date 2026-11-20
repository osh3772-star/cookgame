// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/" }
/**
 * Unit tests for `frontend-prefs.ts` and `settings-modal.ts`.
 * Drives real public APIs and actual DOM selectors without modifying source modules.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getSlotStorageKey,
  loadFrontendPrefs,
  saveFrontendPrefs,
  type FrontendPrefs
} from '../frontend-prefs';
import { openSettingsModal } from '../settings-modal';

const PREFS_KEY = 'overcook.frontend.prefs.v1';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };
}

function ensureLocalStorage(): Storage {
  const existing = window.localStorage;
  if (existing && typeof existing.clear === 'function') {
    return existing;
  }
  const memory = createMemoryStorage();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: memory
  });
  return memory;
}

describe('frontend-prefs', () => {
  beforeEach(() => {
    ensureLocalStorage().clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    ensureLocalStorage().clear();
  });

  it('1. getSlotStorageKey returns expected localStorage keys for slots 1, 2, and 3', () => {
    expect(getSlotStorageKey(1)).toBe('oc2.campaign.progress.v1');
    expect(getSlotStorageKey(2)).toBe('oc2.campaign.progress.v1.slot2');
    expect(getSlotStorageKey(3)).toBe('oc2.campaign.progress.v1.slot3');
  });

  it('2. loadFrontendPrefs returns defaults on empty storage, invalid JSON, and storage error', () => {
    const expectedDefaults: FrontendPrefs = {
      quality: 'low',
      players: 1,
      coop: 'keyboard_pad',
      volume: 0.25,
      muted: false,
      activeSlot: 1
    };

    expect(loadFrontendPrefs()).toEqual(expectedDefaults);

    window.localStorage.setItem(PREFS_KEY, '{corrupt-json');
    expect(loadFrontendPrefs()).toEqual(expectedDefaults);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage read denied');
    });
    expect(loadFrontendPrefs()).toEqual(expectedDefaults);
  });

  it('3. saveFrontendPrefs clamps/normalizes values and persists across reload', () => {
    const partialSaved = saveFrontendPrefs({
      ...loadFrontendPrefs(),
      quality: 'high',
      players: 2,
      coop: 'pad_pad',
      volume: 1.75,
      muted: true,
      activeSlot: 3
    });

    expect(partialSaved).toEqual({
      quality: 'high',
      players: 2,
      coop: 'pad_pad',
      volume: 1,
      muted: true,
      activeSlot: 3
    });

    // Out-of-range values written or passed unnormalized are clamped cleanly on reload
    window.localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        quality: 'ultra',
        players: 9,
        coop: 'invalid_layout',
        volume: -0.4,
        muted: 'yes',
        activeSlot: 99
      })
    );
    expect(loadFrontendPrefs()).toEqual({
      quality: 'low',
      players: 1,
      coop: 'keyboard_pad',
      volume: 0,
      muted: false,
      activeSlot: 1
    });

    // Restore valid saved prefs and confirm round-trip persistence
    saveFrontendPrefs(partialSaved);
    expect(loadFrontendPrefs()).toEqual(partialSaved);
  });
});

describe('settings-modal', () => {
  let host: HTMLDivElement;

  beforeEach(() => {
    ensureLocalStorage().clear();
    host = document.createElement('div');
    host.tabIndex = -1;
    document.body.appendChild(host);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    host?.remove();
    ensureLocalStorage().clear();
  });

  it('4. openSettingsModal propagates quality, players, coop, volume, and mute updates to onChange and localStorage', () => {
    const onChange = vi.fn<(next: FrontendPrefs) => void>();
    const onClose = vi.fn();
    const initial = loadFrontendPrefs();

    const modal = openSettingsModal(host, {
      prefs: initial,
      onChange,
      onClose
    });

    const dialog = host.querySelector<HTMLElement>('.st-settings');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('role')).toBe('dialog');

    const qualityHigh = host.querySelector<HTMLInputElement>(
      'input[name="st-settings__quality"][value="high"]'
    );
    expect(qualityHigh).not.toBeNull();
    qualityHigh!.checked = true;
    qualityHigh!.dispatchEvent(new Event('change', { bubbles: true }));

    const playersTwo = host.querySelector<HTMLInputElement>(
      'input[name="st-settings__players"][value="2"]'
    );
    expect(playersTwo).not.toBeNull();
    playersTwo!.checked = true;
    playersTwo!.dispatchEvent(new Event('change', { bubbles: true }));

    const coopKeyboard = host.querySelector<HTMLInputElement>(
      'input[name="st-settings__coop"][value="keyboard_keyboard"]'
    );
    expect(coopKeyboard).not.toBeNull();
    coopKeyboard!.checked = true;
    coopKeyboard!.dispatchEvent(new Event('change', { bubbles: true }));

    const slider = host.querySelector<HTMLInputElement>('.st-settings__slider-input');
    expect(slider).not.toBeNull();
    slider!.value = '80';
    slider!.dispatchEvent(new Event('input', { bubbles: true }));

    const muteCheckbox = host.querySelector<HTMLInputElement>(
      '.st-settings__checkbox-input[aria-label="음소거"]'
    );
    expect(muteCheckbox).not.toBeNull();
    muteCheckbox!.checked = true;
    muteCheckbox!.dispatchEvent(new Event('change', { bubbles: true }));

    expect(onChange).toHaveBeenCalled();
    const latest = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(latest.quality).toBe('high');
    expect(latest.players).toBe(2);
    expect(latest.coop).toBe('keyboard_keyboard');
    expect(latest.volume).toBeCloseTo(0.8, 2);
    expect(latest.muted).toBe(true);
    expect(loadFrontendPrefs()).toEqual(latest);

    modal.close();
  });

  it('5. disables coop layout inputs and shows guidance hint when players is 1', () => {
    const onChange = vi.fn<(next: FrontendPrefs) => void>();
    const onClose = vi.fn();

    const modal = openSettingsModal(host, {
      prefs: { ...loadFrontendPrefs(), players: 1 },
      onChange,
      onClose
    });

    const hint = host.querySelector<HTMLElement>('.st-settings__row-hint');
    expect(hint?.textContent).toContain('2인');

    const coopInputs = host.querySelectorAll<HTMLInputElement>('input[name="st-settings__coop"]');
    expect(coopInputs.length).toBe(3);
    for (const input of coopInputs) {
      expect(input.disabled).toBe(true);
    }

    modal.close();
  });

  it('6. close button, backdrop click, Escape key, and duplicate close() are idempotent and clean up DOM/listeners', () => {
    const onChange = vi.fn<(next: FrontendPrefs) => void>();
    const onClose = vi.fn();

    // Case A: close button + idempotent modal.close()
    const modal1 = openSettingsModal(host, {
      prefs: loadFrontendPrefs(),
      onChange,
      onClose
    });
    const closeBtn = host.querySelector<HTMLButtonElement>('.st-settings__close-tab');
    expect(closeBtn).not.toBeNull();
    closeBtn!.click();
    expect(host.querySelector('.st-settings')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(() => modal1.close()).not.toThrow();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Case B: backdrop click
    const onClose2 = vi.fn();
    openSettingsModal(host, {
      prefs: loadFrontendPrefs(),
      onChange,
      onClose: onClose2
    });
    const backdrop = host.querySelector<HTMLElement>('.st-settings__backdrop');
    expect(backdrop).not.toBeNull();
    backdrop!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(host.querySelector('.st-settings')).toBeNull();
    expect(onClose2).toHaveBeenCalledTimes(1);

    // Case C: Escape key closes and removes keydown listener
    const onClose3 = vi.fn();
    openSettingsModal(host, {
      prefs: loadFrontendPrefs(),
      onChange,
      onClose: onClose3
    });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(host.querySelector('.st-settings')).toBeNull();
    expect(onClose3).toHaveBeenCalledTimes(1);

    // Dispatching Escape again does not trigger duplicate close callbacks
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onClose3).toHaveBeenCalledTimes(1);
  });
});
