import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import { researchGraphs, type EvidenceChange, type GraphFieldEdit } from '../../api/researchGraphs';
import {
  researchReviews,
  type ReviewDetail,
  type Comparison,
  type FindingDiff,
} from '../../api/researchReviews';
import type { CorrectionField } from '../../api/findingRequests';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';
import { articleUrl } from './readingTrail';
import { SectionCard } from '../ui';

const key = 'graphEdit.';
const names = {
  timeframe: 'timeframe',
  comparator: 'comparator',
  outcome_measure: 'measure',
} as const;
const available = (r: FindingDiff) =>
  (Object.keys(names) as CorrectionField[]).filter((f) => r.after?.[names[f]]);
type Props = { item: ReviewDetail; change: EvidenceChange };
export function PrepareAmendment({ item, change }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const opinion = item.opinions?.find((o) => o.boundary.source === change.source_id);
  if (
    item.received ||
    !item.version.can_reassess ||
    item.version.changes?.some((c) => c.reselect) ||
    !change.selected.length ||
    opinion?.graph !== 'revise' ||
    opinion.boundary.previous !== change.previous ||
    opinion.boundary.current !== change.current
  )
    return null;
  return (
    <>
      <Button variant="contained" onClick={() => setOpen(true)}>
        {t(key + 'start')}
      </Button>
      <Dialog
        open={open}
        fullWidth
        maxWidth="sm"
        fullScreen={small}
        aria-labelledby="amend-title"
        onClose={() => setOpen(false)}
      >
        {open && <LoadForm item={item} change={change} close={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

type Editing = Props & { close: () => void };
function LoadForm({ item, change, close }: Editing) {
  const { t } = useTranslation();
  const request = useAsyncResource({
    deps: [item.id, change.source_id],
    load: () => researchReviews.compare(item.id, change.source_id),
  });
  const [target, setTarget] = useState('');
  const data = request.data;
  const rows =
    data?.findings.filter((r) => r.selected && r.previous === r.current && available(r).length) ??
    [];
  const row = rows.find((r) => r.relation === target) ?? rows[0];
  const valid =
    data?.opinion?.graph === 'revise' &&
    data.opinion.token ===
      item.opinions?.find((o) => o.boundary.source === change.source_id)?.token;
  return (
    <>
      <DialogTitle id="amend-title">{t(key + 'start')}</DialogTitle>
      {data && valid && row ? (
        <Editor
          key={row.relation}
          data={data}
          row={row}
          rows={rows}
          choose={setTarget}
          item={item}
          close={close}
        />
      ) : (
        <DialogContent>
          <ReadingState request={request} />
          {data && <Alert severity="warning">{t(key + 'unavailable')}</Alert>}
          <Button onClick={close}>{t('savedGraphs.cancel')}</Button>
        </DialogContent>
      )}
    </>
  );
}

type FormProps = {
  item: ReviewDetail;
  row: FindingDiff;
  rows: FindingDiff[];
  data: Comparison;
  choose: (id: string) => void;
  close: () => void;
};
function Editor({ item, row, rows, data, choose, close }: FormProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reading = item.version.readings?.find((r) => r.evidence.pin.relation === row.relation);
  const focus = reading?.evidence.focus;
  const fields = available(row);
  const [field, setField] = useState<CorrectionField>(
    focus && fields.includes(focus) ? focus : fields[0],
  );
  const [value, setValue] = useState(focus === field ? (reading?.wording ?? '') : '');
  const [reason, setReason] = useState('');
  const [label, setLabel] = useState(reading?.support?.label ?? '');
  const pmcid = reading?.evidence.transcription_ref?.pmcid;
  const [block, setBlock] = useState(reading?.support?.block ?? '');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const original = row.after?.[names[field]];
  const valid =
    value.trim() &&
    value.trim() !== original?.trim() &&
    reason.trim() &&
    label.trim() &&
    (!block || /^[a-zA-Z0-9._:-]{1,160}$/.test(block));
  async function save() {
    if (!data.opinion || !valid || busy) return;
    setBusy(true);
    try {
      const next = await researchGraphs.correctField(item.id, item.version, row.relation, {
        opinion_token: data.opinion.token,
        field,
        value: value.trim(),
        reason: reason.trim(),
        support: { label: label.trim(), block: block || null },
      });
      navigate('/?prepare=' + next.graph_id);
      document.scrollingElement?.scrollTo?.(0, 0);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <>
      <DialogContent dividers>
        <Stack gap={2.25} sx={{ overflowWrap: 'anywhere' }}>
          <Stack gap={0.5}>
            <Typography fontWeight={700}>{item.version.name}</Typography>
            <Typography variant="body2">
              {t(key + 'private', { n: item.version.number + 1 })}
            </Typography>
            <Box component="details">
              <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 0.75 }}>
                {t(key + 'request')}
              </Box>
              <Typography variant="body2">{data.opinion?.reason}</Typography>
            </Box>
          </Stack>
          {rows.length > 1 && (
            <TextField
              select
              label={t('compareEvidence.selected')}
              value={row.relation}
              onChange={(e) => choose(e.target.value)}
            >
              {rows.map((r) => (
                <MenuItem key={r.relation} value={r.relation} sx={{ whiteSpace: 'normal' }}>
                  {[
                    r.after?.measure,
                    r.after?.timeframe,
                    r.after?.statistic,
                    r.relation.slice(0, 8),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            select
            label={t(key + 'field')}
            value={field}
            onChange={(e) => {
              const next = e.target.value as CorrectionField;
              setField(next);
              setValue(next === focus ? (reading?.wording ?? '') : '');
              setReason('');
            }}
          >
            {fields.map((f) => (
              <MenuItem key={f} value={f}>
                {t(key + f)}
              </MenuItem>
            ))}
          </TextField>
          <Stack gap={0.5}>
            <Typography variant="body2" fontWeight={700}>
              {t(key + 'original')}
            </Typography>
            <Typography variant="body2">{original}</Typography>
          </Stack>
          <TextField
            multiline
            minRows={2}
            required
            label={t(key + 'value')}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 1500 } }}
          />
          <TextField
            multiline
            minRows={2}
            required
            label={t(key + 'reason')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 1500 } }}
          />
          <TextField
            multiline
            required
            label={t(key + 'locator')}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 360 } }}
          />
          {pmcid && (
            <Box>
              <Link target="_blank" rel="noopener noreferrer" href={articleUrl(pmcid) + block}>
                {t(key + 'verify')} · {pmcid}
              </Link>
              <Box component="details">
                <Box component="summary" sx={{ cursor: 'pointer', py: 1 }}>
                  {t(key + 'anchor')}
                </Box>
                <TextField
                  size="small"
                  value={block}
                  label={t(key + 'block')}
                  error={!!block && !/^[a-zA-Z0-9._:-]{1,160}$/.test(block)}
                  onChange={(e) => setBlock(e.target.value)}
                />
              </Box>
            </Box>
          )}
          {failed && <Alert severity="error">{t(key + 'failed')}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5, flexWrap: 'wrap' }}>
        <Button disabled={busy} onClick={close}>
          {t('savedGraphs.cancel')}
        </Button>
        <Button disabled={!valid || busy || failed} variant="contained" onClick={save}>
          {t(key + 'save')}
        </Button>
      </DialogActions>
    </>
  );
}

export function FieldChanges({
  edits,
  accepted = false,
}: {
  edits?: GraphFieldEdit[];
  accepted?: boolean;
}) {
  const { t, i18n } = useTranslation();
  if (!edits?.length) return null;
  return (
    <SectionCard title={t(key + (accepted ? 'retained' : 'diff'))}>
      {edits.map((edit) => {
        const pin = edit.evidence.pin;
        const pmcid = edit.evidence.transcription_ref?.pmcid;
        return (
          <Stack key={pin.relation} gap={1.25} sx={{ overflowWrap: 'anywhere' }}>
            <Typography variant="body2" fontWeight={700}>
              {t(key + edit.field)} · {t(key + 'original')}
            </Typography>
            <Typography variant="body2">{edit.original}</Typography>
            <Stack gap={0.5} sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.25 }}>
              <Typography variant="body2" fontWeight={700}>
                {t(key + 'value')}
              </Typography>
              <Typography>{edit.value}</Typography>
            </Stack>
            <Typography variant="body2">
              <strong>{t(key + 'reason')} · </strong>
              {edit.reason}
            </Typography>
            {pmcid && edit.support.block ? (
              <Link
                href={articleUrl(pmcid) + edit.support.block}
                target="_blank"
                rel="noopener noreferrer"
              >
                {edit.support.label}
              </Link>
            ) : (
              <Typography>{edit.support.label}</Typography>
            )}
            {edit.evidence.context?.statistical_support && (
              <Typography variant="body2">
                {t(key + 'same')} · {edit.evidence.context.statistical_support}
              </Typography>
            )}
            <Box component="details">
              <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 0.75 }}>
                {t(key + 'trace')}
              </Box>
              <Stack gap={1}>
                <Typography variant="body2">{edit.evidence.title}</Typography>
                <Typography variant="body2">{edit.evidence.original}</Typography>
                <Typography variant="body2">
                  {t('reviewGraph.author')} · {edit.author_id} ·{' '}
                  {new Date(edit.created_at).toLocaleString(i18n.language)}
                </Typography>
                <Typography variant="body2">
                  {t('workGraph.revision')} · {pin.relation} · {pin.revision}
                </Typography>
                <Typography variant="body2">
                  {edit.previous_source} → {edit.evidence.source_revision}
                </Typography>
                <Typography variant="body2">
                  {t('compareEvidence.advice')} · {edit.opinion_token}
                </Typography>
                <Link
                  component={RouterLink}
                  to={
                    '/?review=' + edit.review_id + '&topic=' + edit.evidence.entity_id + '&work=1'
                  }
                >
                  {t(key + 'origin', { n: edit.based_on })}
                </Link>
              </Stack>
            </Box>
          </Stack>
        );
      })}
    </SectionCard>
  );
}
