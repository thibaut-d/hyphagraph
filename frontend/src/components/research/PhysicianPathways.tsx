import { Box, Button, Divider, Link, Stack, Typography } from '@mui/material';
import Diagnose from '@mui/icons-material/ManageSearchRounded';
import Treat from '@mui/icons-material/HealingRounded';
import Refer from '@mui/icons-material/AltRouteRounded';
import Follow from '@mui/icons-material/EventRepeatRounded';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { listPhysicianExamples } from '../../api/physicianExamples';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { PublishedCards } from './PublishedCards';

const icons = { diagnosis: Diagnose, treatment: Treat, referral: Refer, followup: Follow };

export function PhysicianPathways() {
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const request = useAsyncResource({ deps: [], load: listPhysicianExamples });
  if (!request.data) return <ReadingState request={request} />;

  const cards = request.data;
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
      <Box
        component="nav"
        aria-label={t('care.navigation')}
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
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
      {card && <PublishedCards key={card.entry} entry={card.entry} selected={published} />}
      {published !== null ? (
        !card && <Typography role="status">{t('publication.unavailable')}</Typography>
      ) : card && branch && current ? (
        <SectionCard title={card.question[lang]}>
          <Stack gap={1.5}>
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
            {branch.sources.map((source) => (
              <Link
                key={source.url}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{ textWrap: 'balance' }}
              >
                {t('care.source')} · HAS {source.edition} · {source.locator}
              </Link>
            ))}
            {branch.form_url && (
              <Link href={branch.form_url} target="_blank" rel="noopener noreferrer">
                {t('care.form')}
              </Link>
            )}
            {branch.studies && (
              <Link component={RouterLink} to={link(branch.studies)}>
                {t('care.studies')}
              </Link>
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
                {card.entry === 'referral' && (
                  <Typography variant="body2">{t('care.exclusivity')}</Typography>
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
