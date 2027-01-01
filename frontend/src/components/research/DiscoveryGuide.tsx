import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Arrow from '@mui/icons-material/ArrowForwardRounded';
import Therapy from '@mui/icons-material/MedicalServicesOutlined';
import Trends from '@mui/icons-material/ShowChartRounded';
import Safety from '@mui/icons-material/HealthAndSafetyOutlined';
import Insights from '@mui/icons-material/BiotechOutlined';
import Article from '@mui/icons-material/ArticleOutlined';
import Refer from '@mui/icons-material/AltRouteRounded';
import Adjust from '@mui/icons-material/TuneRounded';
import {
  areas,
  discoveryPath,
  discoveryView,
  facetNames,
  goals,
  routes,
  type Language,
} from './discovery';
import { discoveryCopy } from './discoveryCopy';
import physicianFacets from './physicianFacets.json';
import { commonArea, exerciseId, needs, practicePath } from './practiceNav';
import { practiceSubjects, subjectPath } from './practiceSubjects';
import type { StudyEntry } from './studyReading';
import { ConsultationGuide, ConsultationLink } from './ConsultationGuide';
import { fictionalCases } from './fictionalCases';
import styles from './DiscoveryGuide.module.css';

const icons = { treatments: Therapy, impact: Trends, risks: Safety, understanding: Insights };
const ClinicalDocuments = lazy(() => import('./ClinicalDocuments'));
const PracticeGuide = lazy(() => import('./PracticeGuide'));
const PracticeStart = lazy(async () => ({
  default: (await import('./PracticeGuide')).PracticeStart,
}));
const practiceIcons = [Trends, Therapy, Adjust, Refer];

function Network() {
  return (
    <svg className={styles.network} viewBox="0 0 165 136" fill="none" aria-hidden="true">
      <path
        d="M22 124 48 78 90 104 121 63 48 78 67 34 121 63 128 11M121 63 163 39M121 63 159 99 90 104 116 135M67 34 28 16M90 104 22 124M128 11 67 34"
        stroke="currentColor"
        opacity=".66"
        strokeWidth="1.5"
      />
      <circle cx="121" cy="63" r="22" stroke="currentColor" opacity=".3" />
      {[
        [22, 124, 3],
        [48, 78, 7],
        [90, 104, 5],
        [121, 63, 11],
        [67, 34, 5],
        [128, 11, 4],
        [163, 39, 4],
        [159, 99, 5],
        [116, 135, 4],
        [28, 16, 3],
      ].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill={x === 121 ? 'white' : 'currentColor'} />
      ))}
    </svg>
  );
}

type Props = {
  physician: boolean;
  lang: Language;
  renderQuestions: (entries: StudyEntry[]) => ReactNode;
  guidance: ReactNode;
  graphExample?: ReactNode;
};

export function DiscoveryGuide({
  physician,
  lang,
  renderQuestions,
  guidance,
  graphExample,
}: Props) {
  const [params] = useSearchParams();
  const {
    area,
    goal,
    knownGoal,
    facet,
    needFirst,
    graph,
    guidance: care,
    route,
    byArea,
    byGoal,
    facets,
    results,
    invalid,
  } = discoveryView(params);
  const x = discoveryCopy(lang, physician);
  const facetLabels: typeof facetNames = physician ? physicianFacets : facetNames;
  const start = discoveryPath(physician);
  const root = !(area || goal || facet);
  const first = needFirst ? 'need' : undefined;
  const section = useRef<HTMLElement>(null);
  const themes = useRef<HTMLHeadingElement>(null);
  const subject = params.get('subject') ?? '';
  const key = JSON.stringify([area, goal, facet, first, subject]);
  const previous = useRef(key);
  useEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    // Clinical navigation has already positioned the focused element.
    if (
      section.current?.querySelector(
        '[data-clinical-back]:focus, [data-question]:focus, [data-practice-guide] h2:focus, [data-consultation-title]:focus',
      )
    )
      return;
    section.current?.focus({ preventScroll: true });
    if (section.current && section.current.getBoundingClientRect().top < 80)
      section.current.scrollIntoView?.({ block: 'start' });
  }, [key]);
  const frame = (body: ReactNode) => (
    <Box
      component="section"
      aria-label={x.refine}
      ref={section}
      tabIndex={-1}
      data-discovery=""
      className={styles.guide}
      sx={(theme) => ({
        '--d-scheme': theme.palette.mode,
        '--d-surface': theme.palette.background.paper,
        '--d-border': theme.palette.divider,
        '--d-subtle': theme.palette.text.secondary,
        '--d-ink': theme.palette.text.primary,
        '--d-action': theme.palette.primary.main,
        '--d-tint': theme.palette.action.hover,
        '--d-dark': theme.palette.mode === 'dark' ? '#272257' : '#332482',
      })}
    >
      {body}
    </Box>
  );
  if (goal === 'consultation')
    return frame(<ConsultationGuide area={area} facet={facet} lang={lang} physician={physician} />);
  const consult = <ConsultationLink area={area} physician={physician} lang={lang} />;
  const fr = lang === 'fr';
  const practice = (id: string, children?: ReactNode) => (
    <Suspense
      fallback={<div role="status">{fr ? 'Chargement des questions…' : 'Loading questions…'}</div>}
    >
      <PracticeGuide
        key={key}
        lang={lang}
        area={area}
        facet={id}
        first={first}
        subject={subject}
        renderQuestions={renderQuestions}
      >
        {children}
      </PracticeGuide>
    </Suspense>
  );
  if (goal === 'practice')
    return frame(
      physician ? (
        practice(facet)
      ) : (
        <>
          <Link to={practicePath(area, facet, first)} className={styles.row}>
            {x.doctorOnly}
            <Next />
          </Link>
          <Link to={discoveryPath(false, { area })} className={styles.row}>
            {x.subjects}
            <Next />
          </Link>
        </>
      ),
    );
  if (invalid)
    return frame(
      <div role="status" className={styles.card}>
        {x.invalid} <Link to={start}>{x.home}</Link>
      </div>,
    );

  const areaName = areas[area]?.[lang];
  const goalName = knownGoal ? x.labels[knownGoal][0] : graph ? x.graph : care ? x.care : x.all;
  const crumbs = [{ title: x.home, path: start }];
  const areaStep = { title: areaName, path: discoveryPath(physician, { area }) };
  const goalStep = { title: goalName, path: discoveryPath(physician, { goal, first: 'need' }) };
  if (area && goal) {
    crumbs.push(needFirst ? goalStep : areaStep);
    if (facet)
      crumbs.push({
        title: needFirst ? areaName : goalName,
        path: discoveryPath(physician, { area, goal, first }),
      });
  } else if (route) crumbs.push(areaStep);
  const title =
    route?.[lang] ??
    (facet
      ? facet === 'all'
        ? x.all
        : facetLabels[facet][lang]
      : area && goal
        ? needFirst
          ? areaName
          : goalName
        : (areaName ?? goalName));
  const trail = !root && (
    <div className={styles.heading}>
      <nav className={styles.crumbs} aria-label={x.refine}>
        {crumbs.map(({ title, path }) => (
          <span key={path}>
            <Link to={path}>{title}</Link>
            <Next fontSize="small" />
          </span>
        ))}
      </nav>
      <div className={styles.current}>
        <h2>{title}</h2>
        {!graph && !care && <span className={styles.badge}>{x.count(results.length)}</span>}
      </div>
    </div>
  );
  const direct = area && areas[area];
  const graphCard = (direct || !physician) && (
    <Link
      className={styles.graph}
      to={
        direct
          ? discoveryPath(false, { area, goal, first, facet }, direct.topic)
          : discoveryPath(false, { goal: 'graph', first: 'need' })
      }
    >
      <Network />
      <strong>{direct ? x.openGraph : x.graph}</strong>
      <span>{direct ? (direct.graphLabel ?? direct)[lang] : x.graphInfo}</span>
      <Arrow />
    </Link>
  );
  const careCard = (
    <Link
      className={styles.guideLink}
      to={
        discoveryPath(true, { goal: 'guidance', first: 'need' }) +
        (area ? '&refArea=' + encodeURIComponent(area) : '')
      }
    >
      <Article />
      <span>
        <strong>{x.care}</strong>
        <small>{x.careInfo}</small>
      </span>
      <Next />
    </Link>
  );

  const subjectLinks = (
    <div className={styles.panel}>
      {physician &&
        root &&
        practiceSubjects.map((item) => (
          <Link key={item.id} className={styles.row} to={subjectPath(item)}>
            <span>{item[lang]}</span>
            <Next />
          </Link>
        ))}
      {Object.entries(areas)
        .filter(([id]) => byArea.has(id) && !(physician && root && id === commonArea))
        .map(([id, a]) => (
          <Link
            key={id}
            className={styles.row}
            to={
              graph
                ? discoveryPath(false, { goal, first }, a.topic)
                : discoveryPath(physician, { area: id, goal, first })
            }
          >
            <span>{graph ? (a.graphLabel ?? a)[lang] : a[lang]}</span>
            {!graph && (!physician || !!goal) && <small>{x.count(byArea.get(id)!)}</small>}
            {graph ? <Arrow /> : <Next />}
          </Link>
        ))}
    </div>
  );

  const needLinks = (
    <div className={styles.needs}>
      {goals
        .filter((id) => byGoal.has(id))
        .map((id) => {
          const Icon = icons[id];
          return (
            <Link
              key={id}
              className={styles.need}
              data-goal={id}
              to={discoveryPath(physician, { goal: id, area, first: area ? undefined : 'need' })}
            >
              <span className={styles.icon}>
                <Icon />
              </span>
              <span>
                <strong>{x.labels[id][0]}</strong>
                <small>{area ? x.count(byGoal.get(id)!) : x.labels[id][1]}</small>
              </span>
              <Next />
            </Link>
          );
        })}
    </div>
  );
  const list = (items: StudyEntry[]) => <div className={styles.card}>{renderQuestions(items)}</div>;
  const questions = routes.filter((item) => item.area === area);
  const grouping = !facet && results.length > 10 && facets.size > 1;
  const shortcut = !!area && !physician && graphCard;
  const themeJump = (
    <button
      type="button"
      className={styles.jump}
      onClick={() => {
        themes.current?.focus({ preventScroll: true });
        themes.current?.scrollIntoView?.({ block: 'start' });
      }}
    >
      {x.themesJump} ↓
    </button>
  );
  if (root)
    return frame(
      <>
        {physician && (
          <Suspense fallback={<Box sx={{ minHeight: 54 }} />}>
            <PracticeStart lang={lang} />
          </Suspense>
        )}
        <div className={styles.columns}>
          <div>
            <div className={styles.sectionTitle}>
              <h2>{x.needs}</h2>
              {themeJump}
            </div>
            {physician ? (
              <>
                <div className={styles.needs}>
                  {needs.map((need, i) => {
                    const Icon = practiceIcons[i];
                    return (
                      <Link
                        key={need.id}
                        to={practicePath('', need.id)}
                        className={styles.need}
                        data-goal={goals[i]}
                      >
                        <span className={styles.icon}>
                          <Icon />
                        </span>
                        <span>
                          <strong>{need[lang]}</strong>
                          <small>{need.hint[lang]}</small>
                        </span>
                        <Next />
                      </Link>
                    );
                  })}
                </div>
                <div className={styles.lead}>
                  <Box component="h3" sx={{ py: 2 }}>
                    {fr ? 'Ressources documentaires' : 'Reference resources'}
                  </Box>
                  {careCard}
                </div>
                <nav className={styles.lead} aria-labelledby="fictional-cases">
                  <Box component="h3" id="fictional-cases" sx={{ pt: 1, pb: 0.5 }}>
                    {fr ? 'S’exercer sur un cas fictif' : 'Practise on a fictional case'}
                  </Box>
                  <Box sx={{ pb: 1.5, fontSize: 14, color: 'text.secondary' }}>
                    {fr
                      ? 'Quatre exercices tirés des recommandations de la HAS'
                      : 'Four exercises based on HAS guidance'}
                  </Box>
                  <div className={styles.panel}>
                    {fictionalCases.map((item) => (
                      <Link key={item.entry} className={styles.row} to={item.path}>
                        <span>{item[lang]}</span>
                        <Next />
                      </Link>
                    ))}
                  </div>
                </nav>
              </>
            ) : (
              <>
                <div className={styles.lead}>{graphCard}</div>
                {needLinks}
                {consult}
              </>
            )}
          </div>
          <div>
            <div className={styles.sectionTitle}>
              <h2 tabIndex={-1} ref={themes}>
                {x.subjects}
              </h2>
            </div>
            {subjectLinks}
          </div>
        </div>
      </>,
    );

  if ((graph && physician) || (care && !physician))
    return frame(
      <>
        {trail}
        <Link className={styles.row} to={discoveryPath(care, { goal, first })}>
          {graph ? x.graphOnly : x.doctorOnly}
          <Next />
        </Link>
      </>,
    );
  if (care)
    return frame(
      <>
        {trail}
        <Suspense
          fallback={
            <Box role="status">{fr ? 'Chargement des documents…' : 'Loading documents…'}</Box>
          }
        >
          <ClinicalDocuments lang={lang} />
        </Suspense>
        <details className={styles.advanced}>
          <summary>
            {fr
              ? 'Passages du graphe et exercices sur cas fictifs'
              : 'Graph passages and fictional case exercises'}
          </summary>
          {guidance}
        </details>
      </>,
    );
  if (!area)
    return frame(
      <>
        {trail}
        <div className={styles.sectionTitle}>
          <h3>{graph ? x.graphTopics : x.chooseSubject}</h3>
        </div>
        {subjectLinks}
        {graph && graphExample}
      </>,
    );
  if (
    physician &&
    (route?.id === exerciseId ||
      (area === 'fibromyalgia' && goal === 'treatments' && facet === 'exercise'))
  )
    return frame(practice(exerciseId, list(results)));
  if (physician && !goal && !route)
    return frame(
      practice(
        '',
        <>
          {careCard}
          <details className={styles.advanced}>
            <summary>{fr ? 'Approfondir avec les études' : 'Explore the studies'}</summary>
            {needLinks}
            <Link className={styles.all} to={discoveryPath(true, { area, goal: 'all' })}>
              {x.allInTopic}
              <Arrow />
            </Link>
          </details>
        </>,
      ),
    );
  if (!goal && !route && results.length > 1)
    return frame(
      <>
        {trail}
        <div className={styles.columns}>
          <div>
            <div className={styles.sectionTitle}>
              <h3>{x.needs}</h3>
            </div>
            {needLinks}
            <Link className={styles.all} to={discoveryPath(physician, { area, goal: 'all' })}>
              {x.allInTopic}
              <Arrow />
            </Link>
          </div>
          <div>
            {questions.length > 0 && (
              <>
                <div className={styles.sectionTitle}>
                  <h3>{x.highlights}</h3>
                </div>
                <div className={styles.panel}>
                  {questions.map((q) => (
                    <Link
                      className={styles.row}
                      key={q.id}
                      to={discoveryPath(physician, { area, facet: q.id })}
                    >
                      <span>{q[lang]}</span>
                      <Next />
                    </Link>
                  ))}
                </div>
              </>
            )}
            {consult}
            {shortcut}
          </div>
        </div>
      </>,
    );
  return frame(
    <>
      {physician && practice('')}
      {trail}
      <div className={styles.sectionTitle}>
        <h3>
          {grouping
            ? x.refine
            : physician
              ? fr
                ? 'Ce que les études ont mesuré'
                : 'What the studies measured'
              : x.results}
        </h3>
      </div>
      {grouping ? (
        <div className={styles.panel}>
          {[...facets]
            .sort((a, b) => b[1] - a[1])
            .map(([id, size]) => (
              <Link
                key={id}
                className={styles.row}
                to={discoveryPath(physician, { area, goal, first, facet: id })}
              >
                <span>{facetLabels[id][lang]}</span>
                <small>{x.count(size)}</small>
                <Next />
              </Link>
            ))}
          <Link
            className={styles.row}
            to={discoveryPath(physician, { area, goal, first, facet: 'all' })}
          >
            <span>{x.all}</span>
            <small>{x.count(results.length)}</small>
            <Arrow />
          </Link>
        </div>
      ) : (
        list(results)
      )}
      {shortcut}
    </>,
  );
}
