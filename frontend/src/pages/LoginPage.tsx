import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

type LoginValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const setUser = useAuthStore((s) => s.setUser);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError('');
    try {
      const user = await authService.login(values.identifier, values.password);
      setUser(user);
      const from = (location.state as { from?: string })?.from;
      if (from) {
        navigate(from, { replace: true });
      } else if (user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'teacher') {
        navigate('/teacher', { replace: true });
      } else if (user.role === 'parent') {
        navigate('/parent', { replace: true });
      } else if (user.role === 'aesh') {
        navigate('/aesh', { replace: true });
      } else {
        navigate('/child', { replace: true });
      }
    } catch {
      setServerError(t('auth.invalidCredentials'));
    }
  };

  return (
    <div className="relative max-w-md mx-auto py-10">
      <div className="lunoo-deco-circle lunoo-deco-yellow w-48 h-48 -top-10 -left-20" />
      <div className="lunoo-deco-circle lunoo-deco-purple w-56 h-56 -bottom-16 -right-20" />
      <Card className="relative z-10 p-8 space-y-6 lunoo-card-hover">
        <div className="text-center space-y-2">
          <div className="lunoo-icon-box lunoo-icon-box-primary mx-auto mb-2">
            <LogIn className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1D2445]">{t('auth.loginTitle')}</h1>
          <p className="text-sm text-[#5D6485]">{t('auth.loginSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-[#1D2445]">{t('auth.identifier')}</label>
            <Input {...register('identifier')} placeholder="email@exemple.com" autoComplete="username" />
            {errors.identifier && <p className="text-xs text-[#b84747]">{t('auth.invalidCredentials')}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-[#1D2445]">{t('auth.password')}</label>
            <Input type="password" {...register('password')} autoComplete="current-password" />
          </div>

          {serverError && (
            <div className="p-3 rounded-xl bg-[#FFEDE9] border border-[#FF8E7A] text-sm text-[#8f2e2e] font-medium">
              {serverError}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <LogIn className="w-4 h-4" />
            {isSubmitting ? t('app.loading') : t('auth.submitLogin')}
          </Button>
        </form>

        <p className="text-center text-sm text-[#5D6485]">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="text-[#2A46E6] font-bold hover:underline">
            {t('nav.register')}
          </Link>
        </p>
      </Card>
    </div>
  );
};
