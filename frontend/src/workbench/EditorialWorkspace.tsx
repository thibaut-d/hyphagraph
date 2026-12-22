import { useContext, useState, type ReactNode } from 'react';
import { CoverageContext } from './coverageSession';
import { coverageLane } from './coverageFile';
import { Box, Button, Divider, Stack, Tab, Tabs, Typography } from '@mui/material';
import Add from '@mui/icons-material/AddRounded';
import Arrow from '@mui/icons-material/ArrowForwardRounded';
import Back from '@mui/icons-material/ArrowBackRounded';
import Compare from '@mui/icons-material/CompareArrowsRounded';
import History from '@mui/icons-material/HistoryRounded';
import Warning from '@mui/icons-material/WarningAmberRounded';
import Tree from '@mui/icons-material/AccountTreeOutlined';
import { SectionCard } from '../components/ui';
import { Task } from './Task';
import type { ReviewStep } from './contributionReview';
import { actionLabel } from './reviewCase';
import { BriefChecks } from './ClinicalBrief';
import { useCopy } from './useCopy';
import { latestSubmission, corrected, type GraphFile } from './graphSubmission';
import {
  submittedCard,
  mayWrite,
  currentEdition,
  currentNotice,
  releasedCard,
} from './editorialCard';
import { noticeStudy } from './acupunctureNotice';
import { NoticeLabel } from './ReaderNotice';
import { canReceiveJin } from './acupunctureUpdate';
import { isPublished } from './publication';
import {
  checklistProgress,
  contributionProgress,
  reviewProgress,
  type Lane,
  type QueueCounts,
  type ReviewFile,
} from './editorialFiles';

function FileCard({
  label,
  title,
  action,
  open,
  children,
  extra,
}: {
  label: string;
  title: string;
  action?: string;
  open?: () => void;
  children?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <SectionCard>
      <Stack gap={1.4}>
        <Stack gap={0.65}>
          <Typography color="primary" variant="body2" fontWeight={700}>
            {label}
          </Typography>
          <Typography
            component="h3"
            fontSize={20}
            fontWeight={700}
            lineHeight={1.3}
            sx={{ textWrap: 'balance' }}
          >
            {title}
          </Typography>
        </Stack>
        {children}
        {open && (
          <Button
            variant="contained"
            endIcon={<Arrow />}
            onClick={open}
            aria-label={action + ' · ' + title + ' · ' + label}
            sx={{ alignSelf: { sm: 'start' }, minHeight: 46 }}
          >
            {action}
          </Button>
        )}
        {extra && <Box sx={{ borderTop: 1, borderColor: 'divider' }}>{extra}</Box>}
      </Stack>
    </SectionCard>
  );
}

function EditorialDossier({
  file,
  reviewer,
  open,
  card,
  label,
  publication,
}: {
  file: GraphFile;
  reviewer: boolean;
  open: () => void;
  card: () => void;
  label: string;
  publication: () => void;
}) {
  const { t } = useCopy();
  const graph = latestSubmission(file)!;
  const entry = submittedCard(file);
  const decision = entry?.decision;
  const approved = decision?.kind === 'approve';
  const publishable = approved && !!file.target && reviewer;
  const current = currentEdition(file);
  const editing = !reviewer && mayWrite(file);
  const status = approved
    ? 'edApproved'
    : decision
      ? 'edChanges'
      : entry
        ? reviewer
          ? 'edIncoming'
          : 'edPending'
        : file.edition
          ? 'edDraft'
          : 'handoffApproved';
  const action = publishable
    ? 'pubPrepare'
    : approved
      ? 'edRead'
      : editing
        ? decision
          ? 'edEdit'
          : file.edition
            ? 'edResume'
            : current
              ? 'pubRevise'
              : 'edWrite'
        : reviewer && !decision
          ? 'edReview'
          : 'edView';
  return (
    <FileCard
      title={graph.question}
      label={
        label +
        ' · ' +
        (entry ? t('edVersion', { n: entry.number }) : t('handoffRound', { n: graph.number }))
      }
      action={t(action)}
      open={publishable ? publication : card}
      extra={
        <>
          {publishable && (
            <Button sx={{ minHeight: 44 }} onClick={card}>
              {t('edRead')}
            </Button>
          )}
          <Button onClick={open} sx={{ minHeight: 44 }}>
            {t('edOpenGraph')}
          </Button>
        </>
      }
    >
      <Stack gap={0.75}>
        <Typography
          fontWeight={700}
          color={
            approved || !file.edition ? 'success.main' : decision ? 'warning.main' : 'text.primary'
          }
        >
          {t(publishable ? 'pubConnected' : status)}
        </Typography>
        <Typography fontSize={15}>
          {decision?.reason ??
            (entry
              ? t(reviewer ? 'edAwait' : 'edSent')
              : file.edition
                ? t('edPrivate')
                : graph.decision?.reason)}
        </Typography>
        {current && (
          <Typography variant="body2" color="text.secondary">
            {t(currentNotice(file)?.kind === 'suspended' ? 'noticeStillHeld' : 'pubWait', {
              n: current.number,
            })}
          </Typography>
        )}
        {!current && (approved || !file.edition) && (
          <Typography variant="body2" color="text.secondary">
            {t(approved ? 'edReadOnly' : 'edStart')}
          </Typography>
        )}
      </Stack>
    </FileCard>
  );
}

function GraphDossier({
  file,
  reviewer,
  open,
  edit,
  card,
  publication,
  read,
}: {
  file: GraphFile;
  reviewer: boolean;
  open: () => void;
  edit: () => void;
  card: () => void;
  publication: () => void;
  read: () => void;
}) {
  const { t, lang } = useCopy();
  const { draft, id } = file;
  const { count, citation } = contributionProgress(draft);
  const label = t(draft.example ? 'queueExample' : 'queueGraph', { n: id });
  const round = latestSubmission(file);
  const current = currentEdition(file);
  if (current && isPublished(file)) {
    const notice = currentNotice(file);
    const incoming = file.alert?.edition === current.number;
    const matches = file.target?.language === lang;
    const watch = matches && !reviewer && (incoming || canReceiveJin(file));
    return (
      <FileCard
        label={label + ' · ' + t('pubEdition', { n: current.number })}
        title={current.graph.question}
        action={t(
          watch ? (incoming ? 'pubWatch' : 'cvReceive') : notice ? 'noticeRead' : 'pubConsult',
        )}
        open={!matches ? undefined : watch ? publication : read}
        extra={
          watch && (
            <Button onClick={read} sx={{ minHeight: 44 }}>
              {t(notice ? 'noticeRead' : 'pubConsult')}
            </Button>
          )
        }
      >
        {notice ? (
          <>
            <NoticeLabel notice={notice} />
            <Typography>{notice.reason}</Typography>
          </>
        ) : (
          <>
            <Typography fontWeight={700} color={incoming ? 'warning.main' : 'success.main'}>
              {t(incoming ? 'pubAlert' : 'pubLive', { n: current.number })}
            </Typography>
            <Typography>{releasedCard(current).text.answer}</Typography>
          </>
        )}
        <Typography variant="body2" color="text.secondary">
          {!matches
            ? t('pubLanguage')
            : notice?.kind === 'suspended'
              ? t('noticeStillHeld')
              : incoming
                ? t('pubWait', { n: current.number })
                : t('pubPublishedInfo')}
        </Typography>
      </FileCard>
    );
  }
  if (!round)
    return (
      <FileCard label={label} title={draft.question} action={t('queueResume')} open={edit}>
        <Stack gap={0.5}>
          <Typography fontWeight={700}>{t('queueStep_' + draft.step)}</Typography>
          <Typography variant="body2" color="text.secondary">
            {[count ? t('queueDraft', { count }) : t('queueNewLink'), citation]
              .filter(Boolean)
              .join(' · ')}
          </Typography>
        </Stack>
      </FileCard>
    );
  const decision = round.decision;
  const returned = decision?.kind === 'changes';
  const approved = decision?.kind === 'approved';
  if (approved && (!reviewer || submittedCard(file)))
    return (
      <EditorialDossier
        file={file}
        reviewer={reviewer}
        open={open}
        card={card}
        label={label}
        publication={publication}
      />
    );
  const editing = returned && !reviewer;
  const revised = round.number > 1;
  const incoming =
    !!current && !decision && file.rounds[file.rounds.length - 2]?.decision?.kind === 'approved';
  const state = approved
    ? 'handoffApproved'
    : returned
      ? reviewer
        ? 'handoffWaiting'
        : corrected(file)
          ? 'handoffCorrected'
          : 'handoffCorrection'
      : incoming
        ? reviewer
          ? 'pubUpdateGraph'
          : 'pubWaiting'
        : reviewer
          ? revised
            ? 'handoffNewRevision'
            : 'handoffReceived'
          : 'handoffSent';
  const action = editing
    ? corrected(file) || draft.step !== 'graph'
      ? 'queueResume'
      : 'handoffFix'
    : decision || !reviewer
      ? 'handoffView'
      : incoming
        ? 'pubUpdate'
        : revised
          ? 'handoffInspectChange'
          : 'handoffInspect';
  return (
    <FileCard
      label={label + ' · ' + t('handoffRound', { n: round.number })}
      title={round.question}
      action={t(action)}
      open={editing ? edit : open}
      extra={
        editing && (
          <Button sx={{ minHeight: 44 }} onClick={open}>
            {t('handoffPrevious')}
          </Button>
        )
      }
    >
      <Stack gap={0.6}>
        <Typography
          fontWeight={700}
          color={approved ? 'success.main' : returned ? 'warning.main' : 'text.primary'}
        >
          {t(state)}
        </Typography>
        {decision && (
          <Typography fontSize={15}>
            {returned && 'M' + decision.relation + ' · '}
            {decision.reason}
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary">
          {current
            ? t(currentNotice(file)?.kind === 'suspended' ? 'noticeStillHeld' : 'pubWait', {
                n: current.number,
              })
            : approved
              ? t('handoffScope')
              : t('queueDraft', { count: round.links.length }) +
                ' · ' +
                t(reviewer ? 'handoffContributor' : 'handoffReviewer')}
        </Typography>
      </Stack>
    </FileCard>
  );
}

function ReviewDossier({
  file,
  resume,
  extra,
}: {
  file: ReviewFile;
  resume: (id?: string) => void;
  extra?: ReactNode;
}) {
  const { t } = useCopy();
  const summary = reviewProgress(file);
  const next = summary?.next;
  const last = file.events[file.events.length - 1];
  const title =
    file.started && !file.question.draftReview ? t('queueIntro') : t(file.question.title);
  const stage = !file.started ? 'queueChecks' : file.revealed ? 'queueComparison' : 'queueReading';
  return (
    <FileCard
      label={t(stage) + ' · ' + t(file.scope)}
      title={title}
      action={next ? t('queueNextFinding', { id: next.item.id }) : t('queueResume')}
      open={file.started ? () => resume(next?.item.id) : undefined}
      extra={extra}
    >
      {summary ? (
        <Stack gap={0.75}>
          <Typography fontWeight={700}>
            {!summary.total
              ? t('queueNoResults')
              : summary.pending
                ? t('queuePending', { pending: summary.pending, total: summary.total })
                : t('queueDone')}
          </Typography>
          {last && (
            <Typography variant="body2" color="text.secondary">
              {t('queueLastDecision')} · {last.id} · {t(actionLabel(last.action))}
            </Typography>
          )}
          {next && (
            <Typography variant="body2" sx={{ mt: 0.6 }}>
              {t('queueNext')} · {t(next.estimate.outcome)} · {t(next.author)}
            </Typography>
          )}
        </Stack>
      ) : (
        file.started && (
          <Typography variant="body2">
            {t(file.revealed ? 'studioIntro' : 'queueHidden')}
          </Typography>
        )
      )}
    </FileCard>
  );
}

export function EditorialWorkspace({
  lane,
  setLane,
  counts,
  graphs,
  submitted,
  inspectGraph,
  openCard,
  publication,
  readPublication,
  manageNotice,
  noticeExample,
  retraction,
  write,
  files,
  current,
  compare,
  resume,
  scopeChecklist,
  check,
  canCheck,
  example,
  versions,
  received,
  contribution,
  incoming,
  exercises = [],
  measurementTask,
  inspectEvidence,
}: {
  lane: Lane;
  setLane: (lane: Lane) => void;
  counts: QueueCounts;
  graphs: GraphFile[];
  submitted: GraphFile[];
  inspectGraph: (id: number) => void;
  openCard: (file: GraphFile) => void;
  publication: (file: GraphFile) => void;
  readPublication: (file: GraphFile) => void;
  manageNotice: (file: GraphFile) => void;
  noticeExample?: () => void;
  retraction?: () => void;
  write: (start: 'current' | 'blank' | number) => void;
  files: ReviewFile[];
  current: ReviewFile;
  compare?: () => void;
  resume: (file: ReviewFile, id?: string) => void;
  scopeChecklist: (file: ReviewFile) => void;
  check: (file: ReviewFile, label: string) => void;
  canCheck: boolean;
  example?: () => void;
  versions?: () => void;
  received: boolean;
  contribution?: { step?: ReviewStep; holdReason?: string; open: () => void };
  incoming?: { description: string; lane?: Lane; open: () => void };
  exercises?: { title: string; description: string; lane?: Lane; open: () => void }[];
  measurementTask?: ReactNode;
  inspectEvidence: (id: string) => void;
}) {
  const { t, lang } = useCopy();
  const writing = lane === 'contribute';
  const gap = useContext(CoverageContext);
  const stage = gap?.file.stage;
  const existingTitle =
    writing && graphs.some(({ draft }) => draft.question.trim() === t(current.question.title));
  const graphCard = (file: GraphFile) => (
    <Stack gap={0.75} key={file.id}>
      <GraphDossier
        file={file}
        reviewer={!writing}
        open={() => inspectGraph(file.id)}
        edit={() => write(file.id)}
        card={() => openCard(file)}
        publication={() => publication(file)}
        read={() => readPublication(file)}
      />
      {!writing && file.target?.language === lang && noticeStudy(file) && (
        <Button
          color={currentNotice(file) ? 'error' : 'primary'}
          sx={{ minHeight: 46 }}
          startIcon={<Warning />}
          onClick={() => manageNotice(file)}
        >
          {t(currentNotice(file) ? 'noticeSuspend' : 'noticeAssess')}
        </Button>
      )}
    </Stack>
  );
  const [checklistKey, setChecklistKey] = useState<string>();
  const openChecks = !writing && checklistKey === current.key && checklistProgress(current);
  const checks = (file: ReviewFile) => {
    const progress = checklistProgress(file);
    if (!progress) return;
    const { count, total, next } = progress;
    const label = t('checkBrief') + ' · ' + count + '/' + total;
    const action = count ? t(next ? 'queueResumeChecks' : 'queueReadChecks') : label;
    return (
      <Stack gap={1} pt={1}>
        {count > 0 && (
          <>
            <Typography fontWeight={700}>{label}</Typography>
            {next && (
              <Typography>
                {t('queueNext')} · {t(next)}
              </Typography>
            )}
          </>
        )}
        <Button
          variant={count ? 'contained' : 'outlined'}
          endIcon={<Arrow />}
          aria-label={action + ' · ' + t(file.question.title) + ' · ' + t(file.scope)}
          sx={{ minHeight: 46, alignSelf: { sm: 'start' } }}
          onClick={() => {
            scopeChecklist(file);
            setChecklistKey(file.key);
          }}
        >
          {action}
        </Button>
      </Stack>
    );
  };
  const versionsTask = versions && (
    <Task
      title={t('cvEntry')}
      description={t(received ? 'studioActive' : 'studioVersions')}
      icon={<History />}
      open={versions}
    />
  );
  const currentChecks = canCheck && !current.started && !current.checked.length && checks(current);
  const exerciseTask = ({ title, description, open }: (typeof exercises)[number]) => (
    <Task key={title} title={t(title)} description={t(description)} icon={<Tree />} open={open} />
  );
  const contributionTask = contribution && (
    <Task
      title={t('deltaEntry')}
      description={t(
        contribution.holdReason
          ? 'deltaHeld'
          : contribution.step
            ? 'deltaStep_' + contribution.step
            : 'deltaIntro',
      )}
      icon={<Tree />}
      open={contribution.open}
    />
  );
  const tabs = (
    <Tabs
      value={lane}
      onChange={(_, value: Lane) => {
        setChecklistKey(undefined);
        setLane(value);
      }}
      variant="fullWidth"
      aria-label={t('short_studio')}
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        maxWidth: 620,
        width: '100%',
        '& .MuiTab-root': { minWidth: 0, minHeight: 48, fontSize: 16, px: 0.5 },
      }}
    >
      {(['contribute', 'review'] as const).map((key) => (
        <Tab
          key={key}
          id={'queue-' + key}
          aria-controls="workspace-files"
          value={key}
          label={t('queue_' + key) + (counts[key] ? ' · ' + counts[key] : '')}
        />
      ))}
    </Tabs>
  );
  if (openChecks) {
    return (
      <Stack gap={2.25}>
        {tabs}
        <Stack
          role="tabpanel"
          id="workspace-files"
          aria-labelledby="queue-review"
          gap={1}
          maxWidth="78ch"
        >
          <Button
            startIcon={<Back />}
            onClick={() => setChecklistKey(undefined)}
            sx={{ alignSelf: 'start', minHeight: 44 }}
          >
            {t('queueBack')}
          </Button>
          <SectionCard>
            <Stack gap={1.5}>
              <Typography color="primary" variant="body2" fontWeight={700}>
                {t('queueChecks')} · {t(current.scope)}
              </Typography>
              <Typography component="h2" fontSize={20} fontWeight={700} lineHeight={1.3}>
                {t(current.question.title)}
              </Typography>
              <BriefChecks
                q={current.question}
                inspect={inspectEvidence}
                brief={openChecks.brief}
                checked={current.checked}
                next={openChecks.next}
                toggle={(label) => check(current, label)}
              />
            </Stack>
          </SectionCard>
        </Stack>
      </Stack>
    );
  }
  const paper = incoming && (writing || incoming.lane === lane) && (
    <SectionCard>
      <Typography variant="body2" color="primary" fontWeight={700}>
        {t(!incoming.lane ? 'rpIncoming' : writing ? 'srContribution' : 'deltaSimulation')}
      </Typography>
      {exerciseTask({
        title: 'rpEntry',
        description: incoming.description,
        open: incoming.open,
      })}
    </SectionCard>
  );
  const hasWork = counts[lane] > 0;
  // A partial checklist already owns the selected question. Keep independent
  // comparison on that file unless a submitted handoff needs its own context.
  const comparisonInFile = current.checked.length > 0 && !submitted.length;
  const comparisonTask = !current.started && compare && (
    <Task
      title={t('reviewTab')}
      description={t(current.question.draftReview ? 'queueScoped' : 'studioIntro')}
      icon={<Compare />}
      open={compare}
    />
  );
  return (
    <Stack gap={2.25}>
      {tabs}
      <Box
        role="tabpanel"
        id="workspace-files"
        aria-labelledby={'queue-' + lane}
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            md: hasWork ? 'minmax(0, 1.15fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
          },
          maxWidth: hasWork ? undefined : 680,
          gap: 2.5,
          alignItems: 'start',
        }}
      >
        {measurementTask && (
          <Box sx={{ gridColumn: '1 / -1', maxWidth: 680, minWidth: 0 }}>{measurementTask}</Box>
        )}
        {hasWork && (
          <Stack gap={1.5} minWidth={0}>
            <Typography component="h2" fontSize={20} fontWeight={700}>
              {t(writing ? 'queueWork' : 'queueReview')}
            </Typography>
            {gap && stage && coverageLane(stage) === lane && (
              <FileCard
                label={t(
                  stage === 'reported'
                    ? 'gapNew'
                    : stage === 'changes'
                      ? 'gapEdited'
                      : stage === 'submitted'
                        ? 'gapSubmitted'
                        : 'gapApproved',
                )}
                title={t('gapQuestion')}
                action={t(
                  stage === 'submitted'
                    ? 'gapRead'
                    : stage === 'approved'
                      ? 'gapEdit'
                      : gap.file.selected.length
                        ? 'gapResume'
                        : 'gapFind',
                )}
                open={gap.open}
              >
                <Typography color="text.secondary">
                  {t(
                    stage === 'changes'
                      ? 'gapReason'
                      : stage === 'approved'
                        ? 'gapNewLocation'
                        : 'gapPending',
                  )}
                </Typography>
              </FileCard>
            )}
            {incoming?.lane === lane && paper}
            {exercises
              .filter((task) => task.lane === lane)
              .map((task) => (
                <SectionCard key={task.title}>
                  <Typography variant="body2" color="primary" fontWeight={700}>
                    {t(writing ? 'srContribution' : 'deltaSimulation')}
                  </Typography>
                  {exerciseTask(task)}
                </SectionCard>
              ))}
            {writing ? (
              graphs
                .filter((file) => file.draft.question.trim())
                .reverse()
                .map(graphCard)
            ) : (
              <>
                {contribution?.step && contribution.step !== 'approved' && (
                  <SectionCard>
                    <Typography variant="body2" color="primary" fontWeight={700}>
                      {t('deltaSimulation')}
                    </Typography>
                    {contributionTask}
                    {contribution.holdReason && (
                      <Typography
                        sx={{
                          borderLeft: 3,
                          borderColor: 'warning.main',
                          pl: 1.5,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {contribution.holdReason}
                      </Typography>
                    )}
                  </SectionCard>
                )}
                {[...submitted].reverse().map(graphCard)}
                {files.map((file) => (
                  <ReviewDossier
                    key={file.key}
                    file={file}
                    resume={(id) => resume(file, id)}
                    extra={
                      comparisonInFile && file.key === current.key && comparisonTask ? (
                        <Stack gap={1} divider={<Divider />}>
                          {checks(file)}
                          {comparisonTask}
                        </Stack>
                      ) : (
                        checks(file)
                      )
                    }
                  />
                ))}
                {received && (
                  <SectionCard>
                    <Typography color="primary" fontWeight={700} variant="body2">
                      {t('queueNewPaper')}
                    </Typography>
                    {versionsTask}
                  </SectionCard>
                )}
              </>
            )}
            <Typography color="text.secondary" variant="body2">
              {t('queueSession')}
            </Typography>
          </Stack>
        )}
        <Stack gap={1.5} minWidth={0}>
          {!writing && submitted.length > 0 && !current.started && (compare || currentChecks) ? (
            <Box
              component="details"
              sx={{
                '& summary': {
                  cursor: 'pointer',
                  color: 'text.secondary',
                  fontWeight: 700,
                  py: 1.6,
                },
              }}
            >
              <summary>{t('handoffOther')}</summary>
              <Typography fontWeight={700}>{t(current.question.title)}</Typography>
              {compare && (
                <Task
                  title={t('reviewTab')}
                  description={t('handoffIndependent')}
                  icon={<Compare />}
                  open={compare}
                />
              )}
              {currentChecks}
            </Box>
          ) : existingTitle ? (
            <Button
              variant="outlined"
              startIcon={<Add />}
              sx={{ minHeight: 46 }}
              onClick={() => write('current')}
            >
              {t('queueAnother')}
            </Button>
          ) : (
            (writing || (!comparisonInFile && (comparisonTask || currentChecks))) && (
              <SectionCard>
                <Typography color="text.secondary" variant="body2" mb={0.5}>
                  {t('queueCurrent')}
                </Typography>
                <Typography fontWeight={700} fontSize={18} lineHeight={1.35}>
                  {t(current.question.title)}
                </Typography>
                <Stack mt={1.5} divider={<Divider />} sx={{ borderTop: 1, borderColor: 'divider' }}>
                  {writing ? (
                    <Task
                      title={t('studioDocument')}
                      description={t('studioFromQuestion')}
                      icon={<Tree />}
                      open={() => write('current')}
                    />
                  ) : (
                    <>
                      {currentChecks}
                      {comparisonTask}
                    </>
                  )}
                </Stack>
              </SectionCard>
            )
          )}
          {!writing && !measurementTask && !compare && !canCheck && (
            <Typography>{t('queueNoReview')}</Typography>
          )}
          {writing && (
            <Button
              startIcon={<Add />}
              variant="outlined"
              sx={{ minHeight: 46, alignSelf: { md: 'start' } }}
              onClick={() => write('blank')}
            >
              {t('authorNew')}
            </Button>
          )}
          {incoming?.lane !== lane && paper}
          {((writing && example) ||
            (!writing &&
              ((!received && versions) ||
                noticeExample ||
                retraction ||
                contribution ||
                exercises.some((task) => !task.lane)))) && (
            <Box
              component="details"
              sx={{
                '& summary': {
                  cursor: 'pointer',
                  color: 'text.secondary',
                  fontWeight: 700,
                  py: 1.6,
                },
              }}
            >
              <summary>{t('studioDemos')}</summary>
              {writing && example ? (
                <Task
                  title={t('cgReplay')}
                  description={t('studioGuided')}
                  icon={<Tree />}
                  open={example}
                />
              ) : (
                <>
                  {exercises.filter((task) => !task.lane).map(exerciseTask)}
                  {(!contribution?.step || contribution.step === 'approved') && contributionTask}
                  {noticeExample && (
                    <Task
                      title={t('noticeExercise')}
                      description={t('noticeExplanation')}
                      icon={<Warning />}
                      open={noticeExample}
                    />
                  )}
                  {retraction && (
                    <Task
                      title={t('rtExercise')}
                      description={t('rtExplain')}
                      icon={<Tree />}
                      open={retraction}
                    />
                  )}
                  {!received && versionsTask}
                </>
              )}
            </Box>
          )}
          {!hasWork && (
            <Typography color="text.secondary" variant="body2">
              {!writing && !measurementTask && t('queuePrivate') + ' '}
              {t('queueSession')}
            </Typography>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}
