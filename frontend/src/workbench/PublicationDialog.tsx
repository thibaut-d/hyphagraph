import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import History from '@mui/icons-material/HistoryRounded';
import SourceIcon from '@mui/icons-material/ArticleOutlined';
import { SectionCard, StatusBadge } from '../components/ui';
import { useCopy } from './useCopy';
import { editionDate, jin2026 } from './cardVersions';
import { format } from './evidence';
import { CitationList, TextReading, Changes } from './EditorialCardDialog';
import { currentEdition, currentNotice, releasedCard, submittedCard } from './editorialCard';
import { Wording, Comparisons } from './GraphHandoff';
import { PassageCard } from './ManualPassage';
import {
  isPublished,
  publicationBlock,
  publishCard,
  resolvedNotice,
  type PublishedEdition,
} from './publication';
import { submitEvidenceUpdate } from './acupunctureUpdate';
import { disputedRelation } from './acupunctureNotice';
import { ReaderNoticePanel, NoticeHistory, NoticeEvidence } from './ReaderNotice';
import { latestSubmission, type GraphFile, type Submission } from './graphSubmission';

const detailsStyle = {
  '& summary': {
    cursor: 'pointer',
    color: 'primary.main',
    fontWeight: 700,
    py: 1.35,
    minHeight: 46,
  },
};

function Sources({ graph }: { graph: Submission }) {
  const { t } = useCopy();
  return (
    <Stack gap={2} divider={<Divider />}>
      {graph.links.map((link) => (
        <Stack key={link.id} gap={1.4}>
          <Typography fontWeight={700} color="primary">
            {t('handoffRelation', { id: link.id })} · {t('authorVersion')} {link.version}
          </Typography>
          <Wording revision={link} />
          <PassageCard passage={link.passage} showTitle={false} />
        </Stack>
      ))}
      {!!graph.comparisons.length && <Comparisons items={graph.comparisons} />}
    </Stack>
  );
}

function EditionRecord({ edition }: { edition: PublishedEdition }) {
  const { t, lang } = useCopy();
  const entry = releasedCard(edition);
  return (
    <Stack gap={1.6}>
      <Stack gap={0.4}>
        <Typography fontWeight={700}>{t('pubReasonShow')}</Typography>
        <Typography>{edition.reason}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('handoffReviewer')} · {editionDate(edition.at, lang)}
        </Typography>
      </Stack>
      <Stack gap={0.4}>
        <Typography fontWeight={700}>
          {t('pubReviewReason')} · {t('handoffRound', { n: edition.graph.number })}
        </Typography>
        <Typography>{edition.graph.decision?.reason}</Typography>
      </Stack>
      <Stack gap={0.4}>
        <Typography fontWeight={700}>
          {t('edConfirm')} · {t('edVersion', { n: entry.number })}
        </Typography>
        <Typography>{entry.decision?.reason}</Typography>
      </Stack>
    </Stack>
  );
}

function EditionText({ edition }: { edition: PublishedEdition }) {
  const { t } = useCopy();
  return (
    <>
      <TextReading text={releasedCard(edition).text} language={edition.editorial.language} />
      <Stack gap={0.6} sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
        <Typography fontWeight={700}>{t('edReferences')}</Typography>
        <CitationList graph={edition.graph} />
      </Stack>
    </>
  );
}

export function PublishedReading({ file }: { file: GraphFile }) {
  const { t, lang } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [panel, setPanel] = useState<'notice' | 'sources' | 'history' | PublishedEdition | null>(
    null,
  );
  const edition = currentEdition(file)!;
  const notice = currentNotice(file);
  const suspended = notice?.kind === 'suspended';
  const resolution = resolvedNotice(file, edition);
  const archive = typeof panel === 'object' ? panel : null;
  const close = () => setPanel(null);
  return (
    <Box sx={{ maxWidth: 820 }}>
      <SectionCard>
        <Stack gap={2} data-edition={edition.number}>
          {notice && <ReaderNoticePanel file={file} inspect={() => setPanel('notice')} />}
          {!suspended && (
            <>
              {notice && <Divider />}
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                {notice ? (
                  <Typography fontWeight={700}>{t('noticeReviewing')}</Typography>
                ) : resolution ? (
                  <Stack gap={0.25}>
                    <StatusBadge tone="success" label={t(resolution, { n: edition.number })} />
                    <Typography variant="body2" color="text.secondary">
                      {editionDate(edition.at, lang)}
                    </Typography>
                  </Stack>
                ) : (
                  <StatusBadge
                    tone="success"
                    label={t('pubDate', { n: edition.number, date: editionDate(edition.at, lang) })}
                  />
                )}
                <IconButton
                  aria-label={t('pubHistory')}
                  title={t('pubHistory')}
                  color="primary"
                  onClick={() => setPanel('history')}
                  sx={{ width: 44, height: 44 }}
                >
                  <History />
                </IconButton>
              </Stack>
              <EditionText edition={edition} />
              <Button
                sx={{ px: 0, minHeight: 46, alignSelf: 'flex-start' }}
                startIcon={<SourceIcon />}
                onClick={() => setPanel('sources')}
              >
                {t('pubSourceLabel')}
              </Button>
            </>
          )}
        </Stack>
      </SectionCard>
      {panel && (!suspended || panel === 'notice') && (
        <Dialog
          open
          fullWidth
          fullScreen={small}
          maxWidth="sm"
          onClose={close}
          aria-labelledby="publication-detail"
          sx={{
            ...detailsStyle,
            '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
          }}
        >
          <DialogTitle component="div" sx={{ px: 2.5, py: 1.5 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography component="h2" fontSize={20} id="publication-detail" fontWeight={700}>
                {archive
                  ? t('pubPrior', { n: archive.number })
                  : t(
                      panel === 'notice'
                        ? 'noticeDetails'
                        : panel === 'sources'
                          ? 'pubSourceLabel'
                          : 'pubHistory',
                    )}
              </Typography>
              <IconButton aria-label={t('close')} onClick={close} sx={{ height: 44, width: 44 }}>
                <Close />
              </IconButton>
            </Stack>
          </DialogTitle>
          <DialogContent key={archive?.number ?? String(panel)} dividers sx={{ px: 2.5, py: 2 }}>
            <Stack gap={2}>
              <Typography
                fontSize={18}
                fontWeight={700}
                lineHeight={1.35}
                sx={{ textWrap: 'balance' }}
              >
                {edition.graph.question}
              </Typography>
              {panel === 'notice' && notice ? (
                <>
                  <NoticeEvidence source={notice.source} />
                  <Divider />
                  <NoticeHistory file={file} edition={edition.number} />
                  <Typography variant="body2" color="text.secondary">
                    {t('noticeScope')}
                  </Typography>
                  <Box component="details">
                    <summary>{t('noticeEarlier')}</summary>
                    <Sources graph={edition.graph} />
                  </Box>
                </>
              ) : panel === 'sources' ? (
                <Sources graph={edition.graph} />
              ) : archive ? (
                <>
                  <Typography fontWeight={700} color="warning.main">
                    {t('cvArchive', { n: archive.number, date: editionDate(archive.at, lang) })}
                  </Typography>
                  <NoticeHistory file={file} edition={archive.number} />
                  {file.notices?.some((n) => n.edition === archive.number) && (
                    <Typography fontWeight={700} color="text.secondary">
                      {t('noticeWithdrawn')}
                    </Typography>
                  )}
                  <EditionText edition={archive} />
                  <Box component="details">
                    <summary>{t('pubEvidence')}</summary>
                    <Sources graph={archive.graph} />
                  </Box>
                  <EditionRecord edition={archive} />
                </>
              ) : (
                <>
                  {[...(file.publications ?? [])].reverse().map((item) => (
                    <Stack
                      key={item.number}
                      gap={1.1}
                      sx={{ p: 2, bgcolor: 'background.default', borderRadius: 2 }}
                    >
                      <Typography
                        color={
                          item === edition
                            ? notice
                              ? 'warning.main'
                              : 'success.main'
                            : 'text.secondary'
                        }
                        fontSize={14}
                        fontWeight={700}
                      >
                        {t(
                          item === edition ? (notice ? 'noticeCaution' : 'pubDate') : 'cvArchive',
                          {
                            n: item.number,
                            date: editionDate(item.at, lang),
                          },
                        )}
                      </Typography>
                      <Typography fontWeight={700}>{releasedCard(item).text.answer}</Typography>
                      <Typography>{item.reason}</Typography>
                      {item === edition ? (
                        <Box component="details">
                          <summary>{t('pubRecord')}</summary>
                          <EditionRecord edition={item} />
                        </Box>
                      ) : (
                        <Button
                          onClick={() => setPanel(item)}
                          variant="outlined"
                          sx={{ minHeight: 46 }}
                        >
                          {t('pubPrior', { n: item.number })}
                        </Button>
                      )}
                    </Stack>
                  ))}
                </>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button
              fullWidth
              onClick={archive ? () => setPanel('history') : close}
              sx={{ minHeight: 46 }}
            >
              {t(archive ? 'pubHistory' : panel === 'notice' ? 'noticeBack' : 'pubBack')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}

type PublicationProps = {
  file: GraphFile;
  files: GraphFile[];
  reviewer: boolean;
  close: () => void;
  publish: (file: GraphFile) => void;
  submit: (file: GraphFile) => void;
};

export function PublicationDialog({
  file,
  files,
  reviewer,
  close,
  publish,
  submit,
}: PublicationProps) {
  const copy = useCopy();
  const { t, lang } = copy;
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [reason, setReason] = useState('');
  const [proposal, propose] = useState(false);
  const current = currentEdition(file);
  const incoming =
    isPublished(file) && file.alert && file.alert.edition === current?.number
      ? file.alert
      : undefined;
  const signed = submittedCard(file);
  const notice = currentNotice(file);
  const revision =
    incoming && current && proposal ? submitEvidenceUpdate(file, copy, incoming.at) : undefined;
  const prior = notice ? disputedRelation(file) : current?.graph.links[0];
  const updated = revision && latestSubmission(revision);
  const added = updated?.links[updated.links.length - 1];
  const issue = incoming ? undefined : publicationBlock(files, file, lang);
  const next = (current?.number ?? 0) + 1;
  const now = () => new Date().toISOString();
  const title = incoming
    ? proposal
      ? 'pubProposal'
      : notice
        ? 'noticeAssess'
        : 'pubNew'
    : current
      ? 'pubCompare'
      : 'pubPrepare';
  return (
    <Dialog
      open
      fullScreen={small}
      fullWidth
      maxWidth="sm"
      onClose={close}
      aria-labelledby="publication-title"
      sx={{
        ...detailsStyle,
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 46, lineHeight: 1.25 },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2.5, py: 1.5 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Box>
            <Typography variant="body2" color="primary" fontWeight={700}>
              {t(reviewer ? 'handoffReviewer' : 'handoffContributor')} ·{' '}
              {t('pubEdition', { n: incoming ? current!.number : next })}
            </Typography>
            <Typography
              id="publication-title"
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
      <DialogContent dividers key={title} sx={{ px: 2.5, py: 2 }}>
        <Stack gap={2}>
          <Typography fontWeight={700} fontSize={18} lineHeight={1.35} sx={{ textWrap: 'balance' }}>
            {file.draft.question}
          </Typography>
          {incoming && current ? (
            updated && prior && added ? (
              <>
                <Stack gap={0.65}>
                  <Typography color="success.main" fontWeight={700}>
                    {t('pubOriginal')} · M{prior.id}
                    {prior.passage.origin === 'library' &&
                      prior.passage.source.publication &&
                      ' · ' + prior.passage.source.publication.issuer}
                  </Typography>
                  <Wording revision={prior} />
                </Stack>
                <Stack gap={0.65} sx={{ pl: 1.75, borderLeft: 3, borderColor: 'primary.main' }}>
                  <Typography color="primary" fontWeight={700}>
                    {incoming.source.citation} · M{added.id}
                  </Typography>
                  <Wording revision={added} />
                </Stack>
                <Comparisons items={updated.comparisons} />
                <Box component="details">
                  <summary>{t('pubEvidence')}</summary>
                  <Sources graph={updated} />
                </Box>
              </>
            ) : notice ? (
              <>
                <NoticeEvidence source={notice.source} />
                <NoticeHistory file={file} edition={current.number} />
              </>
            ) : (
              <>
                <Stack gap={0.45}>
                  <Typography fontWeight={700} color="primary">
                    {incoming.source.citation} · {incoming.source.publication?.issuer}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('pubSignal', { date: editionDate(incoming.at, lang) })}
                  </Typography>
                  <Typography lineHeight={1.45}>{t('pubFinding')}</Typography>
                </Stack>
                <Stack gap={0.6} sx={{ bgcolor: 'background.default', borderRadius: 2, p: 1.75 }}>
                  <Typography fontWeight={700}>{t('cvShort')}</Typography>
                  <Typography variant="body2">{t('cvUnits')}</Typography>
                  <Typography color="primary" fontSize={18} fontWeight={700}>
                    {format(jin2026.value, lang)} · {t('cvCI')} [{format(jin2026.lower, lang)}{' '}
                    {t('cvTo')} {format(jin2026.upper, lang)}]
                  </Typography>
                  <Typography variant="body2">
                    {t('cvHet', { i: format(jin2026.i2, lang) })}
                  </Typography>
                </Stack>
                <Stack gap={0.65}>
                  <Typography fontWeight={700}>{t('pubImpact')}</Typography>
                  <Typography lineHeight={1.5}>{t('pubContrast')}</Typography>
                </Stack>
                <Box component="details">
                  <summary>{t('pubEvidence')}</summary>
                  <Stack gap={1.25}>
                    <PassageCard passage={{ origin: 'library', source: incoming.source }} />
                    <PassageCard passage={current.graph.links[0].passage} showTitle={false} />
                  </Stack>
                </Box>
              </>
            )
          ) : issue ? (
            <Typography role="alert">{t(issue)}</Typography>
          ) : (
            signed && (
              <>
                <Typography fontWeight={700} color="success.main" variant="body2">
                  {t('pubSigned')} · {editionDate(signed.decision!.at, lang)}
                </Typography>
                {current ? (
                  <Changes edition={current} text={signed.text} approved />
                ) : (
                  <TextReading text={signed.text} language={lang} />
                )}
                {current && (
                  <Box component="details">
                    <summary>{t('edSubmitted')}</summary>
                    <TextReading text={signed.text} language={lang} />
                  </Box>
                )}
                <TextField
                  required
                  multiline
                  minRows={2}
                  label={t(current ? 'pubWhy' : 'pubReason')}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
                <Box component="details">
                  <summary>{t('pubEvidence')}</summary>
                  <Sources graph={latestSubmission(file)!} />
                </Box>
              </>
            )
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5, pb: 'max(12px,env(safe-area-inset-bottom))' }}>
        <Stack width="100%" gap={1}>
          <Typography variant="body2" textAlign="center" color="text.secondary">
            {incoming
              ? t(notice?.kind === 'suspended' ? 'noticeStillHeld' : 'pubWait', {
                  n: current!.number,
                })
              : current
                ? t(notice ? 'noticeReplace' : 'pubReplaces', { n: current.number, next })
                : t('pubLocal')}
          </Typography>
          {incoming && !reviewer ? (
            <Button
              variant="contained"
              onClick={() =>
                proposal ? submit(submitEvidenceUpdate(file, copy, now())) : propose(true)
              }
            >
              {t(proposal ? 'pubSubmit' : 'pubCheck')}
            </Button>
          ) : reviewer && !incoming && !issue ? (
            <Button
              variant="contained"
              disabled={!reason.trim()}
              onClick={() => publish(publishCard(files, file, lang, reason, now()))}
            >
              {t(current ? 'pubReplace' : 'pubPublish', { n: next })}
            </Button>
          ) : (
            <Button onClick={close}>{t('handoffReturn')}</Button>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
