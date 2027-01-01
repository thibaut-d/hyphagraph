import { Favorite } from '../notebook/Favorite';
import { ReportContent } from '../report/ReportContent';
import { useMediaQuery, useTheme } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import { ClinicalList, ClinicalReturn } from './ClinicalList';
import { clinicalListOrigin } from './discoveryLinks';
import { focusClinicalHeading, useClinicalTitle } from './useClinicalTitle';
import { clinicalPriority } from './questionOrder';
import Next from '@mui/icons-material/ChevronRightRounded';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useRef, useState, type ReactNode } from 'react';
import { areas, discoveryPath, type Language } from './discovery';
import {
  clinicalAreaPath,
  commonArea,
  exerciseId,
  needs,
  practicePath,
  areaLabel as label,
  tasksFor,
} from './practiceNav';
import { practiceSubject, practiceSubjects, subjectOf, subjectPath } from './practiceSubjects';
import { studyTopics, type StudyEntry } from './studyReading';
import consultations from './consultationReadings.json';
import data from './practiceReadings.json';
import archive from './practiceArchive.json';
import { practiceRecord } from './practiceRecord';
import { ReadingResults } from './ReadingResults';
import { normal, withEquivalents } from './searchEquivalents';
import styles from './DiscoveryGuide.module.css';
import css from './PracticeGuide.module.css';

type Card = (typeof data.readings)[number];
const exercisePart = (c: Card) => c.id.startsWith(exerciseId + '-');
const allQuestions = [...data.readings, ...consultations];
export function PracticeStart({ lang }: { lang: Language }) {
  return <ClinicalList lang={lang} items={allQuestions} start />;
}
const decisionTerms: Record<string, string> = {
  'chronic-pain-cannabis-ms-cord-impression': 'neuropathic pain',
  'chronic-pain-opioid-mental-health-screening': 'souffrance psychique',
  'chronic-pain-pharmacy-burnout': 'burnout burn-out pharmacien pharmacienne pharmacist fatigue',
  'chronic-pain-benzodiazepine-withdrawal': 'BZD sevrage',
  'chronic-pain-hypnotic-renewal': 'BZD hypnotique hypnotic',
  'chronic-pain-opioid-benzodiazepine': 'BZD',
  'chronic-pain-methadone-benzodiazepine': 'BZD',
  'fibromyalgia-short-term-hypnotics': 'BZD',
  'chronic-pain-hepatitis-c-access': 'VHC HCV',
  'chronic-pain-pharmacy-stigma': 'stigmatisation stigma',
  'chronic-pain-cannabis-vomiting': 'cannabinoïde',
  'chronic-pain-opioid-access-africa': 'analgésiques',
  'chronic-pain-opioids-taper': 'décroissance diminution taper tapering',
  'fibromyalgia-heredity-genetic-test': 'hérédité génétique ADN DNA famille familial family inherited',
  'fibromyalgia-conditions-higher-risk': 'facteurs de risque risk factors MICI IBD',
  'fibromyalgia-depression-cause': 'causalité causality psychosomatique psychosomatic',
  'fibromyalgia-insomnia-early-sign': 'facteurs de risque risk factors signe précoce',
  'fibromyalgia-suicidal-thoughts': 'urgence emergency risque suicidaire suicide',
  'chronic-pain-opioid-use-assessment': 'TUO OUD',
  'chronic-pain-substitution-chronic': 'MSO TSO traitement substitution opioid substitution',
  'chronic-pain-substitution-acute': 'MSO TSO traitement substitution opioid substitution',
  'chronic-pain-substitution-surgery': 'MSO TSO chirurgie surgical perioperative',
  'chronic-pain-opioid-taper-failure': 'échec diminution failed taper failure',
  'chronic-pain-methadone-restart': 'MSO TSO interruption interrupted',
  'chronic-pain-medical-cannabis': 'cannabis thérapeutique medicinal cannabis neuropathic',
  'fibromyalgia-cannabis-thc': 'cannabis médical medical cannabis cannabis thérapeutique medicinal cannabis THC CBD',
  'chronic-pain-cbd-epilepsy': 'Epidyolex Dravet Lennox Gastaut Bourneville tuberous sclerosis',
  'chronic-pain-cannabis-spasticity-ms': 'nabiximols THC CBD CANNAMS spasticité spasticity',
  'chronic-pain-cannabis-access':
    'cannabis thérapeutique medicinal cannabis expérimentation pilot Authier Véran décrets RECANN Marinol dronabinol Sativex THC',
  'chronic-pain-cannabis-international':
    'cannabis thérapeutique medicinal cannabis remboursement reimbursement Suisse Switzerland Allemagne Germany Angleterre England Canada Sativex THC/CBD Spain Espagne USA',
  'chronic-pain-cbd-interactions': 'fainting',
  'chronic-pain-cannabis-label': 'étiquette composition différence label comparison dominant THC CBD',
  'chronic-pain-cbd-driving': 'conduite conduire driving saliva salivaire test dépistage THC CBD',
  'chronic-pain-cbd-pregnancy': 'allaitement breastfeeding grossesse pregnancy CBD alone CBD seul cannabis sans THC',
  'chronic-pain-cannabis-monitoring': 'suivi monitoring RECANN tolérance adverse reactions',
  'chronic-pain-cannabis-cancer-nausea': 'chimiothérapie chemotherapy nausea nausées',
  'chronic-pain-cannabis-opioid-reduction': 'réduire réduction opioid opioïde reduction',
  'chronic-pain-cannabis-thc-safety': 'risks risques side effects adverse events THC seul THC sans CBD THC only THC alone THC without CBD',
  'chronic-pain-opioid-suicide-risk':
    'risque suicidaire suicide risk suicidal thoughts idées suicidaires renouvellement renewal',

  'chronic-pain-opioid-overdose': 'surdosage intoxication poisoning',
  'chronic-pain-cancer-opioid-overdose': 'surdosage intoxication poisoning',
  'chronic-pain-chemotherapy-numbness': 'engourdis numbness',
  'chronic-pain-cancer-neuropathy-prevention': 'prévention prevention neurotoxicité neurotoxicity',
  'chronic-pain-qolibri-evidence': 'remboursement reimbursement',
  'chronic-pain-tramadol-withdrawal': 'arrêter stopping tinnitus',
  'chronic-pain-tramadol-duration': 'refill',
  'chronic-pain-cancer-neuropathy-follow-up': 'suivi neuropathie après chimiothérapie neuropathy follow up',
  'chronic-pain-digital-entry': 'accès access suivi numérique digital follow up',
  'chronic-pain-digital-dropout': 'décrochage dropout suivi numérique digital follow up',
  'chronic-pain-dn4-discordance': 'discordant discordance',
  'chronic-pain-waiting-for-clinic': 'attente centre douleur',
  'chronic-pain-child-opioid-ingestion':
    'enfants children ingestion avalée accidentelle accidental surdose surdosage intoxication overdose poisoning',
  'chronic-pain-child-codeine-apnoea': 'child apnea',
  'chronic-pain-edol-review': 'usefulness',
  'chronic-pain-child-tens-trial': 'enfant ado adolescent child children teenager neurostimulation',
  'chronic-pain-child-vr-blood-draw': 'enfant child children casque réalité virtuelle virtual reality VR',
  'chronic-pain-cancer-spinal-emergency':
    'urgence douleur faiblesse jambes membres emergency leg limb weakness',
  'chronic-pain-pomi-settings': 'mésusage misuse cancer POMI5F ville',
  'chronic-pain-cancer-flare-timing':
    'ADP BTcP accès paroxystique fin de dose end of dose douleur de fond background pain',
  'chronic-pain-cancer-transmucosal-fentanyl': 'ADP BTcP',
  'chronic-pain-fentanyl-patch-transfer': 'relative bébé nourrisson baby infant',
  'chronic-pain-fentanyl-patch-ingestion':
    'ingestion mâché avalée sucé mis chewed bébé nourrisson baby infant léché licked',
  'chronic-pain-fentanyl-patch-change':
    'changement replacement multiple multiples too many patches',
  'chronic-pain-cancer-predictable-procedure': 'ADP BTcP geste prévisible predictable procedure',
  'chronic-pain-diary-gaps': 'incomplet données manquantes incomplete missing data',
  'chronic-pain-home-self-hypnosis': 'auto hypnose à la maison home practice',
  'chronic-pain-self-hypnosis-audio': 'auto hypnose',
  'migraine-cgrp-injections': 'injection injections anticorps remboursement pharmacie prise en charge',
  'migraine-gepants-indications': 'gépants gepants',
  'migraine-pregnancy-rescue': 'grossesse pregnancy sumatriptan triptan',
  'migraine-pregnancy-prevention': 'grossesse pregnancy traitement de fond propranolol',
  'migraine-postpartum-return': 'céphalée post-partum postpartum mal de tête après naissance urgence emergency',
  'migraine-breastfeeding-sumatriptan': 'allaitement',
  'chronic-pain-cancer-neuropathy-alternatives': 'CIPN cancer',
  'chronic-pain-cancer-neuropathy-function': 'CIPN',
  'migraine-pregnancy-headache': 'grossesse pregnancy céphalée urgence emergency',
  'fibromyalgia-first-visit': 'diagnostic diagnosis brouillard mental brain fog',
  'fibromyalgia-clinical-confirmation': 'diagnostic diagnosis ACR WPI SSS',
  'fibromyalgia-initial-impact': 'QIF FIQ',
  'fibromyalgia-adapted-activity-assessment': 'APA',
  'fibromyalgia-adapted-activity-programme': 'APA',
  'fibromyalgia-adapted-activity-review': 'APA',
  'fibromyalgia-brain-fog': 'difficultés de concentration trouble concentrating',
  'fibromyalgia-pain-mechanisms': 'allodynie allodynia',
  'fibromyalgia-oral-options-evidence': 'LDN',
  'fibromyalgia-brain-stimulation-referral': 'rTMS tDCS',
  'fibromyalgia-common-painkillers': 'AINS NSAIDs',
  'fibromyalgia-nsaid-safety': 'AINS NSAIDs',
  'fibromyalgia-assessment-priorities':
    'chronologie attentes habitudes de vie symptom timeline lifestyle expectations',
  'fibromyalgia-coexisting-pain':
    'maladie connue douleurs associées existing condition coexisting pain',
  'fibromyalgia-sensory-symptoms':
    'paresthésies troubles sensoriels points sensibles sensory symptoms pins and needles',
  'fibromyalgia-borderline-criteria': 'score limite seuil borderline score threshold',
  'fibromyalgia-depression-interview': 'entretien questionnaire interview',
  'fibromyalgia-antiepileptic-switch': 'antiepileptics',
  'fibromyalgia-medicine-or-flare': 'effets cumulés cumulative effects',
  'fibromyalgia-pregabalin-alert': 'surdosage overdose',
  'fibromyalgia-child-school-referral':
    'enfant ado pédiatrique children childhood pediatric paediatric',
  'fibromyalgia-education-setting': 'ETP',
  'fibromyalgia-self-management-education': 'ETP',
  'fibromyalgia-sitting-breaks': 'sédentarité temps assis pause active sedentary sitting time',
  'fibromyalgia-pain-catastrophising':
    'catastrophisme pensées catastrophiques catastrophising catastrophizing',
  'fibromyalgia-carer-strain': 'aidant épuisement caregiver burnout',
  'fibromyalgia-passive-bathing': 'bains passifs passive bathing',
  'fibromyalgia-acupuncture-comparator': 'sham acupuncture',
  'fibromyalgia-combined-rehabilitation-effects': 'réadaptation combinée rééducation',
  'fibromyalgia-complex-care-support': 'prise en charge complexe',
  'fibromyalgia-activity-depression': 'exercise',
  'arthritis-nsaid-review': 'AINS NSAIDs',
  'chronic-pain-knee-follow-up': 'gonarthrose',
  'chronic-pain-knee-brace': 'gonarthrose',
  'chronic-pain-knee-falls': 'gonarthrose',
  'fatigue-cbt-choice': 'TCC CBT',
  'fatigue-medicine-tolerance': 'effets secondaires side effects',
  'migraine-prevention-duration': 'durée prévention prevention duration',
  'pelvic-perineal-wound': 'postpartum post-partum',
  'back-pain-lumbar-recurrence': 'lumbago à répétition recurrent low back pain',
  'back-pain-lumbar-belt': 'back brace',
  'back-pain-lumbar-manual-therapy': 'manipulation lombaire manual therapy',
  'bowel-explain-diagnosis': 'colopathie fonctionnelle bilan normal normal tests',
  'bowel-evacuation-difficulty':
    'dyschésie constipation terminale évacuation incomplète incomplete evacuation',
  'chronic-pain-procedural-pain':
    'douleur procédurale procedural pain soin de plaie réfection de pansement wound care soin douloureux painful procedure',
  'chronic-pain-child-procedure-preparation': 'children painful procedure',
  'chronic-pain-child-procedure-scale': 'children painful procedure',
  'chronic-pain-pain-behaviour': 'hétéroévaluation non communicante nonverbal behavior',
  'chronic-pain-diabetic-foot-wound': 'diabetic foot wound',
  'chronic-pain-neuropathy-urgent': 'urgence neurologique neurological emergency',
  'chronic-pain-goal-review': 'intensité inchangée',
  'chronic-pain-frailty-access': 'évaluation à domicile housebound home assessment',
  'chronic-pain-carer-respite': 'aidant familial épuisement répit caregiver burnout respite',
  'endometriosis-ca125': 'prise de sang marqueur sanguin serum marker',
  'endometriosis-specialist-centre': 'kyste endométriosique centre expert specialist center',
  'endometriosis-work-adjustments': 'médecine du travail occupational health workplace adjustments',
  'jaw-meals': 'alimentation mastication eating diet',
  'jaw-physiotherapy': 'physical therapy',
  'fatigue-immobility-checks': 'alitement immobilité bedbound immobility',
  'regional-pain-atypical-onset': 'spontané spontaneous',
  'regional-pain-touch': 'allodynie tactile allodynia',
  'regional-pain-care-while-waiting': 'attente waiting',
  'migraine-daily-prevention': 'hygiène de vie lifestyle non médicamenteux non drug non pharmacological',
  'migraine-aura-contraception': 'contraception contraceptif birth control',
  'migraine-cycle-pattern': 'cataméniale menstruelle menstrual',
  'migraine-overuse-headache': 'surconsommation abus médicamenteux medication overuse',
  'chronic-pain-medicines-check': 'polymédication polypharmacy',
  'chronic-pain-care-plan': 'non médicamenteux non drug non pharmacological',
  'pelvic-period-pain-relief': 'relief non médicamenteux non drug non pharmacological',
  'chronic-pain-care-coordination': 'coordination',
  'chronic-pain-hip-walking': 'arthrose coxarthrose',
  'chronic-pain-knee-weight': 'gonarthrose',
  'chronic-pain-joint-replacement': 'coxarthrose gonarthrose',
  'chronic-pain-nerve-pain-review': 'douleur nerveuse nerve pain',
  'chronic-pain-nerve-pain-stimulation': 'douleur neuropathique neuropathic pain TENS',
  'pelvic-return-of-pain': 'récidive rechute recurrence flare',
};
const topicTerms: Record<string, string> = {
  arthritis: 'spondylarthrite',
  bowel: 'SII IBS intestin irritable irritable bowel',
  jaw: 'TMD ATM mâchoire temporomandibulaire',
  'regional-pain': 'SDRC CRPS algodystrophie',
  fatigue: 'EM SFC ME CFS',
};
function searchSubject(c: (typeof allQuestions)[number]) {
  if (c.area === 'back-pain')
    return c.id.startsWith('back-pain-neck-')
      ? 'cervicalgie douleurs du cou neck pain'
      : 'lombalgie douleurs du dos bas du dos low back pain';
  return [label(c.area, 'fr'), label(c.area, 'en'), topicTerms[c.area]].join(' ');
}
// Vocabulary of the question titles and their topic labels, keyed by the normalised
// spelling and keeping the first accented form for display.
let vocabulary: Map<string, string> | null = null;
function questionVocabulary() {
  if (vocabulary) return vocabulary;
  vocabulary = new Map();
  for (const c of allQuestions)
    for (const word of [c.question.fr, c.question.en, searchSubject(c)].join(' ').match(/[\p{L}\p{N}]+/gu) ?? []) {
      const key = normal(word);
      if (key.length >= 4 && !vocabulary.has(key)) vocabulary.set(key, word.toLowerCase());
    }
  return vocabulary;
}
function editDistance(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++)
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    previous = current;
  }
  return previous[b.length];
}
/** A query whose unknown words are replaced by the closest word of the questions (one
 *  edit up to seven letters, two beyond), or null when nothing needs correcting. */
export function spellingCorrection(query: string) {
  const words = questionVocabulary();
  let changed = false;
  const corrected = query.split(' ').map((token) => {
    if (token.length < 5 || words.has(token)) return token;
    const limit = token.length >= 8 ? 2 : 1;
    let best: [number, string] | null = null;
    for (const [key, display] of words) {
      const distance = editDistance(token, key, limit);
      if (distance <= limit && (!best || distance < best[0])) best = [distance, display];
    }
    if (!best) return token;
    changed = true;
    return best[1];
  });
  return changed ? corrected.join(' ') : null;
}

// Resolve only complete searches where a short qualifier changes the population or follow-up.
// The rest of the matcher drops tokens shorter than three characters, including numbers and MS.
const edolPeriods = new Map([
  ['3 mois', 'trois mois'],
  ['6 mois', 'six mois'],
  ['12 mois', 'douze mois'],
  ['2 ans', 'deux ans'],
  ['3 ans', 'trois ans'],
  ['3 months', 'three months'],
  ['6 months', 'six months'],
  ['12 months', 'twelve months'],
  ['2 years', 'two years'],
  ['3 years', 'three years'],
]);

// Only map standalone phrases. Longer queries keep symptoms and warnings.
const neckPainAliases = new Set([
  'douleur du cou',
  'douleurs du cou',
  'douleur au cou',
  'douleurs au cou',
  'douleur cou',
  'douleurs cou',
  'douleur cervicale',
  'douleurs cervicales',
  'mal au cou',
  'neck pain',
  'neck pains',
  'pain in the neck',
  'pain in neck',
  'neck ache',
  'neckache',
]);
const periodPainAliases = new Set([
  'period pain',
  'period pains',
  'painful period',
  'painful periods',
  'menstrual pain',
  'menstrual pains',
]);

function searchPhrase(query: string) {
  // The whole clinical acronym SEP must not match sept or séparément.
  if (query === 'ms' || /\bsep\b/.test(query) ||
      (/\b(?:cannabis|cbd|cannabidiol|thc)\b/.test(query) && /\bms\b/.test(query)))
    return query.replace(/\bsep\b/, 'sclerose en plaques').replace(/\bms\b/, 'multiple sclerosis');
  if (query.startsWith('edol ') || query.endsWith(' edol')) {
    const period = edolPeriods.get(query.replace(/^edol | edol$/, ''));
    if (period) return 'edol ' + period;
  }
  if (/^malaises? post effort$/.test(query)) return 'malaise apres effort';
  if (neckPainAliases.has(query)) return 'cervicalgie';
  if (periodPainAliases.has(query)) return 'regles douloureuses';
  // “Periods of relief” in a bowel history describes time, not menstrual pain.
  if (/^period pains? relief$/.test(query)) return 'regles douloureuses relief';
  return query;
}

function matchesWord(token: string, word: string) {
  // Keep the final S in CRPS and AINS to avoid matching CRP and "ainsi".
  // APA is adapted physical activity. The prefix also occurs in "apaisement".
  // "Childbearing potential" is an adult precaution, not a paediatric indication.
  if (['cou', 'crp', 'crps', 'cip', 'acr', 'apa', 'ains', 'innova', 'child', 'tens', 'vr', 'ort', 'usa'].includes(token))
    return word === token;
  // “Compléments” and “examens complémentaires” are distinct searches.
  if (token === 'complement' || token === 'complements')
    return word === 'complement' || word === 'complements';
  // “Non médicamenteux” and “non médicamenteuse” are the same search.
  if (/^medicamenteu(?:x|ses?)$/.test(token)) return /^medicamenteu(?:x|ses?)$/.test(word);
  return word.startsWith(token.length > 3 ? token.replace(/s$/, '') : token);
}

const duringCare = /\b(?:pendant (?:(?:un|le|les|des) )?|lors (?:d un|du|des) )soins?\b/;
const carePainPhrase = new RegExp('\\bdouleurs? ' + duringCare.source);

const painfulCare = /\bsoins? douloureux\b/;
const painfulProcedure = /\bpainful (?:care|procedures?)\b/;

// Keep qualifiers on either side of the phrase. A theme label alone cannot
// establish that a menstrual pain question discusses urinary symptoms.
function qualifiedPhrase(query: string) {
  const phrase = query.replace(
    /\bdouleurs? pendant (?:le rapport|les rapports)\b/,
    'douleur rapports',
  );
  const menstrual = /\burinary\b/.test(query)
    ? [...periodPainAliases].find((alias) => (' ' + query + ' ').includes(' ' + alias + ' '))
    : undefined;
  return {
    phrase: menstrual ? phrase.replace(menstrual, searchPhrase(menstrual)) : searchPhrase(phrase),
    sexualPain: phrase !== query,
    requireUrinary: Boolean(menstrual),
  };
}

// Suggest only complete expressions. Never silently drop age, negations or other qualifiers.
const reformulations = [
  {
    expressions: ['douleurs partout fatigue', 'mal partout fatigue', 'pain everywhere fatigue'],
    fr: 'douleurs diffuses',
    en: 'widespread pain',
  },
  {
    expressions: ['mal de dos reprise travail', 'mal de dos reprise du travail', 'backache returning to work'],
    fr: 'lombalgie travail',
    en: 'back pain work',
  },
  {
    expressions: ['courrier centre douleur', 'courrier centre de la douleur', 'pain clinic referral letter'],
    fr: 'formulaire',
    en: 'pain clinic referral',
  },
];

function matchQuestions(term: string, lang: Language) {
  // Keep the version suffix and single-digit code groups before dropping short words.
  const query = normal(term)
    .replace(/\bpomi 5f\b/g, 'pomi5f')
    .replace(/\b\d(?: *\d){12}\b/g, (code) => code.replace(/ /g, ''))
    .replace(/\b(?:non|pas) enceinte\b/g, 'hors grossesse')
    .replace(/\bnon pregnant\b/g, 'not pregnant');
  // Keep the adjective for the procedure itself. Searches about recognising
  // pain in older people also need the observation during care.
  const observation = /\b(?:agees?|comportements?|older|elderly|behaviou?rs?)\b/.test(query);
  // A qualified "geste" may instead describe a movement at work or at home.
  const care = observation || /^gestes? douloureux$/.test(query)
    ? query.replace(/\bgestes? douloureux\b/, 'soin douloureux')
    : query;
  const intent = observation
    ? care.replace(painfulCare, 'douleur pendant un soin').replace(painfulProcedure, 'pain during care')
    : care;
  // Match "sans cancer" and "without cancer" as explicit scope exclusions.
  const scopedIntent = intent.replace(
    /\b(?:(?:sans|without) cancer|(?:hors|non) cancer(?:euses?|eux))\b/g,
    'hors cancer',
  );
  // A negative qualifier must not turn a CBD-only search into a THC search.
  const withoutThc = /\b(?:(?:sans|without) thc|thc free)\b/;
  const withoutCbd = /\b(?:(?:sans|without) cbd|cbd free)\b/;
  const { phrase, sexualPain, requireUrinary } = qualifiedPhrase(
    scopedIntent.replace(withoutThc, 'cbd').replace(/\b(cbd|cannabidiol) only\b/, '$1 alone'),
  );
  const carePain = carePainPhrase.test(phrase) || painfulCare.test(phrase);
  const painDuringCare = /\bpain during care\b/.test(phrase) || painfulProcedure.test(phrase);
  const generalCare = [carePainPhrase, painfulCare, painfulProcedure].some(
    (pattern) => phrase.match(pattern)?.[0] === phrase,
  );
  const opioidScreening = /^(?:depistage opioides?|opioids? screening)$/.test(phrase);
  const search = carePain ? phrase.replace(duringCare, 'soin') : phrase;
  const repeatedCare =
    /\bsoins? douloureux repetes?\b/.test(query) ||
    (carePain && /\bsoins? repetes?\b/.test(phrase));
  const tokens = search
    .split(' ')
    .filter(
      (t) =>
        (t.length >= 3 || t === 'vr') &&
        ![
          'les',
          'des',
          'une',
          'the',
          'and',
          'with',
          'dans',
          'est',
          'pour',
          'que',
          'sur',
          'how',
          'can',
        ].includes(t),
    );
  if (!tokens.length) return null;
  const menstrualMigraine = /^(?:migraine periods?|periods? migraine)$/.test(query);
  const periodPain = /\bperiod pains?\b/.test(query);
  const opioidPoisoning = /\b(?:intoxication|surdosage|surdose|overdose|poisoning)\b/.test(query)
    ? tokens.find((t) => /^(?:opioides?|opioids?)$/.test(t))
    : undefined;
  const misuse = /\b(?:mesusage|misuse)\b/.test(query);
  const lumbarPhrase = query === 'low back pain' || query === 'low back pains';
  const backache = /\bmal de dos\b/.test(phrase);
  const nonMedicalCbd = /\b(?:cbd non medical|non medical cbd)\b/.test(query);
  const cbd = /\b(?:cbd|cannabidiol)\b/.test(phrase);
  const thc = /\b(?:thc|tetrahydrocannabinol)\b/.test(phrase);
  // A product label and a driving decision discuss both compounds even when only CBD is named.
  const cbdProduct = /\b(?:huiles?|oil|etiquette|label|dominant|conduite|conduire|driving|saliv\w+)\b/.test(query);
  const thcAlone = withoutCbd.test(query) || /\bthc (?:seul|only|alone|pur|pure)\b/.test(query);
  const cbdAlone = withoutThc.test(query) || /\b(?:cbd|cannabidiol) (?:seul|alone|only|pur|pure)\b/.test(query);
  const sclerosis = /\b(?:sclerose en plaques|multiple sclerosis)\b/.test(phrase);
  const medicalCannabis = /\b(?:cannabis medical|medical cannabis)\b/.test(query) && !query.includes('non medical');
  const weakOpioidPhrase = /\b(?:opioides? faibles?|weak opioids?)\b/;
  const weakOpioids = query.match(weakOpioidPhrase)?.[0] === query;
  const mixedPain = /^(?:douleurs? mixtes?|mixed pains?)$/.test(query);
  const remoteAlert = /^(?:alertes? a distance|remote alerts?)$/.test(query);
  const opioidContext = /\b(?:opioides?|opioids?|fentanyl|surdosage|surdose|overdose|intoxication|poisoning)\b/.test(query);
  const respiratorySymptoms =
    /\b(?:opioides?|opioids?|fentanyl|methadone)\b/.test(query) &&
    /\b(?:respiration|respiratoir\w*|respiratory|breathing)\b/.test(query);
  const patch = /\b(?:patchs?|patches)\b/.test(query);
  const poisoning = /\b(?:surdosage|intoxication|surdose|overdose|poisoning|urgence|emergency)\b/.test(query);
  const painfulPeriods = /\bregles douloureuses\b/.test(phrase);
  const firstVisit = /\bfirst visits?\b/.test(phrase);
  const exclusion = phrase.match(/\b(?:hors grossesse|not pregnant)\b/)?.[0];
  const outsideSurgery = /\b(?:hors chirurgie|non surgical)\b/g;
  const outsideMethadone = /\b(?:hors methadone|excluding methadone)\b/g;
  const wantsOutsideSurgery = phrase.match(outsideSurgery);
  const wantsOutsideMethadone = phrase.match(outsideMethadone);
  const surgery = /\b(?:chirurgie|surgery|surgical)\b/.test(phrase);
  const methadone = tokens.includes('methadone');
  const urineTest = /\b(?:urines?|urinaires?)\b/.test(phrase);
  const pregnancy =
    /\b(?:grossesse|enceinte|pregnant|pregnancy)\b/.test(phrase) &&
    !exclusion;
  const foodSupplement = /\bcomplements? alimentaires?\b/.test(phrase);
  const woundCare = /\bsoins? de plaies?\b/.test(phrase);
  const endOfDose = /\b(?:fin de dose|end of dose)\b/.test(phrase);
  const cancerScope = /\bcancer(?:euses?|eux)?\b/.test(phrase);
  const outsideCancer =
    /\b(?:(?:hors|non) cancer(?:euses?|eux)?|sans lien avec un cancer|unrelated to cancer)\b/g;
  const nonCancer = Boolean(phrase.match(outsideCancer));
  const stoppingTramadol =
    tokens.includes('tramadol') && !/\b(?:cbd|cannabidiol)\b/.test(phrase) &&
    /\b(?:arret|arreter|stop|stopping)\b/.test(phrase);
  const gabapentinoids = /\bgabapentinoide?s?\b/.test(phrase);
  const wantsCip = tokens.includes('cip') || tokens.some((t) => /^\d{13}$/.test(t));
  // A copied title from an earlier edition opens the current card and its history.
  // Never search superseded recommendations for partial or symptomatic queries.
  const former = archive.readings.find(
    (item) => normal(item.question.fr) === query || normal(item.question.en) === query,
  );
  const scores = new Map<string, number>();
  // A standalone FiRST screen can be qualified by its topic. Keep "first visit" free.
  const firstScreen =
    tokens.includes('first') &&
    tokens.every((t) => ['first', 'fibromyalgie', 'fibromyalgia'].includes(t));
  const matches = allQuestions.filter((c) => {
    if (c.id === former?.id) {
      scores.set(c.id, 0);
      return true;
    }
    if (firstScreen && ![c.answer.fr, c.answer.en].some((t) => t.includes('FiRST'))) return false;
    const title = normal([c.question.fr, c.question.en].join(' '));
    // A combination study or a citation alone cannot answer a CBD-only question.
    let evidenceTerms = '';
    if ('results' in c && c.results) {
      if ([c.question.fr, c.question.en].some((q) => normal(q) === query)) {
        scores.set(c.id, 0);
        return true;
      }
      // Match the preparation of a study arm. Separate CBD and THC arms
      // in one paper do not constitute evidence about the combination.
      const eligible = c.results.filter(({ formulation, product }) => {
        const singleThc = formulation === 'thc' || formulation === 'dronabinol';
        if (thcAlone || cbdAlone)
          return thcAlone !== cbdAlone && (thcAlone ? singleThc : formulation === 'cbd');
        if (cbd && thc) return formulation === 'combination';
        if (cbd && !['cbd', 'cbd-dominant'].includes(formulation)) return false;
        if (thc && !singleThc && !['combination', 'thc-dominant'].includes(formulation)) return false;
        if (/\b(?:cesamet|nabilone)\b/.test(query)) return formulation === 'nabilone';
        if (/\bdronabinol\b/.test(query)) return formulation === 'dronabinol';
        if (/\bnabiximols?\b/.test(query)) return /nabiximols/i.test(product.en);
        return true;
      });
      if (!eligible.length) return false;
      // Avoid joining the drug for one endpoint to a different study in the same card.
      if (eligible.length < c.results.length) {
        const endpoint = (row: typeof eligible[number]) =>
          normal([row.outcome.fr, row.outcome.en].join(' ')).split(' ');
        const required = tokens.filter((t) => c.results.some((row) => endpoint(row).includes(t)));
        if (required.length && !eligible.some((row) => required.every((t) => endpoint(row).includes(t))))
          return false;
      }
      evidenceTerms = 'cannabis cannabinoïdes cannabinoids ' + eligible.map((row) => {
        const aliases = row.formulation === 'nabilone' ? 'Cesamet'
          : row.formulation === 'cbd' ? 'CBD seul CBD alone CBD pur pure CBD'
          : ['thc', 'dronabinol'].includes(row.formulation)
            ? 'THC seul THC only THC alone THC pur pure THC THC sans CBD THC without CBD' : '';
        return [row.pmid, row.product.fr, row.product.en, row.outcome.fr, row.outcome.en, aliases].join(' ');
      }).join(' ');
    } else if (cbd || thc || tokens.includes('epidyolex')) {
      const focus = title + ' ' + normal(decisionTerms[c.id] ?? '');
      const containsThc = /\bthc\b/.test(focus.replace(/\b(?:(?:sans|without) thc|thc free)\b/g, ''));
      if (thc && !containsThc) return false;
      if (thcAlone && !/\bthc (?:seul|only|alone)\b/.test(focus)) return false;
      const cbdOnlyFocus = withoutThc.test(focus) || /\b(?:cbd|cannabidiol) (?:seul|alone)\b/.test(focus);
      if (cbdAlone && !cbdOnlyFocus) return false;
      if (cbd && !thc && !/\b(?:cbd|cannabidiol)\b/.test(focus)) return false;
      if (cbd && !thc && containsThc && !sclerosis) {
        if (!cbdProduct || !/\b(?:etiquette|label|conduite|driving)\b/.test(focus)) return false;
      }
      if (tokens.includes('epidyolex') && !focus.includes('epidyolex')) return false;
    }
    // The theme also lists pregnancy, even for unrelated endometriosis decisions.
    const area = normal(searchSubject(c)).replace(/\b(?:grossesse|pregnancy)\b/g, ' ');
    // Only a labelled CIP in the recorded source locator identifies a presentation.
    const codes = wantsCip
      ? c.sources.flatMap(({ locator }) => {
          const label = typeof locator === 'string' ? locator : locator[lang];
          return Array.from(label.matchAll(/\bCIP\s+(\d(?:\s*\d){12})\b/gi), (hit) =>
            hit[1].replace(/\s/g, ''),
          );
        })
      : [];
    const namedTreatment =
      (patch && /\bpatch\b/.test(title)) || (methadone && /\bmethadone\b/.test(title));
    // Keep symptoms tied to a question that gives immediate emergency advice.
    const urgentResponse =
      (respiratorySymptoms || poisoning) &&
      (namedTreatment || /\b(?:surdose|overdose|avale|swallowed)\b/.test(title)) &&
      /\b(?:appeler|appelez|call)\b[^.?!]*\b(?:15|112)\b/i.test(c.answer[lang]);
    // Keep clinical decisions ahead of secondary outcomes when a search names
    // only the condition. Give the study arm priority when its product is named.
    const studyQuery = cbd || thc || /\b(?:cannabis|cannabinoides?|cannabinoids?|nabilone|cesamet|dronabinol|nabiximols?|\d{8})\b/.test(query);
    const subject = normal(
      [
        title,
        evidenceTerms ? (studyQuery ? evidenceTerms : '') : area,
        decisionTerms[c.id],
        urgentResponse && respiratorySymptoms
          ? 'urgence emergency respiration lente ralentie dépression difficultés respiratoires slow slowed breathing respiratory depression problems'
          : '',
        urgentResponse && namedTreatment && poisoning
          ? 'surdosage intoxication poisoning urgence emergency'
          : '',
        // Only expand screening when the query specifies urine testing.
        urineTest && c.id === 'chronic-pain-buprenorphine-urine-test'
          ? 'dépistage screening'
          : '',
        // Only expand a class query. "Gabapentin" alone must not match pregabalin by prefix.
        gabapentinoids && /\bmisuse\b/.test(title) && /\b(?:gabapentin|pregabalin)\b/.test(title)
          ? 'gabapentinoïdes gabapentinoids'
          : '',
        c.id === 'consultation-opioids-misuse' && /\b(?:opioides?|opioids?|mesusage|misuse|ort|pomi)\b/.test(query)
          ? 'dépistage mésusage opioïdes screening opioid misuse'
          : '',
        // Keep the emergency synonym specific to overdose, not every cancer emergency.
        opioidContext && /\b(?:surdose|overdose)\b/.test(title) ? 'urgence emergency' : '',
        codes.length ? 'cip ' + codes.join(' ') : '',
        c.id.startsWith(exerciseId) ? 'exercice exercise activite physique physical activity' : '',
        c.id === exerciseId + '-strength'
          ? 'force maximale resistance musculation strength training'
          : '',
      ].join(' '),
    );
    const body = [
      c.answer[lang],
      'action' in c ? c.action[lang] + ' ' + c.caution[lang] : c.limits[lang],
    ];
    // Unqualified opioid screening asks about misuse. Keep urine tests for specific queries.
    if (opioidScreening && !/\b(?:mesusage|misuse)\b/.test(subject)) return false;
    // A survey statistic in a caveat does not explain the test or assess misuse.
    if (
      (tokens.includes('pomi') || (misuse && nonCancer)) &&
      !/\b(?:pomi|misuse|mesusage)\b/.test(normal([subject, c.answer[lang]].join(' ')))
    ) return false;
    // A bibliography alone can mention opioids for a different poisoning.
    if (opioidPoisoning && !normal([title, ...body].join(' ')).split(' ').some((w) => matchesWord(opioidPoisoning, w)))
      return false;
    if (requireUrinary && !/\burinary\b/.test(normal([title, ...body].join(' ')))) return false;
    // A reference about fentanyl can also be cited just to define a pain flare.
    if (tokens.includes('fentanyl') && !/\bfentanyl\b/.test(normal([title, ...body].join(' '))))
      return false;
    if (nonCancer && !normal([title, ...body].join(' ')).match(outsideCancer)) return false;
    // A stay in a care facility or skills learned during treatment do not
    // establish pain during care. Look for an explicit link or assessment.
    if (carePain || painDuringCare) {
      const relevant = [c.question[lang], ...body].some((field) =>
        field.split(/[.!?;]/).some((part) => {
          const sentence = normal(part);
          // A check before the procedure does not address pain during the procedure.
          if (generalCare && /^(?:avant un soin|before a painful procedure)\b/.test(sentence))
            return false;
          return carePain
            ? painfulCare.test(sentence) ||
                carePainPhrase.test(sentence) ||
                (/\b(?:rechercher|reperer|evaluer) (?:une|la) douleur\b/.test(sentence) &&
                  duringCare.test(sentence))
            : painfulProcedure.test(sentence) ||
                (/\bpain\b/.test(sentence) && /\bduring care\b/.test(sentence));
        }),
      );
      if (!relevant) return false;
    }
    // A reference about pregnancy can also be cited for a postpartum decision.
    // Citing an overdose prevention guideline does not make the decision about an overdose.
    const sources = normal(c.sources.map((s) => ('issuer' in s ? s.issuer : s.title)).join(' '))
      .replace(/\b(?:surdoses?|surdosages?|overdoses?)\b/g, ' ');
    const text = normal(
      [
        subject,
        !studyQuery ? evidenceTerms : '',
        ...needs.filter((n) => tasksFor(c).includes(n.id)).map((n) => n[lang]),
        ...body,
        pregnancy ? sources.replace(/\b(?:grossesse|enceinte|pregnant|pregnancy)\b/g, ' ') : sources,
      ].join(' '),
    );
    const includes = (sentence: string) => {
      // Scattered words such as “get back” and “low intensity” describe other topics.
      // A low dose or a weak recommendation does not describe the weak opioid class.
      if (weakOpioids && !weakOpioidPhrase.test(sentence)) return false;
      if (lumbarPhrase) return /\blow back pains?\b/.test(sentence);
      // Cannabidiol in a warning about non-medical CBD is not a medical cannabis indication.
      if (nonMedicalCbd && !/\b(?:cbd non medical|non medical cbd)\b/.test(sentence)) return false;
      if (withoutCbd.test(query) && !withoutCbd.test(sentence)) return false;
      if (medicalCannabis && !/\b(?:cannabis medical|medical cannabis)\b/.test(sentence.replace(/\bnon medical\b/g, '')))
        return false;
      if (remoteAlert && !/\b(?:alertes? a distance|remote alerts?)\b/.test(sentence)) return false;
      // A mixed paediatric/adult clinic does not describe mixed pain mechanisms.
      if (mixedPain && !/\b(?:douleurs? (?:chroniques? )?mixtes?|mixed (?:chronic )?pains?)\b/.test(sentence))
        return false;
      if (endOfDose && !/\b(?:fin de dose|end of dose)\b/.test(sentence)) return false;
      // Repeated care ("répété") is distinct from an instruction to repeat ("répéter").
      if (repeatedCare && !/\brepetes?\b/.test(sentence)) return false;
      // A diagnostic rule ("règle") is not a menstrual period ("règles").
      if (painfulPeriods && !/\bregles\b/.test(sentence)) return false;
      // A first prescription and a separate follow-up visit are different events.
      if (firstVisit && !/\bfirst (?:few follow up )?visits?\b/.test(sentence)) return false;
      // The singular in “par rapport aux habitudes” has a different meaning.
      if (sexualPain && !(/\bdouleurs?\b/.test(sentence) && /\brapports\b/.test(sentence)))
        return false;
      // Separate a dietary supplement from a treatment added to dietary measures.
      if (
        foodSupplement &&
        !/\b(?:complements? alimentaires?|supplements? vitaminiques?)\b/.test(sentence)
      ) return false;
      // A scope exclusion or a risk alone cannot answer a positive query.
      // A separate instruction to not wait does not negate pregnancy.
      if (exclusion && !sentence.includes(exclusion)) return false;
      // Stopping CBD or codeine in a warning is not an instruction to stop tramadol.
      let eligible = stoppingTramadol
        ? sentence.replace(/\b(?:arreter le cbd|stop the non medical cbd)\b/g, 'cbd')
        : sentence;
      if (stoppingTramadol && !tokens.includes('codeine'))
        eligible = eligible.replace(/\b(?:arreter la codeine|stop codeine)\b/g, 'codeine');
      // Separate a duration from menstrual pain and a study exclusion from a misuse assessment.
      if (periodPain) eligible = eligible.replace(/\bduring that period\b/g, '');
      if (misuse && /\b(?:excluaient|excluded)\b/.test(eligible))
        eligible = eligible.replace(/\b(?:envie imperieuse ou mesusage|craving or misuse)\b/g, '');
      // An exclusion must refer to the requested topic, not another word in the title.
      if (wantsOutsideSurgery && !sentence.match(outsideSurgery)) return false;
      if (wantsOutsideMethadone && !sentence.match(outsideMethadone)) return false;
      if (surgery && !wantsOutsideSurgery) eligible = eligible.replace(outsideSurgery, '');
      if (methadone && !wantsOutsideMethadone) eligible = eligible.replace(outsideMethadone, '');
      // Gestational dating alone does not describe migraine linked to periods.
      if (menstrualMigraine) eligible = eligible.replace(/\bfrom the last menstrual period\b/g, '');
      if (pregnancy) eligible = eligible.replace(/\b(?:hors grossesse|not pregnant)\b/g, '');
      // A disclaimer that excludes patches cannot answer a patch question.
      if (patch)
        eligible = eligible.replace(/\b(?:ne s applique pas aux patchs|does not address patches)\b/g, '');
      // “Hors indication” and a separate mention of cancer do not mean “hors cancer”.
      if (cancerScope) {
        if (nonCancer) {
          if (!sentence.match(outsideCancer)) return false;
          eligible += ' hors cancer non cancereuse';
        } else {
          eligible = eligible.replace(outsideCancer, '');
        }
      }
      if (woundCare) eligible = eligible.replace(/\brisques? de plaies?\b/g, '');
      const words = eligible.split(' ');
      return tokens.every((t) => {
        // A dose or background pain is not a back symptom.
        if ((backache && t === 'dos') || (cancerScope && (t === 'dos' || t === 'back')))
          return words.includes(t);
        if (pregnancy && t === 'pregnant' && words.includes('pregnancy')) return true;
        if (pregnancy && t === 'enceinte' && words.includes('grossesse')) return true;
        return words.some((w) => matchesWord(t, w));
      });
    };
    if (!includes(text)) return false;
    const exact = [c.question.fr, c.question.en].some((q) => normal(q) === query);
    scores.set(c.id, exact ? 0 : includes(subject) ? 1 : 2);
    return true;
  });
  return { query, matches, scores };
}

// Add the questions found under another name. The typed words keep their own matches.
function matchWithEquivalents(term: string, lang: Language) {
  const typed = matchQuestions(term, lang);
  const other = withEquivalents(term, lang);
  const renamed = other && matchQuestions(other.query, lang);
  if (!renamed) return typed && { ...typed, equivalents: [] };
  const scores = new Map(typed?.scores);
  const floor = other.used.some(({ kind }) => kind === 'broader') ? 2 : 1;
  for (const [id, score] of renamed.scores)
    if (!scores.has(id)) scores.set(id, Math.max(floor, score));
  return {
    query: typed?.query ?? normal(term),
    matches: allQuestions.filter((c) => scores.has(c.id)),
    scores,
    equivalents: other.used,
  };
}

// Keep the decision visible for searches that mention the clinical situation
// or a type of exercise. Exact scientific searches still have their own list.
export function PracticeMatches({
  term,
  lang,
  onChoose,
}: {
  term: string;
  lang: Language;
  onChoose: () => void;
}) {
  const found = matchWithEquivalents(term, lang);
  if (!found) return null;
  const { query, matches, scores, equivalents } = found;
  const names = equivalents.length > 0 && (
    <p data-search-equivalents="">
      {equivalents
        .map(({ typed, search, kind }) =>
          lang === 'fr'
            ? `«\u00a0${typed}\u00a0», recherché aussi ${kind === 'broader' ? 'plus largement ' : ''}comme «\u00a0${search}\u00a0»`
            : `“${typed}”, also searched ${kind === 'broader' ? 'more broadly ' : ''}as “${search}”`,
        )
        .join(' · ')}
    </p>
  );
  const alternative =
    reformulations.find((entry) => entry.expressions.includes(query))?.[lang] ??
    (matches.length ? null : spellingCorrection(query));
  const suggestion = alternative && (
    <Link
      to={'/?' + new URLSearchParams({ mode: 'physician', q: alternative })}
      style={{ display: 'inline-block', paddingBlock: 10 }}
    >
      {lang === 'fr' ? 'Essayer « ' + alternative + ' »' : 'Try “' + alternative + '”'}
    </Link>
  );
  if (!matches.length) {
    return (
      <div>
        {names}
        <p role="status">
          {lang === 'fr'
            ? 'Aucune question pratique avec tous ces mots.'
            : 'No clinical question matches all these words.'}
        </p>
        {suggestion}
      </div>
    );
  }
  return (
    <section data-practice-search="">
      {names}
      {suggestion}
      <ClinicalList
        lang={lang}
        items={matches}
        match={scores}
        title={lang === 'fr' ? 'En pratique' : 'In practice'}
        term={term}
        onChoose={onChoose}
      />
    </section>
  );
}

type QuestionOrigin = { first?: string; list: ReturnType<typeof clinicalListOrigin> };

function questionLinks(items: Card[], lang: Language, origin: QuestionOrigin, label?: string) {
  const Container = label ? 'nav' : 'div';
  return items.length > 0 && (
    <Container className={styles.panel} aria-label={label}>
      {items.map((item) => (
        <Link
          key={item.id}
          className={styles.row}
          to={practicePath(item.area, item.id, origin.first)}
          state={origin.list}
        >
          <span>{item.question[lang]}</span>
          <Next />
        </Link>
      ))}
    </Container>
  );
}

function CardText({ card, lang, origin }: { card: Card; lang: Language; origin?: QuestionOrigin }) {
  const fr = lang === 'fr';
  const related = card.related?.map((id) => {
    const target = data.readings.find((reading) => reading.id === id);
    if (!target) throw new Error('Unknown related clinical question: ' + id);
    return target;
  });
  const mobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  const action = (
    <>
      <h3>{card.results ? (fr ? 'Interprétation' : 'Interpretation') : (fr ? 'En consultation' : 'In consultation')}</h3>
      <p>{card.action[lang]}</p>
    </>
  );
  return (
    <>
      <p className={css.answer}>{card.answer[lang]}</p>
      {!mobile && action}
      <div className={css.caution}>
        <h3>{fr ? 'Précautions et limites' : 'Precautions and limits'}</h3>
        <p>{card.caution[lang]}</p>
      </div>
      {mobile && action}
      {card.sections?.map(({ heading, items }) => (
        <section key={heading.en}>
          <h3>{heading[lang]}</h3>
          <ul className={css.points}>
            {items.map((item) => <li key={item.en}>{item[lang]}</li>)}
          </ul>
        </section>
      ))}
      {card.results && <ReadingResults results={card.results} lang={lang} />}
      {related && origin && questionLinks(related, lang, origin, fr ? 'Questions liées' : 'Related questions')}
      <h3>{fr ? 'Textes de référence' : 'Source documents'}</h3>
      {card.sources.map((s) => (
        <div key={s.url + s.locator.fr} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <a
            style={{ flex: 1, minWidth: 0 }}
            className={css.source}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {s.title} · {s.edition} <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
            <small>{s.locator[lang]}</small>
          </a>
          {/* Archived text has no reading destination and must not update a current favorite. */}
          {origin && (
            <Favorite
              compact
              kind="passage"
              id={card.id + ':' + s.url + ':' + s.locator.fr}
              title={s.title + ' · ' + s.locator[lang]}
              original={s.url}
              version={card.revision}
            />
          )}
        </div>
      ))}
    </>
  );
}

// Tells a reader that a card's signature was corrected, not its clinical content.
function sameText(old: Card, current: Card) {
  const text = (card: Card) =>
    JSON.stringify({ ...practiceRecord(card, data.date).content, author: undefined });
  return text(old) === text(current);
}

function PreviousVersion({ card, lang }: { card: Card; lang: Language }) {
  const { id } = card;
  const [expanded, setExpanded] = useState(false);
  const old = archive.readings.find((item) => item.id === id);
  if (!old) return null;
  const { date, revision } = practiceRecord(old, archive.date);
  const signatureOnly = sameText(old, card);
  const fr = lang === 'fr';
  return (
    <>
      <button
        type="button"
        className={css.previous}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {fr ? 'Version précédente du ' : 'Previous version dated '}
        <time dateTime={date}>{date}</time>
      </button>
      {expanded && (
        <div data-previous={id}>
          <p>
            {signatureOnly
              ? fr
                ? 'Même texte et mêmes références. Seule la signature a été corrigée. Sans validation clinique.'
                : 'Same text and references. Only the signature was corrected. No clinical validation.'
              : fr
                ? 'Ancienne rédaction à comparer à la réponse actuelle. Sans validation clinique.'
                : 'Earlier wording for comparison with the current answer. No clinical validation.'}
          </p>
          <h3>{old.question[lang]}</h3>
          <CardText card={old} lang={lang} />
          <p>{archive.author} · SHA-256</p>
          <code>{revision}</code>
        </div>
      )}
    </>
  );
}

function Answer({ card, lang, origin }: { card: Card; lang: Language; origin: QuestionOrigin }) {
  const fr = lang === 'fr';
  const { date } = practiceRecord(card, data.date);
  return (
    <article data-practice={card.id} className={styles.card + ' ' + css.article}>
      <CardText card={card} lang={lang} origin={origin} />
      <details className={css.proof}>
        <summary>{fr ? 'Historique de cette fiche' : 'History of this summary'}</summary>
        <p>
          <time dateTime={date}>{date}</time> · {card.author ?? data.author} ·{' '}
          {fr
            ? 'Lecture des passages indiqués, rédaction et traduction assistées par IA. Les dossiers d’étude ont leur propre historique.'
            : 'AI-assisted reading of the cited sections, drafting and translation. Study records have their own histories.'}
        </p>
        <div>
          {fr
            ? 'Empreinte de la fiche et de ses références'
            : 'Fingerprint of this summary and its references'}{' '}
          · SHA-256
        </div>
        <code>{card.revision}</code>
        <PreviousVersion card={card} lang={lang} />
      </details>
      <ReportContent
        type="consultation"
        id={card.id}
        version={card.revision}
        title={card.question[lang]}
      />
    </article>
  );
}

type Props = {
  area: string;
  facet: string;
  first?: string;
  subject?: string;
  lang: Language;
  renderQuestions: (entries: StudyEntry[]) => ReactNode;
  children?: ReactNode;
};
export default function PracticeGuide({
  area,
  facet,
  first,
  subject,
  lang,
  renderQuestions,
  children,
}: Props) {
  const fr = lang === 'fr';
  const adjustRef = useRef<HTMLHeadingElement>(null);
  const typeRef = useRef<HTMLHeadingElement>(null);
  const need = needs.find((n) => n.id === facet);
  const card = data.readings.find((c) => c.id === facet && c.area === area);
  const { search, state } = useLocation();
  const origin = { first, list: clinicalListOrigin(new URLSearchParams(search), state) };
  const titleRef = useClinicalTitle(card?.id);
  const parent = first && card ? needs.find((n) => n.id === card.need) : undefined;
  const exercise = card && (exercisePart(card) || card.id === exerciseId);
  const selected = practiceSubject(subject);
  const list = allQuestions.filter(
    (c) =>
      (!area || c.area === area) &&
      (!need || tasksFor(c).includes(need.id)) &&
      (!selected || selected.questions.includes(c.id)),
  );
  const needTopics = new Set(list.map((c) => c.area));
  if (
    (area && area !== commonArea && !Object.prototype.hasOwnProperty.call(areas, area)) ||
    (facet && !need && !card) ||
    (need && !needTopics.size) ||
    (subject && (!selected || area !== commonArea || !list.length))
  )
    return (
      <div role="status">
        {fr ? 'Parcours indisponible.' : 'This path is unavailable.'}{' '}
        <Link to={discoveryPath(true)}>{fr ? 'Accueil' : 'Home'}</Link>
      </div>
    );
  const home =
    card?.area === commonArea ? subjectOf(card.id, origin.list?.clinicalList) : undefined;
  const topic = home
    ? { to: subjectPath(home), title: home[lang] }
    : { to: clinicalAreaPath(area), title: label(area, lang) };
  const parentPath =
    parent && (home ? subjectPath(home, parent.id) : practicePath(area, parent.id));
  const crumb = (to: string, title: string, list?: QuestionOrigin['list']) => (
    <span>
      <Link to={to} state={list}>{title}</Link>
      <Next fontSize="small" />
    </span>
  );
  const related =
    card?.studies.map((slug: string) => studyTopics().find((s) => s.slug === slug)!) ?? [];
  const more = exercise
    ? data.readings
        .filter((c) => exercisePart(c) && c !== card)
        .sort((a, b) => clinicalPriority(a.id).priority - clinicalPriority(b.id).priority)
    : [];
  return (
    <div className={css.guide} data-practice-guide="">
      <div>
        <nav className={styles.crumbs} aria-label={fr ? 'Mon parcours' : 'My selection'}>
          {crumb(discoveryPath(true), fr ? 'Accueil' : 'Home')}
          {area && need && crumb(practicePath('', need.id), need[lang])}
          {parent && crumb(practicePath('', parent.id), parent[lang])}
          {card &&
            crumb(parentPath ?? topic.to, topic.title)}
          {card &&
            exercisePart(card) &&
            crumb(
              practicePath(area, exerciseId, first),
              fr ? 'Activité physique' : 'Physical activity',
              origin.list,
            )}
        </nav>
        {card && (
          <>
            <div style={{ float: 'right' }}>
              <Favorite
                compact
                kind="consultation"
                id={card.id}
                title={card.question[lang]}
                version={card.revision}
              />
            </div>
            <ClinicalReturn lang={lang} />
          </>
        )}
        <h2 className={css.heading} ref={titleRef} tabIndex={card ? -1 : undefined}>
          {card?.question[lang] ??
            selected?.[lang] ??
            (area
              ? label(area, lang)
              : (need?.[lang] ?? (fr ? 'Toutes les questions' : 'All questions')))}
        </h2>
      </div>

      {card ? (
        <>
          <div className={more.length ? css.withChoices : undefined}>
            <div>
              <div className={css.note}>
                {fr
                  ? 'Synthèse par IA, sans validation clinique'
                  : 'AI summary, no clinical validation'}
              </div>
              {more.length > 0 && (
                <div className={css.jump}>
                  <button type="button" onClick={() => focusClinicalHeading(adjustRef.current)}>
                    {fr ? 'Effort et tolérance' : 'Effort and tolerance'} ↓
                  </button>
                  <button type="button" onClick={() => focusClinicalHeading(typeRef.current)}>
                    {fr ? 'Types d’exercice' : 'Exercise types'} ↓
                  </button>
                </div>
              )}
              <Answer key={card.id} card={card} lang={lang} origin={origin} />
            </div>
            {more.length > 0 && (
              <div className={css.guide}>
                <div>
                  <h3 className={css.sub} ref={adjustRef} tabIndex={-1}>
                    {fr
                      ? 'Adapter à la situation du patient'
                      : 'Adjust to the patient’s circumstances'}
                  </h3>
                  {questionLinks(more.filter((c) => c.need === 'adapt'), lang, origin)}
                </div>
                <div>
                  <h3 className={css.sub} ref={typeRef} tabIndex={-1}>
                    {fr ? 'Choisir le type d’exercice' : 'Choose a type of exercise'}
                  </h3>
                  {questionLinks(more.filter((c) => c.need === 'treat'), lang, origin)}
                </div>
              </div>
            )}
          </div>
          {children ??
            (related.length > 0 && <div className={styles.card}>{renderQuestions(related)}</div>)}
          <Link to={topic.to} className={styles.all}>
            {fr ? 'Toutes les questions de consultation' : 'All clinical questions'} ·{' '}
            {topic.title}
            <Next />
          </Link>
        </>
      ) : !area && need ? (
        <div className={styles.panel}>
          {practiceSubjects
            .filter((s) => list.some((c) => s.questions.includes(c.id)))
            .map((s) => (
              <Link key={s.id} to={subjectPath(s, need.id)} className={styles.row}>
                <span>{s[lang]}</span>
                <Next />
              </Link>
            ))}
          {Object.keys(areas)
            .filter((a) => a !== commonArea && needTopics.has(a))
            .map((a) => (
              <Link key={a} to={practicePath(a, need.id)} className={styles.row}>
                <span>{label(a, lang)}</span>
                <Next />
              </Link>
            ))}
        </div>
      ) : (
        <>
          <ClinicalList
            lang={lang}
            items={list}
            area={area}
            first={need ? 'need' : undefined}
            title={
              need?.[lang] ??
              (area ? (fr ? 'Questions de consultation' : 'Clinical questions') : undefined)
            }
          />
          {need && (
            <Link
              className={styles.all}
              to={selected ? subjectPath(selected) : clinicalAreaPath(area)}
            >
              {fr ? 'Toutes les questions du thème' : 'All questions on this topic'}
              <Next />
            </Link>
          )}
          {children}
        </>
      )}
    </div>
  );
}
