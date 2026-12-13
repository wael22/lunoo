import { api } from './api';
import type { DifficultWord, GamificationState, SessionRecord } from '@/types';

export const sessionsService = {
  async saveSession(payload: {
    nom: string;
    matricule: string;
    titre: string;
    time: number;
    blinks: number;
    dist: number;
    heatmap: string;
  }): Promise<void> {
    await api.post('/api/sessions', payload);
  },

  async getStudentSessions(nom: string): Promise<SessionRecord[]> {
    const { data } = await api.get(`/api/sessions/${encodeURIComponent(nom)}`);
    return data;
  },

  async saveDifficultWord(payload: {
    nom: string;
    matricule: string;
    mot: string;
    titre_lecon: string;
  }): Promise<void> {
    await api.post('/api/difficult-words', payload);
  },

  async getDifficultWords(nom: string): Promise<DifficultWord[]> {
    const { data } = await api.get(`/api/difficult-words/${encodeURIComponent(nom)}`);
    return data;
  },

  async getGamification(nom: string): Promise<GamificationState> {
    const { data } = await api.get(`/api/gamification/${encodeURIComponent(nom)}`);
    return data;
  },

  async saveGamification(state: GamificationState): Promise<void> {
    await api.post('/api/gamification', state);
  },

  async getStudentsProgress(): Promise<Record<string, { sessions: number; total_time: number }>> {
    const { data } = await api.get('/api/students-progress');
    return data;
  },

  async logGuardianEvent(payload: {
    nom_eleve: string;
    event_type: 'distraction' | 'too_close' | 'fatigue' | 'slowdown' | 'blink_spike';
    details?: string;
  }): Promise<void> {
    await api.post('/api/guardian/events', payload);
  },
};
