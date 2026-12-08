import { api } from './api';
import type { User, UserRole } from '@/types';

export const authService = {
  async login(identifier: string, password: string): Promise<User> {
    const { data } = await api.post('/api/auth/login', { identifier, password });
    return data.user;
  },

  async register(payload: {
    parent: string;
    enfant: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<{ status: string; user?: User }> {
    const { data } = await api.post('/api/auth/register', payload);
    return data;
  },

  async logout(): Promise<void> {
    await api.post('/api/auth/logout');
  },

  async me(): Promise<User | null> {
    try {
      const { data } = await api.get('/api/auth/me');
      return data.user;
    } catch {
      return null;
    }
  },
};
