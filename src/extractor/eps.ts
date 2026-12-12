import { animeNumId, siteAjax } from '../fetch';
import { validationError } from '../utils/errors';

export interface Episode {
  title: string | null;
  alternativeTitle: string | null;
  id: string | null;
  isFiller: boolean;
  episodeNumber: number;
  sub: boolean;
  dub: boolean;
  embedId: string | null;
  aniId: string | null;
  malId: string | null;
  fxSub: string | null;
  fxDub: string | null;
}

export interface EpisodeJson {
  id?: string | number;
  number?: number;
  titles?: { en?: string; romaji?: string; ja?: string };
  title?: string | null;
  alternativeTitle?: string | null;
  sub?: boolean;
  dub?: boolean;
  embed_id?: string | number;
  ani?: string;
  mal?: string;
  filler?: boolean;
  flixera?: { sub?: string; dub?: string };
}

interface EpisodesAjaxResponse {
  status: number;
  result: string;
}

export const extractEpisodes = (html: string): Episode[] => {
  if (typeof html !== 'string' || !html) return [];
  const episodes: Episode[] = [];
  const anchorRegex = /<a\b[^>]*\bclass="[^"]*\bep-item\b[^"]*"[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    const tag = match[0];
    const getAttr = (name: string): string | null => {
      const r = new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i').exec(tag);
      return r ? r[1] : null;
    };
    const num = parseInt(getAttr('data-number') || '', 10);
    const embedId = getAttr('data-id');
    const sub = getAttr('data-sub') === '1';
    const dub = getAttr('data-dub') === '1';
    const title = getAttr('title');
    episodes.push({
      title: title || null,
      alternativeTitle: null,
      id: embedId,
      isFiller: false,
      episodeNumber: Number.isFinite(num) && num > 0 ? num : episodes.length + 1,
      sub,
      dub,
      embedId,
      aniId: null,
      malId: null,
      fxSub: null,
      fxDub: null,
    });
  }
  return episodes;
};

export const getEpisodes = async (id: string): Promise<Episode[]> => {
  let data: EpisodesAjaxResponse;
  try {
    data = await siteAjax<EpisodesAjaxResponse>(
      `/ajax/episodes?id=${encodeURIComponent(animeNumId(id))}`,
      `/watch/${id}?ep=1`
    );
  } catch (err: unknown) {
    throw new validationError(err instanceof Error ? err.message : 'make sure the id is correct', {
      validIdEX: 'one-piece-12',
    });
  }
  if (!data || data.status !== 200 || typeof data.result !== 'string') {
    throw new validationError('make sure the id is correct', { validIdEX: 'one-piece-12' });
  }
  return extractEpisodes(data.result);
};
