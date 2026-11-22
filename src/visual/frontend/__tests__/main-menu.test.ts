// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderMainMenu } from '../main-menu';

describe('renderMainMenu Story dropdown & Chefs zoom transitions', () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  function mountMenu() {
    const root = document.createElement('main');
    document.body.append(root);
    const callbacks = {
      prefs: {
        players: 1 as const,
        coop: 'keyboard_pad' as const,
        quality: 'low' as const,
        volume: 0.25,
        muted: false,
        activeSlot: 1 as const
      },
      hasSlotProgress: false,
      activeSlot: 1 as const,
      onContinue: vi.fn(),
      onNewGame: vi.fn(),
      onOpenSlots: vi.fn(),
      onOpenExtrasMap: vi.fn(),
      onOpenStageList: vi.fn(),
      onOpenOnline: vi.fn(),
      onOpenChef: vi.fn(),
      onOpenSettings: vi.fn(),
      onPlayersChange: vi.fn()
    };
    const handle = renderMainMenu(root, callbacks);
    const storyTab = root.querySelector<HTMLButtonElement>('[data-tab="story"]')!;
    const chefsTab = root.querySelector<HTMLButtonElement>('[data-tab="chefs"]')!;
    const storyMenu = root.querySelector<HTMLElement>('#oc2-mm-story-menu')!;
    const screen = root.querySelector<HTMLElement>('.oc2-mm')!;
    const closeZoomBtn = Array.from(root.querySelectorAll<HTMLButtonElement>('.oc2-mm-zoom-btn')).find((b) =>
      b.textContent?.includes('메뉴 복귀')
    )!;
    return { root, handle, storyTab, chefsTab, storyMenu, screen, closeZoomBtn, callbacks };
  }

  it('starts open, collapses on click, and re-expands when 스토리 is clicked again', () => {
    const { handle, storyTab, storyMenu } = mountMenu();

    expect(storyMenu.hidden).toBe(false);
    expect(storyTab.getAttribute('aria-expanded')).toBe('true');

    storyTab.click();
    expect(storyMenu.hidden).toBe(true);
    expect(storyTab.getAttribute('aria-expanded')).toBe('false');

    storyTab.click();
    expect(storyMenu.hidden).toBe(false);
    expect(storyTab.getAttribute('aria-expanded')).toBe('true');

    handle.dispose();
  });

  it('enters chefs-zoom and restores wide view with Story open on close', () => {
    const { handle, storyMenu, chefsTab, screen, closeZoomBtn } = mountMenu();

    chefsTab.click();
    expect(screen.dataset.view).toBe('chefs-zoom');
    expect(storyMenu.hidden).toBe(true);

    closeZoomBtn.click();
    expect(screen.dataset.view).toBe('wide');
    expect(storyMenu.hidden).toBe(false);

    handle.dispose();
  });
});
