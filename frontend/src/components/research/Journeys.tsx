import { Favorite } from '../notebook/Favorite';
import { Button, Divider, Link, ListItemButton, Stack, Tab, Tabs, Typography } from '@mui/material';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Edit from '@mui/icons-material/EditNoteRounded';
import Review from '@mui/icons-material/FactCheckOutlined';
import Next from '@mui/icons-material/ChevronRightRounded';
import { SectionCard } from '../ui';
import type { ClaimInference, InferenceRead } from '../../types/inference';
import { originalPassage } from './readingTrail';
import { physicianSelection } from './physicianLinks';
import { clinicalListOrigin, discoverySelection, publicReadingParams } from './discoveryLinks';
import { ReadingNotice } from './ReadingNotice';
import { listPhysicianExamples, listTopicCards } from '../../api/physicianExamples';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';
import { CardLinks } from './PublishedCards';
import { ExampleSources } from './PhysicianPathways';
import { StudyPanel } from './StudyPanel';
import { IndexedGuidance } from './IndexedGuidance';
import type { StudyReading } from './studyReading';
import { physicianNeed } from './physicianDiscovery';
import { areas, readingDestination, tagged } from './discovery';
import { clinicalPathFromOverview, studyPracticeLink } from './practiceNav';

export function ReadingModes({ selection }: { selection?: StudyReading }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { hash, state } = useLocation();
  return (
    <Tabs
      variant="fullWidth"
      sx={{ maxWidth: 460, width: '100%' }}
      aria-label={t('journeys.reading')}
      value={params.get('mode') === 'physician' ? 'physician' : 'research'}
      onChange={(_, mode) => {
        if (mode === 'physician' && !hash) {
          const clinicalPath = clinicalPathFromOverview(params);
          if (clinicalPath) return navigate(clinicalPath);
        }
        const next = publicReadingParams(params);
        if (
          !next.has('topic') &&
          next.get('goal') === (mode === 'physician' ? 'graph' : 'guidance')
        ) {
          next.delete('goal');
          next.delete('first');
        }
        if (mode === 'physician') next.set('mode', mode);
        else {
          next.delete('mode');
          if (!next.has('topic') && next.get('goal') === 'practice') {
            next.delete('goal');
            next.delete('facet');
            next.delete('first');
          }
          if (
            selection &&
            !selection.stale &&
            selection.focus < 0 &&
            !['view', 'node', 'nodeRole', 'groupPage'].some((key) => params.has(key))
          ) {
            next.set('view', 'question');
          }
        }
        navigate(
          { search: readingDestination(next).toString(), hash },
          { state: clinicalListOrigin(mode === 'physician' ? next : params, state) },
        );
      }}
    >
      <Tab value="physician" label={t('journeys.physician')} />
      <Tab value="research" label={t('journeys.research')} />
    </Tabs>
  );
}

export function EditorialLinks() {
  const { t } = useTranslation();
  return (
    <Stack
      component="nav"
      aria-label={t('journeys.contribute')}
      direction="row"
      gap={1}
      flexWrap="wrap"
    >
      <Button component={RouterLink} startIcon={<Edit />} to="/?prepare=">
        {t('journeys.prepare')}
      </Button>
      <Button component={RouterLink} startIcon={<Review />} to="/?review=">
        {t('journeys.review')}
      </Button>
    </Stack>
  );
}

export function Physician({
  selection = null,
  slug,
  title,
  reading,
  claims,
}: {
  selection?: StudyReading;
  slug: string;
  title: string;
  reading: InferenceRead;
  claims: ClaimInference[];
}) {
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const context = params.get('context');
  const need = physicianNeed(slug, context);
  const examples = useAsyncResource({ deps: [], load: listPhysicianExamples });
  const publications = useAsyncResource({
    deps: [reading.entity_id],
    load: () => listTopicCards(reading.entity_id),
  });
  const relations = new Set(claims.flatMap((claim) => claim.relation_ids));
  const cards =
    publications.data?.filter(
      (card) =>
        card.topic === reading.entity_id &&
        (!context ||
          (card.evidence.length > 0 && card.evidence.every((e) => relations.has(e.relation)))),
    ) ?? [];
  const related = (examples.data ?? []).flatMap((card) =>
    card.branches.flatMap((branch) => {
      const pair = branch.studies;
      if (!pair) return [];
      const other = pair.topic === slug ? pair.context : pair.context === slug ? pair.topic : null;
      if (!other || (context && other !== context)) return [];
      const query = new URLSearchParams({
        mode: 'physician',
        topic: slug,
        context: other,
        care: card.entry,
        edition: card.revision,
        option: branch.id,
        ...discoverySelection(params),
        ...(params.has('q') ? { q: params.get('q')! } : {}),
      });
      return [{ card, branch, pair, href: '/?' + query }];
    }),
  );
  const pinned = related.filter(
    ({ card, branch }) =>
      (!params.has('edition') || params.get('edition') === card.revision) &&
      (!params.has('option') || params.get('option') === branch.id) &&
      (!params.has('care') || params.get('care') === card.entry),
  );
  const stale = context && related.length > 0 && !pinned.length;
  const example = context && pinned.length === 1 ? pinned[0] : null;
  const rows = new Map(
    Object.values(reading.relations_by_kind)
      .flat()
      .map((r) => [r.id, r]),
  );
  const located = claims.flatMap((claim) =>
    claim.relation_ids.flatMap((id) => {
      const row = rows.get(id);
      const passage = row && originalPassage(row);
      return passage ? [{ claim: claim.claim_id, id, passage }] : [];
    }),
  );
  const research = publicReadingParams(params);
  research.delete('mode');
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const studyArea =
    selection && !selection.stale ? areas[tagged(selection.study).area][lang] : null;
  const practice =
    selection && !selection.stale ? studyPracticeLink(selection.study.slug, lang) : null;
  return (
    <>
      <ReadingNotice example={!!example || !!(selection && !selection.stale)} />
      <Typography
        variant="h4"
        component="h1"
        sx={{ fontSize: { xs: 21, sm: 30 }, textWrap: 'balance' }}
      >
        {example
          ? example.pair.question[lang]
          : need
            ? t('physicianNeeds.' + need)
            : (studyArea ?? title)}
      </Typography>
      {!selection && (
        <Favorite kind="topic" id={slug + ':' + (params.get('context') ?? '')} title={title} />
      )}
      <ReadingModes selection={selection} />
      {practice && (
        <Link
          component={RouterLink}
          to={practice.to}
          sx={{ py: 1.25, minHeight: 44, fontWeight: 600 }}
        >
          {practice.label}
        </Link>
      )}
      <StudyPanel selection={selection} physician />
      <IndexedGuidance reading={reading} claims={claims} slug={slug} />
      <ReadingState request={publications} />
      <CardLinks cards={cards} />
      <ReadingState request={examples} />
      {examples.data && (!selection || related.length > 0) && (
        <SectionCard title={selection ? t('study.guidance') : undefined}>
          <Stack gap={1.5}>
            {example ? (
              <>
                <Typography>{example.card.context[lang]}</Typography>
                <Typography fontWeight={700}>{example.branch.answer[lang]}</Typography>
                <ExampleSources sources={example.branch.sources} lang={lang} />
                <Link href={example.pair.background_url} target="_blank" rel="noopener noreferrer">
                  {t('journeys.readHAS')}
                </Link>
              </>
            ) : (
              <>
                {!selection && (stale || related.length === 0) && (
                  <Typography fontWeight={700}>
                    {t(stale ? 'care.stale' : 'journeys.unavailable')}
                  </Typography>
                )}
                {related.map(({ pair, href }) => (
                  <Link key={href} component={RouterLink} to={href}>
                    {pair.question[lang]}
                  </Link>
                ))}
              </>
            )}
          </Stack>
        </SectionCard>
      )}
      {!!located.length && (
        <SectionCard title={t('journeys.studies')} subtitle={t('journeys.studiesHint')}>
          <Stack divider={<Divider />}>
            {located.map(({ id, passage, claim }) => {
              const next = new URLSearchParams({
                ...physicianSelection(params),
                ...discoverySelection(params),
                ...(params.has('q') ? { q: params.get('q')! } : {}),
                topic: slug,
                claim,
                relation: id,
                ...(context ? { context } : {}),
              });
              return (
                <Stack key={id} py={1.5}>
                  <ListItemButton
                    component={RouterLink}
                    to={'/?' + next}
                    sx={{ gap: 1, px: 0, py: 0.75 }}
                  >
                    <Stack gap={0.75}>
                      {passage.assessment === 'conflict' && (
                        <Typography color="warning.main" fontWeight={700}>
                          {t('passage.conflict')}
                        </Typography>
                      )}
                      <Typography sx={{ lineHeight: 1.6 }}>{passage.note[lang]}</Typography>
                    </Stack>
                    <Next color="primary" />
                  </ListItemButton>
                  <details>
                    <summary style={{ cursor: 'pointer', paddingBlock: 10 }}>
                      {t('passage.original')} · {passage.locator}
                    </summary>
                    <Typography
                      component="blockquote"
                      lang="en"
                      sx={{ m: 0, p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}
                    >
                      {passage.excerpt}
                    </Typography>
                    <Button href={passage.url} target="_blank" rel="noopener noreferrer">
                      {t('passage.open')}
                    </Button>
                  </details>
                </Stack>
              );
            })}
          </Stack>
        </SectionCard>
      )}
      {!selection && !example && !cards.length && !located.length && (
        <Typography color="text.secondary">{t('physicianFind.next')}</Typography>
      )}
      <Button component={RouterLink} variant="outlined" to={'/?' + research}>
        {t(!selection && !example ? 'physicianFind.graph' : 'journeys.explore')}
      </Button>
      {!selection && !example && (
        <Link component={RouterLink} to="/about/physician">
          {t('care.guide')}
        </Link>
      )}
    </>
  );
}
