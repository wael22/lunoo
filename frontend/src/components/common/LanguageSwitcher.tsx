import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { applyDocumentDirection } from '@/i18n';
import { Button } from '@/components/ui/Button';

export const LanguageSwitcher: React.FC = () => {
  const { i18n } = useTranslation();
  const isAr = i18n.language === 'ar';

  const toggle = () => {
    const next = isAr ? 'fr' : 'ar';
    i18n.changeLanguage(next);
    applyDocumentDirection(next);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggle}
      aria-label={isAr ? 'Passer en français' : 'التبديل إلى العربية'}
      className="rounded-full px-3.5"
    >
      <Globe className="w-4 h-4 text-[#2A46E6]" />
      <span>{isAr ? 'FR' : 'AR'}</span>
    </Button>
  );
};
