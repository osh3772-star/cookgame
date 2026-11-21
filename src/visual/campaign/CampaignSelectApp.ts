import {
  getAllCampaignLevels,
  getCampaignLevel,
  type CampaignLevelEntry,
} from './CampaignLevelCatalog';
import { CampaignProgressStore } from './CampaignProgressStore';
import type { CampaignLevelProgress, CampaignStorage } from './campaign-progress-types';
import {
  readCampaignLaunchOptions,
  withCampaignLaunchOptions,
  type CampaignInputLayout,
  type CampaignPlayerMode,
} from './CoopLaunchOptions';

export type CampaignQualityTier = 'low' | 'high';

export interface CampaignSelectOptions {
  readonly storage?: CampaignStorage | null;
  readonly storageKey?: string;
  readonly levels?: readonly CampaignLevelEntry[];
  readonly getLevel?: (id: string) => CampaignLevelEntry | null;
}

interface CatalogGroupSpec {
  readonly key: string;
  readonly heading: string;
  readonly entries: readonly CampaignLevelEntry[];
  readonly openByDefault: boolean;
}

interface CampaignFocusSnapshot {
  readonly navigationKey: string | null;
  readonly index: number;
}

interface CampaignGroupOpenSnapshot {
  readonly key: string;
  readonly open: boolean;
}

let nextCampaignRootId = 1;

function resolveSafeBrowserStorage(): CampaignStorage | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return null;
    }
    const local = window.localStorage;
    if (!local || typeof local.getItem !== 'function' || typeof local.setItem !== 'function') {
      return null;
    }
    return {
      getItem: (key: string) => local.getItem(key),
      setItem: (key: string, value: string) => local.setItem(key, value),
    };
  } catch {
    return null;
  }
}

function isSafeRelativeOrRootUrl(raw: string | null): raw is string {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('fixtures/')
  );
}

function isSafeInternalLaunchPath(raw: string | null): raw is string {
  if (!isSafeRelativeOrRootUrl(raw)) return false;
  const trimmed = raw.trim();
  return !trimmed.startsWith('//') && !trimmed.includes('\\');
}

function formatPlayedTimestamp(isoTimestamp: string): string {
  const ms = Date.parse(isoTimestamp);
  if (!Number.isFinite(ms)) {
    return isoTimestamp;
  }
  const date = new Date(ms);
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function groupCampaignLevels(entries: readonly CampaignLevelEntry[]): readonly CatalogGroupSpec[] {
  const groups: CatalogGroupSpec[] = [];

  const tutorialEntries = entries.filter((entry) => entry.kind === 'tutorial');
  if (tutorialEntries.length > 0) {
    groups.push({
      key: 'tutorial',
      heading: `튜토리얼 (${tutorialEntries.length}개)`,
      entries: tutorialEntries,
      openByDefault: false,
    });
  }

  for (let world = 1; world <= 6; world++) {
    const worldEntries = entries
      .filter((entry) => entry.kind === 'story' && entry.world === world)
      .sort((a, b) => a.number - b.number);
    if (worldEntries.length > 0) {
      groups.push({
        key: `world-${world}`,
        heading: `월드 ${world} (${worldEntries.length}개)`,
        entries: worldEntries,
        openByDefault: false,
      });
    }
  }

  const kevinEntries = entries
    .filter((entry) => entry.kind === 'kevin')
    .sort((a, b) => a.number - b.number);
  if (kevinEntries.length > 0) {
    groups.push({
      key: 'kevin',
      heading: `Kevin (${kevinEntries.length}개)`,
      entries: kevinEntries,
      openByDefault: false,
    });
  }

  const surfEntries = entries
    .filter((entry) => entry.kind === 'surf_story')
    .sort((a, b) => (a.world ?? 0) - (b.world ?? 0) || a.number - b.number);
  if (surfEntries.length > 0) {
    groups.push({
      key: 'surf_n_turf',
      heading: `Surf 'n' Turf (${surfEntries.length}개)`,
      entries: surfEntries,
      openByDefault: false,
    });
  }

  const hordeEntries = entries
    .filter((entry) => entry.kind === 'horde_story')
    .sort((a, b) => (a.world ?? 0) - (b.world ?? 0) || a.number - b.number);
  if (hordeEntries.length > 0) {
    groups.push({
      key: 'hangry_horde',
      heading: `배고픈 무리의 밤 (${hordeEntries.length}개)`,
      entries: hordeEntries,
      openByDefault: false,
    });
  }

  return groups;
}

const CAMPAIGN_STYLES = `
  .campaign-shell {
    min-height: 100vh;
    background:
      radial-gradient(circle at 12% 0%, rgba(236, 201, 75, 0.16), transparent 36%),
      radial-gradient(circle at 88% 8%, rgba(215, 179, 140, 0.28), transparent 40%),
      #f4efe6;
    color: #211a15;
    font-family: "Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", "Segoe UI", system-ui, sans-serif;
    line-height: 1.55;
    word-break: keep-all;
    overflow-wrap: anywhere;
  }
  .campaign-shell *,
  .campaign-shell *::before,
  .campaign-shell *::after {
    box-sizing: border-box;
  }
  .campaign-shell a:focus-visible,
  .campaign-shell button:focus-visible,
  .campaign-shell summary:focus-visible {
    outline: 3px solid #2b6cb0;
    outline-offset: 3px;
  }
  .campaign-header {
    position: sticky;
    top: 0;
    z-index: 30;
    background: #241c17;
    color: #faf6ef;
    border-bottom: 3px solid #9e6b40;
    box-shadow: 0 4px 18px rgba(24, 16, 10, 0.18);
  }
  .campaign-header-inner {
    max-width: 1040px;
    margin: 0 auto;
    padding: 12px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 16px;
  }
  .campaign-brand {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }
  .campaign-brand-title {
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .campaign-proto-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid rgba(236, 201, 75, 0.45);
    background: rgba(236, 201, 75, 0.14);
    color: #f6e08c;
    font-size: 0.75rem;
    font-weight: 700;
  }
  .campaign-nav-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px 14px;
  }
  .campaign-back-link {
    display: inline-flex;
    align-items: center;
    padding: 6px 12px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.22);
    color: #faf6ef;
    text-decoration: none;
    font-size: 0.875rem;
    font-weight: 700;
  }
  .campaign-back-link:hover {
    background: rgba(255, 255, 255, 0.12);
  }
  .campaign-header a:focus-visible,
  .campaign-header button:focus-visible {
    outline-color: #f6e08c;
  }
  .campaign-quality-group {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.06);
  }
  .campaign-quality-label {
    padding-left: 8px;
    font-size: 0.75rem;
    color: #d8cbb8;
    font-weight: 600;
  }
  .campaign-quality-btn {
    border: 0;
    border-radius: 999px;
    padding: 5px 11px;
    background: transparent;
    color: #d8cbb8;
    font: inherit;
    font-size: 0.78rem;
    font-weight: 700;
    cursor: pointer;
  }
  .campaign-quality-btn[aria-pressed="true"] {
    background: #ecc94b;
    color: #211a15;
  }
  .campaign-frame {
    max-width: 1040px;
    margin: 0 auto;
    padding: 26px 20px 48px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .campaign-hero h1 {
    margin: 0 0 8px;
    font-size: clamp(1.55rem, 3vw, 2.1rem);
    line-height: 1.25;
    letter-spacing: -0.025em;
  }
  .campaign-hero-desc {
    margin: 0;
    color: #5c4e43;
    font-size: 0.96rem;
    max-width: 68ch;
  }
  .campaign-dev-note {
    margin: 10px 0 0;
    padding: 9px 12px;
    border-radius: 10px;
    border: 1px solid #d6cbb9;
    background: #fffdf9;
    color: #5c4e43;
    font-size: 0.84rem;
  }
  .campaign-storage-notice {
    margin: 10px 0 0;
    padding: 9px 12px;
    border-radius: 10px;
    border-left: 4px solid #b7791f;
    background: #fef9e7;
    color: #6b450f;
    font-size: 0.85rem;
    font-weight: 600;
  }
  .campaign-section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 14px;
    margin-bottom: 12px;
  }
  .campaign-section-head h2 {
    margin: 0;
    font-size: 1.2rem;
    letter-spacing: -0.015em;
  }
  .campaign-section-note {
    margin: 0;
    font-size: 0.85rem;
    color: #5c4e43;
  }
  .campaign-primary-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 22px;
    border-radius: 16px;
    border: 2px solid #9e6b40;
    background: linear-gradient(135deg, #fff9ef 0%, #f9ebd2 100%);
    box-shadow: 0 10px 26px rgba(48, 32, 18, 0.08);
  }
  .campaign-badge-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .campaign-badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 0.76rem;
    font-weight: 700;
  }
  .campaign-badge-available {
    background: #dcfce7;
    color: #166534;
  }
  .campaign-badge-candidate {
    background: #fef3c7;
    color: #92400e;
  }
  .campaign-badge-planned {
    background: #ebe4d7;
    color: #5c4e43;
  }
  .campaign-badge-primary {
    background: #9e450c;
    color: #fffdf9;
  }
  .campaign-primary-card h3 {
    margin: 0;
    font-size: 1.42rem;
    letter-spacing: -0.02em;
  }
  .campaign-card-desc {
    margin: 0;
    color: #5c4e43;
    font-size: 0.94rem;
  }
  .campaign-record-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    gap: 10px;
  }
  .campaign-record-cell {
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid #dfd3c0;
    background: rgba(255, 253, 249, 0.86);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .campaign-record-label {
    font-size: 0.76rem;
    color: #5c4e43;
    font-weight: 700;
  }
  .campaign-record-val {
    font-size: 1rem;
    font-weight: 800;
    color: #211a15;
  }
  .campaign-record-empty {
    margin: 0;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px dashed #c9bca7;
    background: rgba(255, 253, 249, 0.7);
    color: #5c4e43;
    font-size: 0.9rem;
    font-weight: 600;
  }
  .campaign-card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
  }
  .campaign-launch-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 42px;
    padding: 10px 20px;
    border-radius: 12px;
    background: #c25912;
    color: #ffffff;
    text-decoration: none;
    font-weight: 700;
    font-size: 0.95rem;
  }
  .campaign-launch-btn:hover {
    background: #9e450c;
  }
  .campaign-planned-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border-radius: 10px;
    border: 1px solid #d6cbb9;
    background: #ebe4d7;
    color: #5c4e43;
    font: inherit;
    font-size: 0.84rem;
    font-weight: 700;
    cursor: not-allowed;
  }
  .campaign-groups {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .campaign-group-details {
    border-radius: 12px;
    border: 1px solid #d6cbb9;
    background: #fffdf9;
    box-shadow: 0 4px 12px rgba(48, 32, 18, 0.05);
    overflow: hidden;
  }
  .campaign-group-summary {
    padding: 13px 16px;
    cursor: pointer;
    font-weight: 800;
    font-size: 0.98rem;
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: #faf6ee;
  }
  .campaign-group-summary::after {
    content: "펼치기";
    font-size: 0.78rem;
    font-weight: 700;
    color: #5c4e43;
  }
  .campaign-group-details[open] .campaign-group-summary::after {
    content: "접기";
  }
  .campaign-level-list {
    margin: 0;
    padding: 12px 16px 16px;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
    gap: 10px;
  }
  .campaign-level-item {
    padding: 12px 14px;
    border-radius: 10px;
    border: 1px solid #e2d8c7;
    background: #fcfaf4;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
  }
  .campaign-level-item.is-available {
    border: 2px solid #2b6cb0;
    background: #f4f9ff;
  }
  .campaign-level-item.is-candidate {
    border: 2px solid #d97706;
    background: #fffbeb;
  }
  .campaign-level-title {
    margin: 4px 0 2px;
    font-size: 1rem;
    font-weight: 800;
  }
  .campaign-level-progress {
    margin: 0;
    font-size: 0.82rem;
    color: #5c4e43;
  }
  .campaign-small-launch {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border-radius: 10px;
    background: #2b6cb0;
    color: #ffffff;
    text-decoration: none;
    font-size: 0.85rem;
    font-weight: 700;
  }
  .campaign-small-launch:hover {
    background: #1e4f86;
  }
  .campaign-footer {
    padding-top: 12px;
    border-top: 1px solid #d6cbb9;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 16px;
    font-size: 0.84rem;
    color: #5c4e43;
  }
  .campaign-footer a {
    color: #2b6cb0;
    font-weight: 700;
  }
  @media (max-width: 640px) {
    .campaign-launch-btn,
    .campaign-small-launch,
    .campaign-planned-btn {
      width: 100%;
    }
  }
`;

/**
 * Campaign stage browser and local progress view for base campaign (tutorial + 36 story + 8 Kevin).
 * Separates currently playable routes (`available`) from placeholder entries (`planned`) and safely falls back
 * to memory mode if browser storage cannot be read.
 */
export class CampaignSelectApp {
  private readonly levels: readonly CampaignLevelEntry[];
  private readonly lookupLevel: (id: string) => CampaignLevelEntry | null;
  private readonly store: CampaignProgressStore;

  private rootEl: HTMLDivElement | null = null;
  private quality: CampaignQualityTier = 'low';
  private playerMode: CampaignPlayerMode = 'solo';
  private inputLayout: CampaignInputLayout = 'keyboard_pad';
  private initialSelectionRestored = false;
  private qualityButtons: HTMLButtonElement[] = [];
  private playerModeButtons: HTMLButtonElement[] = [];
  private inputLayoutButtons: HTMLButtonElement[] = [];
  private inputLayoutGroup: HTMLElement | null = null;
  private qualityStatusEl: HTMLElement | null = null;
  private launchAnchors: Array<{ anchor: HTMLAnchorElement; baseLaunchPath: string }> = [];
  private backLinks: Array<{ anchor: HTMLAnchorElement; baseHref: string }> = [];
  private disposed = false;

  private readonly qualityClickHandlers: Array<{
    readonly button: HTMLButtonElement;
    readonly handler: () => void;
  }> = [];
  private readonly playerModeClickHandlers: Array<{
    readonly button: HTMLButtonElement;
    readonly handler: () => void;
  }> = [];
  private readonly inputLayoutClickHandlers: Array<{
    readonly button: HTMLButtonElement;
    readonly handler: () => void;
  }> = [];
  private readonly navigationKeydownHandler = (event: KeyboardEvent): void => {
    if (
      this.disposed ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.isComposing
    ) {
      return;
    }

    const target = event.target;
    if (
      !(target instanceof Element) ||
      target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
    ) {
      return;
    }

    if (event.key === ' ' || event.code === 'Space') {
      const active = this.container.ownerDocument.activeElement;
      if (active instanceof HTMLAnchorElement) {
        event.preventDefault();
        if (!event.repeat) active.click();
        return;
      }
    }

    const forward =
      event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const backward =
      event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    const toFirst = event.key === 'Home';
    const toLast = event.key === 'End';
    if (!forward && !backward && !toFirst && !toLast) return;

    const targets = this.getNavigationTargets();
    if (targets.length === 0) return;
    event.preventDefault();

    if (toFirst) {
      targets[0].focus();
      return;
    }
    if (toLast) {
      targets[targets.length - 1].focus();
      return;
    }

    const activeIndex = targets.indexOf(
      this.container.ownerDocument.activeElement as HTMLElement,
    );
    const direction = forward ? 1 : -1;
    const nextIndex =
      activeIndex < 0
        ? direction > 0
          ? 0
          : targets.length - 1
        : (activeIndex + direction + targets.length) % targets.length;
    targets[nextIndex].focus();
  };

  constructor(
    private readonly container: HTMLElement,
    options: CampaignSelectOptions = {},
  ) {
    this.levels = options.levels ?? getAllCampaignLevels();
    this.lookupLevel =
      options.getLevel ??
      ((id: string) => {
        if (options.levels) {
          return options.levels.find((entry) => entry.id === id) ?? null;
        }
        return getCampaignLevel(id);
      });

    const launchOptions = readCampaignLaunchOptions(
      this.container.ownerDocument.defaultView?.location.search ?? '',
    );
    this.quality = launchOptions.quality;
    this.playerMode = launchOptions.playerMode;
    this.inputLayout = launchOptions.inputLayout ?? 'keyboard_pad';
    const storage = options.storage !== undefined ? options.storage : resolveSafeBrowserStorage();
    this.store = new CampaignProgressStore(storage, options.storageKey);
  }

  /**
   * Builds and attaches the accessible campaign DOM inside `container`.
   */
  mount(): void {
    if (this.disposed) {
      return;
    }
    const focusSnapshot = this.captureFocusSnapshot();
    const groupOpenSnapshot = this.captureGroupOpenSnapshot();
    this.cleanupMount();

    const scopeKey = `campaign-select-${nextCampaignRootId++}`;
    const root = createEl('div', 'campaign-shell');
    root.dataset.campaignSelectRoot = scopeKey;

    const styleEl = createEl('style');
    styleEl.textContent = CAMPAIGN_STYLES;
    root.appendChild(styleEl);

    root.appendChild(this.buildHeader());
    root.appendChild(this.buildMainContent());

    this.container.appendChild(root);
    this.rootEl = root;
    root.addEventListener('keydown', this.navigationKeydownHandler);
    this.setQuality(this.quality);
    this.setPlayerMode(this.playerMode);
    this.setInputLayout(this.inputLayout);
    this.restoreGroupOpenSnapshot(groupOpenSnapshot);
    this.restoreFocusSnapshot(focusSnapshot);
    if (!this.initialSelectionRestored) {
      this.initialSelectionRestored = true;
      this.restoreInitialSelection();
    }
  }

  /**
   * Returns current selected launch quality tier (`'low'` by default).
   */
  getQuality(): CampaignQualityTier {
    return this.quality;
  }

  /**
   * Updates routed links while preserving the current player mode.
   */
  setQuality(nextQuality: CampaignQualityTier): void {
    if (this.disposed) {
      return;
    }
    this.quality = nextQuality === 'high' ? 'high' : 'low';

    for (const button of this.qualityButtons) {
      const pressed = button.dataset.campaignQuality === this.quality ? 'true' : 'false';
      button.setAttribute('aria-pressed', pressed);
    }
    if (this.qualityStatusEl) {
      this.qualityStatusEl.textContent = this.quality;
    }
    for (const item of this.launchAnchors) {
      item.anchor.setAttribute('href', this.buildRoutedHref(item.baseLaunchPath));
    }
    this.updateBackLinks();
  }

  /** Applies a player mode to supported launch and return links without changing quality. */
  setPlayerMode(mode: CampaignPlayerMode): void {
    if (this.disposed) return;
    this.playerMode =
      mode === 'coop' || mode === 'coop-3' || mode === 'coop-4' ? mode : 'solo';
    for (const button of this.playerModeButtons) {
      button.setAttribute(
        'aria-pressed',
        button.dataset.campaignPlayerMode === this.playerMode ? 'true' : 'false',
      );
    }
    this.updateInputLayoutControls();
    for (const item of this.launchAnchors) {
      item.anchor.setAttribute('href', this.buildRoutedHref(item.baseLaunchPath));
    }
    this.updateBackLinks();
  }

  /** Applies a cooperative input layout without changing the selected quality or player count. */
  setInputLayout(layout: CampaignInputLayout): void {
    if (this.disposed) return;
    this.inputLayout =
      layout === 'pad_pad' ? 'pad_pad' : layout === 'keyboard_keyboard' ? 'keyboard_keyboard' : 'keyboard_pad';
    this.updateInputLayoutControls();
    for (const item of this.launchAnchors) {
      item.anchor.setAttribute('href', this.buildRoutedHref(item.baseLaunchPath));
    }
    this.updateBackLinks();
  }

  private updateInputLayoutControls(): void {
    const enabled = this.playerMode !== 'solo';
    this.inputLayoutGroup?.setAttribute('aria-disabled', enabled ? 'false' : 'true');
    for (const button of this.inputLayoutButtons) {
      button.disabled = !enabled;
      button.setAttribute(
        'aria-pressed',
        button.dataset.campaignInputLayout === this.inputLayout ? 'true' : 'false',
      );
    }
  }

  private buildRoutedHref(baseHref: string): string {
    return withCampaignLaunchOptions(baseHref, {
      quality: this.quality,
      playerMode: this.playerMode,
      inputLayout: this.inputLayout,
    });
  }

  private updateBackLinks(): void {
    for (const item of this.backLinks) {
      item.anchor.setAttribute('href', this.buildRoutedHref(item.baseHref));
    }
  }

  /**
   * Unmounts self-owned DOM and listeners cleanly; safe to invoke multiple times.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.cleanupMount();
  }

  private cleanupMount(): void {
    for (const { button, handler } of this.qualityClickHandlers) {
      button.removeEventListener('click', handler);
    }
    for (const { button, handler } of this.playerModeClickHandlers) {
      button.removeEventListener('click', handler);
    }
    for (const { button, handler } of this.inputLayoutClickHandlers) {
      button.removeEventListener('click', handler);
    }
    this.qualityClickHandlers.length = 0;
    this.playerModeClickHandlers.length = 0;
    this.inputLayoutClickHandlers.length = 0;
    this.qualityButtons = [];
    this.playerModeButtons = [];
    this.inputLayoutButtons = [];
    this.inputLayoutGroup = null;
    this.qualityStatusEl = null;
    this.launchAnchors = [];
    this.backLinks = [];

    if (this.rootEl) {
      this.rootEl.removeEventListener('keydown', this.navigationKeydownHandler);
      this.rootEl.remove();
      this.rootEl = null;
    }
  }

  private getNavigationTargets(): HTMLElement[] {
    const root = this.rootEl;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>('a[href], button, summary')).filter(
      (element) => {
        if (
          element.hasAttribute('disabled') ||
          element.getAttribute('aria-disabled') === 'true' ||
          element.hidden ||
          element.closest('[hidden], [aria-hidden="true"]')
        ) {
          return false;
        }

        let ancestor = element.parentElement;
        while (ancestor && ancestor !== root) {
          if (
            ancestor instanceof HTMLDetailsElement &&
            !ancestor.open &&
            !(element.tagName === 'SUMMARY' && element.parentElement === ancestor)
          ) {
            return false;
          }
          ancestor = ancestor.parentElement;
        }

        const style = this.container.ownerDocument.defaultView?.getComputedStyle(element);
        return (
          element.getClientRects().length > 0 &&
          style?.display !== 'none' &&
          style?.visibility !== 'hidden'
        );
      },
    );
  }

  private captureFocusSnapshot(): CampaignFocusSnapshot | null {
    const root = this.rootEl;
    const active = this.container.ownerDocument.activeElement;
    if (!root || !(active instanceof HTMLElement) || !root.contains(active)) return null;
    const targets = this.getNavigationTargets();
    const index = targets.indexOf(active);
    if (index < 0) return null;
    return {
      navigationKey: active.dataset.campaignNavigationKey ?? null,
      index,
    };
  }

  private restoreFocusSnapshot(snapshot: CampaignFocusSnapshot | null): void {
    if (!snapshot) return;
    const targets = this.getNavigationTargets();
    if (targets.length === 0) return;
    const matchingTarget = snapshot.navigationKey
      ? targets.find(
          (target) => target.dataset.campaignNavigationKey === snapshot.navigationKey,
        )
      : undefined;
    const target = matchingTarget ?? targets[Math.min(snapshot.index, targets.length - 1)];
    target.focus();
  }

  private captureGroupOpenSnapshot(): readonly CampaignGroupOpenSnapshot[] | null {
    if (!this.rootEl) return null;
    return Array.from(
      this.rootEl.querySelectorAll<HTMLDetailsElement>('details[data-campaign-group]'),
      (details) => ({
        key: details.dataset.campaignGroup ?? '',
        open: details.open,
      }),
    );
  }

  private restoreGroupOpenSnapshot(snapshot: readonly CampaignGroupOpenSnapshot[] | null): void {
    if (!snapshot || !this.rootEl) return;
    const openByGroup = new Map<string, boolean>();
    for (const { key, open } of snapshot) openByGroup.set(key, open);
    for (const details of this.rootEl.querySelectorAll<HTMLDetailsElement>(
      'details[data-campaign-group]',
    )) {
      const key = details.dataset.campaignGroup;
      if (key && openByGroup.has(key)) details.open = openByGroup.get(key) ?? false;
    }
  }

  private restoreInitialSelection(): void {
    const search = this.container.ownerDocument.defaultView?.location.search ?? '';
    const requestedLevelId = new URLSearchParams(search).get('level');
    let entry = requestedLevelId ? this.getLaunchableEntry(requestedLevelId) : null;
    if (!entry) entry = this.getMostRecentLaunchableEntry();
    if (!entry || !this.rootEl) return;
    const selectedEntry = entry;

    const item = Array.from(this.rootEl.querySelectorAll<HTMLElement>('[data-level-id]')).find(
      (candidate) => candidate.dataset.levelId === selectedEntry.id,
    );
    const link = item?.querySelector<HTMLAnchorElement>('a[href]');
    const group = link?.closest<HTMLDetailsElement>('details[data-campaign-group]');
    if (!link || !group || !isSafeInternalLaunchPath(selectedEntry.launchPath)) return;
    group.open = true;
    link.focus();
  }

  private getLaunchableEntry(levelId: string): CampaignLevelEntry | null {
    const listedEntry = this.levels.find((entry) => entry.id === levelId);
    const entry = this.lookupLevel(levelId);
    if (
      !listedEntry ||
      !entry ||
      listedEntry.id !== entry.id ||
      (listedEntry.implementation !== 'available' && listedEntry.implementation !== 'candidate') ||
      !isSafeInternalLaunchPath(listedEntry.launchPath) ||
      (entry.implementation !== 'available' && entry.implementation !== 'candidate') ||
      !isSafeInternalLaunchPath(entry.launchPath)
    ) {
      return null;
    }
    return listedEntry;
  }

  private getMostRecentLaunchableEntry(): CampaignLevelEntry | null {
    let mostRecentEntry: CampaignLevelEntry | null = null;
    let mostRecentTime = Number.NEGATIVE_INFINITY;
    for (const progress of this.store.getAll()) {
      const playedAt = Date.parse(progress.lastPlayedAt);
      if (!Number.isFinite(playedAt) || playedAt <= mostRecentTime) continue;
      const entry = this.getLaunchableEntry(progress.levelId);
      if (!entry) continue;
      mostRecentEntry = entry;
      mostRecentTime = playedAt;
    }
    return mostRecentEntry;
  }

  private buildHeader(): HTMLElement {
    const header = createEl('header', 'campaign-header');
    const inner = createEl('div', 'campaign-header-inner');

    const brandWrap = createEl('div', 'campaign-brand');
    brandWrap.append(
      createEl('span', 'campaign-brand-title', '오버쿡 본편 캠페인'),
      createEl('span', 'campaign-proto-pill', '개발 중 프로토타입'),
    );

    const nav = createEl('nav', 'campaign-nav-actions');
    nav.setAttribute('aria-label', '캠페인 탐색, 품질, 플레이 인원 및 협동 입력 방식 선택');

    const backLink = createEl('a', 'campaign-back-link', '시작 화면으로 돌아가기');
    backLink.setAttribute('href', '../../prototype.html');
    backLink.dataset.campaignNavigationKey = 'back-header';
    this.backLinks.push({ anchor: backLink, baseHref: '../../prototype.html' });

    const qualityGroup = createEl('div', 'campaign-quality-group');
    qualityGroup.setAttribute('role', 'group');
    qualityGroup.setAttribute('aria-label', '시작 품질 선택');
    qualityGroup.appendChild(createEl('span', 'campaign-quality-label', '품질'));

    const lowBtn = createEl('button', 'campaign-quality-btn', 'low (기본)');
    lowBtn.type = 'button';
    lowBtn.dataset.campaignQuality = 'low';
    lowBtn.setAttribute('aria-pressed', this.quality === 'low' ? 'true' : 'false');

    const highBtn = createEl('button', 'campaign-quality-btn', 'high');
    highBtn.type = 'button';
    highBtn.dataset.campaignQuality = 'high';
    highBtn.setAttribute('aria-pressed', this.quality === 'high' ? 'true' : 'false');

    const bindQuality = (button: HTMLButtonElement, tier: CampaignQualityTier): void => {
      const handler = () => this.setQuality(tier);
      button.addEventListener('click', handler);
      button.dataset.campaignNavigationKey = `quality-${tier}`;
      this.qualityButtons.push(button);
      this.qualityClickHandlers.push({ button, handler });
    };

    bindQuality(lowBtn, 'low');
    bindQuality(highBtn, 'high');

    qualityGroup.append(lowBtn, highBtn);

    const playerModeGroup = createEl('div', 'campaign-quality-group');
    playerModeGroup.setAttribute('role', 'group');
    playerModeGroup.setAttribute(
      'aria-label',
      '플레이 인원 선택. 최대 4명, 키보드와 나머지 인원만큼의 게임패드 또는 인원수만큼의 게임패드 지원',
    );
    playerModeGroup.appendChild(createEl('span', 'campaign-quality-label', '인원'));
    const soloButton = createEl('button', 'campaign-quality-btn', '1인');
    soloButton.type = 'button';
    soloButton.dataset.campaignPlayerMode = 'solo';
    soloButton.dataset.campaignNavigationKey = 'player-mode-solo';
    soloButton.setAttribute('aria-pressed', this.playerMode === 'solo' ? 'true' : 'false');
    const coopButton = createEl('button', 'campaign-quality-btn', '2인 협동');
    coopButton.type = 'button';
    coopButton.dataset.campaignPlayerMode = 'coop';
    coopButton.dataset.campaignNavigationKey = 'player-mode-coop';
    coopButton.setAttribute('aria-pressed', this.playerMode === 'coop' ? 'true' : 'false');
    const coopThreeButton = createEl('button', 'campaign-quality-btn', '3인 협동');
    coopThreeButton.type = 'button';
    coopThreeButton.dataset.campaignPlayerMode = 'coop-3';
    coopThreeButton.dataset.campaignNavigationKey = 'player-mode-coop-3';
    coopThreeButton.setAttribute('aria-pressed', this.playerMode === 'coop-3' ? 'true' : 'false');
    const coopFourButton = createEl('button', 'campaign-quality-btn', '4인 협동');
    coopFourButton.type = 'button';
    coopFourButton.dataset.campaignPlayerMode = 'coop-4';
    coopFourButton.dataset.campaignNavigationKey = 'player-mode-coop-4';
    coopFourButton.setAttribute('aria-pressed', this.playerMode === 'coop-4' ? 'true' : 'false');
    const bindPlayerMode = (button: HTMLButtonElement, mode: CampaignPlayerMode): void => {
      const handler = () => this.setPlayerMode(mode);
      button.addEventListener('click', handler);
      this.playerModeButtons.push(button);
      this.playerModeClickHandlers.push({ button, handler });
    };
    bindPlayerMode(soloButton, 'solo');
    bindPlayerMode(coopButton, 'coop');
    bindPlayerMode(coopThreeButton, 'coop-3');
    bindPlayerMode(coopFourButton, 'coop-4');
    const playerModeHelp = createEl(
      'span',
      'campaign-quality-label',
      '최대 4명 · 키보드+나머지 인원 게임패드 또는 인원수만큼 게임패드',
    );
    playerModeGroup.append(soloButton, coopButton, coopThreeButton, coopFourButton);

    const inputLayoutGroup = createEl('div', 'campaign-quality-group');
    inputLayoutGroup.setAttribute('role', 'group');
    inputLayoutGroup.setAttribute('aria-label', '협동 입력 방식 선택');
    inputLayoutGroup.setAttribute('aria-disabled', this.playerMode === 'solo' ? 'true' : 'false');
    this.inputLayoutGroup = inputLayoutGroup;
    inputLayoutGroup.appendChild(createEl('span', 'campaign-quality-label', '입력 방식'));
    const keyboardPadButton = createEl('button', 'campaign-quality-btn', '키보드 + 패드');
    keyboardPadButton.type = 'button';
    keyboardPadButton.disabled = this.playerMode === 'solo';
    keyboardPadButton.dataset.campaignInputLayout = 'keyboard_pad';
    keyboardPadButton.dataset.campaignNavigationKey = 'input-layout-keyboard-pad';
    keyboardPadButton.setAttribute(
      'aria-pressed',
      this.inputLayout === 'keyboard_pad' ? 'true' : 'false',
    );
    const padOnlyButton = createEl('button', 'campaign-quality-btn', '게임패드만');
    padOnlyButton.type = 'button';
    padOnlyButton.disabled = this.playerMode === 'solo';
    padOnlyButton.dataset.campaignInputLayout = 'pad_pad';
    padOnlyButton.dataset.campaignNavigationKey = 'input-layout-pad-pad';
    padOnlyButton.setAttribute('aria-pressed', this.inputLayout === 'pad_pad' ? 'true' : 'false');
    const keysButton = createEl('button', 'campaign-quality-btn', '키보드 2인');
    keysButton.type = 'button';
    keysButton.disabled = this.playerMode === 'solo';
    keysButton.dataset.campaignInputLayout = 'keyboard_keyboard';
    keysButton.dataset.campaignNavigationKey = 'input-layout-keyboard-keys';
    keysButton.setAttribute(
      'aria-pressed',
      this.inputLayout === 'keyboard_keyboard' ? 'true' : 'false',
    );
    const bindInputLayout = (
      button: HTMLButtonElement,
      layout: CampaignInputLayout,
    ): void => {
      const handler = () => this.setInputLayout(layout);
      button.addEventListener('click', handler);
      this.inputLayoutButtons.push(button);
      this.inputLayoutClickHandlers.push({ button, handler });
    };
    bindInputLayout(keyboardPadButton, 'keyboard_pad');
    bindInputLayout(padOnlyButton, 'pad_pad');
    bindInputLayout(keysButton, 'keyboard_keyboard');
    inputLayoutGroup.append(keyboardPadButton, padOnlyButton, keysButton);
    const inputLayoutHelp = createEl(
      'span',
      'campaign-quality-label',
      '키보드+패드: P1 키보드와 나머지 인원 수 패드 · 게임패드만: P1 포함 인원수만큼 패드 · 키보드 2인: P1 WASD+스페이스, P2 방향키+Enter',
    );
    nav.append(
      backLink,
      qualityGroup,
      playerModeGroup,
      playerModeHelp,
      inputLayoutGroup,
      inputLayoutHelp,
    );
    inner.append(brandWrap, nav);
    header.appendChild(inner);
    return header;
  }

  private buildMainContent(): HTMLElement {
    const main = createEl('main', 'campaign-frame');

    main.appendChild(this.buildHeroSection());
    main.appendChild(this.buildPrimarySection());
    main.appendChild(this.buildCatalogSection());

    const footer = createEl('footer', 'campaign-footer');
    const footerNote = createEl(
      'p',
      undefined,
      '기록된 점수는 개발 점수이며 원작 공식 점수·별 기준과 다를 수 있습니다.',
    );
    const footerBack = createEl('a', undefined, '시작 화면으로 돌아가기');
    footerBack.setAttribute('href', '../../prototype.html');
    footerBack.dataset.campaignNavigationKey = 'back-footer';
    this.backLinks.push({ anchor: footerBack, baseHref: '../../prototype.html' });
    footer.append(footerNote, footerBack);
    main.appendChild(footer);

    return main;
  }

  private buildHeroSection(): HTMLElement {
    const availableCount = this.levels.filter(
      (entry) => entry.implementation === 'available' && isSafeRelativeOrRootUrl(entry.launchPath),
    ).length;
    const candidateCount = this.levels.filter(
      (entry) => entry.implementation === 'candidate' && isSafeRelativeOrRootUrl(entry.launchPath),
    ).length;
    const plannedCount = this.levels.filter((entry) => entry.implementation === 'planned').length;

    const section = createEl('section', 'campaign-hero');
    section.setAttribute('aria-labelledby', 'campaign-hero-heading');

    const heading = createEl('h1', undefined, '본편 캠페인 스테이지 & 저장 기록');
    heading.id = 'campaign-hero-heading';

    const desc = createEl(
      'p',
      'campaign-hero-desc',
      `본편 캠페인 총 ${this.levels.length}개(튜토리얼 1 · 스토리 36 · Kevin 8) 구조를 한눈에 확인합니다. 현재 실행 가능한 스테이지는 ${availableCount}개이며, 제작 중 미리 플레이 후보 ${candidateCount}개와 제작 예정 ${plannedCount}개입니다.`,
    );

    const devNote = createEl(
      'p',
      'campaign-dev-note',
      '개발 점수·진행 기록 안내: 표시되는 최고점과 별 등급은 로컬 개발 기록이며, 원작 공식 점수·별 임계값 또는 QA 완료 판정과 구분됩니다.',
    );

    section.append(heading, desc, devNote);

    const loadStatus = this.store.getLoadStatus();
    if (loadStatus === 'unavailable') {
      section.appendChild(
        createEl(
          'p',
          'campaign-storage-notice',
          '브라우저 저장소에 접근할 수 없어 메모리 모드로 동작합니다. 스테이지 실행은 정상적으로 가능합니다.',
        ),
      );
    } else if (loadStatus === 'invalid') {
      section.appendChild(
        createEl(
          'p',
          'campaign-storage-notice',
          '기존 저장 기록 형식을 읽을 수 없어 빈 기록 상태로 표시합니다. 스테이지 실행은 정상적으로 가능합니다.',
        ),
      );
    }

    return section;
  }

  private buildPrimarySection(): HTMLElement {
    const section = createEl('section');
    section.setAttribute('aria-labelledby', 'campaign-primary-heading');

    const head = createEl('div', 'campaign-section-head');
    const heading = createEl('h2', undefined, '현재 실행 가능한 본편 스테이지');
    heading.id = 'campaign-primary-heading';

    const qualityWrap = createEl('p', 'campaign-section-note');
    qualityWrap.append(document.createTextNode('현재 실행 품질: '));
    const qualityStrong = createEl('strong', undefined, this.quality);
    this.qualityStatusEl = qualityStrong;
    qualityWrap.appendChild(qualityStrong);

    head.append(heading, qualityWrap);
    section.appendChild(head);

    const primaryEntry =
      this.lookupLevel('story-1-6') ??
      this.levels.find(
        (entry) => entry.implementation === 'available' && isSafeRelativeOrRootUrl(entry.launchPath),
      ) ??
      null;

    if (!primaryEntry) {
      section.appendChild(createEl('p', 'campaign-record-empty', '실행 가능한 캠페인 스테이지가 아직 없습니다.'));
      return section;
    }

    const card = createEl('article', 'campaign-primary-card');

    const badges = createEl('div', 'campaign-badge-row');
    badges.append(
      createEl('span', 'campaign-badge campaign-badge-primary', '주 실행 대상'),
      createEl(
        'span',
        `campaign-badge ${
          primaryEntry.implementation === 'available' ? 'campaign-badge-available' : 'campaign-badge-planned'
        }`,
        primaryEntry.implementation === 'available' ? '실행 가능 (개발 중 경로)' : '제작 예정',
      ),
    );

    const title = createEl('h3', undefined, primaryEntry.title);
    const desc = createEl(
      'p',
      'campaign-card-desc',
      '열기구 비행 → 폭풍 조우 → 낙하 → 스시 식당 조리로 이어지는 본편 1-6 스테이지와 저장된 기록입니다.',
    );

    card.append(badges, title, desc);
    card.appendChild(this.buildProgressSummaryBlock(this.store.getLevel(primaryEntry.id)));
    if (primaryEntry.starScoreThresholds) {
      card.appendChild(this.buildStarBandBlock(primaryEntry));
    }

    const footer = createEl('div', 'campaign-card-footer');
    const savedTotal = this.store.getAll().length;
    footer.appendChild(
      createEl(
        'span',
        'campaign-section-note',
        savedTotal > 0 ? `저장된 스테이지 기록: ${savedTotal}개` : '저장된 다른 스테이지 기록 없음',
      ),
    );

    if (primaryEntry.implementation === 'available' && isSafeRelativeOrRootUrl(primaryEntry.launchPath)) {
      footer.appendChild(
        this.createLaunchLink(
          primaryEntry.launchPath,
          `${primaryEntry.title} 시작하기`,
          'campaign-launch-btn',
          `primary-${primaryEntry.id}`,
        ),
      );
    } else {
      footer.appendChild(this.createPlannedButton());
    }

    card.appendChild(footer);
    section.appendChild(card);
    return section;
  }

  private buildProgressSummaryBlock(progress: CampaignLevelProgress | null): HTMLElement {
    if (!progress) {
      return createEl('p', 'campaign-record-empty', '기록 없음');
    }

    const grid = createEl('div', 'campaign-record-grid');
    grid.append(
      this.createRecordCell('최고 점수 (개발 점수)', String(Math.round(progress.bestScore))),
      this.createRecordCell('플레이 횟수', `${progress.playCount}회`),
      this.createRecordCell('최근 플레이', formatPlayedTimestamp(progress.lastPlayedAt)),
    );

    if (progress.bestStars !== null && Number.isInteger(progress.bestStars)) {
      const starsText = progress.bestStars > 0 ? '★'.repeat(progress.bestStars) : '0별';
      grid.appendChild(this.createRecordCell('별 등급', starsText));
    } else {
      grid.appendChild(this.createRecordCell('별 등급', '미확정'));
    }

    return grid;
  }

  /**
   * Original star bands measured from the reference level card (Story 1-6 card, PS4
   * capture 163226.png). Reference data only; the player's own record is the summary above.
   */
  private buildStarBandBlock(entry: CampaignLevelEntry): HTMLElement {
    const thresholds = entry.starScoreThresholds ?? [];
    const parts = thresholds.map((score) => '★ ' + score);
    if (entry.fourthStarScoreThreshold !== undefined) {
      parts.push('☆ ' + entry.fourthStarScoreThreshold + ' (4번째 별)');
    }
    return createEl('p', 'campaign-section-note', '원작 별 구간 (실측): ' + parts.join(' · '));
  }

  private createRecordCell(label: string, value: string): HTMLElement {
    const cell = createEl('div', 'campaign-record-cell');
    cell.append(
      createEl('span', 'campaign-record-label', label),
      createEl('span', 'campaign-record-val', value),
    );
    return cell;
  }

  private buildCatalogSection(): HTMLElement {
    const section = createEl('section');
    section.setAttribute('aria-labelledby', 'campaign-catalog-heading');

    const head = createEl('div', 'campaign-section-head');
    const heading = createEl('h2', undefined, `전체 본편 스테이지 목록 (${this.levels.length}개)`);
    heading.id = 'campaign-catalog-heading';

    head.append(
      heading,
      createEl('p', 'campaign-section-note', '각 월드·구분 제목을 눌러 전체 목록을 펼치거나 접을 수 있습니다.'),
    );
    section.appendChild(head);

    const groupsWrap = createEl('div', 'campaign-groups');
    for (const groupSpec of groupCampaignLevels(this.levels)) {
      groupsWrap.appendChild(this.buildGroupDetails(groupSpec));
    }

    section.appendChild(groupsWrap);
    return section;
  }

  private buildGroupDetails(groupSpec: CatalogGroupSpec): HTMLDetailsElement {
    const details = createEl('details', 'campaign-group-details');
    details.open = groupSpec.openByDefault;
    details.dataset.campaignGroup = groupSpec.key;

    const availableInGroup = groupSpec.entries.filter(
      (entry) => entry.implementation === 'available' && isSafeRelativeOrRootUrl(entry.launchPath),
    ).length;
    const candidateInGroup = groupSpec.entries.filter(
      (entry) => entry.implementation === 'candidate' && isSafeRelativeOrRootUrl(entry.launchPath),
    ).length;
    const plannedInGroup = groupSpec.entries.filter((entry) => entry.implementation === 'planned').length;

    const summary = createEl('summary', 'campaign-group-summary');
    summary.dataset.campaignNavigationKey = `group-${groupSpec.key}`;
    summary.textContent = `${groupSpec.heading} · 실행 가능 ${availableInGroup} / 제작 중 미리 플레이 ${candidateInGroup} / 제작 예정 ${plannedInGroup}`;
    details.appendChild(summary);

    const list = createEl('ul', 'campaign-level-list');
    for (const entry of groupSpec.entries) {
      list.appendChild(this.buildLevelItem(entry));
    }
    details.appendChild(list);
    return details;
  }

  private buildLevelItem(entry: CampaignLevelEntry): HTMLLIElement {
    const candidateCanLaunch =
      entry.implementation === 'candidate' && isSafeRelativeOrRootUrl(entry.launchPath);
    const canLaunch =
      (entry.implementation === 'available' || candidateCanLaunch) &&
      isSafeRelativeOrRootUrl(entry.launchPath);
    const item = createEl(
      'li',
      `campaign-level-item${candidateCanLaunch ? ' is-candidate' : canLaunch ? ' is-available' : ''}`,
    );
    item.dataset.levelId = entry.id;

    const top = createEl('div');
    const badges = createEl('div', 'campaign-badge-row');
    badges.appendChild(
      createEl(
        'span',
        `campaign-badge ${
          candidateCanLaunch
            ? 'campaign-badge-candidate'
            : canLaunch
              ? 'campaign-badge-available'
              : 'campaign-badge-planned'
        }`,
        candidateCanLaunch ? '제작 중 · 미리 플레이' : canLaunch ? '실행 가능 (개발 중 경로)' : '제작 예정',
      ),
    );

    const title = createEl('h3', 'campaign-level-title', entry.title);
    const progress = this.store.getLevel(entry.id);
    const progressLine = createEl(
      'p',
      'campaign-level-progress',
      this.formatCompactProgress(progress),
    );
    top.append(badges, title, progressLine);

    const actions = createEl('div');
    if (canLaunch && entry.launchPath) {
      actions.appendChild(
        this.createLaunchLink(
          entry.launchPath,
          candidateCanLaunch ? '미리 플레이' : '플레이 시작',
          'campaign-small-launch',
          `level-${entry.id}`,
        ),
      );
    } else {
      actions.appendChild(this.createPlannedButton());
    }

    item.append(top, actions);
    return item;
  }

  private formatCompactProgress(progress: CampaignLevelProgress | null): string {
    if (!progress) {
      return '기록 없음';
    }
    const base = `최고 점수 ${Math.round(progress.bestScore)}(개발) · ${progress.playCount}회 · 최근 ${formatPlayedTimestamp(progress.lastPlayedAt)}`;
    if (progress.bestStars !== null && Number.isInteger(progress.bestStars)) {
      return `${base} · ${progress.bestStars > 0 ? '★'.repeat(progress.bestStars) : '0별'}`;
    }
    return base;
  }

  private createLaunchLink(
    baseLaunchPath: string,
    label: string,
    className: string,
    navigationKey?: string,
  ): HTMLAnchorElement {
    const link = createEl('a', className, label);
    link.setAttribute('href', this.buildRoutedHref(baseLaunchPath));
    if (navigationKey) link.dataset.campaignNavigationKey = navigationKey;
    this.launchAnchors.push({ anchor: link, baseLaunchPath });
    return link;
  }

  private createPlannedButton(): HTMLButtonElement {
    const btn = createEl('button', 'campaign-planned-btn', '제작 예정');
    btn.type = 'button';
    btn.disabled = true;
    btn.setAttribute('aria-disabled', 'true');
    return btn;
  }
}
