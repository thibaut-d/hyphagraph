import { Link } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useRef, type ReactNode } from 'react';
import { areas, discoveryPath, type Language } from './discovery';
import { exerciseId, needs, practicePath } from './practiceNav';
import { studyTopics, type StudyEntry } from './studyReading';
import consultations from './consultationReadings.json';
import data from './practiceReadings.json';
import styles from './DiscoveryGuide.module.css';
import css from './PracticeGuide.module.css';

type Card = (typeof data.readings)[number];
const exercisePart = (c: Card) => c.id.startsWith(exerciseId + '-');
const label = (area: string, lang: Language) =>
  areas[area]?.[lang] ??
  (lang === 'fr' ? 'Douleur et autres situations' : 'Pain and other conditions');
const existingNeeds: Record<string, string> = {
  assessment: 'assess',
  referral: 'refer',
  'follow-up': 'adapt',
};
const topicTerms: Record<string, string> = {
  bowel: 'SII IBS intestin irritable irritable bowel',
  jaw: 'TMD ATM mâchoire temporomandibulaire',
  'regional-pain': 'SDRC CRPS algodystrophie',
  fatigue: 'EM SFC ME CFS',
  'back-pain': 'lombalgie bas du dos low back pain',
};
const normal = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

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
  const tokens = normal(term)
    .split(' ')
    .filter(
      (t) =>
        t.length >= 3 &&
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
  if (!tokens.length || normal(term) === 'first') return null;
  const matches = data.readings.filter((c) => {
    const words = normal(
      [
        areas[c.area].fr,
        areas[c.area].en,
        topicTerms[c.area],
        needs.find((n) => n.id === c.need)?.[lang],
        c.question.fr,
        c.question.en,
        c.answer[lang],
        c.action[lang],
        c.caution[lang],
        exercisePart(c) || c.id === exerciseId
          ? 'exercice exercise activite physique physical activity'
          : '',
        c.id === exerciseId + '-strength'
          ? 'force maximale resistance musculation strength training'
          : '',
      ].join(' '),
    );
    return tokens.every((t) => words.includes(t.replace(/s$/, '')));
  });
  if (!matches.length) return null;
  return (
    <section data-practice-search="">
      <Typography variant="h6" component="h2">
        {lang === 'fr' ? 'En pratique' : 'In practice'}
      </Typography>
      {matches.map((c) => (
        <Box
          component={Link}
          key={c.id}
          onClick={onChoose}
          to={practicePath(c.area, c.id)}
          sx={{ display: 'block', py: 1.2, color: 'primary.main', minHeight: 44 }}
        >
          <Typography variant="body2" color="text.secondary">
            {label(c.area, lang)}
          </Typography>
          {c.question[lang]}
        </Box>
      ))}
    </section>
  );
}

function Answer({ card, lang }: { card: Card; lang: Language }) {
  const fr = lang === 'fr';
  return (
    <article data-practice={card.id} className={styles.card + ' ' + css.article}>
      <p className={css.answer}>{card.answer[lang]}</p>
      <h3>{fr ? 'En consultation' : 'In consultation'}</h3>
      <p>{card.action[lang]}</p>
      <div className={css.caution}>
        <h3>{fr ? 'Précautions et limites' : 'Precautions and limits'}</h3>
        <p>{card.caution[lang]}</p>
      </div>
      <h3>{fr ? 'Textes de référence' : 'Source documents'}</h3>
      {card.sources.map((s) => (
        <a
          key={s.url + s.locator.fr}
          className={css.source}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {s.title} · {s.edition} <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
          <small>{s.locator[lang]}</small>
        </a>
      ))}
      <details className={css.proof}>
        <summary>{fr ? 'Historique de cette fiche' : 'History of this summary'}</summary>
        <p>
          {data.date} · {data.author} ·{' '}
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
      </details>
    </article>
  );
}

type Props = {
  area: string;
  facet: string;
  first?: string;
  lang: Language;
  renderQuestions: (entries: StudyEntry[]) => ReactNode;
  children?: ReactNode;
};
export default function PracticeGuide({
  area,
  facet,
  first,
  lang,
  renderQuestions,
  children,
}: Props) {
  const fr = lang === 'fr';
  const adjustRef = useRef<HTMLHeadingElement>(null);
  const typeRef = useRef<HTMLHeadingElement>(null);
  function jump(heading: HTMLHeadingElement | null) {
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView?.({ block: 'start' });
  }
  const need = needs.find((n) => n.id === facet);
  const card = data.readings.find((c) => c.id === facet && c.area === area);
  const parent = first && card ? needs.find((n) => n.id === card.need) : undefined;
  const exercise = card && (exercisePart(card) || card.id === exerciseId);
  const list = data.readings.filter(
    (c) => (!area || c.area === area) && (!need || c.need === need.id),
  );
  const other = consultations.filter(
    (c) => (!area || c.area === area) && (!need || existingNeeds[c.need] === need.id),
  );
  const needTopics = new Set([...list, ...other].map((c) => c.area));
  if (
    (area && !Object.prototype.hasOwnProperty.call(areas, area)) ||
    (facet && !need && !card) ||
    (!area && !need) ||
    (need && !needTopics.size)
  )
    return (
      <div role="status">
        {fr ? 'Parcours indisponible.' : 'This path is unavailable.'}{' '}
        <Link to={discoveryPath(true)}>{fr ? 'Accueil' : 'Home'}</Link>
      </div>
    );
  const crumb = (to: string, title: string) => (
    <span>
      <Link to={to}>{title}</Link>
      <Next fontSize="small" />
    </span>
  );
  const links = (items: Card[]) =>
    items.length > 0 && (
      <div className={styles.panel}>
        {items.map((c) => (
          <Link
            key={c.id}
            className={styles.row}
            to={practicePath(c.area, c.id, need ? 'need' : undefined)}
          >
            <span>{c.question[lang]}</span>
            <Next />
          </Link>
        ))}
      </div>
    );
  const related =
    card?.studies.map((slug: string) => studyTopics().find((s) => s.slug === slug)!) ?? [];
  const more = exercise ? list.filter((c) => exercisePart(c) && c !== card) : [];
  return (
    <div className={css.guide} data-practice-guide="">
      <div>
        <nav className={styles.crumbs} aria-label={fr ? 'Mon parcours' : 'My selection'}>
          {crumb(discoveryPath(true), fr ? 'Accueil' : 'Home')}
          {area && need && crumb(practicePath('', need.id), need[lang])}
          {parent && crumb(practicePath('', parent.id), parent[lang])}
          {card &&
            crumb(
              parent ? practicePath(area, parent.id) : discoveryPath(true, { area }),
              label(area, lang),
            )}
          {card &&
            exercisePart(card) &&
            crumb(practicePath(area, exerciseId), fr ? 'Activité physique' : 'Physical activity')}
        </nav>
        <h2 className={css.heading}>
          {card?.question[lang] ?? (area ? label(area, lang) : need?.[lang])}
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
                  <button type="button" onClick={() => jump(adjustRef.current)}>
                    {fr ? 'Effort et tolérance' : 'Effort and tolerance'} ↓
                  </button>
                  <button type="button" onClick={() => jump(typeRef.current)}>
                    {fr ? 'Types d’exercice' : 'Exercise types'} ↓
                  </button>
                </div>
              )}
              <Answer key={card.id} card={card} lang={lang} />
            </div>
            {more.length > 0 && (
              <div className={css.guide}>
                <div>
                  <h3 className={css.sub} ref={adjustRef} tabIndex={-1}>
                    {fr
                      ? 'Adapter à la situation du patient'
                      : 'Adjust to the patient’s circumstances'}
                  </h3>
                  {links(more.filter((c) => c.need === 'adapt'))}
                </div>
                <div>
                  <h3 className={css.sub} ref={typeRef} tabIndex={-1}>
                    {fr ? 'Choisir le type d’exercice' : 'Choose a type of exercise'}
                  </h3>
                  {links(more.filter((c) => c.need === 'treat'))}
                </div>
              </div>
            )}
          </div>
          {children ??
            (related.length > 0 && <div className={styles.card}>{renderQuestions(related)}</div>)}
          <Link to={discoveryPath(true, { area })} className={styles.all}>
            {fr ? 'Toutes les questions de consultation' : 'All clinical questions'} ·{' '}
            {label(area, lang)}
            <Next />
          </Link>
        </>
      ) : !area && need ? (
        <div className={styles.panel}>
          {Object.keys(areas)
            .filter((a) => needTopics.has(a))
            .map((a) => (
              <Link key={a} to={practicePath(a, need.id)} className={styles.row}>
                <span>{label(a, lang)}</span>
                <Next />
              </Link>
            ))}
          {other
            .filter((c) => c.area === 'chronic-pain')
            .map((c) => (
              <Link
                key={c.id}
                to={discoveryPath(true, { goal: 'consultation', facet: c.id })}
                className={styles.row}
              >
                <span>{c.question[lang]}</span>
                <Next />
              </Link>
            ))}
        </div>
      ) : (
        <>
          {list.length > 0 && (
            <div>
              <h3 className={css.sub}>
                {need?.[lang] ?? (fr ? 'Questions de consultation' : 'Clinical questions')}
              </h3>
              {links(list.filter((c) => need || !exercisePart(c)))}
            </div>
          )}
          {other.length > 0 && (
            <div>
              <h3 className={css.sub}>
                {list.length ? (fr ? 'Autres situations' : 'Other situations') : need?.[lang]}
              </h3>
              <div className={styles.panel}>
                {other.map((c) => (
                  <Link
                    key={c.id}
                    to={discoveryPath(true, { area, goal: 'consultation', facet: c.id })}
                    className={styles.row}
                  >
                    <span>{c.question[lang]}</span>
                    <Next />
                  </Link>
                ))}
              </div>
            </div>
          )}
          {need && (
            <Link className={styles.all} to={discoveryPath(true, { area })}>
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
