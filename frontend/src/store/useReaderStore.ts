import { create } from 'zustand';
import type { Lesson, ReadingTheme } from '@/types';

interface ReaderStore {
  customLesson: Lesson | null;
  readingLang: 'ar' | 'fr';
  theme: ReadingTheme;
  fontSize: number;
  letterSpacing: number;
  lineHeight: number;
  speed: number;
  dyslexicFont: boolean;
  syllabicMode: boolean;
  alternatingColors: boolean;
  rulerEnabled: boolean;
  tunnelEnabled: boolean;
  hidePunctuation: boolean;
  focusMode: boolean;
  paintMode: boolean;
  voiceControl: boolean;
  setCustomLesson: (lesson: Lesson | null) => void;
  setReadingLang: (lang: 'ar' | 'fr') => void;
  setTheme: (theme: ReadingTheme) => void;
  setFontSize: (v: number) => void;
  setLetterSpacing: (v: number) => void;
  setLineHeight: (v: number) => void;
  setSpeed: (v: number) => void;
  toggle: (
    key:
      | 'dyslexicFont'
      | 'syllabicMode'
      | 'alternatingColors'
      | 'rulerEnabled'
      | 'tunnelEnabled'
      | 'hidePunctuation'
      | 'focusMode'
      | 'paintMode'
      | 'voiceControl'
  ) => void;
}

export const useReaderStore = create<ReaderStore>((set) => ({
  customLesson: null,
  readingLang: 'ar',
  theme: 'light',
  fontSize: 32,
  letterSpacing: 0,
  lineHeight: 2.1,
  speed: 1.0,
  dyslexicFont: false,
  syllabicMode: false,
  alternatingColors: false,
  rulerEnabled: false,
  tunnelEnabled: false,
  hidePunctuation: false,
  focusMode: false,
  paintMode: false,
  voiceControl: false,

  setCustomLesson: (customLesson) => set({ customLesson }),
  setReadingLang: (readingLang) => set({ readingLang }),
  setTheme: (theme) => set({ theme }),
  setFontSize: (fontSize) => set({ fontSize }),
  setLetterSpacing: (letterSpacing) => set({ letterSpacing }),
  setLineHeight: (lineHeight) => set({ lineHeight }),
  setSpeed: (speed) => set({ speed }),
  toggle: (key) => set((state) => ({ [key]: !state[key] })),
}));
