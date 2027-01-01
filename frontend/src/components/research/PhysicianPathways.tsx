import { useEffect, useRef } from 'react';
import { Box, Button, Divider, Link, Stack, Typography } from '@mui/material';
import Diagnose from '@mui/icons-material/ManageSearchRounded';
import Treat from '@mui/icons-material/HealingRounded';
import Refer from '@mui/icons-material/AltRouteRounded';
import Follow from '@mui/icons-material/EventRepeatRounded';
import { Link as RouterLink, useNavigationType, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { listPhysicianExamples, type PhysicianExample } from '../../api/physicianExamples';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { PublishedCards } from './PublishedCards';
import { matchingExercises } from './physicianDiscovery';

const icons = { diagnosis: Diagnose, treatment: Treat, referral: Refer, followup: Follow };

type Choice = PhysicianExample['branches'][number];

export function ExampleSources({
  sources,
  lang,
}: {
  sources: Choice['sources'];
  lang: 'fr' | 'en';
}) {
  const { t } = useTranslation();
  return (
    <Stack gap={0.75}>
      {sources.map((source) => (
        <Link key={source.locator} href={source.url} target="_blank" rel="noopener noreferrer">
          {source.supports?.[lang] ?? t('care.source')} · HAS {source.edition} · {source.locator}
        </Link>
      ))}
    </Stack>
  );
}

function ReferralReplay({
  replay,
  answer,
}: {
  replay: NonNullable<PhysicianExample['replay']>;
  answer: string;
}) {
  const { t } = useTranslation();
  return (
    <Stack spacing={1.25} sx={{ borderLeft: 3, borderColor: 'divider', pl: 2 }}>
      <Typography variant="subtitle2">{t('care.replay', { model: replay.model })}</Typography>
      <Typography variant="body2">{t('care.proposal')}</Typography>
      <Typography variant="body2" component="code">
        exclusivity_anchor_id = {replay.exclusivity_anchor_id}
      </Typography>
      <Typography variant="body2">
        <strong>{t('care.hold')}</strong> {t('care.exclusivity')}
      </Typography>
      <Box>
        <Typography variant="subtitle2">{t('care.correction')}</Typography>
        <Typography variant="body2">{answer}</Typography>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {t('care.output')} · SHA-256 · {replay.output_sha256}
      </Typography>
    </Stack>
  );
}

export function PhysicianPathways({ query = '' }: { query?: string }) {
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const request = useAsyncResource({ deps: [], load: listPhysicianExamples });
  const pathways = useRef<HTMLElement>(null);
  const ready = !!request.data;
  // A link further down the home page opens a card above it. Start from the top, where
  // the AI notice is, but let the browser handle reload, Back and Forward.
  const navigation = useNavigationType();
  const arrived = useRef(params.has('care') && navigation !== 'POP');
  useEffect(() => {
    if (!ready || !arrived.current || !pathways.current) return;
    arrived.current = false;
    pathways.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [ready]);
  if (!request.data) return <ReadingState request={request} />;

  const cards = matchingExercises(query, request.data);
  const published = params.get('published');
  const card = cards.find((item) => item.entry === params.get('care'));
  const branch = params.has('option')
    ? card?.branches.find((item) => item.id === params.get('option'))
    : card?.branches[0];
  const current = !params.has('edition') || params.get('edition') === card?.revision;
  function link(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete('published');
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    return '?' + next;
  }

  return (
    <Stack gap={2}>
      {!cards.length && <Typography>{t('physicianFind.noExercise')}</Typography>}
      <Box
        component="nav"
        ref={pathways}
        tabIndex={-1}
        aria-label={t('care.navigation')}
        sx={{
          outline: 'none',
          display: 'grid',
          gridTemplateColumns: {
            xs: cards.length === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
          },
          gap: 1.25,
        }}
      >
        {cards.map((item) => {
          const Icon = icons[item.entry];
          const active = item === card && current && !!branch;
          return (
            <Button
              key={item.entry}
              component={RouterLink}
              to={link({ care: item.entry, option: item.branches[0].id, edition: item.revision })}
              aria-current={active ? 'page' : undefined}
              variant={active ? 'contained' : 'outlined'}
              sx={{
                flexDirection: 'column',
                gap: 0.75,
                alignItems: 'start',
                justifyContent: 'start',
                p: { xs: 1.25, sm: 2 },
                textAlign: 'left',
                textTransform: 'none',
                ...(!active && { bgcolor: 'background.paper', borderColor: 'divider' }),
              }}
            >
              <Icon />
              <Typography component="span" fontWeight={700}>
                {t('care.' + item.entry)}
              </Typography>
              {!card && (
                <Typography component="span" variant="body2" color="text.secondary">
                  {item.question[lang]}
                </Typography>
              )}
            </Button>
          );
        })}
      </Box>
      {!card && (
        <Link component={RouterLink} to="/about/physician" sx={{ alignSelf: 'start' }}>
          {t('care.guide')}
        </Link>
      )}
      {card && <PublishedCards key={card.entry} entry={card.entry} selected={published} />}
      {published !== null ? (
        !card && <Typography role="status">{t('publication.unavailable')}</Typography>
      ) : card && branch && current ? (
        <SectionCard title={card.question[lang]}>
          <Stack gap={1.5}>
            <Typography variant="subtitle2" color="text.secondary">
              {t('physicianFind.cases')}
            </Typography>
            <Typography>{card.context[lang]}</Typography>
            <Stack
              direction="row"
              gap={1}
              flexWrap="wrap"
              role="group"
              aria-label={card.question[lang]}
            >
              {card.branches.map((choice) => (
                <Button
                  component={RouterLink}
                  key={choice.id}
                  to={link({ care: card.entry, edition: card.revision, option: choice.id })}
                  aria-current={choice === branch ? 'step' : undefined}
                  variant={choice === branch ? 'contained' : 'outlined'}
                  sx={{ minHeight: 44 }}
                >
                  {choice.label[lang]}
                </Button>
              ))}
            </Stack>
            <Box
              aria-live="polite"
              aria-atomic="true"
              sx={{ bgcolor: 'action.hover', borderRadius: 2, p: 2 }}
            >
              {branch.score !== null && (
                <Typography fontWeight={700} color="primary">
                  FiRST · {branch.score}/6
                </Typography>
              )}
              <Typography>{branch.answer[lang]}</Typography>
            </Box>
            <ExampleSources sources={branch.sources} lang={lang} />
            {branch.form_url && (
              <Link href={branch.form_url} target="_blank" rel="noopener noreferrer">
                {t('care.form')}
              </Link>
            )}
            {branch.studies && (
              <Link
                component={RouterLink}
                to={link({ topic: branch.studies.topic, context: branch.studies.context })}
              >
                {t('care.studies')}
              </Link>
            )}
            {(card.entry === 'treatment' || card.entry === 'followup') && (
              <Box
                component="details"
                key={card.entry + '-compare'}
                sx={{ '& summary': { cursor: 'pointer', fontWeight: 700, py: 1 } }}
              >
                <summary>
                  {t(card.entry === 'treatment' ? 'care.compareOptions' : 'care.compareVisits')}
                </summary>
                <Stack gap={1.5} divider={<Divider />}>
                  {card.branches
                    .filter((other) => other !== branch)
                    .map((other) => (
                      <Stack key={other.id} gap={0.75}>
                        <Typography variant="subtitle2">{other.label[lang]}</Typography>
                        <Typography>{other.answer[lang]}</Typography>
                        <ExampleSources sources={other.sources} lang={lang} />
                      </Stack>
                    ))}
                </Stack>
              </Box>
            )}
            <Divider />
            <Box
              component="details"
              key={card.entry}
              sx={{ '& summary': { cursor: 'pointer', fontWeight: 700, py: 1 } }}
            >
              <summary>{t('care.construction')}</summary>
              <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
                <Typography variant="body2">{t('care.method')}</Typography>
                {card.entry === 'referral' && card.replay && (
                  <ReferralReplay replay={card.replay} answer={branch.answer[lang]} />
                )}
                <Typography variant="body2">
                  {t('care.revision')} · {card.revision}
                </Typography>
                {[...new Set(branch.sources.map((s) => s.document_sha256))].map((digest) => (
                  <Typography key={digest} variant="body2">
                    HAS · SHA-256 · {digest}
                  </Typography>
                ))}
              </Stack>
            </Box>
          </Stack>
        </SectionCard>
      ) : (
        params.has('care') && <Typography role="status">{t('care.stale')}</Typography>
      )}
    </Stack>
  );
}
