import type { ReactNode } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Compare from '@mui/icons-material/CompareArrowsRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import AddPaper from '@mui/icons-material/PostAddRounded';
import Open from '@mui/icons-material/OpenInNewRounded';
import {
  anotherSource,
  compareReadings,
  comparisonKinds,
  currentComparisons,
  currentLinks,
  pairReadings,
  readingsFor,
  type ManualDraft,
  type ManualRevision,
} from './manual';
import { useCopy } from './useCopy';
import { ContextCheck } from './ManualMatches';

type Props = { draft: ManualDraft; update: (d: ManualDraft) => void };
function cite(r: ManualRevision) {
  const p = r.passage;
  return p.origin === 'library' ? p.source.citation : [p.reference, p.locator].join(' · ');
}

export function AddSource({ draft, update, id }: Props & { id: number }) {
  const { t } = useCopy();
  return (
    <Button
      startIcon={<AddPaper />}
      variant="outlined"
      fullWidth
      sx={{ minHeight: 46 }}
      onClick={() => update(anotherSource(draft, id))}
    >
      {t('pairMoreSource')}
    </Button>
  );
}

function Reading({ r }: { r: ManualRevision }) {
  const { t } = useCopy();
  return (
    <Stack component="span" gap={0.3} flex={1} minWidth={0}>
      <Typography component="span" fontSize={13} fontWeight={700} color="primary">
        M{r.id} · {cite(r)}
      </Typography>
      <Typography component="span" fontWeight={700} lineHeight={1.35}>
        {r.link.predicate}
      </Typography>
      {r.link.condition && (
        <Typography component="span" variant="body2" lineHeight={1.4} color="text.secondary">
          {r.link.condition}
        </Typography>
      )}
      {r.link.exception && (
        <Typography component="span" variant="body2">
          {t('authorException')} · {r.link.exception}
        </Typography>
      )}
    </Stack>
  );
}

export function ParallelReadings({
  draft,
  update,
  group,
  children,
}: Props & { group: ManualRevision[]; children: ReactNode }) {
  const { t } = useCopy();
  const notes = currentComparisons(draft).filter((n) => group.some((r) => r.id === n.ids[0]));
  const focus = {
    '&:hover': { borderColor: 'primary.main' },
    '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
  };
  return (
    <>
      <Stack
        role="group"
        aria-label={t('pairReadings')}
        gap={1}
        sx={{
          mx: 1,
          pl: 2.25,
          position: 'relative',
          '&:before': {
            content: '""',
            position: 'absolute',
            top: -5,
            bottom: -5,
            left: 0,
            width: 13,
            border: 2,
            borderRight: 0,
            borderColor: 'primary.main',
            borderRadius: '12px 0 0 12px',
          },
        }}
      >
        {group.map((r) => (
          <ButtonBase
            key={r.id}
            data-relation={r.id}
            aria-current={r.id === draft.selected ? 'true' : undefined}
            sx={{
              textAlign: 'left',
              minHeight: 56,
              border: 1,
              borderRadius: 1.75,
              py: 1,
              pl: 1.5,
              pr: 0.75,
              gap: 0.75,
              borderColor: r.id === draft.selected ? 'primary.main' : 'divider',
              bgcolor: 'background.default',
              ...focus,
              '&:before': {
                content: '""',
                position: 'absolute',
                width: 18,
                left: -19,
                top: '50%',
                height: 2,
                bgcolor: 'primary.main',
              },
            }}
            onClick={() => update({ ...draft, selected: r.id, overview: false })}
          >
            <Reading r={r} />
            <Next color="primary" fontSize="small" />
          </ButtonBase>
        ))}
      </Stack>
      {children}
      <Stack gap={1} mt={1}>
        {notes.length > 0 && (
          <Stack role="group" aria-label={t('pairPairs')} gap={1}>
            {notes.map((n) => {
              const color = n.stale
                ? 'text.secondary'
                : n.kind === 'contradiction'
                  ? 'error.main'
                  : n.kind === 'divergence'
                    ? 'warning.main'
                    : 'primary.main';
              return (
                <ButtonBase
                  key={n.ids.join('-')}
                  data-assessment={n.stale ? 'stale' : n.kind}
                  onClick={() => update(compareReadings(draft, ...n.ids))}
                  sx={{
                    textAlign: 'left',
                    border: 1,
                    borderLeft: 4,
                    borderColor: 'divider',
                    borderLeftColor: color,
                    borderRadius: 1.5,
                    px: 1.25,
                    py: 1,
                    gap: 1,
                    minHeight: 48,
                    ...focus,
                  }}
                >
                  <Stack component="span" gap={0.5} flex={1} minWidth={0}>
                    <Typography component="span" fontSize={15} fontWeight={700} color={color}>
                      {t(n.stale ? 'pairStale' : 'pairKind_' + n.kind)} · M{n.ids[0]} ↔ M{n.ids[1]}
                    </Typography>
                    <Typography component="span" variant="body2" lineHeight={1.4}>
                      {n.stale ? t('pairChanged') : n.reason}
                    </Typography>
                  </Stack>
                  <Next color="primary" fontSize="small" />
                </ButtonBase>
              );
            })}
          </Stack>
        )}
        {(group.length > 2 || !notes.length) && (
          <Button
            startIcon={<Compare />}
            onClick={() => update(compareReadings(draft, group[0].id, group[group.length - 1].id))}
          >
            {t('pairCompare')}
          </Button>
        )}
        <AddSource draft={draft} update={update} id={group[0].id} />
      </Stack>
    </>
  );
}

export function Original({ r }: { r: ManualRevision }) {
  const { t } = useCopy();
  const doc = r.passage.origin === 'library' ? r.passage.source : r.passage;
  return (
    <Stack gap={0.75} sx={{ p: 1.5, bgcolor: 'background.default', borderRadius: 1.75 }}>
      <Reading r={r} />
      {'columns' in doc && doc.columns && <Typography variant="body2">{t(doc.columns)}</Typography>}
      <Typography
        component="blockquote"
        lang={'language' in doc ? doc.language : undefined}
        variant="body2"
        sx={{ m: 0, pl: 1.25, borderLeft: 2, borderColor: 'primary.main', lineHeight: 1.45 }}
      >
        «&nbsp;{doc.excerpt}&nbsp;»
      </Typography>
      {doc.url?.trim() && (
        <Link
          href={doc.url.trim()}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('pairOpen') + ' · ' + cite(r)}
          sx={{
            display: 'inline-flex',
            alignSelf: 'start',
            alignItems: 'center',
            minHeight: 44,
            my: -0.75,
            gap: 0.6,
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          {r.passage.origin === 'library' && r.passage.source.locator
            ? t(r.passage.source.locator)
            : t('pairOpen')}
          <Open sx={{ fontSize: 16 }} />
        </Link>
      )}
    </Stack>
  );
}

export function ComparisonEditor({ draft, update }: Props) {
  const { t, lang } = useCopy();
  const assessment = draft.assessment!;
  const [a, b] = pairReadings(draft, assessment.ids);
  const group = readingsFor(currentLinks(draft), a);
  const history = draft.comparisons.filter((n) => n.ids[0] === a.id && n.ids[1] === b.id).reverse();
  const stale = currentComparisons(draft).some(
    (n) => n.ids[0] === a.id && n.ids[1] === b.id && n.stale,
  );
  const { kind, reason } = assessment;
  return (
    <Stack gap={1.5}>
      {group.length > 2 && !draft.fromMatches && (
        <TextField
          select
          label={t('pairSelect')}
          size="small"
          value={assessment.ids.join('-')}
          onChange={(event) => {
            const [left, right] = event.target.value.split('-').map(Number);
            update(compareReadings(draft, left, right));
          }}
        >
          {group.flatMap((first, index) =>
            group.slice(index + 1).map((second) => (
              <MenuItem
                key={first.id + '-' + second.id}
                value={first.id + '-' + second.id}
                sx={{ minHeight: 44 }}
              >
                M{first.id} ↔ M{second.id}
              </MenuItem>
            )),
          )}
        </TextField>
      )}
      <ContextCheck a={a} b={b} />
      <Original r={a} />
      <Original r={b} />
      {stale && (
        <Typography color="warning.main" variant="body2" role="status">
          {t('pairChanged')}
        </Typography>
      )}
      <Typography component="h3" fontWeight={700}>
        {t('pairChoose')}
      </Typography>
      <Box
        role="group"
        aria-label={t('pairChoose')}
        sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1 }}
      >
        {comparisonKinds.map((value) => (
          <Button
            key={value}
            aria-pressed={kind === value}
            variant={kind === value ? 'contained' : 'outlined'}
            sx={{ px: 0.5, lineHeight: 1.25 }}
            onClick={() => update({ ...draft, assessment: { ...assessment, kind: value } })}
          >
            {t('pairKind_' + value)}
          </Button>
        ))}
      </Box>
      <Typography role="status" variant="body2" color="text.secondary">
        {t(kind ? 'pairWhy_' + kind : 'pairCaution')}
      </Typography>
      <TextField
        label={t('pairReason')}
        required
        multiline
        minRows={2}
        maxRows={6}
        value={reason}
        onChange={(e) =>
          update({ ...draft, assessment: { ...assessment, reason: e.target.value } })
        }
      />
      {!!history.length && (
        <Box
          component="details"
          key={assessment.ids.join('-')}
          sx={{
            '& summary': {
              minHeight: 44,
              py: 1.25,
              cursor: 'pointer',
              color: 'primary.main',
              fontWeight: 700,
            },
          }}
        >
          <summary>
            {t('pairHistory')} ({history.length})
          </summary>
          <Stack gap={2}>
            {history.map((n, i) => (
              <Box key={i}>
                <Typography variant="body2" color="text.secondary">
                  {t(n.actor === 'example-author' ? 'cgExamples' : 'authorActor')} ·{' '}
                  {new Date(n.at).toLocaleString(lang)}
                </Typography>
                <Typography variant="body2" fontWeight={700}>
                  {t('pairKind_' + n.kind)} · M{a.id} {t('authorVersion')} {n.versions[0]} ↔ M{b.id}{' '}
                  {t('authorVersion')} {n.versions[1]}
                </Typography>
                <Typography>{n.reason}</Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
