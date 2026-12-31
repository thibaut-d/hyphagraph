import type { GoalLabels, Language } from './discovery';

export function discoveryCopy(lang: Language, doctor: boolean) {
  const fr = lang === 'fr';
  const labels: GoalLabels = fr
    ? {
        treatments: [
          doctor ? 'Examiner les options de traitement' : 'Comparer les interventions',
          'Médicaments, exercice et autres approches',
        ],
        impact: [
          doctor ? 'Évaluer le retentissement' : 'Étudier les symptômes et leur évolution',
          'Douleur, sommeil, autonomie et qualité de vie',
        ],
        risks: [
          doctor ? 'Repérer les risques' : 'Évaluer les risques',
          'Effets indésirables, complications et maladies associées',
        ],
        understanding: [
          doctor ? 'Mieux comprendre la maladie' : 'Comprendre les mécanismes',
          'Profils, fréquence et mécanismes étudiés',
        ],
      }
    : {
        treatments: [
          doctor ? 'Review treatment options' : 'Compare interventions',
          'Medicines, exercise and non-drug therapies',
        ],
        impact: [
          doctor ? 'Assess the impact on daily life' : 'Explore symptoms and change over time',
          'Pain, sleep, independence and quality of life',
        ],
        risks: [
          doctor ? 'Identify risks' : 'Investigate associated risks',
          'Adverse effects, complications and related conditions',
        ],
        understanding: [
          doctor ? 'Understand the condition' : 'Explore associated factors',
          'Patient profiles, prevalence and mechanisms',
        ],
      };
  return {
    labels,
    home: fr ? 'Accueil' : 'Home',
    needs: fr ? 'Par besoin' : 'By need',
    subjects: fr ? 'Par thème' : 'By topic',
    themesJump: fr ? 'Voir les thèmes' : 'Browse topics',
    refine: fr ? 'Préciser ma recherche' : 'Narrow my search',
    chooseSubject: fr ? 'Quel thème vous intéresse ?' : 'Which topic interests you?',
    highlights: fr ? 'Questions de départ' : 'Starting questions',
    all: doctor
      ? fr
        ? 'Toutes les lectures'
        : 'All readings'
      : fr
        ? 'Toutes les questions'
        : 'All questions',
    allInTopic: doctor
      ? fr
        ? 'Toutes les lectures du thème'
        : 'All readings on this topic'
      : fr
        ? 'Toutes les questions de ce thème'
        : 'All questions on this topic',
    results: doctor
      ? fr
        ? 'Pour la consultation'
        : 'For the consultation'
      : fr
        ? 'Questions étudiées'
        : 'Study questions',
    care: fr ? 'Recommandations et guides institutionnels' : 'Guidelines and institutional resources',
    careInfo: fr
      ? 'HAS et autres sources des fiches, par thème et par année'
      : 'HAS and other sources by topic and year',
    graph: fr ? 'Explorer le graphe de connaissances' : 'Explore the knowledge graph',
    graphInfo: fr
      ? 'Choisissez un point de départ pour suivre les liens entre les études.'
      : 'Choose where to start tracing connections across studies.',
    openGraph: fr ? 'Ouvrir le graphe' : 'Open graph',
    graphTopics: fr ? 'Points de départ du graphe' : 'Graph starting points',
    related: fr ? 'Autres pistes' : 'More to explore',
    invalid: fr
      ? 'Ce parcours est introuvable. Choisissez un autre thème ou un autre besoin.'
      : 'This path is unavailable. Choose a different topic or need.',
    count: (n: number) =>
      doctor
        ? n + (fr ? ' lecture' : ' reading') + (n === 1 ? '' : 's')
        : n + ' question' + (n === 1 ? '' : 's'),
    graphOnly: fr ? 'Passer en mode Chercheur' : 'Switch to researcher mode',
    doctorOnly: fr ? 'Passer en mode Médecin' : 'Switch to physician mode',
    change: fr ? 'Recommencer' : 'Start over',
  };
}
