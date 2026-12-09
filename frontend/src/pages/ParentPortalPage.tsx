import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ComposedChart,
  Bar,
  Line,
  BarChart,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  Cell,
} from 'recharts';
import {
  BookOpen,
  Clock,
  Search,
  AlertCircle,
  Eye,
  Battery,
  Lightbulb,
  TrendingUp,
  MessageSquare,
  Send,
  UserCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { sessionsService } from '@/services/sessions.service';
import { usersService } from '@/services/users.service';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

/* ------------------------------------------------------------------ */
/*  Helper: format seconds to "X h YY" or "X min"                    */
/* ------------------------------------------------------------------ */
function formatReadingTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')}`;
  return `${minutes} min`;
}

/* ------------------------------------------------------------------ */
/*  Mock / computed data builders                                      */
/* ------------------------------------------------------------------ */
function buildProgressionData(sessions: { temps_secondes: number }[]) {
  return sessions.slice(-10).map((s, i) => ({
    name: `S${i + 1}`,
    duration: Math.round(s.temps_secondes / 60),
    fluidity: Math.min(100, 40 + i * 6 + Math.round(Math.random() * 10)),
  }));
}

function buildFrequencyData(t: (k: string) => string) {
  const days = [
    t('parent.weekdayMon'),
    t('parent.weekdayTue'),
    t('parent.weekdayWed'),
    t('parent.weekdayThu'),
    t('parent.weekdayFri'),
    t('parent.weekdaySat'),
    t('parent.weekdaySun'),
  ];
  const counts = [4, 3, 5, 2, 4, 1, 2];
  return days.map((d, i) => ({ day: d, count: counts[i] }));
}

function buildDifficultWordsChart(words: { mot: string; count: number }[]) {
  const fallback = [
    { mot: 'formidable', count: 9 },
    { mot: 'jardin', count: 7 },
    { mot: 'chaise', count: 5 },
    { mot: 'constellation', count: 4 },
    { mot: 'brillante', count: 3 },
  ];
  const source = words.length > 0 ? words.slice(0, 5) : fallback;
  return source.map((w) => ({ word: w.mot, count: w.count }));
}

const WORD_BAR_COLORS = ['#FF8E7A', '#FF8E7A', '#FFA98E', '#FFC629', '#FFC629'];

/* ------------------------------------------------------------------ */
/*  Session history table mock data builder                            */
/* ------------------------------------------------------------------ */
function buildSessionRows(
  sessions: { id?: number; titre: string; date: string; temps_secondes: number; distractions: number }[],
  difficultWords: { mot: string; titre_lecon: string; count: number }[],
) {
  if (sessions.length === 0) return [];
  return sessions.slice(0, 8).map((s) => {
    const relatedWords = difficultWords
      .filter((w) => w.titre_lecon === s.titre)
      .slice(0, 3)
      .map((w) => w.mot);
    const feedbacks = [
      'Bonne concentration, quelques hésitations sur les mots longs.',
      'Lecture fluide, rythme en amélioration.',
      'Attention soutenue, bravo !',
      'Quelques distractions en fin de séance.',
    ];
    return {
      id: s.id || Math.random(),
      lesson: s.titre,
      date: s.date,
      duration: `${Math.round(s.temps_secondes / 60)} min`,
      words: relatedWords.length > 0 ? relatedWords : ['--'],
      feedback: feedbacks[Math.floor(Math.random() * feedbacks.length)],
    };
  });
}

/* ================================================================== */
/*  COMPONENT                                                          */
/* ================================================================== */
export const ParentPortalPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const user = useAuthStore((s) => s.user);

  const [childName, setChildName] = useState(user?.nom_enfant || 'Enfant');
  const [activeQuery, setActiveQuery] = useState(user?.nom_enfant || 'Enfant');
  const [activePeriod, setActivePeriod] = useState<'30' | '7' | 'all'>('30');
  const [followEmail, setFollowEmail] = useState('');
  const qc = useQueryClient();

  /* ---------- API calls (preserved) ---------- */
  const { data: sessions = [], isLoading: loadingSessions } = useQuery({
    queryKey: ['parent-sessions', activeQuery],
    queryFn: () => sessionsService.getStudentSessions(activeQuery),
    enabled: !!activeQuery.trim(),
  });

  const { data: difficultWords = [] } = useQuery({
    queryKey: ['parent-difficult-words', activeQuery],
    queryFn: () => sessionsService.getDifficultWords(activeQuery),
    enabled: !!activeQuery.trim(),
  });

  const { data: myStudents = [] } = useQuery({
    queryKey: ['parent-my-students'],
    queryFn: usersService.getMyStudents,
  });

  const { data: followData } = useQuery({
    queryKey: ['parent-follow-requests'],
    queryFn: usersService.getFollowRequests,
  });

  const sendFollowMut = useMutation({
    mutationFn: (email: string) => usersService.sendFollowRequest(email),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['parent-follow-requests'] }); qc.invalidateQueries({ queryKey: ['parent-my-students'] }); setFollowEmail(''); },
  });

  /* ---------- Derived data ---------- */
  const totalSeconds = sessions.reduce((acc, s) => acc + (s.temps_secondes || 0), 0);

  const progressionData = useMemo(() => buildProgressionData(sessions), [sessions]);
  const frequencyData = useMemo(() => buildFrequencyData(t), [t]);
  const wordChartData = useMemo(() => buildDifficultWordsChart(difficultWords), [difficultWords]);
  const sessionRows = useMemo(() => buildSessionRows(sessions, difficultWords), [sessions, difficultWords]);

  /* ---------- Period filter handler ---------- */
  const periods: { key: '30' | '7' | 'all'; label: string }[] = [
    { key: '30', label: t('parent.period30') },
    { key: '7', label: t('parent.period7') },
    { key: 'all', label: t('parent.periodAll') },
  ];

  /* ================================================================ */
  /*  RENDER                                                           */
  /* ================================================================ */
  return (
    <div className="min-h-screen bg-[#FFF8E9]">
      <main className="max-w-[1400px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Search child */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveQuery(childName);
          }}
          className="flex items-center bg-white border border-[#E6E1D6] rounded-xl px-4 py-2.5 gap-2 max-w-md"
        >
          <Search className="w-4 h-4 text-[#5D6485] shrink-0" />
          <input
            value={childName}
            onChange={(e) => setChildName(e.target.value)}
            placeholder={t('parent.searchPlaceholder')}
            className="bg-transparent outline-none text-sm text-[#1D2445] placeholder:text-[#5D6485] w-full"
          />
        </form>
        {/* ============================================================ */}
        {/*  CHILD PROFILE + PERIOD FILTER                               */}
        {/* ============================================================ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-[#6B5BFF] to-[#2A46E6] flex items-center justify-center text-white text-2xl sm:text-3xl font-bold shrink-0 shadow-lg">
              {activeQuery.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1D2445]">
                {activeQuery}
              </h1>
              <p className="text-sm text-[#5D6485] mt-0.5">
                {t('parent.childAge', { age: 8 })} &middot; {t('parent.childLevel', { level: 2 })} &middot;{' '}
                {t('parent.lastSession', { when: 'hier' })}
              </p>
            </div>
          </div>

          {/* Period pills */}
          <div className="flex gap-2">
            {periods.map((p) => (
              <button
                key={p.key}
                onClick={() => setActivePeriod(p.key)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition cursor-pointer ${
                  activePeriod === p.key
                    ? 'bg-[#2A46E6] text-white shadow-sm'
                    : 'bg-white text-[#5D6485] border border-[#E6E1D6] hover:bg-[#EEF2FF]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* ============================================================ */}
        {/*  FOLLOW MY CHILD                                              */}
        {/* ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Send className="w-5 h-5 text-[#2A46E6]" />
              <h3 className="font-display font-bold text-[#1D2445]">{t('follow.sendRequest')}</h3>
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); if (followEmail.trim()) sendFollowMut.mutate(followEmail.trim()); }}
              className="flex gap-2"
            >
              <Input
                type="email"
                value={followEmail}
                onChange={(e) => setFollowEmail(e.target.value)}
                placeholder={t('follow.emailPlaceholder')}
                className="flex-1"
              />
              <Button type="submit" size="sm" disabled={sendFollowMut.isPending}>
                <Send className="w-4 h-4" />
              </Button>
            </form>
            {sendFollowMut.isSuccess && (
              <p className="text-xs text-[#1c5c2e] font-semibold">{t('follow.requestSent')}</p>
            )}
            {followData?.sent && followData.sent.length > 0 && (
              <div className="space-y-1.5 mt-1">
                {followData.sent.map((r) => (
                  <div key={r.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FFF8E9] border border-[#E6E1D6]">
                    <span className="text-sm text-[#1D2445]">{r.to_name || `ID ${r.to_user_id}`}</span>
                    <Badge tone={r.status === 'accepted' ? 'success' : r.status === 'rejected' ? 'alert' : 'warning'}>
                      {t(`follow.${r.status}`)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {myStudents.length > 0 && (
            <Card className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#1c5c2e]" />
                <h3 className="font-display font-bold text-[#1D2445]">{t('follow.myStudents')}</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {myStudents.map((s) => (
                  <div key={s.id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E9F9ED] border border-[#BDEAC7]">
                    <div className="w-7 h-7 rounded-full bg-[#BDEAC7] flex items-center justify-center text-xs font-bold text-[#1c5c2e]">
                      {s.nom_enfant?.[0]?.toUpperCase() || '?'}
                    </div>
                    <span className="text-sm font-semibold text-[#1D2445]">{s.nom_enfant}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* ============================================================ */}
        {/*  3 KPI CARDS                                                  */}
        {/* ============================================================ */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Time */}
          <Card className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6 text-[#2A46E6]" />
            </div>
            <div>
              <div className="text-xs text-[#5D6485] font-semibold uppercase tracking-wide">
                {t('parent.totalTime')}
              </div>
              <div className="font-display text-2xl font-extrabold text-[#1D2445]">
                {formatReadingTime(totalSeconds)}
              </div>
            </div>
          </Card>

          {/* Sessions */}
          <Card className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E9F9ED] flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6 text-[#1c5c2e]" />
            </div>
            <div>
              <div className="text-xs text-[#5D6485] font-semibold uppercase tracking-wide">
                {t('parent.sessionsCount')}
              </div>
              <div className="font-display text-2xl font-extrabold text-[#1D2445]">{sessions.length}</div>
            </div>
          </Card>

          {/* Difficult words */}
          <Card className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF5D6] flex items-center justify-center shrink-0">
              <AlertCircle className="w-6 h-6 text-[#7a5800]" />
            </div>
            <div>
              <div className="text-xs text-[#5D6485] font-semibold uppercase tracking-wide">
                {t('parent.difficultWords')}
              </div>
              <div className="font-display text-2xl font-extrabold text-[#1D2445]">{difficultWords.length}</div>
            </div>
          </Card>
        </div>

        {/* ============================================================ */}
        {/*  TWO CHARTS: Progression + Frequency                         */}
        {/* ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_0.55fr] gap-6">
          {/* Progression chart */}
          <Card className="space-y-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D2445]">
                {t('parent.progressionTitle')}
              </h3>
              <p className="text-xs text-[#5D6485]">{t('parent.progressionSubtitle')}</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={progressionData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#5D6485' }} />
                  <YAxis
                    yAxisId="left"
                    domain={[0, 30]}
                    tick={{ fontSize: 12, fill: '#5D6485' }}
                    label={{ value: 'min', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#5D6485' }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: '#5D6485' }}
                    label={{ value: '%', angle: 90, position: 'insideRight', fontSize: 11, fill: '#5D6485' }}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #E6E1D6', fontSize: 13 }}
                  />
                  <Legend
                    iconType="square"
                    wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="duration"
                    name={t('parent.durationMin')}
                    fill="#BDEAC7"
                    radius={[6, 6, 0, 0]}
                    barSize={28}
                  />
                  <Line
                    yAxisId="right"
                    dataKey="fluidity"
                    name={t('parent.fluidity')}
                    stroke="#2A46E6"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#2A46E6' }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Frequency chart */}
          <Card className="space-y-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D2445]">
                {t('parent.frequencyTitle')}
              </h3>
              <p className="text-xs text-[#5D6485]">{t('parent.frequencySubtitle')}</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={frequencyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#5D6485' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#5D6485' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #E6E1D6', fontSize: 13 }}
                  />
                  <Bar dataKey="count" fill="#6B5BFF" radius={[6, 6, 0, 0]} barSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* ============================================================ */}
        {/*  TWO CARDS: Difficult Words Chart + Attention Indicators      */}
        {/* ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_0.55fr] gap-6">
          {/* Difficult words horizontal bar chart */}
          <Card className="space-y-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D2445]">
                {t('parent.difficultWordsTitle')}
              </h3>
              <p className="text-xs text-[#5D6485]">{t('parent.difficultWordsSubtitle')}</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={wordChartData}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#5D6485' }} />
                  <YAxis
                    type="category"
                    dataKey="word"
                    tick={{ fontSize: 13, fill: '#1D2445', fontWeight: 600 }}
                    width={110}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #E6E1D6', fontSize: 13 }}
                  />
                  <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={24}>
                    {wordChartData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={WORD_BAR_COLORS[index % WORD_BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Attention indicators */}
          <Card className="space-y-5">
            <h3 className="font-display text-lg font-bold text-[#1D2445]">
              {t('parent.attentionTitle')}
            </h3>

            <div className="space-y-5">
              {/* Blinks */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-[#1D2445]">
                    <Eye className="w-4 h-4 text-[#2A46E6]" />
                    <span className="font-medium">{t('parent.attentionBlinks')}</span>
                  </div>
                  <span className="text-sm font-bold text-[#1D2445]">17</span>
                </div>
                <div className="w-full h-2 bg-[#EEF2FF] rounded-full overflow-hidden">
                  <div className="h-full bg-[#2A46E6] rounded-full" style={{ width: '68%' }} />
                </div>
              </div>

              {/* Distractions */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-[#1D2445]">
                    <AlertCircle className="w-4 h-4 text-[#FF8E7A]" />
                    <span className="font-medium">{t('parent.attentionDistractions')}</span>
                  </div>
                  <span className="text-sm font-bold text-[#1D2445]">2</span>
                </div>
                <div className="w-full h-2 bg-[#FFEDE9] rounded-full overflow-hidden">
                  <div className="h-full bg-[#FF8E7A] rounded-full" style={{ width: '20%' }} />
                </div>
              </div>

              {/* Fatigue */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-[#1D2445]">
                    <Battery className="w-4 h-4 text-[#BDEAC7]" />
                    <span className="font-medium">{t('parent.attentionFatigue')}</span>
                  </div>
                  <Badge tone="success">{t('parent.attentionFatigueLow')}</Badge>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#5D6485] leading-relaxed border-t border-[#E6E1D6] pt-3">
              {t('parent.attentionDisclaimer')}
            </p>
          </Card>
        </div>

        {/* ============================================================ */}
        {/*  AI BILAN SECTION                                             */}
        {/* ============================================================ */}
        <div className="rounded-[20px] bg-gradient-to-r from-[#2A46E6] to-[#6B5BFF] p-6 sm:p-8 text-white shadow-lg">
          <div className="mb-5">
            <span className="text-xs font-bold uppercase tracking-widest opacity-80">
              {t('parent.aiBilanLabel')}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold mt-1">
              {t('parent.aiBilanTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Observation */}
            <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5" />
                <h4 className="font-bold text-sm">{t('parent.aiObservation')}</h4>
              </div>
              <p className="text-sm leading-relaxed opacity-90">{t('parent.aiObservationText')}</p>
            </div>

            {/* Analysis */}
            <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                <h4 className="font-bold text-sm">{t('parent.aiAnalysis')}</h4>
              </div>
              <p className="text-sm leading-relaxed opacity-90">{t('parent.aiAnalysisText')}</p>
            </div>

            {/* Advice */}
            <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-5 h-5" />
                <h4 className="font-bold text-sm">{t('parent.aiAdvice')}</h4>
              </div>
              <p className="text-sm leading-relaxed opacity-90">{t('parent.aiAdviceText')}</p>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/*  SESSION HISTORY TABLE                                        */}
        {/* ============================================================ */}
        <Card className="overflow-hidden !p-0">
          <div className="px-6 pt-6 pb-3">
            <h3 className="font-display text-lg font-bold text-[#1D2445]">{t('parent.history')}</h3>
          </div>

          {loadingSessions ? (
            <p className="px-6 pb-6 text-sm text-[#5D6485]">{t('app.loading')}</p>
          ) : sessionRows.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-[#5D6485]">{t('parent.noSessions')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-t border-b border-[#E6E1D6] bg-[#FAFAF7]">
                    <th className="text-start px-6 py-3 text-xs font-bold text-[#5D6485] uppercase tracking-wider">
                      {t('parent.tableLesson')}
                    </th>
                    <th className="text-start px-4 py-3 text-xs font-bold text-[#5D6485] uppercase tracking-wider">
                      {t('parent.tableDate')}
                    </th>
                    <th className="text-start px-4 py-3 text-xs font-bold text-[#5D6485] uppercase tracking-wider">
                      {t('parent.tableDuration')}
                    </th>
                    <th className="text-start px-4 py-3 text-xs font-bold text-[#5D6485] uppercase tracking-wider">
                      {t('parent.tableDifficultWords')}
                    </th>
                    <th className="text-start px-4 py-3 text-xs font-bold text-[#5D6485] uppercase tracking-wider">
                      {t('parent.tableFeedback')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sessionRows.map((row) => (
                    <tr key={row.id} className="border-b border-[#E6E1D6] last:border-b-0 hover:bg-[#FFF8E9] transition-colors">
                      <td className="px-6 py-4 font-semibold text-[#1D2445] whitespace-nowrap">
                        {row.lesson}
                      </td>
                      <td className="px-4 py-4 text-[#5D6485] whitespace-nowrap">{row.date}</td>
                      <td className="px-4 py-4 text-[#1D2445] font-medium whitespace-nowrap">{row.duration}</td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {row.words.map((w, wi) =>
                            w === '--' ? (
                              <span key={wi} className="text-[#5D6485]">--</span>
                            ) : (
                              <Badge key={wi} tone="warning" className="text-[11px]">
                                {w}
                              </Badge>
                            ),
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-[#5D6485] max-w-[260px]">
                        <div className="flex items-start gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-[#2A46E6] mt-0.5 shrink-0" />
                          <span className="line-clamp-2">{row.feedback}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
};
