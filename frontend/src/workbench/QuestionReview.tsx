import { useRef, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Arrow from '@mui/icons-material/ChevronRightRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import Lock from '@mui/icons-material/LockOutlined';
import Filter from '@mui/icons-material/FilterListRounded';
import { DataTableCard, EmptyState, SectionCard } from '../components/ui';
import type { DraftReview, EvidenceScope, Question, Revision } from './model';
import { latest, reviewRows, unresolved, type ReviewRow } from './reviewCase';
import { useCopy } from './useCopy';
import { DraftComparison, MatchLabel } from './DraftComparison';

type Props = {
  q: Question;
  review: DraftReview;
  isolated: boolean;
  filters: () => void;
  evidenceScope: EvidenceScope;
  inspect: (id: string) => void;
  events: Revision[];
  append: (e: Revision) => void;
  revealed: boolean;
  reveal: () => void;
  resumeId?: string;
  bookmark: (id: string) => void;
};

const categories = ['differences', 'agreements', 'omissions'] as const;
type Category = (typeof categories)[number];

function ManualReading({
  rows,
  inspect,
  reveal,
}: Pick<Props, 'inspect' | 'reveal'> & { rows: ReviewRow[] }) {
  const { t } = useCopy();
  return (
    <SectionCard>
      <Stack gap={1.5}>
        <Stack direction="row" gap={1} alignItems="center">
          <Lock color="primary" fontSize="small" />
          <Typography component="h2" fontSize={18} fontWeight={700}>
            {t('sealedReading')}
          </Typography>
        </Stack>
        <Typography variant="body2">{t('readingPrivacy')}</Typography>
        <Button
          variant="contained"
          sx={{ alignSelf: { sm: 'start' }, minHeight: 46 }}
          onClick={reveal}
        >
          {t('reveal')}
        </Button>
        <Divider />
        <Stack divider={<Divider />} gap={1.5}>
          {rows.map(({ item, estimate, author }) => (
            <Box key={item.id}>
              <Stack direction="row" gap={1} justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography component="h3" fontWeight={700}>
                    {t(estimate.outcome)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t(author)}
                  </Typography>
                </Box>
                <IconButton
                  aria-label={
                    t('readSource') +
                    ' · ' +
                    t(estimate.outcome) +
                    ' · ' +
                    t(author) +
                    ' · ' +
                    t(estimate.time)
                  }
                  color="primary"
                  onClick={() => inspect(item.id)}
                  sx={{ width: 44, height: 44 }}
                >
                  <Article />
                </IconButton>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t(estimate.time)}
              </Typography>
              <Typography mt={0.75} fontSize={15}>
                {t(item.human!)}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Stack>
    </SectionCard>
  );
}

export function QuestionReview({
  q,
  review,
  isolated,
  filters,
  evidenceScope,
  inspect,
  events,
  append,
  revealed,
  reveal,
  resumeId,
  bookmark,
}: Props) {
  const { t } = useCopy();
  const compact = useMediaQuery(useTheme().breakpoints.down('md'));
  const groups = reviewRows(q, review, evidenceScope);
  const start = categories.find(
    (key) => revealed && groups[key].some((row) => row.item.id === resumeId),
  );
  const [category, setCategory] = useState<Category>(start ?? 'differences');
  const [selected, select] = useState<ReviewRow | undefined>(
    () => start && groups[start].find((row) => row.item.id === resumeId),
  );
  function openFinding(row: ReviewRow) {
    bookmark(row.item.id);
    select(row);
  }
  const [refining, refine] = useState(false);
  const [publication, chooseSource] = useState('all');
  const [match, chooseMatch] = useState('all');
  const [pending, setPending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const all = categories.flatMap((key) => groups[key]);
  const current = groups[category];
  const pendingCount = current.filter((row) => unresolved(events, row.item)).length;
  const filtered = publication !== 'all' || match !== 'all' || pending;
  const visible = current.filter(
    ({ item, source }) =>
      (publication === 'all' || source.id === publication) &&
      (match === 'all' || item.match === match) &&
      (!pending || unresolved(events, item)),
  );
  function clear() {
    chooseSource('all');
    chooseMatch('all');
    setPending(false);
  }
  if (!all.length)
    return (
      <SectionCard>
        <EmptyState
          title={t('empty')}
          description={t('noReviewRows')}
          action={
            <Button variant="outlined" onClick={filters}>
              {t('showPolicy')}
            </Button>
          }
        />
      </SectionCard>
    );
  if (!revealed)
    return (
      <ManualReading
        rows={groups.manual}
        inspect={inspect}
        reveal={() => {
          reveal();
          requestAnimationFrame(() => list.current?.focus({ preventScroll: true }));
        }}
      />
    );
  const progress = (row: ReviewRow) => {
    const event = latest(events, row.item.id);
    return event ? t('recorded_' + event.action) : t('casePending');
  };
  return (
    <Stack gap={1.5} ref={list} tabIndex={-1} sx={{ outline: 'none' }}>
      {isolated && <Typography variant="body2">{t('fullQuestionReview')}</Typography>}
      <Tabs
        value={category}
        aria-label={t('reviewTab')}
        variant="fullWidth"
        onChange={(_, key: Category) => {
          setCategory(key);
          clear();
          refine(false);
        }}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          '& .MuiTab-root': {
            minWidth: 0,
            px: 0.25,
            minHeight: 48,
            fontSize: { xs: 'clamp(12px,3.55vw,14px)', sm: 15 },
          },
        }}
      >
        {categories.map((key) => (
          <Tab
            key={key}
            id={'case-' + key}
            aria-controls="case-results"
            value={key}
            label={t('case' + key) + ' · ' + groups[key].length}
          />
        ))}
      </Tabs>
      <Stack role="tabpanel" id="case-results" aria-labelledby={'case-' + category} gap={1.25}>
        <Typography variant="body2">{t('guide' + category)}</Typography>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          flexWrap="wrap"
        >
          <Typography variant="body2" color="text.secondary" role="status">
            {t('caseProgress', { count: pendingCount, total: current.length })}
            {filtered && ' · ' + t('caseVisible', { count: visible.length })}
            {groups.excluded > 0 && ' · ' + t('hidden') + ' ' + groups.excluded}
          </Typography>
          <Button
            startIcon={<Filter />}
            sx={{ minHeight: 44 }}
            aria-expanded={refining}
            onClick={() => refine(!refining)}
          >
            {t('refineCase')}
            {filtered ? ' •' : ''}
          </Button>
        </Stack>
        {refining && (
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            flexWrap="wrap"
            alignItems={{ md: 'center' }}
            gap={1.5}
          >
            <TextField
              select
              size="small"
              sx={{ minWidth: 180 }}
              label={t('sources')}
              value={publication}
              onChange={(e) => chooseSource(e.target.value)}
            >
              <MenuItem value="all">{t('all')}</MenuItem>
              {[...new Map(current.map((row) => [row.source.id, row.author]))].map(
                ([id, author]) => (
                  <MenuItem key={id} value={id}>
                    {t(author)}
                  </MenuItem>
                ),
              )}
            </TextField>
            {category === 'differences' && (
              <TextField
                select
                size="small"
                sx={{ minWidth: 175 }}
                label={t('match')}
                value={match}
                onChange={(e) => chooseMatch(e.target.value)}
              >
                <MenuItem value="all">{t('all')}</MenuItem>
                {[...new Set(current.map((row) => row.item.match))].map((key) => (
                  <MenuItem key={key} value={key}>
                    {t('case' + key)}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <FormControlLabel
              control={
                <Checkbox checked={pending} onChange={(e) => setPending(e.target.checked)} />
              }
              label={t('pendingOnly')}
            />
            {filtered && <Button onClick={clear}>{t('restore')}</Button>}
          </Stack>
        )}
        {!visible.length ? (
          <SectionCard>
            <EmptyState
              title={t('emptyList')}
              action={
                filtered && !refining ? <Button onClick={clear}>{t('restore')}</Button> : undefined
              }
            />
          </SectionCard>
        ) : compact ? (
          <SectionCard flush>
            <Stack divider={<Divider />}>
              {visible.map((row) => (
                <ButtonBase
                  key={row.item.id}
                  onClick={() => openFinding(row)}
                  aria-haspopup="dialog"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    textAlign: 'left',
                    px: 2,
                    py: 2,
                    width: '100%',
                    '&:hover': { bgcolor: 'action.hover' },
                    '&.Mui-focusVisible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: -3,
                    },
                  }}
                >
                  <Stack component="span" gap={0.5} minWidth={0}>
                    <MatchLabel item={row.item} />
                    <Typography component="span" fontSize={16} fontWeight={700}>
                      {t(row.estimate.outcome)}
                    </Typography>
                    <Typography component="span" variant="body2" color="text.secondary">
                      {t(row.author)} · {row.item.id}
                    </Typography>
                    <Typography component="span" variant="body2">
                      {t(row.item.explanation)}
                    </Typography>
                    {latest(events, row.item.id) && (
                      <Typography component="span" variant="body2" color="primary" fontWeight={700}>
                        H1 · {progress(row)}
                      </Typography>
                    )}
                  </Stack>
                  <Arrow color="primary" />
                </ButtonBase>
              ))}
            </Stack>
          </SectionCard>
        ) : (
          <DataTableCard aria-label={t('reviewTab')}>
            <TableHead>
              <TableRow>
                <TableCell>{t('subject')}</TableCell>
                {category === 'omissions' ? (
                  <TableCell>{t('reference')} · R</TableCell>
                ) : (
                  <>
                    <TableCell>{t('manualReading')} · H0</TableCell>
                    <TableCell>{t('automaticReading')} · A0</TableCell>
                  </>
                )}
                <TableCell>{t('match')}</TableCell>
                <TableCell>H1</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((row) => (
                <TableRow key={row.item.id} hover>
                  <TableCell sx={{ minWidth: 174 }}>
                    <Typography fontWeight={700} variant="body2">
                      {t(row.estimate.outcome)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t(row.author)}
                    </Typography>
                    <Button
                      aria-haspopup="dialog"
                      sx={{ minHeight: 44 }}
                      onClick={() => openFinding(row)}
                    >
                      {t('view')} · {row.item.id}
                    </Button>
                  </TableCell>
                  {category === 'omissions' ? (
                    <TableCell>{t(row.item.reference)}</TableCell>
                  ) : (
                    <>
                      <TableCell>{t(row.item.human ?? 'absent')}</TableCell>
                      <TableCell>
                        {row.item.fault && (
                          <Typography variant="body2" color="error" fontWeight={700}>
                            {t('injected')}
                          </Typography>
                        )}
                        {t(row.item.machine ?? 'absent')}
                      </TableCell>
                    </>
                  )}
                  <TableCell>
                    <MatchLabel item={row.item} />
                    <Typography variant="body2" mt={0.5}>
                      {t(row.item.explanation)}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ minWidth: 132, overflowWrap: 'normal' }}>
                    {progress(row)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTableCard>
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t('session')}
      </Typography>
      {selected && (
        <DraftComparison
          q={q}
          row={selected}
          inspect={inspect}
          evidenceScope={evidenceScope}
          events={events}
          append={append}
          close={() => {
            select(undefined);
            // A resolved row can disappear under the pending-only filter.
            if (!visible.some((r) => r.item.id === selected.item.id)) {
              requestAnimationFrame(() =>
                list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus(),
              );
            }
          }}
        />
      )}
    </Stack>
  );
}
