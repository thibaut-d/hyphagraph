import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import Tune from '@mui/icons-material/TuneRounded';
import Close from '@mui/icons-material/CloseRounded';
import { goals, type Language } from './discovery';
import { discoveryCopy } from './discoveryCopy';
import { listSelection } from './discoveryLinks';
import { needs, practicePath } from './practiceNav';
import { themeLabel } from './practiceSubjects';
import {
  accepts,
  defaults,
  levels,
  ordered,
  readOptions,
  writeOptions,
  type Entry,
  type ListKind,
  type Preferences,
} from './questionOrder';

type Props<T> = {
  kind: ListKind;
  lang: Language;
  entries: Entry<T>[];
  title?: string;
  start?: boolean;
  term?: string;
  children?: (items: T[]) => ReactNode;
};

export function RankedList<T>({ kind, lang, entries, title, start, children, term }: Props<T>) {
  const [params, update] = useSearchParams();
  const [draft, setDraft] = useState<Preferences | null>(null);
  const fr = lang === 'fr';
  const study = kind === 'study';
  const options = start ? defaults : readOptions(params, kind);
  const results = ordered(entries, options, lang);
  const count = draft ? entries.filter((e) => accepts(e, draft)).length : 0;
  const sortLabel = fr ? 'Trier et filtrer' : 'Sort and filter';
  const practicalOrder = fr ? 'Priorité à la pratique' : 'Practical relevance';
  const all = fr ? 'Toutes les questions' : 'All questions';
  const noun = (n: number) =>
    n + ' ' + (study ? (fr ? 'dossier' : 'record') : 'question') + (n === 1 ? '' : 's');
  const scope = study
    ? fr
      ? 'Dossiers d’étude'
      : 'Study records'
    : fr
      ? 'Questions de consultation'
      : 'Clinical questions';
  const topics = [
    ...new Set([...entries.flatMap((e) => e.themes ?? [e.area]), ...(options.theme ? [options.theme] : [])]),
  ];
  const present = new Set(entries.flatMap((e) => e.needs));
  const types = study
    ? goals.map((id) => [id, discoveryCopy(lang, true).labels[id][0]])
    : needs.map((n) => [n.id, n[lang]]);
  const levelNames = fr ? ['Général', 'Ciblé', 'Spécialisé'] : ['General', 'Focused', 'Specialist'];
  const fields: { key: keyof Preferences; label: string; choices: string[][] }[] = [
    {
      key: 'sort',
      label: fr ? 'Ordre' : 'Order',
      choices: [
        ['', practicalOrder],
        ['specific', fr ? 'Sujets spécialisés en premier' : 'Specialist first'],
        ['az', fr ? 'Ordre alphabétique (A–Z)' : 'Alphabetical (A–Z)'],
      ],
    },
    {
      key: 'level',
      label: fr ? 'Niveau de détail' : 'Level of detail',
      choices: [
        ['', fr ? 'Tous les niveaux' : 'All levels'],
        ...levels.flatMap((id, i) =>
          options.level === id || entries.some((e) => e.level === id) ? [[id, levelNames[i]]] : [],
        ),
      ],
    },
    {
      key: 'theme',
      label: fr ? 'Thème' : 'Topic',
      choices: [
        ['', fr ? 'Tous les thèmes' : 'All topics'],
        ...topics
          .map((id) => [id, themeLabel(id, lang)])
          .sort((a, b) => a[1].localeCompare(b[1], lang)),
      ],
    },
    {
      key: 'need',
      label: study
        ? fr
          ? 'Objet de l’étude'
          : 'Study focus'
        : fr
          ? 'Besoin en consultation'
          : 'Clinical task',
      choices: [
        ['', fr ? 'Tous' : 'All'],
        ...types.filter(([id]) => options.need === id || present.has(id)),
      ],
    },
  ];
  const active = fields.filter((f) => options[f.key]);
  const apply = (value: Preferences) => {
    const origin = start
      ? new URLSearchParams({ mode: 'physician', goal: 'practice' })
      : term
        ? new URLSearchParams({ mode: 'physician', q: term, ...listSelection(params) })
        : params;
    update(writeOptions(origin, kind, value), { replace: !start, preventScrollReset: !start });
    setDraft(null);
  };
  const top = start ? (
    <Link to={practicePath('', '')} style={{ color: 'inherit' }}>
      {all} ({entries.length})
    </Link>
  ) : (
    title
  );
  return (
    <Box data-ranking={kind}>
      <Stack
        direction="row"
        gap={1}
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        sx={{ mb: start ? 1.5 : 0.6 }}
      >
        <Box sx={{ flex: 1, minWidth: 'min-content' }}>
          {top && (
            <Typography
              component={start ? 'div' : 'h3'}
              sx={{
                fontWeight: 700,
                fontSize: start ? 16 : 18,
                color: start ? 'primary.main' : 'text.primary',
              }}
            >
              {top}
            </Typography>
          )}
          {!start && (
            <Typography
              variant="body2"
              role="status"
              color="text.secondary"
              sx={{ textWrap: 'balance' }}
            >
              {active.length ? results.length + ' / ' + noun(entries.length) : noun(entries.length)}
              {!study && !term && !options.sort && results.length > 1 && ' · ' + practicalOrder}
            </Typography>
          )}
        </Box>
        {(entries.length > 1 || active.length > 0) && (
          <Button
            size="small"
            startIcon={<Tune />}
            aria-haspopup="dialog"
            data-sort={kind}
            onClick={() => setDraft(options)}
            sx={{
              minHeight: 44,
              color: active.length ? 'primary.main' : 'text.secondary',
              fontWeight: 600,
              textTransform: 'none',
            }}
          >
            {sortLabel}
            {active.length ? ' (' + active.length + ')' : ''}
          </Button>
        )}
      </Stack>
      {!!active.length && (
        <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap" sx={{ mb: 1 }}>
          {active.map(({ key, choices, label }) => (
            <Chip
              key={key}
              size="small"
              variant="outlined"
              color="primary"
              label={choices.find(([id]) => id === options[key])?.[1] ?? label}
              onDelete={() => apply({ ...options, [key]: '' })}
              sx={{ maxWidth: '100%', height: 32 }}
            />
          ))}
          <Button
            size="small"
            data-clear={kind}
            sx={{ minHeight: 40 }}
            onClick={() => apply(defaults)}
          >
            {fr ? 'Réinitialiser' : 'Reset'}
          </Button>
        </Stack>
      )}
      {!start &&
        (results.length ? (
          children?.(results.map((r) => r.item))
        ) : (
          <Typography sx={{ py: 1 }}>
            {fr
              ? 'Aucun résultat avec ces filtres. Retirez un filtre ou réinitialisez la liste.'
              : 'No results with these filters. Remove a filter or reset the list.'}
          </Typography>
        ))}
      {draft && (
        <Dialog
          open
          onClose={() => setDraft(null)}
          maxWidth="xs"
          fullWidth
          aria-labelledby={kind + '-filter-title'}
          slotProps={{
            paper: {
              sx: {
                m: 1.75,
                width: 'calc(100% - 28px)',
                maxHeight: 'calc(100% - 36px)',
                borderRadius: 3,
              },
            },
          }}
        >
          <DialogTitle id={kind + '-filter-title'} sx={{ pr: 6, pb: 1 }}>
            {sortLabel}
            <Typography component="span" variant="body2" display="block" color="text.secondary">
              {scope}
            </Typography>
          </DialogTitle>
          <IconButton
            aria-label={fr ? 'Fermer' : 'Close'}
            onClick={() => setDraft(null)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <Close />
          </IconButton>
          <DialogContent dividers sx={{ display: 'grid', gap: 1.5 }}>
            {fields.map(
              ({ key, label, choices }) =>
                (key === 'sort' || choices.length > 2 || draft[key]) && (
                  <Box
                    key={key}
                    component="label"
                    sx={{ fontSize: 14, fontWeight: 600, minWidth: 0 }}
                  >
                    {label}
                    <Box
                      component="select"
                      name={key}
                      value={draft[key]}
                      onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
                      sx={(theme) => ({
                        display: 'block',
                        mt: 0.5,
                        width: '100%',
                        maxWidth: '100%',
                        height: 46,
                        px: 1,
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 1.5,
                        font: 'inherit',
                        fontWeight: 400,
                        fontSize: 16,
                        bgcolor: 'background.paper',
                        color: 'text.primary',
                        colorScheme: theme.palette.mode,
                        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
                      })}
                    >
                      {choices.map(([id, text]) => (
                        <option key={id} value={id}>
                          {text}
                        </option>
                      ))}
                    </Box>
                  </Box>
                ),
            )}
            <Typography variant="body2" color="text.secondary">
              {fr
                ? 'Par défaut, les décisions courantes précèdent les cas ciblés et les sujets spécialisés. Ce classement éditorial n’évalue pas le niveau de preuve.'
                : 'Everyday decisions come first, followed by focused situations and specialist topics. This editorial order does not rate evidence quality.'}
            </Typography>
          </DialogContent>
          <DialogActions
            sx={{ px: 2, py: 1.5, justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1 }}
          >
            <Button size="small" sx={{ minHeight: 44 }} onClick={() => setDraft(defaults)}>
              {fr ? 'Réinitialiser' : 'Reset'}
            </Button>
            <Button
              variant="contained"
              aria-live="polite"
              sx={{ minHeight: 44 }}
              onClick={() => apply(draft)}
            >
              {fr ? 'Afficher' : 'Show'} ({count})
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}
