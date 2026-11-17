export type CampaignPlayerMode = 'solo' | 'coop';

export interface CampaignLaunchOptions {
  readonly quality: 'low' | 'high';
  readonly playerMode: CampaignPlayerMode;
}

export function readCampaignLaunchOptions(search: string): CampaignLaunchOptions {
  const params = new URLSearchParams(search);
  return {
    quality: params.get('quality') === 'high' ? 'high' : 'low',
    playerMode: params.get('players') === '2' ? 'coop' : 'solo',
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
  if (options.playerMode === 'coop') params.set('players', '2');
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}${hash}`;
}
