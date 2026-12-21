import {
  Box,
  Button,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import Edit from '@mui/icons-material/EditOutlined';
import Download from '@mui/icons-material/FileDownloadOutlined';
import {
  type ManualDraft,
  type ManualRevision,
  beginLink,
  isReviewPassage,
  currentLinks,
  readingsFor,
  draftFile,
} from './manual';
import { PassageCard } from './ManualPassage';
import { ManualNetwork } from './ManualNetwork';
import { AddSource } from './ManualReadings';
import { MatchPrompt } from './ManualMatches';
import { ContextSummary } from './ManualContext';
import { HistoryDisclosure } from './CardHistory';
import { useCopy } from './useCopy';

function Connector({ arrow = false }: { arrow?: boolean }) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: 2,
        height: 24,
        bgcolor: 'primary.main',
        position: 'relative',
        mx: 'auto',
        ...(arrow && {
          '&:after': {
            content: '""',
            position: 'absolute',
            width: 8,
            height: 8,
            transform: 'rotate(45deg)',
            bottom: 1,
            left: -4.5,
            borderRight: 2,
            borderBottom: 2,
            borderColor: 'primary.main',
          },
        }),
      }}
    />
  );
}

export function Statement({ revision }: { revision: ManualRevision }) {
  const { t } = useCopy();
  const { link } = revision;
  const concept = {
    alignSelf: 'center',
    maxWidth: '100%',
    bgcolor: 'background.paper',
    px: 2,
    py: 1.15,
    borderRadius: 2,
    border: 1,
    borderColor: 'divider',
    fontWeight: 700,
    fontSize: 16,
    textAlign: 'center',
  };
  return (
    <Stack
      component="figure"
      aria-label={t('authorDiagram') + ' M' + revision.id}
      sx={{
        m: 0,
        bgcolor: 'background.default',
        borderRadius: 2.5,
        px: { xs: 1.5, sm: 3 },
        py: 2.25,
      }}
    >
      <Typography sx={concept}>{link.subject}</Typography>
      <Connector />
      <Box
        sx={{
          mx: 'auto',
          maxWidth: '100%',
          border: 1.5,
          borderColor: 'primary.main',
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <Typography
          sx={{
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            py: 1,
            px: 2.5,
            textAlign: 'center',
            fontWeight: 700,
          }}
        >
          {link.predicate}
        </Typography>
        {(link.condition || link.exception) && (
          <Stack gap={1} px={1.75} py={1.25} bgcolor="background.paper">
            {link.condition && (
              <Box>
                <Typography fontSize={13} fontWeight={700} color="primary">
                  {t(isReviewPassage(revision.passage) ? 'pairScope' : 'authorCondition')}
                </Typography>
                <Typography fontSize={15} lineHeight={1.45}>
                  {link.condition}
                </Typography>
              </Box>
            )}
            {link.exception && (
              <Box>
                <Typography fontSize={13} fontWeight={700} color="warning.main">
                  {t('authorException')}
                </Typography>
                <Typography fontSize={15}>{link.exception}</Typography>
              </Box>
            )}
          </Stack>
        )}
      </Box>
      <Connector arrow />
      <Typography sx={concept}>{link.object}</Typography>
      {link.alternative && (
        <>
          <Typography fontWeight={700} color="primary" textAlign="center" py={1}>
            {t('networkOr').toUpperCase()}
          </Typography>
          <Typography sx={concept}>{link.alternative}</Typography>
        </>
      )}
    </Stack>
  );
}

function downloadDraft(d: ManualDraft) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(draftFile(d), null, 2)], { type: 'application/json;charset=utf-8' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'hyphagraph-manual-draft.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ManualGraph({
  draft,
  update,
}: {
  draft: ManualDraft;
  update: (d: ManualDraft) => void;
}) {
  const { t, lang } = useCopy();
  const links = currentLinks(draft);
  const active = links.find((r) => r.id === draft.selected)!;
  const history = draft.revisions.filter((r) => r.id === active.id).reverse();
  const grouped = links.length > 1 || !!active.link.alternative;
  const overview = grouped && !!draft.overview;
  const parallel = readingsFor(links, active).length > 1;
  return (
    <Stack gap={1.75}>
      {grouped && (
        <ToggleButtonGroup
          fullWidth
          exclusive
          value={overview ? 'network' : 'statement'}
          aria-label={t('networkViewLabel')}
          sx={{
            mt: 1,
            '& .MuiToggleButton-root': {
              minHeight: 44,
              fontWeight: 700,
              fontSize: 14,
              px: 1,
              py: 0.75,
              textTransform: 'none',
            },
            '& .MuiToggleButton-root.Mui-selected': {
              color: 'primary.main',
              borderColor: 'primary.main',
              bgcolor: 'action.selected',
            },
          }}
          onChange={(_, key) => {
            if (key === 'consensus') update({ ...draft, step: 'consensus' });
            else if (key) update({ ...draft, overview: key === 'network' });
          }}
        >
          <ToggleButton value="network">{t('networkView')}</ToggleButton>
          <ToggleButton value="statement">
            {t('networkDetail')} M{active.id}
          </ToggleButton>
          {parallel && <ToggleButton value="consensus">{t('consensus')}</ToggleButton>}
        </ToggleButtonGroup>
      )}
      {overview && <MatchPrompt draft={draft} update={update} />}
      {overview ? (
        <ManualNetwork draft={draft} update={update} />
      ) : (
        <>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
            <Typography fontWeight={700} component="h3" fontSize={15}>
              {t('authorDiagram')} M{active.id} · {t('authorVersion')} {active.version}
            </Typography>
            <Button
              onClick={() => update(beginLink(draft, active))}
              startIcon={<Edit />}
              sx={{ minHeight: 44 }}
            >
              {t('authorEdit')}
            </Button>
          </Stack>
          <Statement revision={active} />
          {active.link.context && <ContextSummary context={active.link.context} />}
          <PassageCard passage={active.passage} />
          {!active.endpoints.alternative && (
            <AddSource draft={draft} update={update} id={active.id} />
          )}
          <Divider />
          {links.length > 1 && (
            <TextField
              select
              size="small"
              fullWidth
              label={t('authorSelection')}
              value={active.id}
              onChange={(event) => update({ ...draft, selected: Number(event.target.value) })}
              sx={{ '& .MuiSelect-select': { py: 1.5 } }}
            >
              {links.map(({ id, link }) => (
                <MenuItem key={id} value={id} sx={{ whiteSpace: 'normal', minHeight: 44 }}>
                  M{id} · {link.subject} → {link.object}
                  {link.alternative && ' ' + t('networkOr') + ' ' + link.alternative}
                </MenuItem>
              ))}
            </TextField>
          )}
          <Box
            component="details"
            key={active.id}
            sx={{
              '& summary': {
                cursor: 'pointer',
                minHeight: 44,
                py: 1.25,
                fontWeight: 700,
                color: 'primary.main',
              },
            }}
          >
            <summary>
              {t('authorHistory')} ({history.length})
            </summary>
            <Stack gap={2} divider={<Divider />}>
              {history.map((r) => (
                <Stack key={r.version} gap={1}>
                  <Typography variant="body2" fontWeight={700}>
                    {t('authorVersion')} {r.version} ·{' '}
                    {t(r.actor === 'example-author' ? 'cgExamples' : 'authorActor')} ·{' '}
                    {new Date(r.at).toLocaleString(lang)}
                  </Typography>
                  {r !== active && (
                    <>
                      <Typography>
                        {r.link.subject} {r.link.predicate} {r.link.object}
                        {r.link.alternative && ' ' + t('networkOr') + ' ' + r.link.alternative}
                      </Typography>
                      {r.link.condition && (
                        <Typography variant="body2">
                          {t(isReviewPassage(r.passage) ? 'pairScope' : 'authorCondition')} ·{' '}
                          {r.link.condition}
                        </Typography>
                      )}
                      {r.link.exception && (
                        <Typography variant="body2">
                          {t('authorException')} · {r.link.exception}
                        </Typography>
                      )}
                      {r.link.context && <ContextSummary context={r.link.context} />}
                      <PassageCard passage={r.passage} />
                    </>
                  )}
                </Stack>
              ))}
            </Stack>
          </Box>
        </>
      )}
      {!!draft.cardDecisions?.length && <HistoryDisclosure log={draft.cardDecisions} />}
      <Typography variant="body2" color="text.secondary">
        {t(draft.comparisons.length ? 'pairSaveInfo' : 'authorDownloadNote')}
      </Typography>
      <Button
        startIcon={<Download />}
        onClick={() => downloadDraft(draft)}
        variant="outlined"
        sx={{ minHeight: 44 }}
      >
        {t('authorDownload')}
      </Button>
    </Stack>
  );
}
