import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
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
import { primaryCheck, checkVisit, type TrialCheck, type Visit } from './primaryReport';
import type { Plot, PlotRow } from './contributions';

function OriginalResults({ check }: { check: TrialCheck }) {
  const { t, i18n } = useTranslation();
  const [visit, setVisit] = useState<Visit>('month');
  const { report } = check;
  const current = checkVisit(check, visit);
  const number = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const fmt = (n: number) => number.format(n);
  const pair = (values: readonly number[]) => values.map(fmt).join(' / ');
  const scope = t('original.' + report.id + '.scale');
  const heading = (key: string) => (
    <Typography component="h3" fontSize={16} fontWeight={700}>
      {t('original.' + key)}
    </Typography>
  );
  const estimate = (name: string, label: string, published: number, value?: typeof current.ye) => (
    <Box>
      <Stack direction="row" justifyContent="space-between" gap={1} alignItems="baseline">
        <Typography fontSize={15} fontWeight={700}>
          {name}
        </Typography>
        <Typography variant="body2">{t('original.printed', { value: fmt(published) })}</Typography>
      </Stack>
      <Typography variant="body2">{label}</Typography>
      <Typography variant="body2" fontWeight={700}>
        {value
          ? t(value.agrees ? 'original.same' : 'original.other', { value: fmt(value.value) })
          : t('original.noSD')}
      </Typography>
    </Box>
  );
  return (
    <Stack gap={1.75} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      <Stack gap={0.75}>
        {heading(report.id + '.scale')}
        <Typography variant="body2">{t('original.' + report.id + '.design')}</Typography>
        <Link
          href={'https://doi.org/' + report.doi}
          target="_blank"
          rel="noopener noreferrer"
          fontSize={14}
          fontWeight={700}
        >
          {t('original.table', { n: report.table, page: report.page })} ↗
        </Link>
      </Stack>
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
              minHeight: 44,
              textTransform: 'none',
              fontSize: 14,
              fontWeight: 700,
            },
          }}
        >
          <ToggleButton value="end">{t('original.end')}</ToggleButton>
          <ToggleButton value="month">{t('original.month')}</ToggleButton>
        </ToggleButtonGroup>
        <Box
          component="table"
          aria-label={scope}
          sx={{
            width: '100%',
            fontSize: 14,
            borderCollapse: 'collapse',
            '& th, & td': { py: 0.65, textAlign: 'right', borderBottom: 1, borderColor: 'divider' },
            '& th:first-of-type': { textAlign: 'left' },
          }}
        >
          <thead>
            <tr>
              <th scope="col">{t('original.mean')}</th>
              <th scope="col">
                {t('original.treatment')} ({report.arms[0]})
              </th>
              <th scope="col">
                {t('original.control')} ({report.arms[1]})
              </th>
            </tr>
          </thead>
          <tbody>
            {(['baseline', visit, 'change'] as const).map((key) => {
              const values = key === 'change' ? current.changes : report[key].means;
              return (
                <tr key={key}>
                  <th scope="row">{t('original.' + key)}</th>
                  <td>{fmt(values[0])}</td>
                  <td>{fmt(values[1])}</td>
                </tr>
              );
            })}
          </tbody>
        </Box>
      </Stack>
      <Stack gap={1.2} aria-live="polite" sx={{ bgcolor: 'action.hover', borderRadius: 2, p: 1.5 }}>
        {heading('check')}
        {estimate('Jin · 3A', t('original.g'), check.jin.row.smd, current.jin)}
        {estimate('Ye · S2', t('original.d'), check.ye.row.smd, current.ye)}
        <Typography variant="body2">
          {t(
            current.jin?.agrees && current.ye.agrees
              ? 'original.caution'
              : current.jin
                ? 'original.disagree'
                : 'original.limit',
          )}
        </Typography>
      </Stack>
      <Typography variant="body2">{t('original.' + report.id + '.note')}</Typography>
      <Box component="details">
        <Box
          component="summary"
          sx={{
            fontSize: 15,
            color: 'primary.main',
            cursor: 'pointer',
            fontWeight: 700,
            minHeight: 44,
            py: 1,
          }}
        >
          {t('original.method')}
        </Box>
        <Stack gap={1.25}>
          <Typography variant="body2">{t('original.formula')}</Typography>
          <Typography variant="body2">
            {t('original.changes', {
              means: pair(report.jin.means),
              sd: pair(report.jin.deviations),
            })}
          </Typography>
          <Typography variant="body2">
            {t('original.scores', { sd: pair(report[visit].deviations) })}
          </Typography>
          <Typography variant="body2">{t('original.correction')}</Typography>
          <Typography variant="body2">{t('original.duration')}</Typography>
          <Stack direction="row" gap={2} flexWrap="wrap" fontSize={14}>
            <Link href={check.jin.plot.url} target="_blank" rel="noopener noreferrer">
              Jin · 3A ↗
            </Link>
            <Link href={check.ye.plot.url} target="_blank" rel="noopener noreferrer">
              Ye · S2 ↗
            </Link>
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
    </Stack>
  );
}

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
          <OriginalResults check={check} />
        </DialogContent>
      </Dialog>
    </>
  );
}
