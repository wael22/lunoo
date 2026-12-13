import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  GraduationCap,
  Home,
  LogOut,
  ScanText,
  Shield,
  Smile,
  Users,
} from 'lucide-react';
import lunooLogo from '@/assets/lunoo-logo.png';
import { useAuthStore } from '@/store/useAuthStore';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const fullLayoutRoutes = ['/aesh', '/reader', '/admin', '/child', '/teacher'];
  const isFullLayout = fullLayoutRoutes.includes(location.pathname);

  if (isFullLayout) {
    return <>{children}</>;
  }

  const navItems = [
    { to: '/', label: t('nav.home'), icon: Home, show: true },
    { to: '/child', label: t('nav.child'), icon: Smile, show: !!user && (user.role === 'child' || user.role === 'admin') },
    { to: '/reader', label: t('nav.reader'), icon: BookOpen, show: !!user && (user.role === 'child' || user.role === 'admin') },
    { to: '/ocr', label: t('nav.ocr'), icon: ScanText, show: !!user && (user.role === 'teacher' || user.role === 'admin') },
    { to: '/parent', label: t('nav.parent'), icon: Users, show: !!user && (user.role === 'parent' || user.role === 'admin') },
    { to: '/teacher', label: t('nav.teacher'), icon: GraduationCap, show: !!user && (user.role === 'teacher' || user.role === 'admin') },
    { to: '/admin', label: t('nav.admin'), icon: Shield, show: !!user && user.role === 'admin' },
  ].filter((item) => item.show);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8E9] text-[#1D2445]">
      {/* Glass header */}
      <header className="lunoo-header sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img src={lunooLogo} alt="LUNOO" className="h-9 w-auto object-contain" />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                    active
                      ? 'bg-[#2A46E6] text-white shadow-sm'
                      : 'text-[#5D6485] hover:text-[#1D2445] hover:bg-white/80'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            {user ? (
              <div className="flex items-center gap-2">
                <Badge tone="primary" className="hidden sm:inline-flex">
                  {user.nom_enfant || user.nom_parent || user.email} · {t(`auth.roles.${user.role}`)}
                </Badge>
                <Button variant="ghost" size="sm" onClick={handleLogout} aria-label={t('nav.logout')}>
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('nav.logout')}</span>
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="outline" size="sm">{t('nav.login')}</Button>
                </Link>
                <Link to="/register" className="hidden sm:inline-block">
                  <Button variant="primary" size="sm">{t('nav.register')}</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-10">
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6E1D6] flex justify-around py-2 px-1 shadow-[0_-4px_12px_rgba(29,36,69,0.06)]">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[11px] font-semibold transition ${
                active ? 'text-[#2A46E6]' : 'text-[#5D6485]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
