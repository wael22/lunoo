import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Edit3,
  Key,
  Link2,
  LogOut,
  Menu,
  Plus,
  Power,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { usersService } from '@/services/users.service';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { User, UserRole } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';

import lunooLogo from '@/assets/lunoo-logo.png';

const ROLES: UserRole[] = ['admin', 'teacher', 'parent', 'child', 'aesh'];

type AdminTab = 'users' | 'aesh' | 'relations';

const roleBadgeTone: Record<string, 'primary' | 'success' | 'warning' | 'alert'> = {
  admin: 'alert',
  teacher: 'primary',
  parent: 'warning',
  child: 'success',
  aesh: 'primary',
};

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

interface AeshUser { id: number; nom_parent: string; nom_enfant: string; email: string; is_active: number; }
interface AdminMission { id: number; aesh_id: number; eleve: string; ecole: string; type_trouble: string; jour: string; heure_debut: string; heure_fin: string; statut: string; aesh_name?: string; aesh_email?: string; }
interface AdminCandidature { id: number; aesh_id: number; statut: string; date_soumission: string; date_mise_a_jour: string; aesh_name?: string; aesh_email?: string; }
interface AdminRelation { id: number; from_user_id: number; to_user_id: number; relation_type: string; status: string; created_at: string; from_email: string; from_name: string; from_role: string; to_email: string; to_name: string; to_role: string; }

export const AdminPage: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuthStore();
  const handleLogout = async () => { await logout(); navigate('/login'); };

  const [adminTab, setAdminTab] = useState<AdminTab>('users');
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

  /* ---- AESH management state ---- */
  const [missionModal, setMissionModal] = useState(false);
  const [editingMission, setEditingMission] = useState<AdminMission | null>(null);
  const [missionForm, setMissionForm] = useState({ aesh_id: 0, eleve: '', ecole: '', type_trouble: '', jours: ['Lundi'] as string[], heure_debut: '08:30', heure_fin: '11:30', statut: 'active' });
  const [deleteMissionConfirm, setDeleteMissionConfirm] = useState<AdminMission | null>(null);

  /* ---- Relations management state ---- */
  const [relationModal, setRelationModal] = useState(false);
  const [relationForm, setRelationForm] = useState({ from_email: '', to_email: '', relation_type: 'parent', status: 'accepted' });
  const [deleteRelConfirm, setDeleteRelConfirm] = useState<AdminRelation | null>(null);
  const [relSearch, setRelSearch] = useState('');
  const [relStatusFilter, setRelStatusFilter] = useState<string>('all');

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

  /* ---- AESH queries ---- */
  const { data: aeshUsers = [] } = useQuery<AeshUser[]>({
    queryKey: ['admin-aesh-users'],
    queryFn: () => api.get('/api/admin/aesh/users').then(r => r.data),
    enabled: adminTab === 'aesh',
  });

  const { data: aeshMissions = [] } = useQuery<AdminMission[]>({
    queryKey: ['admin-aesh-missions'],
    queryFn: () => api.get('/api/admin/aesh/missions').then(r => r.data),
    enabled: adminTab === 'aesh',
  });

  const { data: aeshCandidatures = [] } = useQuery<AdminCandidature[]>({
    queryKey: ['admin-aesh-candidatures'],
    queryFn: () => api.get('/api/admin/aesh/candidatures').then(r => r.data),
    enabled: adminTab === 'aesh',
  });

  const createMissionMut = useMutation({
    mutationFn: (p: typeof missionForm) => api.post('/api/admin/aesh/missions', p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-aesh-missions'] }); setMissionModal(false); },
  });

  const updateMissionMut = useMutation({
    mutationFn: ({ id, ...p }: typeof missionForm & { id: number }) => api.put(`/api/admin/aesh/missions/${id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-aesh-missions'] }); setMissionModal(false); },
  });

  const deleteMissionMut = useMutation({
    mutationFn: (id: number) => api.delete(`/api/admin/aesh/missions/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-aesh-missions'] }); setDeleteMissionConfirm(null); },
  });

  const updateCandidatureMut = useMutation({
    mutationFn: ({ aesh_id, statut }: { aesh_id: number; statut: string }) =>
      api.patch(`/api/admin/aesh/candidatures/${aesh_id}`, { statut }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-aesh-candidatures'] }),
  });

  /* ---- Relations queries ---- */
  const { data: relations = [] } = useQuery<AdminRelation[]>({
    queryKey: ['admin-relations'],
    queryFn: usersService.getRelations,
    enabled: adminTab === 'relations',
  });

  const createRelationMut = useMutation({
    mutationFn: (p: typeof relationForm) => usersService.createRelation(p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-relations'] }); setRelationModal(false); },
  });

  const updateRelationMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => usersService.updateRelation(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-relations'] }),
  });

  const deleteRelationMut = useMutation({
    mutationFn: (id: number) => usersService.deleteRelation(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-relations'] }); setDeleteRelConfirm(null); },
  });

  const filteredRelations = relations.filter((r) => {
    const matchStatus = relStatusFilter === 'all' || r.status === relStatusFilter;
    const q = relSearch.toLowerCase();
    const matchSearch = !q || r.from_name?.toLowerCase().includes(q) || r.to_name?.toLowerCase().includes(q) || r.from_email.toLowerCase().includes(q) || r.to_email.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openCreateMission = () => {
    setEditingMission(null);
    setMissionForm({ aesh_id: aeshUsers[0]?.id || 0, eleve: '', ecole: '', type_trouble: '', jours: ['Lundi'], heure_debut: '08:30', heure_fin: '11:30', statut: 'active' });
    setMissionModal(true);
  };

  const openEditMission = (m: AdminMission) => {
    setEditingMission(m);
    setMissionForm({ aesh_id: m.aesh_id, eleve: m.eleve, ecole: m.ecole, type_trouble: m.type_trouble, jours: [m.jour], heure_debut: m.heure_debut, heure_fin: m.heure_fin, statut: m.statut });
    setMissionModal(true);
  };

  const toggleDay = (day: string) => {
    setMissionForm(prev => ({
      ...prev,
      jours: prev.jours.includes(day) ? prev.jours.filter(d => d !== day) : [...prev.jours, day],
    }));
  };

  const handleMissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingMission) {
      const { jours, ...rest } = missionForm;
      updateMissionMut.mutate({ ...rest, jour: jours[0], id: editingMission.id } as any);
    } else {
      for (const jour of missionForm.jours) {
        await api.post('/api/admin/aesh/missions', { ...missionForm, jour });
      }
      qc.invalidateQueries({ queryKey: ['admin-aesh-missions'] });
      setMissionModal(false);
    }
  };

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
    <div className="flex min-h-screen">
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
          <button
            onClick={() => setAdminTab('users')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition ${adminTab === 'users' ? 'bg-[#EEF2FF] text-[#2A46E6]' : 'text-[#5D6485] hover:bg-[#F5F3EE]'}`}
          >
            <Users className="w-[18px] h-[18px]" />
            <span>{t('admin.accounts')}</span>
          </button>
          <button
            onClick={() => setAdminTab('relations')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition ${adminTab === 'relations' ? 'bg-[#EEF2FF] text-[#2A46E6]' : 'text-[#5D6485] hover:bg-[#F5F3EE]'}`}
          >
            <Link2 className="w-[18px] h-[18px]" />
            <span>Relations</span>
          </button>
          <button
            onClick={() => setAdminTab('aesh')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition ${adminTab === 'aesh' ? 'bg-[#EEF2FF] text-[#2A46E6]' : 'text-[#5D6485] hover:bg-[#F5F3EE]'}`}
          >
            <Briefcase className="w-[18px] h-[18px]" />
            <span>Gestion AESH</span>
          </button>
        </nav>

        <div className="px-3 pb-4">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-500 hover:bg-red-50 transition cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px]" />
            {t('app.logout', 'Déconnexion')}
          </button>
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
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1D2445]">
                {adminTab === 'users' ? t('admin.title') : adminTab === 'relations' ? 'Relations' : 'Gestion AESH'}
              </h1>
              <p className="text-sm text-[#5D6485] hidden sm:block">
                {adminTab === 'users' ? t('admin.subtitle') : adminTab === 'relations' ? 'Toutes les relations entre élèves et accompagnants' : 'Missions, candidatures et profils AESH'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitcher />
            {adminTab === 'users' ? (
              <Button onClick={openCreate} size="sm">
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">{t('admin.newAccount')}</span>
              </Button>
            ) : adminTab === 'relations' ? (
              <Button onClick={() => { setRelationForm({ from_email: '', to_email: '', relation_type: 'parent', status: 'accepted' }); setRelationModal(true); }} size="sm">
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Nouvelle relation</span>
              </Button>
            ) : (
              <Button onClick={openCreateMission} size="sm">
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Nouvelle mission</span>
              </Button>
            )}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-[#FFF8E9]">
          {/* ==================== RELATIONS TAB ==================== */}
          {adminTab === 'relations' && (
            <div className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="!p-4 text-center">
                  <div className="text-2xl font-extrabold text-[#1D2445]">{relations.length}</div>
                  <div className="text-xs text-[#5D6485] font-medium">Total</div>
                </Card>
                <Card className="!p-4 text-center">
                  <div className="text-2xl font-extrabold text-[#1c5c2e]">{relations.filter(r => r.status === 'accepted').length}</div>
                  <div className="text-xs text-[#5D6485] font-medium">Acceptées</div>
                </Card>
                <Card className="!p-4 text-center">
                  <div className="text-2xl font-extrabold text-[#FFC629]">{relations.filter(r => r.status === 'pending').length}</div>
                  <div className="text-xs text-[#5D6485] font-medium">En attente</div>
                </Card>
                <Card className="!p-4 text-center">
                  <div className="text-2xl font-extrabold text-[#9e3320]">{relations.filter(r => r.status === 'rejected').length}</div>
                  <div className="text-xs text-[#5D6485] font-medium">Refusées</div>
                </Card>
              </div>

              {/* Search + filter */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#5D6485] absolute top-3 start-3.5" />
                  <Input value={relSearch} onChange={(e) => setRelSearch(e.target.value)} placeholder="Rechercher par nom ou email..." className="ps-10" />
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {['all', 'pending', 'accepted', 'rejected'].map((s) => (
                    <button key={s} onClick={() => setRelStatusFilter(s)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${relStatusFilter === s ? 'bg-[#2A46E6] text-white' : 'bg-white text-[#5D6485] border border-[#E6E1D6] hover:bg-[#EEF2FF]'}`}>
                      {s === 'all' ? 'Tous' : s === 'pending' ? 'En attente' : s === 'accepted' ? 'Acceptées' : 'Refusées'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Relations table */}
              <Card className="!p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E6E1D6] bg-[#FFF8E9]/50">
                        <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">De (demandeur)</th>
                        <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">Vers (élève)</th>
                        <th className="py-3 px-4 text-center text-xs font-bold text-[#5D6485] uppercase tracking-wider">Type</th>
                        <th className="py-3 px-4 text-center text-xs font-bold text-[#5D6485] uppercase tracking-wider">Statut</th>
                        <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">Date</th>
                        <th className="py-3 px-4 text-end text-xs font-bold text-[#5D6485] uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRelations.length === 0 ? (
                        <tr><td colSpan={6} className="px-4 py-8 text-center text-[#5D6485]">Aucune relation</td></tr>
                      ) : filteredRelations.map((r) => (
                        <tr key={r.id} className="border-b border-[#E6E1D6]/50 hover:bg-[#FFF8E9]/30 transition">
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#1D2445]">{r.from_name}</div>
                            <div className="text-xs text-[#5D6485]">{r.from_email}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#1D2445]">{r.to_name}</div>
                            <div className="text-xs text-[#5D6485]">{r.to_email}</div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Badge tone={r.relation_type === 'parent' ? 'warning' : r.relation_type === 'aesh' ? 'primary' : 'success'}>
                              {r.relation_type === 'parent' ? 'Parent' : r.relation_type === 'teacher' ? 'Enseignant' : 'AESH'}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.status === 'accepted' ? 'bg-[#E9F9ED] text-[#1c5c2e]'
                              : r.status === 'pending' ? 'bg-[#FFF5D6] text-[#7a5800]'
                              : 'bg-[#FFEDE9] text-[#9e3320]'
                            }`}>
                              {r.status === 'accepted' ? 'Acceptée' : r.status === 'pending' ? 'En attente' : 'Refusée'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#5D6485] text-xs">
                            {r.created_at ? new Date(r.created_at).toLocaleDateString('fr-FR') : '-'}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1">
                              {(['pending', 'accepted', 'rejected'] as const).map((s) => (
                                <button key={s} onClick={() => updateRelationMut.mutate({ id: r.id, status: s })} disabled={r.status === s}
                                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer ${r.status === s ? 'bg-[#2A46E6] text-white' : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#CFD9FF]'}`}>
                                  {s === 'accepted' ? 'Acc' : s === 'pending' ? 'Att' : 'Ref'}
                                </button>
                              ))}
                              <Button size="icon" variant="ghost" onClick={() => setDeleteRelConfirm(r)} className="h-8 w-8">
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
            </div>
          )}

          {/* ==================== AESH TAB ==================== */}
          {adminTab === 'aesh' && (
            <div className="space-y-6">
              {/* AESH Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <Card className="!p-4 text-center">
                  <div className="text-2xl font-extrabold text-[#2A46E6]">{aeshUsers.length}</div>
                  <div className="text-xs text-[#5D6485] font-medium">Comptes AESH</div>
                </Card>
                <Card className="!p-4 text-center">
                  <div className="text-2xl font-extrabold text-[#1D2445]">{aeshMissions.length}</div>
                  <div className="text-xs text-[#5D6485] font-medium">Missions totales</div>
                </Card>
                <Card className="!p-4 text-center">
                  <div className="text-2xl font-extrabold text-[#1c5c2e]">{aeshCandidatures.filter(c => c.statut === 'validee').length}</div>
                  <div className="text-xs text-[#5D6485] font-medium">Candidatures validées</div>
                </Card>
              </div>

              {/* Missions table */}
              <div>
                <h2 className="font-display font-bold text-lg text-[#1D2445] mb-3">Missions</h2>
                <Card className="!p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E6E1D6] bg-[#FFF8E9]/50">
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">AESH</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">Élève</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">École</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">Trouble</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">Horaires</th>
                          <th className="py-3 px-4 text-center text-xs font-bold text-[#5D6485] uppercase tracking-wider">Statut</th>
                          <th className="py-3 px-4 text-end text-xs font-bold text-[#5D6485] uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {aeshMissions.length === 0 ? (
                          <tr><td colSpan={7} className="px-4 py-8 text-center text-[#5D6485]">Aucune mission</td></tr>
                        ) : aeshMissions.map((m) => (
                          <tr key={m.id} className="border-b border-[#E6E1D6]/50 hover:bg-[#FFF8E9]/30 transition">
                            <td className="py-3 px-4 font-medium text-[#1D2445]">{m.aesh_name || m.aesh_email}</td>
                            <td className="py-3 px-4 text-[#1D2445]">{m.eleve}</td>
                            <td className="py-3 px-4 text-[#5D6485]">{m.ecole}</td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded-md bg-[#FFF5D6] text-[10px] font-bold text-[#7a5800] border border-[#FFC629]">{m.type_trouble}</span>
                            </td>
                            <td className="py-3 px-4 text-[#5D6485]">{m.jour} {m.heure_debut}–{m.heure_fin}</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${m.statut === 'active' ? 'bg-[#E9F9ED] text-[#1c5c2e] border border-[#BDEAC7]' : 'bg-[#F5F3EE] text-[#5D6485] border border-[#E6E1D6]'}`}>
                                {m.statut === 'active' ? 'Active' : m.statut}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1">
                                <Button size="icon" variant="ghost" onClick={() => openEditMission(m)} className="h-8 w-8">
                                  <Edit3 className="w-3.5 h-3.5 text-[#2A46E6]" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => setDeleteMissionConfirm(m)} className="h-8 w-8">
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
              </div>

              {/* Candidatures */}
              <div>
                <h2 className="font-display font-bold text-lg text-[#1D2445] mb-3">Candidatures</h2>
                <Card className="!p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E6E1D6] bg-[#FFF8E9]/50">
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">AESH</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">Email</th>
                          <th className="py-3 px-4 text-center text-xs font-bold text-[#5D6485] uppercase tracking-wider">Statut</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">Date</th>
                          <th className="py-3 px-4 text-end text-xs font-bold text-[#5D6485] uppercase tracking-wider">Changer statut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {aeshCandidatures.length === 0 ? (
                          <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5D6485]">Aucune candidature</td></tr>
                        ) : aeshCandidatures.map((c) => (
                          <tr key={c.aesh_id} className="border-b border-[#E6E1D6]/50 hover:bg-[#FFF8E9]/30 transition">
                            <td className="py-3 px-4 font-medium text-[#1D2445]">{c.aesh_name}</td>
                            <td className="py-3 px-4 text-[#5D6485]">{c.aesh_email}</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                c.statut === 'validee' ? 'bg-[#E9F9ED] text-[#1c5c2e]'
                                : c.statut === 'en_cours' ? 'bg-[#EEF2FF] text-[#2A46E6]'
                                : 'bg-[#FFF5D6] text-[#7a5800]'
                              }`}>
                                {c.statut === 'validee' ? 'Validée' : c.statut === 'en_cours' ? 'En cours' : 'Nouvelle'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-[#5D6485] text-xs">
                              {c.date_mise_a_jour ? new Date(c.date_mise_a_jour).toLocaleDateString('fr-FR') : '-'}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1">
                                {(['nouvelle', 'en_cours', 'validee'] as const).map((s) => (
                                  <button
                                    key={s}
                                    onClick={() => updateCandidatureMut.mutate({ aesh_id: c.aesh_id, statut: s })}
                                    disabled={c.statut === s}
                                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer ${
                                      c.statut === s ? 'bg-[#2A46E6] text-white' : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#CFD9FF]'
                                    }`}
                                  >
                                    {s === 'validee' ? 'Validée' : s === 'en_cours' ? 'En cours' : 'Nouvelle'}
                                  </button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* ==================== USERS TAB ==================== */}
          {adminTab === 'users' && (<>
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
        </>)}
        </div>
      </div>

      {/* Create / Edit Mission Modal */}
      <Modal open={missionModal} onClose={() => setMissionModal(false)} title={editingMission ? 'Modifier la mission' : 'Nouvelle mission'}>
        <form onSubmit={handleMissionSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-[#5D6485] uppercase tracking-wider mb-1.5 block">AESH</label>
            <select
              value={missionForm.aesh_id}
              onChange={(e) => setMissionForm({ ...missionForm, aesh_id: Number(e.target.value) })}
              className="w-full px-3 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1D2445] focus:outline-none focus:ring-2 focus:ring-[#2A46E6]/30"
            >
              <option value={0}>-- Sélectionner --</option>
              {aeshUsers.map((u) => (
                <option key={u.id} value={u.id}>{u.nom_enfant || u.nom_parent} ({u.email})</option>
              ))}
            </select>
          </div>
          <Input value={missionForm.eleve} onChange={(e) => setMissionForm({ ...missionForm, eleve: e.target.value })} placeholder="Nom de l'élève" required />
          <Input value={missionForm.ecole} onChange={(e) => setMissionForm({ ...missionForm, ecole: e.target.value })} placeholder="École" />
          <Input value={missionForm.type_trouble} onChange={(e) => setMissionForm({ ...missionForm, type_trouble: e.target.value })} placeholder="Type de trouble (Dyslexie, Dyspraxie...)" />
          <div>
            <label className="text-xs font-bold text-[#5D6485] mb-1.5 block">Jours</label>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    missionForm.jours.includes(d)
                      ? 'bg-[#2A46E6] text-white'
                      : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#CFD9FF]'
                  }`}
                >
                  {d.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#5D6485] mb-1 block">Début</label>
              <Input type="time" value={missionForm.heure_debut} onChange={(e) => setMissionForm({ ...missionForm, heure_debut: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-bold text-[#5D6485] mb-1 block">Fin</label>
              <Input type="time" value={missionForm.heure_fin} onChange={(e) => setMissionForm({ ...missionForm, heure_fin: e.target.value })} />
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={createMissionMut.isPending || updateMissionMut.isPending || !missionForm.aesh_id || missionForm.jours.length === 0}>
            {editingMission ? 'Mettre à jour' : `Créer ${missionForm.jours.length > 1 ? missionForm.jours.length + ' missions' : 'la mission'}`}
          </Button>
        </form>
      </Modal>

      {/* Delete Mission Confirmation */}
      <Modal open={!!deleteMissionConfirm} onClose={() => setDeleteMissionConfirm(null)} title="Supprimer cette mission ?">
        <div className="space-y-4">
          <p className="text-sm text-[#5D6485]">
            Supprimer la mission de {deleteMissionConfirm?.eleve} ({deleteMissionConfirm?.jour} {deleteMissionConfirm?.heure_debut}) ?
          </p>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteMissionConfirm(null)}>Annuler</Button>
            <Button variant="danger" className="flex-1" onClick={() => deleteMissionConfirm && deleteMissionMut.mutate(deleteMissionConfirm.id)} disabled={deleteMissionMut.isPending}>
              Supprimer
            </Button>
          </div>
        </div>
      </Modal>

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

      {/* Create Relation Modal */}
      <Modal open={relationModal} onClose={() => setRelationModal(false)} title="Nouvelle relation">
        <form onSubmit={(e) => { e.preventDefault(); createRelationMut.mutate(relationForm); }} className="space-y-4">
          <Input type="email" value={relationForm.from_email} onChange={(e) => setRelationForm({ ...relationForm, from_email: e.target.value })} placeholder="Email du demandeur (parent, enseignant, AESH)" required />
          <Input type="email" value={relationForm.to_email} onChange={(e) => setRelationForm({ ...relationForm, to_email: e.target.value })} placeholder="Email de l'élève" required />
          <div>
            <label className="text-xs font-bold text-[#5D6485] uppercase tracking-wider mb-1.5 block">Type de relation</label>
            <div className="flex gap-2">
              {(['parent', 'teacher', 'aesh'] as const).map((rt) => (
                <button key={rt} type="button" onClick={() => setRelationForm({ ...relationForm, relation_type: rt })}
                  className={`flex-1 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${relationForm.relation_type === rt ? 'bg-[#2A46E6] text-white' : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#dfe6ff]'}`}>
                  {rt === 'parent' ? 'Parent' : rt === 'teacher' ? 'Enseignant' : 'AESH'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-[#5D6485] uppercase tracking-wider mb-1.5 block">Statut</label>
            <div className="flex gap-2">
              {(['accepted', 'pending'] as const).map((st) => (
                <button key={st} type="button" onClick={() => setRelationForm({ ...relationForm, status: st })}
                  className={`flex-1 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${relationForm.status === st ? 'bg-[#2A46E6] text-white' : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#dfe6ff]'}`}>
                  {st === 'accepted' ? 'Acceptée' : 'En attente'}
                </button>
              ))}
            </div>
          </div>
          {createRelationMut.isError && <p className="text-xs text-[#9e3320] font-semibold">Erreur : vérifiez les emails.</p>}
          <Button type="submit" className="w-full" disabled={createRelationMut.isPending}>Créer la relation</Button>
        </form>
      </Modal>

      {/* Delete Relation Confirmation */}
      <Modal open={!!deleteRelConfirm} onClose={() => setDeleteRelConfirm(null)} title="Supprimer cette relation ?">
        <div className="space-y-4">
          <p className="text-sm text-[#5D6485]">
            Supprimer la relation entre <strong>{deleteRelConfirm?.from_name}</strong> et <strong>{deleteRelConfirm?.to_name}</strong> ?
          </p>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteRelConfirm(null)}>Annuler</Button>
            <Button variant="danger" className="flex-1" onClick={() => deleteRelConfirm && deleteRelationMut.mutate(deleteRelConfirm.id)} disabled={deleteRelationMut.isPending}>
              Supprimer
            </Button>
          </div>
        </div>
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
