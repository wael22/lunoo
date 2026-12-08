import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

const registerSchema = z.object({
  parent: z.string().min(1),
  enfant: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(4),
  role: z.enum(['parent', 'child', 'teacher']),
});

type RegisterValues = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'parent' },
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError('');
    try {
      const res = await authService.register(values);
      if (res.status === 'EMAIL_EXISTS') {
        setServerError(t('auth.emailExists'));
        return;
      }
      if (res.user) {
        setUser(res.user);
        navigate(res.user.role === 'teacher' ? '/teacher' : res.user.role === 'parent' ? '/parent' : '/child');
      }
    } catch {
      setServerError(t('app.error'));
    }
  };

  return (
    <div className="relative max-w-md mx-auto py-8">
      <div className="lunoo-deco-circle lunoo-deco-purple w-52 h-52 -top-12 -right-16" />
      <div className="lunoo-deco-circle lunoo-deco-yellow w-44 h-44 -bottom-10 -left-16" />
      <Card className="relative z-10 p-8 space-y-6 lunoo-card-hover">
        <div className="text-center space-y-2">
          <div className="lunoo-icon-box lunoo-icon-box-accent mx-auto mb-2">
            <UserPlus className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1D2445]">{t('auth.registerTitle')}</h1>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">{t('auth.role')}</label>
            <select
              {...register('role')}
              className="w-full h-11 px-4 rounded-xl border border-[#E6E1D6] bg-white text-[#1D2445] focus:outline-none focus:ring-2 focus:ring-[#2A46E6]"
            >
              <option value="parent">{t('auth.roles.parent')}</option>
              <option value="child">{t('auth.roles.child')}</option>
              <option value="teacher">{t('auth.roles.teacher')}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold">{t('auth.parentName')}</label>
            <Input {...register('parent')} />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold">{t('auth.childName')}</label>
            <Input {...register('enfant')} />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold">{t('auth.email')}</label>
            <Input type="email" {...register('email')} />
            {errors.email && <p className="text-xs text-[#b84747]">Email invalide</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold">{t('auth.password')}</label>
            <Input type="password" {...register('password')} />
          </div>

          {serverError && (
            <div className="p-3 rounded-xl bg-[#FFEDE9] border border-[#FF8E7A] text-sm text-[#8f2e2e] font-medium">
              {serverError}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <UserPlus className="w-4 h-4" />
            {isSubmitting ? t('app.loading') : t('auth.submitRegister')}
          </Button>
        </form>

        <p className="text-center text-sm text-[#5D6485]">
          {t('auth.hasAccount')}{' '}
          <Link to="/login" className="text-[#2A46E6] font-bold hover:underline">
            {t('nav.login')}
          </Link>
        </p>
      </Card>
    </div>
  );
};
