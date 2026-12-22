import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Box, Button, ButtonBase, Divider, Link, Stack, Typography } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import Launch from '@mui/icons-material/OpenInNewRounded';
import ExpandMore from '@mui/icons-material/ExpandMoreRounded';
import { SectionCard, StatusBadge } from '../components/ui';
import { type Assertion, type Branch } from './model';
import type { ReadingProps } from './Reading';
import { Sample, CompactEstimate, IntervalMeaning } from './Estimate';
import { groupFor, reportUrl, selectFinding } from './reportSets';
import { SourceBanner } from './Provenance';
import { useCopy } from './useCopy';
import { ReportOverlap } from './ReportOverlap';
import { SourceInspection } from './SourceInspection';

type Result = { branch: Branch; a: Assertion };
type Actions = Pick<ReadingProps, 'inspect' | 'change'>;

function ResultRow({
  branch,
  a,
  inspect,
  change,
  q,
  selection,
}: Result & Actions & Pick<ReadingProps, 'q' | 'selection'>) {
  const { t } = useCopy();
  const id = useId();
  const row = useRef<HTMLDivElement>(null);
  const selected = selection.focus === a.id;
  const open = selected && !!selection.resultOpen;
  const select = (resultOpen: boolean) =>
    change({ ...selectFinding(q, selection, a.id), resultOpen });
  useEffect(() => {
    if (open) row.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  const e = a.estimate!;
  const sourceAction = t('readPassage') + ' · ' + a.id;
  return (
    <Box>
      <Box
        ref={row}
        position="relative"
        sx={{
          scrollMarginBlockStart: '96px',
          scrollMarginBlockEnd: 'calc(86px + env(safe-area-inset-bottom))',
        }}
      >
        <ButtonBase
          aria-current={selected ? 'true' : undefined}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => select(!open)}
          sx={{
            width: '100%',
            minWidth: 0,
            minHeight: 44,
            display: 'block',
            textAlign: 'left',
            py: 1.5,
            borderRadius: 1,
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          <Stack
            component="span"
            direction="row"
            alignItems="center"
            gap={0.5}
            justifyContent="space-between"
          >
            <Typography
              component="span"
              fontWeight={700}
              fontSize={16}
              color={open ? 'primary' : 'text.primary'}
            >
              {t(branch.term.name)}
              {open && ' · ' + a.id}
            </Typography>
            <ExpandMore color="primary" sx={{ transform: open ? 'rotate(180deg)' : undefined }} />
          </Stack>
          <Box component="span" display="block" mt={0.5}>
            <CompactEstimate estimate={e} />
          </Box>
          <Typography
            display="block"
            component="span"
            variant="body2"
            color="text.secondary"
            mt={0.5}
            pr={open ? 0 : 11}
          >
            {t('certaintyShort')} · {t(a.certainty)}
          </Typography>
        </ButtonBase>
        <Stack
          direction="row"
          flexWrap="wrap"
          alignItems="center"
          gap={1}
          sx={open ? { mb: 1.5 } : undefined}
        >
          <Button
            aria-label={sourceAction}
            variant={open ? 'outlined' : 'text'}
            onClick={() => {
              if (!open) select(true);
              inspect(a.id);
            }}
            sx={{
              gap: 0.75,
              minHeight: 44,
              ...(!open && { position: 'absolute', right: 0, bottom: 1, px: 0.5 }),
            }}
          >
            {open && <Article fontSize="small" />}
            {t(open ? 'readPassage' : 'passageShort')}
          </Button>
          {open && (
            <Link
              href={a.source.url}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                display: 'inline-flex',
                gap: 0.5,
                alignItems: 'center',
                minHeight: 44,
                fontWeight: 700,
              }}
              variant="body2"
            >
              {t('openPaper')} <Launch sx={{ fontSize: 16 }} />
            </Link>
          )}
        </Stack>
      </Box>
      <Box id={id} hidden={!open}>
        <Stack gap={1.25} sx={{ bgcolor: 'background.default', p: 2, borderRadius: 1.5, mb: 2 }}>
          <Typography fontWeight={700}>{t(a.source.publication!.type)}</Typography>
          <Typography>{t(a.statement)}</Typography>
          <Typography variant="body2">
            {t(e.time)} ·{' '}
            {t(
              e.unit === 'riskRatio'
                ? 'ratioLabel'
                : e.unit === 'standardDeviations'
                  ? 'standardDifference'
                  : 'meanDifference',
            )}
          </Typography>
          <IntervalMeaning estimate={e} />
          <Sample estimate={e} />
          {e.i2 !== undefined && (
            <Typography variant="body2">
              {t('heterogeneity')} · I² = {e.i2} %
            </Typography>
          )}
          <Typography variant="body2">{t(a.source.locator!)}</Typography>
          <Stack alignItems="start">
            <Button
              size="small"
              sx={{ minHeight: 44 }}
              onClick={() => change({ reading: 'hyper' }, true)}
            >
              {t('hyper')} →
            </Button>
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
}

export function ReviewResults({
  q,
  rows,
  inspect,
  change,
  selection,
  children,
}: Actions & Pick<ReadingProps, 'q' | 'selection'> & { rows: Result[]; children?: ReactNode }) {
  const { t } = useCopy();
  const group = q.reviewMap && groupFor(q.reviewMap, selection.focus);
  const main = group === q.reviewMap?.groups[0];
  const examples = q.reviewMap?.analyses[1].rows.map((r) => r.report).filter((r) => r.result) ?? [];
  const ordered = rows
    .filter((r) => !group || group.findings.includes(r.a.id))
    .sort((x, y) => y.a.source.publication!.year - x.a.source.publication!.year);
  return (
    <SectionCard>
      <Stack
        gap={2}
        maxWidth="78ch"
        sx={{
          '& summary': {
            cursor: 'pointer',
            color: 'primary.main',
            fontWeight: 700,
            py: 1.25,
            minHeight: 44,
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={0.75}
          flexWrap="wrap"
        >
          <Typography
            variant="body2"
            color="primary"
            fontWeight={700}
            fontSize={{ xs: 13, sm: 14 }}
          >
            {t(q.scope)}
          </Typography>
          <StatusBadge tone="warning" label={t('draft')} />
        </Stack>
        <Box>
          {(!q.reviewMap || q.reviewMap.groups.length < 2) && (
            <Typography component="h2" variant="h6">
              {t(group?.label ?? q.predicate)}
            </Typography>
          )}
          <Typography variant="body2" lineHeight={1.55} mt={0.5}>
            {t(!main && group ? group.note : q.definition)}
          </Typography>
        </Box>
        {main &&
          q.reviewMap?.sample &&
          q.reviewMap.sample.pair.every((ref) =>
            ordered.some(({ a }) => a.id === ref.assertion),
          ) && (
            <SourceInspection
              q={q}
              map={q.reviewMap}
              sample={q.reviewMap.sample}
              selection={selection}
              change={change}
            />
          )}
        <Stack divider={<Divider />} sx={{ borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
          {ordered.map((row) => (
            <ResultRow
              key={row.a.id}
              {...row}
              inspect={inspect}
              change={change}
              q={q}
              selection={selection}
            />
          ))}
        </Stack>
        {!main && (
          <Button
            sx={{ minHeight: 44 }}
            onClick={() =>
              change({ reading: 'consensus', isolateOutcome: false, outcomeOpen: false }, true)
            }
          >
            {t('allOutcomes')} →
          </Button>
        )}
        {main && (
          <>
            <Stack gap={1}>
              <Typography component="h2" variant="h6">
                {t(q.comparison!)}
              </Typography>
              <Typography lineHeight={1.55}>{t(q.summary)}</Typography>
              <Typography lineHeight={1.55}>{t(q.limits)}</Typography>
            </Stack>
            <Box sx={{ pl: 1.5, borderLeft: 3, borderColor: 'warning.main' }}>
              <Typography fontWeight={700}>{t('sharedStudies')}</Typography>
              <Typography mt={0.5} lineHeight={1.55}>
                {t('overlapNote')}
              </Typography>
              <Box mt={1.25}>
                <ReportOverlap q={q} selection={selection} change={change} />
              </Box>
              {q.reviewMap && (
                <Button
                  sx={{ px: 0, minHeight: 44 }}
                  onClick={() => {
                    const focus = q.reviewMap!.analyses.some((a) => a.assertion === selection.focus)
                      ? selection.focus
                      : q.reviewMap!.analyses[0].assertion;
                    change(
                      {
                        reading: 'hyper',
                        reviewLayer: 'reports',
                        compareReports: true,
                        focus,
                        node: q.branches.find((b) => b.id === focus)!.term.name,
                      },
                      true,
                    );
                  }}
                >
                  {t('openReportMap')} →
                </Button>
              )}
            </Box>
            {examples.length > 0 && (
              <Box component="details">
                <summary>{t('trialExamples')}</summary>
                <Stack gap={1.5}>
                  {examples.map((example) => (
                    <Box key={example.pmid}>
                      <Link
                        href={reportUrl(example)}
                        target="_blank"
                        rel="noopener noreferrer"
                        fontWeight={700}
                        sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}
                      >
                        {example.author} et al. ({example.year}) ↗
                      </Link>
                      <Typography lineHeight={1.55}>{t(example.result!)}</Typography>
                    </Box>
                  ))}
                  <Typography variant="body2">{t('examplesNote')}</Typography>
                </Stack>
              </Box>
            )}
            <Box component="details">
              <summary>{t('interpret')}</summary>
              <Stack gap={1}>
                {['signGuide', 'stdGuide', 'numbersGuide', 'variationGuide', 'noJointPool'].map(
                  (key) => (
                    <Typography key={key}>{t(key)}</Typography>
                  ),
                )}
              </Stack>
            </Box>
            <SourceBanner q={q} />
          </>
        )}
        {children}
      </Stack>
    </SectionCard>
  );
}
