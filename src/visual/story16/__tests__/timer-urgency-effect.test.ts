// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { Story16HudOverlay, type Story16HudCallbacks } from '../Story16HudOverlay';
import { Story16StateEngine } from '../Story16StateEngine';
import { KitchenCampaignHud } from '../../campaign/KitchenCampaignHud';
import type { KitchenCampaignRoundSnapshot } from '../../campaign/KitchenCampaignRound';

function makeCallbacks(): Story16HudCallbacks {
  return {
    onStartCountdown: vi.fn(),
    onTransitionStage: vi.fn(),
    onResetPreset: vi.fn(),
    onEnsureSushiCoexistence: vi.fn(),
    onQuickInteract: vi.fn(),
    onQuickChop: vi.fn(),
    onToggleWashMode: vi.fn(),
    onToggleTouchPad: vi.fn(),
    onToggleQualityTier: vi.fn(),
    onRunAutoVerify: vi.fn(),
    onTogglePause: vi.fn()
  };
}

function makeCampaignRound(
  overrides: Partial<KitchenCampaignRoundSnapshot>
): KitchenCampaignRoundSnapshot {
  return {
    levelId: 'story-1-1',
    title: '스토리 1-1 · 사시미 주방',
    phase: 'PLAYING',
    isPreparing: false,
    durationSeconds: 180,
    remainingSeconds: 120,
    formattedTime: '02:00',
    timingSource: 'development',
    score: 0,
    deliveredCount: 0,
    expiredOrderCount: 0,
    isTestScore: true,
    roundEndSequence: 0,
    ...overrides
  };
}

describe('Low-time urgency effect (<=30s warn shake/red flash/red gauge, <=10s critical)', () => {
  it('Story16HudOverlay activates warn at 30s and critical at 10s with red gauge bar', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const engine = new Story16StateEngine();
    engine.startCountdown();
    const hud = new Story16HudOverlay(host, makeCallbacks());

    const baseSnap = engine.getSnapshot();
    const card = host.querySelector('#story16-timer-card') as HTMLElement;
    const fill = host.querySelector('.story16-timer-fill') as HTMLElement;

    // Normal (> 30s)
    hud.render({ ...baseSnap, phase: 'PLAYING', remainingSeconds: 150, formattedTime: '02:30' }, null);
    expect(card.dataset.timerState).toBe('normal');
    expect(fill.style.background).not.toBe('rgb(239, 68, 68)');

    // Exactly 30s -> warn + red gauge bar
    hud.render({ ...baseSnap, phase: 'PLAYING', remainingSeconds: 30, formattedTime: '00:30' }, null);
    expect(card.dataset.timerState).toBe('warn');
    expect(fill.style.background).toBe('rgb(239, 68, 68)');

    // 10s -> critical + red gauge bar
    hud.render({ ...baseSnap, phase: 'PLAYING', remainingSeconds: 10, formattedTime: '00:10' }, null);
    expect(card.dataset.timerState).toBe('critical');
    expect(fill.style.background).toBe('rgb(239, 68, 68)');

    // ENDED -> back to normal (no persistent shake/flash)
    hud.render({ ...baseSnap, phase: 'ENDED', remainingSeconds: 0, formattedTime: '00:00' }, null);
    expect(card.dataset.timerState).toBe('normal');

    hud.dispose();
    host.remove();
  });

  it('KitchenCampaignHud activates warn at 30s and critical at 10s with red gauge bar', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const hud = new KitchenCampaignHud(host, { onStart: vi.fn(), onPause: vi.fn() });

    const card = host.querySelector('.kch-timer-card') as HTMLElement;
    const fill = host.querySelector('.kch-timer-fill') as HTMLElement;

    // Normal (> 30s)
    hud.render(makeCampaignRound({ remainingSeconds: 90, formattedTime: '01:30' }), [], '');
    expect(card.dataset.timerState ?? 'normal').toBe('normal');
    expect(fill.style.background).toBe('rgb(34, 197, 94)');

    // Preparation phase (even with low remainingSeconds) stays normal
    hud.render(
      makeCampaignRound({ remainingSeconds: 20, formattedTime: '00:20', isPreparing: true }),
      [],
      ''
    );
    expect(card.dataset.timerState ?? 'normal').toBe('normal');

    // Exactly 30s playing -> warn + red gauge bar
    hud.render(makeCampaignRound({ remainingSeconds: 30, formattedTime: '00:30' }), [], '');
    expect(card.dataset.timerState).toBe('warn');
    expect(fill.style.background).toBe('rgb(239, 68, 68)');

    // 10s playing -> critical + red gauge bar
    hud.render(makeCampaignRound({ remainingSeconds: 10, formattedTime: '00:10' }), [], '');
    expect(card.dataset.timerState).toBe('critical');
    expect(fill.style.background).toBe('rgb(239, 68, 68)');

    // Round ended -> returns to normal
    hud.render(makeCampaignRound({ phase: 'ENDED', remainingSeconds: 0, formattedTime: '00:00' }), [], '');
    expect(card.dataset.timerState).toBe('normal');

    hud.dispose();
    host.remove();
  });
});
