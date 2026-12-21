import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import en from '../i18n/workbench/en.json';
import fr from '../i18n/workbench/fr.json';

i18n.addResourceBundle('en', 'workbench', en);
i18n.addResourceBundle('fr', 'workbench', fr);

export function useCopy() {
  const { t, i18n } = useTranslation('workbench');
  return {
    t: (key: string, values?: Record<string, number | string>): string => t(key, values),
    lang: i18n.language === 'fr' ? 'fr' : 'en',
  } as const;
}
