import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Close from '@mui/icons-material/CloseRounded';
import {
  Alert,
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
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { EvidenceChange } from '../../api/researchGraphs';
import {
  researchReviews,
  type ReviewDetail,
  type Comparison,
  type FindingDiff,
  type RecordedOpinion,
  type ImpactChoice,
} from '../../api/researchReviews';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';
import { articleLocation, articleUrl } from './readingTrail';

const key = 'compareEvidence.';
const summary = { cursor: 'pointer', color: 'primary.main', py: 1, fontWeight: 700 };
const inset = { borderLeft: 3, borderColor: 'primary.main', pl: 1.5 };
type Props = { item: ReviewDetail; change: EvidenceChange };
type Loaded = Props & { data: Comparison };

function Finding({ row, item, source }: { row: FindingDiff; item: ReviewDetail; source: boolean }) {
  const { t } = useTranslation();
  const reading = item.version.readings?.find((r) => r.evidence.pin.relation === row.relation);
  const ref = reading?.evidence.transcription_ref;
  const article =
    reading &&
    articleLocation({
      frozen: { source: reading.evidence.source_revision, relation: row.previous },
      transcription_ref: ref,
      evidence_context: { assertion_text: row.before?.assertion },
    });
  const changed = row.current !== row.previous;
  const match = (value: boolean | null) =>
    t(key + (value == null ? 'unknown' : value ? 'matched' : 'unmatched'));
  const fields = [
    'statistic',
    'timeframe',
    'measure',
    'comparator',
    'population',
    'direction',
    'assertion',
  ] as const;
  return (
    <Stack gap={1}>
      {source && (
        <Typography fontWeight={700}>{t(key + (row.selected ? 'selected' : 'omitted'))}</Typography>
      )}
      {source ? (
        <>
          <Stack sx={inset} gap={0.75}>
            <Typography variant="body2">
              {t(key + 'old')} · {match(row.matched_before)}
            </Typography>
            <Typography variant="body2" fontWeight={700}>
              {t(key + 'now')} · {match(row.matched_after)}
            </Typography>
            {row.before?.assertion && (
              <Typography variant="body2" lang="und">
                {row.before.assertion}
              </Typography>
            )}
          </Stack>
          {article && (
            <Link href={article.url} target="_blank" rel="noopener noreferrer">
              {t(key + 'article')} · {article.label || article.block}{' '}
              {article.kind === 'row' && '· ' + t('articleMatch.row', { n: article.position })}
            </Link>
          )}
        </>
      ) : (
        <>
          <Typography fontWeight={700} color={changed ? 'warning.main' : 'text.primary'}>
            {t(key + (!row.current ? 'missing' : changed ? 'changed' : 'unchanged'))}
          </Typography>
          {fields.map((f) => {
            const a = row.before?.[f],
              b = row.after?.[f];
            if (a === b || (!a && !b)) return null;
            return (
              <Stack key={f} gap={0.5} sx={inset}>
                <Typography variant="body2" fontWeight={700}>
                  {t(key + f)}
                </Typography>
                <Typography variant="body2">
                  {t(key + 'old')} · {a || '—'}
                </Typography>
                <Typography variant="body2">
                  {t(key + 'now')} · {b || '—'}
                </Typography>
              </Stack>
            );
          })}
          {row.before?.statistic && row.before.statistic === row.after?.statistic && (
            <Stack gap={0.25}>
              {row.before.measure && row.before.measure === row.after?.measure && (
                <Typography variant="body2">{row.before.measure}</Typography>
              )}
              <Typography fontWeight={700}>{row.before.statistic}</Typography>
            </Stack>
          )}
          {row.before?.timeframe && row.before.timeframe === row.after?.timeframe && (
            <Typography variant="body2">
              {t(key + 'timeframe')} · {row.before.timeframe}
            </Typography>
          )}
          {reading && (
            <Stack gap={0.5} sx={inset}>
              <Typography variant="body2" fontWeight={700}>
                {t(key + 'reading')}
              </Typography>
              <Typography variant="body2">{reading.wording}</Typography>
              {reading.support &&
                (reading.support.block && ref?.pmcid ? (
                  <Link
                    variant="body2"
                    href={articleUrl(ref.pmcid) + reading.support.block}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {reading.support.label}
                  </Link>
                ) : (
                  <Typography variant="body2">{reading.support.label}</Typography>
                ))}
            </Stack>
          )}
          <Box component="details">
            <Box component="summary" sx={summary}>
              {t(key + 'fields')}
            </Box>
            {fields.map(
              (f) =>
                row.before?.[f] && (
                  <Typography key={f} variant="body2" mb={1}>
                    {t(key + f)} · {row.before[f]}
                  </Typography>
                ),
            )}
            <Typography variant="body2">
              {row.previous} → {row.current || '—'}
            </Typography>
          </Box>
        </>
      )}
    </Stack>
  );
}

function Results({
  item,
  data,
  source,
}: {
  item: ReviewDetail;
  data: Comparison;
  source: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      {data.findings.map((row) => {
        const body = <Finding row={row} item={item} source={source} />;
        return row.selected ? (
          <Box key={row.relation}>{body}</Box>
        ) : (
          <Box component="details" key={row.relation}>
            <Box component="summary" sx={summary}>
              {t(key + 'omitted')} ·{' '}
              {row.before?.statistic || row.before?.measure || row.relation.slice(0, 8)}
            </Box>
            {body}
          </Box>
        );
      })}
    </>
  );
}

function Imports({ item, change, data }: Loaded) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const number = new Intl.NumberFormat(i18n.language);
  const added = data.before.length && !data.before.changed_length && data.after.changed_length;
  return (
    <Stack gap={1.5}>
      <Typography variant="body2" fontWeight={700}>
        {change.title} · {change.year}
      </Typography>
      <Stack gap={0.5}>
        {[data.before, data.after].map((part, i) => {
          const stamp = i ? change.current_date : change.previous_date;
          return (
            <Typography key={i} variant="body2">
              {stamp ? date.format(new Date(stamp)) : t(key + (i ? 'now' : 'old'))} ·{' '}
              {part.length == null
                ? t(key + 'unknown')
                : t(key + 'length', { n: number.format(part.length) })}
            </Typography>
          );
        })}
        <Typography fontWeight={700}>
          {t(
            key +
              (added
                ? 'added'
                : data.before.length == null || data.after.length == null
                  ? 'unknown'
                  : data.before.changed_length || data.after.changed_length
                    ? 'different'
                    : 'identical'),
          )}
        </Typography>
      </Stack>
      <Divider />
      <Results item={item} data={data} source />
      <Typography color="text.secondary" variant="body2">
        {t(key + 'limit')}
      </Typography>
      <Box component="details">
        <Box component="summary" sx={summary}>
          {t(key + 'span')}
        </Box>
        {[data.before, data.after].map((p, i) => (
          <Box key={i} mb={1}>
            <Typography fontWeight={700}>
              {t(key + (i ? 'now' : 'old'))} ·{' '}
              {p.length == null
                ? t(key + 'unknown')
                : t(key + 'length', { n: number.format(p.changed_length) })}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
              {p.excerpt}
              {Array.from(p.excerpt).length < p.changed_length ? '…' : ''}
            </Typography>
          </Box>
        ))}
        <Typography variant="body2">{t(key + 'spanHelp')}</Typography>
      </Box>
    </Stack>
  );
}

function Consequences({ item, data }: Loaded) {
  const { t } = useTranslation();
  const card = item.cards.find((c) => c.id === data.boundary.draft);
  const fields = new Set(
    card?.citations
      ?.filter((c) => data.findings.some((f) => f.relation === c.relation))
      .map((c) => c.field),
  );
  return (
    <Stack gap={1.25}>
      <Results item={item} data={data} source={false} />
      <Divider />
      {card ? (
        <>
          <Typography fontWeight={700}>
            {t(key + 'card')} · {card.question}
          </Typography>
          {(['wording', 'limits'] as const).map((f) => (
            <Stack key={f} gap={0.5} sx={fields.has(f) ? inset : {}}>
              {(f === 'limits' || fields.has(f)) && (
                <Typography variant="body2" fontWeight={700}>
                  {t('practitionerCard.' + f)}
                  {fields.has(f) && ' · ' + t(key + 'cited')}
                </Typography>
              )}
              <Typography variant="body2">{card[f]}</Typography>
            </Stack>
          ))}
          {!fields.size && <Typography variant="body2">{t(key + 'indirect')}</Typography>}
        </>
      ) : (
        <Typography>{t(key + 'noCard')}</Typography>
      )}
    </Stack>
  );
}

function Receipt({ record }: { record: RecordedOpinion }) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <Stack gap={1} sx={inset}>
      <Typography variant="body2">{date.format(new Date(record.created_at))}</Typography>
      <Typography fontWeight={700}>
        {t(key + 'graph')} · {t(key + record.graph)}
      </Typography>
      {record.card && (
        <Typography fontWeight={700}>
          {t(key + 'card')} · {t(key + record.card)}
        </Typography>
      )}
      <Typography>{record.reason}</Typography>
      <Box component="details">
        <Box component="summary" sx={summary}>
          {t(key + 'trace')}
        </Box>
        <Typography variant="body2">
          {t(key + 'actor')} · {record.actor_id || '—'}
        </Typography>
        <Typography variant="body2">
          {record.boundary.source} · {record.boundary.previous} → {record.boundary.current}
        </Typography>
        {record.boundary.findings.map((f) => (
          <Typography variant="body2" key={f.relation}>
            {t(key + (f.selected ? 'selected' : 'omitted'))} · {f.relation} · {f.previous} →{' '}
            {f.current || '—'}
          </Typography>
        ))}
        {record.boundary.draft && (
          <Typography variant="body2">
            {t(key + 'card')} · {record.boundary.draft}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

export function OpinionHistory({ item }: { item: ReviewDetail }) {
  const { t } = useTranslation();
  if (!item.opinions?.length) return null;
  return (
    <Box component="details" sx={{ overflowWrap: 'anywhere' }}>
      <Box component="summary" sx={summary}>
        {t(key + 'history')}
      </Box>
      <Stack gap={2}>
        {item.opinions.map((o) => (
          <Receipt key={o.token} record={o} />
        ))}
      </Stack>
    </Box>
  );
}

function Choice({
  label,
  value,
  choose,
  disabled,
}: {
  label: string;
  value: ImpactChoice | '';
  choose: (v: ImpactChoice) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Stack gap={1} role="group" aria-label={label}>
      <Typography fontWeight={700}>{label}</Typography>
      <Stack direction="row" gap={0.75} flexWrap="wrap">
        {(['retain', 'revise', 'uncertain'] as const).map((v) => (
          <Button
            sx={{ minHeight: 42, px: 1, flexGrow: 1 }}
            key={v}
            aria-pressed={value === v}
            disabled={disabled}
            onClick={() => choose(v)}
            variant={value === v ? 'contained' : 'outlined'}
          >
            {t(key + v)}
          </Button>
        ))}
      </Stack>
    </Stack>
  );
}

function CompareBody({ item, change, data, close }: { close: (saved: boolean) => void } & Loaded) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [graph, setGraph] = useState<ImpactChoice | ''>('');
  const [card, setCard] = useState<ImpactChoice | ''>('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<RecordedOpinion | null>(null);
  const [amend, setAmend] = useState(false);
  const hasCard = !!data.boundary.draft;
  const canSave = graph && (!hasCard || card) && reason.trim() && !busy && !failed;
  async function submit() {
    if (!canSave || !graph) return;
    setBusy(true);
    try {
      const result = await researchReviews.assess(item.id, change.source_id, {
        token: data.token,
        graph,
        card: card || null,
        reason: reason.trim(),
      });
      if (!result.opinion) throw new Error('Missing opinion');
      setSaved(result.opinion);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  const record = saved || data.opinion;
  return (
    <>
      <DialogTitle component="div" sx={{ px: 2, pt: 1.5, pb: 0 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="h6" component="h2" id="compare-title">
            {t(key + 'title')}
          </Typography>
          <IconButton aria-label={t(key + 'close')} disabled={busy} onClick={() => close(!!saved)}>
            <Close />
          </IconButton>
        </Stack>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {item.version.name}
        </Typography>
        <Tabs
          variant="fullWidth"
          value={step}
          onChange={(_, v) => setStep(v)}
          sx={{
            mt: 1,
            '& .MuiTab-root': { minWidth: 0, px: 0.25, fontSize: 14, textTransform: 'none' },
          }}
        >
          {['source', 'impact', 'advice'].map((tab, i) => (
            <Tab
              key={tab}
              label={t(key + tab)}
              id={'compare-tab-' + i}
              aria-controls="compare-content"
            />
          ))}
        </Tabs>
      </DialogTitle>
      <DialogContent
        dividers
        key={step}
        role="tabpanel"
        aria-labelledby={'compare-tab-' + step}
        id="compare-content"
        sx={{ overflowWrap: 'anywhere', px: 2.5 }}
      >
        {step === 0 ? (
          <Imports data={data} item={item} change={change} />
        ) : step === 1 ? (
          <Consequences data={data} item={item} change={change} />
        ) : (
          <Stack gap={2}>
            <Typography variant="body2">{t(key + 'advisory')}</Typography>
            {saved && <Alert severity="success">{t(key + 'saved')}</Alert>}
            {record && <Receipt record={record} />}
            {item.received &&
              !saved &&
              (record && !amend ? (
                <Button onClick={() => setAmend(true)}>{t(key + 'amend')}</Button>
              ) : (
                <>
                  <Choice
                    label={t(key + 'graph')}
                    value={graph}
                    choose={setGraph}
                    disabled={busy}
                  />
                  {hasCard ? (
                    <Choice label={t(key + 'card')} value={card} choose={setCard} disabled={busy} />
                  ) : (
                    <Typography>{t(key + 'noCard')}</Typography>
                  )}
                  <TextField
                    required
                    fullWidth
                    disabled={busy}
                    label={t(key + 'why')}
                    multiline
                    minRows={4}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    slotProps={{ htmlInput: { maxLength: 1200 } }}
                  />
                  {failed && <Alert severity="error">{t(key + 'error')}</Alert>}
                  <Button variant="contained" disabled={!canSave} onClick={submit}>
                    {t(key + 'save')}
                  </Button>
                </>
              ))}
            {!item.received && !record && <Typography>{t(key + 'waiting')}</Typography>}
          </Stack>
        )}
        {step < 2 && (
          <Button sx={{ mt: 2 }} fullWidth variant="outlined" onClick={() => setStep(step + 1)}>
            {t(key + (step ? (item.received && !data.opinion ? 'give' : 'next') : 'check'))}
          </Button>
        )}
      </DialogContent>
    </>
  );
}

function LoadComparison({ item, change, close }: Props & { close: (saved: boolean) => void }) {
  const { t } = useTranslation();
  const request = useAsyncResource({
    deps: [item.id, change.source_id],
    load: async () => {
      const data = await researchReviews.compare(item.id, change.source_id);
      if (
        data.boundary.previous !== change.previous ||
        data.boundary.current !== change.current ||
        data.boundary.draft !== (item.cards.find((c) => c.submitted_at)?.id ?? null)
      )
        throw new Error('Stale review');
      return data;
    },
  });
  if (!request.data || request.loading)
    return (
      <DialogContent>
        <ReadingState request={request} />
        <Button onClick={() => close(false)}>{t(key + 'close')}</Button>
      </DialogContent>
    );
  return <CompareBody item={item} change={change} data={request.data} close={close} />;
}

export function CompareEditions({
  item,
  change,
  refresh,
}: Props & { refresh?: () => Promise<void> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down('sm'));
  return (
    <>
      <Button variant="outlined" onClick={() => setOpen(true)}>
        {t(key + 'open')}
      </Button>
      <Dialog
        aria-labelledby="compare-title"
        open={open}
        fullWidth
        maxWidth="sm"
        fullScreen={small}
        onClose={() => {
          setOpen(false);
          void refresh?.();
        }}
      >
        {open && (
          <LoadComparison
            item={item}
            change={change}
            close={(saved) => {
              setOpen(false);
              if (saved) void refresh?.();
            }}
          />
        )}
      </Dialog>
    </>
  );
}
