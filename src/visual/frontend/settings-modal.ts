//오버쿡드 2 프론트엔드 설정 모달
//results-paper.png(따뜻한 종이 설정 카드 바탕) + loading-title-ribbon.png('설정') 상단 리본.
//값 변경 시 saveFrontendPrefs + options.onChange를 즉시 호출한다.

import type { FrontendCoopLayout, FrontendPrefs, FrontendQuality } from './frontend-prefs';
import { saveFrontendPrefs } from './frontend-prefs';
import './settings-modal.css';

export interface SettingsModalOptions {
  readonly prefs: FrontendPrefs;
  readonly onChange: (next: FrontendPrefs) => void;
  readonly onClose: () => void;
}

type PlayerCount = 1 | 2 | 3 | 4;

interface CoopOption {
  readonly value: FrontendCoopLayout;
  readonly label: string;
}

const COOP_OPTIONS: readonly CoopOption[] = [
  { value: 'keyboard_pad', label: '키보드 + 패드' },
  { value: 'pad_pad', label: '패드 + 패드' },
  { value: 'keyboard_keyboard', label: '키보드 분할' }
];

const QUALITY_OPTIONS: readonly { readonly value: FrontendQuality; readonly label: string }[] = [
  { value: 'low', label: '저사양(권장)' },
  { value: 'high', label: '고사양' }
];

function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0.25;
  return Math.min(1, Math.max(0, value));
}

function createCheckbox(
  label: string,
  checked: boolean,
  onChange: (next: boolean) => void
): HTMLElement {
  const wrapper = document.createElement('label');
  wrapper.className = 'st-settings__checkbox';

  const control = document.createElement('input');
  control.type = 'checkbox';
  control.className = 'st-settings__checkbox-input';
  control.checked = checked;
  control.setAttribute('aria-label', label);
  control.addEventListener('change', () => onChange(control.checked));

  const text = document.createElement('span');
  text.className = 'st-settings__checkbox-text';
  text.textContent = label;

  wrapper.append(control, text);
  return wrapper;
}

function createSlider(
  label: string,
  initialVolume: number,
  onChange: (next: number) => void
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'st-settings__slider';

  const topRow = document.createElement('div');
  topRow.className = 'st-settings__slider-top';

  const labelEl = document.createElement('span');
  labelEl.className = 'st-settings__slider-label';
  labelEl.textContent = label;

  const pct = Math.round(clampRatio(initialVolume) * 100);
  const valueEl = document.createElement('span');
  valueEl.className = 'st-settings__slider-value';
  valueEl.textContent = `${pct}%`;
  topRow.append(labelEl, valueEl);

  const control = document.createElement('input');
  control.type = 'range';
  control.className = 'st-settings__slider-input';
  control.min = '0';
  control.max = '100';
  control.step = '1';
  control.value = String(pct);
  control.setAttribute('aria-label', label);

  control.addEventListener('input', () => {
    const rawPct = Number(control.value);
    const ratio = Number.isFinite(rawPct) ? clampRatio(rawPct / 100) : clampRatio(initialVolume);
    const nextRatio = Math.round(ratio * 100) / 100;
    valueEl.textContent = `${Math.round(nextRatio * 100)}%`;
    onChange(nextRatio);
  });

  wrapper.append(topRow, control);
  return wrapper;
}

function syncRadioGroupChecked(group: HTMLElement, selectedInput: HTMLInputElement): void {
  for (const item of group.querySelectorAll<HTMLElement>('.st-settings__radio-item')) {
    const input = item.querySelector<HTMLInputElement>('.st-settings__radio-input');
    item.dataset.checked = String(input === selectedInput);
  }
}

export function openSettingsModal(
  host: HTMLElement,
  options: SettingsModalOptions
): { close: () => void } {
  let currentPrefs: FrontendPrefs = { ...options.prefs };
  let closed = false;
  const previousFocus =
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;

  const applyUpdate = (patch: Partial<FrontendPrefs>): void => {
    if (closed) return;
    currentPrefs = saveFrontendPrefs({ ...currentPrefs, ...patch });
    options.onChange(currentPrefs);
  };

  const backdrop = document.createElement('div');
  backdrop.className = 'st-settings__backdrop';
  backdrop.tabIndex = -1;

  const screen = document.createElement('section');
  screen.className = 'st-settings';
  screen.setAttribute('role', 'dialog');
  screen.setAttribute('aria-modal', 'true');
  screen.setAttribute('aria-labelledby', 'st-settings__title');

  // Header ribbon
  const header = document.createElement('header');
  header.className = 'st-settings__header';
  const ribbon = document.createElement('div');
  ribbon.className = 'st-settings__ribbon';
  const title = document.createElement('h1');
  title.className = 'st-settings__title';
  title.id = 'st-settings__title';
  title.textContent = '설정';
  ribbon.appendChild(title);
  header.appendChild(ribbon);

  const body = document.createElement('div');
  body.className = 'st-settings__body';
  body.setAttribute('tabindex', '-1');

  // 1. Quality row
  const qualityRow = document.createElement('div');
  qualityRow.className = 'st-settings__row st-settings__quality-row';
  const qualityLabel = document.createElement('span');
  qualityLabel.className = 'st-settings__row-label';
  qualityLabel.textContent = '그래픽 품질';
  const qualityGroup = document.createElement('div');
  qualityGroup.className = 'st-settings__radio-group';
  qualityGroup.setAttribute('role', 'radiogroup');
  qualityGroup.setAttribute('aria-label', '그래픽 품질');

  for (const option of QUALITY_OPTIONS) {
    const item = document.createElement('label');
    item.className = 'st-settings__radio-item';
    item.dataset.checked = String(option.value === currentPrefs.quality);

    const input = document.createElement('input');
    input.type = 'radio';
    input.className = 'st-settings__radio-input';
    input.name = 'st-settings__quality';
    input.value = option.value;
    input.checked = option.value === currentPrefs.quality;
    input.setAttribute('aria-label', option.label);
    input.addEventListener('change', () => {
      if (!input.checked) return;
      syncRadioGroupChecked(qualityGroup, input);
      applyUpdate({ quality: option.value });
    });

    const text = document.createElement('span');
    text.className = 'st-settings__radio-text';
    text.textContent = option.label;
    item.append(input, text);
    qualityGroup.appendChild(item);
  }
  qualityRow.append(qualityLabel, qualityGroup);
  body.appendChild(qualityRow);

  // 2. Coop row controls prepared so Players row toggles them live
  const coopRow = document.createElement('div');
  coopRow.className = 'st-settings__row';
  const coopLabel = document.createElement('span');
  coopLabel.className = 'st-settings__row-label';
  coopLabel.textContent = '협동 입력 방식';
  const coopHint = document.createElement('p');
  coopHint.className = 'st-settings__row-hint';
  const coopGroup = document.createElement('div');
  coopGroup.className = 'st-settings__radio-group';
  coopGroup.setAttribute('role', 'radiogroup');
  coopGroup.setAttribute('aria-label', '협동 입력 방식');

  const coopControls: Array<{ item: HTMLElement; input: HTMLInputElement }> = [];
  for (const option of COOP_OPTIONS) {
    const item = document.createElement('label');
    item.className = 'st-settings__radio-item';
    item.dataset.checked = String(option.value === currentPrefs.coop);

    const input = document.createElement('input');
    input.type = 'radio';
    input.className = 'st-settings__radio-input';
    input.name = 'st-settings__coop';
    input.value = option.value;
    input.checked = option.value === currentPrefs.coop;
    input.setAttribute('aria-label', option.label);
    input.addEventListener('change', () => {
      if (!input.checked || input.disabled) return;
      syncRadioGroupChecked(coopGroup, input);
      applyUpdate({ coop: option.value });
    });

    const text = document.createElement('span');
    text.className = 'st-settings__radio-text';
    text.textContent = option.label;
    item.append(input, text);
    coopGroup.appendChild(item);
    coopControls.push({ item, input });
  }
  coopRow.append(coopLabel, coopHint, coopGroup);

  const syncCoopAvailability = (playerCount: PlayerCount): void => {
    const disabled = playerCount <= 1;
    coopHint.textContent = disabled
      ? '2인 이상이어야 활성화됩니다.'
      : '로컬 협동 플레이 시 사용할 입력 배치를 선택하세요.';
    for (const control of coopControls) {
      control.input.disabled = disabled;
      control.item.dataset.coopDisabled = String(disabled);
    }
  };

  // 3. Players row
  const playersRow = document.createElement('div');
  playersRow.className = 'st-settings__row';
  const playersLabel = document.createElement('span');
  playersLabel.className = 'st-settings__row-label';
  playersLabel.textContent = '로컬 플레이 인원';
  const playersGroup = document.createElement('div');
  playersGroup.className = 'st-settings__radio-group';
  playersGroup.setAttribute('role', 'radiogroup');
  playersGroup.setAttribute('aria-label', '로컬 플레이 인원');

  for (const count of [1, 2, 3, 4] as const) {
    const item = document.createElement('label');
    item.className = 'st-settings__radio-item';
    item.dataset.checked = String(count === currentPrefs.players);

    const input = document.createElement('input');
    input.type = 'radio';
    input.className = 'st-settings__radio-input';
    input.name = 'st-settings__players';
    input.value = String(count);
    input.checked = count === currentPrefs.players;
    input.setAttribute('aria-label', `${count}인`);
    input.addEventListener('change', () => {
      if (!input.checked) return;
      syncRadioGroupChecked(playersGroup, input);
      syncCoopAvailability(count);
      applyUpdate({ players: count });
    });

    const text = document.createElement('span');
    text.className = 'st-settings__radio-text';
    text.textContent = `${count}인`;
    item.append(input, text);
    playersGroup.appendChild(item);
  }
  playersRow.append(playersLabel, playersGroup);
  syncCoopAvailability(currentPrefs.players);
  body.append(playersRow, coopRow);

  // 4. Volume row
  const volumeRow = document.createElement('div');
  volumeRow.className = 'st-settings__row';
  const volumeLabel = document.createElement('span');
  volumeLabel.className = 'st-settings__row-label';
  volumeLabel.textContent = '효과음 음량';
  volumeRow.append(
    volumeLabel,
    createSlider('음량', currentPrefs.volume, (next) => applyUpdate({ volume: next }))
  );
  body.appendChild(volumeRow);

  // 5. Mute row
  const muteRow = document.createElement('div');
  muteRow.className = 'st-settings__row';
  muteRow.appendChild(
    createCheckbox('음소거', currentPrefs.muted, (next) => applyUpdate({ muted: next }))
  );
  body.appendChild(muteRow);

  // 6. Close footer (4.8:1 ui-tab)
  const actions = document.createElement('div');
  actions.className = 'st-settings__actions';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'st-settings__close-tab';
  closeButton.setAttribute('aria-label', '설정 닫기');
  const closeLabel = document.createElement('span');
  closeLabel.className = 'st-settings__close-tab-label';
  closeLabel.textContent = '닫기';
  closeButton.appendChild(closeLabel);
  actions.appendChild(closeButton);

  screen.append(header, body, actions);
  host.append(backdrop, screen);

  const onBackdropClick = (event: MouseEvent): void => {
    if (event.target === backdrop) {
      close();
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const close = (): void => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown);
    backdrop.removeEventListener('click', onBackdropClick);
    backdrop.remove();
    screen.remove();

    try {
      if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      } else {
        host.focus({ preventScroll: true });
      }
    } catch {
      // Ignore focus errors in environments where host is non-focusable.
    }

    options.onClose();
  };

  closeButton.addEventListener('click', close);
  backdrop.addEventListener('click', onBackdropClick);
  document.addEventListener('keydown', onKeyDown);

  const firstRadio = body.querySelector<HTMLInputElement>('.st-settings__radio-input');
  firstRadio?.focus();

  return { close };
}
