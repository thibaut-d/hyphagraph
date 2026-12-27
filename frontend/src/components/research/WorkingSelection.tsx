import { useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Stack } from '@mui/material';
import Bookmark from '@mui/icons-material/BookmarkRounded';
import Save from '@mui/icons-material/BookmarkBorderRounded';
import type { Finding } from './comparison';
import { parsePins, reference, type Pin } from './workGraph';

import { useAuthContext } from '../../auth/AuthContext';
import { SelectionContext as Context, useSelection, type Draft } from './selectionContext';

export function WorkingSelection({ entity, children }: { entity: string; children: ReactNode }) {
  const { user, loading } = useAuthContext();
  if (loading) return null;
  const guest = 'hyphagraph:research:' + entity;
  const storageKey = user ? guest + ':' + user.id : guest;
  return (
    <DraftProvider key={storageKey} storageKey={storageKey} guest={guest}>
      {children}
    </DraftProvider>
  );
}

function loadDraft(storageKey: string, guest: string): Draft {
  const value = sessionStorage.getItem(storageKey);
  if (storageKey === guest || value === null) {
    const pins = parsePins(sessionStorage.getItem(guest));
    return { pins, dirty: pins.length > 0 };
  }
  const stored: Draft = JSON.parse(value);
  const pins = parsePins(JSON.stringify(stored.pins));
  const { base, dirty } = stored;
  if (
    typeof dirty !== 'boolean' ||
    (base &&
      (typeof base.id !== 'string' ||
        typeof base.name !== 'string' ||
        !Number.isInteger(base.number) ||
        !Number.isInteger(base.latest) ||
        base.number < 1 ||
        base.latest < base.number))
  )
    throw new Error('Invalid graph draft');
  return { pins, base, dirty };
}

function DraftProvider({
  storageKey,
  guest,
  children,
}: {
  storageKey: string;
  guest: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const account = storageKey !== guest;
  const [state, setState] = useState<{ draft: Draft; error: boolean }>(() => {
    try {
      return { draft: loadDraft(storageKey, guest), error: false };
    } catch {
      return { draft: { pins: [], dirty: false }, error: true };
    }
  });
  const { draft, error } = state;
  const save = (next: Draft) => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(account ? next : next.pins));
      setState({ draft: next, error: false });
    } catch {
      setState({ draft: next, error: true });
    }
  };
  const change = (pins: Pin[]) => save({ ...draft, pins, dirty: true });
  return (
    <Context.Provider
      value={{
        ...draft,
        account,
        restore: (snapshot, latest) => {
          save({
            pins: snapshot.pins,
            dirty: false,
            base: {
              id: snapshot.graph_id,
              name: snapshot.name,
              number: snapshot.number,
              latest,
              hasReadings: !!snapshot.readings?.length,
              hasEdits: !!snapshot.field_edits?.length,
            },
          });
        },
        remove: (id) => change(draft.pins.filter((pin) => pin.relation !== id)),
        add: (pin) => {
          if (!draft.pins.some((p) => p.relation === pin.relation)) change([...draft.pins, pin]);
        },
      }}
    >
      {error && <Alert severity="warning">{t('workGraph.storage')}</Alert>}
      {children}
    </Context.Provider>
  );
}

export function OpenSelection({ library = false }: { library?: boolean } = {}) {
  const { pins, account } = useSelection();
  const { t } = useTranslation();
  const [params, update] = useSearchParams();
  if (!pins.length && !(library && account)) return null;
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
      {pins.length ? t('workGraph.title') + ' · ' + pins.length : t('savedGraphs.library')}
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
