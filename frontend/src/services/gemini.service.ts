import { api } from './api';
import type { GeminiBilanResponse, GeminiEvaluateResponse, GeminiStoryResponse } from '@/types';

export const geminiService = {
  async generateStory(mots: string, lang: 'ar' | 'fr' = 'ar', level: string = '1'): Promise<GeminiStoryResponse> {
    const { data } = await api.post('/api/gemini/story', { mots, lang, level });
    return data;
  },

  async evaluateAnswer(texte: string, question: string, reponse: string, expected?: string): Promise<GeminiEvaluateResponse> {
    const { data } = await api.post('/api/gemini/evaluate', { texte, question, reponse, expected });
    return data;
  },

  async generateBilan(payload: {
    nom: string;
    time: number;
    blinks: number;
    dist: number;
    heatmap: string;
    coins: number;
  }): Promise<GeminiBilanResponse> {
    const { data } = await api.post('/api/gemini/bilan', payload);
    return data;
  },
};
