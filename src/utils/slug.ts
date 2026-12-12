import { getHtml } from '../fetch';
import { extractDetailpage } from '../extractor/detail';
import { extractListPage } from '../extractor/list';

/**
 * Upstream reads the last hyphen segment of a slug as a numeric anime id.
 * A title slug that ends with a season/part number ("…-season-2") therefore
 * resolves to the anime whose id equals that number. When that happens we look
 * the real slug up through the search page and cache the result.
 */

const CACHE_TTL = 30 * 60 * 1000;
const cache = new Map<string, { slug: string; at: number }>();

const normalize = (value: string) => value.trim().toLowerCase();

/** True when `candidate` is `slug` followed by a numeric id. */
const isSlugOf = (candidate: string, slug: string): boolean => {
  const c = normalize(candidate);
  const s = normalize(slug);
  if (c === s) return true;
  if (!c.startsWith(`${s}-`)) return false;
  return /^\d+$/.test(c.slice(s.length + 1));
};

const stripNumericId = (slug: string) => normalize(slug).replace(/-\d+$/, '');

/** Look for the full slug (with its numeric id) on the search page. */
const findCanonical = async (slug: string): Promise<string | null> => {
  const keyword = stripNumericId(slug).replace(/-/g, ' ');
  if (!keyword) return null;
  const result = await getHtml(`/search?keyword=${encodeURIComponent(keyword)}`);
  if (!result.success || !result.data) return null;

  const matches = extractListPage(result.data)
    .response.map(item => item.id)
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .filter(id => isSlugOf(id, slug))
    .sort((a, b) => a.length - b.length);

  return matches[0] ?? null;
};

/**
 * Return the slug that really points at the requested anime.
 * `detailId` is the `id` of the page upstream already served, when known.
 */
export const resolveAnimeSlug = async (
  slug: string,
  detailId?: string | null
): Promise<string> => {
  const cached = cache.get(normalize(slug));
  if (cached && Date.now() - cached.at < CACHE_TTL) return cached.slug;

  let actualId = detailId ?? null;
  if (!actualId) {
    const page = await getHtml(`/${slug}`);
    if (page.success && page.data) {
      actualId = extractDetailpage(page.data).id ?? null;
    }
  }

  let resolved = slug;
  if (actualId && !isSlugOf(actualId, slug)) {
    const canonical = await findCanonical(slug);
    if (canonical) resolved = canonical;
  }

  cache.set(normalize(slug), { slug: resolved, at: Date.now() });
  return resolved;
};
