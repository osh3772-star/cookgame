export type CampaignPlayerMode = 'solo' | 'coop' | 'coop-3' | 'coop-4';
export type CampaignInputLayout = 'keyboard_pad' | 'pad_pad' | 'keyboard_keyboard';

export interface CampaignLaunchOptions {
  readonly quality: 'low' | 'high';
  readonly playerMode: CampaignPlayerMode;
  readonly inputLayout?: CampaignInputLayout;
}

export function readCampaignLaunchOptions(search: string): CampaignLaunchOptions {
  const params = new URLSearchParams(search);
  const players = params.get('players');
  return {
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
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}${hash}`;
}
