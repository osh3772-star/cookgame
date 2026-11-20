export type CampaignPlayerMode = 'solo' | 'coop' | 'coop-3' | 'coop-4';
export type CampaignInputLayout = 'keyboard_pad' | 'pad_pad' | 'keyboard_keyboard';

/** Chef ids accepted by the frontend chef selection (`#chef`). */
export type CampaignChefId = 'default' | 'glasses';

/** Query keys that carry the chef chosen for each local player seat. */
export const CAMPAIGN_CHEF_QUERY_KEYS = ['chef', 'chef2', 'chef3', 'chef4'] as const;

export type CampaignChefSeatKey = (typeof CAMPAIGN_CHEF_QUERY_KEYS)[number];

/** Per-seat chef selection; seats absent from the selection keep their default chef. */
export type CampaignChefSelection = Readonly<
  Partial<Record<CampaignChefSeatKey, CampaignChefId>>
>;

export interface CampaignLaunchOptions {
  readonly quality: 'low' | 'high';
  readonly playerMode: CampaignPlayerMode;
  readonly inputLayout?: CampaignInputLayout;
  /** Optional chef selection preserved from the menu URL and forwarded to stage links. */
  readonly chefs?: CampaignChefSelection;
}

function normalizeChefId(raw: string | null): CampaignChefId | null {
  if (raw === null) return null;
  const normalized = raw.trim().toLowerCase();
  return normalized === 'default' || normalized === 'glasses' ? normalized : null;
}

function readChefSelection(params: URLSearchParams): CampaignChefSelection | undefined {
  let selection: Partial<Record<CampaignChefSeatKey, CampaignChefId>> | null = null;
  for (const key of CAMPAIGN_CHEF_QUERY_KEYS) {
    const chef = normalizeChefId(params.get(key));
    if (chef === null) continue;
    selection ??= {};
    selection[key] = chef;
  }
  return selection ?? undefined;
}

export function readCampaignLaunchOptions(search: string): CampaignLaunchOptions {
  const params = new URLSearchParams(search);
  const players = params.get('players');
  const options: CampaignLaunchOptions = {
    quality: params.get('quality') === 'high' ? 'high' : 'low',
    inputLayout:
      params.get('coop') === 'pads'
        ? 'pad_pad'
        : params.get('coop') === 'keys'
          ? 'keyboard_keyboard'
          : 'keyboard_pad',
    playerMode:
      players === '2'
        ? 'coop'
        : players === '3'
          ? 'coop-3'
          : players === '4'
            ? 'coop-4'
            : 'solo',
  };
  const chefs = readChefSelection(params);
  return chefs ? { ...options, chefs } : options;
}

export function withCampaignLaunchOptions(
  rawHref: string,
  options: CampaignLaunchOptions,
): string {
  const hashIndex = rawHref.indexOf('#');
  const beforeHash = hashIndex >= 0 ? rawHref.slice(0, hashIndex) : rawHref;
  const hash = hashIndex >= 0 ? rawHref.slice(hashIndex) : '';
  const queryIndex = beforeHash.indexOf('?');
  const path = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(path)) return rawHref;

  const params = new URLSearchParams(queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : '');
  params.set('quality', options.quality);
  params.delete('players');
  params.delete('coop');
  const players =
    options.playerMode === 'coop'
      ? '2'
      : options.playerMode === 'coop-3'
        ? '3'
        : options.playerMode === 'coop-4'
          ? '4'
          : null;
  if (players) params.set('players', players);
  if (players && options.inputLayout === 'pad_pad') params.set('coop', 'pads');
  if (players && options.inputLayout === 'keyboard_keyboard') params.set('coop', 'keys');
  if (options.chefs) {
    for (const key of CAMPAIGN_CHEF_QUERY_KEYS) {
      const chef = options.chefs[key];
      if (chef) params.set(key, chef);
    }
  }
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}${hash}`;
}
