import { Button, Divider, Stack, Typography, useMediaQuery } from '@mui/material';
import Edit from '@mui/icons-material/EditNoteRounded';
import Check from '@mui/icons-material/FactCheckOutlined';
import { SectionCard, StatusBadge } from '../components/ui';
import { publications } from './evidence';
import type { Lane } from './editorialFiles';
import type { ReaderNotice } from './graphSubmission';
import type { Question, ReadingMode } from './model';
import { NoticeLabel } from './ReaderNotice';
import { Task } from './Task';
import { useCopy } from './useCopy';
import { DestinationIcon } from './WorkbenchNavigation';

export type HomeAction = ReadingMode | Lane;
export type CardState = {
  notice?: Pick<ReaderNotice, 'kind'>;
  edition?: number;
  revised: boolean;
};

export function CardStatus({ state, question }: { state: CardState; question: Question }) {
  const { t } = useCopy();
  if (state.notice) return <NoticeLabel notice={state.notice} />;
  if (state.revised) return <StatusBadge tone="info" label={t('pcRevised')} />;
  if (state.edition)
    return <StatusBadge tone="success" label={t('pubLive', { n: state.edition })} />;
  return question.brief ? <StatusBadge tone="warning" label={t('homeNoCard')} /> : null;
}

function readerAction(question: Question, state: CardState, t: ReturnType<typeof useCopy>['t']) {
  if (state.notice?.kind === 'suspended')
    return { title: t('noticeRead'), description: t('noticeHomeHeld') };
  if (state.notice || state.edition || state.revised || !question.brief)
    return {
      title: t('home_practitioner'),
      description: t(state.notice ? 'noticeHomeWarn' : 'homeHint_practitioner'),
    };
  const guidance = question.brief.guidance;
  const publication = guidance?.source.publication;
  if (guidance?.entryLabel && publication)
    return {
      title: t(guidance.entryLabel),
      description: [
        publication.jurisdiction === 'FR' && t('france'),
        guidance.reference,
        publication.year,
      ]
        .filter(Boolean)
        .join(' · '),
    };
  return { title: t('homeDraft'), description: t('homeDraftHint') };
}

export function QuestionActions({
  question,
  state,
  reference,
  finding,
  open,
}: {
  question: Question;
  state: CardState;
  reference?: string;
  finding?: string;
  open: (action: HomeAction) => void;
}) {
  const { t } = useCopy();
  const compact = useMediaQuery('(max-width: 379px)');
  const outcomes = question.reviewMap?.groups.length;
  const source = finding && question.branches.find((item) => item.id === finding);
  const group =
    finding && question.reviewMap?.groups.find((item) => item.findings.includes(finding));
  return (
    <>
      <SectionCard>
        <Stack gap={0.85} pb={1.4}>
          <Typography variant="body2" color="primary" fontWeight={700}>
            {t(question.scope)}
            {reference && ' · ' + reference}
          </Typography>
          <Typography
            component="h1"
            variant="h5"
            sx={{ fontSize: { xs: 21, sm: 24 }, lineHeight: 1.3, textWrap: 'balance' }}
          >
            {t(question.title)}
          </Typography>
          <CardStatus question={question} state={state} />
        </Stack>
        <Divider />
        <Task
          {...readerAction(question, state, t)}
          icon={<DestinationIcon id="practitioner" />}
          open={() => open('practitioner')}
        />
        <Divider />
        <Task
          title={t('home_researcher')}
          description={
            source && group
              ? t(source.term.name) + ' · ' + t(group.label)
              : outcomes
                ? t('homeStudies', { outcomes, papers: publications(question).length })
                : t('homeHint_researcher')
          }
          icon={<DestinationIcon id="researcher" />}
          open={() => open('researcher')}
        />
      </SectionCard>
      <SectionCard>
        <Typography component="h2" fontWeight={700} fontSize={18}>
          {t('short_studio')}
        </Typography>
        {compact ? (
          <Stack direction="row" gap={1} pt={1}>
            {(['contribute', 'review'] as const).map((lane) => (
              <Button
                key={lane}
                fullWidth
                variant="outlined"
                sx={{ minHeight: 44, px: 1 }}
                onClick={() => open(lane)}
              >
                {t('queue_' + lane)}
              </Button>
            ))}
          </Stack>
        ) : (
          <Stack divider={<Divider />}>
            <Task
              title={t('queue_contribute')}
              description={t('homeContribute')}
              icon={<Edit />}
              open={() => open('contribute')}
            />
            <Task
              title={t('queue_review')}
              description={t('homeReview')}
              icon={<Check />}
              open={() => open('review')}
            />
          </Stack>
        )}
      </SectionCard>
    </>
  );
}
