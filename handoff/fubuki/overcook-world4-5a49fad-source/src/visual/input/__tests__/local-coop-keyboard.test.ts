// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readCampaignLaunchOptions, withCampaignLaunchOptions } from '../../campaign/CoopLaunchOptions';
import { KeyboardInput } from '../KeyboardInput';
import { LocalCoopInputRouter, parseLocalCoopConfig } from '../LocalCoopInputRouter';

function key(code: string, type: 'keydown' | 'keyup' = 'keydown'): void {
  window.dispatchEvent(new window.KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
}

function press(code: string): void {
  key(code, 'keydown');
  key(code, 'keyup');
}

function makeKeysRouter(playerCount: 2 | 3 | 4 = 2): {
  p1: KeyboardInput;
  p2: KeyboardInput;
  router: LocalCoopInputRouter;
  dispose: () => void;
} {
  const p1 = new KeyboardInput(window, 'player1');
  const p2 = new KeyboardInput(window, 'player2');
  const router = new LocalCoopInputRouter('keyboard_keyboard', p1, null, playerCount, p2);
  return {
    p1,
    p2,
    router,
    dispose: () => {
      router.dispose();
      p1.dispose();
      p2.dispose();
    }
  };
}

describe('local co-op keyboard split (`coop=keys`)', () => {
  it('parses `coop=keys` as the keyboard_keyboard layout', () => {
    expect(parseLocalCoopConfig('?players=2&coop=keys')).toEqual({
      layout: 'keyboard_keyboard',
      players: 2
    });
    expect(parseLocalCoopConfig('?players=3&coop=keys')).toEqual({
      layout: 'keyboard_keyboard',
      players: 3
    });
    expect(parseLocalCoopConfig('?players=2&coop=pads')).toEqual({ layout: 'pad_pad', players: 2 });
    expect(parseLocalCoopConfig('?players=2')).toEqual({ layout: 'keyboard_pad', players: 2 });
    expect(parseLocalCoopConfig('?players=5&coop=keys')).toBeNull();
    expect(parseLocalCoopConfig('')).toBeNull();
  });

  it('round-trips the keyboard_keyboard layout through launch options', () => {
    const href = withCampaignLaunchOptions('/fixtures/web/story-1-6/', {
      quality: 'low',
      playerMode: 'coop',
      inputLayout: 'keyboard_keyboard'
    });
    expect(href).toContain('players=2');
    expect(href).toContain('coop=keys');
    const query = href.slice(href.indexOf('?'));
    const parsed = readCampaignLaunchOptions(query);
    expect(parsed.playerMode).toBe('coop');
    expect(parsed.inputLayout).toBe('keyboard_keyboard');
  });

  it('splits movement: WASD drives P1 only, arrows drive P2 only', () => {
    const { router, dispose } = makeKeysRouter();
    try {
      key('KeyD', 'keydown');
      router.poll();
      let frame = router.takeFrame();
      expect(frame.players[0].moveX).toBe(1);
      expect(frame.players[1].moveX).toBe(0);
      key('KeyD', 'keyup');

      key('ArrowLeft', 'keydown');
      router.poll();
      frame = router.takeFrame();
      expect(frame.players[0].moveX).toBe(0);
      expect(frame.players[1].moveX).toBe(-1);
      key('ArrowLeft', 'keyup');

      // Both at once: each chef reads only its own keys.
      key('KeyA', 'keydown');
      key('ArrowRight', 'keydown');
      router.poll();
      frame = router.takeFrame();
      expect(frame.players[0].moveX).toBe(-1);
      expect(frame.players[1].moveX).toBe(1);
      key('KeyA', 'keyup');
      key('ArrowRight', 'keyup');
    } finally {
      dispose();
    }
  });

  it('splits commands: Space/C/Shift-Left drive P1, Enter/Period/Shift-Right drive P2', () => {
    const { router, dispose } = makeKeysRouter();
    try {
      press('Space');
      router.poll();
      let frame = router.takeFrame();
      expect(frame.players[0].commands).toContain('interact_pickup_putdown');
      expect(frame.players[1].commands).toEqual([]);

      press('Enter');
      router.poll();
      frame = router.takeFrame();
      expect(frame.players[0].commands).toEqual([]);
      expect(frame.players[1].commands).toContain('interact_pickup_putdown');

      press('KeyC');
      router.poll();
      frame = router.takeFrame();
      expect(frame.players[0].commands).toContain('chop');
      expect(frame.players[1].commands).toEqual([]);

      press('Period');
      router.poll();
      frame = router.takeFrame();
      expect(frame.players[0].commands).toEqual([]);
      expect(frame.players[1].commands).toContain('chop');

      press('ShiftLeft');
      router.poll();
      frame = router.takeFrame();
      expect(frame.players[0].commands).toContain('dash');
      expect(frame.players[1].commands).toEqual([]);

      press('ShiftRight');
      router.poll();
      frame = router.takeFrame();
      expect(frame.players[0].commands).toEqual([]);
      expect(frame.players[1].commands).toContain('dash');
    } finally {
      dispose();
    }
  });

  it('keeps pause global on P1 (P key) and labels P2 as the arrow-keys keyboard', () => {
    const { router, dispose } = makeKeysRouter();
    try {
      press('KeyP');
      router.poll();
      const frame = router.takeFrame();
      expect(frame.pauseRequested).toBe(true);

      const status = router.getSlotStatus();
      expect(status[0]).toMatchObject({ slot: 'P1', label: '키보드', connected: true });
      expect(status[1]).toMatchObject({ slot: 'P2', label: '키보드(방향키)', connected: true });
    } finally {
      dispose();
    }
  });
});
