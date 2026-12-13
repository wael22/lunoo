import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Home,
  LogOut,
  Menu,
  Save,
  School,
  User,
  X,
} from 'lucide-react';
import lunooLogo from '@/assets/lunoo-logo.png';
import { useAuthStore } from '@/store/useAuthStore';
import { api } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import type { AeshMission, AeshProfile } from '@/types';

type AeshTab = 'dashboard' | 'missions' | 'planning' | 'profil' | 'candidature';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

const CANDIDATURE_STEPS = [
  { key: 'nouvelle', label: 'Candidature soumise' },
  { key: 'en_cours', label: 'Dossier en examen' },
  { key: 'validee', label: 'Candidature validée' },
];

export const AeshPortalPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, logout } = useAuthStore();
  const displayName = user?.nom_parent || user?.nom_enfant || 'AESH';

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const [tab, setTab] = useState<AeshTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sidebarItems: { id: AeshTab; icon: typeof Home; label: string }[] = [
    { id: 'dashboard', icon: Home, label: t('aesh.dashboard', 'Tableau de bord') },
    { id: 'missions', icon: Briefcase, label: t('aesh.missions', 'Mes Missions') },
    { id: 'planning', icon: Calendar, label: t('aesh.planning', 'Mon Planning') },
    { id: 'profil', icon: User, label: t('aesh.profile', 'Mon Profil') },
    { id: 'candidature', icon: FileText, label: t('aesh.candidature', 'Suivi candidature') },
  ];

  /* ==================== queries ==================== */
  const { data: dashboard } = useQuery({
    queryKey: ['aesh-dashboard'],
    queryFn: () => api.get('/api/aesh/dashboard').then((r) => r.data),
  });

  const { data: missions = [] } = useQuery<AeshMission[]>({
    queryKey: ['aesh-missions'],
    queryFn: () => api.get('/api/aesh/missions').then((r) => r.data),
  });

  const { data: profile } = useQuery<AeshProfile>({
    queryKey: ['aesh-profile'],
    queryFn: () => api.get('/api/aesh/profile').then((r) => r.data),
  });

  const { data: candidature } = useQuery({
    queryKey: ['aesh-candidature'],
    queryFn: () => api.get('/api/aesh/candidature').then((r) => r.data),
  });

  /* ==================== profile form ==================== */
  const [profileForm, setProfileForm] = useState<AeshProfile>({
    telephone: '',
    region: '',
    specialites: '',
    disponibilites: '',
  });
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (profile) setProfileForm(profile);
  }, [profile]);

  const profileMutation = useMutation({
    mutationFn: (data: AeshProfile) => api.put('/api/aesh/profile', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['aesh-profile'] });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
    },
  });

  /* ==================== planning helpers ==================== */
  const planningByDay = DAYS.map((day) => ({
    day,
    slots: missions.filter((m) => m.jour === day),
  }));

  /* ==================== candidature helpers ==================== */
  const candidatureStatut = candidature?.statut || 'nouvelle';
  const stepIndex = CANDIDATURE_STEPS.findIndex((s) => s.key === candidatureStatut);
  const progressPct = ((stepIndex + 1) / CANDIDATURE_STEPS.length) * 100;

  /* ==================== render ==================== */
  return (
    <div className="flex min-h-screen bg-[#FAF9F6]">
      {/* Sidebar overlay mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed z-50 top-0 left-0 h-full w-64 bg-white border-r border-[#E6E1D6] flex flex-col transition-transform duration-300 lg:translate-x-0 lg:static ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[#E6E1D6]">
          <img src={lunooLogo} alt="LUNOO" className="h-9 w-auto object-contain" />
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5 text-[#5D6485]" />
          </button>
        </div>

        <nav className="flex-1 py-4 space-y-1 px-3">
          {sidebarItems.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => { setTab(id); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                tab === id
                  ? 'bg-[#EEF2FF] text-[#2A46E6]'
                  : 'text-[#5D6485] hover:bg-[#F5F3EE]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              {label}
            </button>
          ))}
        </nav>

        <div className="px-3 pb-4">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#5D6485] hover:text-[#b84747] hover:bg-[#FFEDE9] transition cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px]" />
            {t('nav.logout')}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-[#E6E1D6] px-4 sm:px-6 py-3 flex items-center gap-3">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5 text-[#5D6485]" />
          </button>
          <h1 className="font-display font-bold text-lg text-[#1D2445]">
            {sidebarItems.find((s) => s.id === tab)?.label}
          </h1>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher />
            <span className="px-3 py-1 rounded-full bg-[#EEF2FF] text-xs font-bold text-[#2A46E6]">AESH</span>
          </div>
        </header>

        <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
          {/* ==================== DASHBOARD ==================== */}
          {tab === 'dashboard' && (
            <>
              <div className="bg-gradient-to-r from-[#EEF2FF] to-[#CFD9FF] rounded-2xl p-6">
                <h2 className="font-display font-bold text-xl text-[#1D2445]">
                  {t('aesh.welcome', 'Bonjour {{name}}, voici votre espace AESH', { name: displayName })}
                </h2>
                <p className="text-sm text-[#5D6485] mt-1">
                  {t('aesh.welcomeSub', 'Gérez vos missions, planning et profil')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-5 flex flex-col items-center text-center border border-[#E6E1D6]">
                  <Briefcase className="w-8 h-8 text-[#2A46E6] mb-2" />
                  <span className="text-3xl font-bold text-[#1D2445]">{dashboard?.missions_count ?? 0}</span>
                  <span className="text-xs text-[#5D6485] mt-1">{t('aesh.activeMissions', 'Missions en cours')}</span>
                </Card>

                <Card className="p-5 flex flex-col items-center text-center border border-[#E6E1D6]">
                  <Clock className="w-8 h-8 text-[#2A46E6] mb-2" />
                  {dashboard?.next_mission ? (
                    <>
                      <span className="text-lg font-bold text-[#1D2445]">{dashboard.next_mission.jour}</span>
                      <span className="text-xs text-[#5D6485]">
                        {dashboard.next_mission.heure_debut} - {dashboard.next_mission.eleve}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm text-[#5D6485]">{t('aesh.noMission', 'Aucune mission')}</span>
                  )}
                  <span className="text-xs text-[#5D6485] mt-1">{t('aesh.nextIntervention', 'Prochaine intervention')}</span>
                </Card>

                <Card className="p-5 flex flex-col items-center text-center border border-[#E6E1D6]">
                  <FileText className="w-8 h-8 text-[#2A46E6] mb-2" />
                  <span className="text-lg font-bold text-[#1D2445] capitalize">
                    {candidatureStatut === 'nouvelle' ? 'Nouvelle' : candidatureStatut === 'en_cours' ? 'En cours' : 'Validée'}
                  </span>
                  <span className="text-xs text-[#5D6485] mt-1">{t('aesh.candidatureStatus', 'Statut candidature')}</span>
                </Card>
              </div>

              {/* Quick actions */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {sidebarItems.filter((s) => s.id !== 'dashboard').map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-white border border-[#E6E1D6] hover:border-[#2A46E6] hover:shadow-md transition text-[#5D6485] hover:text-[#2A46E6]"
                  >
                    <Icon className="w-6 h-6" />
                    <span className="text-xs font-semibold">{label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* ==================== MISSIONS ==================== */}
          {tab === 'missions' && (
            <Card className="border border-[#E6E1D6] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F5F3EE] text-[#5D6485] text-left">
                      <th className="px-4 py-3 font-semibold">{t('aesh.student', 'Élève')}</th>
                      <th className="px-4 py-3 font-semibold">{t('aesh.school', 'École')}</th>
                      <th className="px-4 py-3 font-semibold">{t('aesh.trouble', 'Type de trouble')}</th>
                      <th className="px-4 py-3 font-semibold">{t('aesh.schedule', 'Horaires')}</th>
                      <th className="px-4 py-3 font-semibold">{t('aesh.status', 'Statut')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {missions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[#5D6485]">
                          {t('aesh.noMissions', 'Aucune mission assignée')}
                        </td>
                      </tr>
                    ) : (
                      missions.map((m) => (
                        <tr key={m.id} className="border-t border-[#E6E1D6] hover:bg-[#FAFAF8]">
                          <td className="px-4 py-3 font-medium text-[#1D2445]">{m.eleve}</td>
                          <td className="px-4 py-3 text-[#5D6485]">
                            <span className="inline-flex items-center gap-1">
                              <School className="w-3.5 h-3.5" />{m.ecole}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-md bg-[#FFF5D6] text-[10px] font-bold text-[#7a5800] border border-[#FFC629]">
                              {m.type_trouble}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[#5D6485]">{m.jour} {m.heure_debut}–{m.heure_fin}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              m.statut === 'active'
                                ? 'bg-[#E9F9ED] text-[#1c5c2e] border border-[#BDEAC7]'
                                : 'bg-[#F5F3EE] text-[#5D6485] border border-[#E6E1D6]'
                            }`}>
                              {m.statut === 'active' ? 'Active' : m.statut}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* ==================== PLANNING ==================== */}
          {tab === 'planning' && (
            <div className="space-y-3">
              {planningByDay.map(({ day, slots }) => (
                <Card key={day} className="border border-[#E6E1D6] p-4">
                  <h3 className="font-display font-bold text-sm text-[#1D2445] mb-2">{day}</h3>
                  {slots.length === 0 ? (
                    <p className="text-xs text-[#5D6485] italic">{t('aesh.noSlot', 'Pas d\'intervention')}</p>
                  ) : (
                    <div className="space-y-2">
                      {slots.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#EEF2FF]/40 border border-[#CFD9FF]"
                        >
                          <Clock className="w-4 h-4 text-[#2A46E6]" />
                          <span className="text-sm font-semibold text-[#1D2445]">
                            {s.heure_debut} – {s.heure_fin}
                          </span>
                          <span className="text-sm text-[#1D2445]">{s.eleve}</span>
                          <span className="text-xs text-[#5D6485] ml-auto">{s.ecole}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}

          {/* ==================== PROFIL ==================== */}
          {tab === 'profil' && (
            <Card className="border border-[#E6E1D6] p-6 space-y-5">
              <div className="flex items-center gap-4 pb-4 border-b border-[#E6E1D6]">
                <div className="w-14 h-14 rounded-full bg-[#EEF2FF] flex items-center justify-center">
                  <User className="w-7 h-7 text-[#2A46E6]" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg text-[#1D2445]">{displayName}</h3>
                  <p className="text-xs text-[#5D6485]">{user?.email}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5D6485] mb-1">{t('aesh.phone', 'Téléphone')}</label>
                  <Input
                    value={profileForm.telephone}
                    onChange={(e) => setProfileForm({ ...profileForm, telephone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5D6485] mb-1">{t('aesh.region', 'Région')}</label>
                  <Input
                    value={profileForm.region}
                    onChange={(e) => setProfileForm({ ...profileForm, region: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5D6485] mb-1">{t('aesh.specialties', 'Spécialités')}</label>
                  <Input
                    value={profileForm.specialites}
                    onChange={(e) => setProfileForm({ ...profileForm, specialites: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5D6485] mb-1">{t('aesh.availability', 'Disponibilités')}</label>
                  <Input
                    value={profileForm.disponibilites}
                    onChange={(e) => setProfileForm({ ...profileForm, disponibilites: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button
                  onClick={() => profileMutation.mutate(profileForm)}
                  disabled={profileMutation.isPending}
                  className="bg-[#2A46E6] hover:bg-[#2240C8] text-white"
                >
                  <Save className="w-4 h-4 mr-1.5" />
                  {t('aesh.save', 'Mettre à jour')}
                </Button>
                {profileSaved && (
                  <span className="text-sm text-green-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> {t('aesh.saved', 'Sauvegardé')}
                  </span>
                )}
              </div>
            </Card>
          )}

          {/* ==================== CANDIDATURE ==================== */}
          {tab === 'candidature' && (
            <Card className="border border-[#E6E1D6] p-6 space-y-6">
              <div>
                <h3 className="font-display font-bold text-lg text-[#1D2445] mb-1">
                  {t('aesh.candidatureTracking', 'Suivi de ma candidature')}
                </h3>
                <p className="text-sm text-[#5D6485]">
                  {t('aesh.candidatureDesc', 'Suivez l\'avancement de votre dossier')}
                </p>
              </div>

              {/* Progress bar */}
              <div>
                <div className="flex justify-between text-xs font-semibold text-[#5D6485] mb-2">
                  <span>Progression</span>
                  <span>{Math.round(progressPct)}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#E6E1D6] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2A46E6] to-[#3B6CFF] transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Steps */}
              <div className="space-y-4">
                {candidature?.etapes?.map((etape: { label: string; date: string; done: boolean }, i: number) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {etape.done ? (
                        <CheckCircle2 className="w-5 h-5 text-[#2A46E6]" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#E6E1D6]" />
                      )}
                    </div>
                    <div>
                      <p className={`text-sm font-semibold ${etape.done ? 'text-[#1D2445]' : 'text-[#9B9FB5]'}`}>
                        {etape.label}
                      </p>
                      {etape.date && (
                        <p className="text-xs text-[#5D6485]">
                          {new Date(etape.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  </div>
                )) ?? (
                  <p className="text-sm text-[#5D6485]">{t('aesh.noCandidature', 'Aucune candidature trouvée')}</p>
                )}
              </div>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
};
