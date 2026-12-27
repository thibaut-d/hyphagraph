// The graph topic can be an intervention or an outcome. These catalogue
// labels identify the population of the question, not a new graph term.
const labels: Record<string, { fr: string; en: string }> = {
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
  return labels[slug]?.[language === 'fr' ? 'fr' : 'en'];
}
