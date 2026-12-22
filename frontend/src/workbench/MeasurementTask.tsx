import { useState, type Dispatch, type SetStateAction } from 'react';
import {
  Box,
  Button,
  Stack,
  Table,
  TableHead,
  TableBody,
  TableCell,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { SectionCard, StatusBadge } from '../components/ui';
import type { ReadingProps } from './Reading';
import type { Lane } from './editorialFiles';
import { measurement } from './measurements';
import { MeasurePicker, MeasureSource, PairValues, ProtocolPicker } from './MeasurementView';
import {
  parseEntry,
  sameValues,
  transcriptionEntry,
  transcriptionKey,
  transcriptionState,
  updateTranscription,
  type Entry,
  type TranscriptionAction,
  type Transcriptions,
} from './transcription';
import { useCopy } from './useCopy';

type Props = Pick<ReadingProps, 'q' | 'selection' | 'change' | 'inspect'> & {
  lane: Lane;
  files: Transcriptions;
  setFiles: Dispatch<SetStateAction<Transcriptions>>;
};

function ReviewDecision({
  match,
  send,
}: {
  match: boolean;
  send: (action: TranscriptionAction) => void;
}) {
  const { t } = useCopy();
  const [reason, setReason] = useState('');
  return (
    <>
      <Typography fontWeight={600}>{t(match ? 'pairMatch' : 'pairMismatch')}</Typography>
      {match && (
        <Button
          variant="contained"
          disabled={!!reason.trim()}
          sx={{ minHeight: 46 }}
          onClick={() => send({ kind: 'check' })}
        >
          {t('pairCheck')}
        </Button>
      )}
      <TextField
        multiline
        size="small"
        label={t('transcriptionReason')}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Button
        variant={match ? 'outlined' : 'contained'}
        sx={{ minHeight: 46 }}
        disabled={!reason.trim()}
        onClick={() => send({ kind: 'return', reason })}
      >
        {t('pairReturn')}
      </Button>
    </>
  );
}

export function MeasurementTask(props: Props) {
  const {
    q,
    selection: { focus: id },
    lane,
    files,
    setFiles,
    inspect,
  } = props;
  const { t, lang } = useCopy();
  const { observation, measure } = measurement(q, id);
  const key = transcriptionKey(q, id);
  const file = files[key];
  const { last, recent } = transcriptionState(file);
  const edit = lane === 'contribute' && (!last || last.kind === 'returned');
  const review = lane === 'review' && last?.kind === 'submitted';
  const entry = transcriptionEntry(file, observation.values, lang);
  const valid = entry.every((v) => parseEntry(v, measure) !== undefined);
  const match = recent && sameValues(recent.values, observation.values);
  const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: measure.digits });
  const unit = t(measure.unit);
  const send = (action: TranscriptionAction) => {
    const at = new Date().toISOString();
    setFiles((prev) => ({ ...prev, [key]: updateTranscription(prev[key], q, id, action, at) }));
  };
  return (
    <SectionCard>
      <Stack gap={1.5} minWidth={0}>
        <Stack
          gap={0.75}
          direction="row"
          flexWrap="wrap"
          alignItems="center"
          justifyContent="space-between"
        >
          <Typography variant="body2" color="primary" fontWeight={700}>
            {t(q.scope)} · {id}
          </Typography>
          <Box role="status">
            {last && (
              <StatusBadge
                tone={
                  last.kind === 'checked'
                    ? 'success'
                    : last.kind === 'returned'
                      ? 'warning'
                      : 'info'
                }
                label={t('pairEvent_' + last.kind)}
              />
            )}
          </Box>
        </Stack>
        <Typography component="h2" fontSize={20} fontWeight={700}>
          {t(lane === 'contribute' ? 'pairPrepare' : 'pairVerify')}
        </Typography>
        <MeasurePicker {...props} />
        <ProtocolPicker {...props} />
        <Typography variant="body2">{t(measure.definition)}</Typography>
        <MeasureSource q={q} id={id} inspect={inspect} />
        {last?.kind === 'returned' && (
          <Typography sx={{ overflowWrap: 'anywhere' }}>
            <strong>{t('transcriptionReason')}</strong> · {last.reason}
          </Typography>
        )}
        {edit ? (
          <>
            <Stack gap={1.75} mt={0.5}>
              {q.conditions.map((term, index) => {
                const invalid = parseEntry(entry[index], measure) === undefined;
                return (
                  <TextField
                    key={term.name}
                    label={t(term.name) + ' (' + unit + ')'}
                    value={entry[index]}
                    size="small"
                    error={invalid}
                    helperText={invalid ? t('pairInvalid', { digits: measure.digits }) : undefined}
                    slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                    onChange={(event) => {
                      const draft: Entry = [...entry];
                      draft[index] = event.target.value;
                      send({ kind: 'edit', draft });
                    }}
                  />
                );
              })}
            </Stack>
            <Button
              variant="contained"
              sx={{ minHeight: 46 }}
              disabled={!valid}
              onClick={() => send({ kind: 'submit', entry })}
            >
              {t('pairSubmit')}
            </Button>
          </>
        ) : !recent ? (
          <>
            <PairValues q={q} id={id} compact />
            <Typography>{t('pairEmpty')}</Typography>
          </>
        ) : (
          <>
            <Table
              size="small"
              aria-label={t('pairVerify') + ' · ' + unit}
              sx={{
                '& .MuiTableCell-head': {
                  textTransform: 'none',
                  letterSpacing: 0,
                  fontWeight: 700,
                },
                '& .MuiTableCell-root': {
                  px: 0.5,
                  py: 1,
                  overflowWrap: 'anywhere',
                  fontVariantNumeric: 'tabular-nums',
                },
              }}
            >
              <TableHead>
                <TableRow>
                  <TableCell>{unit}</TableCell>
                  <TableCell align="right">{t('pairPublished')}</TableCell>
                  <TableCell align="right">{t('pairSubmitted')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {q.conditions.map((term, i) => (
                  <TableRow key={term.name}>
                    <TableCell component="th" scope="row">
                      {t(term.name)}
                    </TableCell>
                    <TableCell align="right">{fmt.format(observation.values[i])}</TableCell>
                    <TableCell
                      align="right"
                      sx={
                        recent.values[i] !== observation.values[i]
                          ? { color: 'error.main', fontWeight: 700 }
                          : {}
                      }
                    >
                      {fmt.format(recent.values[i])}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {review && <ReviewDecision key={key} match={!!match} send={send} />}
          </>
        )}
        <Typography variant="body2" color="text.secondary">
          {t('pairBoundary')}
        </Typography>
        {file && file.events.length > 0 && (
          <Box
            component="details"
            sx={{ '& summary': { cursor: 'pointer', py: 1.5, fontWeight: 700 } }}
          >
            <summary>
              {t('transcriptionHistory')} · {file.events.length}
            </summary>
            <Stack gap={1}>
              {file.events.map((event, i) => (
                <Box key={i} sx={{ overflowWrap: 'anywhere' }}>
                  <Typography variant="body2" fontWeight={700}>
                    {t('pairEvent_' + event.kind)} ·{' '}
                    <time dateTime={event.at}>{new Date(event.at).toLocaleTimeString(lang)}</time>
                  </Typography>
                  {event.kind === 'submitted' &&
                    event.values.map((v, index) => (
                      <Typography key={index} variant="body2">
                        {t(q.conditions[index].name)} · {fmt.format(v)} {unit}
                      </Typography>
                    ))}
                  {event.kind === 'returned' && (
                    <Typography variant="body2">{event.reason}</Typography>
                  )}
                </Box>
              ))}
            </Stack>
          </Box>
        )}
      </Stack>
    </SectionCard>
  );
}
