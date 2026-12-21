import type { ReactNode } from 'react';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import { SectionCard, StatusBadge } from '../components/ui';
import { activeBranches, evidenceFor, type Estimate } from './model';
import type { ReadingProps } from './Reading';
import { useCopy } from './useCopy';
import { format, sharedAxis } from './evidence';
import { ReviewResults } from './ReviewResults';

import { EstimateText, Sample } from './Estimate';

function Interval({ estimate: e, extent }: { estimate: Estimate; extent: number }) {
  const { lang } = useCopy();
  const x = (n: number) => 50 + (48 * n) / extent + '%';
  return (
    <Box aria-hidden sx={{ pt: 0.5 }}>
      <Box sx={{ position: 'relative', height: 44, mx: 1.75 }}>
        <Box
          sx={{
            position: 'absolute',
            top: 21,
            left: '2%',
            width: '96%',
            borderTop: 1,
            borderColor: 'divider',
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            height: 40,
            left: '50%',
            borderLeft: '2px dashed',
            borderColor: 'text.secondary',
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            top: 20,
            left: x(e.lower),
            width: (48 * (e.upper - e.lower)) / extent + '%',
            height: 4,
            bgcolor: 'primary.main',
          }}
        />
        {[e.lower, e.upper, e.value].map((n, i) => (
          <Box
            key={i}
            sx={{
              position: 'absolute',
              left: x(n),
              top: 22,
              transform: 'translate(-50%, -50%)',
              width: i === 2 ? 14 : 2,
              height: 14,
              borderRadius: i === 2 ? '50%' : 0,
              bgcolor: 'primary.main',
            }}
          />
        ))}
        {[-extent, 0, extent].map((n) => (
          <Typography
            key={n}
            variant="caption"
            sx={{
              position: 'absolute',
              top: 44,
              whiteSpace: 'nowrap',
              left: x(n),
              transform: 'translateX(-50%)',
              color: 'text.secondary',
            }}
          >
            {format(n, lang)}
          </Typography>
        ))}
      </Box>
      <Box sx={{ height: 24 }} />
    </Box>
  );
}

export function PublishedResults({
  q,
  selection,
  evidenceScope,
  inspect,
  change,
  children,
}: ReadingProps & { children?: ReactNode }) {
  const { t } = useCopy();
  const rows = activeBranches(q, evidenceScope).map((branch) => ({
    branch,
    a: evidenceFor(q, branch.id),
  }));
  const extent = sharedAxis(rows.map(({ a }) => a.estimate!));
  if (q.comparison === 'byReview')
    return (
      <ReviewResults q={q} rows={rows} inspect={inspect} change={change} selection={selection}>
        {children}
      </ReviewResults>
    );
  return (
    <SectionCard>
      <Stack gap={2.5}>
        <Stack
          direction="row"
          gap={1.25}
          flexWrap="wrap"
          alignItems="center"
          justifyContent="space-between"
        >
          <Typography variant="h6" component="h2" sx={{ textWrap: 'balance' }}>
            {t(q.comparison!)}
          </Typography>
          <StatusBadge tone="warning" label={t('draft')} />
        </Stack>
        <Typography sx={{ lineHeight: 1.65, maxWidth: '78ch' }}>{t(q.definition)}</Typography>
        <Typography
          sx={{ fontSize: { xs: 17, sm: 19 }, fontWeight: 600, lineHeight: 1.55, maxWidth: '72ch' }}
        >
          {t(q.summary)}
        </Typography>
        {children}
        <Stack gap={1}>
          <Typography>{t('signGuide')}</Typography>
          <Box
            component="details"
            sx={{
              maxWidth: '78ch',
              '& summary': {
                cursor: 'pointer',
                color: 'primary.main',
                fontWeight: 700,
                lineHeight: '44px',
              },
            }}
          >
            <summary>{t('interpret')}</summary>
            <Typography>{t(extent ? 'intervalGuide' : 'numbersGuide')}</Typography>
            <Typography mt={1}>{t('variationGuide')}</Typography>
          </Box>
        </Stack>
        <Divider />
        <Stack
          direction={{ xs: 'column', md: extent ? 'column' : 'row' }}
          gap={3}
          divider={<Divider sx={{ display: { md: extent ? 'block' : 'none' } }} />}
        >
          {rows.map(({ branch, a }) => {
            const e = a.estimate!;
            return (
              <Box
                key={a.id}
                sx={{
                  flex: 1,
                  minWidth: 0,
                  display: 'grid',
                  gap: 2,
                  gridTemplateColumns: extent ? { md: 'minmax(0,1fr) minmax(0,1.1fr)' } : '1fr',
                }}
              >
                <Stack gap={1.25}>
                  <Typography variant="body2" color="primary" fontWeight={700}>
                    {t(branch.term.role)} · {a.id}
                  </Typography>
                  <Typography component="h3" variant="h6">
                    {t(branch.term.name)}
                  </Typography>
                  <Typography sx={{ lineHeight: 1.6 }}>{t(a.statement)}</Typography>
                  <Sample estimate={e} />
                  <Typography variant="body2">{t(e.time)}</Typography>
                  <Typography variant="body2">
                    {t('certainty')} · <strong>{t(a.certainty)}</strong>
                  </Typography>
                  <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
                    <Button size="small" startIcon={<Article />} onClick={() => inspect(a.id)}>
                      {t('readSource')} · {a.id}
                    </Button>
                    <Button
                      size="small"
                      onClick={() =>
                        change({ reading: 'hyper', focus: a.id, node: branch.term.name }, true)
                      }
                    >
                      {t('hyper')} →
                    </Button>
                  </Stack>
                </Stack>
                <Stack
                  gap={1.25}
                  sx={{
                    p: 2.25,
                    bgcolor: 'background.default',
                    borderRadius: 1.5,
                    alignSelf: 'start',
                  }}
                >
                  <EstimateText estimate={e} />
                  {extent && <Interval estimate={e} extent={extent} />}
                  {e.i2 !== undefined && (
                    <Typography variant="body2">
                      {t('heterogeneity')} · I² = {e.i2} %
                    </Typography>
                  )}
                  <Typography variant="body2" color="text.secondary">
                    {t(a.source.locator!)}
                  </Typography>
                </Stack>
              </Box>
            );
          })}
        </Stack>
        <Divider />
        <Stack gap={1} maxWidth="78ch">
          <Typography component="h2" variant="subtitle1" fontWeight={700}>
            {t('limits')}
          </Typography>
          <Typography lineHeight={1.65}>{t(q.limits)}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('noJointPool')}
          </Typography>
        </Stack>
      </Stack>
    </SectionCard>
  );
}
