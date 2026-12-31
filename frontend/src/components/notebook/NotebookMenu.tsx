import { useContext, useState, useSyncExternalStore } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  Link,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Star from '@mui/icons-material/StarRounded';
import { NotebookContext, type Entry, type createNotebook } from './notebook';

type Store = ReturnType<typeof createNotebook>;
const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function Notebook() {
  const store = useContext(NotebookContext);
  return store ? <Menu store={store} /> : null;
}

function Menu({ store }: { store: Store }) {
  const { t } = useTranslation();
  const { entries, error } = useSyncExternalStore(store.subscribe, store.snapshot);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState('');
  const [edit, setEdit] = useState<Entry>();
  const folders = [...new Set(entries.map((e) => e.folder).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const selected = folders.includes(folder) ? folder : '';
  const filtered = entries.filter(
    (e) =>
      (!selected || e.folder === selected) &&
      normalize([e.title, e.folder, e.note, t('notebook.' + e.kind)].join(' ')).includes(
        normalize(query),
      ),
  );
  function close() {
    if (edit && !window.confirm(t('notebook.cancelEdit'))) return;
    setEdit(undefined);
    setOpen(false);
  }
  return (
    <>
      <Tooltip title={t('notebook.title')}>
        <IconButton
          aria-label={t('notebook.title')}
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          sx={{ color: 'primary.main', minWidth: 44, height: 44, borderRadius: 6 }}
        >
          <Badge
            badgeContent={entries.length}
            color="primary"
            max={99}
            variant={error ? 'dot' : 'standard'}
          >
            <Star />
          </Badge>
          <Typography
            component="span"
            variant="button"
            sx={{ display: { xs: 'none', xl: 'inline' }, ml: 1.75, whiteSpace: 'nowrap' }}
          >
            {t('notebook.title')}
          </Typography>
        </IconButton>
      </Tooltip>
      <Drawer
        anchor="right"
        open={open}
        onClose={close}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': 'notebook-title',
            sx: { width: 'min(100vw, 460px)', overflowWrap: 'anywhere' },
          },
        }}
      >
        <Stack p={2} gap={1.5}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography id="notebook-title" component="h2" variant="h5">
              {t('notebook.title')} · {entries.length}
            </Typography>
            <IconButton aria-label={t('notebook.close')} onClick={close}>
              <Close />
            </IconButton>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t('notebook.local')}
          </Typography>
          {error && (
            <Alert
              severity="error"
              action={<Button onClick={store.reload}>{t('notebook.retry')}</Button>}
            >
              {t('notebook.' + error)}
            </Alert>
          )}
          {edit ? (
            <Editor
              key={edit.kind + edit.id}
              entry={edit}
              folders={folders}
              onCancel={() => setEdit(undefined)}
              onSave={(next) => {
                if (store.save(edit, next)) {
                  setEdit(undefined);
                  setQuery('');
                  setFolder('');
                }
              }}
            />
          ) : (
            <>
              {!entries.length && !error && <Alert severity="info">{t('notebook.empty')}</Alert>}
              {!!entries.length && (
                <>
                  <TextField
                    type="search"
                    size="small"
                    label={t('notebook.search')}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {!!folders.length && (
                    <TextField
                      select
                      size="small"
                      label={t('notebook.folder')}
                      value={selected ? 'folder:' + selected : 'all'}
                      onChange={(e) => setFolder(e.target.value.slice(7))}
                    >
                      <MenuItem value="all">{t('notebook.all')}</MenuItem>
                      {folders.map((f) => (
                        <MenuItem key={f} value={'folder:' + f}>
                          {f}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                  {!filtered.length && <Typography>{t('notebook.none')}</Typography>}
                </>
              )}
              {filtered.map((e) => (
                <Stack key={e.kind + ':' + e.id} component="article" gap={0.75}>
                  <Divider sx={{ mb: 1 }} />
                  <Typography variant="overline" color="text.secondary">
                    {t('notebook.' + e.kind)}
                    {e.folder && ' · ' + e.folder}
                  </Typography>
                  <Link
                    component={RouterLink}
                    to={e.path}
                    state={e.clinicalList ? { clinicalList: e.clinicalList } : undefined}
                    onClick={close}
                    fontWeight={700}
                  >
                    {e.title}
                  </Link>
                  {e.changed && <Alert severity="warning">{t('notebook.changed')}</Alert>}
                  {e.note && (
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {e.note}
                    </Typography>
                  )}
                  <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
                    {e.original && (
                      <Link href={e.original} target="_blank" rel="noopener noreferrer">
                        {t('notebook.original')} ↗
                      </Link>
                    )}
                    <Button size="small" onClick={() => setEdit(e)}>
                      {t('notebook.edit')}
                    </Button>
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => {
                        if (window.confirm(t('notebook.confirm'))) store.save(e, undefined);
                      }}
                    >
                      {t('notebook.delete')}
                    </Button>
                  </Stack>
                </Stack>
              ))}
            </>
          )}
        </Stack>
      </Drawer>
    </>
  );
}

function Editor({
  entry,
  folders,
  onSave,
  onCancel,
}: {
  entry: Entry;
  folders: string[];
  onSave: (e: Entry) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [folder, setFolder] = useState(entry.folder);
  const [note, setNote] = useState(entry.note);
  return (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...entry, folder: folder.trim(), note: note.trim() });
      }}
    >
      <Stack gap={2}>
        <Typography fontWeight={700}>{entry.title}</Typography>
        <TextField
          autoFocus
          label={t('notebook.folder')}
          helperText={t('notebook.folderHint')}
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
          slotProps={{ htmlInput: { list: 'notebook-folders', maxLength: 80 } }}
        />
        <datalist id="notebook-folders">
          {folders.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <TextField
          multiline
          minRows={4}
          label={t('notebook.note')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 4000 } }}
        />
        <Stack direction="row" gap={1}>
          <Button type="submit" variant="contained">
            {t('notebook.save')}
          </Button>
          <Button onClick={onCancel}>{t('notebook.cancel')}</Button>
        </Stack>
      </Stack>
    </Box>
  );
}
