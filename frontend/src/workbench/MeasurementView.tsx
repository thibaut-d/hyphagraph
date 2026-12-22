import { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Table,
  TableHead,
  TableBody,
  TableCell,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import ArrowForward from '@mui/icons-material/ArrowForwardRounded';
import Check from '@mui/icons-material/CheckRounded';
import Hub from '@mui/icons-material/HubOutlined';
import { SectionCard } from '../components/ui';
import { costPerMillion, focusMeasure, measurement, sameMeasure } from './measurements';
import type { Question } from './model';
import type { ReadingProps } from './Reading';
import { useCopy } from './useCopy';

export function MeasurePicker({
  q,
  selection,
  change,
}: Pick<ReadingProps, 'q' | 'selection' | 'change'>) {
  const { t } = useCopy();
  const { measure } = measurement(q, selection.focus);
  return (
    <TextField
      fullWidth
      size="small"
      select
      label={t('measureLabel')}
      value={measure.key}
      sx={{ '& .MuiSelect-select': { py: 1.45 } }}
      onChange={(event) => change(focusMeasure(q, selection, event.target.value))}
    >
      {q.series!.measures.map((m) => (
        <MenuItem key={m.key} value={m.key} sx={{ minHeight: 44 }}>
          {t(m.ratePerSecond ? 'throughputOption' : m.label)}
        </MenuItem>
      ))}
    </TextField>
  );
}

export function PairValues({
  q,
  id,
  compact = false,
}: {
  q: Question;
  id: string;
  compact?: boolean;
}) {
  const { t, lang } = useCopy();
  const { observation, measure } = measurement(q, id);
  const max =
    measure.scaleMax ?? Math.max(...sameMeasure(q, id).flatMap((a) => a.observation!.values));
  const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: measure.digits });
  return (
    <Stack gap={compact ? 0.5 : 1.5} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {q.conditions.map((term, index) => {
        const value = observation.values[index];
        return (
          <Box key={term.name}>
            <Stack
              direction="row"
              flexWrap="wrap"
              alignItems="baseline"
              columnGap={1}
              justifyContent="space-between"
            >
              <Typography fontSize={compact ? 14 : 15} fontWeight={600}>
                {t(term.name)}
              </Typography>
              <Typography fontSize={compact ? 14 : 16} fontWeight={700}>
                {fmt.format(value)} {t(measure.unit)}
              </Typography>
            </Stack>
            {!compact && (
              <Box
                aria-hidden="true"
                sx={{ mt: 0.6, height: 8, borderRadius: 2, bgcolor: 'action.hover' }}
              >
                <Box
                  sx={{
                    height: '100%',
                    borderRadius: 2,
                    width: max ? (value / max) * 100 + '%' : '0%',
                    bgcolor: index === 0 ? 'primary.main' : 'info.main',
                  }}
                />
              </Box>
            )}
          </Box>
        );
      })}
    </Stack>
  );
}

export function MeasureProtocol({ q, id }: { q: Question; id: string }) {
  const { t } = useCopy();
  const { measure, observation: o } = measurement(q, id);
  return (
    <Stack gap={1}>
      <Typography component="h3" fontSize={16} fontWeight={700}>
        {t(measure.label)} · {t(o.protocol)}
      </Typography>
      <Typography variant="body2">
        {t(measure.definition)} {t(measure.better === 'lower' ? 'preferLower' : 'preferHigher')}
      </Typography>
      <PairValues q={q} id={id} />
      <Typography>{t(o.details)}</Typography>
      {o.versions?.map((version, i) => (
        <Box key={version} sx={{ overflowWrap: 'anywhere' }}>
          <Typography variant="body2" fontWeight={700}>
            {version}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {o.preprocessing?.[i]}
          </Typography>
        </Box>
      ))}
      <Typography variant="body2" color="text.secondary">
        {t(measure.limit)}
      </Typography>
    </Stack>
  );
}

export function ProtocolPicker({
  q,
  selection: s,
  change,
}: Pick<ReadingProps, 'q' | 'selection' | 'change'>) {
  const { t } = useCopy();
  const rows = sameMeasure(q, s.focus);
  if (rows.length === 1)
    return (
      <Typography fontWeight={700} fontSize={15}>
        {t(rows[0].observation!.protocol)}
      </Typography>
    );
  if (rows.length > 2)
    return (
      <TextField
        select
        size="small"
        fullWidth
        label={t('testProtocolRole')}
        value={s.focus}
        sx={{ '& .MuiSelect-select': { py: 1.45, whiteSpace: 'normal', height: 'auto' } }}
        onChange={(event) => change({ focus: event.target.value, node: undefined })}
      >
        {rows.map((a) => (
          <MenuItem key={a.id} value={a.id} sx={{ minHeight: 44, whiteSpace: 'normal' }}>
            {t(a.observation!.protocol)}
          </MenuItem>
        ))}
      </TextField>
    );
  return (
    <ToggleButtonGroup
      fullWidth
      exclusive
      aria-label={t('testProtocolRole')}
      value={s.focus}
      onChange={(_, focus) => {
        if (focus) change({ focus, node: undefined });
      }}
      sx={{
        '& .MuiToggleButton-root': {
          minHeight: 44,
          px: 1,
          py: 0.75,
          textTransform: 'none',
          color: 'text.secondary',
          fontWeight: 700,
        },
        '& .MuiToggleButton-root.Mui-selected': {
          color: 'primary.main',
          bgcolor: 'action.selected',
          borderColor: 'primary.main',
        },
      }}
    >
      {rows.map((a) => (
        <ToggleButton key={a.id} value={a.id}>
          {t(a.observation!.protocol)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

function RateScenario({ q, id }: { q: Question; id: string }) {
  const { t, lang } = useCopy();
  const [input, setInput] = useState('');
  const rate = Number(input.trim().replace(',', '.'));
  const invalid =
    !!input && (!/^\d{1,7}([.,]\d{1,6})?$/.test(input.trim()) || !Number.isFinite(rate));
  const { observation } = measurement(q, id);
  const currency = new Intl.NumberFormat(lang, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 4,
  });
  return (
    <Stack gap={1.5} sx={{ bgcolor: 'background.default', p: 2, borderRadius: 2 }}>
      <Typography component="h3" fontWeight={700}>
        {t('rateQuestion')}
      </Typography>
      <Typography variant="body2">{t('rateLimits')}</Typography>
      <TextField
        label={t('rateInput')}
        size="small"
        fullWidth
        value={input}
        onChange={(e) => setInput(e.target.value)}
        error={invalid}
        helperText={invalid ? t('rateError') : undefined}
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
      />
      <Stack role="status" gap={0.75}>
        {input &&
          !invalid &&
          q.conditions.map((term, i) => (
            <Stack direction="row" justifyContent="space-between" flexWrap="wrap" key={term.name}>
              <Typography variant="body2">{t(term.name)}</Typography>
              <Typography fontWeight={700}>
                {currency.format(costPerMillion(rate, observation.values[i]))}
              </Typography>
            </Stack>
          ))}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t('rateFormula')}
      </Typography>
    </Stack>
  );
}

export function MeasureSource({
  q,
  id,
  inspect,
}: {
  q: Question;
  id: string;
  inspect: ReadingProps['inspect'];
}) {
  const { t } = useCopy();
  const {
    item: { source },
  } = measurement(q, id);
  return (
    <Button
      onClick={() => inspect(id)}
      aria-haspopup="dialog"
      endIcon={<ArrowForward />}
      aria-label={[t('readSource'), id, source.publication!.issuer, t(source.locator!)].join(' · ')}
      sx={{ minHeight: 44, px: 0.5, alignSelf: 'start', textAlign: 'left' }}
    >
      {source.publication!.issuer} · {t(source.locator!)}
    </Button>
  );
}

function ProtocolTable({ q, selection: s, change }: ReadingProps) {
  const { t, lang } = useCopy();
  const { measure } = measurement(q, s.focus);
  const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: measure.digits });
  return (
    <Table
      size="small"
      aria-label={t(measure.label)}
      sx={{
        tableLayout: 'fixed',
        fontVariantNumeric: 'tabular-nums',
        '& .MuiTableCell-root': {
          px: 0.4,
          py: 0.5,
          whiteSpace: 'normal',
          wordBreak: 'normal',
          lineHeight: 1.35,
          fontSize: { xs: 14, sm: 15 },
        },
        '& .MuiTableCell-head': {
          fontSize: { xs: 13, sm: 14 },
          '@media (max-width: 359px)': { fontSize: 12, px: 0.125 },
          letterSpacing: 0,
          fontWeight: 700,
          color: 'text.secondary',
          textTransform: 'none',
        },
      }}
    >
      <TableHead>
        <TableRow>
          <TableCell width="33%">{t('testProtocolRole')}</TableCell>
          {q.conditions.map((c) => (
            <TableCell key={c.name} align="right" scope="col">
              {t(c.name)}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {sameMeasure(q, s.focus).map((a) => {
          const active = a.id === s.focus;
          const o = a.observation!;
          return (
            <TableRow selected={active} key={a.id}>
              <TableCell component="th" scope="row">
                <Button
                  aria-pressed={active}
                  onClick={() => change({ focus: a.id, node: o.protocol })}
                  sx={{
                    minHeight: 44,
                    px: 0,
                    py: 0.5,
                    justifyContent: 'start',
                    textAlign: 'left',
                    fontSize: 14,
                    '@media (max-width: 359px)': { fontSize: 13 },
                    lineHeight: 1.35,
                    width: '100%',
                  }}
                >
                  {active && <Check sx={{ fontSize: 16, mr: 0.5 }} />}
                  {t(o.protocol)}
                </Button>
              </TableCell>
              {o.values.map((n, i) => (
                <TableCell key={i} align="right" sx={{ fontWeight: 600 }}>
                  {fmt.format(n)} {t(measure.unit)}
                </TableCell>
              ))}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export function MeasurementView(props: ReadingProps) {
  const { q, selection: s, change, inspect } = props;
  const { t } = useCopy();
  const { measure, item } = measurement(q, s.focus);
  const practice = s.reading === 'card';
  const rows = sameMeasure(q, s.focus);
  const select = (focus: string) =>
    change({ reading: 'hyper', focus, node: undefined, reviewLayer: 'findings' }, true);
  return (
    <SectionCard>
      <Stack gap={1.75} maxWidth={760} mx="auto">
        <MeasurePicker {...props} />
        <Typography variant="body2" color="text.secondary">
          {t(measure.definition)} {t(measure.better === 'lower' ? 'preferLower' : 'preferHigher')}
        </Typography>
        {practice ? (
          <>
            <ProtocolPicker {...props} />
            <Stack gap={1.25} aria-live="polite">
              <Typography variant="body2" color="text.secondary">
                {t('pairAccording', {
                  source: item.source.publication!.issuer,
                  year: item.source.publication!.year,
                })}
              </Typography>
              <Typography
                component="h2"
                fontSize={{ xs: 19, sm: 22 }}
                lineHeight={1.35}
                fontWeight={700}
              >
                {t(item.statement)}
              </Typography>
              <PairValues q={q} id={s.focus} />
            </Stack>
            <MeasureSource q={q} inspect={inspect} id={s.focus} />
            <Divider />
            <Typography lineHeight={1.55}>{t(measure.limit)}</Typography>
          </>
        ) : (
          <>
            {rows.length > 1 ? (
              <ProtocolTable {...props} />
            ) : (
              <>
                <ProtocolPicker {...props} />
                <PairValues q={q} id={s.focus} compact />
              </>
            )}
            <Stack
              direction="row"
              flexWrap="wrap"
              alignItems="center"
              justifyContent="space-between"
            >
              <MeasureSource q={q} id={s.focus} inspect={inspect} />
              <Button
                sx={{ minHeight: 44 }}
                startIcon={<Hub />}
                aria-label={t('hyper') + ' · ' + s.focus}
                onClick={() => select(s.focus)}
              >
                {t('hyper')}
              </Button>
            </Stack>
            <Typography fontWeight={600}>{t(measure.limit)}</Typography>
            <Stack gap={0.75} aria-live="polite">
              <Typography component="h3" fontWeight={700}>
                {t(item.observation!.protocol)} · {item.id}
              </Typography>
              <Typography variant="body2">{t(item.observation!.details)}</Typography>
            </Stack>
          </>
        )}
        {measure.ratePerSecond && <RateScenario q={q} id={s.focus} />}
        <Typography variant="body2" color="text.secondary">
          {t('measureDraft')}
        </Typography>
      </Stack>
    </SectionCard>
  );
}
