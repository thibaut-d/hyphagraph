import { useContext, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import External from '@mui/icons-material/OpenInNewRounded';
import {
  coeliacArticle,
  coeliacPath,
  direct,
  indirect,
  reportSource,
  studies,
  type GapFile,
} from './coeliacEvidence';
import { coverageLane } from './coverageFile';
import { CoverageContext, CoverageOrigin, type CoverageSession } from './coverageSession';
import type { Lane } from './editorialFiles';
import { ReviewFrame } from './ReviewFrame';
import { useCopy } from './useCopy';

type Study = typeof indirect;
const now = () => new Date().toISOString();
const short = { lang: 'gapLangShort', brannagan: 'gapBrannaganShort' };

function Citation({ name, url }: { name: string; url: string }) {
  return (
    <Link
      href={url}
      hrefLang="en"
      target="_blank"
      rel="noopener noreferrer"
      sx={{
        display: 'inline-flex',
        alignSelf: 'start',
        alignItems: 'center',
        gap: 0.6,
        minHeight: 44,
        fontWeight: 700,
      }}
      variant="body2"
      underline="hover"
    >
      {name} <External sx={{ fontSize: 16 }} />
    </Link>
  );
}

export function GapReport({ session }: { session: CoverageSession }) {
  const { t } = useCopy();
  const lane = coverageLane(session.file.stage);
  const origin = useContext(CoverageOrigin);
  return (
    <Stack gap={1} pt={0.75}>
      <Divider />
      {lane ? (
        <>
          <Typography role="status" fontWeight={700}>
            {t('gapReported')}
          </Typography>
          <Typography variant="body2">{t('gapPending')}</Typography>
          <Button variant="outlined" sx={{ minHeight: 46 }} onClick={session.queue}>
            {t(lane === 'contribute' ? 'gapQueue' : 'gapReviewQueue')}
          </Button>
        </>
      ) : (
        <Button
          variant="outlined"
          sx={{ minHeight: 46 }}
          onClick={() => {
            if (!origin) throw new Error('Missing reading path for the report');
            session.send({ type: 'report', origin, at: now() });
          }}
        >
          {t('gapReport')}
        </Button>
      )}
      <Typography variant="body2" color="text.secondary">
        {t('gapLocal')}
      </Typography>
    </Stack>
  );
}

function Origin({ file }: { file: GapFile }) {
  const { t } = useCopy();
  return (
    <Stack gap={0.5}>
      <Typography variant="body2" color="text.secondary" fontWeight={700}>
        {t('gapReportKey')}
      </Typography>
      <Typography component="h3" fontSize={19} fontWeight={700} lineHeight={1.35}>
        {t('gapQuestion')}
      </Typography>
      <History file={file} />
    </Stack>
  );
}
function History({ file }: { file: GapFile }) {
  const { t, lang } = useCopy();
  return (
    <Box component="details">
      <summary style={{ minHeight: 44, cursor: 'pointer', fontWeight: 700, paddingTop: 10 }}>
        {t('gapHistory')}
      </summary>
      <Stack gap={1.5} pl={1.5} borderLeft={2} borderColor="divider">
        <Stack>
          <Typography variant="body2">{t('gapOrigin')}</Typography>
          <Citation url={reportSource.url} name={t(reportSource.label)} />
        </Stack>
        {file.history.map((item, i) => (
          <Stack key={i}>
            <Typography fontWeight={700}>{t('gapEvt_' + item.stage)}</Typography>
            <Typography variant="body2" color="text.secondary">
              {new Date(item.at).toLocaleString(lang)}
            </Typography>
            {item.papers.length > 0 && (
              <Typography variant="body2">
                {item.papers.map((id) => studies[id].citation).join(' / ')}
              </Typography>
            )}
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

export function CoverageAudit({ article }: { article: string }) {
  const session = useContext(CoverageContext);
  if (
    !session ||
    session.file.stage !== 'applied' ||
    article !== coeliacPath(session.file).slice(-1)[0]
  )
    return null;
  return <History file={session.file} />;
}

function Paper({
  study,
  summary,
  choice,
}: {
  study: Study;
  summary: string;
  choice?: { active: boolean; toggle: () => void };
}) {
  const { t } = useCopy();
  return (
    <Stack gap={0.3} py={0.65}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        columnGap={0.5}
      >
        {choice ? (
          <FormControlLabel
            sx={{ mr: 0 }}
            label={<Typography fontWeight={700}>{t(study.heading)}</Typography>}
            control={<Checkbox checked={choice.active} onChange={choice.toggle} />}
          />
        ) : (
          <Typography fontWeight={700}>{t(study.heading)}</Typography>
        )}
        <Citation name={study.citation} url={study.url} />
      </Stack>
      <Typography lineHeight={1.45}>{t(summary)}</Typography>
      <Box component="details">
        <summary>{t('gapDetails')}</summary>
        <Stack gap={1} pb={1}>
          <Typography>{t(study.text)}</Typography>
          {study.note && (
            <Typography variant="body2" color="text.secondary">
              {t(study.note)}
            </Typography>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}

function Library({ session }: { session: CoverageSession }) {
  const { t } = useCopy();
  const [query, filter] = useState('');
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .replace(/œ/g, 'oe')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const matches = (paper: Study) => {
    const text = normalize(
      [
        paper.citation,
        t(paper.heading),
        t(paper.text),
        paper.note ? t(paper.note) : '',
        t('sfnCeliac'),
      ].join(' '),
    );
    return normalize(query)
      .trim()
      .split(/\s+/)
      .every((word) => text.includes(word));
  };
  const relevant = direct.filter((id) => matches(studies[id]));
  const broader = matches(indirect);
  return (
    <Stack gap={0.75}>
      <TextField
        fullWidth
        label={t('gapQuery')}
        value={query}
        type="search"
        onChange={(e) => filter(e.target.value)}
      />
      <Typography variant="body2" color="text.secondary">
        {t('gapLocalLibrary')}
      </Typography>
      <Stack divider={<Divider />}>
        {relevant.map((id) => (
          <Paper
            key={id}
            study={studies[id]}
            summary={short[id]}
            choice={{
              active: session.file.selected.includes(id),
              toggle: () => session.send({ type: 'select', paper: id }),
            }}
          />
        ))}
        {broader && <Paper study={indirect} summary="gapRegistryShort" />}
        {!relevant.length && !broader && (
          <Stack gap={1} py={2}>
            <Typography role="status">{t('gapNoResults')}</Typography>
            <Button onClick={() => filter('')}>{t('gapReset')}</Button>
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}

function Preview({ file }: { file: GapFile }) {
  const { t } = useCopy();
  const article = coeliacArticle(file);
  const omitted = direct.filter((id) => !file.selected.includes(id));
  return (
    <>
      <Stack gap={0.75} sx={{ pl: 1.75, borderLeft: 3, borderColor: 'primary.main' }}>
        <Typography fontWeight={700}>{t('dgFibres')}</Typography>
        <Typography color="primary" fontWeight={700} variant="body2">
          {t('sfnAlsoSeen')}
        </Typography>
        <Typography fontWeight={700}>{t(article.question)}</Typography>
      </Stack>
      <Typography lineHeight={1.5}>{t(article.summary)}</Typography>
      <Stack>
        <Typography component="h3" fontWeight={700} color="text.secondary">
          {t('gapSelected')}
        </Typography>
        <Stack divider={<Divider />}>
          {file.selected.map((id) => (
            <Paper key={id} study={studies[id]} summary={short[id]} />
          ))}
        </Stack>
        <Divider />
        <Box component="details">
          <summary>
            {t('gapOutside')} ({omitted.length + 1})
          </summary>
          <Paper study={indirect} summary="gapRegistryShort" />
          {omitted.map((id) => (
            <Paper key={id} study={studies[id]} summary="gapOmitted" />
          ))}
        </Box>
      </Stack>
    </>
  );
}

export function CoverageReview({
  session,
  close,
  handoff,
  apply,
}: {
  session: CoverageSession;
  close: () => void;
  handoff: (lane: Lane) => void;
  apply: () => void;
}) {
  const { t } = useCopy();
  const { file, send } = session;
  const author = coverageLane(file.stage) === 'contribute';
  const [preview, show] = useState(false);
  const [population, checkPopulation] = useState(false);
  const [scope, checkScope] = useState(false);
  const returned = file.stage === 'changes';
  const approval = file.stage === 'approved';
  const page = author ? (preview ? 'gapPropose' : 'gapChoose') : approval ? 'gapEdit' : 'gapRead';
  const check = (key: string, value: boolean, change: (checked: boolean) => void) => (
    <FormControlLabel
      sx={{ mr: 0, minHeight: 48 }}
      label={t(key)}
      control={<Checkbox checked={value} onChange={(e) => change(e.target.checked)} />}
    />
  );
  if (approval)
    return (
      <ReviewFrame page={page} title={page} close={close} action={{ key: 'gapApply', run: apply }}>
        <Alert severity="success">{t('gapApproved')}</Alert>
        <Stack gap={0.5}>
          <Typography fontWeight={700}>{t('gapBefore')}</Typography>
          <Typography>{t('gapOld')}</Typography>
        </Stack>
        <Stack gap={0.75}>
          <Typography fontWeight={700} color="primary">
            {t('gapAfter')}
          </Typography>
          <Typography>{t('gapNewLocation')}</Typography>
        </Stack>
        <Stack gap={1} bgcolor="action.hover" p={2} borderRadius={2}>
          <Typography variant="h6" component="h3">
            {t('sfnCeliac')}
          </Typography>
          <Typography fontWeight={700} color="primary" variant="body2">
            {t('sfnAlsoSeen')}
          </Typography>
          <Typography>{t(coeliacArticle(file).summary)}</Typography>
          <Typography variant="body2">
            {file.selected.map((id) => studies[id].citation).join(' / ')}
          </Typography>
        </Stack>
        <Typography color="text.secondary" variant="body2">
          {t('gapNoPublish')}
        </Typography>
      </ReviewFrame>
    );

  const action = author
    ? preview
      ? {
          key: returned ? 'gapSubmitAgain' : 'gapSubmit',
          disabled: returned && !population,
          run: () => {
            send({ type: 'submit', at: now(), rechecked: population });
            handoff('review');
          },
        }
      : {
          key: 'gapNext',
          disabled: !file.selected.length,
          run: () => show(true),
        }
    : {
        key: 'gapApprove',
        disabled: !population || !scope,
        run: () => send({ type: 'approve', population, scope, at: now() }),
      };
  const secondary =
    author && !preview ? (
      <Typography role="status" align="center" variant="body2">
        {t('gapPaperCount', { n: file.selected.length })}
      </Typography>
    ) : !author ? (
      <Button
        onClick={() => {
          send({ type: 'return', at: now() });
          handoff('contribute');
        }}
      >
        {t('gapRequest')}
      </Button>
    ) : undefined;
  return (
    <ReviewFrame
      page={page}
      title={page}
      author={author}
      close={close}
      action={action}
      secondary={secondary}
      back={
        author && preview
          ? () => {
              show(false);
              checkPopulation(false);
            }
          : undefined
      }
    >
      <Origin file={file} />
      {returned && <Alert severity="info">{t('gapReason')}</Alert>}
      {author && !preview ? (
        <Library session={session} />
      ) : (
        <>
          <Preview file={file} />
          {returned && check('gapRechecked', population, checkPopulation)}
          {!author && (
            <Stack gap={1}>
              {check('gapCheckN', population, checkPopulation)}
              {check('gapCheckType', scope, checkScope)}
            </Stack>
          )}
        </>
      )}
    </ReviewFrame>
  );
}
