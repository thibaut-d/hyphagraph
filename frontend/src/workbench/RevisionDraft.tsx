import { Button, Divider, Stack, TextField, Typography } from '@mui/material';
import { StatusBadge } from '../components/ui';
import { useCopy } from './useCopy';
import type { ScopeFile } from './scopeRevision';

type Instructions = ScopeFile['instructions'];
export function RequestedEdits({
  value,
  edit,
}: {
  value: Instructions;
  edit?: (next: Instructions) => void;
}) {
  const { t } = useCopy();
  return (
    <Stack gap={2.25}>
      {(['graph', 'card'] as const).map((part, i) => {
        const title = t(part === 'graph' ? 'cgGraph' : 'edHeader');
        return (
          <Stack gap={1} key={part}>
            <Typography fontWeight={700} fontSize={17}>
              {i + 1}. {title}
            </Typography>
            {edit ? (
              <TextField
                required
                multiline
                fullWidth
                value={value[part]}
                slotProps={{ htmlInput: { 'aria-label': title } }}
                onChange={(e) => edit({ ...value, [part]: e.target.value })}
              />
            ) : (
              <Typography
                sx={{ whiteSpace: 'pre-line', borderLeft: 3, borderColor: 'divider', pl: 1.75 }}
              >
                {value[part]}
              </Typography>
            )}
          </Stack>
        );
      })}
    </Stack>
  );
}

export function ScopeHistory({ file }: { file: ScopeFile }) {
  const { t, lang } = useCopy();
  return (
    <Stack gap={2} divider={<Divider />}>
      {file.history
        .slice()
        .reverse()
        .map((entry, i) => (
          <Stack key={i} gap={1}>
            <Typography color="text.secondary" variant="body2">
              {t(entry.actor === 'review' ? 'deltaActor' : 'srAuthor')} ·{' '}
              {new Date(entry.at).toLocaleString(lang)}
            </Typography>
            <Typography fontWeight={700}>{t('srEvent_' + entry.action)}</Typography>
            {entry.action === 'request' ? (
              <RequestedEdits value={entry.instructions} />
            ) : entry.action === 'submit' ? (
              <>
                <Typography>
                  {entry.revision.branch.source.citation} · {t(entry.revision.branch.population)}
                </Typography>
                <Typography>{entry.revision.note}</Typography>
              </>
            ) : (
              <Typography>{entry.reason}</Typography>
            )}
          </Stack>
        ))}
      <Typography color="text.secondary">
        {file.incoming.source.citation} · {new Date(file.at).toLocaleString(lang)}
      </Typography>
    </Stack>
  );
}

export function RevisionDraft({
  file,
  save,
  openGraph,
  openCard,
}: {
  file: ScopeFile;
  save: (file: ScopeFile) => void;
  openGraph: () => void;
  openCard: () => void;
}) {
  const { t } = useCopy();
  const { draft } = file;
  return (
    <Stack gap={2.4}>
      <Stack gap={0.9}>
        <StatusBadge
          tone={draft.branch ? 'success' : 'info'}
          label={t(draft.branch ? 'srApplied' : 'srPending')}
        />
        <Typography fontWeight={700}>{t('cgGraph')}</Typography>
        <Typography>{file.instructions.graph}</Typography>
        <Button variant="outlined" onClick={openGraph}>
          {t('srPreviewGraph')}
        </Button>
      </Stack>
      <Divider />
      <Stack gap={1.5}>
        <Typography fontWeight={700}>{t('edHeader')}</Typography>
        <Typography>{file.instructions.card}</Typography>
        <TextField
          label={t('srNewText')}
          required
          multiline
          value={draft.note}
          onChange={(e) => save({ ...file, draft: { ...draft, note: e.target.value } })}
        />
        <Button variant="outlined" onClick={openCard} disabled={!draft.note.trim()}>
          {t('srPreviewCard')}
        </Button>
      </Stack>
    </Stack>
  );
}
