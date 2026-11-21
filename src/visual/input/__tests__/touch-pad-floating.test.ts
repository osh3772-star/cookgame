// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { TouchPadOverlay } from '../TouchPadOverlay';

/** jsdom has no layout: stub the rect the floating math reads (the stick slot). */
function stubRect(el: Element, rect: { left: number; top: number; width: number; height: number }): void {
  const full = {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({})
  };
  Object.defineProperty(el, 'getBoundingClientRect', { value: () => full, configurable: true });
}

function pointer(el: Element, type: string, x: number, y: number, pointerId: number): void {
  const ev = new window.MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'pointerId', { value: pointerId });
  Object.defineProperty(ev, 'clientX', { value: x });
  Object.defineProperty(ev, 'clientY', { value: y });
  el.dispatchEvent(ev);
}

/** Axes can carry -0 (from the -Y flip); compare numerically instead of by identity. */
function expectAxes(pad: TouchPadOverlay, x: number, y: number): void {
  const [ax, ay] = pad.getMoveAxes();
  expect(ax).toBeCloseTo(x);
  expect(ay).toBeCloseTo(y);
}

function makePad(): { pad: TouchPadOverlay; container: HTMLDivElement } {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const pad = new TouchPadOverlay(container);
  return { pad, container };
}

describe('floating touch stick', () => {
  it('summons the stick base to a touch anywhere in the left catch area and resets on release', () => {
    const { pad, container } = makePad();
    const slot = container.querySelector('.tp-stick-slot') as HTMLElement;
    const hit = container.querySelector('.tp-stick-hit') as HTMLElement;
    const stick = container.querySelector('.tp-stick') as HTMLElement;
    stubRect(slot, { left: 12, top: 600, width: 132, height: 132 });

    pointer(hit, 'pointerdown', 200, 600, 7);
    expect(pad.isStickFloating()).toBe(true);
    expect(stick.classList.contains('tp-stick--floating')).toBe(true);
    // Base centred on the touch point: 200-66 / 600-66.
    expect(stick.style.left).toBe('134px');
    expect(stick.style.top).toBe('534px');
    expectAxes(pad, 0, 0);

    // Drag half the knob travel to the right: maxRadius = 132/2 - 22 = 44.
    pointer(hit, 'pointermove', 222, 600, 7);
    expect(pad.getMoveAxes()[0]).toBeCloseTo(0.5);
    expect(pad.getMoveAxes()[1]).toBeCloseTo(0);

    pointer(hit, 'pointerup', 222, 600, 7);
    expect(pad.isStickFloating()).toBe(false);
    expect(stick.classList.contains('tp-stick--floating')).toBe(false);
    expect(stick.style.left).toBe('');
    expect(stick.style.top).toBe('');
    expectAxes(pad, 0, 0);
    pad.dispose();
  });

  it('a second finger never steals or re-bases the floating stick', () => {
    const { pad, container } = makePad();
    const slot = container.querySelector('.tp-stick-slot') as HTMLElement;
    const hit = container.querySelector('.tp-stick-hit') as HTMLElement;
    const stick = container.querySelector('.tp-stick') as HTMLElement;
    stubRect(slot, { left: 12, top: 600, width: 132, height: 132 });

    pointer(hit, 'pointerdown', 200, 600, 1);
    pointer(hit, 'pointerdown', 320, 640, 2);
    expect(stick.style.left).toBe('134px');
    pointer(hit, 'pointermove', 344, 640, 2);
    expectAxes(pad, 0, 0);
    pointer(hit, 'pointerup', 344, 640, 2);
    expect(pad.isStickFloating()).toBe(true);
    pointer(hit, 'pointerup', 200, 600, 1);
    expect(pad.isStickFloating()).toBe(false);
    pad.dispose();
  });

  it('window blur flushes a floating stick (V11)', () => {
    const { pad, container } = makePad();
    const slot = container.querySelector('.tp-stick-slot') as HTMLElement;
    const hit = container.querySelector('.tp-stick-hit') as HTMLElement;
    stubRect(slot, { left: 12, top: 600, width: 132, height: 132 });

    pointer(hit, 'pointerdown', 200, 600, 3);
    pointer(hit, 'pointermove', 244, 600, 3);
    expect(pad.getMoveAxes()[0]).toBeCloseTo(1);
    window.dispatchEvent(new window.Event('blur'));
    expect(pad.isStickFloating()).toBe(false);
    expectAxes(pad, 0, 0);
    pad.dispose();
  });

  it('portrait mode clamps the floating base inside the dock band catch area', () => {
    const { pad, container } = makePad();
    pad.setPortraitLayout(true);
    const slot = container.querySelector('.tp-stick-slot') as HTMLElement;
    const hit = container.querySelector('.tp-stick-hit') as HTMLElement;
    const stick = container.querySelector('.tp-stick') as HTMLElement;
    // Band: 390 wide, y 600..860. Catch area: left 52% -> right edge at 203.
    stubRect(pad.rootEl, { left: 0, top: 600, width: 390, height: 260 });
    stubRect(hit, { left: 0, top: 600, width: 203, height: 260 });
    stubRect(slot, { left: 16, top: 664, width: 120, height: 120 });

    // Touch near the band's top-right corner of the catch area: centre clamps to
    // x <= 203-60 = 143, y >= 600+60 = 660.
    pointer(hit, 'pointerdown', 190, 610, 5);
    expect(pad.isStickFloating()).toBe(true);
    expect(stick.style.left).toBe('83px');
    expect(stick.style.top).toBe('600px');
    expectAxes(pad, 0, 0);
    pointer(hit, 'pointerup', 190, 610, 5);
    expect(pad.isStickFloating()).toBe(false);
    pad.dispose();
  });

  it('action buttons still queue commands and never float the stick', () => {
    const { pad, container } = makePad();
    const pickup = [...container.querySelectorAll<HTMLButtonElement>('.tp-btn')].find(
      (b) => b.textContent === '집기 / 놓기'
    ) as HTMLButtonElement;
    pointer(pickup, 'pointerdown', 700, 700, 9);
    expect(pad.isStickFloating()).toBe(false);
    expect(pad.drainCommands()).toEqual(['interact_pickup_putdown']);
    pad.dispose();
  });

  it('touching the parked stick itself keeps the classic fixed-base behaviour', () => {
    const { pad, container } = makePad();
    const stick = container.querySelector('.tp-stick') as HTMLElement;
    stubRect(stick, { left: 12, top: 600, width: 132, height: 132 });
    pointer(stick, 'pointerdown', 78, 666, 4);
    expect(pad.isStickFloating()).toBe(false);
    expect(stick.classList.contains('tp-stick--active')).toBe(true);
    pointer(stick, 'pointermove', 100, 666, 4);
    expect(pad.getMoveAxes()[0]).toBeCloseTo(0.5);
    pointer(stick, 'pointerup', 100, 666, 4);
    expectAxes(pad, 0, 0);
    pad.dispose();
  });
});
