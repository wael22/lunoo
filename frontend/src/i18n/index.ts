import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import fr from './fr.json';
import ar from './ar.json';

const savedLang = (localStorage.getItem('lunoo_ui_lang') as 'fr' | 'ar') || 'fr';

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: fr },
    ar: { translation: ar },
  },
  lng: savedLang,
  fallbackLng: 'fr',
  interpolation: {
    escapeValue: false,
  },
});

export function applyDocumentDirection(lang: string) {
  const isRtl = lang === 'ar';
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  localStorage.setItem('lunoo_ui_lang', lang);
}

applyDocumentDirection(savedLang);

export default i18n;
