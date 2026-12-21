import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ArrowForwardRounded';
import Tune from '@mui/icons-material/TuneRounded';
import History from '@mui/icons-material/HistoryRounded';
import { type ManualDraft, compareReadings } from './manual';
import type { Corpus } from './model';
import { useCopy } from './useCopy';
import { BenefitText, DocumentLink } from './ClinicalBrief';
import { format } from './evidence';
import { manualConsensus } from './manualConsensus';
import { acupunctureProjection, type AcupunctureProjection } from './acupunctureCase';
import { ConsensusDiagram } from './ConsensusDiagram';
import { ConsensusEvidence, type Inspection } from './ConsensusEvidence';
import { CardReading } from './CardReading';
import { StatusBadge } from '../components/ui';
import {
  reviewItems,
  reviewState,
  type CardItem,
  type CardDecision,
  type Section,
} from './cardDecisions';

type StudyProps = {
  study: AcupunctureProjection;
  guidance: boolean;
  inspect: (part: Inspection) => void;
};
const textLink = { px: 0, alignSelf: 'start', textAlign: 'left', lineHeight: 1.4 };
function Prepare({
  study,
  guidance,
  select,
  inspect,
}: StudyProps & { select: (on: boolean) => void }) {
  const { t, lang } = useCopy();
  const { first, second, third, brief } = study;
  return (
    <Stack gap={2}>
      <Stack gap={0.55}>
        <Typography component="h3" fontWeight={700} fontSize={18}>
          {t('cgOne')}
        </Typography>
        <Typography>{t('cgOneText', { amount: format(-study.difference.value, lang) })}</Typography>
        <Button onClick={() => inspect('effect')} sx={textLink} endIcon={<Next />}>
          M{first.id} ↔ M{second.id} · {t('pairKind_divergence')}
        </Button>
      </Stack>
      <Divider />
      <Stack gap={0.55}>
        <Typography component="h3" fontWeight={700} fontSize={18}>
          {t('cgTwo')}
        </Typography>
        <Typography>
          {t('cgTwoText', { amount: format(-study.overview.estimate!.value, lang) })}
        </Typography>
        <Button onClick={() => inspect('relevance')} sx={textLink} endIcon={<Next />}>
          M{third.id} · {study.sources[2].citation}
        </Button>
      </Stack>
      <Divider />
      <Stack gap={1.2}>
        <Typography component="h3" fontWeight={700} fontSize={18}>
          {t('cgLayer')}
        </Typography>
        {brief.guidance && (
          <ToggleButtonGroup
            exclusive
            fullWidth
            value={guidance ? 'fr' : 'studies'}
            aria-label={t('cgLayer')}
            onChange={(_, key) => {
              if (key) select(key === 'fr');
            }}
            sx={{
              '& .MuiToggleButton-root': {
                minHeight: 46,
                textTransform: 'none',
                px: 1,
                py: 0.75,
                fontWeight: 700,
                fontSize: 15,
              },
              '& .MuiToggleButton-root.Mui-selected': {
                color: 'primary.main',
                borderColor: 'primary.main',
                bgcolor: 'background.default',
              },
            }}
          >
            <ToggleButton value="studies">{t('cgResearch')}</ToggleButton>
            <ToggleButton value="fr">{t('cgFrance')}</ToggleButton>
          </ToggleButtonGroup>
        )}
        <Typography variant="body2" color="text.secondary">
          {t(guidance ? 'cgExternal' : 'cgOnly')}
        </Typography>
        {guidance && brief.guidance && (
          <Button onClick={() => inspect('guidance')} sx={textLink} endIcon={<Next />}>
            {t('cgReadHas')} · {brief.guidance.reference}
          </Button>
        )}
      </Stack>
    </Stack>
  );
}

function Preview({
  study,
  guidance,
  inspect,
  items,
  log,
}: StudyProps & { items: CardItem[]; log: CardDecision[] }) {
  const { t } = useCopy();
  const { q, brief } = study;
  const sectionCopy = (section: Section) => {
    const item = items.find((i) => i.section === section);
    if (!item) throw new Error('Missing card section ' + section);
    const { status, applied } = reviewState(log, item);
    const note = status !== 'pending' && status !== 'approve' && (
      <StatusBadge
        tone="warning"
        label={t('crTitle_' + section) + ' · ' + t('crState_' + status)}
      />
    );
    return { note, applied };
  };
  const position = guidance && brief.guidance ? sectionCopy('guidance') : undefined;
  const effect = sectionCopy('effect');
  const relevance = sectionCopy('relevance');
  return (
    <Stack gap={2.25} sx={{ overflowWrap: 'anywhere' }}>
      {position && brief.guidance ? (
        <Stack gap={1.25}>
          <Typography component="h3" color="primary" fontWeight={700} fontSize={16}>
            {t('cgPosition')}
          </Typography>
          <Typography fontSize={19} fontWeight={700} lineHeight={1.4}>
            {t(brief.position)}
          </Typography>
          {position.note}
          <Typography>{position.applied}</Typography>
          <DocumentLink {...brief.guidance} />
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t('cgNoGuidance')}
        </Typography>
      )}
      <Divider />
      <Stack gap={1.1}>
        <Typography component="h3" color="primary" fontWeight={700} fontSize={16}>
          {t('benefitHeading')}
        </Typography>
        {effect.note}
        <BenefitText
          q={q}
          brief={brief}
          wording={effect.applied}
          estimateNote={relevance.note}
          clarification={relevance.applied}
          inspect={() => inspect('relevance')}
        />
      </Stack>
      <Button fullWidth onClick={() => inspect('trace')} variant="outlined" endIcon={<Next />}>
        {t('cgTrace')} ({study.sources.length})
      </Button>
    </Stack>
  );
}

const detailTitles = {
  effect: 'cgEffect',
  relevance: 'matchOpt_relevance',
  count: 'matchOpt_count',
  other: 'cgOther',
  trace: 'cgTrace',
  guidance: 'cgFrance',
  overlap: 'cgReports',
};
const headers = { diagram: 'cgGraphStatus', prepare: 'cgSetupStatus', card: 'cgCardStatus' };
const returns = { diagram: 'cgReturn', prepare: 'cgBackSetup', card: 'cgBackCard' };
type Screen = keyof typeof headers;

export function ConsensusJourney({
  versions,
  draft,
  update,
  corpus,
  close,
}: {
  draft: ManualDraft;
  versions?: () => void;
  update: (d: ManualDraft) => void;
  corpus?: Corpus;
  close: () => void;
}) {
  const copy = useCopy();
  const { t } = copy;
  const [review, setReview] = useState(false);
  const [screen, setScreen] = useState<Screen>('diagram');
  const [detail, inspect] = useState<Inspection>();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [screen, detail, review]);
  const group = manualConsensus(draft);
  if (!group) throw new Error('Consensus requires parallel statements');
  const study = acupunctureProjection(group, corpus);
  const ready = !!study && !study.barrier;
  const guidance = !!(draft.includeGuidance && study?.brief.guidance);
  const items = ready && screen === 'card' ? reviewItems(study, guidance, copy) : [];
  if (ready && review)
    return (
      <CardReading
        draft={draft}
        group={group}
        study={study}
        items={items}
        update={update}
        exit={() => setReview(false)}
        close={close}
      />
    );
  const graph = () => update({ ...draft, step: 'graph' });
  const back = () => {
    if (detail) inspect(undefined);
    else if (screen === 'diagram') graph();
    else setScreen(screen === 'prepare' ? 'diagram' : 'prepare');
  };
  const examine = study?.revisit;
  const next = () => {
    if (detail) back();
    else if (examine) update(compareReadings(draft, examine[0], examine[1]));
    else if (!ready) graph();
    else setScreen(screen === 'diagram' ? 'prepare' : screen === 'prepare' ? 'card' : 'diagram');
  };
  const action = detail
    ? returns[screen]
    : examine
      ? 'cgRecheck'
      : !ready
        ? 'matchListBack'
        : screen === 'diagram'
          ? 'cgGo'
          : screen === 'prepare'
            ? 'cgSee'
            : 'cgReturn';
  const title = detail
    ? t(detailTitles[detail])
    : screen === 'prepare'
      ? t('cgSetup')
      : screen === 'card'
        ? t('cgTitle')
        : study
          ? t('cgGraph')
          : draft.question;
  return (
    <>
      <DialogTitle component="div" sx={{ px: { xs: 2.5, sm: 3 }, pt: 1.5, pb: 0 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography color="warning.main" fontSize={14} fontWeight={700} flex={1}>
            {t(detail ? 'cgProofStatus' : headers[screen])}
          </Typography>
          {!detail && ready && screen === 'card' && (
            <Button onClick={() => setReview(true)}>{t('crStart')}</Button>
          )}
          <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent key={detail ?? screen} sx={{ px: { xs: 2.5, sm: 3 }, pb: 3 }}>
        <Box sx={{ mt: 0.75, mb: 2 }}>
          <Typography
            component="h2"
            id="author-title"
            tabIndex={-1}
            ref={heading}
            fontSize={{ xs: 22, sm: 24 }}
            lineHeight={1.28}
            fontWeight={700}
            sx={{ outline: 'none' }}
          >
            {title}
          </Typography>
          {!detail && screen === 'card' && (
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              {t(guidance ? 'cgCountry' : 'acupunctureScope')}
            </Typography>
          )}
        </Box>
        {detail ? (
          <ConsensusEvidence group={group} study={study} detail={detail} />
        ) : ready && screen === 'prepare' ? (
          <Prepare
            study={study}
            guidance={guidance}
            select={(includeGuidance) => update({ ...draft, includeGuidance })}
            inspect={inspect}
          />
        ) : ready && screen === 'card' ? (
          <Preview
            study={study}
            guidance={guidance}
            items={items}
            log={draft.cardDecisions ?? []}
            inspect={inspect}
          />
        ) : (
          <ConsensusDiagram group={group} study={study} inspect={inspect} />
        )}
        {versions && !detail && ready && screen === 'card' && (
          <Button fullWidth onClick={versions} sx={{ mt: 1 }} startIcon={<History />}>
            {t('cvSimulate')}
          </Button>
        )}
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
        {!detail && screen === 'card' && (
          <Button
            startIcon={<Tune />}
            aria-label={t('cgChangeScope')}
            sx={{ px: 1 }}
            onClick={back}
          >
            {t('cgEditScope')}
          </Button>
        )}
        {!detail && screen !== 'card' && (ready || examine) && (
          <IconButton
            onClick={back}
            aria-label={t(screen === 'diagram' ? 'matchListBack' : 'cgReturn')}
            sx={{ width: 44, height: 44 }}
          >
            <ArrowBack />
          </IconButton>
        )}
        <Button
          fullWidth
          onClick={next}
          sx={{ minHeight: 48, flex: 1 }}
          variant="contained"
          startIcon={
            detail || screen === 'card' || (!ready && !examine) ? <ArrowBack /> : undefined
          }
          endIcon={!detail && screen !== 'card' && (ready || examine) ? <Next /> : undefined}
        >
          {t(action)}
        </Button>
      </DialogActions>
    </>
  );
}
