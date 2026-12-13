import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  Eye,
  FolderOpen,
  LogOut,
  Menu,
  Plus,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  Wand2,
  Zap,
} from 'lucide-react';
import { lessonsService } from '@/services/lessons.service';
import { sessionsService } from '@/services/sessions.service';
import { usersService } from '@/services/users.service';
import { useAuthStore } from '@/store/useAuthStore';
import type { Lesson, SessionRecord } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Modal } from '@/components/ui/Modal';

/* ---------- helpers ---------- */

function generateMockHeatmap(text: string): Record<string, number> {
  const words = text.split(/\s+/).filter(Boolean);
  const mock: Record<string, number> = {};
  const seen = new Set<string>();
  words.forEach((w) => {
    if (seen.has(w)) return;
    seen.add(w);
    const hash = w.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const val = hash % 10;
    if (val >= 9) mock[w] = 3 + (hash % 3);
    else if (val >= 7) mock[w] = 1 + (hash % 2);
  });
  return mock;
}

function computeProgress(sessionCount: number): number {
  if (sessionCount === 0) return 0;
  return Math.min(100, Math.round(sessionCount * 10));
}

function progressColor(pct: number): string {
  if (pct >= 70) return '#BDEAC7';
  if (pct >= 50) return '#FFC629';
  return '#FF8E7A';
}

/* ---------- component ---------- */

export const TeacherPortalPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { logout } = useAuthStore();

  const handleLogout = async () => { await logout(); navigate('/login'); };

  /* --- navigation --- */
  const [tab, setTab] = useState<'lessons' | 'analytics' | 'students' | 'classes'>('analytics');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /* --- lessons state --- */
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  /* --- lesson form modal --- */
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [formState, setFormState] = useState({
    niveau: '1',
    titre: '',
    texte: '',
    image_url: '',
    q_question: '',
    q_choix1: '',
    q_choix2: '',
    q_reponse: '',
  });

  /* --- hidden-words editor --- */
  const [hiddenLesson, setHiddenLesson] = useState<Lesson | null>(null);
  const [wordTokens, setWordTokens] = useState<{ word: string; hidden: boolean }[]>([]);

  /* --- analytics --- */
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedSession, setSelectedSession] = useState<SessionRecord | null>(null);
  const [heatmapText, setHeatmapText] = useState('');

  /* --- students --- */
  const [studentSearch, setStudentSearch] = useState('');

  /* --- classes --- */
  const [newClassName, setNewClassName] = useState('');
  const [addStudentEmail, setAddStudentEmail] = useState('');
  const [addStudentClassId, setAddStudentClassId] = useState<number | null>(null);
  const [followEmail, setFollowEmail] = useState('');

  /* ==================== queries ==================== */

  const { data: lessons = [], isLoading } = useQuery({
    queryKey: ['admin-lessons'],
    queryFn: lessonsService.getAllForAdmin,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: usersService.getUsers,
    enabled: tab === 'students',
  });

  const { data: studentsProgress = {} } = useQuery({
    queryKey: ['students-progress'],
    queryFn: sessionsService.getStudentsProgress,
    enabled: tab === 'students',
  });

  const { data: sessions = [], refetch: refetchSessions } = useQuery({
    queryKey: ['teacher-sessions', studentQuery],
    queryFn: () => sessionsService.getStudentSessions(studentQuery),
    enabled: tab === 'analytics' && !!studentQuery.trim(),
  });

  const { data: classes = [] } = useQuery({
    queryKey: ['teacher-classes'],
    queryFn: usersService.getClasses,
    enabled: tab === 'classes',
  });

  const { data: followData } = useQuery({
    queryKey: ['teacher-follow-requests'],
    queryFn: usersService.getFollowRequests,
    enabled: tab === 'classes',
  });

  const { data: myStudents = [] } = useQuery({
    queryKey: ['teacher-my-students'],
    queryFn: usersService.getMyStudents,
    enabled: tab === 'classes',
  });

  /* ==================== mutations ==================== */

  const saveLessonMut = useMutation({
    mutationFn: (payload: Omit<Lesson, 'id'>) =>
      editingLesson
        ? lessonsService.updateLesson(editingLesson.id, payload)
        : lessonsService.createLesson(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-lessons'] });
      qc.invalidateQueries({ queryKey: ['lessons'] });
      setModalOpen(false);
    },
  });

  const deleteLessonMut = useMutation({
    mutationFn: (id: number) => lessonsService.deleteLesson(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-lessons'] });
      qc.invalidateQueries({ queryKey: ['lessons'] });
    },
  });

  const createClassMut = useMutation({
    mutationFn: (name: string) => usersService.createClass(name),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teacher-classes'] }); setNewClassName(''); },
  });

  const deleteClassMut = useMutation({
    mutationFn: (id: number) => usersService.deleteClass(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher-classes'] }),
  });

  const addStudentMut = useMutation({
    mutationFn: ({ classId, email }: { classId: number; email: string }) =>
      usersService.addStudentToClass(classId, email),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teacher-classes'] }); setAddStudentEmail(''); setAddStudentClassId(null); },
  });

  const removeStudentMut = useMutation({
    mutationFn: ({ classId, studentId }: { classId: number; studentId: number }) =>
      usersService.removeStudentFromClass(classId, studentId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher-classes'] }),
  });

  const [followError, setFollowError] = useState('');

  const sendFollowMut = useMutation({
    mutationFn: (email: string) => usersService.sendFollowRequest(email),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teacher-follow-requests'] }); qc.invalidateQueries({ queryKey: ['teacher-my-students'] }); setFollowEmail(''); setFollowError(''); },
    onError: () => setFollowError(t('follow.userNotFound', 'Aucun compte trouvé avec cet email.')),
  });

  const deleteFollowMut = useMutation({
    mutationFn: (id: number) => usersService.deleteFollowRequest(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['teacher-follow-requests'] }); qc.invalidateQueries({ queryKey: ['teacher-my-students'] }); },
  });

  /* ==================== actions ==================== */

  const openCreate = () => {
    setEditingLesson(null);
    setFormState({ niveau: '1', titre: '', texte: '', image_url: '', q_question: '', q_choix1: '', q_choix2: '', q_reponse: '' });
    setModalOpen(true);
  };

  const openEdit = (l: Lesson) => {
    setEditingLesson(l);
    setFormState({
      niveau: l.niveau,
      titre: l.titre,
      texte: l.texte,
      image_url: l.image_url || '',
      q_question: l.q_question || '',
      q_choix1: l.q_choix1 || '',
      q_choix2: l.q_choix2 || '',
      q_reponse: l.q_reponse || '',
    });
    setModalOpen(true);
  };

  const openHiddenEditor = (l: Lesson) => {
    setHiddenLesson(l);
    const tokens = l.texte
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => {
        const isH = w.startsWith('{') && w.endsWith('}') && w.length > 2;
        return { word: isH ? w.slice(1, -1) : w, hidden: isH };
      });
    setWordTokens(tokens);
  };

  const saveHiddenWords = async () => {
    if (!hiddenLesson) return;
    const newText = wordTokens.map((tk) => (tk.hidden ? `{${tk.word}}` : tk.word)).join(' ');
    await lessonsService.updateLessonText(hiddenLesson.id, newText);
    qc.invalidateQueries({ queryKey: ['admin-lessons'] });
    setHiddenLesson(null);
  };

  const loadHeatmap = async (s: SessionRecord) => {
    setSelectedSession(s);
    const txt = await lessonsService.getTextByTitle(s.titre);
    setHeatmapText(txt);
  };

  /* ==================== derived data ==================== */

  const filteredLessons = lessons.filter((l) => {
    const matchSearch =
      l.titre.toLowerCase().includes(search.toLowerCase()) ||
      l.texte.toLowerCase().includes(search.toLowerCase());
    const matchLevel = levelFilter === 'all' || l.niveau === levelFilter;
    return matchSearch && matchLevel;
  });
  const totalPages = Math.max(1, Math.ceil(filteredLessons.length / pageSize));
  const pagedLessons = filteredLessons.slice((page - 1) * pageSize, page * pageSize);

  const uniqueLevels = useMemo(() => [...new Set(lessons.map((l) => l.niveau))].sort(), [lessons]);

  const parsedHeatmap: Record<string, number> = useMemo(() => {
    if (!selectedSession?.heatmap) return heatmapText ? generateMockHeatmap(heatmapText) : {};
    try {
      const parsed = JSON.parse(selectedSession.heatmap);
      return Object.keys(parsed).length > 0 ? parsed : (heatmapText ? generateMockHeatmap(heatmapText) : {});
    } catch {
      return heatmapText ? generateMockHeatmap(heatmapText) : {};
    }
  }, [selectedSession?.heatmap, heatmapText]);

  const wordStats = useMemo(() => {
    if (!heatmapText) return { fluent: 0, fluentPct: 0, hesitations: 0, blocked: 0, total: 0 };
    const words = heatmapText.split(/\s+/).filter(Boolean);
    const total = words.length;
    let fluent = 0, hesitations = 0, blocked = 0;
    words.forEach((w) => {
      const c = parsedHeatmap[w.trim()] || 0;
      if (c === 0) fluent++;
      else if (c <= 2) hesitations++;
      else blocked++;
    });
    return { fluent, fluentPct: total > 0 ? Math.round((fluent / total) * 100) : 0, hesitations, blocked, total };
  }, [heatmapText, parsedHeatmap]);

  const filteredUsers = users
    .filter((u) => u.role === 'child')
    .filter(
      (u) =>
        u.nom_enfant?.toLowerCase().includes(studentSearch.toLowerCase()) ||
        u.nom_parent?.toLowerCase().includes(studentSearch.toLowerCase()) ||
        u.email?.toLowerCase().includes(studentSearch.toLowerCase()),
    );

  /* --- tab config --- */
  const tabMeta: Record<string, { title: string; subtitle: string }> = {
    analytics: { title: t('teacher.navAnalytics'), subtitle: t('teacher.subtitleAnalytics') },
    lessons:   { title: t('teacher.navLessons'),   subtitle: t('teacher.subtitleLessons') },
    students:  { title: t('teacher.navStudents'),  subtitle: t('teacher.subtitleStudents') },
    classes:   { title: t('classes.title'),         subtitle: t('teacher.subtitleStudents') },
  };

  const navItems = [
    { key: 'lessons' as const,   icon: BookOpen,     label: t('teacher.navLessons') },
    { key: 'analytics' as const, icon: BarChart3,     label: t('teacher.navAnalytics') },
    { key: 'students' as const,  icon: Users,         label: t('teacher.navStudents') },
    { key: 'classes' as const,   icon: FolderOpen,    label: t('classes.title') },
  ];

  /* ==================== render ==================== */

  return (
    <div className="flex min-h-screen">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 bg-[#1D2445]/30 backdrop-blur-xs lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ========== SIDEBAR ========== */}
      <aside
        className={`fixed lg:static inset-y-0 start-0 z-50 w-56 bg-white border-e border-[#E6E1D6] flex flex-col shrink-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 pb-4">
          <span className="text-[10px] font-bold tracking-widest text-[#5D6485] uppercase">
            {t('teacher.espaceProf')}
          </span>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => { setTab(item.key); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  active ? 'bg-[#EEF2FF] text-[#2A46E6]' : 'text-[#5D6485] hover:text-[#1D2445] hover:bg-[#FFF8E9]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E6E1D6]">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#5D6485] hover:text-[#b84747] hover:bg-[#FFEDE9] transition cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px]" />
            <span>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>

      {/* ========== MAIN ========== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP BAR */}
        <header className="bg-white border-b border-[#E6E1D6] px-4 sm:px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-[#FFF8E9] text-[#5D6485] cursor-pointer">
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1D2445] truncate">
                {tabMeta[tab].title}
              </h1>
              <p className="text-sm text-[#5D6485] truncate hidden sm:block">{tabMeta[tab].subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitcher />
            {tab === 'lessons' && (
              <Button onClick={openCreate} size="sm">
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">{t('teacher.newLesson')}</span>
              </Button>
            )}
          </div>
        </header>

        {/* MOBILE TABS */}
        <div className="lg:hidden flex gap-1 p-2 bg-white border-b border-[#E6E1D6] overflow-x-auto shrink-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  tab === item.key ? 'bg-[#2A46E6] text-white' : 'text-[#5D6485] hover:bg-[#FFF8E9]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* ========== CONTENT ========== */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-[#FFF8E9]">

          {/* ===================== ANALYTICS ===================== */}
          {tab === 'analytics' && (
            <div className="space-y-6 max-w-6xl">
              {/* Student / session selector */}
              <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#3B6CFF] to-[#6B5BFF] flex items-center justify-center text-white text-lg font-bold shrink-0">
                      {studentQuery?.[0]?.toUpperCase() || 'E'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Input
                          value={studentQuery}
                          onChange={(e) => setStudentQuery(e.target.value)}
                          placeholder={t('teacher.searchStudent')}
                          className="max-w-[200px] h-9 text-sm"
                        />
                        <Button size="sm" variant="secondary" onClick={() => refetchSessions()}>
                          <Search className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      {selectedSession && (
                        <p className="text-sm text-[#5D6485] mt-1 truncate">
                          {selectedSession.titre} &middot; {t('teacher.sessionOf')} {selectedSession.date}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#BDEAC7]/30 text-[#1c5c2e] border border-[#BDEAC7]">
                      <span className="w-2 h-2 rounded-full bg-[#BDEAC7]" />
                      {t('teacher.legendFluent')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFC629]/20 text-[#7a5800] border border-[#FFC629]">
                      <span className="w-2 h-2 rounded-full bg-[#FFC629]" />
                      {t('teacher.legendHesitation')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FF8E7A]/20 text-[#9e3320] border border-[#FF8E7A]">
                      <span className="w-2 h-2 rounded-full bg-[#FF8E7A]" />
                      {t('teacher.legendBlocked')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Session pills */}
              {sessions.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1 -mb-1 scrollbar-thin">
                  {sessions.map((s, idx) => (
                    <button
                      key={s.id || idx}
                      onClick={() => loadHeatmap(s)}
                      className={`shrink-0 px-4 py-2 rounded-xl text-start border transition cursor-pointer ${
                        selectedSession?.id === s.id
                          ? 'border-[#2A46E6] bg-[#EEF2FF] text-[#2A46E6]'
                          : 'border-[#E6E1D6] bg-white text-[#5D6485] hover:border-[#2A46E6]/30'
                      }`}
                    >
                      <div className="text-xs font-bold">{s.titre}</div>
                      <div className="text-[11px] opacity-70">{s.date} &middot; {s.temps_secondes}s</div>
                    </button>
                  ))}
                </div>
              )}

              {/* Grid: heatmap + stats */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                {/* Left 2/3 */}
                <div className="xl:col-span-2 space-y-6">
                  {/* Heatmap */}
                  <Card className="!p-0 overflow-hidden">
                    <div className="px-6 pt-5 pb-3 border-b border-[#E6E1D6]">
                      <CardTitle>{t('teacher.heatmapTitle')}</CardTitle>
                    </div>
                    <div className="p-5">
                      {heatmapText ? (
                        <div className="flex flex-wrap gap-2 leading-relaxed" dir="auto">
                          {heatmapText.split(/\s+/).filter(Boolean).map((w, i) => {
                            const count = parsedHeatmap[w.trim()] || 0;
                            const bg = count >= 3 ? '#FF8E7A' : count >= 1 ? '#FFC629' : '#BDEAC7';
                            return (
                              <span key={i} className="relative group">
                                <span
                                  className="inline-block px-3 py-1.5 rounded-lg text-[15px] font-medium text-[#1D2445] cursor-default transition-shadow hover:shadow-md"
                                  style={{ backgroundColor: bg }}
                                >
                                  {w}
                                </span>
                                <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1 rounded-lg bg-[#1D2445] text-white text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                                  {w} &middot; {count} {t('teacher.clicks')}
                                  <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-[#1D2445]" />
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-12 text-[#5D6485]">
                          <BarChart3 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                          <p className="text-sm">{t('teacher.selectSession')}</p>
                        </div>
                      )}
                    </div>
                  </Card>

                  {/* Word stats */}
                  {heatmapText && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 text-center">
                        <div className="w-10 h-10 rounded-full bg-[#BDEAC7]/30 flex items-center justify-center mx-auto mb-2">
                          <span className="w-4 h-4 rounded-full bg-[#BDEAC7]" />
                        </div>
                        <div className="text-2xl font-extrabold text-[#1D2445]">{wordStats.fluentPct} %</div>
                        <div className="text-xs font-semibold text-[#5D6485] mt-1">{t('teacher.fluentWords')}</div>
                      </div>
                      <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 text-center">
                        <div className="w-10 h-10 rounded-full bg-[#FFC629]/20 flex items-center justify-center mx-auto mb-2">
                          <span className="w-4 h-4 rounded-full bg-[#FFC629]" />
                        </div>
                        <div className="text-2xl font-extrabold text-[#1D2445]">{wordStats.hesitations} {t('teacher.wordCount')}</div>
                        <div className="text-xs font-semibold text-[#5D6485] mt-1">{t('teacher.hesitationsLabel')}</div>
                      </div>
                      <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 text-center">
                        <div className="w-10 h-10 rounded-full bg-[#FF8E7A]/20 flex items-center justify-center mx-auto mb-2">
                          <span className="w-4 h-4 rounded-full bg-[#FF8E7A]" />
                        </div>
                        <div className="text-2xl font-extrabold text-[#1D2445]">{wordStats.blocked} {t('teacher.wordCount')}</div>
                        <div className="text-xs font-semibold text-[#5D6485] mt-1">{t('teacher.blockedLabel')}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right 1/3 */}
                <div className="space-y-6">
                  {/* Session stats */}
                  {selectedSession && (
                    <Card>
                      <CardTitle className="mb-4">{t('teacher.sessionStatsTitle')}</CardTitle>
                      <div className="grid grid-cols-2 gap-3">
                        {/* Duration */}
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF8E9]">
                          <div className="w-9 h-9 rounded-full bg-[#EEF2FF] flex items-center justify-center shrink-0">
                            <Clock className="w-4 h-4 text-[#2A46E6]" />
                          </div>
                          <div>
                            <div className="text-lg font-extrabold text-[#1D2445] leading-tight">
                              {Math.max(1, Math.round(selectedSession.temps_secondes / 60))} min
                            </div>
                            <div className="text-[11px] text-[#5D6485] font-medium">{t('teacher.duration')}</div>
                          </div>
                        </div>
                        {/* Blinks */}
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF8E9]">
                          <div className="w-9 h-9 rounded-full bg-[#EEF2FF] flex items-center justify-center shrink-0">
                            <Eye className="w-4 h-4 text-[#2A46E6]" />
                          </div>
                          <div>
                            <div className="text-lg font-extrabold text-[#1D2445] leading-tight">
                              {selectedSession.blinks || 0}/min
                            </div>
                            <div className="text-[11px] text-[#5D6485] font-medium">{t('teacher.blinksLabel')}</div>
                          </div>
                        </div>
                        {/* Distractions */}
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF8E9]">
                          <div className="w-9 h-9 rounded-full bg-[#FFEDE9] flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-4 h-4 text-[#FF8E7A]" />
                          </div>
                          <div>
                            <div className="text-lg font-extrabold text-[#1D2445] leading-tight">
                              {selectedSession.distractions}
                            </div>
                            <div className="text-[11px] text-[#5D6485] font-medium">{t('teacher.distractionsLabel')}</div>
                          </div>
                        </div>
                        {/* Rewards */}
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF8E9]">
                          <div className="w-9 h-9 rounded-full bg-[#FFF5D6] flex items-center justify-center shrink-0">
                            <Zap className="w-4 h-4 text-[#FFC629]" />
                          </div>
                          <div>
                            <div className="text-lg font-extrabold text-[#1D2445] leading-tight">+{Math.max(10, Math.round((selectedSession?.temps_secondes || 60) / 6))} XP</div>
                            <div className="text-[11px] text-[#5D6485] font-medium">{t('teacher.rewards')}</div>
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#5D6485] mt-4 leading-relaxed">{t('teacher.disclaimer')}</p>
                    </Card>
                  )}

                  {/* Bilan pedagogique */}
                  {selectedSession && (
                    <div className="bg-gradient-to-br from-[#2A46E6] to-[#6B5BFF] rounded-2xl p-5 text-white shadow-lg">
                      <h3 className="font-display text-lg font-bold mb-4">{t('teacher.bilanTitle')}</h3>
                      <div className="space-y-3">
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded bg-[#FFC629] text-[#1D2445] text-xs font-bold mb-1">
                            {t('teacher.observation')}
                          </span>
                          <p className="text-sm text-white/90 leading-relaxed">{t('teacher.observationText')}</p>
                        </div>
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded bg-[#FFC629] text-[#1D2445] text-xs font-bold mb-1">
                            {t('teacher.analysisLabel')}
                          </span>
                          <p className="text-sm text-white/90 leading-relaxed">{t('teacher.analysisText')}</p>
                        </div>
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded bg-[#FFC629] text-[#1D2445] text-xs font-bold mb-1">
                            {t('teacher.advice')}
                          </span>
                          <p className="text-sm text-white/90 leading-relaxed">{t('teacher.adviceText')}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ===================== LESSONS ===================== */}
          {tab === 'lessons' && (
            <div className="space-y-6 max-w-6xl">
              {/* Search + filter */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#5D6485] absolute top-3 start-3.5" />
                  <Input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder={t('app.search')}
                    className="ps-10"
                  />
                </div>
                <div className="relative shrink-0">
                  <select
                    value={levelFilter}
                    onChange={(e) => { setLevelFilter(e.target.value); setPage(1); }}
                    className="h-11 px-4 pe-9 rounded-xl border border-[#E6E1D6] bg-white text-[#1D2445] text-sm font-medium appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2A46E6] transition"
                  >
                    <option value="all">{t('teacher.allLevels')}</option>
                    {uniqueLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>Niv. {lvl}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#5D6485] absolute top-3.5 end-3 pointer-events-none" />
                </div>
                {/* Show "+ Nouvelle lecon" in content area on mobile (top bar hides text on small screens) */}
                <Button onClick={openCreate} size="sm" className="sm:hidden shrink-0">
                  <Plus className="w-4 h-4" />
                  {t('teacher.newLesson')}
                </Button>
              </div>

              {/* Table */}
              {isLoading ? (
                <p className="text-sm text-[#5D6485] py-8 text-center">{t('app.loading')}</p>
              ) : filteredLessons.length === 0 ? (
                <div className="text-center py-12 text-[#5D6485]">
                  <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{t('teacher.noLessons')}</p>
                </div>
              ) : (
                <Card className="!p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E6E1D6] bg-[#FFF8E9]/50">
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('teacher.tableTitle')}</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('teacher.tableLevel')}</th>
                          <th className="py-3 px-4 text-start text-xs font-bold text-[#5D6485] uppercase tracking-wider hidden sm:table-cell">{t('teacher.tableLang')}</th>
                          <th className="py-3 px-4 text-center text-xs font-bold text-[#5D6485] uppercase tracking-wider hidden md:table-cell">{t('teacher.tableQuestions')}</th>
                          <th className="py-3 px-4 text-end text-xs font-bold text-[#5D6485] uppercase tracking-wider">{t('teacher.tableActions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedLessons.map((l) => (
                          <tr key={l.id} className="border-b border-[#E6E1D6]/50 hover:bg-[#FFF8E9]/30 transition">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#1D2445]">{l.titre}</div>
                              <div className="text-xs text-[#5D6485] line-clamp-1 mt-0.5 max-w-xs">{l.texte}</div>
                            </td>
                            <td className="py-3 px-4">
                              <Badge tone={l.niveau === '1' ? 'success' : l.niveau === '2' ? 'warning' : 'alert'}>
                                Niv. {l.niveau}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 hidden sm:table-cell">
                              <Badge tone="neutral">{/[؀-ۿ]/.test(l.titre) ? 'AR' : 'FR'}</Badge>
                            </td>
                            <td className="py-3 px-4 text-center hidden md:table-cell">
                              <span className="text-[#5D6485] font-medium">{l.q_question ? '1' : '0'}</span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1">
                                <Button size="icon" variant="ghost" onClick={() => openHiddenEditor(l)} title={t('teacher.hiddenWords')} className="h-8 w-8">
                                  <Wand2 className="w-3.5 h-3.5 text-[#6B5BFF]" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => openEdit(l)} title={t('app.edit')} className="h-8 w-8">
                                  <Edit3 className="w-3.5 h-3.5 text-[#2A46E6]" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => deleteLessonMut.mutate(l.id)} title={t('app.delete')} className="h-8 w-8">
                                  <Trash2 className="w-3.5 h-3.5 text-[#FF8E7A]" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {totalPages > 1 && (
                    <div className="flex justify-center gap-1.5 py-4 border-t border-[#E6E1D6]">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          onClick={() => setPage(p)}
                          className={`w-8 h-8 rounded-lg text-sm font-bold transition cursor-pointer ${
                            page === p ? 'bg-[#2A46E6] text-white' : 'text-[#5D6485] hover:bg-[#EEF2FF]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}

          {/* ===================== STUDENTS ===================== */}
          {tab === 'students' && (
            <div className="space-y-6 max-w-6xl">
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#5D6485] absolute top-3 start-3.5" />
                  <Input
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder={t('app.search')}
                    className="ps-10"
                  />
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="text-center py-12 text-[#5D6485]">
                  <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{t('teacher.noStudents')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredUsers.map((u) => {
                    const stats = studentsProgress[u.nom_enfant] || { sessions: 0, total_time: 0 };
                    const pct = computeProgress(stats.sessions);
                    const color = progressColor(pct);
                    const initials = (u.nom_enfant?.[0] || u.nom_parent?.[0] || '?').toUpperCase();
                    return (
                      <Card key={u.id} className="flex flex-col items-center gap-3 text-center hover:shadow-lg transition-shadow">
                        <div
                          className="w-14 h-14 rounded-full flex items-center justify-center text-white text-lg font-bold"
                          style={{ background: 'linear-gradient(135deg, #3B6CFF, #6B5BFF)' }}
                        >
                          {initials}
                        </div>
                        <div>
                          <h3 className="font-bold text-[#1D2445]">{u.nom_enfant || u.nom_parent}</h3>
                          <p className="text-xs text-[#5D6485]">{u.email}</p>
                        </div>
                        <Badge tone="primary">{t(`auth.roles.${u.role}`)}</Badge>
                        <div className="w-full mt-1">
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-[#5D6485] font-medium">{t('teacher.studentProgress')}</span>
                            <span className="font-bold text-[#1D2445]">{pct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#E6E1D6] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%`, backgroundColor: color }}
                            />
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {/* ===================== CLASSES ===================== */}
          {tab === 'classes' && (
            <div className="space-y-6 max-w-6xl">
              {/* Create class + Follow request */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Create class */}
                <Card>
                  <CardTitle className="mb-4">{t('classes.createClass')}</CardTitle>
                  <form
                    onSubmit={(e) => { e.preventDefault(); if (newClassName.trim()) createClassMut.mutate(newClassName.trim()); }}
                    className="flex gap-2"
                  >
                    <Input
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      placeholder={t('classes.className')}
                      className="flex-1"
                    />
                    <Button type="submit" size="sm" disabled={createClassMut.isPending}>
                      <Plus className="w-4 h-4" />
                    </Button>
                  </form>
                </Card>

                {/* Follow request */}
                <Card>
                  <CardTitle className="mb-4">{t('follow.sendRequest')}</CardTitle>
                  <form
                    onSubmit={(e) => { e.preventDefault(); setFollowError(''); if (followEmail.trim()) sendFollowMut.mutate(followEmail.trim()); }}
                    className="flex gap-2"
                  >
                    <Input
                      type="email"
                      value={followEmail}
                      onChange={(e) => { setFollowEmail(e.target.value); setFollowError(''); }}
                      placeholder={t('follow.emailPlaceholder')}
                      className="flex-1"
                    />
                    <Button type="submit" size="sm" disabled={sendFollowMut.isPending}>
                      <Send className="w-4 h-4" />
                    </Button>
                  </form>
                  {sendFollowMut.isSuccess && (
                    <p className="text-xs text-[#1c5c2e] mt-2 font-semibold">{t('follow.requestSent')}</p>
                  )}
                  {followError && (
                    <p className="text-xs text-[#9e3320] mt-2 font-semibold">{followError}</p>
                  )}
                </Card>
              </div>

              {/* My students (accepted follows) */}
              {myStudents.length > 0 && (
                <Card>
                  <CardTitle className="mb-4">{t('follow.myStudents')}</CardTitle>
                  <div className="flex flex-wrap gap-2">
                    {myStudents.map((s) => (
                      <div key={s.id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E9F9ED] border border-[#BDEAC7]">
                        <div className="w-7 h-7 rounded-full bg-[#BDEAC7] flex items-center justify-center text-xs font-bold text-[#1c5c2e]">
                          {s.nom_enfant?.[0]?.toUpperCase() || '?'}
                        </div>
                        <span className="text-sm font-semibold text-[#1D2445]">{s.nom_enfant}</span>
                        <span className="text-xs text-[#5D6485]">{s.email}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Sent follow requests */}
              {followData?.sent && followData.sent.length > 0 && (
                <Card>
                  <CardTitle className="mb-4">{t('follow.sent')}</CardTitle>
                  <div className="space-y-2">
                    {followData.sent.map((r) => (
                      <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-[#FFF8E9] border border-[#E6E1D6]">
                        <span className="text-sm font-medium text-[#1D2445]">{r.to_name || `ID ${r.to_user_id}`}</span>
                        <div className="flex items-center gap-2">
                          <Badge tone={r.status === 'accepted' ? 'success' : r.status === 'rejected' ? 'alert' : 'warning'}>
                            {t(`follow.${r.status}`)}
                          </Badge>
                          <button onClick={() => deleteFollowMut.mutate(r.id)}
                            className="w-6 h-6 rounded-full bg-[#FFEDE9] flex items-center justify-center text-[#9e3320] hover:bg-[#ffd8d1] cursor-pointer transition" title="Supprimer">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Class list */}
              {classes.length === 0 ? (
                <div className="text-center py-12 text-[#5D6485]">
                  <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{t('classes.noClasses')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {classes.map((cls) => (
                    <Card key={cls.id}>
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h4 className="font-display font-bold text-[#1D2445]">{cls.name}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-[#5D6485]">{t('classes.inviteCode')}:</span>
                            <code className="text-xs font-bold text-[#2A46E6] bg-[#EEF2FF] px-2 py-0.5 rounded">{cls.invite_code}</code>
                            <button
                              onClick={() => navigator.clipboard.writeText(cls.invite_code)}
                              className="text-[#5D6485] hover:text-[#2A46E6] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone="primary">{cls.members?.length || 0} {t('classes.members')}</Badge>
                          <Button size="icon" variant="ghost" onClick={() => deleteClassMut.mutate(cls.id)} className="h-8 w-8">
                            <Trash2 className="w-3.5 h-3.5 text-[#FF8E7A]" />
                          </Button>
                        </div>
                      </div>

                      {/* Add student form */}
                      {addStudentClassId === cls.id ? (
                        <form
                          onSubmit={(e) => { e.preventDefault(); if (addStudentEmail.trim()) addStudentMut.mutate({ classId: cls.id, email: addStudentEmail.trim() }); }}
                          className="flex gap-2 mb-3"
                        >
                          <Input
                            type="email"
                            value={addStudentEmail}
                            onChange={(e) => setAddStudentEmail(e.target.value)}
                            placeholder={t('classes.studentEmail')}
                            className="flex-1"
                          />
                          <Button type="submit" size="sm" disabled={addStudentMut.isPending}>
                            <Plus className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setAddStudentClassId(null)}>
                            ✕
                          </Button>
                        </form>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => setAddStudentClassId(cls.id)} className="mb-3">
                          <UserPlus className="w-4 h-4" />
                          {t('classes.addStudent')}
                        </Button>
                      )}

                      {/* Members list */}
                      {cls.members && cls.members.length > 0 && (
                        <div className="space-y-2">
                          {cls.members.map((m) => (
                            <div key={m.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FFF8E9] border border-[#E6E1D6]">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#3B6CFF] to-[#6B5BFF] flex items-center justify-center text-white text-xs font-bold">
                                  {m.nom_enfant?.[0]?.toUpperCase() || '?'}
                                </div>
                                <div>
                                  <span className="text-sm font-semibold text-[#1D2445]">{m.nom_enfant}</span>
                                  <span className="text-xs text-[#5D6485] ml-2">{m.email}</span>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => removeStudentMut.mutate({ classId: cls.id, studentId: m.id })}
                                className="text-xs text-[#FF8E7A]"
                              >
                                {t('classes.removeStudent')}
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* ==================== CREATE / EDIT MODAL ==================== */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingLesson ? t('app.edit') : t('teacher.newLesson')} maxWidth="max-w-3xl">
        <form
          onSubmit={(e) => { e.preventDefault(); saveLessonMut.mutate(formState); }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: text */}
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <Input value={formState.niveau} onChange={(e) => setFormState({ ...formState, niveau: e.target.value })} placeholder="Niveau" />
                <Input className="col-span-2" value={formState.titre} onChange={(e) => setFormState({ ...formState, titre: e.target.value })} placeholder="Titre" required />
              </div>
              <div>
                <label className="text-xs font-bold text-[#5D6485] uppercase tracking-wider mb-1.5 block">
                  {t('teacher.readingText')}
                </label>
                <Textarea rows={8} value={formState.texte} onChange={(e) => setFormState({ ...formState, texte: e.target.value })} placeholder={t('teacher.readingText')} required />
              </div>
              <Input value={formState.image_url} onChange={(e) => setFormState({ ...formState, image_url: e.target.value })} placeholder="URL Image (optionnel)" />
            </div>

            {/* Right: comprehension */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-[#5D6485] uppercase tracking-wider mb-1.5 block">
                {t('teacher.comprehension')}
              </label>
              <Input value={formState.q_question} onChange={(e) => setFormState({ ...formState, q_question: e.target.value })} placeholder={t('teacher.comprehension')} />
              <div className="space-y-2 mt-2">
                <label className="text-xs font-medium text-[#5D6485]">{t('teacher.choice')} 1</label>
                <Input value={formState.q_choix1} onChange={(e) => setFormState({ ...formState, q_choix1: e.target.value })} placeholder={`${t('teacher.choice')} 1`} />
                <label className="text-xs font-medium text-[#5D6485]">{t('teacher.choice')} 2</label>
                <Input value={formState.q_choix2} onChange={(e) => setFormState({ ...formState, q_choix2: e.target.value })} placeholder={`${t('teacher.choice')} 2`} />
                <label className="text-xs font-medium text-[#5D6485]">{t('teacher.correctAnswer')}</label>
                <Input
                  value={formState.q_reponse}
                  onChange={(e) => setFormState({ ...formState, q_reponse: e.target.value })}
                  placeholder={t('teacher.correctAnswer')}
                  className="border-[#BDEAC7] bg-[#E9F9ED]/30"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#E6E1D6]">
            <button type="button" className="text-sm font-semibold text-[#2A46E6] hover:underline cursor-pointer">
              {t('teacher.preview')}
            </button>
            <Button type="submit" disabled={saveLessonMut.isPending}>
              {t('app.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ==================== HIDDEN WORDS MODAL ==================== */}
      <Modal open={!!hiddenLesson} onClose={() => setHiddenLesson(null)} title={t('teacher.hiddenWords')}>
        <div className="space-y-4">
          <p className="text-xs text-[#5D6485]">{t('teacher.hiddenWordsHelp')}</p>
          <div className="flex flex-wrap gap-2 p-4 rounded-2xl bg-[#FFF8E9]" dir="auto">
            {wordTokens.map((tk, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setWordTokens((prev) => prev.map((item, i) => (i === idx ? { ...item, hidden: !item.hidden } : item)))
                }
                className={`px-3 py-1.5 rounded-xl text-sm font-bold border cursor-pointer transition ${
                  tk.hidden
                    ? 'bg-[#1D2445] text-white border-[#1D2445]'
                    : 'bg-white text-[#1D2445] border-[#E6E1D6] hover:border-[#2A46E6]/50'
                }`}
              >
                {tk.word}
              </button>
            ))}
          </div>
          <Button className="w-full" onClick={saveHiddenWords}>
            {t('app.save')}
          </Button>
        </div>
      </Modal>
    </div>
  );
};
