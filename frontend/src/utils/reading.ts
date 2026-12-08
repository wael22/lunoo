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

export function computeSimilarity(spoken: string, target: string): number {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(HARAKAT_REGEX, '')
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .trim();

  const a = normalize(spoken).split(/\s+/).filter(Boolean);
  const b = normalize(target).split(/\s+/).filter(Boolean);
  if (b.length === 0) return 0;

  let matches = 0;
  for (const w of a) {
    if (b.includes(w)) matches++;
  }
  return Math.min(100, Math.round((matches / b.length) * 100));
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
