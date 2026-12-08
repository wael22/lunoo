import { describe, expect, it } from 'vitest';
import {
  computeSimilarity,
  parseSentenceWords,
  resolveLessonImageUrl,
  splitSentences,
  splitSyllables,
} from '@/utils/reading';

describe('reading utilities', () => {
  it('splits Arabic and French sentences accurately', () => {
    expect(splitSentences('مرحباً! كيف حالك؟')).toHaveLength(2);
    expect(splitSentences('Bonjour. Comment vas-tu ?')).toHaveLength(2);
  });

  it('parses hidden words wrapped in braces', () => {
    const tokens = parseSentenceWords('Le {petit} chat');
    expect(tokens).toHaveLength(3);
    expect(tokens[1]).toMatchObject({ clean: 'petit', isHidden: true });
    expect(tokens[0].isHidden).toBe(false);
  });

  it('splits French and Arabic words into syllables', () => {
    expect(splitSyllables('chocolat').length).toBeGreaterThan(1);
    expect(splitSyllables('مدرسة').length).toBeGreaterThan(1);
  });

  it('computes similarity ignoring harakat and punctuation', () => {
    expect(computeSimilarity('مرحبا بكم', 'مَرْحَباً بِكُمْ!')).toBe(100);
  });

  it('resolves Google Drive image URLs cleanly', () => {
    const driveUrl = 'https://drive.google.com/file/d/abc123XYZ/view';
    expect(resolveLessonImageUrl(driveUrl)).toBe('https://lh3.googleusercontent.com/d/abc123XYZ');
  });
});
