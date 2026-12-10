const HARAKAT_REGEX = /[\u064B-\u0652]/g;
const PUNCTUATION_REGEX = /[.!?؟،,;:\-—]/g;

export function cleanWord(word: string): string {
  return word.replace(/[🛑⏱️/]/g, '').trim();
}

export function stripPunctuation(text: string): string {
  return text.replace(PUNCTUATION_REGEX, '');
}

export function splitSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  return trimmed.match(/[^.!?؟\n]+[.!?؟\n]*/g) || [trimmed];
}

export interface WordToken {
  raw: string;
  clean: string;
  isHidden: boolean;
}

export function parseSentenceWords(sentence: string): WordToken[] {
  return sentence
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      const isHidden = raw.startsWith('{') && raw.endsWith('}') && raw.length > 2;
      const stripped = isHidden ? raw.slice(1, -1) : raw;
      return {
        raw,
        clean: cleanWord(stripped),
        isHidden,
      };
    });
}

/**
 * Splits a French or Arabic word into syllable-like visual chunks for dyslexia support.
 */
export function splitSyllables(word: string): string[] {
  const isArabic = /[\u0600-\u06FF]/.test(word);
  if (isArabic) {
    const letters = Array.from(word);
    const chunks: string[] = [];
    let current = '';
    for (let i = 0; i < letters.length; i++) {
      current += letters[i];
      const next = letters[i + 1];
      if (next && HARAKAT_REGEX.test(next)) {
        continue;
      }
      if (current.replace(HARAKAT_REGEX, '').length >= 2 || i === letters.length - 1) {
        chunks.push(current);
        current = '';
      }
    }
    if (current) chunks.push(current);
    return chunks.length > 0 ? chunks : [word];
  }

  // French simple vowel-cluster syllable heuristic
  const parts = word.match(/[^aeiouyàâäéèêëîïôöùûüç]*[aeiouyàâäéèêëîïôöùûü]+(?:[^aeiouyàâäéèêëîïôöùûü](?![aeiouyàâäéèêëîïôöùûü]))?/gi);
  return parts && parts.length > 0 ? parts : [word];
}

function wordDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const curr = [i];
    for (let j = 1; j <= n; j++) {
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = curr;
  }
  return prev[n];
}

export function computeSimilarity(spoken: string, target: string): number {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(HARAKAT_REGEX, '')
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .trim();

  const spokenWords = normalize(spoken).split(/\s+/).filter(Boolean);
  const targetWords = normalize(target).split(/\s+/).filter(Boolean);
  if (targetWords.length === 0) return 0;

  const used = new Set<number>();
  let matches = 0;
  for (const sw of spokenWords) {
    let bestIdx = -1, bestDist = Infinity;
    for (let i = 0; i < targetWords.length; i++) {
      if (used.has(i)) continue;
      const d = wordDistance(sw, targetWords[i]);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    if (bestIdx >= 0) {
      const maxLen = Math.max(sw.length, targetWords[bestIdx].length);
      if (bestDist <= Math.max(1, Math.floor(maxLen * 0.3))) {
        used.add(bestIdx);
        matches++;
      }
    }
  }
  return Math.min(100, Math.round((matches / targetWords.length) * 100));
}

export interface TypographySegment {
  text: string;
  type: 'normal' | 'article' | 'vowel' | 'shadda';
}

const ARABIC_SHORT_VOWELS = /[ً-ِْ]/;
const SHADDA = 'ّ';

export function enrichArabicTypography(word: string): TypographySegment[] {
  if (!/[؀-ۿ]/.test(word)) return [{ text: word, type: 'normal' }];

  const segments: TypographySegment[] = [];
  let remaining = word;

  if (remaining.startsWith('ال')) {
    segments.push({ text: 'ال', type: 'article' });
    remaining = remaining.slice(2);
  }

  let current = '';
  for (const ch of remaining) {
    if (ch === SHADDA) {
      if (current) segments.push({ text: current, type: 'normal' });
      current = '';
      segments.push({ text: ch, type: 'shadda' });
    } else if (ARABIC_SHORT_VOWELS.test(ch)) {
      if (current) segments.push({ text: current, type: 'normal' });
      current = '';
      segments.push({ text: ch, type: 'vowel' });
    } else {
      current += ch;
    }
  }
  if (current) segments.push({ text: current, type: 'normal' });

  return segments;
}

export function resolveLessonImageUrl(url: string): string {
  if (!url || !url.includes('http')) return '';
  if (url.includes('file/d/')) {
    const id = url.split('file/d/')[1]?.split('/')[0];
    return id ? `https://lh3.googleusercontent.com/d/${id}` : url;
  }
  return url;
}
