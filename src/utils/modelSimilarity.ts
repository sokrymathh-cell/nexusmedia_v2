import { Model } from '../types';

export type MatchType = 'exact' | 'normalized' | 'similar';

export interface ModelNameMatch {
  model: Model;
  matchType: MatchType;
  similarity: number;
  reason: string;
}

export interface DuplicateCatalogPair {
  id: string;
  modelA: Model;
  modelB: Model;
  matchType: MatchType;
  similarity: number;
  reason: string;
}

export function normalizeSpaces(value: string): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function compactModelName(value: string): string {
  return (value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s\-_.''"`~!?@#$%^&*()+=[\]{}|\\/:;<>]+/g, '');
}

function tokenizeName(value: string): string[] {
  return (value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[\s\-_.''"`/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const alen = a.length;
  const blen = b.length;
  if (alen === 0) return blen;
  if (blen === 0) return alen;

  const prev = new Array(blen + 1);
  const curr = new Array(blen + 1);
  for (let j = 0; j <= blen; j++) prev[j] = j;

  for (let i = 1; i <= alen; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= blen; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= blen; j++) prev[j] = curr[j];
  }
  return prev[blen];
}

export function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  const dist = levenshteinDistance(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

export function compareModelNames(
  inputRaw: string,
  candidateRaw: string
): { matchType: MatchType; similarity: number; reason: string } | null {
  const normInput = normalizeSpaces(inputRaw);
  const normCandidate = normalizeSpaces(candidateRaw);
  if (!normInput || !normCandidate) return null;

  if (normInput === normCandidate) {
    return {
      matchType: 'exact',
      similarity: 100,
      reason: 'Exact duplicate name',
    };
  }

  const compactInput = compactModelName(inputRaw);
  const compactCandidate = compactModelName(candidateRaw);
  if (compactInput.length >= 2 && compactInput === compactCandidate) {
    return {
      matchType: 'normalized',
      similarity: 98,
      reason: 'Same name (spacing / punctuation difference)',
    };
  }

  if (compactInput.length < 2 || compactCandidate.length < 2) {
    return null;
  }

  // Check substring containment (e.g., "Melanie" vs "Melanie Marie")
  const shorterLen = Math.min(compactInput.length, compactCandidate.length);
  const longerLen = Math.max(compactInput.length, compactCandidate.length);
  if (
    shorterLen >= 3 &&
    (compactCandidate.includes(compactInput) || compactInput.includes(compactCandidate))
  ) {
    const ratio = shorterLen / longerLen;
    const sim = Math.round(Math.max(72, Math.min(95, ratio * 98)));
    return {
      matchType: 'similar',
      similarity: sim,
      reason: 'Partial / contained model name',
    };
  }

  // Check fuzzy edit distance on compact strings and space-normalized strings
  const simCompact = stringSimilarity(compactInput, compactCandidate);
  const simNorm = stringSimilarity(normInput, normCandidate);
  const bestEditSim = Math.max(simCompact, simNorm);

  // Allow 1-character typo on short 3-4 char names (e.g., "Aixi" vs "Aixu" or "Yui" vs "Yuu")
  const compactDist = levenshteinDistance(compactInput, compactCandidate);
  if (bestEditSim >= 0.68 || (shorterLen >= 3 && compactDist <= 1)) {
    const score = Math.round(Math.max(bestEditSim * 100, compactDist === 1 ? 75 : 68));
    return {
      matchType: 'similar',
      similarity: Math.min(97, score),
      reason: 'Similar spelling',
    };
  }

  // Check shared tokens (e.g. "Melanie Marie" vs "Marie Ann")
  const tokensA = tokenizeName(inputRaw);
  const tokensB = tokenizeName(candidateRaw);
  if (tokensA.length > 0 && tokensB.length > 0) {
    const shared = tokensA.filter((t) =>
      tokensB.some((tb) => tb === t || (t.length >= 4 && tb.length >= 4 && levenshteinDistance(t, tb) <= 1))
    );
    if (shared.length > 0) {
      const ratio = shared.length / Math.max(tokensA.length, tokensB.length);
      const score = Math.round(Math.max(66, Math.min(92, ratio * 95)));
      return {
        matchType: 'similar',
        similarity: score,
        reason: `Shares name part ("${shared[0]}")`,
      };
    }
  }

  return null;
}

export function findModelNameMatches(
  inputName: string,
  models: Model[],
  options?: { excludeId?: string | null; includeVaulted?: boolean }
): {
  duplicates: ModelNameMatch[];
  similar: ModelNameMatch[];
} {
  const { excludeId = null, includeVaulted = false } = options || {};
  const trimmed = (inputName || '').trim();
  if (trimmed.length < 2) {
    return { duplicates: [], similar: [] };
  }

  const duplicates: ModelNameMatch[] = [];
  const similar: ModelNameMatch[] = [];

  for (const model of models) {
    if (excludeId && model.id === excludeId) continue;
    if (!includeVaulted && model.isVaulted) continue;

    const match = compareModelNames(trimmed, model.name);
    if (!match) continue;

    const item: ModelNameMatch = {
      model,
      ...match,
    };

    if (match.matchType === 'exact' || match.matchType === 'normalized') {
      duplicates.push(item);
    } else {
      similar.push(item);
    }
  }

  duplicates.sort((a, b) => b.similarity - a.similarity || a.model.name.localeCompare(b.model.name));
  similar.sort((a, b) => b.similarity - a.similarity || a.model.name.localeCompare(b.model.name));

  return { duplicates, similar };
}

export function findCatalogDuplicatePairs(
  models: Model[],
  includeVaulted = false
): DuplicateCatalogPair[] {
  const visible = models.filter((m) => includeVaulted || !m.isVaulted);
  const pairs: DuplicateCatalogPair[] = [];

  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i];
      const b = visible[j];
      const match = compareModelNames(a.name, b.name);
      if (!match) continue;
      if (match.matchType === 'similar' && match.similarity < 70) continue;

      pairs.push({
        id: `${a.id}__${b.id}`,
        modelA: a,
        modelB: b,
        matchType: match.matchType,
        similarity: match.similarity,
        reason: match.reason,
      });
    }
  }

  const priority = { exact: 3, normalized: 2, similar: 1 };
  pairs.sort((a, b) => {
    const pDiff = priority[b.matchType] - priority[a.matchType];
    if (pDiff !== 0) return pDiff;
    return b.similarity - a.similarity;
  });

  return pairs;
}
