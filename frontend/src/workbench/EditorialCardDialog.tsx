import { useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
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
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import { useCopy } from './useCopy';
import { Wording, Comparisons } from './GraphHandoff';
import { PassageCard } from './ManualPassage';
import {
  approvedGraph,
  canDecideCard,
  cardFields,
  currentEdition,
  currentNotice,
  changesSince,
  releasedCard,
  decideCard,
  editCard,
  mayWrite,
  readyToSubmit,
  submitCard,
  submittedCard,
  type CardText,
  type EditorialFile,
  type EditorialReview,
} from './editorialCard';
import type { GraphFile, Submission } from './graphSubmission';
import type { PublishedEdition } from './publication';

const fieldKeys: Record<keyof CardText, string> = {
  answer: 'edAnswer',
  population: 'edPopulation',
  benefit: 'edBenefit',
  limits: 'edLimits',
};

export function CitationList({ graph }: { graph: Submission }) {
  const { t } = useCopy();
  return (
    <Stack gap={0.75}>
      {graph.links.map(({ id, passage }) => {
        const source = passage.origin === 'library' ? passage.source : undefined;
        const label =
          passage.origin === 'author'
            ? [passage.reference, passage.locator]
            : [
                source?.publication
                  ? [
                      source.publication.jurisdiction === 'FR' && t('france'),
                      source.publication.authors,
                      source.publication.issuer,
                      source.publication.year,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : source?.citation,
                source?.locator && t(source.locator),
                source?.page && 'p. ' + source.page,
              ];
        return (
          <Typography key={id} color="text.secondary" variant="body2">
            M{id} · {label.filter(Boolean).join(' · ')}
          </Typography>
        );
      })}
    </Stack>
  );
}

export function TextReading({ text, language }: { text: CardText; language: string }) {
  const { t } = useCopy();
  return (
    <Stack gap={2.25}>
      {cardFields.map((key) =>
        key === 'answer' ? (
          <Box key={key} sx={{ pl: 1.75, py: 0.35, borderLeft: 3, borderColor: 'primary.main' }}>
            <Typography
              fontSize={18}
              lang={language}
              fontWeight={700}
              lineHeight={1.45}
              whiteSpace="pre-line"
            >
              {text.answer}
            </Typography>
          </Box>
        ) : (
          <Stack key={key} gap={0.5}>
            <Typography component="h3" color="primary" fontWeight={700} fontSize={15}>
              {t(fieldKeys[key])}
            </Typography>
            <Typography lang={language} lineHeight={1.52} whiteSpace="pre-line">
              {text[key]}
            </Typography>
          </Stack>
        ),
      )}
    </Stack>
  );
}

export function Changes({
  edition,
  text,
  approved = false,
}: {
  edition: PublishedEdition;
  text: CardText;
  approved?: boolean;
}) {
  const { t } = useCopy();
  const before = releasedCard(edition).text;
  return (
    <Stack gap={2.25}>
      {changesSince(edition, text).map((key) => (
        <Stack key={key} gap={1.25}>
          <Typography fontWeight={700}>{t(fieldKeys[key])}</Typography>
          <Box sx={{ borderLeft: 3, borderColor: 'divider', pl: 1.5, color: 'text.secondary' }}>
            <Typography fontSize={14} fontWeight={700}>
              {t('pubBefore')}
            </Typography>
            <Typography fontSize={15}>{before[key]}</Typography>
          </Box>
          <Box sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5 }}>
            <Typography fontSize={14} fontWeight={700} color="primary">
              {t(approved ? 'pubApproved' : 'pubAfter')}
            </Typography>
            <Typography fontSize={15}>{text[key]}</Typography>
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}

function EditorialHistory({ edition }: { edition: EditorialFile }) {
  const { t, lang } = useCopy();
  const date = (at: string) =>
    new Date(at).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <Box component="details">
      <summary>{t('edTrail')}</summary>
      <Stack gap={2} divider={<Divider />}>
        {edition.submissions.map(({ at, number, text, decision }) => (
          <Stack key={number} gap={0.75}>
            <Typography fontWeight={700}>
              {t('edVersion', { n: number })} · {t('handoffContributor')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {date(at)}
            </Typography>
            <Box component="details">
              <summary>{t('edOriginal')}</summary>
              <TextReading text={text} language={edition.language} />
            </Box>
            {decision && (
              <>
                <Typography variant="body2">
                  {t('handoffReviewer')} · {date(decision.at)}
                </Typography>
                <Typography fontWeight={700}>
                  {t(decision.kind === 'approve' ? 'edApproved' : 'edChanges')}
                </Typography>
                <Typography>{decision.reason}</Typography>
              </>
            )}
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

function Evidence({
  graph,
  review,
  toggle,
}: {
  graph: Submission;
  review: EditorialReview;
  toggle?: (id: number) => void;
}) {
  const { t } = useCopy();
  return (
    <Stack gap={2} divider={<Divider />}>
      {graph.links.map((r) => (
        <Stack key={r.id} gap={1.4}>
          <Typography variant="body2" fontWeight={700} color="primary">
            {t('handoffRelation', { id: r.id })} · {t('authorVersion')} {r.version}
          </Typography>
          <Wording revision={r} />
          <PassageCard passage={r.passage} showTitle={false} />
          {toggle && (
            <FormControlLabel
              sx={{ m: 0, minHeight: 52, p: 1, bgcolor: 'background.default', borderRadius: 2 }}
              control={
                <Checkbox checked={review.checked.includes(r.id)} onChange={() => toggle(r.id)} />
              }
              label={t('edFidelity', { id: r.id })}
            />
          )}
        </Stack>
      ))}
      <Comparisons items={graph.comparisons} />
    </Stack>
  );
}

type Mode = 'write' | 'preview' | 'read' | 'evidence' | 'approve' | 'return';
type Props = {
  file: GraphFile;
  reviewer: boolean;
  update: (file: GraphFile) => void;
  close: () => void;
};

export function EditorialCardDialog({ file, reviewer, update, close }: Props) {
  const { t, lang } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const graph = approvedGraph(file);
  const edition = file.edition;
  const entry = submittedCard(file);
  const published = currentEdition(file);
  const editing = !reviewer && mayWrite(file);
  const reviewing = reviewer && !!entry && !entry.decision;
  const signed = entry?.decision?.kind === 'approve';
  const [mode, show] = useState<Mode>(editing ? 'write' : 'read');
  const [origin, remember] = useState<Mode>('read');
  const [review, setReview] = useState<EditorialReview>({
    kind: 'approve',
    checked: [],
    clear: false,
    reason: '',
  });
  if (!edition || (!editing && !entry)) throw new Error('No accessible practitioner card');
  const text = editing ? edition.draft : entry!.text;
  const number = editing ? edition.submissions.length + 1 : entry!.number;
  const previous = editing ? entry : edition.submissions[edition.submissions.length - 2];
  const pendingRequest = previous?.decision?.kind === 'return' ? previous.decision : undefined;
  const allChecked = graph.links.every((r) => review.checked.includes(r.id));
  const disagreement = graph.comparisons.some(
    (c) => c.kind === 'contradiction' || c.kind === 'divergence',
  );
  const deciding = mode === 'return' || mode === 'approve';
  const title = {
    write: entry ? 'edEdit' : published ? 'pubRevise' : 'edWrite',
    preview: 'edPreview',
    read: reviewing ? 'edReview' : 'edHeader',
    evidence: 'edSource',
    approve: 'edConfirm',
    return: 'edRequest',
  }[mode];
  const goEvidence = () => {
    remember(mode);
    show('evidence');
  };
  function beginDecision(kind: EditorialReview['kind']) {
    setReview({ ...review, kind, reason: '' });
    show(kind);
  }
  function finish(next: GraphFile) {
    update(next);
    close();
  }
  const sourceButton = (
    <Button onClick={goEvidence} startIcon={<Article />} sx={{ alignSelf: 'flex-start', px: 0 }}>
      {t('edSource')}
    </Button>
  );
  const back = (to: Mode) => (
    <IconButton sx={{ height: 46, width: 46 }} aria-label={t('edBack')} onClick={() => show(to)}>
      <ArrowBack />
    </IconButton>
  );
  const date = (at: string) => new Date(at).toLocaleDateString(lang, { dateStyle: 'long' });
  const requestButton = (
    <Button variant="outlined" sx={{ px: 1, flex: 1 }} onClick={() => beginDecision('return')}>
      {t('edRequest')}
    </Button>
  );
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={close}
      aria-labelledby="editorial-heading"
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 46, lineHeight: 1.25 },
        '& summary': {
          cursor: 'pointer',
          color: 'primary.main',
          fontWeight: 700,
          py: 1.25,
          minHeight: 44,
        },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2.5, py: 1.5 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Box>
            <Typography color="primary" fontWeight={700} variant="body2">
              {t(reviewer ? 'handoffReviewer' : 'handoffContributor')} ·{' '}
              {t('edVersion', { n: number })}
            </Typography>
            <Typography
              id="editorial-heading"
              component="h2"
              fontWeight={700}
              fontSize={21}
              lineHeight={1.3}
            >
              {t(title)}
            </Typography>
          </Box>
          <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers key={mode} sx={{ px: 2.5, py: 2 }}>
        <Stack gap={2.1}>
          <Typography fontWeight={700} fontSize={18} lineHeight={1.35} sx={{ textWrap: 'balance' }}>
            {graph.question}
          </Typography>
          {pendingRequest && !entry?.decision && mode === 'read' && (
            <Box>
              <Typography fontWeight={700} color="warning.main">
                {t('edPrevious')}
              </Typography>
              <Typography>{pendingRequest.reason}</Typography>
            </Box>
          )}
          {mode === 'write' ? (
            <>
              {published && (
                <Typography color="primary" fontSize={15} fontWeight={700}>
                  {t(currentNotice(file) ? 'noticeDraft' : 'pubDraft', { n: published.number })}
                </Typography>
              )}
              {pendingRequest && (
                <Box>
                  <Typography fontWeight={700} color="warning.main">
                    {t('edChanges')}
                  </Typography>
                  <Typography>{pendingRequest.reason}</Typography>
                </Box>
              )}
              <Stack
                gap={0.6}
                sx={{ px: 1.75, pt: 1.5, pb: 0.5, bgcolor: 'background.default', borderRadius: 2 }}
              >
                <Typography fontWeight={700} variant="body2" color="success.main">
                  {t('edBasis', { n: graph.number })}
                </Typography>
                {graph.links.length === 1 ? (
                  <Wording revision={graph.links[0]} />
                ) : (
                  <CitationList graph={graph} />
                )}
                {sourceButton}
              </Stack>
              {!published && (
                <Typography variant="body2" color="text.secondary">
                  {t('edHelp')}
                </Typography>
              )}
              {disagreement && (
                <Typography color="warning.main">
                  {published
                    ? graph.comparisons.find(
                        (c) => c.kind === 'contradiction' || c.kind === 'divergence',
                      )?.reason
                    : t('edDisagreements')}
                </Typography>
              )}
              {cardFields.map((key) => (
                <TextField
                  key={key}
                  required
                  label={t(fieldKeys[key])}
                  multiline
                  minRows={2}
                  value={text[key]}
                  onChange={(event) =>
                    update(editCard(file, { ...text, [key]: event.target.value }))
                  }
                />
              ))}
              {!!entry && !readyToSubmit(file) && (
                <Typography variant="body2">{t('edSame')}</Typography>
              )}
            </>
          ) : mode === 'evidence' ? (
            <>
              {reviewing && (
                <Box component="details">
                  <summary>{t('edSubmitted')}</summary>
                  <TextReading text={text} language={edition.language} />
                </Box>
              )}
              <Typography color="success.main" fontWeight={700}>
                {t('edBasis', { n: graph.number })}
              </Typography>
              <Evidence
                graph={graph}
                review={review}
                toggle={
                  reviewing
                    ? (id) =>
                        setReview({
                          ...review,
                          checked: review.checked.includes(id)
                            ? review.checked.filter((v) => v !== id)
                            : [...review.checked, id],
                        })
                    : undefined
                }
              />
            </>
          ) : deciding ? (
            <>
              <Box sx={{ pl: 1.5, borderLeft: 3, borderColor: 'primary.main' }}>
                <Typography fontWeight={700} lang={edition.language}>
                  {text.answer}
                </Typography>
              </Box>
              {mode === 'approve' && (
                <>
                  <Typography color="primary" fontWeight={700}>
                    {t('edVerified', { n: review.checked.length, total: graph.links.length })}
                  </Typography>
                  <FormControlLabel
                    sx={{ m: 0, alignItems: 'flex-start' }}
                    control={
                      <Checkbox
                        sx={{ pt: 0.25, pl: 0 }}
                        checked={review.clear}
                        onChange={(event) => setReview({ ...review, clear: event.target.checked })}
                      />
                    }
                    label={t('edClarity')}
                  />
                </>
              )}
              <TextField
                required
                multiline
                minRows={3}
                label={t(mode === 'approve' ? 'handoffDecisionText' : 'handoffAskText')}
                value={review.reason}
                onChange={(e) => setReview({ ...review, reason: e.target.value })}
              />
              {mode === 'approve' && <Typography variant="body2">{t('edSaveDecision')}</Typography>}
            </>
          ) : (
            <>
              {signed && entry?.decision && (
                <Typography fontSize={14} color="success.main" fontWeight={700}>
                  {t('edChecked', { date: date(entry.decision.at) })} · {t('edUnpublished')}
                </Typography>
              )}
              {published && (
                <Box component="details">
                  <summary>{t('pubChanges', { n: published.number })}</summary>
                  <Changes edition={published} text={text} approved={signed} />
                </Box>
              )}
              <TextReading text={text} language={edition.language} />
              <Stack gap={0.6} sx={{ pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                <Typography fontWeight={700}>{t('edReferences')}</Typography>
                <CitationList graph={graph} />
                {!reviewing && sourceButton}
              </Stack>
              {entry?.decision && !editing && (
                <Stack gap={0.5}>
                  <Typography fontWeight={700}>{t('edDecision')}</Typography>
                  <Typography>{entry.decision.reason}</Typography>
                </Stack>
              )}
            </>
          )}
          {!deciding && mode !== 'evidence' && entry && <EditorialHistory edition={edition} />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5, pb: 'max(12px,env(safe-area-inset-bottom))' }}>
        <Stack gap={1} width="100%">
          <Typography color="text.secondary" textAlign="center" variant="caption">
            {t(mode === 'write' ? 'edPrivate' : signed ? 'edReadOnly' : 'sim')}
          </Typography>
          {mode === 'write' ? (
            <Button
              variant="contained"
              disabled={!readyToSubmit(file)}
              onClick={() => show('preview')}
            >
              {t('edPreviewAction')}
            </Button>
          ) : mode === 'preview' ? (
            <Stack direction="row" gap={1}>
              {back('write')}
              <Button
                fullWidth
                variant="contained"
                onClick={() => finish(submitCard(file, new Date().toISOString()))}
              >
                {t('edSubmit')}
              </Button>
            </Stack>
          ) : mode === 'evidence' ? (
            <Stack direction="row" gap={1}>
              {reviewing && back(origin)}
              {reviewing ? (
                <>
                  {requestButton}
                  <Button
                    sx={{ px: 1, flex: 1 }}
                    variant="contained"
                    disabled={!allChecked}
                    onClick={() => beginDecision('approve')}
                  >
                    {t('edContinue')}
                  </Button>
                </>
              ) : (
                <Button fullWidth startIcon={<ArrowBack />} onClick={() => show(origin)}>
                  {t(origin === 'write' ? 'edResume' : 'edBack')}
                </Button>
              )}
            </Stack>
          ) : deciding ? (
            <Stack direction="row" gap={1}>
              {back(mode === 'approve' ? 'evidence' : 'read')}
              <Button
                fullWidth
                variant="contained"
                disabled={!canDecideCard(file, review)}
                onClick={() => finish(decideCard(file, number, review, new Date().toISOString()))}
              >
                {t(mode === 'approve' ? 'edApprove' : 'handoffSendRequest')}
              </Button>
            </Stack>
          ) : reviewing ? (
            <Stack direction="row" gap={1}>
              {requestButton}
              <Button variant="contained" sx={{ px: 1, flex: 1 }} onClick={goEvidence}>
                {t('edCheck')}
              </Button>
            </Stack>
          ) : (
            <Button onClick={close}>{t('handoffReturn')}</Button>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
