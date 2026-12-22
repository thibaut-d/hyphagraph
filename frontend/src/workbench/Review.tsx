import { useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Lock from '@mui/icons-material/LockOutlined';
import { DataTableCard, EmptyState, SectionCard, StatusBadge } from '../components/ui';
import { type Corpus, type Pair, type EvidenceScope, type Revision } from './model';
import { History } from './Audit';
import { DecisionEditor } from './DecisionEditor';
import { latest, unresolved } from './reviewCase';
import { useCopy } from './useCopy';
import { sourceLabel } from './evidence';

type Props = {
  corpus: Corpus;
  evidenceScope: EvidenceScope;
  events: Revision[];
  append: (e: Revision) => void;
  inspect: (id: string) => void;
  revealed: boolean;
  reveal: () => void;
};

export function Review(props: Props) {
  const { t } = useCopy();
  const { corpus, evidenceScope, events, inspect, revealed } = props;
  const [filter, setFilter] = useState('all');
  const [pending, setPending] = useState(false);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [sourceFilter, setSourceFilter] = useState('all');
  const [graph, setGraph] = useState(false);
  const [selected, select] = useState('');
  const small = useMediaQuery(useTheme().breakpoints.down('md'));
  const allowed = corpus.questions
    .flatMap((q) => q.assertions)
    .filter((a) => a.policy[evidenceScope].status === 'include');
  const admitted = corpus.pairs.filter((p) => allowed.some((a) => a.id === p.id));
  const pairs = admitted.filter((p) => p.match !== 'gap');
  const gaps = admitted.filter((p) => p.match === 'gap');
  const [coverage, setCoverage] = useState('');
  const sources = new Map(
    allowed.filter((a) => pairs.some((p) => p.id === a.id)).map((a) => [a.id, a.source]),
  );
  const visible = pairs.filter(
    (p) =>
      (!pending || unresolved(events, p)) &&
      (!criticalOnly || p.critical) &&
      (sourceFilter === 'all' || sources.get(p.id)?.id === sourceFilter) &&
      (filter === 'all' || filter === p.match),
  );
  const pair = visible.find((p) => p.id === selected) ?? visible[0];
  const open = (p: Pair) => {
    select(p.id);
    setGraph(true);
  };
  const source = (id: string) => sources.get(id)!.citation;
  if (!revealed)
    return (
      <SectionCard title={t('frozen')} subtitle={t('blind')}>
        <Stack gap={2} divider={<Divider />}>
          {pairs
            .filter((p) => p.human)
            .map((p) => (
              <Stack
                key={p.id}
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ sm: 'center' }}
                gap={1}
              >
                <Box flex={1}>
                  <Typography fontWeight={700}>
                    {p.id} · {t(p.human!)}
                  </Typography>
                  <Typography variant="body2">{source(p.id)}</Typography>
                </Box>
                <Button onClick={() => inspect(p.id)}>{t('readSource')}</Button>
              </Stack>
            ))}
          {!pairs.length && <Typography>{t('empty')}</Typography>}
          <Button
            sx={{ alignSelf: 'start' }}
            startIcon={<Lock />}
            variant="contained"
            onClick={props.reveal}
          >
            {t('reveal')}
          </Button>
        </Stack>
      </SectionCard>
    );
  const label = (p: Pair) => (
    <StatusBadge
      tone={p.critical ? 'error' : p.match === 'exact' ? 'success' : 'warning'}
      label={t(p.match) + (p.critical ? ' · ' + t('critical') : '')}
    />
  );
  const status = (p: Pair) => {
    const e = latest(events, p.id);
    return e ? t(e.action) : '—';
  };
  return (
    <Stack gap={2}>
      <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1.5}>
        <Button
          aria-pressed={!graph}
          variant={!graph ? 'contained' : 'outlined'}
          onClick={() => setGraph(false)}
        >
          {t('table')}
        </Button>
        <Button
          aria-pressed={graph}
          variant={graph ? 'contained' : 'outlined'}
          onClick={() => setGraph(true)}
        >
          {t('graph')}
        </Button>
        <TextField
          select
          size="small"
          sx={{ minWidth: 170 }}
          label={t('match')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {['all', ...new Set(pairs.map((p) => p.match))].map((k) => (
            <MenuItem key={k} value={k}>
              {t(k)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          sx={{ minWidth: 165 }}
          label={t('sources')}
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <MenuItem value="all">{t('all')}</MenuItem>
          {[...new Set(Array.from(sources.values(), (source) => source.id))].map((id) => (
            <MenuItem key={id} value={id}>
              {sourceLabel(Array.from(sources.values()).find((s) => s.id === id)!, t)}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Checkbox checked={criticalOnly} onChange={(e) => setCriticalOnly(e.target.checked)} />
          }
          label={t('critical')}
        />
        <FormControlLabel
          control={<Checkbox checked={pending} onChange={(e) => setPending(e.target.checked)} />}
          label={t('pendingOnly')}
        />
      </Stack>
      <Typography role="status" variant="body2">
        {t('unresolvedCount')} · {pairs.filter((p) => unresolved(events, p)).length}/{pairs.length}{' '}
        · {t('critical')} · {pairs.filter((p) => p.critical && unresolved(events, p)).length} ·{' '}
        {t('hidden')} · {corpus.pairs.length - admitted.length}
      </Typography>
      {!pair ? (
        <SectionCard>
          <EmptyState
            title={t(!pairs.length ? 'empty' : 'emptyList')}
            action={
              pairs.length ? (
                <Button
                  onClick={() => {
                    setFilter('all');
                    setSourceFilter('all');
                    setCriticalOnly(false);
                    setPending(false);
                  }}
                >
                  {t('restore')}
                </Button>
              ) : undefined
            }
          />
        </SectionCard>
      ) : graph ? (
        <SectionCard>
          <Stack gap={2}>
            <TextField
              select
              size="small"
              fullWidth
              label={t('subject')}
              value={pair.id}
              onChange={(e) => select(e.target.value)}
            >
              {visible.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.id} · {t(p.match)}
                </MenuItem>
              ))}
            </TextField>
            {label(pair)}
            <Comparison key={pair.id} {...props} pair={pair} />
          </Stack>
        </SectionCard>
      ) : small ? (
        <SectionCard>
          <Stack divider={<Divider />} gap={2}>
            {visible.map((p) => (
              <Box key={p.id}>
                {label(p)}
                <Typography fontWeight={700}>
                  {p.id} · H1 {status(p)}
                </Typography>
                <Typography>H0 · {t(p.human ?? 'absent')}</Typography>
                <Typography>A0 · {t(p.machine ?? 'absent')}</Typography>
                <Button onClick={() => open(p)}>
                  {t('view')} · {p.id}
                </Button>
                <Button onClick={() => inspect(p.id)}>{t('readSource')}</Button>
              </Box>
            ))}
          </Stack>
        </SectionCard>
      ) : (
        <DataTableCard aria-label={t('reviewTab')} dense>
          <TableHead>
            <TableRow>
              {[t('subject'), 'H0 · ' + t('manual'), 'A0 · ' + t('machine'), t('match'), 'H1'].map(
                (h) => (
                  <TableCell key={h} sx={{ whiteSpace: 'nowrap' }}>
                    {h}
                  </TableCell>
                ),
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.map((p) => (
              <TableRow key={p.id} hover>
                <TableCell sx={{ whiteSpace: 'nowrap', width: 155 }}>
                  <Button size="small" onClick={() => open(p)}>
                    {t('view')} · {p.id}
                  </Button>
                  <br />
                  <Button size="small" onClick={() => inspect(p.id)}>
                    {t('readSource')}
                  </Button>
                </TableCell>
                <TableCell>{t(p.human ?? 'absent')}</TableCell>
                <TableCell>{t(p.machine ?? 'absent')}</TableCell>
                <TableCell>{label(p)}</TableCell>
                <TableCell sx={{ minWidth: 82 }}>{status(p)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTableCard>
      )}
      {gaps.length > 0 && (
        <SectionCard title={t('coverageSeparate')}>
          <Typography variant="body2" color="text.secondary">
            {t('coverageSeparateHint')} · {t('pendingOnly')}{' '}
            {gaps.filter((g) => unresolved(events, g)).length}/{gaps.length}
          </Typography>
          {gaps.map((gap) => (
            <Stack key={gap.id} mt={1.5} gap={1.25} alignItems="start">
              {label(gap)}
              <Typography>
                R · {gap.id} · {t(gap.reference)}
              </Typography>
              <Button
                aria-expanded={coverage === gap.id}
                onClick={() => setCoverage(coverage === gap.id ? '' : gap.id)}
              >
                {t(coverage === gap.id ? 'close' : 'view')} · {gap.id}
              </Button>
              {coverage === gap.id && (
                <Box width="100%">
                  <Comparison {...props} pair={gap} />
                </Box>
              )}
            </Stack>
          ))}
        </SectionCard>
      )}
      <SectionCard>
        <History events={events.filter((e) => admitted.some((p) => p.id === e.id))} />
        <Typography mt={1} variant="body2">
          {t('session')}
        </Typography>
      </SectionCard>
    </Stack>
  );
}

function Comparison({
  pair: p,
  events,
  append,
  inspect,
  corpus,
  evidenceScope,
}: Props & { pair: Pair }) {
  const { t } = useCopy();
  const question = corpus.questions.find((q) => q.assertions.some((a) => a.id === p.id))!;
  const source = question.assertions.find((a) => a.id === p.id)!.source;
  const previous = latest(events, p.id);
  const original = p.human ? t(p.human) : undefined;
  const before = previous ? previous.after : original;
  return (
    <>
      {p.fault && <StatusBadge tone="error" label={t('fault')} />}
      {p.match === 'gap' && <Typography>{t('gapHint')}</Typography>}
      {p.branches && (
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" gap={2}>
          <Box
            sx={{
              flex: 1,
              p: 2,
              bgcolor: 'background.default',
              borderRadius: 1.5,
              fontWeight: 700,
            }}
          >
            {question.conditions.map((c) => t(c.name)).join(' ' + t(question.operator) + ' ')}
          </Box>
          <Typography color="primary" fontWeight={700}>
            {t(question.predicate)} · {t(question.junction)}
          </Typography>
          <Stack gap={1} flex={1}>
            {p.branches.map((b) => (
              <Box
                key={b.name}
                sx={{
                  p: 1.5,
                  border: 2,
                  borderColor: b.arms.length === 3 ? 'text.secondary' : 'primary.main',
                  borderStyle: b.arms.length === 3 ? 'solid' : 'dashed',
                  borderRadius: 1.5,
                }}
              >
                <Typography variant="body2" color="text.secondary">
                  {b.arms.join(' + ')}
                </Typography>
                <Typography fontWeight={700}>{t(b.name)}</Typography>
              </Box>
            ))}
          </Stack>
        </Stack>
      )}
      <Stack alignItems="center" gap={1}>
        <Button variant="outlined" onClick={() => inspect(p.id)}>
          {source.citation} · {t('readSource')}
        </Button>
        <Box sx={{ width: '100%', display: { xs: 'none', sm: 'block' }, height: 36 }}>
          <svg
            aria-hidden="true"
            viewBox="0 0 600 36"
            preserveAspectRatio="none"
            width="100%"
            height="36"
          >
            <path
              stroke="currentColor"
              fill="none"
              strokeWidth="2"
              d="M300 0 V15 H100 V36 M300 15 V36 M300 15 H500 V36"
              strokeDasharray={p.match === 'exact' ? undefined : '5 3'}
            />
          </svg>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(3,1fr)' },
            gap: 2,
            width: '100%',
          }}
        >
          {[
            [t('manual') + ' · H0', p.human],
            [t('machine') + ' · A0', p.machine],
            [t('reference') + ' · R', p.reference],
          ].map(([label, key]) => (
            <Box
              key={label}
              sx={{
                p: 2,
                bgcolor: 'background.default',
                borderRadius: 1.5,
                border: 1,
                borderStyle: key ? 'solid' : 'dashed',
                borderColor: key ? 'divider' : 'warning.main',
              }}
            >
              <Typography variant="body2" color="text.secondary">
                {label}
              </Typography>
              <Typography fontWeight={700}>{t(key ?? 'absent')}</Typography>
            </Box>
          ))}
        </Box>
        <Typography>↓</Typography>
        <Typography fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
          H1 · {t('working')} · {before ?? t('absent')}
        </Typography>
      </Stack>
      <Divider />
      <DecisionEditor
        pair={p}
        source={source}
        events={events}
        append={append}
        evidenceScope={evidenceScope}
      />
    </>
  );
}
