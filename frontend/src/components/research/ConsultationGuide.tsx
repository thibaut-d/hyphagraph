import { Favorite } from '../notebook/Favorite';
import { Link } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Assignment from '@mui/icons-material/AssignmentOutlined';
import { areas, discoveryPath, type Language } from './discovery';
import { ConsultationSources } from './ConsultationSources';
import { ClinicalList, ClinicalReturn } from './ClinicalList';
import { useClinicalTitle } from './useClinicalTitle';
import readings from './consultationReadings.json';
import styles from './DiscoveryGuide.module.css';

type Props = { lang: Language; physician: boolean; area?: string };
const steps = [
  { key: 'assessment', fr: 'Faire le point en consultation', en: 'Assess the situation' },
  { key: 'referral', fr: 'Demander un avis ou orienter', en: 'Refer or seek specialist advice' },
  { key: 'follow-up', fr: 'Suivre l’évolution', en: 'Monitor change over time' },
];

function consultationPath(physician: boolean, area?: string, facet?: string) {
  return discoveryPath(physician, { goal: 'consultation', area, facet });
}
function label(lang: Language, physician: boolean) {
  if (physician) return lang === 'fr' ? 'Repères documentaires pour le médecin' : 'Clinical references for physicians';
  return lang === 'fr' ? 'Explorer les questions de consultation' : 'Explore clinical questions';
}

export function ConsultationLink({ lang, physician, area }: Props) {
  if (area && !readings.some((item) => item.area === area)) return null;
  return (
    <Link to={consultationPath(physician, area)} className={styles.guideLink}>
      <Assignment />
      <span>
        <strong>{label(lang, physician)}</strong>
        <small>
          {lang === 'fr'
            ? 'Évaluation, orientation et suivi'
            : 'Assessment, referral and follow-up'}
        </small>
      </span>
      <Next />
    </Link>
  );
}

export function ConsultationGuide({ lang, physician, area, facet }: { facet: string } & Props) {
  const fr = lang === 'fr';
  const start = discoveryPath(physician);
  const items = readings.filter((item) => !area || item.area === area);
  const card = items.find((item) => item.id === facet);
  const titleRef = useClinicalTitle(physician ? card?.id : undefined);
  const step = steps.find((s) => s.key === facet);
  const selection = items.filter((item) => !step || item.need === step.key);
  const heading = label(lang, physician);
  const bad =
    (area && !Object.prototype.hasOwnProperty.call(areas, area)) ||
    !selection.length ||
    (facet && !step && !card);
  if (bad)
    return (
      <div role="status" className={styles.card}>
        {fr ? 'Cette sélection est indisponible.' : 'This selection is unavailable.'}{' '}
        <Link to={start}>{fr ? 'Accueil' : 'Home'}</Link>
      </div>
    );
  const trail = card && !area ? steps.find((s) => s.key === card.need) : undefined;
  return (
    <>
      <div className={styles.heading}>
        <nav className={styles.crumbs} aria-label={fr ? 'Mon parcours' : 'My selection'}>
          <span>
            <Link to={start}>{fr ? 'Accueil' : 'Home'}</Link>
            <Next fontSize="small" />
          </span>
          {area && (
            <span>
              <Link to={discoveryPath(physician, { area })}>{areas[area][lang]}</Link>
              <Next fontSize="small" />
            </span>
          )}
          {facet && (
            <span>
              <Link to={consultationPath(physician, area)}>{heading}</Link>
              <Next fontSize="small" />
            </span>
          )}
          {trail && (
            <span>
              <Link to={consultationPath(physician, undefined, trail.key)}>{trail[lang]}</Link>
              <Next fontSize="small" />
            </span>
          )}
        </nav>
        {card && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {physician && <ClinicalReturn lang={lang} />}
            <Favorite
              compact
              kind="consultation"
              id={card.id}
              title={card.question[lang]}
              version={card.sources.map((s) => s.relation_revision_id).join(':')}
            />
          </div>
        )}
        <div className={styles.current}>
          <h2 ref={titleRef} tabIndex={card ? -1 : undefined} data-consultation-title={card?.id}>
            {card?.question[lang] ?? step?.[lang] ?? heading}
          </h2>
        </div>
      </div>
      {card ? (
        <Box className={styles.card} sx={{ '& p': { mb: 1.5 } }} data-consultation={card.id}>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            {fr
              ? 'Lecture documentaire par IA, sans validation clinique'
              : 'AI-assisted document review, no clinical validation'}{' '}
            · {card.sources[0].issuer}
          </Typography>
          <Typography>{card.answer[lang]}</Typography>
          <Typography sx={{ borderLeft: '3px solid', borderColor: 'warning.main', pl: 1.5 }}>
            <strong>{fr ? 'Portée et limites' : 'Scope and limits'}</strong> · {card.limits[lang]}
          </Typography>
          <ConsultationSources sources={card.sources} lang={lang} />
        </Box>
      ) : (
        <>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {fr
              ? 'Chaque question renvoie aux passages des guides, formulaires ou fiches d’information qui la documentent.'
              : 'Each question links to the relevant guidance, form or information sheet.'}
          </Typography>
          {physician && (area || step) ? (
            <ClinicalList lang={lang} items={selection} area={area} />
          ) : (
            <div className={styles.panel}>
              {area || step
                ? selection.map((item) => (
                    <Link
                      className={styles.row}
                      to={consultationPath(physician, area, item.id)}
                      key={item.id}
                    >
                      <span>{item.question[lang]}</span>
                      <Next />
                    </Link>
                  ))
                : steps.map((s) => (
                    <Link
                      className={styles.row}
                      to={consultationPath(physician, undefined, s.key)}
                      key={s.key}
                    >
                      <span>{s[lang]}</span>
                      <small>{items.filter((i) => i.need === s.key).length} questions</small>
                      <Next />
                    </Link>
                  ))}
            </div>
          )}
          {area && (
            <Link className={styles.all} to={consultationPath(physician)}>
              {fr ? 'Tous les repères de consultation' : 'All consultation resources'}
              <Next />
            </Link>
          )}
        </>
      )}
    </>
  );
}

export function ConsultationMatches({
  term,
  lang,
  physician,
  onChoose,
}: Props & { term: string; onChoose?: () => void }) {
  const norm = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  if (term.length < 3) return null;
  const parts = norm(term).split(/\s+/);
  const matches = readings.filter((item) => {
    // The FiRST questionnaire is distinct from the English word “first”.
    if (norm(term) === 'first')
      return [item.answer.fr, item.answer.en].some((text) => text.includes('FiRST'));
    const text = norm(
      [item.question.fr, item.question.en, item.answer[lang], item.sources[0].issuer].join(' '),
    );
    return parts.every((p) => text.includes(p));
  });
  if (!matches.length) return null;
  return (
    <div>
      <Typography variant="h6" component="h2">
        {lang === 'fr' ? 'Questions de consultation' : 'Clinical questions'}
      </Typography>
      {matches.map((item) => (
        <Box
          component={Link}
          sx={{ display: 'block', py: 1.4, color: 'primary.main', minHeight: 44 }}
          key={item.id}
          onClick={onChoose}
          to={consultationPath(physician, undefined, item.id)}
        >
          {item.question[lang]}
        </Box>
      ))}
    </div>
  );
}
