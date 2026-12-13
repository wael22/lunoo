import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  Coins,
  Flame,
  Heart,
  Home,
  Lock,
  LogOut,
  Menu,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useAuthStore } from '@/store/useAuthStore';
import { MASCOT_SKINS, useGamificationStore } from '@/store/useGamificationStore';
import { useReaderStore } from '@/store/useReaderStore';
import { useMutation } from '@tanstack/react-query';
import { lessonsService } from '@/services/lessons.service';
import { usersService } from '@/services/users.service';
import { geminiService } from '@/services/gemini.service';
import { sessionsService } from '@/services/sessions.service';
import { Mascot } from '@/components/common/Mascot';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';

import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';


/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

const LEVEL_COLORS: Record<string, { bg: string; border: string; text: string; bar: string }> = {
  '1': { bg: '#E9F9ED', border: '#BDEAC7', text: '#1c5c2e', bar: '#BDEAC7' },
  '2': { bg: '#EEF2FF', border: '#CFD9FF', text: '#2A46E6', bar: '#3B6CFF' },
  '2ar': { bg: '#FFF5D6', border: '#FFC629', text: '#7a5800', bar: '#FFC629' },
  '3': { bg: '#FFEDE9', border: '#FF8E7A', text: '#9e3320', bar: '#FF8E7A' },
};

function getLevelColor(niveau: string) {
  return LEVEL_COLORS[niveau] || LEVEL_COLORS['1'];
}

function estimateReadingMinutes(text: string): number {
  const words = text.split(/\s+/).length;
  return Math.max(1, Math.round(words / 100));
}

function detectLessonLang(text: string): 'ar' | 'fr' {
  const arabicChars = (text.match(/[؀-ۿ]/g) || []).length;
  return arabicChars > text.length * 0.3 ? 'ar' : 'fr';
}

function formatDate(lang: string): string {
  return new Date().toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/* ------------------------------------------------------------------ */
/*  Component                                                         */
/* ------------------------------------------------------------------ */

export const ChildPortalPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const studentName = user?.nom_enfant || 'Enfant';
  const isRtl = i18n.language === 'ar';

  const { xp, coins, hearts, combo, activeSkin, unlockedSkins, loadFromServer, unlockOrEquipSkin } =
    useGamificationStore();
  const setCustomLesson = useReaderStore((s) => s.setCustomLesson);

  /* ---- state ---- */
  const [keywords, setKeywords] = useState('');
  const [storyLang, setStoryLang] = useState<'ar' | 'fr'>('fr');
  const [isGenerating, setIsGenerating] = useState(false);
  const [storyError, setStoryError] = useState('');
  const [generatedStory, setGeneratedStory] = useState<{ titre: string; texte: string } | null>(
    null,
  );
  const [previewSkin, setPreviewSkin] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState('all');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const [notifOpen, setNotifOpen] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [classJoinMsg, setClassJoinMsg] = useState<{ ok: boolean; text: string } | null>(null);

  /* ---- refs ---- */
  const heroRef = useRef<HTMLDivElement>(null);
  const libraryRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const shopSectionRef = useRef<HTMLDivElement>(null);
  const achievementsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadFromServer(studentName);
  }, [studentName, loadFromServer]);

  /* ---- queries ---- */
  const { data: lessons = [], isLoading: loadingLessons } = useQuery({
    queryKey: ['lessons', 'all'],
    queryFn: () => lessonsService.getLessons('all'),
  });

  const { data: recentSessions = [] } = useQuery({
    queryKey: ['sessions', studentName],
    queryFn: () => sessionsService.getStudentSessions(studentName),
    enabled: !!user,
  });

  const { data: followData, refetch: refetchFollows } = useQuery({
    queryKey: ['child-follow-requests'],
    queryFn: usersService.getFollowRequests,
  });

  const { data: notifications = [], refetch: refetchNotifs } = useQuery({
    queryKey: ['child-notifications'],
    queryFn: usersService.getNotifications,
  });

  const respondFollowMut = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'accepted' | 'rejected' }) =>
      usersService.respondFollowRequest(id, action),
    onSuccess: () => { refetchFollows(); refetchNotifs(); },
  });

  const deleteFollowMut = useMutation({
    mutationFn: (id: number) => usersService.deleteFollowRequest(id),
    onSuccess: () => { refetchFollows(); refetchNotifs(); },
  });

  const markAllReadMut = useMutation({
    mutationFn: () => usersService.markAllNotificationsRead(),
    onSuccess: () => refetchNotifs(),
  });

  const joinClassMut = useMutation({
    mutationFn: (code: string) => usersService.joinClass(code),
    onSuccess: () => {
      setClassJoinMsg({ ok: true, text: t('classes.joinSuccess', 'Vous avez rejoint la classe !') });
      setClassCode('');
    },
    onError: () => {
      setClassJoinMsg({ ok: false, text: t('classes.joinError', 'Code invalide ou classe introuvable.') });
    },
  });

  const pendingFollows = followData?.received?.filter((r) => r.status === 'pending') || [];
  const acceptedFollows = followData?.received?.filter((r) => r.status === 'accepted') || [];
  const unreadNotifs = notifications.filter((n) => !n.is_read).length;

  /* ---- derived ---- */
  const xpProgress = xp % 100;
  const level = Math.floor(xp / 100) + 1;
  const lastSession = recentSessions[0];
  const lastLesson = lastSession
    ? lessons.find((l) => l.titre === lastSession.titre) || lessons[0]
    : lessons[0];
  const readLessonTitles = new Set(recentSessions.map((s) => s.titre));
  const filteredLessons =
    levelFilter === 'all' ? lessons : lessons.filter((l) => l.niveau === levelFilter);

  /* missions (derived from gamification state) */
  const missions = [
    { text: t('child.missionRead5'), xpReward: 20, done: recentSessions.length > 0 },
    { text: t('child.missionRepeat3'), xpReward: 15, done: combo >= 3 },
    { text: t('child.missionFind4'), xpReward: 25, done: xp >= 50 },
  ];
  const missionsCompleted = missions.filter((m) => m.done).length;

  /* achievements */
  const achievements = [
    { icon: '📖', title: t('child.achievementFirst'), unlocked: recentSessions.length > 0 },
    { icon: '🔥', title: t('child.achievementStreak'), unlocked: combo >= 3 },
    { icon: '🔍', title: t('child.achievementDetective'), unlocked: xp >= 100 },
  ];

  /* ---- handlers ---- */
  const handleOpenLesson = (lessonId?: number) => {
    setCustomLesson(null);
    navigate(lessonId ? `/reader?lesson=${lessonId}` : '/reader');
  };

  const handleGenerateStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keywords.trim()) return;
    setStoryError('');
    setIsGenerating(true);
    try {
      const res = await geminiService.generateStory(keywords.trim(), storyLang, '1');
      if (res.erreur || !res.texte) {
        const err = res.erreur || '';
        const isOverloaded = /503|UNAVAILABLE|429|RESOURCE_EXHAUSTED/i.test(err);
        setStoryError(isOverloaded ? t('child.storyBusy', 'L\'IA est occupée, réessaie dans quelques secondes.') : (err || t('app.error')));
        return;
      }
      confetti({ particleCount: 90, spread: 70 });
      setGeneratedStory({ titre: res.titre || 'Histoire IA', texte: res.texte });
    } catch {
      setStoryError(t('app.error'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendStoryToReader = () => {
    if (!generatedStory) return;
    setCustomLesson({
      id: Date.now(),
      niveau: '1',
      titre: `✨ ${generatedStory.titre}`,
      texte: generatedStory.texte,
      image_url: '',
      q_question:
        storyLang === 'ar' ? 'هل أعجبتك هذه القصة؟' : 'As-tu aimé cette histoire ?',
      q_choix1: '',
      q_choix2: '',
      q_reponse: '',
    });
    navigate('/reader');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const scrollToSection = (id: string) => {
    setActiveNav(id);
    setSidebarOpen(false);
    const refMap: Record<string, React.RefObject<HTMLDivElement | null>> = {
      home: heroRef,
      library: libraryRef,
      storyFactory: storyRef,
      shop: shopSectionRef,
      achievements: achievementsRef,
    };
    refMap[id]?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* sidebar nav definition */
  const sidebarItems = [
    { id: 'home', icon: Home, label: t('child.sidebarHome') },
    { id: 'library', icon: BookOpen, label: t('child.sidebarLibrary') },
    { id: 'storyFactory', icon: Sparkles, label: t('child.sidebarStory') },
    { id: 'shop', icon: ShoppingBag, label: t('child.sidebarShop') },
    { id: 'achievements', icon: Trophy, label: t('child.sidebarAchievements') },
  ];

  /* ================================================================ */
  /*  RENDER                                                          */
  /* ================================================================ */
  return (
    <div className="flex min-h-screen">
      {/* ---------- Mobile sidebar backdrop ---------- */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1D2445]/30 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ========== SIDEBAR ========== */}
      <aside
        className={[
          'fixed lg:sticky top-0 z-50 lg:z-10 h-screen w-[200px]',
          'bg-white flex flex-col shrink-0',
          'transform transition-transform duration-200 ease-out',
          isRtl ? 'right-0 border-l border-[#E6E1D6]' : 'left-0 border-r border-[#E6E1D6]',
          sidebarOpen
            ? 'translate-x-0'
            : isRtl
              ? 'translate-x-full lg:translate-x-0'
              : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        {/* Nav items */}
        <div className="pt-4" />
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => scrollToSection(item.id)}
                className={[
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer',
                  active
                    ? 'bg-[#2A46E6] text-white'
                    : 'text-[#5D6485] hover:bg-[#EEF2FF] hover:text-[#1D2445]',
                ].join(' ')}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom: lang toggle + logout */}
        <div className="p-4 space-y-3 border-t border-[#E6E1D6]">
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm text-[#5D6485] hover:text-[#1D2445] transition font-medium cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t('nav.logout')}
          </button>
        </div>
      </aside>

      {/* ========== MAIN CONTENT ========== */}
      <div className="flex-1 min-w-0">
        {/* ---------- Top bar ---------- */}
        <div className="sticky top-0 z-20 bg-[#FFF8E9]/95 backdrop-blur-sm border-b border-[#E6E1D6] px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {/* Mobile menu btn */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl hover:bg-[#EEF2FF] text-[#5D6485] cursor-pointer"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Avatar + greeting */}
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#2A46E6] to-[#3B6CFF] flex items-center justify-center text-white font-bold text-sm shrink-0">
                {studentName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold text-[#1D2445] truncate">
                  {t('child.greeting', { name: studentName })}
                </h1>
                <p className="text-xs text-[#5D6485] hidden sm:block">{formatDate(i18n.language)}</p>
              </div>
            </div>

            {/* Lang + Notification bell + Stat badges */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
              <LanguageSwitcher />
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-xl hover:bg-[#EEF2FF] text-[#5D6485] cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifs > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-[#FF8E7A] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifs}
                  </span>
                )}
              </button>
              <Badge tone="primary" className="whitespace-nowrap">
                <Zap className="w-3.5 h-3.5" /> {xp} XP
              </Badge>
              <Badge tone="warning" className="whitespace-nowrap">
                <Coins className="w-3.5 h-3.5" /> {coins}
              </Badge>
              <Badge tone="alert" className="whitespace-nowrap">
                <Heart className="w-3.5 h-3.5" /> {hearts}
              </Badge>
              {combo > 0 && (
                <Badge tone="success" className="whitespace-nowrap">
                  <Flame className="w-3.5 h-3.5" /> x{combo}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* ---------- Notification dropdown ---------- */}
        {notifOpen && (
          <div className="absolute top-14 right-4 z-30 w-80 max-h-96 overflow-y-auto bg-white border border-[#E6E1D6] rounded-2xl shadow-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display font-bold text-[#1D2445]">{t('notifications.title')}</h4>
              {unreadNotifs > 0 && (
                <button
                  onClick={() => markAllReadMut.mutate()}
                  className="text-xs text-[#2A46E6] font-bold hover:underline cursor-pointer"
                >
                  {t('notifications.markAllRead')}
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-[#5D6485] text-center py-4">{t('notifications.noNotifications')}</p>
            ) : (
              notifications.slice(0, 10).map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-xl border ${n.is_read ? 'bg-white border-[#E6E1D6]' : 'bg-[#EEF2FF] border-[#CFD9FF]'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h5 className="text-sm font-bold text-[#1D2445]">{n.title}</h5>
                    {!n.is_read && (
                      <span className="shrink-0 w-2 h-2 rounded-full bg-[#2A46E6] mt-1.5" />
                    )}
                  </div>
                  <p className="text-xs text-[#5D6485] mt-0.5">{n.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* ---------- Scrollable page content ---------- */}
        <div className="p-4 sm:p-6 space-y-6 pb-24 md:pb-10">
          {/* ===== Follow requests (pending) ===== */}
          {pendingFollows.length > 0 && (
            <div className="bg-white border border-[#CFD9FF] rounded-[20px] p-5 shadow-[6px_6px_16px_rgba(29,36,69,0.06)]">
              <h3 className="font-display text-base font-bold text-[#1D2445] mb-3">
                {t('follow.received')}
              </h3>
              <div className="space-y-2">
                {pendingFollows.map((r) => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-[#EEF2FF] border border-[#CFD9FF]">
                    <div>
                      <span className="text-sm font-semibold text-[#1D2445]">
                        {r.from_name || `ID ${r.from_user_id}`}
                      </span>
                      <span className="text-xs text-[#5D6485] ml-2">
                        ({r.from_role === 'parent' ? t('auth.roles.parent') : t('auth.roles.teacher')})
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => respondFollowMut.mutate({ id: r.id, action: 'accepted' })}
                        className="w-8 h-8 rounded-full bg-[#BDEAC7] flex items-center justify-center text-[#1c5c2e] hover:bg-[#a6dfb3] cursor-pointer transition"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => respondFollowMut.mutate({ id: r.id, action: 'rejected' })}
                        className="w-8 h-8 rounded-full bg-[#FFEDE9] flex items-center justify-center text-[#9e3320] hover:bg-[#ffd8d1] cursor-pointer transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== Mes accompagnants (accepted relations) ===== */}
          {acceptedFollows.length > 0 && (
            <div className="bg-white border border-[#E6E1D6] rounded-[20px] p-5 shadow-[6px_6px_16px_rgba(29,36,69,0.06)]">
              <h3 className="font-display text-base font-bold text-[#1D2445] mb-3">
                {t('follow.myLinks', 'Mes accompagnants')}
              </h3>
              <div className="space-y-2">
                {acceptedFollows.map((r) => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-[#E9F9ED] border border-[#BDEAC7]">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#BDEAC7] flex items-center justify-center text-xs font-bold text-[#1c5c2e]">
                        {(r.from_name || '?')[0].toUpperCase()}
                      </div>
                      <div>
                        <span className="text-sm font-semibold text-[#1D2445]">{r.from_name || `ID ${r.from_user_id}`}</span>
                        <span className="text-xs text-[#5D6485] ml-2">
                          ({r.from_role === 'parent' ? t('auth.roles.parent') : r.from_role === 'aesh' ? 'AESH' : t('auth.roles.teacher')})
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteFollowMut.mutate(r.id)}
                      className="w-7 h-7 rounded-full bg-[#FFEDE9] flex items-center justify-center text-[#9e3320] hover:bg-[#ffd8d1] cursor-pointer transition"
                      title={t('follow.removeLink', 'Supprimer le lien')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== 1. Hero "Continue ta lecture" + Missions du jour ===== */}
          <div ref={heroRef} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Hero Card */}
            <div className="lg:col-span-2 relative overflow-hidden rounded-[20px] bg-gradient-to-r from-[#2A46E6] to-[#3B6CFF] p-6 sm:p-8 text-white flex flex-col justify-between min-h-[240px]">
              <div className="relative z-10 space-y-3">
                <span className="text-[11px] font-bold tracking-widest uppercase opacity-80">
                  {t('child.continueReading')}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold leading-tight max-w-[70%]">
                  {lastLesson?.titre || t('child.openReader')}
                </h2>
                <p className="text-sm opacity-80">
                  {t('child.level', { n: lastLesson?.niveau || '1' })}
                  {' · '}
                  {lastLesson
                    ? detectLessonLang(lastLesson.texte) === 'ar'
                      ? t('child.arabic')
                      : t('child.french')
                    : t('child.french')}
                  {' · '}
                  {t('child.minutes', {
                    n: lastLesson ? estimateReadingMinutes(lastLesson.texte) : 5,
                  })}
                </p>

                {/* Progress bar */}
                <div className="w-48 max-w-full">
                  <div className="h-2.5 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-[#BDEAC7] rounded-full transition-all duration-500"
                      style={{ width: lastSession ? '45%' : '0%' }}
                    />
                  </div>
                  <p className="text-xs mt-1 opacity-70">{lastSession ? '45%' : '0%'}</p>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap gap-3 pt-1">
                  <Button
                    variant="warning"
                    size="sm"
                    onClick={() => handleOpenLesson(lastLesson?.id)}
                    className="shadow-md"
                  >
                    <span className="text-base leading-none">{'▶'}</span>{' '}
                    {t('child.readAction')}
                  </Button>
                </div>
              </div>

              {/* Mascot illustration */}
              <div
                className={[
                  'absolute -bottom-4 opacity-25 sm:opacity-40 pointer-events-none',
                  isRtl ? '-left-4' : '-right-4',
                ].join(' ')}
              >
                <Mascot skin={activeSkin} size={170} />
              </div>
            </div>

            {/* Missions du jour */}
            <div className="bg-white border border-[#E6E1D6] rounded-[20px] p-6 shadow-[6px_6px_16px_rgba(29,36,69,0.06),-4px_-4px_12px_rgba(255,255,255,0.8)] flex flex-col">
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-display text-lg font-bold text-[#1D2445]">
                  {t('child.missionsTitle')}
                </h3>
                <Badge tone="primary">
                  {missionsCompleted}/{missions.length}
                </Badge>
              </div>
              <div className="space-y-4 flex-1">
                {missions.map((mission, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div
                      className={[
                        'w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold',
                        mission.done
                          ? 'bg-[#BDEAC7] text-[#1c5c2e]'
                          : 'bg-[#EEF2FF] text-[#5D6485]',
                      ].join(' ')}
                    >
                      {mission.done ? '✓' : '○'}
                    </div>
                    <span
                      className={[
                        'text-sm flex-1',
                        mission.done
                          ? 'text-[#5D6485] line-through'
                          : 'text-[#1D2445] font-medium',
                      ].join(' ')}
                    >
                      {mission.text}
                    </span>
                    <span className="text-xs font-bold text-[#2A46E6] whitespace-nowrap">
                      +{mission.xpReward} XP
                    </span>
                  </div>
                ))}
              </div>
              {/* XP progress */}
              <div className="mt-5 pt-4 border-t border-[#E6E1D6]">
                <div className="flex justify-between text-xs font-bold text-[#5D6485] mb-1.5">
                  <span>
                    {t('child.xp')} &middot; Niv. {level}
                  </span>
                  <span>{xpProgress}/100</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#EEF2FF] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#2A46E6] to-[#3B6CFF] rounded-full transition-all duration-500"
                    style={{ width: `${xpProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ===== 2. Bibliotheque de lectures ===== */}
          <section ref={libraryRef}>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
              <h3 className="font-display text-lg font-bold text-[#1D2445]">
                {t('child.libraryTitle')}
              </h3>
              <div className="flex items-center gap-2">
                {[
                  { key: 'all', label: t('child.filterAll') },
                  { key: '1', label: t('child.filterLevel1') },
                  { key: '2', label: t('child.filterLevel2') },
                  { key: '3', label: t('child.filterLevel3') },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setLevelFilter(f.key)}
                    className={[
                      'px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer',
                      levelFilter === f.key
                        ? 'bg-[#2A46E6] text-white'
                        : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#dfe6ff]',
                    ].join(' ')}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingLessons ? (
              <p className="text-sm text-[#5D6485] py-8 text-center">{t('app.loading')}</p>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-3 -mx-1 px-1">
                {filteredLessons.map((lesson) => {
                  const colors = getLevelColor(lesson.niveau);
                  const lang = detectLessonLang(lesson.texte);
                  const wasRead = readLessonTitles.has(lesson.titre);
                  const progress = wasRead ? 100 : 0;
                  const actionLabel =
                    progress === 100 ? t('child.reread') : t('child.startAction');

                  return (
                    <div
                      key={lesson.id}
                      className="min-w-[220px] max-w-[260px] shrink-0 bg-white border border-[#E6E1D6] rounded-[18px] p-4 flex flex-col gap-2.5 shadow-[4px_4px_12px_rgba(29,36,69,0.05)] hover:shadow-[6px_6px_16px_rgba(29,36,69,0.1)] transition-shadow"
                    >
                      {/* Level + language tags */}
                      <div className="flex items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                          style={{
                            backgroundColor: colors.bg,
                            color: colors.text,
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          N{lesson.niveau}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF8E9] text-[10px] font-bold text-[#5D6485] border border-[#E6E1D6]">
                          {lang === 'ar' ? 'AR' : 'FR'}
                        </span>
                      </div>

                      {/* Title */}
                      <h4 className="font-display font-bold text-sm text-[#1D2445] line-clamp-2 leading-tight">
                        {lesson.titre}
                      </h4>

                      {/* Description */}
                      <p className="text-xs text-[#5D6485] line-clamp-2 flex-1">
                        {lesson.texte.length > 80
                          ? lesson.texte.slice(0, 80) + '…'
                          : lesson.texte}
                      </p>

                      {/* Progress + action */}
                      <div className="mt-auto">
                        <div className="h-1.5 rounded-full bg-[#EEF2FF] overflow-hidden mb-2.5">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${progress}%`,
                              backgroundColor: colors.bar,
                            }}
                          />
                        </div>
                        <button
                          onClick={() => handleOpenLesson(lesson.id)}
                          className="w-full py-2 rounded-xl text-xs font-bold transition cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: progress === 100 ? colors.bg : '#2A46E6',
                            color: progress === 100 ? colors.text : '#ffffff',
                            border: `1px solid ${progress === 100 ? colors.border : '#2A46E6'}`,
                          }}
                        >
                          {actionLabel}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {filteredLessons.length === 0 && (
                  <p className="text-sm text-[#5D6485] py-4">{t('app.loading')}</p>
                )}
              </div>
            )}
          </section>

          {/* ===== 3. Usine a histoires + Boutique ===== */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Usine a histoires */}
            <div
              ref={storyRef}
              className="bg-white border border-[#E6E1D6] rounded-[20px] p-6 shadow-[6px_6px_16px_rgba(29,36,69,0.06),-4px_-4px_12px_rgba(255,255,255,0.8)]"
            >
              <div className="flex items-center gap-2.5 mb-1">
                <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] flex items-center justify-center">
                  <Sparkles className="w-[18px] h-[18px] text-[#2A46E6]" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#1D2445]">
                  {t('child.storyGenerator')}
                </h3>
              </div>
              <p className="text-xs text-[#5D6485] mb-4">{t('child.storySubtitle')}</p>

              <form onSubmit={handleGenerateStory} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-[#1D2445] mb-1.5 block">
                    {t('child.keywordsLabel')}
                  </label>
                  <Input
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder={t('child.storyKeywords')}
                  />
                </div>

                {/* Language toggle */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStoryLang('fr')}
                    className={[
                      'flex-1 py-2 rounded-xl text-sm font-bold transition cursor-pointer',
                      storyLang === 'fr'
                        ? 'bg-[#2A46E6] text-white'
                        : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#dfe6ff]',
                    ].join(' ')}
                  >
                    {t('child.french')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoryLang('ar')}
                    className={[
                      'flex-1 py-2 rounded-xl text-sm font-bold transition cursor-pointer',
                      storyLang === 'ar'
                        ? 'bg-[#2A46E6] text-white'
                        : 'bg-[#EEF2FF] text-[#5D6485] hover:bg-[#dfe6ff]',
                    ].join(' ')}
                  >
                    {t('child.arabic')}
                  </button>
                </div>

                {storyError && <p className="text-xs text-[#8f2e2e]">{storyError}</p>}

                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-[#2A46E6] to-[#3B6CFF]"
                  disabled={isGenerating}
                >
                  <Sparkles className="w-4 h-4" />
                  {isGenerating ? t('app.loading') : t('child.createStory')}
                </Button>
              </form>

              {/* Generated story preview */}
              {generatedStory && (
                <div className="mt-4 p-4 rounded-xl bg-[#FFF8E9] border border-[#E6E1D6]">
                  <h4 className="font-bold text-sm text-[#1D2445] mb-1">
                    {generatedStory.titre}
                  </h4>
                  <p className="text-xs text-[#5D6485] line-clamp-4">{generatedStory.texte}</p>
                  <button
                    onClick={handleSendStoryToReader}
                    className="mt-2.5 text-sm font-bold text-[#2A46E6] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {t('child.sendToReader')}{' '}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Boutique de la mascotte */}
            <div
              ref={shopSectionRef}
              className="bg-white border border-[#E6E1D6] rounded-[20px] p-6 shadow-[6px_6px_16px_rgba(29,36,69,0.06),-4px_-4px_12px_rgba(255,255,255,0.8)]"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF5D6] flex items-center justify-center">
                    <ShoppingBag className="w-[18px] h-[18px] text-[#7a5800]" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#1D2445]">
                    {t('child.shop')}
                  </h3>
                </div>
                <Badge tone="warning">
                  <Coins className="w-3.5 h-3.5" /> {coins}
                </Badge>
              </div>
              <p className="text-xs text-[#5D6485] mb-4">{t('child.shopSubtitle')}</p>

              {/* Mascot preview area */}
              <div className="flex flex-col items-center mb-5 py-4 rounded-2xl bg-gradient-to-b from-[#EEF2FF] to-[#FFF8E9] border border-[#E6E1D6]/50">
                <Mascot skin={previewSkin ?? activeSkin} size={100} animate />
                <p className="mt-2 font-bold text-sm text-[#1D2445]">
                  {(() => {
                    const displayId = previewSkin ?? activeSkin;
                    const s = MASCOT_SKINS.find(sk => sk.id === displayId);
                    return s ? (i18n.language === 'ar' ? s.nameAr : s.nameFr) : '';
                  })()}
                </p>
                {previewSkin && previewSkin !== activeSkin && (
                  <span className="text-[10px] text-[#5D6485] mt-0.5">{t('child.shopPreview')}</span>
                )}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {MASCOT_SKINS.map((skin) => {
                  const owned = unlockedSkins.includes(skin.id);
                  const equipped = activeSkin === skin.id;
                  const canAfford = coins >= skin.cost;
                  const isPreviewing = previewSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      onMouseEnter={() => setPreviewSkin(skin.id)}
                      onMouseLeave={() => setPreviewSkin(null)}
                      onClick={() => unlockOrEquipSkin(skin.id, skin.cost)}
                      disabled={!owned && !canAfford}
                      className={[
                        'relative p-2.5 rounded-xl border-2 text-center transition-all duration-200 cursor-pointer group',
                        equipped
                          ? 'border-[#FFC629] bg-[#FFF5D6] shadow-[0_0_12px_rgba(255,198,41,0.3)]'
                          : isPreviewing
                            ? 'border-[#3B6CFF] bg-[#EEF2FF] scale-105'
                            : owned
                              ? 'border-[#BDEAC7] bg-white hover:bg-[#E9F9ED]/50 hover:scale-105'
                              : canAfford
                                ? 'border-[#E6E1D6] bg-white hover:bg-[#FFF8E9] hover:scale-105'
                                : 'border-[#E6E1D6] bg-[#F5F4F0] opacity-60 cursor-not-allowed',
                      ].join(' ')}
                    >
                      {!owned && (
                        <div className="absolute top-1.5 right-1.5">
                          <Lock className="w-3 h-3 text-[#9CA3AF]" />
                        </div>
                      )}
                      <div className="w-12 h-12 mx-auto flex items-center justify-center">
                        <Mascot skin={skin.id} size={48} />
                      </div>
                      <div className="font-bold text-[10px] text-[#1D2445] mt-1 leading-tight truncate">
                        {i18n.language === 'ar' ? skin.nameAr : skin.nameFr}
                      </div>
                      <div className="mt-1">
                        {equipped ? (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#1c5c2e] bg-[#E9F9ED] px-2 py-0.5 rounded-full">
                            <Check className="w-2.5 h-2.5" /> {t('child.skinActive')}
                          </span>
                        ) : owned ? (
                          <span className="inline-flex items-center text-[9px] font-bold text-[#2A46E6] bg-[#EEF2FF] px-2 py-0.5 rounded-full">
                            {t('child.skinChoose')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#7a5800] bg-[#FFF5D6] px-2 py-0.5 rounded-full">
                            <Coins className="w-2.5 h-2.5" /> {skin.cost}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ===== 4. Dernieres seances + Succes recents ===== */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Dernieres seances */}
            <div className="bg-white border border-[#E6E1D6] rounded-[20px] p-6 shadow-[6px_6px_16px_rgba(29,36,69,0.06),-4px_-4px_12px_rgba(255,255,255,0.8)]">
              <h3 className="font-display text-lg font-bold text-[#1D2445] mb-4">
                {t('child.recentSessionsTitle')}
              </h3>
              {recentSessions.length === 0 ? (
                <p className="text-sm text-[#5D6485] py-4 text-center">
                  {t('child.subtitle')}
                </p>
              ) : (
                <div className="space-y-3">
                  {recentSessions.slice(0, 4).map((s, idx) => (
                    <div
                      key={s.id || idx}
                      className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF8E9] border border-[#E6E1D6]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4 text-[#2A46E6]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-[#1D2445] truncate">{s.titre}</p>
                        <p className="text-xs text-[#5D6485]">
                          {s.date
                            ? new Date(s.date).toLocaleDateString(
                                i18n.language === 'ar' ? 'ar-SA' : 'fr-FR',
                              )
                            : ''}{' '}
                          &middot; {Math.max(1, Math.round(s.temps_secondes / 60))} min
                        </p>
                      </div>
                      <Badge tone="primary" className="shrink-0">
                        +{Math.max(5, Math.round(s.temps_secondes / 6))} XP
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Succes recents */}
            <div
              ref={achievementsRef}
              className="bg-white border border-[#E6E1D6] rounded-[20px] p-6 shadow-[6px_6px_16px_rgba(29,36,69,0.06),-4px_-4px_12px_rgba(255,255,255,0.8)]"
            >
              <h3 className="font-display text-lg font-bold text-[#1D2445] mb-4">
                {t('child.achievementsTitle')}
              </h3>
              <div className="space-y-3">
                {achievements.map((ach, idx) => (
                  <div
                    key={idx}
                    className={[
                      'flex items-center gap-3 p-3.5 rounded-xl border',
                      ach.unlocked
                        ? 'bg-[#E9F9ED] border-[#BDEAC7]'
                        : 'bg-[#FFF8E9] border-[#E6E1D6] opacity-50',
                    ].join(' ')}
                  >
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-xl shadow-sm shrink-0">
                      {ach.icon}
                    </div>
                    <span className="font-bold text-sm text-[#1D2445] flex-1">{ach.title}</span>
                    {ach.unlocked && (
                      <span className="text-sm font-bold text-[#1c5c2e]">{'✓'}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ===== 5. Rejoindre une classe ===== */}
          <div className="bg-white border border-[#E6E1D6] rounded-[20px] p-6 shadow-[6px_6px_16px_rgba(29,36,69,0.06),-4px_-4px_12px_rgba(255,255,255,0.8)]">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] flex items-center justify-center">
                <Users className="w-5 h-5 text-[#2A46E6]" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#1D2445]">
                {t('classes.joinClass')}
              </h3>
            </div>
            <p className="text-sm text-[#5D6485] mb-4">
              {t('classes.joinHint', 'Entre le code donné par ton enseignant pour rejoindre sa classe.')}
            </p>
            <form
              className="flex gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (classCode.trim()) {
                  setClassJoinMsg(null);
                  joinClassMut.mutate(classCode.trim());
                }
              }}
            >
              <Input
                placeholder={t('classes.joinCode')}
                value={classCode}
                onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                className="flex-1 font-mono tracking-widest text-center text-lg uppercase"
              />
              <Button type="submit" disabled={!classCode.trim() || joinClassMut.isPending}>
                {joinClassMut.isPending ? '...' : t('classes.join')}
              </Button>
            </form>
            {classJoinMsg && (
              <p className={`text-sm mt-3 font-medium ${classJoinMsg.ok ? 'text-[#1c5c2e]' : 'text-red-500'}`}>
                {classJoinMsg.text}
              </p>
            )}
          </div>
        </div>
      </div>

    </div>
  );
};
