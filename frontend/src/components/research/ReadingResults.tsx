import type { Language } from './discovery';
import css from './ReadingResults.module.css';

type Text = Record<Language, string>;
type Finding = {
  sourceId: string;
  relationId: string;
  pmid: string;
  product: Text;
  outcome: Text;
  comparison: Text;
  statistic: string | null;
  interpretation: Text;
};

// Keep the recorded statistics intact. Only localise the notation for display.
function notation(statistic: string, lang: Language) {
  if (lang === 'en') return statistic;
  return statistic
    .replace(/\bSMD\b/g, 'DMS')
    .replace(/95% CI|CI 95%/g, 'IC à 95 %')
    .replace(/\bSD\b/g, 'ET')
    .replace(/Cohen's d/g, 'd de Cohen')
    .replace(/difference /g, 'écart ')
    .replace(/ at 1 month/g, ' à un mois')
    .replace(/% of /g, '% de ')
    .replace(/ to /g, ' à ')
    .replace(/ vs /g, ' contre ')
    .replace(/(?<=[=<>] )\.(?=\d)/g, '0,')
    .replace(/(\d)\.(?=\d)/g, '$1,')
    .replace(/(\d)%/g, '$1\u00a0%');
}

export function ReadingResults({ results, lang }: { results: Finding[]; lang: Language }) {
  const fr = lang === 'fr';
  const n = results.length;
  const title = fr
    ? n === 1 ? 'Voir le résultat' : `Voir les ${n} résultats`
    : n === 1 ? 'View the result' : `View all ${n} results`;
  const hasSmd = results.some((x) => x.statistic?.includes('SMD'));
  const hasOr = results.some((x) => x.statistic?.startsWith('OR '));
  return (
    <details className={css.results} data-results="">
      <summary>{title}</summary>
      {hasSmd && (
        <p>{fr
          ? 'La différence moyenne standardisée (DMS) exprime un écart en unités d’écart-type. Si son intervalle de confiance (IC) à 95 % inclut zéro, la différence reste incertaine.'
          : 'The standardised mean difference (SMD) is expressed in standard deviations. If its 95% confidence interval (CI) includes zero, the difference remains uncertain.'}</p>
      )}
      {hasOr && (
        <p>{fr
          ? 'Un rapport de cotes (OR) supérieur à 1 indique des cotes plus élevées avec le produit étudié. Il ne donne pas le nombre de personnes touchées.'
          : 'An odds ratio (OR) above 1 indicates higher odds with the study drug. It does not tell us how many people were affected.'}</p>
      )}
      <ul>
        {results.map((item) => (
          <li key={item.relationId} data-relation-id={item.relationId}>
            <strong>{item.product[lang]} · {item.outcome[lang]}</strong>
            <span className={css.context}>{item.comparison[lang]}</span>
            {item.statistic && <span className={css.figure}>{notation(item.statistic, lang)}</span>}
            <span>{item.interpretation[lang]}</span>
            <a
              href={`/sources/${item.sourceId}?relation=${item.relationId}#relation-${item.relationId}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${fr ? 'Ouvrir le résultat' : 'Open finding'} · ${item.product[lang]} · ${item.outcome[lang]} · ${item.comparison[lang]}`}
            >
              {fr ? 'Résultat dans la source' : 'Finding in source'} · PMID {item.pmid} ↗
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
