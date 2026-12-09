import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit3,
  Key,
  Menu,
  Plus,
  Power,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { usersService } from '@/services/users.service';
import type { User, UserRole } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

import lunooLogo from '@/assets/lunoo-logo.png';

const ROLES: UserRole[] = ['admin', 'teacher', 'parent', 'child'];

const roleBadgeTone: Record<string, 'primary' | 'success' | 'warning' | 'alert'> = {
  admin: 'alert',
  teacher: 'primary',
  parent: 'warning',
  child: 'success',
};

export const AdminPage: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetPwModal, setResetPwModal] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<User | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [form, setForm] = useState({
    role: 'child' as UserRole,
    nom_parent: '',
    nom_enfant: '',
    email: '',
    password: '',
  });

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: usersService.getUsers,
  });

  const createMut = useMutation({
    mutationFn: (p: typeof form) => usersService.createUser(p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); setModalOpen(false); },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, ...p }: Partial<User> & { id: number; password?: string }) =>
      usersService.updateUser(id, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); setModalOpen(false); },
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => usersService.toggleUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => usersService.deleteUser(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); setDeleteConfirm(null); },
  });

  const resetPwMut = useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      usersService.resetPassword(id, password),
    onSuccess: () => { setResetPwModal(null); setNewPassword(''); },
  });

  const openCreate = () => {
    setEditingUser(null);
    setForm({ role: 'child', nom_parent: '', nom_enfant: '', email: '', password: '' });
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setForm({
      role: u.role,
      nom_parent: u.nom_parent || '',
      nom_enfant: u.nom_enfant || '',
      email: u.email,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      const payload: Record<string, unknown> = { id: editingUser.id, role: form.role, nom_parent: form.nom_parent, nom_enfant: form.nom_enfant, email: form.email };
      if (form.password) payload.password = form.password;
      updateMut.mutate(payload as Parameters<typeof updateMut.mutate>[0]);
    } else {
      createMut.mutate(form);
    }
  };

  const filtered = users.filter((u) => {
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      u.email.toLowerCase().includes(q) ||
      (u.nom_enfant || '').toLowerCase().includes(q) ||
      (u.nom_parent || '').toLowerCase().includes(q);
    return matchRole && matchSearch;
  });

  const stats = {
    total: users.length,
    active: users.filter((u) => u.is_active !== 0).length,
    inactive: users.filter((u) => u.is_active === 0).length,
    byRole: Object.fromEntries(ROLES.map((r) => [r, users.filter((u) => u.role === r).length])),
  };

  return (
    <div className="-mx-4 sm:-mx-6 -mt-6 -mb-24 md:-mb-10 flex min-h-[calc(100vh-4rem)]">
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 bg-[#1D2445]/30 backdrop-blur-xs lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 start-0 z-50 w-56 bg-white border-e border-[#E6E1D6] flex flex-col shrink-0 transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-5 pb-2">
          <img src={lunooLogo} alt="LUNOO" className="h-8 w-auto object-contain" />
        </div>
        <div className="px-5 pb-4">
          <span className="text-[10px] font-bold tracking-widest text-[#5D6485] uppercase">Administration</span>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold bg-[#EEF2FF] text-[#2A46E6] cursor-pointer">
            <Users className="w-[18px] h-[18px]" />
            <span>{t('admin.accounts')}</span>
          </button>
        </nav>

        <div className="p-4 border-t border-[#E6E1D6]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#FF8E7A] to-[#FF6B54] flex items-center justify-center text-white text-xs font-bold shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#1D2445] truncate">Admin</div>
              <div className="text-xs text-[#5D6485]">LUNOO</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E6E1D6] px-4 sm:px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-[#FFF8E9] text-[#5D6485] cursor-pointer">
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1D2445]">{t('admin.title')}</h1>
              <p className="text-sm text-[#5D6485] hidden sm:block">{t('admin.subtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Button onClick={openCreate} size="sm">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{t('admin.newAccount')}</span>
            </Button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-[#FFF8E9]">
          {/* Stats cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <Card className="!p-4 text-center">
              <div className="text-2xl font-extrabold text-[#1D2445]">{stats.total}</div>
              <div className="text-xs text-[#5D6485] font-medium">{t('admin.totalUsers')}</div>
            </Card>
            <Card className="!p-4 text-center">
              <div className="text-2xl font-extrabold text-[#1c5c2e]">{stats.active}</div>
              <div className="text-xs text-[#5D6485] font-medium">{t('admin.activeUsers')}</div>
            </Card>
            <Card className="!p-4 text-center">
              <div className="text-2xl font-extrabold text-[#9e3320]">{stats.inactive}</div>
              <div className="text-xs text-[#5D6485] font-medium">{t('admin.inactiveUsers')}</div>
            </Card>
            <Card className="!p-4 text-center">
              <div className="flex justify-center gap-2">
                {ROLES.map((r) => (
                  <span key={r} className="text-xs font-bold">
                    <Badge tone={roleBadgeTone[r]}>{stats.byRole[r]}</Badge>
                  </span>
                ))}
              </div>
              <div className="text-xs text-[#5D6485] font-medium mt-1">{t('admin.byRole')}</div>
            </Card>
          </div>

          {/* Search + filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#5D6485] absolute top-3 start-3.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('admin.searchPlaceholder')}
                className="ps-10"
              />
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {['all', ...ROLES].map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    roleFilter === r
                      ? 'bg-[#2A46E6] text-white'
                      : 'bg-white text-[#5D6485] border border-[#E6E1D6] hover:bg-[#EEF2FF]'
                  }`}
                >
                  {r === 'all' ? t('admin.allRoles') : t(`auth.roles.${r}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Users table */}
          {isLoading ? (
            <p className="text-sm text-[#5D6485] py-8 text-center">{t('app.loading')}</p>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-[#5D6485]">
              <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">{t('admin.noUsers')}</p>
            </div>
          ) : (
            <Card className="!p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E6E1D6] bg-[#FFF8E9]/50">
                      <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('admin.colName')}</th>
                      <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('admin.colEmail')}</th>
                      <th className="py-3 px-4 text-center text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('admin.colRole')}</th>
                      <th className="py-3 px-4 text-center text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('admin.colStatus')}</th>
                      <th className="py-3 px-4 text-end text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('admin.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((u) => (
                      <tr key={u.id} className="border-b border-[#E6E1D6]/50 hover:bg-[#FFF8E9]/30 transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3B6CFF] to-[#6B5BFF] flex items-center justify-center text-white text-xs font-bold shrink-0">
                              {(u.nom_enfant || u.nom_parent || '?')[0].toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-[#1D2445] truncate">{u.nom_enfant || u.nom_parent}</div>
                              {u.nom_parent && u.nom_enfant && (
                                <div className="text-xs text-[#5D6485] truncate">{u.nom_parent}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#5D6485]">{u.email}</td>
                        <td className="py-3 px-4 text-center">
                          <Badge tone={roleBadgeTone[u.role] || 'primary'}>{t(`auth.roles.${u.role}`)}</Badge>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {u.is_active !== 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1c5c2e] bg-[#E9F9ED] px-2 py-0.5 rounded-full">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#1c5c2e]" />
                              {t('admin.active')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9e3320] bg-[#FFEDE9] px-2 py-0.5 rounded-full">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#9e3320]" />
                              {t('admin.inactive')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="icon" variant="ghost" onClick={() => openEdit(u)} title={t('admin.edit')} className="h-8 w-8">
                              <Edit3 className="w-3.5 h-3.5 text-[#2A46E6]" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => toggleMut.mutate(u.id)}
                              title={u.is_active !== 0 ? t('admin.deactivate') : t('admin.activate')}
                              className="h-8 w-8"
                            >
                              <Power className={`w-3.5 h-3.5 ${u.is_active !== 0 ? 'text-[#FF8E7A]' : 'text-[#1c5c2e]'}`} />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => setResetPwModal(u)} title={t('admin.resetPassword')} className="h-8 w-8">
                              <Key className="w-3.5 h-3.5 text-[#FFC629]" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => setDeleteConfirm(u)} title={t('admin.delete')} className="h-8 w-8">
                              <Trash2 className="w-3.5 h-3.5 text-[#FF8E7A]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingUser ? t('admin.editAccount') : t('admin.newAccount')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-[#5D6485] uppercase tracking-wider mb-1.5 block">{t('admin.colRole')}</label>
            <div className="flex gap-2">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setForm({ ...form, role: r })}
                  className={`flex-1 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                    form.role === r ? 'bg-[#2A46E6] text-white' : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#dfe6ff]'
                  }`}
                >
                  {t(`auth.roles.${r}`)}
                </button>
              ))}
            </div>
          </div>
          <Input
            value={form.nom_parent}
            onChange={(e) => setForm({ ...form, nom_parent: e.target.value })}
            placeholder={t('admin.parentName')}
          />
          <Input
            value={form.nom_enfant}
            onChange={(e) => setForm({ ...form, nom_enfant: e.target.value })}
            placeholder={t('admin.childName')}
          />
          <Input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder={t('admin.colEmail')}
            required
          />
          <Input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder={editingUser ? t('admin.newPasswordOptional') : t('admin.password')}
            required={!editingUser}
          />
          <Button type="submit" className="w-full" disabled={createMut.isPending || updateMut.isPending}>
            {editingUser ? t('app.save') : t('admin.create')}
          </Button>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal open={!!resetPwModal} onClose={() => { setResetPwModal(null); setNewPassword(''); }} title={t('admin.resetPassword')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (resetPwModal) resetPwMut.mutate({ id: resetPwModal.id, password: newPassword });
          }}
          className="space-y-4"
        >
          <p className="text-sm text-[#5D6485]">
            {t('admin.resetPasswordFor', { name: resetPwModal?.nom_enfant || resetPwModal?.email })}
          </p>
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t('admin.newPassword')}
            required
            minLength={4}
          />
          <Button type="submit" className="w-full" disabled={resetPwMut.isPending}>
            {t('admin.resetPassword')}
          </Button>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} title={t('admin.confirmDelete')}>
        <div className="space-y-4">
          <p className="text-sm text-[#5D6485]">
            {t('admin.confirmDeleteText', { name: deleteConfirm?.nom_enfant || deleteConfirm?.email })}
          </p>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteConfirm(null)}>
              {t('admin.cancel')}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => deleteConfirm && deleteMut.mutate(deleteConfirm.id)}
              disabled={deleteMut.isPending}
            >
              {t('admin.delete')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
