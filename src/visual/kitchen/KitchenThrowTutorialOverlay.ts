import { createIngredientIconElement } from '../frontend/ingredient-icon-atlas';

export interface KitchenThrowTutorialCallbacks {
  readonly onStart: () => void;
  readonly onCancel: () => void;
}

const tutorialStyles = `
  #kitchen-throw-tutorial {
    position: fixed;
    inset: 0;
    z-index: 90;
    display: none;
    overflow: auto;
    overscroll-behavior: contain;
    box-sizing: border-box;
    padding: 12px;
    padding:
      max(12px, env(safe-area-inset-top))
      max(12px, env(safe-area-inset-right))
      max(12px, env(safe-area-inset-bottom))
      max(12px, env(safe-area-inset-left));
    background: rgba(11, 9, 7, 0.76);
    color: #fff7e2;
    font-family: "Malgun Gothic", system-ui, sans-serif;
    pointer-events: auto;
  }

  #kitchen-throw-tutorial .throw-card {
    width: min(100%, 560px);
    flex: none;
    margin: auto;
    border-radius: 18px;
    background-color: #23392d;
    background-repeat: no-repeat;
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.6);

    /* 1645x956 artwork, visible rect (64, 88)-(1582, 866). */
    background-image: url('/assets/frontend/recipe-chalkboard.png');
    background-size: 108.3663% 122.8792%;
    background-position: 50.3937% 49.4382%;
  }

  #kitchen-throw-tutorial .throw-content {
    display: grid;
    min-width: 0;
    gap: 10px;
    padding: clamp(28px, 8vw, 46px) 9%;
    text-align: center;
  }

  #kitchen-throw-tutorial .throw-heading {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: center;
    text-align: left;
  }

  #kitchen-throw-tutorial-title {
    margin: 0;
    color: inherit;
    font-size: clamp(1.2rem, 5.6vw, 1.85rem);
    line-height: 1.2;
    font-weight: 900;
    word-break: keep-all;
  }

  #kitchen-throw-tutorial .throw-badge {
    position: relative;
    width: clamp(80px, 25vw, 118px);
    aspect-ratio: 1251 / 697;
    color: #42301e;
    background: url('/assets/frontend/recipe-new-paper.png') no-repeat;

    /* 1610x977 artwork, visible rect [182, 128, 1251, 697]. */
    background-size: 128.6970% 140.1722%;
    background-position: 50.6964% 45.7143%;
  }

  #kitchen-throw-tutorial .throw-badge span {
    position: absolute;
    inset: 30.42% 13.83% 29.41% 11.83%;
    display: grid;
    place-items: center;
    font-size: clamp(0.65rem, 3vw, 0.9rem);
    font-weight: 900;
    line-height: 1;
    white-space: nowrap;
  }

  #kitchen-throw-tutorial .throw-diagram {
    justify-self: center;
    max-width: 100%;
    height: auto;
  }

  #kitchen-throw-tutorial-description {
    display: grid;
    gap: 4px;
    font-size: 0.9rem;
    line-height: 1.5;
    word-break: keep-all;
  }

  #kitchen-throw-tutorial .throw-warning {
    color: #ffdaa0;
    font-weight: 700;
  }

  #kitchen-throw-tutorial .throw-sprite {
    filter: drop-shadow(0 1px 1px rgba(12, 8, 5, 0.68));
  }

  #kitchen-throw-tutorial .throw-warning .throw-sprite {
    display: inline-block;
    margin-inline-end: 5px;
    vertical-align: middle;
  }

  #kitchen-throw-tutorial .throw-controls {
    margin: 0;
    color: #fde5a9;
    font-size: 0.8rem;
    font-weight: 700;
    line-height: 1.5;
    word-break: keep-all;
  }

  #kitchen-throw-tutorial .throw-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: min(100%, 430px);
    gap: 8px;
    justify-self: center;
  }

  #kitchen-throw-tutorial .throw-button {
    appearance: none;
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 44px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #fff8e6;
    font: inherit;
    font-size: 0.9rem;
    font-weight: 900;
    text-shadow: 0 2px 2px #123247;
    cursor: pointer;
  }

  #kitchen-throw-tutorial .throw-button:focus-visible {
    outline: 3px solid #ffe7ae;
    outline-offset: 2px;
  }

  #kitchen-throw-tutorial .throw-button::before,
  #kitchen-throw-tutorial .throw-button span {
    grid-area: 1 / 1;
  }

  #kitchen-throw-tutorial .throw-button span {
    position: relative;
    max-width: 82%;
    word-break: keep-all;
  }

  #kitchen-throw-tutorial .throw-button::before {
    content: '';
    width: 100%;
    aspect-ratio: 4.8 / 1;
    background-repeat: no-repeat;

    /* 2172x724 artwork, sourceRect [56, 170, 2061, 383]. */
    background-image: url('/assets/frontend/ui-tab-default.png');
    background-size: 105.3857% 189.0339%;
    background-position: 50.4505% 49.8534%;
  }

  #kitchen-throw-tutorial .throw-button:is(:hover, :focus)::before {
    /* sourceRect [60, 146, 2053, 431]. */
    background-image: url('/assets/frontend/ui-tab-focused.png');
    background-size: 105.7964% 167.9814%;
    background-position: 50.4202% 49.8294%;
  }

  #kitchen-throw-tutorial .throw-button:active::before {
    /* sourceRect [58, 146, 2058, 432]. */
    background-image: url('/assets/frontend/ui-tab-pressed.png');
    background-size: 105.5394% 167.5926%;
    background-position: 50.8772% 50%;
  }
`;

export class KitchenThrowTutorialOverlay {
  private readonly backdrop: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private readonly cancelButton: HTMLButtonElement;
  private readonly buttons: readonly HTMLButtonElement[];
  private visible = false;
  private disposed = false;
  private previousFocus: HTMLElement | null = null;

  private readonly stopPropagation = (event: Event): void => {
    event.stopPropagation();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    event.stopPropagation();
    if (!this.visible || this.disposed) return;
    const key = event.key || event.code;
    if (key === 'Tab') {
      event.preventDefault();
      if (event.repeat) return;
      const activeIndex = this.buttons.indexOf(document.activeElement as HTMLButtonElement);
      const currentIndex = activeIndex >= 0 ? activeIndex : event.shiftKey ? 0 : this.buttons.length - 1;
      const direction = event.shiftKey ? -1 : 1;
      const nextIndex = (currentIndex + direction + this.buttons.length) % this.buttons.length;
      this.buttons[nextIndex].focus();
    } else if (key === 'Enter' || key === 'NumpadEnter' || key === ' ' || key === 'Space') {
      event.preventDefault();
      if (event.repeat) return;
      if (document.activeElement === this.cancelButton) this.cancel();
      else this.start();
    } else if (key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) this.cancel();
    }
  };

  constructor(container: HTMLElement, private readonly callbacks: KitchenThrowTutorialCallbacks) {
    this.backdrop = document.createElement('div');
    this.backdrop.id = 'kitchen-throw-tutorial';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-labelledby', 'kitchen-throw-tutorial-title');
    this.backdrop.setAttribute('aria-describedby', 'kitchen-throw-tutorial-description');
    const style = document.createElement('style');
    style.textContent = tutorialStyles;
    const card = document.createElement('div');
    card.className = 'throw-card';
    const content = document.createElement('div');
    content.className = 'throw-content';

    const heading = document.createElement('header');
    heading.className = 'throw-heading';

    const title = document.createElement('h2');
    title.id = 'kitchen-throw-tutorial-title';
    title.textContent = '재료 던지기';
    const badge = document.createElement('div');
    badge.className = 'throw-badge';
    const badgeLabel = document.createElement('span');
    badgeLabel.textContent = '새 조작';
    badge.appendChild(badgeLabel);
    heading.append(title, badge);

    const diagram = this.createDiagram();

    const description = document.createElement('div');
    description.id = 'kitchen-throw-tutorial-description';
    const instruction = document.createElement('div');
    instruction.textContent = '건너편 도마나 빈손인 요리사에게 재료를 던져 보내세요.';
    const warning = document.createElement('div');
    warning.textContent = '접시와 냄비는 던질 수 없어요.';
    warning.className = 'throw-warning';
    const plateIcon = createIngredientIconElement('plate', 20, 'throw-sprite');
    if (plateIcon) {
      plateIcon.setAttribute('aria-hidden', 'true');
      warning.prepend(plateIcon);
    }
    description.append(instruction, warning);

    const controls = document.createElement('p');
    controls.textContent = '키보드 Q/T · 패드 Y · 화면 던지기 버튼';
    controls.className = 'throw-controls';

    this.startButton = this.createButton('요리 시작', () => this.start());
    this.cancelButton = this.createButton('돌아가기', () => this.cancel());
    this.buttons = [this.startButton, this.cancelButton];
    const actions = document.createElement('div');
    actions.className = 'throw-actions';
    actions.append(...this.buttons);
    content.append(heading, diagram, description, controls, actions);
    card.appendChild(content);
    this.backdrop.append(style, card);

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
    this.backdrop.scrollTop = 0;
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

  private createButton(text: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'throw-button';
    const label = document.createElement('span');
    label.textContent = text;
    button.appendChild(label);
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick();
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
    svg.classList.add('throw-diagram');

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

    const sprite = (token: string, x: number, y: number, size: number): SVGForeignObjectElement | null => {
      const icon = createIngredientIconElement(token, size, 'throw-sprite');
      if (!icon) return null;

      // Leave room for the icon's shadow within the SVG viewport.
      const tile = document.createElementNS(namespace, 'foreignObject');
      tile.setAttribute('x', String(x));
      tile.setAttribute('y', String(y));
      tile.setAttribute('width', String(size + 3));
      tile.setAttribute('height', String(size + 3));
      tile.setAttribute('aria-hidden', 'true');
      tile.append(icon);
      return tile;
    };

    svg.append(raft('20'), raft('224'), water, arc, ingredient, chef('58'), chef('262'));
    const airborne = sprite('lettuce_whole', 146, 10, 28);
    if (airborne) {
      ingredient.setAttribute('display', 'none');
      svg.append(airborne);
    }
    const tomato = sprite('tomato_whole', 68, 51, 23);
    const board = sprite('board', 229, 50, 25);
    if (tomato) svg.append(tomato);
    if (board) svg.append(board);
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
