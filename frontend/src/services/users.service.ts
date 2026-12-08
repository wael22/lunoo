import { api } from './api';
import type { User } from '@/types';

export const usersService = {
  async getUsers(): Promise<User[]> {
    const { data } = await api.get('/api/users');
    return data;
  },
};
