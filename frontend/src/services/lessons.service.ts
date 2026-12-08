import { api } from './api';
import type { Lesson } from '@/types';

export const lessonsService = {
  async getLessons(niveau: string = 'all'): Promise<Lesson[]> {
    const { data } = await api.get('/api/lessons', { params: { niveau } });
    return data;
  },

  async getAllForAdmin(): Promise<Lesson[]> {
    const { data } = await api.get('/api/lessons/all');
    return data;
  },

  async createLesson(payload: Omit<Lesson, 'id'>): Promise<{ status: string; id: number }> {
    const { data } = await api.post('/api/lessons', payload);
    return data;
  },

  async updateLesson(id: number, payload: Omit<Lesson, 'id'>): Promise<{ status: string }> {
    const { data } = await api.put(`/api/lessons/${id}`, payload);
    return data;
  },

  async deleteLesson(id: number): Promise<{ status: string }> {
    const { data } = await api.delete(`/api/lessons/${id}`);
    return data;
  },

  async updateLessonText(id: number, texte: string): Promise<{ status: string }> {
    const { data } = await api.post('/api/lessons/update_text', { id, texte });
    return data;
  },

  async getTextByTitle(titre: string): Promise<string> {
    const { data } = await api.post('/api/lessons/by_title', { titre });
    return data.texte || '';
  },

  async getTtsAudio(text: string, lang: 'ar' | 'fr'): Promise<string> {
    const { data } = await api.post('/api/tts', { text, lang });
    return data.audio;
  },
};
