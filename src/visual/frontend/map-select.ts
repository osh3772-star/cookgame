import './map-select.css';
import { getAllCampaignLevels, type CampaignLevelEntry } from '../campaign/CampaignLevelCatalog';
import { CampaignProgressStore } from '../campaign/CampaignProgressStore';

const assets = '/assets/frontend/';

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name: string): HTMLImageElement {
  const img = new Image();
  img.alt = '';
  img.src = assets + name;
  img.draggable = false;
  return img;
}

function areaName(entry: CampaignLevelEntry): string {
  if (entry.kind === 'story') return '월드 ' + entry.world;
  if (entry.kind === 'kevin') return '케빈';
  if (entry.kind === 'tutorial') return '튜토리얼';
  if (entry.campaign === 'surf_n_turf') return '서프 앤 터프';
  return '배고픈 무리의 밤';
}

function stageCode(entry: CampaignLevelEntry): string {
  if (entry.kind === 'tutorial') return '튜토리얼';
  if (entry.kind === 'kevin') return 'Kevin ' + entry.number;
  return entry.world + '-' + entry.number;
}

function stageName(entry: CampaignLevelEntry): string {
  const [, name] = entry.title.split(' · ');
  if (name) return name;
  if (entry.id === 'story-1-6') return '열기구 주방';
  return entry.title;
}

const CHEF_SEAT_KEYS = ['chef2', 'chef3', 'chef4'] as const;

function normalizeChefQueryId(raw: string | null): 'default' | 'glasses' | null {
  if (raw === null) return null;
  const normalized = raw.trim().toLowerCase();
  return normalized === 'default' || normalized === 'glasses' ? normalized : null;
}

function gameUrl(entry: CampaignLevelEntry, chef: string): string | null {
  if (!entry.launchPath || entry.implementation === 'planned') return null;
  const url = new URL(entry.launchPath, window.location.origin);
  const options = new URLSearchParams(window.location.search);
  for (const key of ['quality', 'players', 'coop', 'touch', 'pack', 'activeSet']) {
    const value = options.get(key);
    if (value !== null) url.searchParams.set(key, value);
  }
  url.searchParams.set('chef', normalizeChefQueryId(chef) ?? 'default');
  for (const seatKey of CHEF_SEAT_KEYS) {
    const seatChef = normalizeChefQueryId(options.get(seatKey));
    if (seatChef !== null) url.searchParams.set(seatKey, seatChef);
  }
  return url.href;
}

function readTotalEarnedStars(progress: CampaignProgressStore): number | null {
  const status = progress.getLoadStatus();
  if (status !== 'loaded' && status !== 'empty') return null;
  let total = 0;
  for (const entry of progress.getAll()) {
    if (typeof entry.bestStars === 'number' && Number.isInteger(entry.bestStars) && entry.bestStars > 0) {
      total += entry.bestStars;
    }
  }
  return total >= 0 ? total : null;
}

export function renderMapSelect(root: HTMLElement, chef: string, back: () => void): void {
  let storage: Storage | null = null;
  try { storage = window.localStorage; } catch { /* Storage can be unavailable in private sessions. */ }
  const progress = new CampaignProgressStore(storage);
  const levels = getAllCampaignLevels();
  const areas = [...new Set([...levels.filter(e => e.kind === 'story'), ...levels].map(areaName))];
  let selected = levels.find(e => e.id === 'story-1-6') ?? levels[0];

  const screen = create('section', 'stage-map');
  const head = create('header', 'stage-map__head');
  const heading = create('h1', 'stage-map__heading', '맵 선택');
  const headActions = create('div', 'stage-map__head-actions');
  const totalStars = readTotalEarnedStars(progress);
  if (totalStars !== null) {
    const starBadge = create('div', 'stage-map__total-stars');
    starBadge.setAttribute('aria-label', `누적 획득 별 ${totalStars}개`);
    const starIcon = icon('stage-rank-star.png');
    starIcon.className = 'stage-map__total-stars-icon';
    const starCount = create('span', 'stage-map__total-stars-count', String(totalStars));
    starBadge.append(starIcon, starCount);
    headActions.append(starBadge);
  }
  const backButton = create('button', 'stage-map__back', '‹  셰프 선택');
  backButton.type = 'button';
  backButton.addEventListener('click', back);
  headActions.append(backButton);
  head.append(heading, headActions);

  const body = create('div', 'stage-map__body');
  const chart = create('section', 'stage-map__chart');
  const worldLabel = create('label', 'stage-map__area-label', '지역');
  const world = create('select', 'stage-map__area');
  worldLabel.append(world);
  for (const area of areas) world.add(new Option(area, area));
  world.value = areaName(selected);
  const compass = create('span', 'stage-map__compass');
  compass.setAttribute('aria-hidden', 'true');
  const compassBase = icon('map-compass-base.png');
  compassBase.className = 'stage-map__compass-base';
  const compassNeedle = icon('map-compass-needle.png');
  compassNeedle.className = 'stage-map__compass-needle';
  compass.append(compassBase, compassNeedle);
  const chartHead = create('div', 'stage-map__chart-head');
  chartHead.append(worldLabel, compass);
  const grid = create('div', 'stage-map__grid');
  grid.setAttribute('role', 'group');
  chart.append(chartHead, grid);

  const info = create('section', 'stage-map__detail');
  info.setAttribute('aria-live', 'polite');
  body.append(chart, info);
  screen.append(head, body);
  root.append(screen);

  function drawDetails(): void {
    const record = progress.getLevel(selected.id);
    const code = create('strong', 'stage-map__number', stageCode(selected));
    const name = create('h2', 'stage-map__name', stageName(selected));
    const heading = create('div', 'stage-map__detail-head');
    heading.append(code, name);
    const recordLine = create('div', 'stage-map__record');
    if (record) {
      recordLine.append(create('span', '', '최고 점수 ' + Math.round(record.bestScore) + '점'));
      if (record.bestStars !== null) {
        const stars = create('span', 'stage-map__stars');
        stars.setAttribute('role', 'img');
        stars.setAttribute('aria-label', '별 ' + record.bestStars + '개');
        for (let n = 0; n < Math.max(3, record.bestStars); n++) {
          stars.append(icon(n < record.bestStars ? 'stage-rank-star.png' : 'stage-rank-star-unearned.png'));
        }
        recordLine.append(stars);
      }
    } else {
      const load = progress.getLoadStatus();
      recordLine.textContent = load === 'invalid' || load === 'unavailable'
        ? '플레이 기록을 불러올 수 없습니다' : '첫 도전';
    }
    const address = gameUrl(selected, chef);
    info.replaceChildren(heading, recordLine);
    if (address) {
      const link = create('a', 'stage-map__play');
      link.href = address;
      const playLabel = create(
        'span',
        'stage-map__play-label',
        selected.implementation === 'available' ? '플레이 시작' : '미리 플레이'
      );
      link.append(playLabel);
      info.append(link);
    } else {
      const locked = create('button', 'stage-map__play');
      locked.type = 'button';
      locked.disabled = true;
      const lockedLabel = create('span', 'stage-map__play-label', '준비 중');
      locked.append(lockedLabel);
      info.append(locked);
    }
  }

  function drawStages(): void {
    const entries = levels.filter(e => areaName(e) === world.value);
    grid.replaceChildren();
    grid.setAttribute('aria-label', world.value + ' 스테이지');
    for (const entry of entries) {
      const btn = create('button', 'stage-map__tile');
      btn.type = 'button';
      btn.dataset.level = entry.id;
      btn.dataset.state = entry.implementation;
      btn.setAttribute('aria-pressed', String(entry.id === selected.id));
      btn.setAttribute('aria-label', stageCode(entry) + ' ' + stageName(entry) +
        (entry.implementation === 'planned' ? ' 준비 중' : ''));
      btn.append(create('strong', 'stage-map__tile-number', stageCode(entry)));
      const status = entry.implementation === 'planned' ? '준비 중'
        : entry.implementation === 'candidate' ? '미리 플레이' : '플레이';
      btn.append(create('span', 'stage-map__tile-status', status));
      btn.addEventListener('click', () => {
        selected = entry;
        for (const other of grid.querySelectorAll('button')) {
          other.setAttribute('aria-pressed', String(other === btn));
        }
        drawDetails();
      });
      grid.append(btn);
    }
    drawDetails();
  }

  world.addEventListener('change', () => {
    const first = levels.find(entry => areaName(entry) === world.value);
    if (first) { selected = first; drawStages(); }
  });
  grid.addEventListener('keydown', event => {
    const buttons = [...grid.querySelectorAll('button')];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const target = buttons[Math.min(buttons.length - 1, Math.max(0, index + offset))];
    target.focus();
    target.click();
  });
  drawStages();
}
