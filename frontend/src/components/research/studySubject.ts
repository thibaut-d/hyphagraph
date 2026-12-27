import { extended } from 'virtual:study-catalogue';
// The graph topic can be an intervention or an outcome. These catalogue
// labels identify the population of the question, not a new graph term.
const labels: Record<string, { fr: string; en: string }> = {
  'occlusal-splints': {
    fr: 'Troubles temporomandibulaires · Gouttières occlusales',
    en: 'Temporomandibular disorders · Occlusal splints',
  },
  galcanezumab: {
    fr: 'Migraine · Galcanézumab et réactions locales',
    en: 'Migraine · Galcanezumab and local reactions',
  },
  'repetitive-transcranial-magnetic-stimulation': {
    fr: 'Fibromyalgie · Stimulation magnétique transcrânienne répétée et symptômes dépressifs',
    en: 'Fibromyalgia · Repetitive transcranial magnetic stimulation and depressive symptoms',
  },
  'fecal-microbiota-transplantation': {
    fr: 'Syndrome de l’intestin irritable · Transplantation de microbiote fécal',
    en: 'Irritable bowel syndrome · Fecal microbiota transplantation',
  },
  'gluten-free-diet': {
    fr: 'Syndrome de l’intestin irritable · Régime sans gluten',
    en: 'Irritable bowel syndrome · Gluten-free diet',
  },
  anxiety: {
    fr: 'Syndrome de fatigue chronique · TCC et anxiété',
    en: 'Chronic fatigue syndrome · CBT and anxiety',
  },
  'cognitive-behavioural-therapy': {
    fr: 'Syndrome de fatigue chronique · TCC et symptômes dépressifs',
    en: 'Chronic fatigue syndrome · CBT and depressive symptoms',
  },
  atogepant: {
    fr: 'Migraine · Atogépant et jours de migraine',
    en: 'Migraine · Atogepant and migraine days',
  },
  nausea: { fr: 'Migraine · Atogépant et nausées', en: 'Migraine · Atogepant and nausea' },
  constipation: {
    fr: 'Migraine · Atogépant et constipation',
    en: 'Migraine · Atogepant and constipation',
  },
  fatigue: { fr: 'Migraine · Atogépant et fatigue', en: 'Migraine · Atogepant and fatigue' },
  erenumab: {
    fr: 'Migraine · Érénumab après échec des traitements préventifs',
    en: 'Migraine · Erenumab and prior preventive treatment failure',
  },
  'migraine-treatment-response': {
    fr: 'Migraine · Érénumab et réponse au traitement',
    en: 'Migraine · Erenumab and treatment response',
  },
  'acute-migraine-specific-medication-days': {
    fr: 'Migraine · Érénumab et jours de prise du traitement de crise',
    en: 'Migraine · Erenumab and acute medication days',
  },
  basmi: {
    fr: 'Spondyloarthrite axiale · Mobilité rachidienne (BASMI)',
    en: 'Axial spondyloarthritis · Spinal mobility (BASMI)',
  },
  basfi: {
    fr: 'Spondyloarthrite axiale · Capacité fonctionnelle (BASFI)',
    en: 'Axial spondyloarthritis · Functional ability (BASFI)',
  },
  basdai: {
    fr: 'Spondyloarthrite axiale · Activité de la maladie (BASDAI)',
    en: 'Axial spondyloarthritis · Disease activity (BASDAI)',
  },
  'aerobic-exercise': {
    fr: 'Spondyloarthrite axiale · Exercice aérobie',
    en: 'Axial spondyloarthritis · Aerobic exercise',
  },
  'neuromuscular-training': {
    fr: 'Spondyloarthrite axiale · Entraînement neuromusculaire',
    en: 'Axial spondyloarthritis · Neuromuscular training',
  },
  'physical-therapy': {
    fr: 'Spondyloarthrite axiale · Kinésithérapie',
    en: 'Axial spondyloarthritis · Physiotherapy',
  },
  'adverse-events': {
    fr: 'Spondylarthrite ankylosante · Événements indésirables',
    en: 'Ankylosing spondylitis · Adverse events',
  },
  'exercise-therapy': {
    fr: 'Fibromyalgie · Exercice et retentissement au quotidien',
    en: 'Fibromyalgia · Exercise and daily impact',
  },
  disability: {
    fr: 'Lombalgie chronique · Limitations fonctionnelles',
    en: 'Chronic low back pain · Functional limitations',
  },
  'maximum-mouth-opening': {
    fr: 'Troubles temporomandibulaires · Ouverture de la bouche',
    en: 'Temporomandibular disorders · Mouth opening',
  },
  fibromyalgia: { fr: 'Fibromyalgie', en: 'Fibromyalgia' },
  pain: { fr: 'Fibromyalgie · Douleur', en: 'Fibromyalgia · Pain' },
  endometriosis: { fr: 'Endométriose', en: 'Endometriosis' },
  'irritable-bowel-syndrome': {
    fr: 'Syndrome de l’intestin irritable',
    en: 'Irritable bowel syndrome',
  },
  'ankylosing-spondylitis': { fr: 'Spondylarthrite ankylosante', en: 'Ankylosing spondylitis' },
  'chronic-low-back-pain': { fr: 'Douleur lombaire chronique', en: 'Chronic low back pain' },
  migraine: { fr: 'Migraine', en: 'Migraine' },
  'temporomandibular-disorder': {
    fr: 'Troubles temporomandibulaires',
    en: 'Temporomandibular disorders',
  },
  'myalgic-encephalomyelitis-chronic-fatigue-syndrome': {
    fr: 'Encéphalomyélite myalgique / syndrome de fatigue chronique',
    en: 'Myalgic encephalomyelitis / chronic fatigue syndrome',
  },
  'chronic-migraine': { fr: 'Migraine chronique', en: 'Chronic migraine' },
  'chronic-prostatitis-chronic-pelvic-pain-syndrome': {
    fr: 'Douleur pelvienne chronique chez l’homme',
    en: 'Chronic pelvic pain in men',
  },
  'complex-regional-pain-syndrome': {
    fr: 'Syndrome douloureux régional complexe après AVC',
    en: 'Complex regional pain syndrome after stroke',
  },
  'chronic-non-specific-low-back-pain': {
    fr: 'Lombalgie chronique non spécifique',
    en: 'Chronic non-specific low back pain',
  },
  'axial-spondyloarthritis': { fr: 'Spondyloarthrite axiale', en: 'Axial spondyloarthritis' },
  depression: {
    fr: 'Fibromyalgie · Symptômes dépressifs',
    en: 'Fibromyalgia · Depressive symptoms',
  },
  acupuncture: { fr: 'Endométriose · Acupuncture', en: 'Endometriosis · Acupuncture' },
  'quality-of-life': {
    fr: 'Syndrome de l’intestin irritable · Qualité de vie',
    en: 'Irritable bowel syndrome · Quality of life',
  },
  'ibs-global-symptoms': {
    fr: 'Syndrome de l’intestin irritable · Symptômes globaux',
    en: 'Irritable bowel syndrome · Global symptoms',
  },
};

export function studySubject(slug: string, language: string) {
  return (labels[slug] ?? extended[slug])?.[language === 'fr' ? 'fr' : 'en'];
}
