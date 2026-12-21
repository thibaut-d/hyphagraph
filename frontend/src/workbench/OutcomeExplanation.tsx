import { useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  Stack,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Launch from '@mui/icons-material/OpenInNewRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import { CompactEstimate, IntervalMeaning } from './Estimate';
import { countSections, type DisputedCounts } from './evidence';
import type { Assertion, Corpus, ReviewMap } from './model';
import type { ReadingProps } from './Reading';
import { reportLabel, reportUrl } from './reportSets';
import { outcomeTrace } from './outcomeTrace';
import { useCopy } from './useCopy';

type Props = Pick<ReadingProps, 'q' | 'selection' | 'evidenceScope' | 'inspect'> & {
  map: ReviewMap;
  corpus: Corpus;
  close: () => void;
};

function CountComparison({ counts }: { counts: DisputedCounts }) {
  const { t, lang } = useCopy();
  const sections = countSections(counts);
  return (
    <Box mt={1.5} pl={1.5} borderLeft={3} borderColor="warning.main">
      <Typography component="h4" fontWeight={700}>
        {t('sectionsDisagree')}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(' + sections.length + ', 1fr)' },
          gap: 1,
          mt: 1,
        }}
      >
        {sections.map((section) => (
          <Link
            key={section.url}
            href={section.url}
            target="_blank"
            rel="noopener noreferrer"
            underline="none"
            sx={{
              display: 'block',
              minHeight: 44,
              py: 0.5,
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            <Stack component="span" direction="row" gap={0.75} alignItems="center">
              <Typography component="span" fontSize={14} fontWeight={700}>
                {t(section.label)}
              </Typography>
              <Launch sx={{ fontSize: 16 }} />
            </Stack>
            <Typography component="span" color="text.primary" fontSize={15}>
              {t('nonEstimable' in section ? 'plotRows' : 'trialNumber', { count: section.count })}
              {section.certainty &&
                ' · ' +
                  t('certaintyShort').toLocaleLowerCase(lang) +
                  ' ' +
                  t(section.certainty).toLocaleLowerCase(lang)}
              {'nonEstimable' in section &&
                ' · ' + t('ratioUnavailable', { count: section.nonEstimable })}
            </Typography>
          </Link>
        ))}
      </Box>
      <Typography mt={1} variant="body2" color="text.secondary">
        {t(counts.plot ? 'plotConflict' : 'unresolvedTotal')}
      </Typography>
    </Box>
  );
}

export function OutcomeExplanation({
  q,
  selection,
  map,
  evidenceScope,
  inspect,
  corpus,
  close,
}: Props) {
  const { t, lang } = useCopy();
  const mobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [panel, setPanel] = useState('reason');
  const scopeTab = useRef<HTMLButtonElement>(null);
  const trace = outcomeTrace(q, map, selection.focus, evidenceScope);
  if (!trace) return null;
  const { group, included, otherWindow, otherOutcome, shared, unmapped } = trace;
  const name = (id: string) => t(q.branches.find((b) => b.id === id)!.term.name);
  const scope = t('whyScope', { used: included.length, total: q.assertions.length });
  const outside = (title: string, rows: Assertion[]) =>
    rows.length > 0 && (
      <Box>
        <Typography component="h4" fontWeight={700}>
          {t(title)} · {rows.length}
        </Typography>
        <Stack divider={<Divider />}>
          {rows.map((a) => (
            <Button
              key={a.id}
              onClick={() => inspect(a.id)}
              sx={{
                textAlign: 'left',
                justifyContent: 'space-between',
                py: 1,
                px: 0.5,
                minHeight: 48,
                gap: 1,
              }}
            >
              <Box component="span">
                {a.id} · {name(a.id)}
                <Typography component="span" display="block" color="text.secondary" variant="body2">
                  {t(a.estimate!.outcome)} · {t(a.estimate!.time)}
                </Typography>
              </Box>
              <Article fontSize="small" />
            </Button>
          ))}
        </Stack>
      </Box>
    );
  return (
    <Dialog
      open
      fullWidth
      fullScreen={mobile}
      maxWidth="md"
      onClose={close}
      aria-labelledby="why-title"
    >
      <DialogTitle
        id="why-title"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          fontSize: 18,
          py: 1,
          px: { xs: 2, sm: 3 },
        }}
      >
        {t(group.label)}
        <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
          <Close />
        </IconButton>
      </DialogTitle>
      <Tabs
        value={panel}
        onChange={(_, key) => setPanel(key)}
        variant="fullWidth"
        aria-label={t(group.label)}
      >
        {['reason', 'scope'].map((key) => (
          <Tab
            key={key}
            component="button"
            ref={key === 'scope' ? scopeTab : undefined}
            value={key}
            id={'why-' + key}
            aria-controls={'why-panel-' + key}
            sx={{ minWidth: 0, px: 0.75, fontSize: 14 }}
            label={key === 'reason' ? t('whyReason') : scope}
          />
        ))}
      </Tabs>
      <div hidden role="tabpanel" id={panel === 'scope' ? 'why-panel-reason' : 'why-panel-scope'} />
      <DialogContent key={panel} dividers sx={{ px: { xs: 2.5, sm: 3 }, py: 2 }}>
        <Stack
          maxWidth={720}
          mx="auto"
          gap={2}
          role="tabpanel"
          tabIndex={0}
          id={'why-panel-' + panel}
          aria-labelledby={'why-' + panel}
        >
          <Box>
            <Typography variant="body2" color="text.secondary" fontWeight={600}>
              {t(q.scope)} · {t('draft')}
            </Typography>
            <Typography variant="body2" color="primary" fontWeight={700}>
              {t(q.conditions[0].name)} {t('against')}{' '}
              {t(q.conditions[1].name).toLocaleLowerCase(lang)}
            </Typography>
            <Typography
              component="h3"
              mt={1.25}
              fontSize={{ xs: 21, sm: 24 }}
              lineHeight={1.25}
              fontWeight={700}
              sx={{ textWrap: 'balance' }}
            >
              {t(group.headline)}
            </Typography>
            <Typography mt={1} fontSize={16} lineHeight={1.5}>
              {panel === 'reason' ? t(group.rationale) : t('scopeRule')}
            </Typography>
          </Box>
          {panel === 'reason' ? (
            <>
              {included.map((a) => {
                const e = a.estimate!;
                return (
                  <Box key={a.id}>
                    <Divider />
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      flexWrap="wrap"
                      columnGap={1}
                      mt={0.5}
                    >
                      <Typography component="h4" fontWeight={700}>
                        {name(a.id)}
                      </Typography>
                      <Button
                        startIcon={<Article />}
                        size="small"
                        sx={{ minHeight: 44 }}
                        aria-label={t('readSource') + ' · ' + a.id}
                        onClick={() => inspect(a.id)}
                      >
                        {t('shortEvidence')} · {a.id}
                      </Button>
                    </Stack>
                    <Stack gap={0.5}>
                      <Typography variant="body2" color="text.secondary">
                        {t(e.time)}
                      </Typography>
                      <CompactEstimate estimate={e} />
                      <Stack direction="row" alignItems="baseline" flexWrap="wrap" columnGap={1}>
                        <IntervalMeaning estimate={e} />
                        {(typeof e.studies === 'number' || !e.studies.textCertainty) && (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ pl: 1, borderLeft: 1, borderColor: 'divider' }}
                          >
                            {t('certaintyShort')} {t(a.certainty).toLocaleLowerCase(lang)}
                          </Typography>
                        )}
                      </Stack>
                    </Stack>
                    {typeof e.studies !== 'number' && <CountComparison counts={e.studies} />}
                  </Box>
                );
              })}
              {included.length > 1 && (
                <Box sx={{ bgcolor: 'background.default', p: 1.75, borderRadius: 2 }}>
                  <Typography component="h4" fontWeight={700}>
                    {t('whyShared')}
                  </Typography>
                  {shared.map(({ report, ids }) => (
                    <Stack
                      key={report.pmid}
                      direction="row"
                      alignItems="center"
                      flexWrap="wrap"
                      columnGap={1}
                    >
                      <Link
                        href={reportUrl(report)}
                        target="_blank"
                        rel="noopener noreferrer"
                        sx={{
                          minHeight: 44,
                          display: 'inline-flex',
                          gap: 0.5,
                          alignItems: 'center',
                        }}
                      >
                        {reportLabel(report)} <Launch sx={{ fontSize: 16 }} />
                      </Link>
                      <Typography variant="body2">{ids.join(' · ')}</Typography>
                    </Stack>
                  ))}
                  <Typography variant="body2">
                    {t(shared.length ? 'samePublication' : 'noMatchFound')}
                  </Typography>
                  {unmapped.length > 0 && (
                    <Typography variant="body2" mt={1}>
                      {t('unknownMatches', { ids: unmapped.join(', ') })}
                    </Typography>
                  )}
                </Box>
              )}
              <Box>
                <Typography component="h4" fontWeight={700}>
                  {t('whyMethod')}
                </Typography>
                <Typography mt={0.5} variant="body2">
                  {t('whyRules')}
                </Typography>
                <Typography mt={1} variant="body2">
                  {t('whyOutside')}{' '}
                  {otherWindow.length > 0 && t('whyWindow', { count: otherWindow.length }) + ' '}
                  {t('whyOutcome', { count: otherOutcome.length })}
                </Typography>
                <Button
                  sx={{ minHeight: 44 }}
                  onClick={() => {
                    scopeTab.current?.focus();
                    setPanel('scope');
                  }}
                >
                  {t('explainOmissions', { count: otherOutcome.length + otherWindow.length })}
                </Button>
              </Box>
            </>
          ) : (
            <>
              <Box sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5 }}>
                <Typography fontWeight={700}>{t(group.label)}</Typography>
                <Typography mt={0.5} variant="body2">
                  {t('scopeRetained')} · {included.map((a) => a.id).join(', ')}
                </Typography>
              </Box>
              {outside('differentWindow', otherWindow)}
              {outside('differentOutcome', otherOutcome)}
              <Typography variant="body2">
                {t('whyPolicy', { filter: t(evidenceScope) })}
              </Typography>
            </>
          )}
          <Typography variant="body2" color="text.secondary">
            {t('sim')} · {corpus.snapshot} · {corpus.policyVersion}
          </Typography>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
