import { api } from './api';
import type { EyeSettings } from '@/types';

export const settingsService = {
  async getSettings(nom: string): Promise<EyeSettings> {
    const { data } = await api.get(`/api/settings/${encodeURIComponent(nom)}`);
    return data;
  },

  async saveSettings(nom: string, yeux: number, dist: number): Promise<void> {
    await api.post('/api/settings', { nom, yeux, dist });
  },
};
