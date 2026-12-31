import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Button, IconButton, Snackbar, Tooltip } from '@mui/material';
import Star from '@mui/icons-material/StarRounded';
import StarBorder from '@mui/icons-material/StarBorderRounded';
import { NotebookContext, readingPath, same, type Target, type createNotebook } from './notebook';

type Props = Target & { to?: string; compact?: boolean };

export function Favorite(props: Props) {
  const store = useContext(NotebookContext);
  return store ? <Toggle store={store} {...props} /> : null;
}

function Toggle({
  store,
  to,
  compact,
  ...target
}: Props & { store: ReturnType<typeof createNotebook> }) {
  const location = useLocation();
  const { t } = useTranslation();
  const { entries, error } = useSyncExternalStore(store.subscribe, store.snapshot);
  const saved = entries.find((item) => same(item, target));
  const [message, setMessage] = useState('');
  const changed = !!saved?.version && !!target.version && saved.version !== target.version;
  useEffect(() => {
    if (saved && !saved.changed && changed && !error)
      store.save(saved, { ...saved, changed: true });
  }, [store, saved, changed, error]);
  function toggle() {
    const path = readingPath(to ?? location.pathname + location.search);
    const list = location.state?.clinicalList;
    const clinicalList = typeof list === 'string' ? readingPath('/?' + list).slice(2) : undefined;
    if (saved && !changed && (saved.folder || saved.note) && !window.confirm(t('notebook.confirm')))
      return;
    const next = {
      ...target,
      path,
      clinicalList,
      note: saved?.note ?? '',
      folder: saved?.folder ?? '',
    };
    const ok = store.save(saved, saved && !changed ? undefined : next);
    setMessage(
      ok
        ? t(changed ? 'notebook.updated' : saved ? 'notebook.removed' : 'notebook.added')
        : t('notebook.writeError'),
    );
  }
  const action = t(changed ? 'notebook.update' : saved ? 'notebook.remove' : 'notebook.add');
  const label = action + ' · ' + target.title;
  const icon = saved ? <Star color={changed ? 'warning' : 'primary'} /> : <StarBorder />;
  const props = { 'aria-pressed': !!saved, 'aria-label': label, onClick: toggle };
  return (
    <>
      {compact && !changed ? (
        <Tooltip title={action}>
          <IconButton {...props} sx={{ width: 44, height: 44 }}>
            {icon}
          </IconButton>
        </Tooltip>
      ) : (
        <Button {...props} size="small" startIcon={icon} sx={{ minHeight: 44, alignSelf: 'start' }}>
          {changed ? action : t(saved ? 'notebook.saved' : 'notebook.add')}
        </Button>
      )}
      <Snackbar open={!!message} autoHideDuration={2600} onClose={() => setMessage('')}>
        <Alert severity={error ? 'error' : 'success'} onClose={() => setMessage('')}>
          {message}
        </Alert>
      </Snackbar>
    </>
  );
}
