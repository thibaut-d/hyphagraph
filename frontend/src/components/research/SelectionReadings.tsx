import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  MenuItem,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  researchGraphs,
  type GraphSnapshot,
  type SelectedReading,
  type FindingRef,
} from '../../api/researchGraphs';
import type { FindingRequest } from '../../api/findingRequests';
import type { CitedCardText, Citation, ReviewDetail } from '../../api/researchReviews';
import { ErrorCode } from '../../utils/errorHandler';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { SectionCard } from '../ui';
import { FrozenEvidence, RecordedField } from './Contribute';
import { ReadingState } from './ReadingState';

const key = 'selectionReading.';
function articleUrl(pmcid?: string | null) {
  return pmcid ? 'https://pmc.ncbi.nlm.nih.gov/articles/' + pmcid + '/#' : '';
}

export function AttachProposal({ item, disabled }: { item: FindingRequest; disabled: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outlined" disabled={disabled} onClick={() => setOpen(true)}>
        {t(key + 'attach')}
      </Button>
      {open && <ChooseSelection item={item} close={() => setOpen(false)} />}
    </>
  );
}

function ChooseSelection({ item, close }: { item: FindingRequest; close: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const entity = item.evidence.entity_id;
  const library = useAsyncResource({ deps: [entity], load: () => researchGraphs.library(entity) });
  const [id, setId] = useState('');
  const [name, setName] = useState(item.evidence.title.slice(0, 120));
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const prefix = articleUrl(item.evidence.transcription_ref?.pmcid);
  const block = url.trim().startsWith(prefix) ? url.trim().slice(prefix.length) : '';
  const invalid = !!url.trim() && (!label.trim() || !/^[a-zA-Z0-9._:-]{1,160}$/.test(block));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const target = library.data?.find((graph) => graph.graph_id === id);
  async function save() {
    if (busy || invalid || (id && !target)) return;
    setBusy(true);
    setFailure('');
    try {
      const graph = await researchGraphs.selectProposal(item.id, {
        ...(target
          ? { graph_id: target.graph_id, expected_version: target.number }
          : { name: name.trim() }),
        support: label.trim() ? { label: label.trim(), block: block || null } : undefined,
      });
      navigate('/?prepare=' + graph.graph_id);
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
      setFailure(
        code === ErrorCode.VALIDATION_ERROR
          ? 'draftCorrection.changed'
          : code === ErrorCode.DATABASE_CONSTRAINT_VIOLATION
            ? key + 'conflict'
            : key + 'failed',
      );
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : close}
      aria-labelledby="attach-title"
    >
      <DialogTitle id="attach-title">{t(key + 'attach')}</DialogTitle>
      <DialogContent>
        <Stack gap={2} mt={1} sx={{ overflowWrap: 'anywhere' }}>
          <Typography fontWeight={700}>{item.proposal}</Typography>
          <Typography variant="body2">{t(key + 'hint')}</Typography>
          <ReadingState request={library} />
          {library.data && (
            <>
              {!!library.data.length && (
                <TextField
                  select
                  label={t(key + 'destination')}
                  value={id || 'new'}
                  disabled={busy}
                  onChange={(event) =>
                    setId(event.target.value === 'new' ? '' : event.target.value)
                  }
                >
                  <MenuItem value="new">{t(key + 'new')}</MenuItem>
                  {library.data.map((graph) => (
                    <MenuItem
                      key={graph.graph_id}
                      value={graph.graph_id}
                      sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                    >
                      {graph.name} · {t('savedGraphs.version', { number: graph.number })}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {target ? (
                <Typography variant="body2">
                  {t(key + 'append', { number: target.number + 1 })}
                </Typography>
              ) : (
                <TextField
                  label={t('savedGraphs.name')}
                  multiline
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={busy}
                  slotProps={{ htmlInput: { maxLength: 120 } }}
                />
              )}
            </>
          )}
          <Box component="details">
            <Box component="summary" sx={{ cursor: 'pointer', py: 1, color: 'primary.main' }}>
              {t(key + 'extra')}
            </Box>
            <Stack mt={1} gap={1.5}>
              <TextField
                label={t(key + 'label')}
                multiline
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                disabled={busy}
                slotProps={{ htmlInput: { maxLength: 360 } }}
                helperText={t(key + 'shared')}
              />
              {prefix && (
                <TextField
                  label={t(key + 'article')}
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  disabled={busy}
                  error={invalid}
                  helperText={invalid ? t(key + 'invalid') : prefix + '…'}
                />
              )}
            </Stack>
          </Box>
          {failure && <Alert severity="error">{t(failure)}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button disabled={busy} onClick={close}>
          {t('savedGraphs.cancel')}
        </Button>
        <Button
          variant="contained"
          disabled={busy || invalid || !library.data || (!target && !name.trim())}
          onClick={save}
        >
          {t(key + 'save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Reading({ reading, received = false }: { reading: SelectedReading; received?: boolean }) {
  const { t } = useTranslation();
  return (
    <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
      <Typography
        sx={{ pl: 1.5, borderLeft: 3, borderColor: 'primary.main', whiteSpace: 'pre-line' }}
      >
        {reading.wording}
      </Typography>
      <Box component="details">
        <Box
          component="summary"
          sx={{ cursor: 'pointer', color: 'primary.main', py: 1, fontWeight: 700 }}
        >
          {t(key + 'trace')}
        </Box>
        <Stack gap={1.5}>
          {reading.support && (
            <Stack gap={0.5}>
              <Typography variant="body2" fontWeight={700}>
                {t(key + 'author')}
              </Typography>
              <Typography variant="body2">{reading.support.label}</Typography>
              {reading.support.block && reading.evidence.transcription_ref?.pmcid && (
                <Link
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    articleUrl(reading.evidence.transcription_ref.pmcid) + reading.support.block
                  }
                >
                  {t(key + 'open')}
                </Link>
              )}
            </Stack>
          )}
          <RecordedField evidence={reading.evidence} />
          <FrozenEvidence evidence={reading.evidence} />
          {reading.request_id && (
            <Button
              component={RouterLink}
              to={(received ? '/?review=' : '/?prepare=') + '&request=' + reading.request_id}
            >
              {t(key + 'exchange')}
            </Button>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}

export function SelectionReadings({
  snapshot,
  received,
  accepted,
  reload,
}: {
  snapshot: GraphSnapshot;
  received?: boolean;
  accepted?: boolean;
  reload?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!snapshot.readings?.length) return null;
  async function remove(relation: string) {
    if (!reload || busy) return;
    setBusy(true);
    try {
      await researchGraphs.detach(snapshot, relation);
      await reload();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <SectionCard title={t(key + (accepted ? 'accepted' : 'pending'))}>
      <Stack gap={1} divider={<Divider />}>
        {!accepted && <Typography variant="body2">{t(key + 'separate')}</Typography>}
        {snapshot.readings.map((reading) => (
          <Stack key={reading.evidence.pin.relation}>
            <Reading reading={reading} received={received} />
            {reload && (
              <Button
                disabled={busy}
                sx={{ alignSelf: 'start' }}
                onClick={() => remove(reading.evidence.pin.relation)}
              >
                {t(key + 'detach')}
              </Button>
            )}
          </Stack>
        ))}
        {failed && <Alert severity="error">{t(key + 'failed')}</Alert>}
      </Stack>
    </SectionCard>
  );
}

export function WorkingReadings({
  graph,
  number,
  pins,
}: {
  graph: string;
  number: number;
  pins: FindingRef[];
}) {
  const snapshot = useAsyncResource({
    deps: [graph, number],
    load: () => researchGraphs.read(graph, number),
  });
  if (!snapshot.data || snapshot.loading) return <ReadingState request={snapshot} />;
  const readings = snapshot.data.readings?.filter(({ evidence: { pin } }) =>
    pins.some(
      (p) =>
        p.relation === pin.relation &&
        p.revision === pin.revision &&
        p.claim === pin.claim &&
        p.source === pin.source,
    ),
  );
  return <SelectionReadings snapshot={{ ...snapshot.data, readings }} />;
}

export function CitationEditor({
  readings,
  text,
  setText,
  busy,
}: {
  readings?: SelectedReading[];
  text: CitedCardText;
  setText: (text: CitedCardText) => void;
  busy: boolean;
}) {
  const { t } = useTranslation();
  if (!readings?.length) return null;
  const citations = text.citations ?? [];
  function cite(reading: SelectedReading, field: Citation['field']) {
    const relation = reading.evidence.pin.relation;
    const value = text[field];
    const proposed = [value, reading.wording].filter(Boolean).join('\n');
    const insert =
      !value.includes(reading.wording) && proposed.length <= (field === 'limits' ? 900 : 1200);
    setText({
      ...text,
      [field]: insert ? proposed : value,
      citations: [...citations, { relation, field }],
    });
  }
  return (
    <Stack gap={1}>
      <Typography fontWeight={700}>{t(key + 'accepted')}</Typography>
      <Typography variant="body2">{t(key + 'citationHint')}</Typography>
      {readings.map((reading) => {
        const relation = reading.evidence.pin.relation;
        const link = citations.find((c) => c.relation === relation);
        return (
          <Stack key={relation} gap={0.75}>
            <Reading reading={reading} />
            {link ? (
              <Stack>
                <Typography variant="body2" fontWeight={700}>
                  {t(key + 'cited', { field: t('practitionerCard.' + link.field) })}
                </Typography>
                {!text[link.field].includes(reading.wording) && (
                  <Typography variant="body2">{t(key + 'adapt')}</Typography>
                )}
                <Button
                  disabled={busy}
                  onClick={() =>
                    setText({
                      ...text,
                      citations: citations.filter((c) => c.relation !== relation),
                    })
                  }
                >
                  {t(key + 'unlink')}
                </Button>
              </Stack>
            ) : (
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {(['limits', 'wording'] as const).map((field) => (
                  <Button
                    variant="outlined"
                    key={field}
                    disabled={busy}
                    onClick={() => cite(reading, field)}
                  >
                    {t(key + field)}
                  </Button>
                ))}
              </Stack>
            )}
          </Stack>
        );
      })}
    </Stack>
  );
}

export function ReadingSources({ card, item }: { card: CitedCardText; item: ReviewDetail }) {
  const { t } = useTranslation();
  if (!card.citations?.length) return null;
  return (
    <Stack gap={1} mt={2}>
      {card.citations.map(({ relation, field }) => {
        const reading = item.version.readings?.find((r) => r.evidence.pin.relation === relation);
        return reading ? (
          <Stack key={relation} gap={0.75}>
            <Typography variant="body2" fontWeight={700}>
              {t(key + 'cited', { field: t('practitionerCard.' + field) })}
            </Typography>
            <Reading reading={reading} received={item.received} />
          </Stack>
        ) : (
          <Alert key={relation} severity="error">
            {t('research.invalid')}
          </Alert>
        );
      })}
    </Stack>
  );
}
