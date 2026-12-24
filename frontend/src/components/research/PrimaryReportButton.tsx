import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  LinearProgress,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import { bindTrial, primaryCheck, type TrialCheck, type TrialSelection } from './primaryReport';
import {
  getTrialExplanation,
  type Observation,
  type TrialExplanation,
  type TrialLabel,
} from '../../api/trialEvidence';
import type { Plot, PlotRow } from './contributions';

function TrialLoader({ selection }: { selection: TrialSelection }) {
  const { t } = useTranslation();
  const [response, setResponse] = useState<TrialExplanation | null | 'error'>();
  const [attempt, retry] = useState(0);
  const { pmid } = selection;
  useEffect(() => {
    const controller = new AbortController();
    getTrialExplanation(pmid, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setResponse(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResponse('error');
      });
    return () => controller.abort();
  }, [pmid, attempt]);
  if (response === undefined) return <LinearProgress aria-label={t('original.loading')} />;
  if (response === 'error')
    return (
      <Alert
        severity="error"
        action={
          <Button
            onClick={() => {
              setResponse(undefined);
              retry((v) => v + 1);
            }}
          >
            {t('research.retry')}
          </Button>
        }
      >
        {t('original.error')}
      </Alert>
    );
  const check = response && bindTrial(selection, response);
  return check ? (
    <OriginalResults check={check} />
  ) : (
    <Alert severity="info">{t('original.unlinked')}</Alert>
  );
}

function OriginalResults({ check }: { check: TrialCheck }) {
  const { t, i18n } = useTranslation();
  const { trial, contrast, measure, visits, figures, extraction } = check;
  const [visit, setVisit] = useState(contrast.default_visit);
  const current = visits[visit],
    point = measure.visits[visit];
  const display = (l: TrialLabel) => (i18n.language.startsWith('fr') ? l.fr : l.en);
  const number = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const fmt = (n: number | null | undefined) => (n == null ? '—' : number.format(n));
  // A transcription discrepancy can be smaller than the displayed effect precision.
  const sourceNumber = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 20,
  });
  const measurement = (v?: Observation) =>
    v ? [v.mean, v.sd].map((n) => (n == null ? '—' : sourceNumber.format(n))).join(' ± ') : '—';
  const arms = [contrast.intervention, contrast.comparator];
  const title = (key: string) => {
    const v = measure.visits[key];
    if (v.anchor === 'baseline') return t('original.baseline');
    if (!v.months_after) return t('original.end');
    return v.months_after === 1 ? t('original.month') : t('original.after', { n: v.months_after });
  };
  const followups = Object.keys(measure.visits)
    .filter((k) => k !== 'baseline')
    .sort((a, b) => measure.visits[a].months_after - measure.visits[b].months_after);
  const pair = (values: (number | null | undefined)[]) => values.map(fmt).join(' / ');
  const heading = (key: string) => (
    <Typography component="h3" fontSize={16} fontWeight={700}>
      {t('original.' + key)}
    </Typography>
  );
  const changes = figures.find((f) => f.method === 'change_g')?.changes;
  const tableStyles = {
    width: '100%',
    fontSize: 14,
    borderCollapse: 'collapse',
    '& th, & td': { py: 0.65, textAlign: 'right', borderBottom: 1, borderColor: 'divider' },
    '& th:first-of-type': { textAlign: 'left' },
  };
  const calculated = current.estimates.filter((e) => figures.some((f) => e.review === f.review));
  const outside = !contrast.check_visits.includes(visit);
  return (
    <Stack gap={1.75} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      <Stack gap={0.75}>
        <Typography component="h3" fontSize={16} fontWeight={700}>
          {display(measure.label)}
        </Typography>
        <Typography variant="body2">{display(trial.design)}</Typography>
        <Link
          href={'https://doi.org/' + trial.doi}
          target="_blank"
          rel="noopener noreferrer"
          fontSize={14}
          fontWeight={700}
        >
          {t('original.table', { n: measure.table, page: measure.page })} ↗
        </Link>
      </Stack>
      {extraction && extraction.matched !== extraction.total && (
        <Alert severity="warning">{t('trialTable.warning')}</Alert>
      )}
      <Stack gap={1}>
        {heading('when')}
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          color="primary"
          value={visit}
          aria-label={t('original.when')}
          onChange={(_, v) => {
            if (v) setVisit(v);
          }}
          sx={{
            '& .MuiToggleButton-root': {
              minHeight: 46,
              px: 0.5,
              textTransform: 'none',
              fontSize: 14,
              fontWeight: 700,
              lineHeight: 1.3,
            },
          }}
        >
          {followups.map((k) => (
            <ToggleButton key={k} value={k}>
              {title(k)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Box component="table" aria-label={display(measure.label)} sx={tableStyles}>
          <thead>
            <tr>
              <th scope="col">{t('original.mean')}</th>
              {arms.map((arm, i) => (
                <th key={arm} scope="col">
                  {t(i ? 'original.control' : 'original.treatment')} ({trial.arms[arm].size ?? '—'})
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {['baseline', visit].map((key) => (
              <tr key={key}>
                <th scope="row">{title(key)}</th>
                {arms.map((arm) => (
                  <td key={arm}>{fmt(measure.visits[key].observations[arm]?.mean)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">{t('original.change')}</th>
              {arms.map((arm) => (
                <td key={arm}>{fmt(current.changes[arm])}</td>
              ))}
            </tr>
          </tbody>
        </Box>
      </Stack>
      <Stack
        gap={1.15}
        aria-live="polite"
        sx={{ bgcolor: 'action.hover', borderRadius: 2, p: 1.5 }}
      >
        {outside ? (
          <>
            {heading('followup')}
            <Typography variant="body2">
              {t('original.outside', { n: point.months_after })}
            </Typography>
          </>
        ) : (
          <>
            {heading('check')}
            {figures.map((f) => {
              const e = calculated.find((s) => s.review === f.review);
              return (
                <Box key={f.review}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    gap={1}
                    alignItems="baseline"
                  >
                    <Typography fontSize={15} fontWeight={700}>
                      {f.author} · {f.figure}
                    </Typography>
                    <Typography variant="body2">
                      {t('original.printed', { value: fmt(f.smd) })}
                    </Typography>
                  </Stack>
                  <Typography variant="body2">
                    {t(f.method === 'change_g' ? 'original.g' : 'original.d')}
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {e?.value != null
                      ? t(e.agrees ? 'original.same' : 'original.other', { value: fmt(e.value) })
                      : t('original.reasons.' + (e?.reason ?? 'missing_value'))}
                  </Typography>
                </Box>
              );
            })}
            <Typography variant="body2">
              {t(
                calculated.length === figures.length && calculated.every((e) => e.agrees)
                  ? 'original.caution'
                  : calculated.some((e) => e.reason)
                    ? 'original.limit'
                    : 'original.disagree',
              )}
            </Typography>
          </>
        )}
      </Stack>
      <Box component="details">
        <Box component="summary" sx={disclosure}>
          {t('original.arms', { n: Object.keys(trial.arms).length })}
        </Box>
        <Typography variant="body2">
          {t('original.locator', { row: measure.row, visit: title(visit) })}
        </Typography>
        <Box component="table" aria-label={t('original.observations')} sx={tableStyles}>
          <thead>
            <tr>
              <th scope="col">{t('original.group')}</th>
              <th scope="col">{t('original.mean')}</th>
              <th scope="col">{t('original.sd')}</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(trial.arms).map(([id, arm]) => (
              <tr key={id}>
                <th scope="row">
                  {display(arm.label)} ({arm.size ?? '—'})
                  {!arms.includes(id) && (
                    <Typography fontSize={13} color="text.secondary">
                      {t('original.excluded')}
                    </Typography>
                  )}
                </th>
                <td>{fmt(point.observations[id]?.mean)}</td>
                <td>{fmt(point.observations[id]?.sd)}</td>
              </tr>
            ))}
          </tbody>
        </Box>
        <Typography mt={1} variant="body2" color="text.secondary">
          {t('original.provenance', { revision: trial.revision })}
        </Typography>
      </Box>
      {extraction && (
        <Box component="details">
          <Box component="summary" sx={disclosure}>
            {t('trialTable.audit')}
          </Box>
          <Stack gap={1.5}>
            <Box>
              <Typography fontSize={16} fontWeight={700}>
                {t('trialTable.matched', { n: extraction.matched, total: extraction.total })}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('trialTable.detail', {
                  table: measure.table,
                  page: measure.page,
                  row: measure.row,
                })}
              </Typography>
            </Box>
            <Typography variant="body2">
              {t('trialTable.' + extraction.candidate.input_kind)}
            </Typography>
            <Typography variant="body2">
              {t('trialTable.scope', { revision: extraction.revision })}
            </Typography>
            {Object.entries(trial.arms).map(([id, arm]) => (
              <Box
                key={id}
                component="table"
                sx={{
                  ...tableStyles,
                  fontSize: { xs: 13, sm: 14 },
                  '& td': { overflowWrap: 'anywhere', pl: 0.5 },
                }}
              >
                <Box component="caption" sx={{ textAlign: 'left', fontSize: 15, fontWeight: 700 }}>
                  {display(arm.label)}
                </Box>
                <thead>
                  <tr>
                    <th scope="col">{t('trialTable.visit')}</th>
                    <th scope="col">{t('trialTable.extracted')}</th>
                    <th scope="col">{t('trialTable.catalogue')}</th>
                  </tr>
                </thead>
                <tbody>
                  {['baseline', ...followups].map((k) => {
                    const status = extraction.results[k][id];
                    return (
                      <Box
                        component="tr"
                        key={k}
                        sx={{ bgcolor: k === visit ? 'action.selected' : undefined }}
                      >
                        <th scope="row">
                          {title(k)}
                          {status !== 'match' && (
                            <Box color="warning.main">{t('trialTable.' + status)}</Box>
                          )}
                        </th>
                        <td>{measurement(extraction.candidate.visits[k]?.observations[id])}</td>
                        <td>{measurement(measure.visits[k].observations[id])}</td>
                      </Box>
                    );
                  })}
                </tbody>
              </Box>
            ))}
            <Typography variant="body2">{t('trialTable.note')}</Typography>
            <Box component="details">
              <Box component="summary" sx={disclosure}>
                {t('trialTable.hash')}
              </Box>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                {extraction.candidate.parser} · SHA-256 · {extraction.candidate.input_sha256}
              </Typography>
            </Box>
          </Stack>
        </Box>
      )}
      <Typography variant="body2">{display(contrast.caveat)}</Typography>
      {!outside && (
        <Box component="details">
          <Box component="summary" sx={disclosure}>
            {t('original.method')}
          </Box>
          <Stack gap={1.25}>
            <Typography variant="body2">{t('original.formula')}</Typography>
            {changes && (
              <Typography variant="body2">
                {t('original.changes', {
                  means: pair(arms.map((id) => changes[id].mean)),
                  sd: pair(arms.map((id) => changes[id].sd)),
                })}
              </Typography>
            )}
            <Typography variant="body2">
              {t('original.scores', { sd: pair(arms.map((id) => point.observations[id]?.sd)) })}
            </Typography>
            <Typography variant="body2">{t('original.correction')}</Typography>
            <Typography variant="body2">{t('original.duration')}</Typography>
            <Stack direction="row" gap={2} flexWrap="wrap" fontSize={14}>
              {figures.map((f) => (
                <Link key={f.review} href={f.url} target="_blank" rel="noopener noreferrer">
                  {f.author} · {f.figure} ↗
                </Link>
              ))}
              <Link
                href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6916299/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('original.reference')} ↗
              </Link>
            </Stack>
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
const disclosure = {
  fontSize: 15,
  color: 'primary.main',
  cursor: 'pointer',
  fontWeight: 700,
  minHeight: 44,
  py: 1,
};
export function PrimaryReportButton({
  a,
  b,
  left,
  right,
}: {
  a: Plot;
  b: Plot;
  left: PlotRow;
  right: PlotRow;
}) {
  const { t } = useTranslation();
  const title = useId();
  const [open, setOpen] = useState(false);
  const check = primaryCheck(a, left, b, right);
  if (!check) return null;
  return (
    <>
      <Button
        fullWidth
        onClick={() => setOpen(true)}
        variant="outlined"
        sx={{ my: 1, minHeight: 44, textTransform: 'none' }}
      >
        {t('original.action')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby={title}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: { m: 1.25, width: 'calc(100% - 20px)', maxHeight: '94dvh' } } }}
      >
        <DialogTitle
          id={title}
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 19,
            py: 1,
            px: 2,
          }}
        >
          {left.label}
          <IconButton aria-label={t('compare.close')} onClick={() => setOpen(false)}>
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 2 }}>
          {open && <TrialLoader key={check.pmid} selection={check} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
