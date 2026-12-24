import { useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Stack } from '@mui/material';
import Bookmark from '@mui/icons-material/BookmarkRounded';
import Save from '@mui/icons-material/BookmarkBorderRounded';
import type { Finding } from './comparison';
import { parsePins, reference, type Pin } from './workGraph';

import { SelectionContext as Context, useSelection } from './selectionContext';

export function WorkingSelection({ entity, children }: { entity: string; children: ReactNode }) {
  const { t } = useTranslation();
  const key = 'hyphagraph:research:' + entity;
  const [saved, setSaved] = useState(() => {
    try {
      return { pins: parsePins(sessionStorage.getItem(key)), error: false };
    } catch {
      return { pins: [], error: true };
    }
  });
  const save = (pins: Pin[]) => {
    try {
      sessionStorage.setItem(key, JSON.stringify(pins));
      setSaved({ pins, error: false });
    } catch {
      setSaved({ ...saved, error: true });
    }
  };
  const { pins, error } = saved;
  return (
    <Context.Provider
      value={{
        pins,
        remove: (id) => save(pins.filter((p) => p.relation !== id)),
        add: (pin) => {
          if (!pins.some((p) => p.relation === pin.relation)) save([...pins, pin]);
        },
      }}
    >
      {error && <Alert severity="warning">{t('workGraph.storage')}</Alert>}
      {children}
    </Context.Provider>
  );
}

export function OpenSelection() {
  const { pins } = useSelection();
  const { t } = useTranslation();
  const [params, update] = useSearchParams();
  if (!pins.length) return null;
  return (
    <Button
      size="small"
      variant="outlined"
      sx={{ alignSelf: 'start', minHeight: 40 }}
      onClick={() => {
        const next = new URLSearchParams(params);
        next.set('work', '1');
        update(next);
      }}
    >
      {t('workGraph.title')} · {pins.length}
    </Button>
  );
}

export function PinFinding({
  claim,
  row,
  showOpen,
}: {
  claim: string;
  row: Finding;
  showOpen: boolean;
}) {
  const selection = useContext(Context);
  const { t } = useTranslation();
  const pin = reference(claim, row);
  if (!selection || !pin) return null;
  const active = selection.pins.some((p) => p.relation === pin.relation);
  return (
    <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
      <Button
        size="small"
        startIcon={active ? <Bookmark /> : <Save />}
        aria-pressed={active}
        sx={{ minHeight: 40 }}
        onClick={() => (active ? selection.remove(pin.relation) : selection.add(pin))}
      >
        {t(active ? 'workGraph.remove' : 'workGraph.keep')}
      </Button>
      {showOpen && <OpenSelection />}
    </Stack>
  );
}
