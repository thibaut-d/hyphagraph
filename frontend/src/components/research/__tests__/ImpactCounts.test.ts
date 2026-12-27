import { createInstance } from 'i18next';
import { it, expect } from 'vitest';
import fr from '../../../i18n/fr.json';
import en from '../../../i18n/en.json';

it('does not turn a private graph without cards into one card in French', async () => {
  const instance = createInstance();
  await instance.init({
    resources: { fr: { translation: fr }, en: { translation: en } },
    lng: 'fr',
    fallbackLng: 'en',
  });
  expect([0, 1, 2].map((count) => instance.t('impact.cards', { count }))).toEqual([
    '0 fiche',
    '1 fiche',
    '2 fiches',
  ]);
  await instance.changeLanguage('en');
  expect([0, 1, 2].map((count) => instance.t('impact.cards', { count }))).toEqual([
    '0 cards',
    '1 card',
    '2 cards',
  ]);
});
