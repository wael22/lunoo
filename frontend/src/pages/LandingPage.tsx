import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowRight,
  Battery,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Focus,
  GraduationCap,
  HeartHandshake,
  Mic,
  Palette,
  Play,
  Ruler,
  Scissors,
  Shield,
  Sparkles,
  Type,
  Zap,
} from 'lucide-react';
import lunooLogo from '@/assets/lunoo-logo.png';
import { Button } from '@/components/ui/Button';
import { Mascot } from '@/components/common/Mascot';

const READING_TOOLS = [
  { icon: Type, color: '#2A46E6', bg: '#EEF2FF', titleKey: 'landing.toolOpenDyslexic', descKey: 'landing.toolOpenDyslexicDesc' },
  { icon: Scissors, color: '#6B5BFF', bg: '#F0EDFF', titleKey: 'landing.toolSyllables', descKey: 'landing.toolSyllablesDesc' },
  { icon: Palette, color: '#2A46E6', bg: '#EEF2FF', titleKey: 'landing.toolColors', descKey: 'landing.toolColorsDesc' },
  { icon: Ruler, color: '#FF8E7A', bg: '#FFEDE9', titleKey: 'landing.toolRuler', descKey: 'landing.toolRulerDesc' },
  { icon: Focus, color: '#FFC629', bg: '#FFF5D6', titleKey: 'landing.toolTunnel', descKey: 'landing.toolTunnelDesc' },
  { icon: EyeOff, color: '#6B5BFF', bg: '#F0EDFF', titleKey: 'landing.toolPunctuation', descKey: 'landing.toolPunctuationDesc' },
];

const MODE_PILLS = [
  { label: 'Lecture', color: '#2A46E6' },
  { label: 'Coach IA', color: '#6B5BFF' },
  { label: 'Détective', color: '#FF8E7A' },
  { label: 'Écho', color: '#E84393' },
  { label: 'Compréhension', color: '#00B894' },
  { label: 'Maths', color: '#6B5BFF' },
];

export const LandingPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-20 py-4">
      {/* ===== 1. HERO SECTION ===== */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#EEF2FF] via-[#FFF8E9] to-[#EEF2FF] p-8 sm:p-12 lg:p-16">
        <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-10">
          <div className="max-w-xl space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFC629]/20 text-[#7a5811] text-sm font-bold">
              <Sparkles className="w-4 h-4 text-[#FFC629]" />
              {t('landing.heroBadge')}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#1D2445] leading-tight">
              {t('landing.heroTitlePre')}{' '}
              <span className="relative inline-block">
                <span className="relative z-10">{t('landing.heroTitleHighlight')}</span>
                <span className="absolute bottom-1 left-0 w-full h-3 bg-[#FFC629]/40 -z-0 rounded" />
              </span>
              {t('landing.heroTitlePost')}
            </h1>

            <p className="text-base sm:text-lg text-[#5D6485] leading-relaxed max-w-lg">
              {t('landing.heroDescription')}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/register">
                <Button size="lg" variant="primary">
                  {t('landing.ctaRegister')}
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link to="/reader">
                <Button size="lg" variant="outline">
                  <Play className="w-5 h-5" />
                  {t('landing.ctaDemo')}
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm text-[#5D6485] font-medium">
              <span className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#EEF2FF] flex items-center justify-center text-[10px]">🌐</span>
                {t('landing.trustBilingual')}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#EEF2FF] flex items-center justify-center text-[10px]">📚</span>
                {t('landing.trustProgram')}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#EEF2FF] flex items-center justify-center text-[10px]">🔒</span>
                {t('landing.trustPrivacy')}
              </span>
            </div>
          </div>

          {/* Right illustration area */}
          <div className="relative shrink-0">
            <div className="bg-white p-8 rounded-[24px] border border-[#E6E1D6] shadow-lg flex flex-col items-center gap-4">
              <Mascot skin="glasses" size={160} />
              <div className="flex items-center gap-2 text-sm font-semibold text-[#2A46E6]">
                <Sparkles className="w-4 h-4" />
                <span>{t('app.tagline')}</span>
              </div>
            </div>
            {/* Floating XP badge */}
            <div className="absolute -top-3 -right-3 bg-white border border-[#E6E1D6] rounded-2xl px-3 py-2 shadow-md flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#FFC629] flex items-center justify-center">
                <Zap className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-[10px] text-[#5D6485]">{t('landing.rewardLabel')}</div>
                <div className="font-bold text-sm text-[#1D2445]">+40 XP</div>
              </div>
            </div>
            {/* Floating karaoke card */}
            <div className="absolute -bottom-4 -left-6 bg-white border border-[#E6E1D6] rounded-2xl px-4 py-2.5 shadow-md">
              <div className="text-[10px] text-[#5D6485] mb-1">{t('landing.karaokeLabel')}</div>
              <div className="text-sm font-semibold text-[#1D2445]">
                Le petit <span className="bg-[#FFC629]/40 px-1 rounded font-bold">{t('landing.karaokeHighlight')}</span> joue
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 2. READING TOOLS GRID ===== */}
      <section className="space-y-8">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-bold tracking-widest uppercase text-[#2A46E6]">
            {t('landing.toolsSectionLabel')}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1D2445]">
            {t('landing.toolsSectionTitle')}
          </h2>
          <p className="text-[#5D6485]">
            {t('landing.toolsSectionSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {READING_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.titleKey}
                className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3 hover:shadow-md transition-shadow"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: tool.bg }}
                >
                  <Icon className="w-5 h-5" style={{ color: tool.color }} />
                </div>
                <h3 className="font-display font-bold text-[#1D2445]">{t(tool.titleKey)}</h3>
                <p className="text-sm text-[#5D6485] leading-relaxed">{t(tool.descKey)}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===== 3. COACH IA SECTION ===== */}
      <section className="flex flex-col lg:flex-row items-center gap-10">
        {/* Left: mockup card */}
        <div className="w-full lg:w-5/12 bg-white border border-[#E6E1D6] rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#EEF2FF] flex items-center justify-center">
              <Mic className="w-5 h-5 text-[#2A46E6]" />
            </div>
            <div>
              <div className="font-bold text-sm text-[#1D2445]">{t('landing.coachCardTitle')}</div>
              <div className="text-xs text-[#5D6485]">{t('landing.coachCardSubtitle')}</div>
            </div>
          </div>

          <div className="bg-[#FFF8E9] rounded-xl p-4 text-lg font-semibold text-[#1D2445] text-center">
            {t('landing.coachSampleText')}
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#2A46E6] flex items-center justify-center">
              <Mic className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-[#5D6485] mb-1">{t('landing.coachScoreLabel')}</div>
              <div className="h-2.5 bg-[#EEF2FF] rounded-full overflow-hidden">
                <div className="h-full bg-[#2A46E6] rounded-full" style={{ width: '92%' }} />
              </div>
            </div>
            <span className="text-sm font-bold text-[#2A46E6]">92 %</span>
          </div>

          <div className="flex items-center gap-2 text-sm font-semibold text-[#00B894]">
            <Check className="w-4 h-4" />
            {t('landing.coachBravo')}
          </div>
        </div>

        {/* Right: text */}
        <div className="flex-1 space-y-5">
          <span className="text-xs font-bold tracking-widest uppercase text-[#2A46E6]">
            {t('landing.coachSectionLabel')}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1D2445]">
            {t('landing.coachSectionTitle')}
          </h2>
          <p className="text-[#5D6485] leading-relaxed">
            {t('landing.coachSectionDesc')}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {MODE_PILLS.map((pill) => (
              <span
                key={pill.label}
                className="px-4 py-1.5 rounded-full text-sm font-bold text-white"
                style={{ backgroundColor: pill.color }}
              >
                {pill.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ===== 4. AI GUARDIAN SECTION ===== */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2A46E6] to-[#1D2445] p-8 sm:p-12 lg:p-16">
        <div className="flex flex-col lg:flex-row items-start gap-10">
          {/* Left text */}
          <div className="flex-1 space-y-5 text-white">
            <span className="text-xs font-bold tracking-widest uppercase text-[#FFC629]">
              {t('landing.guardianLabel')}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
              {t('landing.guardianTitle')}
            </h2>
            <p className="text-white/80 leading-relaxed">
              {t('landing.guardianDesc')}
            </p>
            <div className="flex items-start gap-2 text-sm text-white/60 pt-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t('landing.guardianDisclaimer')}</span>
            </div>
          </div>

          {/* Right stat cards */}
          <div className="grid grid-cols-2 gap-4 w-full lg:w-5/12">
            {[
              { icon: Eye, value: '17', label: t('landing.guardianBlinks'), color: '#3B6CFF' },
              { icon: Battery, value: t('landing.guardianFatigueValue'), label: t('landing.guardianFatigue'), color: '#6B5BFF' },
              { icon: AlertTriangle, value: '2', label: t('landing.guardianDistractions'), color: '#FF8E7A' },
              { icon: Ruler, value: '48 cm', label: t('landing.guardianDistance'), color: '#FFC629' },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="bg-white/10 backdrop-blur-sm rounded-2xl p-5 space-y-2"
                >
                  <Icon className="w-5 h-5" style={{ color: stat.color }} />
                  <div className="font-display text-2xl font-extrabold text-white">{stat.value}</div>
                  <div className="text-xs text-white/60">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===== 5. PARENT & TEACHER PORTAL CARDS ===== */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Parent card */}
        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-8 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#FFEDE9] flex items-center justify-center">
            <HeartHandshake className="w-6 h-6 text-[#FF8E7A]" />
          </div>
          <h3 className="font-display text-xl font-bold text-[#1D2445]">{t('landing.forParents')}</h3>
          <ul className="space-y-3">
            {[t('landing.parentFeature1'), t('landing.parentFeature2'), t('landing.parentFeature3')].map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-[#5D6485]">
                <Check className="w-4 h-4 text-[#BDEAC7] shrink-0 mt-0.5" />
                {item}
              </li>
            ))}
          </ul>
          <Link to="/parent" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2A46E6] hover:underline">
            {t('landing.parentLink')}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Teacher card */}
        <div className="bg-[#2A46E6] rounded-2xl p-8 space-y-5 text-white">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <h3 className="font-display text-xl font-bold">{t('landing.forTeachers')}</h3>
          <ul className="space-y-3">
            {[t('landing.teacherFeature1'), t('landing.teacherFeature2'), t('landing.teacherFeature3')].map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-white/80">
                <Check className="w-4 h-4 text-[#BDEAC7] shrink-0 mt-0.5" />
                {item}
              </li>
            ))}
          </ul>
          <Link to="/teacher" className="inline-flex items-center gap-1.5 text-sm font-bold text-white hover:underline">
            {t('landing.teacherLink')}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* ===== 6. BILINGUAL BANNER ===== */}
      <section className="rounded-[28px] bg-[#EEF2FF] p-8 sm:p-12 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1D2445]">
            {t('landing.bilingualTitle')}
          </h2>
          <p className="text-sm text-[#5D6485]">
            {t('landing.bilingualSubtitle')}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-14 h-14 rounded-full bg-white border border-[#E6E1D6] flex items-center justify-center font-display text-xl font-bold text-[#2A46E6]">
            Aa
          </div>
          <div className="w-14 h-14 rounded-full bg-[#2A46E6] flex items-center justify-center font-display text-xl font-bold text-white">
            ع
          </div>
        </div>
      </section>

      {/* ===== 7. FOOTER ===== */}
      <footer className="border-t border-[#E6E1D6] pt-10 pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div className="space-y-3">
            <img src={lunooLogo} alt="LUNOO" className="h-8 w-auto" />
            <p className="text-sm text-[#5D6485] leading-relaxed max-w-xs">
              {t('landing.footerTagline')}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="font-bold text-sm text-[#1D2445]">{t('landing.footerProduct')}</h4>
            <ul className="space-y-2 text-sm text-[#5D6485]">
              <li><Link to="/reader" className="hover:text-[#2A46E6]">{t('landing.footerFeatures')}</Link></li>
              <li><Link to="/reader" className="hover:text-[#2A46E6]">{t('landing.footerCoach')}</Link></li>
              <li><Link to="/reader" className="hover:text-[#2A46E6]">{t('landing.footerGuardian')}</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-bold text-sm text-[#1D2445]">{t('landing.footerContact')}</h4>
            <ul className="space-y-2 text-sm text-[#5D6485]">
              <li><Link to="/register" className="hover:text-[#2A46E6]">{t('landing.footerDemoRequest')}</Link></li>
              <li><span className="hover:text-[#2A46E6] cursor-pointer">{t('landing.footerPrivacy')}</span></li>
              <li><span className="hover:text-[#2A46E6] cursor-pointer">{t('landing.footerHelp')}</span></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E6E1D6] flex items-center justify-center">
          <div className="flex items-center gap-2 text-xs text-[#5D6485]">
            <Shield className="w-3.5 h-3.5 text-[#BDEAC7]" />
            <span>{t('landing.footerCopyright')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
