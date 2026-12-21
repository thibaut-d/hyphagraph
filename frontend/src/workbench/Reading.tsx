import { Fragment } from 'react';
import { Box, Button, Divider, Stack, Typography, alpha } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import ArrowDownward from '@mui/icons-material/ArrowDownwardRounded';
import ExpandMore from '@mui/icons-material/ExpandMoreRounded';
import { SectionCard, StatusBadge, DirectionBadge } from '../components/ui';
import {
  activeBranches,
  changeMembership,
  evidenceFor,
  eligible,
  isExpanded,
  type EvidenceScope,
  type Question,
  type Selection,
} from './model';
import { useCopy } from './useCopy';
import { PathwayLead } from './PathwayLead';
import { InterpretationCard } from './InterpretationCard';
import { ReadingContext, SourceLink } from './ReadingContext';

export interface ReadingProps {
  q: Question;
  evidenceScope: EvidenceScope;
  selection: Selection;
  change: (updates: Partial<Selection>, remember?: boolean) => void;
  inspect: (id: string) => void;
}
export function Reading({
  q,
  evidenceScope,
  selection: s,
  change,
  inspect,
  updated,
  contextFirst,
}: ReadingProps & { updated: string; contextFirst?: boolean }) {
  const { t, lang } = useCopy();
  const path = s.reading === 'path' && !q.synthetic;
  const root = q.assertions[0];
  if (s.reading === 'card' && q.interpretation) {
    return (
      <InterpretationCard
        q={q}
        interpretation={q.interpretation}
        evidenceScope={evidenceScope}
        inspect={inspect}
      />
    );
  }
  const branches = activeBranches(q, evidenceScope);
  const sources = new Map<string, string>();
  for (const { source } of eligible(q, evidenceScope)) {
    // Additional locators in the same document must not replace its primary citation.
    if (!sources.has(source.id)) sources.set(source.id, source.citation);
  }
  return (
    <SectionCard>
      <Stack spacing={3}>
        {q.background ? (
          <PathwayLead
            key={q.key}
            q={q}
            background={q.background}
            path={path}
            inspect={inspect}
            contextFirst={contextFirst}
          />
        ) : (
          <>
            <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1.5}>
              <Typography variant="overline" color="primary">
                {q.calculation ? t('computed') : t(root.kind) + ' · ' + root.id}
              </Typography>
              <StatusBadge tone={q.calculation ? 'error' : 'pending'} label={t(q.agreement)} />
              <Box flex={1} />
              <StatusBadge
                tone={root.review === 'draft' ? 'warning' : 'info'}
                label={t(root.review)}
              />
            </Stack>
            <ReadingContext q={q} />
            {path ? (
              <Stack alignItems="center" spacing={1.75}>
                <Typography component="h2" variant="subtitle1" fontWeight={700}>
                  {t('conditions')}
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" gap={1.5}>
                  {q.conditions.map((c, i) => (
                    <Fragment key={c.name}>
                      {i > 0 && (
                        <Typography variant="overline">
                          {q.operator === 'context' ? '·' : t(q.operator)}
                        </Typography>
                      )}
                      <Box
                        sx={{
                          bgcolor: 'background.default',
                          px: 2,
                          py: 1.5,
                          borderRadius: 1,
                          fontWeight: 700,
                        }}
                      >
                        {t(c.name)}
                      </Box>
                    </Fragment>
                  ))}
                </Stack>
                <ArrowDownward color="primary" />
                <Button variant="contained" onClick={() => inspect(root.id)} endIcon={<Article />}>
                  {t(q.predicate)} · {root.id}
                </Button>
                <Typography maxWidth="66ch" lineHeight={1.65}>
                  {t(q.summary)}
                </Typography>
              </Stack>
            ) : (
              <Typography
                sx={{
                  fontSize: { xs: 17, sm: 20 },
                  lineHeight: 1.65,
                  maxWidth: '66ch',
                  fontWeight: 500,
                }}
              >
                {t(q.summary)}
              </Typography>
            )}
          </>
        )}
        {q.calculation && <Typography fontWeight={700}>{t(q.calculation)}</Typography>}
        {q.background && (
          <Typography variant="h5" component="h2">
            {t(q.background.choiceTitle)}
          </Typography>
        )}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: branches.length > 1 ? '1fr auto 1fr' : '1fr' },
            alignItems: 'stretch',
            gap: { xs: 1.75, sm: 2 },
          }}
        >
          {branches.map(({ term, id, detail, explanation, criterion }, i) => {
            const assertion = evidenceFor(q, id);
            const open = detail && (!path || isExpanded(s, detail.id));
            return (
              <Fragment key={term.name}>
                {i > 0 && (
                  <Typography
                    variant="overline"
                    alignSelf="center"
                    textAlign="center"
                    color="text.secondary"
                  >
                    {q.junction === 'or' ? t('or') : '·'}
                  </Typography>
                )}
                <Stack
                  sx={{
                    p: { xs: 2, sm: 2.5 },
                    borderRadius: 1.6,
                    border: 1,
                    borderColor: 'divider',
                    background: (theme) =>
                      alpha(
                        theme.palette.primary.main,
                        theme.palette.mode === 'dark' ? 0.065 : 0.025,
                      ),
                  }}
                  gap={1.5}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    useFlexGap
                    flexWrap="wrap"
                    gap={1}
                  >
                    <Typography variant="overline" color="primary">
                      {t(term.role)}
                    </Typography>
                    {assertion.direction && <DirectionBadge direction={assertion.direction} />}
                  </Stack>
                  <Typography variant="h6" component={q.background ? 'h3' : 'h2'}>
                    {t(term.name)}
                  </Typography>
                  {criterion && <Typography lineHeight={1.5}>{t(criterion)}</Typography>}
                  {explanation && (
                    <Stack sx={{ flex: 1, justifyContent: 'space-between' }}>
                      <Typography lineHeight={1.65}>{t(explanation.body)}</Typography>
                      <SourceLink {...explanation} />
                    </Stack>
                  )}
                  {assertion.direction && !q.calculation && (
                    <Typography variant="body2">{t(assertion.statement)}</Typography>
                  )}
                  {detail && (
                    <>
                      <Divider sx={{ my: 0.5 }} />
                      {path && (
                        <Button
                          size="small"
                          sx={{ alignSelf: 'start' }}
                          aria-expanded={open}
                          disabled={s.pins.includes(detail.id)}
                          endIcon={
                            <ExpandMore sx={{ transform: open ? 'rotate(180deg)' : undefined }} />
                          }
                          onClick={() =>
                            change({ expanded: changeMembership(s.expanded, detail.id) })
                          }
                        >
                          {t(s.pins.includes(detail.id) ? 'pinned' : open ? 'collapse' : 'expand')}{' '}
                          · {detail.id}
                        </Button>
                      )}
                      {open && (
                        <Box>
                          <Typography variant="body2" color="text.secondary">
                            {t(detail.term.role)}
                          </Typography>
                          <Typography fontWeight={700}>{t(detail.term.name)}</Typography>
                        </Box>
                      )}
                    </>
                  )}
                  <Button
                    size="small"
                    sx={{ alignSelf: 'start', ml: -1.5 }}
                    onClick={() => inspect(detail?.id ?? id)}
                    startIcon={<Article />}
                  >
                    {t(path ? 'why' : 'readSource')} · {detail?.id ?? id}
                  </Button>
                </Stack>
              </Fragment>
            );
          })}
        </Box>
        <Stack spacing={0.75}>
          <Typography variant="subtitle1" component="h2" fontWeight={700}>
            {t('limits')}
          </Typography>
          <Typography maxWidth="72ch" lineHeight={1.65}>
            {t(q.limits)}
          </Typography>
          {q.background?.diagram && <SourceLink {...q.background.diagram} />}
          {(path || q.background) && <StatusBadge tone="warning" label={t(q.missing)} />}
        </Stack>
        <Divider />
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'start', sm: 'center' }}
          gap={1.5}
        >
          <Box>
            {q.background && <StatusBadge tone="pending" label={t(q.agreement)} />}
            <Typography fontWeight={700}>{[...sources.values()].join(' / ')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {root.grade !== 'na' && t(root.grade) + ' · '}
              {t('updated')} {new Date(updated).toLocaleDateString(lang, { timeZone: 'UTC' })}
            </Typography>
          </Box>
          {!q.background && (
            <Button variant="contained" startIcon={<Article />} onClick={() => inspect(root.id)}>
              {q.calculation ? t('derivation') : t('readSource') + ' · ' + root.id}
            </Button>
          )}
        </Stack>
      </Stack>
    </SectionCard>
  );
}
