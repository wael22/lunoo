import { api } from './api';
import type { User, ClassGroup, FollowRequest, Notification } from '@/types';

export const usersService = {
  async getUsers(): Promise<User[]> {
    const { data } = await api.get('/api/users');
    return data;
  },

  // Admin
  async createUser(payload: Partial<User> & { password?: string }): Promise<{ status: string }> {
    const { data } = await api.post('/api/admin/users', payload);
    return data;
  },
  async updateUser(id: number, payload: Partial<User> & { password?: string }): Promise<{ status: string }> {
    const { data } = await api.put(`/api/admin/users/${id}`, payload);
    return data;
  },
  async toggleUser(id: number): Promise<{ status: string; is_active: number }> {
    const { data } = await api.patch(`/api/admin/users/${id}/toggle`);
    return data;
  },
  async deleteUser(id: number): Promise<{ status: string }> {
    const { data } = await api.delete(`/api/admin/users/${id}`);
    return data;
  },
  async resetPassword(id: number, password: string): Promise<{ status: string }> {
    const { data } = await api.post(`/api/admin/users/${id}/reset-password`, { password });
    return data;
  },

  // Classes
  async getClasses(): Promise<ClassGroup[]> {
    const { data } = await api.get('/api/classes');
    return data;
  },
  async createClass(name: string): Promise<{ status: string; invite_code: string }> {
    const { data } = await api.post('/api/classes', { name });
    return data;
  },
  async deleteClass(id: number): Promise<{ status: string }> {
    const { data } = await api.delete(`/api/classes/${id}`);
    return data;
  },
  async addStudentToClass(classId: number, email: string): Promise<{ status: string }> {
    const { data } = await api.post(`/api/classes/${classId}/add-student`, { email });
    return data;
  },
  async removeStudentFromClass(classId: number, studentId: number): Promise<{ status: string }> {
    const { data } = await api.delete(`/api/classes/${classId}/students/${studentId}`);
    return data;
  },
  async joinClass(code: string): Promise<{ status: string }> {
    const { data } = await api.post('/api/classes/join', { code });
    return data;
  },

  // Follow requests
  async getFollowRequests(): Promise<{ sent: FollowRequest[]; received: FollowRequest[] }> {
    const { data } = await api.get('/api/follow-requests');
    return data;
  },
  async sendFollowRequest(email: string): Promise<{ status: string }> {
    const { data } = await api.post('/api/follow-requests', { email });
    return data;
  },
  async respondFollowRequest(id: number, action: 'accepted' | 'rejected'): Promise<{ status: string }> {
    const { data } = await api.patch(`/api/follow-requests/${id}`, { action });
    return data;
  },
  async deleteFollowRequest(id: number): Promise<{ status: string }> {
    const { data } = await api.delete(`/api/follow-requests/${id}`);
    return data;
  },

  // Admin relations
  async getRelations(): Promise<any[]> {
    const { data } = await api.get('/api/admin/relations');
    return data;
  },
  async createRelation(payload: { from_email: string; to_email: string; relation_type: string; status: string }): Promise<{ status: string }> {
    const { data } = await api.post('/api/admin/relations', payload);
    return data;
  },
  async updateRelation(id: number, status: string): Promise<{ status: string }> {
    const { data } = await api.put(`/api/admin/relations/${id}`, { status });
    return data;
  },
  async deleteRelation(id: number): Promise<{ status: string }> {
    const { data } = await api.delete(`/api/admin/relations/${id}`);
    return data;
  },
  async getMyStudents(): Promise<{ id: number; nom_enfant: string; email: string }[]> {
    const { data } = await api.get('/api/my-students');
    return data;
  },

  // Notifications
  async getNotifications(): Promise<Notification[]> {
    const { data } = await api.get('/api/notifications');
    return data;
  },
  async markNotificationRead(id: number): Promise<void> {
    await api.patch(`/api/notifications/${id}/read`);
  },
  async markAllNotificationsRead(): Promise<void> {
    await api.post('/api/notifications/read-all');
  },
};
