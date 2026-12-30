import type { CareEntry, PhysicianExample } from '../../api/physicianExamples';
import { studyTopics } from './studyReading';
import { studySubject } from './studySubject';
import { physicianExplanation } from './physicianReading';
import { extended } from 'virtual:study-catalogue';

// These terms only link to a question. studyReading still checks the exact
// graph identity, revisions and excerpts before displaying either result.
const topics: Record<string, string> = {
  'occlusal-splints': 'ATM TMD mâchoire temporo mandibulaires bite guards',
  galcanezumab: 'injection réactions au point effets indésirables Emgality side effects',
  'repetitive-transcranial-magnetic-stimulation': 'rTMS SMT dépression depression',
  'fecal-microbiota-transplantation': 'SII IBS TMF FMT greffe fécale faecal',
  'gluten-free-diet': 'SII IBS alimentation exclusion gluten',
  anxiety: 'EM SFC ME CFS cognitive behavioral behavioural therapy',
  'cognitive-behavioural-therapy':
    'EM SFC ME CFS thérapie cognitivo comportementale dépression depression behavioral',
  atogepant: 'Aquipta prévention traitement préventif prevention',
  nausea: 'Aquipta effets indésirables side effects',
  constipation: 'Aquipta effets indésirables side effects',
  fatigue: 'Aquipta effets indésirables side effects',
  erenumab: 'Aimovig antécédents prévention migraine prevention',
  'migraine-treatment-response': 'Aimovig répondeurs réduction 50 pour cent responders',
  'acute-migraine-specific-medication-days': 'Aimovig médicaments de crise traitement spécifique',
  basmi: 'axSpA rachis',
  basfi: 'axSpA fonction HIIT',
  basdai: 'axSpA HIIT',
  'aerobic-exercise': 'axSpA BASDAI BASFI endurance',
  'neuromuscular-training': 'axSpA BASDAI BASFI exercices exercise',
  'physical-therapy': 'axSpA BASDAI BASMI kiné physiothérapie rééducation',
  'adverse-events': 'sécukinumab effets indésirables tolérance sécurité safety side effects',
  'exercise-therapy': 'exercice thérapeutique activité physique fibromyalgie FIQ physical activity',
  disability:
    'TENS lombalgie chronique limitations fonctionnelles handicap incapacité fonctionnelle',
  'maximum-mouth-opening': 'ouverture buccale ATM TMD troubles temporomandibulaires gouttières',
  'quality-of-life': 'SII IBS qualité de vie FODMAP gluten',
  'ibs-global-symptoms': 'SII IBS symptômes globaux tricycliques ISRS antidépresseurs',
  'chronic-non-specific-low-back-pain': 'lombalgie chronique non spécifique exercice charge',
  'axial-spondyloarthritis': 'spondyloarthrite axiale axSpA BASDAI BASFI',
  depression: 'dépression biofeedback fibromyalgie',
  acupuncture: 'acupuncture endométriose dysménorrhée',
  'chronic-migraine': 'migraine chronique botox',
  'myalgic-encephalomyelitis-chronic-fatigue-syndrome':
    'encéphalomyélite myalgique syndrome de fatigue chronique EM SFC ME CFS',
  'chronic-prostatitis-chronic-pelvic-pain-syndrome':
    'prostatite chronique syndrome de douleur pelvienne chronique CPPS',
  'complex-regional-pain-syndrome':
    'syndrome douloureux régional complexe SDRC algodystrophie CRPS',
  fibromyalgia: 'fibromyalgie fibromyalgia fibro acupuncture',
  pain: 'douleur pain rTMS stimulation magnétique transcrânienne',
  endometriosis: 'endométriose endometriosis compléments alimentaires supplements',
  'irritable-bowel-syndrome': 'syndrome de l’intestin irritable côlon irritable SII IBS',
  'ankylosing-spondylitis': 'spondylarthrite ankylosante spondylite ankylosante SPA kiné',
  'chronic-low-back-pain': 'douleur lombaire chronique lombalgie mal de dos CLBP TCC CBT',
  'temporomandibular-disorder':
    'troubles temporomandibulaires temporo mandibulaires ATM TMD mâchoire jaw splints gouttières',
};

const needs: Record<CareEntry, string> = {
  diagnosis: 'diagnostiquer diagnostic dépister dépistage diagnose diagnosis screening',
  treatment: 'traiter traitement treat treatment',
  referral: 'orienter orientation adresser adressage refer referral',
  followup: 'suivre suivi réévaluer réévaluation follow up followup reassess monitoring',
};

function words(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function searchTokens(query: string) {
  return words(query).filter(
    (word) =>
      !['de', 'des', 'le', 'la', 'du', 'les', 'l', 'd', 'un', 'une', 'the', 'of', 'for'].includes(
        word,
      ),
  );
}

function matches(query: string, text: string) {
  return matchesTokens(searchTokens(query), words(text));
}

function matchesTokens(tokens: string[], terms: string[]) {
  return (
    tokens.length > 0 &&
    tokens.every((token) =>
      terms.some((term) => (token.length < 3 ? term === token : term.startsWith(token))),
    )
  );
}

// Normalize long bilingual labels once, only when the visitor starts searching.
const searchable = new WeakMap<object, string[]>();
const clinicalSearch = new WeakMap<object, string[]>();
function studyTerms(study: ReturnType<typeof studyTopics>[number], physician: boolean) {
  const index = physician ? clinicalSearch : searchable;
  let terms = index.get(study);
  if (!terms) {
    const { slug, question } = study;
    const clinical = physician ? physicianExplanation(slug)?.question : undefined;
    terms = words(
      [
        slug,
        topics[slug],
        extended[slug]?.aliases,
        studySubject(slug, 'fr'),
        studySubject(slug, 'en'),
        question.fr,
        question.en,
        clinical?.fr,
        clinical?.en,
      ].join(' '),
    );
    index.set(study, terms);
  }
  return terms;
}

// Population qualifiers apply to POMI only. Keep the negative phrase as a
// single term so a study of non-cancer pain cannot match oncology by prefix.
function pomiTerms(tokens: string[]) {
  return tokens
    .join(' ')
    .replace(/\bnon cancereuses?\b/g, 'noncancer pain')
    .replace(/\bwithout active cancer\b/g, 'noncancer actif')
    .replace(/\b(?:(?:hors|sans|non|without) |non)cancer\b/g, 'noncancer')
    .split(' ');
}

export function matchingStudies(query: string, ids: string[], physician = false) {
  if (!query) return [];
  const tokens = searchTokens(query).filter(
    (word) =>
      !['traiter', 'diagnostiquer', 'orienter', 'suivre', 'treat', 'diagnose', 'refer'].includes(
        word,
      ),
  );
  if (tokens.includes('pomi') && tokens.some((word) => /^(?:noncancer|cancer|oncol)/.test(word))) {
    const queryTerms = pomiTerms(tokens);
    return studyTopics().filter((study) =>
      matchesTokens(queryTerms, pomiTerms(studyTerms(study, physician))),
    );
  }
  return studyTopics().filter(
    (study) => ids.includes(study.entity) || matchesTokens(tokens, studyTerms(study, physician)),
  );
}

function matchesNeed(query: string, entry: CareEntry, text: string) {
  if (!query) return true;
  const requested = words(query).filter((word) =>
    Object.values(needs).some((terms) => words(terms).includes(word)),
  );
  return (
    requested.every((word) => words(needs[entry]).includes(word)) &&
    matches(query, needs[entry] + ' ' + text)
  );
}

// These pairs only open the graph. The public inference supplies any passages.
const contexts = [
  { entry: 'diagnosis', topic: 'fibromyalgia', context: 'fibromyalgia-rapid-screening-tool' },
  { entry: 'treatment', topic: 'fibromyalgia', context: 'physical-activity' },
  { entry: 'referral', topic: 'chronic-pain', context: 'pain-management' },
  { entry: 'followup', topic: 'fibromyalgia', context: 'patient-reported-outcomes' },
] as const;

export function physicianNeed(topic: string, context: string | null) {
  return contexts.find((pair) => pair.topic === topic && pair.context === context)?.entry;
}

export function matchingNeeds(query: string, question: (entry: CareEntry) => string) {
  return contexts.filter(({ entry, topic, context }) =>
    matchesNeed(query, entry, [topic, context, question(entry)].join(' ')),
  );
}

export function matchingExercises(query: string, cards: PhysicianExample[]) {
  return cards.filter(({ entry, question, context, branches }) =>
    matchesNeed(
      query,
      entry,
      [
        question.fr,
        question.en,
        context.fr,
        context.en,
        ...branches.flatMap(({ label }) => [label.fr, label.en]),
      ].join(' '),
    ),
  );
}
