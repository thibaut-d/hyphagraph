import { Box, Button, Divider, Link, Stack, TextField, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Open from '@mui/icons-material/OpenInNewRounded';
import { impactGraph, type ImpactView, type Target } from './cardImpact';
import { editionDate, versionState, type VersionBook } from './cardVersions';
import { CompactEstimate } from './Estimate';
import { useCopy } from './useCopy';
import { ImpactStatus } from './ImpactGraph';

export function ImpactReview({
  book,
  target,
  view,
  change,
  source,
}: {
  book: VersionBook;
  target: Target;
  view: ImpactView;
  change: (v: ImpactView) => void;
  source: () => void;
}) {
  const { t, lang } = useCopy();
  const graph = impactGraph(book);
  const { log, status, current, changed } = graph.state(target);
  const { paper } = book.revision!;
  const card = target === 'pain' || target === 'fatigue';
  const { entry } = view;
  const fatigue = graph.previousFatigue;
  const routes = graph.routes(target);
  const editing = entry && entry.action !== 'reopen';
  return (
    <Stack gap={1.7}>
      <Stack gap={0.65}>
        <Typography variant="body2" color="text.secondary">
          {t(card ? 'ciCard' : 'ciStep')} · {t('ciGraph')}
        </Typography>
        <Typography component="h3" fontWeight={700} fontSize={20} lineHeight={1.35}>
          {t('ciTitle_' + target)}
        </Typography>
        <ImpactStatus graph={graph} id={target} />
      </Stack>
      {status === 'stale' && (
        <Typography variant="body2" color="warning.main">
          {t('ciStale', { cards: changed.map((id) => t('ciTitle_' + id)).join(' · ') })}
        </Typography>
      )}
      {current && (
        <Stack gap={0.25}>
          <Typography variant="body2" fontWeight={700}>
            {t('crReason')}
          </Typography>
          <Typography>{current.reason}</Typography>
        </Stack>
      )}
      {entry ? (
        <Stack gap={1.6}>
          {editing ? (
            <Stack role="group" aria-label={t('ciDecide')} gap={1}>
              {(['revise', 'retain', 'defer'] as const).map((action) => (
                <Button
                  key={action}
                  aria-pressed={entry.action === action}
                  variant={entry.action === action ? 'contained' : 'outlined'}
                  onClick={() => change({ ...view, entry: { ...entry, action } })}
                >
                  {t('ciAction_' + action)}
                </Button>
              ))}
            </Stack>
          ) : (
            <Typography>{t('ciReopenWhy')}</Typography>
          )}
          <TextField
            label={t('crReason')}
            multiline
            required
            minRows={2}
            maxRows={6}
            value={entry.reason}
            onChange={(event) =>
              change({ ...view, entry: { ...entry, reason: event.target.value } })
            }
          />
          <Typography variant="body2" color="text.secondary">
            {t('ciNoEdit')}
          </Typography>
          <Button onClick={source}>
            {t('cvEvidence')} · {paper.source.citation}
          </Button>
        </Stack>
      ) : (
        <>
          <Stack gap={0.6} sx={{ p: 1.75, bgcolor: 'background.default', borderRadius: 2 }}>
            <Typography variant="body2" fontWeight={700} color="primary">
              {t(card ? 'ciCurrent' : 'ciExample')}
            </Typography>
            <Typography lineHeight={1.45}>
              {target === 'pain' ? versionState(book).current.effect : t('ciText_' + target)}
            </Typography>
            {target === 'pain' && versionState(book).current.addition && (
              <Typography>{versionState(book).current.addition}</Typography>
            )}
            {target === 'fatigue' && (
              <>
                <CompactEstimate estimate={fatigue.estimate!} />
                <Link
                  href={fatigue.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{
                    display: 'inline-flex',
                    gap: 0.6,
                    alignItems: 'center',
                    fontSize: 14,
                    minHeight: 44,
                  }}
                >
                  {t('deare')} · {t(fatigue.source.locator!)}
                  <Open fontSize="small" />
                </Link>
              </>
            )}
          </Stack>
          <Stack gap={0.7}>
            <Typography component="h4" fontWeight={700}>
              {t('ciWhy')}
            </Typography>
            <Typography lineHeight={1.45}>
              {target === 'fatigue'
                ? t(paper.fatigue.summary) + ' ' + t('rpFatigue')
                : t('ciReason_' + target)}
            </Typography>
            {target === 'fatigue' && (
              <Typography variant="body2" lineHeight={1.5}>
                {t(paper.fatigue.subgroup)}
              </Typography>
            )}
          </Stack>
          {!card && (
            <Stack gap={0.8}>
              {routes.map(({ via }) => (
                <Button
                  key={via}
                  variant="outlined"
                  endIcon={<Next />}
                  sx={{ justifyContent: 'space-between', py: 1, px: 1.5, textAlign: 'left' }}
                  onClick={() => change({ ...view, focus: via })}
                >
                  <Stack component="span" gap={0.4}>
                    <Typography component="span" variant="body2" fontWeight={700}>
                      {t('ciFrom')} · {t('ciTitle_' + via)}
                    </Typography>
                    <ImpactStatus graph={graph} id={via} />
                  </Stack>
                </Button>
              ))}
            </Stack>
          )}
          <Button
            sx={{ alignSelf: 'start', px: 0, textAlign: 'left' }}
            endIcon={<Next />}
            onClick={source}
          >
            {t('cvEvidence')} · {paper.source.citation}
          </Button>
          {!!log.length && (
            <>
              <Divider />
              <Box
                component="details"
                sx={{
                  '& summary': {
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: 700,
                    color: 'primary.main',
                    py: 1.3,
                    minHeight: 44,
                  },
                }}
              >
                <summary>
                  {t('crHistory')} ({log.length})
                </summary>
                <Stack gap={1.25} divider={<Divider />}>
                  {[...log].reverse().map((d, i) => (
                    <Stack key={log.length - i} gap={0.4}>
                      <Typography fontWeight={700} variant="body2">
                        {t('ciStatus_' + d.action)} · {editionDate(d.at, lang)} ·{' '}
                        {new Date(d.at).toLocaleTimeString(lang, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Typography>
                      <Typography variant="body2">{d.reason}</Typography>
                    </Stack>
                  ))}
                </Stack>
              </Box>
            </>
          )}
        </>
      )}
    </Stack>
  );
}
