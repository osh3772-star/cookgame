export interface KitchenThrowTutorialCallbacks {
  readonly onStart: () => void;
  readonly onCancel: () => void;
}

export class KitchenThrowTutorialOverlay {
  private readonly backdrop: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private readonly buttons: readonly HTMLButtonElement[];
  private visible = false;
  private disposed = false;
  private previousFocus: HTMLElement | null = null;

  private readonly stopPropagation = (event: Event): void => {
    event.stopPropagation();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    event.stopPropagation();
    if (!this.visible || this.disposed || event.repeat) return;
    if (event.code === 'Tab') {
      event.preventDefault();
      const activeIndex = this.buttons.indexOf(document.activeElement as HTMLButtonElement);
      const currentIndex = activeIndex >= 0 ? activeIndex : 0;
      const direction = event.shiftKey ? -1 : 1;
      const nextIndex = (currentIndex + direction + this.buttons.length) % this.buttons.length;
      this.buttons[nextIndex].focus({ preventScroll: true });
    } else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      this.start();
    } else if (event.code === 'Escape') {
      event.preventDefault();
      this.cancel();
    }
  };

  constructor(container: HTMLElement, private readonly callbacks: KitchenThrowTutorialCallbacks) {
    this.backdrop = document.createElement('div');
    this.backdrop.id = 'kitchen-throw-tutorial';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-labelledby', 'kitchen-throw-tutorial-title');
    this.backdrop.setAttribute('aria-describedby', 'kitchen-throw-tutorial-description');
    this.backdrop.style.cssText =
      'position: fixed; inset: 0; z-index: 90; display: none; align-items: center; justify-content: center; padding: 18px; box-sizing: border-box; background: rgba(2, 6, 23, 0.72); font-family: "Segoe UI", system-ui, -apple-system, sans-serif; pointer-events: auto;';

    const card = document.createElement('div');
    card.style.cssText =
      'width: min(100%, 430px); max-height: calc(100vh - 36px); overflow-y: auto; padding: 22px 24px; box-sizing: border-box; border: 1px solid rgba(148, 163, 184, 0.55); border-radius: 16px; background: rgba(15, 23, 42, 0.97); color: #f8fafc; box-shadow: 0 18px 48px rgba(0, 0, 0, 0.62); display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center;';

    const title = document.createElement('h2');
    title.id = 'kitchen-throw-tutorial-title';
    title.textContent = '재료 던지기';
    title.style.cssText = 'margin: 0; font-size: 24px; font-weight: 900;';

    const diagram = this.createDiagram();

    const description = document.createElement('div');
    description.id = 'kitchen-throw-tutorial-description';
    description.style.cssText = 'display: flex; flex-direction: column; gap: 6px; font-size: 14px; line-height: 1.5;';
    const instruction = document.createElement('div');
    instruction.textContent = '건너편 도마나 빈손인 요리사에게 재료를 던져 보내세요.';
    const warning = document.createElement('div');
    warning.textContent = '접시와 냄비는 던질 수 없어요.';
    warning.style.cssText = 'color: #fca5a5; font-weight: 700;';
    description.append(instruction, warning);

    const controls = document.createElement('div');
    controls.textContent = '키보드 Q/T · 패드 Y · 화면 던지기 버튼';
    controls.style.cssText =
      'padding: 7px 10px; border-radius: 8px; background: rgba(30, 58, 95, 0.9); color: #bfdbfe; font-size: 12px; font-weight: 700;';

    this.startButton = this.createButton('요리 시작', '#16a34a', callbacks.onStart);
    const cancelButton = this.createButton('돌아가기', '#334155', callbacks.onCancel);
    this.buttons = [this.startButton, cancelButton];
    card.append(title, diagram, description, controls, ...this.buttons);
    this.backdrop.appendChild(card);

    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdrop.addEventListener(type, this.stopPropagation);
    }
    this.backdrop.addEventListener('keydown', this.onKeyDown);
    container.appendChild(this.backdrop);
  }

  public show(): void {
    if (this.disposed) return;
    if (!this.visible) {
      const activeElement = document.activeElement;
      this.previousFocus = activeElement instanceof HTMLElement ? activeElement : null;
    }
    this.backdrop.style.display = 'flex';
    this.visible = true;
    this.startButton.focus({ preventScroll: true });
  }

  public hide(): void {
    if (this.disposed) return;
    this.backdrop.style.display = 'none';
    this.visible = false;
    this.restoreFocus();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public start(): void {
    if (this.visible && !this.disposed) this.callbacks.onStart();
  }

  public cancel(): void {
    if (this.visible && !this.disposed) this.callbacks.onCancel();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.hide();
    this.disposed = true;
    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdrop.removeEventListener(type, this.stopPropagation);
    }
    this.backdrop.removeEventListener('keydown', this.onKeyDown);
    this.backdrop.remove();
  }

  private createButton(text: string, background: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.style.cssText =
      `min-width: 150px; padding: 10px 18px; border: 1px solid rgba(148, 163, 184, 0.55); border-radius: 9px; background: ${background}; color: #f8fafc; font-size: 14px; font-weight: 800; cursor: pointer; outline: 2px solid transparent; outline-offset: 3px;`;
    button.addEventListener('focus', () => {
      button.style.outlineColor = '#facc15';
    });
    button.addEventListener('blur', () => {
      button.style.outlineColor = 'transparent';
    });
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (this.visible && !this.disposed) onClick();
    });
    return button;
  }

  private createDiagram(): SVGSVGElement {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('viewBox', '0 0 320 100');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '두 뗏목 사이로 재료를 던지는 모습');
    svg.setAttribute('width', '320');
    svg.setAttribute('height', '100');
    svg.style.cssText = 'max-width: 100%; height: auto;';

    const raft = (x: string): SVGRectElement => {
      const element = document.createElementNS(namespace, 'rect');
      element.setAttribute('x', x);
      element.setAttribute('y', '48');
      element.setAttribute('width', '76');
      element.setAttribute('height', '34');
      element.setAttribute('rx', '9');
      element.setAttribute('fill', '#78350f');
      element.setAttribute('stroke', '#fbbf24');
      element.setAttribute('stroke-width', '2');
      return element;
    };
    const water = document.createElementNS(namespace, 'path');
    water.setAttribute('d', 'M0 86 Q24 77 48 86 T96 86 T144 86 T192 86 T240 86 T288 86 T336 86');
    water.setAttribute('fill', 'none');
    water.setAttribute('stroke', '#38bdf8');
    water.setAttribute('stroke-width', '3');

    const arc = document.createElementNS(namespace, 'path');
    arc.setAttribute('d', 'M72 48 Q160 -2 248 48');
    arc.setAttribute('fill', 'none');
    arc.setAttribute('stroke', '#fde68a');
    arc.setAttribute('stroke-width', '3');
    arc.setAttribute('stroke-dasharray', '7 6');

    const ingredient = document.createElementNS(namespace, 'rect');
    ingredient.setAttribute('x', '153');
    ingredient.setAttribute('y', '19');
    ingredient.setAttribute('width', '14');
    ingredient.setAttribute('height', '14');
    ingredient.setAttribute('rx', '4');
    ingredient.setAttribute('fill', '#facc15');
    ingredient.setAttribute('stroke', '#fff7ed');
    ingredient.setAttribute('stroke-width', '2');

    const chef = (cx: string): SVGCircleElement => {
      const element = document.createElementNS(namespace, 'circle');
      element.setAttribute('cx', cx);
      element.setAttribute('cy', '43');
      element.setAttribute('r', '8');
      element.setAttribute('fill', '#bfdbfe');
      element.setAttribute('stroke', '#1e3a8a');
      element.setAttribute('stroke-width', '2');
      return element;
    };

    svg.append(raft('20'), raft('224'), water, arc, ingredient, chef('58'), chef('262'));
    return svg;
  }

  private restoreFocus(): void {
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement && this.backdrop.contains(activeElement)) {
      activeElement.blur();
    }
    if (this.previousFocus && document.contains(this.previousFocus)) {
      this.previousFocus.focus({ preventScroll: true });
    }
    this.previousFocus = null;
  }
}
