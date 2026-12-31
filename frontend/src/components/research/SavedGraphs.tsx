import { useState } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { researchGraphs, type GraphVersion, type GraphSnapshot } from '../../api/researchGraphs';
import { ErrorCode } from '../../utils/errorHandler';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';
import { RequestReview } from './RequestReview';
import { SavedQuestions } from './SavedQuestions';
import { WorkingReadings } from './SelectionReadings';
import { useSelection } from './selectionContext';

type Panel = 'save' | 'copy' | 'library' | 'history' | 'confirm';

export function SavedGraphs({ entity, onOpen }: { entity: string; onOpen: () => void }) {
  const { t } = useTranslation();
  const { account, pins, base, dirty } = useSelection();
  const location = useLocation();
  const [panel, setPanel] = useState<Panel | null>(
    account && !pins.length && !dirty && !base ? 'library' : null,
  );
  if (!account)
    return pins.length ? (
      <Button
        component={RouterLink}
        to="/account"
        state={{ returnTo: location.pathname + location.search }}
        sx={{ alignSelf: 'start' }}
      >
        {t('savedGraphs.signIn')}
      </Button>
    ) : null;
  return (
    <Stack gap={1}>
      {base && (
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          <strong>{base.name}</strong> · {t('savedGraphs.version', { number: base.number })}
          {dirty && ' · ' + t('savedGraphs.modified')}
          {base.number < base.latest && ' · ' + t('savedGraphs.previous')}
        </Typography>
      )}
      {base?.hasReadings && <WorkingReadings graph={base.id} number={base.number} pins={pins} />}
      <Stack direction="row" gap={1} flexWrap="wrap">
        {base && !pins.length && <SavedQuestions key={base.id} graph={base.id} />}
        {base && !dirty && base.number === base.latest && (
          <RequestReview key={base.id + ':' + base.number} version={base} />
        )}
        {!!pins.length && (
          <Button
            variant={base && !dirty && base.number === base.latest ? 'text' : 'contained'}
            onClick={() => setPanel(base && (dirty || base.number < base.latest) ? 'save' : 'copy')}
          >
            {t(
              !base
                ? 'savedGraphs.save'
                : dirty || base.number < base.latest
                  ? 'savedGraphs.newVersion'
                  : 'savedGraphs.copy',
            )}
          </Button>
        )}
        <Button variant="outlined" onClick={() => setPanel('library')}>
          {t('savedGraphs.library')}
        </Button>
      </Stack>
      {panel && (
        <GraphDialog entity={entity} initial={panel} close={() => setPanel(null)} onOpen={onOpen} />
      )}
    </Stack>
  );
}

interface Props {
  entity: string;
  initial: Panel;
  close: () => void;
  onOpen: () => void;
}

function GraphDialog({ entity, initial, close, onOpen }: Props) {
  const { t } = useTranslation();
  const { pins, base, restore, dirty } = useSelection();
  const [panel, setPanel] = useState(initial);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState<GraphVersion>();
  const [latest, setLatest] = useState(0);
  const step = (next: Panel) => {
    setPanel(next);
    setError('');
  };
  const run = async (load: () => Promise<GraphSnapshot>, opening = false) => {
    setBusy(true);
    setError('');
    try {
      const data = await load();
      if (data.entity_id !== entity) throw new Error('Unexpected topic');
      restore(data, opening ? latest : data.number);
      close();
      if (opening) onOpen();
    } catch (cause) {
      const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : undefined;
      setError(
        code === ErrorCode.DATABASE_CONSTRAINT_VIOLATION
          ? 'conflict'
          : code === ErrorCode.VALIDATION_ERROR
            ? 'changed'
            : 'failure',
      );
      setBusy(false);
    }
  };
  const submit = () => {
    if (panel === 'confirm' && version)
      return run(() => researchGraphs.read(version.graph_id, version.number), true);
    if (panel === 'save' && base)
      return run(() => researchGraphs.append(base.id, base.latest, base.number, pins));
    if (panel === 'copy' && name.trim())
      return run(() => researchGraphs.create(entity, name.trim(), pins));
  };
  const list = panel === 'library' || panel === 'history';
  const action = panel === 'confirm' ? 'open' : panel === 'save' ? 'newVersion' : 'save';
  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : close}
      aria-labelledby="graph-dialog-title"
    >
      <DialogTitle id="graph-dialog-title">
        {t('savedGraphs.' + (list ? panel : action))}
      </DialogTitle>
      <DialogContent>
        <Stack gap={1.5} mt={1} sx={{ overflowWrap: 'anywhere' }}>
          {error && <Alert severity="error">{t('savedGraphs.' + error)}</Alert>}
          {list ? (
            <VersionList
              key={panel}
              entity={entity}
              graph={panel === 'history' ? version?.graph_id : undefined}
              choose={(item, head) => {
                setVersion(item);
                setLatest(head);
                step(panel === 'library' ? 'history' : 'confirm');
              }}
            />
          ) : panel === 'confirm' && version ? (
            <>
              <Typography fontWeight={700}>
                {version.name} · {t('savedGraphs.version', { number: version.number })}
              </Typography>
              <Typography>{t('savedGraphs.reopen')}</Typography>
              {dirty && <Alert severity="warning">{t('savedGraphs.replace')}</Alert>}
            </>
          ) : (
            <>
              {panel === 'copy' ? (
                <TextField
                  autoFocus
                  label={t('savedGraphs.name')}
                  value={name}
                  slotProps={{ htmlInput: { maxLength: 120 } }}
                  disabled={busy}
                  onChange={(event) => setName(event.target.value)}
                />
              ) : (
                base && (
                  <Typography>
                    {base.name} · {t('savedGraphs.from', { number: base.number })}
                  </Typography>
                )
              )}
              <Typography variant="body2">
                {t('savedGraphs.private', { count: pins.length })}
              </Typography>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 0.5 }}>
        <Button disabled={busy} onClick={close}>
          {t('savedGraphs.cancel')}
        </Button>
        {(panel === 'history' || error === 'conflict') && (
          <Button disabled={busy} onClick={() => step('library')}>
            {t('savedGraphs.library')}
          </Button>
        )}
        {panel === 'save' && (
          <Button disabled={busy} onClick={() => step('copy')}>
            {t('savedGraphs.copy')}
          </Button>
        )}
        {!list && error !== 'conflict' && (
          <Button
            variant="contained"
            onClick={submit}
            disabled={busy || (panel === 'copy' && !name.trim())}
          >
            {t('savedGraphs.' + action)}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function VersionList({
  entity,
  graph,
  choose,
}: {
  entity: string;
  graph?: string;
  choose: (version: GraphVersion, head: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const request = useAsyncResource({
    deps: [entity, graph],
    load: () => (graph ? researchGraphs.history(graph) : researchGraphs.library(entity)),
  });
  if (!request.data) return <ReadingState request={request} />;
  if (!request.data.length) return <Typography>{t('savedGraphs.empty')}</Typography>;
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const head = request.data[0].number;
  return (
    <Stack divider={<Divider />}>
      {graph && (
        <Typography fontWeight={700} mb={1}>
          {request.data[0].name}
        </Typography>
      )}
      {request.data.map((item) => (
        <ListItemButton
          key={item.graph_id + ':' + item.number}
          onClick={() => choose(item, head)}
          sx={{ px: 0.5, py: 1.5 }}
        >
          <Stack gap={0.25}>
            <Typography fontWeight={700}>
              {graph ? t('savedGraphs.version', { number: item.number }) : item.name}
            </Typography>
            <Typography variant="body2">
              {date.format(new Date(item.created_at))} ·{' '}
              {t('research.counts', { count: item.count })}
            </Typography>
            {graph && item.based_on != null && item.based_on !== item.number - 1 && (
              <Typography variant="body2">
                {t('savedGraphs.from', { number: item.based_on })}
              </Typography>
            )}
          </Stack>
        </ListItemButton>
      ))}
    </Stack>
  );
}
