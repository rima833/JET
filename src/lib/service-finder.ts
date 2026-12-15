import type { Service } from '@/types/database';

export interface ServiceMatchResult {
  service: Service;
  score: number;
  matchedTerms: string[];
}

const STOP_WORDS = new Set([
  'i',
  'me',
  'my',
  'we',
  'our',
  'you',
  'a',
  'an',
  'the',
  'to',
  'for',
  'of',
  'in',
  'on',
  'at',
  'with',
  'and',
  'or',
  'need',
  'want',
  'help',
  'please',
  'can',
  'could',
  'would',
  'like',
  'looking',
  'some',
  'do',
  'get',
  'make',
  'abuja',
  'juplex',
]);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(input: string): string[] {
  return normalizeText(input)
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function findMatchingServices(
  rawQuery: string,
  publishedServices: Service[],
  limit = 6
): ServiceMatchResult[] {
  const normalizedQuery = normalizeText(rawQuery);
  if (!normalizedQuery) return [];

  const tokens = tokenize(rawQuery);
  const results: ServiceMatchResult[] = [];

  for (const service of publishedServices) {
    if (!service.is_published) continue;

    let score = 0;
    const matchedTerms = new Set<string>();

    const titleNorm = normalizeText(service.title);
    const categoryNorm = normalizeText(service.category);
    const shortNorm = normalizeText(service.short_description);
    const fullNorm = normalizeText(service.full_description);
    const featuresNorm = service.features.map(normalizeText).join(' ');
    const keywords = service.keywords.map(normalizeText);
    const synonyms = service.synonyms.map(normalizeText);

    // Exact phrase boosts
    if (titleNorm.includes(normalizedQuery)) {
      score += 25;
      matchedTerms.add(service.title);
    }

    for (const syn of synonyms) {
      if (!syn) continue;
      if (normalizedQuery.includes(syn) || syn.includes(normalizedQuery)) {
        score += 22;
        matchedTerms.add(syn);
      }
    }

    for (const kw of keywords) {
      if (!kw) continue;
      if (normalizedQuery.includes(kw) || kw.includes(normalizedQuery)) {
        score += 18;
        matchedTerms.add(kw);
      }
    }

    // Token-level scoring
    for (const token of tokens) {
      const stem = token.length > 4 ? token.slice(0, -1) : token;

      if (titleNorm.includes(token)) {
        score += 10;
        matchedTerms.add(token);
      } else if (titleNorm.includes(stem)) {
        score += 6;
        matchedTerms.add(token);
      }

      if (synonyms.some((s) => s.includes(token) || s.includes(stem))) {
        score += 9;
        matchedTerms.add(token);
      }

      if (keywords.some((k) => k.includes(token) || k.includes(stem))) {
        score += 8;
        matchedTerms.add(token);
      }

      if (categoryNorm.includes(token)) {
        score += 5;
        matchedTerms.add(service.category);
      }

      if (featuresNorm.includes(token) || shortNorm.includes(token)) {
        score += 4;
        matchedTerms.add(token);
      } else if (fullNorm.includes(token)) {
        score += 2;
      }
    }

    if (score > 0) {
      results.push({
        service,
        score,
        matchedTerms: Array.from(matchedTerms).slice(0, 4),
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
