import { Box, ButtonBase, Divider, Link, Stack, Typography } from '@mui/material';
import Expand from '@mui/icons-material/ExpandMoreRounded';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { compareReviews, reviewFor, type Report, type Review } from './reportMatches';

function TableLink({ side, review, report }: { side: string; review: Review; report?: Report }) {
  const { t } = useTranslation();
  return (
    <Link
      href={review.url}
      target="_blank"
      rel="noopener noreferrer"
      fontWeight={700}
      sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontSize: 14 }}
    >
      {side} · {t('overlap.table')}
      {report && ' · ' + t('overlap.ref', { n: report.ref })}
    </Link>
  );
}

function PrimaryLink({ report }: { report: Report }) {
  return (
    <Stack gap={0.75} sx={{ overflowWrap: 'anywhere' }}>
      {report.pmid && (
        <Link
          href={'https://pubmed.ncbi.nlm.nih.gov/' + report.pmid + '/'}
          target="_blank"
          rel="noopener noreferrer"
        >
          PMID {report.pmid}
        </Link>
      )}
      {report.doi && (
        <Link href={'https://doi.org/' + report.doi} target="_blank" rel="noopener noreferrer">
          DOI {report.doi}
        </Link>
      )}
    </Stack>
  );
}

function Coverage({ side, review }: { side: string; review?: Review }) {
  const { t } = useTranslation();
  if (!review)
    return (
      <Typography variant="body2">
        {side} · {t('overlap.missing')}
      </Typography>
    );
  const identified = review.reports.filter((r) => r.pmid || r.doi);
  return (
    <Box>
      <TableLink side={side} review={review} />
      <Typography variant="body2">
        {t('overlap.coverage', { n: identified.length, total: review.reports.length })}
      </Typography>
      {review.reports
        .filter((r) => r.rows.length > 1)
        .map((r) => (
          <Typography key={r.ref} mt={1} variant="body2">
            {t('overlap.repeat', { n: r.ref, rows: r.rows.join(', ') })}
          </Typography>
        ))}
    </Box>
  );
}

export function ReviewOverlap({ left, right }: { left: string; right: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string>();
  const a = reviewFor(left);
  const b = reviewFor(right);
  const result = compareReviews(a, b);
  const heading = (label: string) => (
    <Typography component="h3" fontSize={17} fontWeight={700}>
      {label}
    </Typography>
  );
  const list = (items: NonNullable<typeof result>['shared']) => (
    <Stack divider={<Divider />}>
      {items.map(({ left: l, right: r, kind }) => {
        const key = l.ref + '-' + r.ref;
        const show = key === open;
        return (
          <Box key={key}>
            <ButtonBase
              aria-expanded={show}
              onClick={() => setOpen(show ? undefined : key)}
              sx={{
                width: '100%',
                justifyContent: 'space-between',
                textAlign: 'left',
                py: 1.25,
                minHeight: 48,
              }}
            >
              <Typography component="span" fontSize={15} fontWeight={700}>
                {l.surname} · {l.year}
              </Typography>
              <Stack component="span" direction="row" gap={1} alignItems="center">
                <Typography component="span" variant="body2" color="text.secondary">
                  A [{l.ref}] · B [{r.ref}]
                </Typography>
                <Expand color="primary" sx={{ transform: show ? 'rotate(180deg)' : undefined }} />
              </Stack>
            </ButtonBase>
            {show && a && b && (
              <Stack sx={{ bgcolor: 'action.hover', borderRadius: 2, px: 1.5, py: 1, mb: 1 }}>
                {kind === 'shared' ? (
                  <Stack gap={1}>
                    <Typography variant="body2">
                      {l.source} · {l.volume}, {l.fpage}
                    </Typography>
                    <PrimaryLink
                      report={{
                        ...l,
                        pmid: l.pmid === r.pmid ? l.pmid : undefined,
                        doi: l.doi?.toLowerCase() === r.doi?.toLowerCase() ? l.doi : undefined,
                      }}
                    />
                  </Stack>
                ) : (
                  <Stack gap={1}>
                    <Typography variant="body2">
                      {t(kind === 'conflict' ? 'overlap.conflict' : 'overlap.criteria')}
                    </Typography>
                    {[l, r].map((report, i) => (
                      <Box key={i}>
                        <Typography variant="body2">
                          {i ? 'B' : 'A'} · {report.source} · {report.volume}, {report.fpage}
                        </Typography>
                        <PrimaryLink report={report} />
                      </Box>
                    ))}
                  </Stack>
                )}
                <Stack direction="row" flexWrap="wrap" justifyContent="space-between">
                  <TableLink review={a} side="A" report={l} />
                  <TableLink review={b} side="B" report={r} />
                </Stack>
              </Stack>
            )}
          </Box>
        );
      })}
    </Stack>
  );
  return (
    <Stack gap={1.5}>
      {result ? (
        <>
          <Stack gap={0.75}>
            {heading(
              result.shared.length
                ? t('overlap.shared', { count: result.shared.length })
                : t('overlap.noMatch'),
            )}
            {result.shared.length > 0 && (
              <Typography variant="body2">{t('overlap.scope')}</Typography>
            )}
          </Stack>
          {list(result.shared)}
          {result.pending.length > 0 && (
            <Box>
              {heading(t('overlap.pending', { n: result.pending.length }))}
              <Typography variant="body2" color="text.secondary">
                {t('overlap.excluded')}
              </Typography>
              {list(result.pending)}
            </Box>
          )}
        </>
      ) : (
        <Stack gap={0.75}>
          {heading(t('overlap.unknown'))}
          <Typography variant="body2">{t('overlap.incomplete')}</Typography>
        </Stack>
      )}
      <Stack gap={0.5} sx={{ bgcolor: 'action.hover', borderRadius: 2, p: 1.5 }}>
        {heading(t('overlap.limit'))}
        <Coverage side="A" review={a} />
        <Coverage side="B" review={b} />
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t('overlap.caution')}
      </Typography>
    </Stack>
  );
}
