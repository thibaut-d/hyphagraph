import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ArrowForwardRounded';
import History from '@mui/icons-material/HistoryRounded';
import { StatusBadge } from '../components/ui';
import {
  activateVersion,
  canDecide,
  decideVersion,
  editionDate,
  receivePaper,
  versionState,
  type ReviewChoice,
  type VersionBook,
} from './cardVersions';
import { Changes, EditionReader, NewEvidence } from './VersionEvidence';
import { ConsensusEvidence } from './ConsensusEvidence';
import { useCopy } from './useCopy';
import { ImpactGraph, ImpactBoundaries } from './ImpactGraph';
import { ImpactReview } from './ImpactReview';
import { impactGraph, recordImpact, startImpact, type ImpactView } from './cardImpact';
import Route from '@mui/icons-material/AccountTreeOutlined';

function ResearchSummary({
  book,
  inspect,
  history,
  explore,
}: {
  book: VersionBook;
  inspect: () => void;
  history: () => void;
  explore: () => void;
}) {
  const { t, lang } = useCopy();
  const { current, status, active, last } = versionState(book);
  const paper = book.revision?.paper;
  return (
    <Stack gap={1.7}>
      <Stack gap={0.75}>
        <StatusBadge
          tone={status === 'watch' || active ? 'success' : status === 'defer' ? 'warning' : 'info'}
          label={t('cvStatus_' + status)}
        />
        <Typography component="h3" fontSize={20} fontWeight={700} lineHeight={1.3}>
          {t('cvHead_' + status)}
        </Typography>
        <Typography lineHeight={1.45}>{t('cvBody_' + status)}</Typography>
      </Stack>
      {book.reassessment && (
        <Box
          component="details"
          sx={{
            '& summary': { cursor: 'pointer', color: 'primary.main', fontWeight: 700, py: 1.25 },
          }}
        >
          <summary>{t('rpFindings')}</summary>
          <Stack gap={1.5}>
            {book.reassessment.log.map(
              (entry, i) =>
                entry.action === 'check' && (
                  <Stack key={i} gap={0.25}>
                    <Typography fontWeight={700}>
                      {t(entry.target === 'methods' ? 'rpCommon' : 'ciTitle_' + entry.target)}
                    </Typography>
                    <Typography>{entry.note}</Typography>
                  </Stack>
                ),
            )}
          </Stack>
        </Box>
      )}
      {paper && (
        <Stack gap={0.5} sx={{ p: 1.75, bgcolor: 'background.default', borderRadius: 2 }}>
          <Typography fontSize={15} fontWeight={700} color="primary">
            {paper.source.citation} · {t('metaAnalysis')}
          </Typography>
          <Typography lineHeight={1.45}>{t('cvSignal')}</Typography>
          {status !== 'approve' && (
            <Typography color="text.secondary" variant="body2">
              {t('cvLimit')}
            </Typography>
          )}
          <Button sx={{ alignSelf: 'start', pl: 0, pr: 1 }} endIcon={<Next />} onClick={inspect}>
            {t('cvEvidence')}
          </Button>
        </Stack>
      )}
      {last?.reason && (
        <Stack gap={0.35}>
          <Typography fontWeight={700} variant="body2">
            {t('crReason')}
          </Typography>
          <Typography>{last.reason}</Typography>
        </Stack>
      )}
      {paper &&
        book.study.q.assertions.some(
          (a) => a.id === 'AC4' && a.estimate?.outcome === paper.fatigue.outcome,
        ) && (
          <Button startIcon={<Route />} onClick={explore} variant="outlined">
            {t('ciOpen')}
          </Button>
        )}
      <Divider />
      <Stack gap={0.6}>
        <Typography color="text.secondary" variant="body2" fontWeight={700}>
          {t('cvPractice')}
        </Typography>
        <Typography fontWeight={700}>
          {t('cvValid', {
            n: current.number,
            date: editionDate(active ? last!.at : book.validated, lang),
          })}
        </Typography>
        <Typography variant="body2">{t('cvManifest', { count: current.papers.length })}</Typography>
      </Stack>
      <Button sx={{ alignSelf: 'start', px: 0 }} startIcon={<History />} onClick={history}>
        {t('cvHistory')}
      </Button>
    </Stack>
  );
}

function Journal({
  book,
  original,
  inspect,
}: {
  book: VersionBook;
  original: () => void;
  inspect: () => void;
}) {
  const { t, lang } = useCopy();
  return (
    <Stack gap={1.6}>
      <Typography component="h3" fontSize={20} fontWeight={700}>
        {t('cvHistory')}
      </Typography>
      <Stack divider={<Divider />} gap={1.4}>
        {[...book.events].reverse().map((e, index) => (
          <Stack gap={0.5} key={book.events.length - index}>
            <Typography color="text.secondary" variant="body2">
              {editionDate(e.at, lang)} ·{' '}
              {new Date(e.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}
            </Typography>
            <Typography fontWeight={700}>{t('cvEvent_' + e.kind)}</Typography>
            {e.reason && <Typography>{e.reason}</Typography>}
            {e.kind === 'receive' && (
              <Button
                sx={{ alignSelf: 'start', pl: 0, pr: 1 }}
                endIcon={<Next />}
                onClick={inspect}
              >
                {book.revision!.paper.source.citation}
              </Button>
            )}
          </Stack>
        ))}
        <Stack gap={0.5}>
          <Typography color="text.secondary" variant="body2">
            {editionDate(book.validated, lang)}
          </Typography>
          <Typography fontWeight={700}>{t('cvFirst')}</Typography>
          <Button variant="outlined" onClick={original}>
            {t('cvOpenOld')}
          </Button>
        </Stack>
      </Stack>
      <Typography color="text.secondary" variant="body2">
        {t('cvLocal')}
      </Typography>
    </Stack>
  );
}

type Page = 'home' | 'compare' | 'decision' | 'history' | 'archive' | 'switch' | 'impact';
type Detail = 'new' | 'trace' | 'relevance';
const empty: ReviewChoice = { kind: 'approve', checked: false, inspected: false, reason: '' };
export function VersionDialog({
  book,
  update,
  close,
}: {
  book: VersionBook;
  update: (b: VersionBook) => void;
  close: () => void;
}) {
  const copy = useCopy();
  const { t } = copy;
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [reader, read] = useState(false);
  const [page, go] = useState<Page>('home');
  const [detail, inspect] = useState<Detail>();
  const [choice, edit] = useState(empty);
  const [view, changeView] = useState<ImpactView>(startImpact);
  const { focus, entry } = view;
  const { status, active, current, last } = versionState(book);
  const heading = useRef<HTMLHeadingElement>(null);
  const inGraph = !reader && page === 'impact';
  const id =
    detail ?? (reader ? 'reader' : inGraph ? focus + (entry ? 'entry' : '') : page + status);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [id]);
  const full = reader || page === 'archive';
  const viewed = reader ? current : book.baseline;
  const back = () => {
    if (detail) {
      if (detail === 'new' && !inGraph) edit((prev) => ({ ...prev, inspected: true }));
      inspect(undefined);
    } else if (page === 'impact') {
      if (entry) changeView({ ...view, entry: undefined });
      else if (focus !== 'graph') changeView({ ...view, focus: 'graph' });
      else go('home');
    } else if (page === 'compare' && focus === 'pain') go('impact');
    else if (page === 'decision') go('compare');
    else if (page === 'archive') go('history');
    else go('home');
  };
  function primaryAction() {
    if (detail) return { primary: 'cvBack', submit: back };
    if (full) return { primary: 'cgTrace', submit: () => inspect('trace') };
    if (inGraph) {
      if (focus === 'graph') {
        const { next } = impactGraph(book);
        return next
          ? { primary: 'ciNext_' + next, submit: () => changeView({ ...view, focus: next }) }
          : { primary: 'ciDone', submit: back };
      }
      if (focus === 'protected') return { primary: 'ciToGraph', submit: back };
      if (focus === 'pain') return { primary: 'cvCompare', submit: () => go('compare') };
      if (entry)
        return {
          primary: 'ciRecord',
          submit: () => {
            update(recordImpact(book, focus, entry, new Date().toISOString()));
            changeView({ ...view, focus: 'graph', entry: undefined });
          },
        };
      const { current: decision } = impactGraph(book).state(focus);
      const closed = decision && decision.action !== 'reopen';
      return {
        primary: closed ? 'ciReopen' : 'ciDecide',
        submit: () =>
          changeView({ ...view, entry: { action: closed ? 'reopen' : undefined, reason: '' } }),
      };
    }
    if (page === 'history' || (page === 'compare' && active))
      return { primary: 'cvBack', submit: back };
    if (page === 'decision')
      return {
        primary: 'crSave',
        submit: () => {
          update(decideVersion(book, choice, new Date().toISOString()));
          edit(empty);
          changeView(startImpact);
          go('home');
        },
      };
    if (page === 'switch')
      return {
        primary: 'cvActivate',
        submit: () => {
          update(activateVersion(book, new Date().toISOString()));
          go('home');
          read(true);
        },
      };
    if (status === 'approve') return { primary: 'cvChange', submit: () => go('switch') };
    if (page === 'compare') return { primary: 'cvDecide', submit: () => go('decision') };
    if (status === 'watch')
      return {
        primary: 'cvReceive',
        submit: () => update(receivePaper(book, copy, new Date().toISOString())),
      };
    return { primary: 'cvCompare', submit: () => go('compare') };
  }
  const { primary, submit } = primaryAction();
  const canBack =
    !reader &&
    !detail &&
    page !== 'home' &&
    page !== 'history' &&
    !(page === 'compare' && active) &&
    !(inGraph && focus === 'protected');
  const canSave =
    (page !== 'decision' || reader || !!detail || canDecide(book, choice)) &&
    (!inGraph || !entry || !!detail || !!(entry.action && entry.reason.trim()));
  const evidence = () => inspect('new');
  const patch = (changes: Partial<ReviewChoice>) => edit((prev) => ({ ...prev, ...changes }));
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={close}
      aria-labelledby="edition-title"
      slotProps={{ backdrop: { sx: { bgcolor: 'background.default' } } }}
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 44 },
      }}
    >
      <DialogTitle component="div" sx={{ px: { xs: 2.5, sm: 3 }, pt: 1.2, pb: 0 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography color="warning.main" fontWeight={700} fontSize={14}>
            {t('cvSimulation')}
          </Typography>
          <IconButton aria-label={t('close')} sx={{ width: 44, height: 44 }} onClick={close}>
            <Close />
          </IconButton>
        </Stack>
        <Typography
          component="h2"
          ref={heading}
          tabIndex={-1}
          id="edition-title"
          fontSize={22}
          lineHeight={1.3}
          fontWeight={700}
          sx={{ outline: 'none', mt: 0.4, '@media (max-width: 359px)': { fontSize: 18 } }}
        >
          {t(detail === 'new' ? 'cvPaper' : detail ? 'cgTrace' : 'cgTitle')}
        </Typography>
        {!detail && (
          <Stack
            role="group"
            aria-label={t('cvEntry')}
            direction="row"
            spacing={0.5}
            sx={{ mt: 1.5, p: 0.5, bgcolor: 'background.default', borderRadius: 2 }}
          >
            {(['studioReview', 'studioPreview'] as const).map((mode) => {
              const selected = reader === (mode === 'studioPreview');
              return (
                <Button
                  key={mode}
                  sx={{ flex: 1, minWidth: 0 }}
                  aria-pressed={selected}
                  variant={selected ? 'contained' : 'text'}
                  onClick={() => read(mode === 'studioPreview')}
                >
                  {t(mode)}
                </Button>
              );
            })}
          </Stack>
        )}
      </DialogTitle>
      <DialogContent key={id} sx={{ px: { xs: 2.5, sm: 3 }, pb: 2.75 }}>
        <Box mt={2}>
          {detail === 'new' ? (
            <NewEvidence
              book={book}
              includeFatigue={inGraph && focus !== 'pain' && focus !== 'options'}
            />
          ) : detail ? (
            <Stack gap={2}>
              {detail === 'trace' && viewed.addition && <NewEvidence book={book} />}
              <ConsensusEvidence group={book.group} study={book.study} detail={detail} />
            </Stack>
          ) : full ? (
            <EditionReader
              book={book}
              archive={!reader && active}
              inspect={() => inspect('relevance')}
            />
          ) : page === 'home' ? (
            <ResearchSummary
              book={book}
              inspect={evidence}
              history={() => go('history')}
              explore={() => go('impact')}
            />
          ) : page === 'impact' ? (
            focus === 'graph' ? (
              <ImpactGraph book={book} view={view} change={changeView} source={evidence} />
            ) : focus === 'protected' ? (
              <ImpactBoundaries book={book} />
            ) : (
              <ImpactReview
                book={book}
                view={view}
                target={focus}
                change={changeView}
                source={evidence}
              />
            )
          ) : page === 'history' ? (
            <Journal book={book} original={() => go('archive')} inspect={evidence} />
          ) : page === 'compare' ? (
            <Changes book={book} inspect={evidence} />
          ) : page === 'decision' ? (
            <Stack gap={1.7}>
              <Typography component="h3" fontWeight={700} fontSize={20}>
                {t('cvReview')}
              </Typography>
              <Typography lineHeight={1.5}>{book.revision!.edition.addition}</Typography>
              <Button variant="outlined" onClick={evidence} endIcon={<Next />}>
                {t('cvEvidence')} · {book.revision!.paper.source.citation}
              </Button>
              <Stack direction="row" gap={1}>
                {(['approve', 'defer'] as const).map((kind) => (
                  <Button
                    key={kind}
                    aria-pressed={choice.kind === kind}
                    sx={{ flex: 1, px: 1 }}
                    variant={choice.kind === kind ? 'contained' : 'outlined'}
                    onClick={() => patch({ kind, checked: false })}
                  >
                    {t('crAction_' + kind)}
                  </Button>
                ))}
              </Stack>
              {choice.kind === 'approve' &&
                (choice.inspected ? (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={choice.checked}
                        onChange={(_, checked) => patch({ checked })}
                      />
                    }
                    label={t('crChecked')}
                  />
                ) : (
                  <Typography variant="body2" color="warning.main" role="status">
                    {t('crMustCheck')}
                  </Typography>
                ))}
              <TextField
                required
                multiline
                minRows={2}
                maxRows={6}
                label={t('crReason')}
                value={choice.reason}
                onChange={(ev) => patch({ reason: ev.target.value })}
              />
              <Typography variant="body2" color="text.secondary">
                {t('cvApprovalNote')}
              </Typography>
            </Stack>
          ) : (
            <Stack gap={2}>
              <StatusBadge tone="success" label={t('cvStatus_approve')} />
              <Typography component="h3" fontWeight={700} fontSize={20}>
                {t('cvConfirm')}
              </Typography>
              <Typography>{t('cvConfirmNote')}</Typography>
              <Stack gap={1} p={2} bgcolor="background.default" borderRadius={2}>
                <Typography fontWeight={700}>{t('cvAdded')}</Typography>
                <Typography>{book.revision!.edition.addition}</Typography>
              </Stack>
              <Typography>{last!.reason}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t('cvLocal')}
              </Typography>
            </Stack>
          )}
        </Box>
      </DialogContent>
      <DialogActions
        sx={{
          px: 2,
          py: 1.5,
          borderTop: 1,
          borderColor: 'divider',
          paddingBottom: 'max(12px,env(safe-area-inset-bottom))',
        }}
      >
        {canBack && (
          <IconButton
            aria-label={t(inGraph && focus !== 'graph' && !entry ? 'ciToGraph' : 'cvBack')}
            onClick={back}
            sx={{ width: 44, height: 44 }}
          >
            <Back />
          </IconButton>
        )}
        <Button
          fullWidth
          sx={{ minHeight: 48, flex: 1 }}
          variant={full && !detail ? 'outlined' : 'contained'}
          onClick={submit}
          disabled={!canSave}
          startIcon={primary === 'cvBack' || primary === 'ciToGraph' ? <Back /> : undefined}
          endIcon={
            !['cvBack', 'crSave', 'ciToGraph', 'ciRecord'].includes(primary) ? <Next /> : undefined
          }
        >
          {t(primary)}
          {!detail && full && ' (' + viewed.papers.length + ')'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
