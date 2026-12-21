import { Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { currentLinks, type ManualDraft } from './manual';
import {
  dimensions,
  resultKinds,
  resultDirections,
  type StudyContext,
  type Dimension,
} from './manualMatching';
import { useCopy } from './useCopy';

export function ContextValue({ context, field }: { context?: StudyContext; field: Dimension }) {
  const { t } = useCopy();
  const value = context?.[field];
  if (!value) return t('matchBlank');
  return field === 'direction' || field === 'kind' ? t('matchOpt_' + value) : value;
}

export function ContextSummary({ context }: { context: StudyContext }) {
  const { t } = useCopy();
  return (
    <Box component="details">
      <Typography
        component="summary"
        fontWeight={700}
        color="primary"
        sx={{ cursor: 'pointer', minHeight: 44, py: 1 }}
      >
        {t('matchContext')}
      </Typography>
      {dimensions
        .filter((key) => context[key])
        .map((key) => (
          <Typography variant="body2" key={key}>
            <strong>{t('match_' + key)}</strong> · <ContextValue context={context} field={key} />
          </Typography>
        ))}
    </Box>
  );
}

export function ContextEditor({
  draft,
  update,
}: {
  draft: ManualDraft;
  update: (d: ManualDraft) => void;
}) {
  const { t } = useCopy();
  const c = draft.link.context ?? {};
  const previous = currentLinks(draft).find((r) => r.id === draft.parallelTo);
  const shared = previous?.link.context;
  const change = (patch: StudyContext) =>
    update({ ...draft, link: { ...draft.link, context: { ...c, ...patch } } });
  const field = (k: 'population' | 'comparator' | 'time' | 'unit' | 'quantity') => (
    <TextField
      fullWidth
      size="small"
      label={t('match_' + k)}
      value={c[k] ?? ''}
      sx={{ '& .MuiInputBase-root': { minHeight: 46 } }}
      onChange={(event) => change({ [k]: event.target.value })}
      slotProps={k === 'quantity' ? { htmlInput: { inputMode: 'numeric' } } : undefined}
    />
  );
  const select = (k: 'kind' | 'direction', options: readonly string[]) => (
    <TextField
      fullWidth
      size="small"
      select
      label={t('match_' + k)}
      value={c[k] ?? ''}
      sx={{ '& .MuiInputBase-root': { minHeight: 46 } }}
      onChange={(e) =>
        change(
          k === 'kind'
            ? {
                kind: (e.target.value || undefined) as StudyContext['kind'],
                direction: undefined,
                quantity: undefined,
              }
            : { direction: (e.target.value || undefined) as StudyContext['direction'] },
        )
      }
    >
      <MenuItem value="">{t('matchBlank')}</MenuItem>
      {options.map((opt) => (
        <MenuItem key={opt} value={opt} sx={{ minHeight: 44 }}>
          {t('matchOpt_' + opt)}
        </MenuItem>
      ))}
    </TextField>
  );
  return (
    <Box
      component="details"
      sx={{
        border: 1,
        borderRadius: 2,
        borderColor: 'divider',
        px: 1.75,
        '& summary': {
          minHeight: 48,
          py: 1.5,
          color: 'primary.main',
          cursor: 'pointer',
          fontSize: 15,
          fontWeight: 700,
        },
      }}
    >
      <summary>{t('matchFields')}</summary>
      <Stack gap={2} pb={2}>
        <Typography variant="body2" color="text.secondary">
          {t('matchHint')}
        </Typography>
        {previous && shared?.population && shared.comparator && !c.population && !c.comparator && (
          <Button
            variant="outlined"
            sx={{ lineHeight: 1.3 }}
            onClick={() => change({ population: shared.population, comparator: shared.comparator })}
          >
            {t('matchCopy', { id: previous.id })}
          </Button>
        )}
        {field('population')}
        {field('comparator')}
        {select('kind', resultKinds)}
        {field('time')}
        {field('unit')}
        {c.kind === 'effect' && select('direction', resultDirections)}
        {c.kind === 'count' && field('quantity')}
      </Stack>
    </Box>
  );
}
