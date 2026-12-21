import { Box, Button, Divider, ListItemButton, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import Merge from '@mui/icons-material/CallMergeRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import { useCopy } from './useCopy';
import type { Card } from './cardImpact';
import type { VersionBook } from './cardVersions';
import { format } from './evidence';
import { jinArticle, jinFigures, reassessmentState } from './reassessment';

export function Paper({ book, brief = false }: { book: VersionBook; brief?: boolean }) {
  const { t } = useCopy();
  const { paper, findings } = reassessmentState(book);
  return (
    <>
      <Stack gap={0.65}>
        <Typography fontSize={22} lineHeight={1.3} fontWeight={700}>
          {t('rpName')}
        </Typography>
        <Typography fontWeight={700} color="primary">
          {t('rpCitation')} · {paper.source.publication?.issuer}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {paper.source.publication?.title}
        </Typography>
      </Stack>
      <Stack gap={0.75}>
        <Typography fontWeight={700}>{t('rpTrials')}</Typography>
        <Typography>{t('rpPopulation')}</Typography>
        <Stack direction="row" flexWrap="wrap" gap={1.5}>
          <Button
            sx={{ pl: 0, pr: 1 }}
            href={paper.source.url!}
            target="_blank"
            rel="noopener noreferrer"
            endIcon={<Open />}
          >
            {t('rpAbstract')}
          </Button>
          <Button
            sx={{ pl: 0, pr: 1 }}
            href={jinArticle}
            target="_blank"
            rel="noopener noreferrer"
            endIcon={<Open />}
          >
            {t('rpFull')}
          </Button>
        </Stack>
      </Stack>
      {!brief && (
        <>
          <Divider />
          <Stack gap={1.5}>
            <Typography fontSize={18} fontWeight={700}>
              {t('rpMatch')}
            </Typography>
            {findings.map(({ id }) => (
              <Stack key={id} direction="row" gap={1.25}>
                <Article color="primary" sx={{ mt: 0.25 }} />
                <Stack gap={0.3}>
                  <Typography fontWeight={700}>
                    {t('rt_' + id)} · Fig. {jinFigures[id].map((r) => r.figure).join(' / ')}
                  </Typography>
                  <Typography>{t('rpFinding_' + id)}</Typography>
                </Stack>
              </Stack>
            ))}
            <Typography variant="body2" color="text.secondary">
              {t('rpScope')}
            </Typography>
          </Stack>
        </>
      )}
    </>
  );
}

export function CardRoutes({ book, inspect }: { book: VersionBook; inspect: (id: Card) => void }) {
  const { t } = useCopy();
  const { direct, downstream, findings } = reassessmentState(book);
  return (
    <>
      <Stack gap={0.75}>
        <Typography fontSize={22} fontWeight={700}>
          {t('rpImpactLead', { count: direct.length + downstream.length })}
        </Typography>
        <Typography>{t('rpMatchWhy')}</Typography>
      </Stack>
      <Stack gap={0.75}>
        <Typography color="primary" fontWeight={700} variant="body2">
          {t('rpDirect')}
        </Typography>
        <Stack divider={<Divider />}>
          {findings.map(({ id }) => (
            <ListItemButton key={id} sx={{ px: 0, py: 1.55, gap: 1 }} onClick={() => inspect(id)}>
              <Stack gap={0.5} flex={1}>
                <Typography fontWeight={700} fontSize={18} lineHeight={1.35}>
                  {t('ciTitle_' + id)}
                </Typography>
                <Typography>{t('rpWhy_' + id)}</Typography>
                <Typography color="text.secondary" variant="body2">
                  {t('rpCitation')} · Fig. {jinFigures[id].map((r) => r.figure).join(' / ')}
                </Typography>
              </Stack>
              <Next color="primary" />
            </ListItemButton>
          ))}
        </Stack>
      </Stack>
      {downstream.map((card) => (
        <Stack key={card.id} gap={0.6} bgcolor="background.default" p={1.75} borderRadius={2}>
          <Stack direction="row" alignItems="center" gap={0.8} color="primary.main">
            <Merge fontSize="small" />
            <Typography variant="body2" fontWeight={700}>
              {t('rt_' + card.id)}
            </Typography>
          </Stack>
          <Typography fontSize={18} fontWeight={700}>
            {t('rpSummary')}
          </Typography>
          <Typography>{t('rpInherits')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {card.inputs.map((id) => t('rt_' + id)).join(' + ')}
          </Typography>
        </Stack>
      ))}
      <Box component="details">
        <summary>{t('rpOut')}</summary>
        <Stack gap={1.5}>
          {book.boundaries.map((item) => (
            <Stack key={item.id} gap={0.4}>
              <Typography fontWeight={700}>
                {t('ciBoundary_' + item.id)} · {item.reference}
              </Typography>
              <Typography>{t('ciStop_' + item.id)}</Typography>
            </Stack>
          ))}
          <Typography variant="body2" color="text.secondary">
            {t('ciOutsideWhy')}
          </Typography>
        </Stack>
      </Box>
    </>
  );
}

export function OutcomeEvidence({ book, id }: { book: VersionBook; id: Card }) {
  const { t, lang } = useCopy();
  const { paper } = reassessmentState(book);
  const number = (n: number) => format(n, lang);
  const fragment =
    id === 'pain'
      ? 'For pain, a meta-analysis of sixteen'
      : 'Results related to fatigue were reported';
  return (
    <>
      <Stack gap={0.5}>
        <Typography variant="body2" color="text.secondary" fontWeight={700}>
          {t('rpCurrent')}
        </Typography>
        <Typography>{id === 'pain' ? book.baseline.effect : t('ciText_fatigue')}</Typography>
      </Stack>
      <Stack gap={0.7} sx={{ borderLeft: 3, borderColor: 'warning.main', pl: 1.5 }}>
        <Typography color="warning.main" fontWeight={700}>
          {t('rpDiscrepancy')}
        </Typography>
        <Typography>
          {id === 'pain' ? t('rpPain') : t(paper.fatigue.summary) + ' ' + t('rpFatigue')}
        </Typography>
      </Stack>
      <Divider />
      <Stack gap={1.4}>
        <Typography fontSize={18} fontWeight={700}>
          {t('rpEvidence')}
        </Typography>
        {jinFigures[id].map((row) => (
          <Stack gap={0.25} key={row.figure}>
            <Typography fontWeight={700}>
              {t(row.short ? 'rpShort' : 'rpLong')} · Fig. {row.figure}
            </Typography>
            <Typography color="text.secondary" variant="body2">
              {t('rpSample', { trials: row.trials, n: row.n })}
            </Typography>
            <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {number(row.value)} · {t('cvCI')} [{number(row.lower)} {t('cvTo')} {number(row.upper)}
              ]
            </Typography>
          </Stack>
        ))}
        <Typography variant="body2" color="text.secondary">
          {t('rpMetric')}
        </Typography>
        <Stack direction="row" gap={1.5} flexWrap="wrap">
          <Button
            href={paper.source.url!}
            sx={{ pl: 0, pr: 1 }}
            target="_blank"
            rel="noopener noreferrer"
            endIcon={<Open />}
          >
            {t('rpAbstract')}
          </Button>
          <Button
            href={jinArticle + '#:~:text=' + encodeURIComponent(fragment)}
            sx={{ pl: 0, pr: 1 }}
            target="_blank"
            rel="noopener noreferrer"
            endIcon={<Open />}
          >
            {t('rpFull')}
          </Button>
        </Stack>
      </Stack>
    </>
  );
}
