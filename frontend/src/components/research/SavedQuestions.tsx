import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Link,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { researchQuestions, type Question } from '../../api/researchQuestions';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';
import { restoredPath } from './neighbours';
import { questionCitations, type Pin } from './workGraph';
import { bibliographyPair } from './bibliography';
import { publicationUrl } from './readingTrail';
import { TrialExplorer } from './TrialExplorer';

export function QuestionDetail({
  question: q,
  citationLabel,
  numbers,
  onEdit,
  close,
}: {
  question: Question;
  citationLabel?: string;
  numbers?: number[];
  onEdit: (updated: Question) => void;
  close: () => void;
}) {
  const { t } = useTranslation();
  const [params, update] = useSearchParams();
  const [edit, setEdit] = useState(false);
  const [explore, setExplore] = useState(false);
  const [value, setValue] = useState(q.text);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [a, b] = q.evidence;
  const pair = bibliographyPair(a.url, b.url);
  // Never switch an unavailable saved citation to the first result.
  const match = pair?.shared.find((m) => m.key === q.focus);
  const link = restoredPath(params, q);
  if (explore && !q.changed && pair)
    return (
      <TrialExplorer question={q} pair={pair} numbers={numbers} back={() => setExplore(false)} />
    );
  const submit = async () => {
    if (!value.trim() || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await researchQuestions.edit(q.id, value.trim());
      onEdit(result);
      setEdit(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack gap={1.5}>
      <Typography variant="body2" color="text.secondary">
        {citationLabel ?? t('leads.personal')} ·{' '}
        {t(citationLabel ? 'personalSynthesis.created' : 'savedGraphs.version', {
          number: q.number,
        })}
      </Typography>
      {edit ? (
        <Stack gap={1} sx={{ pt: 1 }}>
          <TextField
            autoFocus
            label={t('leads.prompt')}
            multiline
            minRows={3}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={busy}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <Stack direction="row" gap={1}>
            <Button
              disabled={busy}
              onClick={() => {
                setValue(q.text);
                setEdit(false);
                setFailed(false);
              }}
            >
              {t('savedGraphs.cancel')}
            </Button>
            <Button disabled={busy || !value.trim() || value.trim() === q.text} onClick={submit}>
              {t('savedGraphs.save')}
            </Button>
          </Stack>
          {failed && <Alert severity="error">{t('leads.failed')}</Alert>}
        </Stack>
      ) : (
        <Box>
          <Typography
            component="h3"
            sx={{ fontSize: 18, lineHeight: 1.4, fontWeight: 700, whiteSpace: 'pre-wrap' }}
          >
            {q.text}
          </Typography>
          {!q.changed && (
            <Button size="small" onClick={() => setEdit(true)}>
              {t('leads.edit')}
            </Button>
          )}
        </Box>
      )}
      {q.changed && <Alert severity="warning">{t('leads.changed')}</Alert>}
      {pair && !q.changed && !edit && (
        <Button variant="contained" sx={{ minHeight: 44 }} onClick={() => setExplore(true)}>
          {t('trialSearch.action')}
        </Button>
      )}
      {q.focus &&
        (match ? (
          <Box sx={{ bgcolor: 'action.hover', borderRadius: 3, p: 1.5 }}>
            <Typography variant="body2">{t('leads.focus')}</Typography>
            <Link
              target="_blank"
              rel="noopener noreferrer"
              fontWeight={700}
              href={
                match.pmid
                  ? 'https://pubmed.ncbi.nlm.nih.gov/' + match.pmid + '/'
                  : 'https://doi.org/' + match.doi
              }
            >
              {match.label} ↗
            </Link>
            <Typography variant="body2">{match.a.title ?? match.b.title}</Typography>
          </Box>
        ) : (
          <Alert severity="warning">
            {t('leads.lost')} · {q.focus}
          </Alert>
        ))}
      <Typography fontWeight={700}>{t('leads.context')}</Typography>
      {q.evidence.map(({ pin, passage, title, url, year, source_revision }, i) => {
        const target = publicationUrl(passage?.url ?? url);
        return (
          <Box key={pin.relation} component="details">
            <Box
              component="summary"
              sx={{ cursor: 'pointer', fontSize: 14, color: 'primary.main', py: 0.75 }}
            >
              {numbers ? '[' + numbers[i] + ']' : i ? 'B' : 'A'} · {year}{' '}
              {passage?.locator ?? title}
            </Box>
            <Stack gap={1}>
              <Typography variant="body2">{title}</Typography>
              {passage && (
                <Typography
                  variant="body2"
                  component="blockquote"
                  lang="en"
                  sx={{ m: 0, p: 1, bgcolor: 'action.hover' }}
                >
                  {passage.excerpt}
                </Typography>
              )}
              {target && (
                <Link href={target} target="_blank" rel="noopener noreferrer">
                  {t('research.publicationLink')}
                </Link>
              )}
              <Typography variant="caption">
                {t('workGraph.revision')} · {pin.revision}
                <br />
                {t('passage.source')} · {source_revision}
              </Typography>
            </Stack>
          </Box>
        );
      })}
      {link && !edit && (
        <Button
          variant={pair ? 'outlined' : 'contained'}
          sx={{ minHeight: 44 }}
          onClick={() => {
            close();
            update(link);
          }}
        >
          {t('leads.reopen')}
        </Button>
      )}
    </Stack>
  );
}

export function SavedQuestions({ graph, citations }: { graph: string; citations?: Pin[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [id, setId] = useState<string>();
  const request = useAsyncResource({
    deps: [graph, open],
    enabled: open,
    load: () => researchQuestions.list(graph),
  });
  const notes = request.data ?? [];
  const title = t(citations ? 'personalSynthesis.questions' : 'leads.book');
  const label = (note: Question) => {
    if (note.changed) return t('leads.check');
    if (!citations) return t('savedGraphs.version', { number: note.number });
    const numbers = questionCitations(note, citations);
    return numbers
      ? t('personalSynthesis.link') + ' · ' + numbers.map((n) => '[' + n + ']').join(' ')
      : t('personalSynthesis.outside');
  };
  const ordered = citations
    ? [...notes].sort(
        (a, b) =>
          Number(!!questionCitations(b, citations)) - Number(!!questionCitations(a, citations)),
      )
    : notes;
  const selected = id ? notes.find((n) => n.id === id) : notes.length === 1 ? notes[0] : undefined;
  const close = () => {
    setOpen(false);
    setId(undefined);
  };
  return (
    <>
      <Button
        variant={citations ? 'outlined' : 'text'}
        sx={{ minHeight: 44, flexShrink: 0 }}
        onClick={() => setOpen(true)}
      >
        {title}
      </Button>
      <Dialog
        open={open}
        fullWidth
        maxWidth="sm"
        onClose={close}
        aria-labelledby="questions-title"
        slotProps={{
          paper: { sx: { m: 1.5, width: 'calc(100% - 24px)', overflowWrap: 'anywhere' } },
        }}
      >
        <DialogTitle id="questions-title">{title}</DialogTitle>
        <DialogContent>
          {citations && (
            <Typography variant="body2" color="text.secondary" sx={{ pb: 1 }}>
              {t('personalSynthesis.private')}
            </Typography>
          )}
          <ReadingState request={request} />
          {!request.loading &&
            request.data &&
            (selected ? (
              <QuestionDetail
                key={selected.id}
                citationLabel={citations ? label(selected) : undefined}
                numbers={citations && questionCitations(selected, citations)}
                question={selected}
                close={close}
                onEdit={(next) => {
                  request.setData(notes.map((n) => (n.id === selected.id ? next : n)));
                  setId(next.id);
                }}
              />
            ) : (
              <Stack divider={<Divider />}>
                {!notes.length && <Typography>{t('leads.none')}</Typography>}
                {ordered.map((note) => (
                  <ListItemButton
                    sx={{ px: 0, py: 1.5 }}
                    key={note.id}
                    onClick={() => setId(note.id)}
                  >
                    <Stack>
                      <Typography fontWeight={700}>{note.text}</Typography>
                      <Typography variant="body2">{label(note)}</Typography>
                    </Stack>
                  </ListItemButton>
                ))}
              </Stack>
            ))}
        </DialogContent>
        <DialogActions>
          {selected && notes.length > 1 && (
            <Button onClick={() => setId(undefined)}>{t('leads.book')}</Button>
          )}
          <Button onClick={close}>{t('leads.close')}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
