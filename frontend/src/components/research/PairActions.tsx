import { useContext, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { type FindingRef } from '../../api/researchGraphs';
import { researchQuestions, type Question } from '../../api/researchQuestions';
import { bibliographyPair, citationLink, type Match, type Pair } from './bibliography';
import { SelectionContext, useSelection } from './selectionContext';
import { reference } from './workGraph';
import type { Finding } from './comparison';
import { QuestionDetail } from './SavedQuestions';

function SourceBridge({
  pair,
  match,
  choose,
  labels,
}: {
  pair: Pair;
  match?: Match;
  choose: (id: string) => void;
  labels: string[];
}) {
  const { t } = useTranslation();
  if (!pair) return <Alert severity="info">{t('leads.unknown')}</Alert>;
  return (
    <Stack gap={1.5}>
      <Typography variant="body2">{t('leads.limit')}</Typography>
      {match ? (
        <>
          <Autocomplete
            size="small"
            disableClearable
            autoHighlight
            options={pair.shared}
            value={match}
            getOptionKey={(option) => option.key}
            getOptionLabel={(option) => option.label}
            isOptionEqualToValue={(a, b) => a.key === b.key}
            onChange={(_, m) => choose(m.key)}
            renderInput={(params) => (
              <TextField {...params} label={t('leads.pick', { count: pair.shared.length })} />
            )}
          />
          <Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1 }}>
              {[pair.a, pair.b].map((source, i) => {
                const c = i ? match.b : match.a;
                return (
                  <Link
                    key={source.pmid}
                    href={citationLink(source.url, c)}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      border: 1,
                      borderColor: 'divider',
                      borderRadius: 3,
                      p: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      fontSize: 14,
                    }}
                  >
                    {labels[i]}
                    <Typography component="span" variant="body2">
                      {t('overlap.ref', { n: c.ref })}
                    </Typography>
                  </Link>
                );
              })}
            </Box>
            <Box
              component="svg"
              aria-hidden="true"
              viewBox="0 0 300 30"
              preserveAspectRatio="none"
              sx={{ width: '100%', height: 30, display: 'block', color: 'primary.main' }}
            >
              <path
                d="M73 0v7q0 8 8 8h138q8 0 8-8V0M150 15v15"
                stroke="currentColor"
                fill="none"
                strokeWidth="1.5"
              />
            </Box>
            <Stack gap={0.75} sx={{ p: 1.75, bgcolor: 'action.hover', borderRadius: 3 }}>
              <Typography fontWeight={700}>{match.label}</Typography>
              <Typography variant="body2" lang="en">
                {match.a.title ?? match.b.title}
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {match.pmid && (
                  <Link
                    target="_blank"
                    rel="noopener noreferrer"
                    href={'https://pubmed.ncbi.nlm.nih.gov/' + match.pmid + '/'}
                  >
                    PMID {match.pmid}
                  </Link>
                )}
                {match.doi && (
                  <Link
                    target="_blank"
                    rel="noopener noreferrer"
                    href={'https://doi.org/' + match.doi}
                  >
                    DOI {match.doi}
                  </Link>
                )}
              </Stack>
            </Stack>
          </Box>
          {[match.a, match.b].map((c, i) =>
            c.different_marker ? (
              <Alert key={i} severity="warning">
                {t('leads.marker', {
                  author: labels[i],
                  name: match.label,
                  ref: c.ref,
                  marker: c.different_marker,
                })}{' '}
                <Link target="_blank" rel="noopener noreferrer" href={i ? pair.b.url : pair.a.url}>
                  {t('leads.table')}
                </Link>
              </Alert>
            ) : null,
          )}
        </>
      ) : (
        <Typography>{t('overlap.noMatch')}</Typography>
      )}
      {pair.ambiguous > 0 && (
        <Typography variant="body2">{t('leads.ambiguous', { count: pair.ambiguous })}</Typography>
      )}
      <Box component="details">
        <Box
          component="summary"
          sx={{ cursor: 'pointer', color: 'primary.main', py: 1, fontWeight: 700 }}
        >
          {t('overlap.limit')}
        </Box>
        {[pair.a, pair.b].map((s, i) => (
          <Typography key={s.pmid} variant="body2" mb={1}>
            {labels[i]} ·{' '}
            {t('overlap.coverage', {
              n: s.entries.filter((c) => c.doi || c.pmid).length,
              total: s.entries.length,
            })}
          </Typography>
        ))}
        <Typography variant="body2">{t('overlap.caution')}</Typography>
      </Box>
    </Stack>
  );
}

type Props = {
  entity: string;
  via: string;
  left: Finding;
  right: Finding;
  leftClaim: string;
  rightClaim: string;
};
export function PairActions(props: Props) {
  const ctx = useContext(SelectionContext);
  const a = reference(props.leftClaim, props.left);
  const b = reference(props.rightClaim, props.right);
  if (!ctx || !a || !b || a.relation === b.relation) return null;
  return <Actions key={[a.revision, b.revision, props.via].join(':')} {...props} pins={[a, b]} />;
}

function Actions({
  entity,
  via,
  left,
  right,
  pins,
}: {
  entity: string;
  via: string;
  left: Finding;
  right: Finding;
  pins: [FindingRef, FindingRef];
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const selection = useSelection();
  const pair = bibliographyPair(left.source.source_url, right.source.source_url);
  const labels = [left, right].map(({ source: s }) =>
    [s.source_authors?.[0] || s.source_title || t('research.unknown'), s.source_year]
      .filter(Boolean)
      .join(' · '),
  );
  const [panel, setPanel] = useState<'sources' | 'write' | 'saved' | null>(null);
  const [focus, setFocus] = useState<string>();
  const [fromSources, setFromSources] = useState(false);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<Question>();
  const match = pair?.shared.find((m) => m.key === focus) ?? pair?.shared[0];
  const includesPair = pins.every((p) =>
    selection.pins.some(
      (s) =>
        s.relation === p.relation &&
        s.revision === p.revision &&
        s.source === p.source &&
        s.claim === p.claim,
    ),
  );
  const base = includesPair && !selection.dirty ? selection.base : undefined;
  const close = () => {
    if (!busy) setPanel(null);
  };
  const openEditor = (from: boolean) => {
    setFromSources(from);
    setPanel('write');
  };
  const valid = !!text.trim() && !!(base || name.trim());
  async function save() {
    if (busy || !valid) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await researchQuestions.ask({
        entity_id: entity,
        pins,
        via,
        text: text.trim(),
        ...(fromSources ? { focus: match?.key } : {}),
        ...(base ? { graph_id: base.id, number: base.number } : { name: name.trim() }),
      });
      if (
        !base &&
        !selection.base &&
        (!selection.pins.length || (includesPair && selection.pins.length === 2))
      )
        selection.restore(result.graph, result.graph.number);
      setSaved(result.question);
      setPanel('saved');
      setText('');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Stack gap={1} direction={{ xs: 'column', sm: 'row' }}>
        <Button variant="outlined" sx={{ minHeight: 44 }} onClick={() => setPanel('sources')}>
          {t('leads.shared')}
          {pair ? ' · ' + pair.shared.length : ''}
        </Button>
        <Button
          variant="contained"
          sx={{ minHeight: 44 }}
          onClick={() => (saved ? setPanel('saved') : openEditor(false))}
        >
          {t(saved ? 'leads.mine' : 'leads.ask')}
        </Button>
      </Stack>
      <Dialog
        fullWidth
        maxWidth="sm"
        open={!!panel}
        onClose={close}
        aria-labelledby="pair-title"
        slotProps={{
          paper: {
            sx: {
              m: 1.5,
              width: 'calc(100% - 24px)',
              maxHeight: 'calc(100% - 24px)',
              overflowWrap: 'anywhere',
            },
          },
        }}
      >
        <DialogTitle id="pair-title">
          {t(panel === 'sources' ? 'leads.shared' : panel === 'write' ? 'leads.new' : 'leads.mine')}
        </DialogTitle>
        <DialogContent key={panel} sx={{ px: 2.5 }}>
          {panel === 'sources' && (
            <SourceBridge pair={pair} labels={labels} match={match} choose={setFocus} />
          )}
          {panel === 'write' &&
            (!selection.account ? (
              <Typography>{t('leads.login')}</Typography>
            ) : (
              <Stack gap={2} sx={{ pt: 1 }}>
                <TextField
                  autoFocus
                  multiline
                  minRows={3}
                  label={t('leads.prompt')}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={busy}
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                />
                <Stack gap={0.75}>
                  <Typography fontWeight={700}>{t('leads.context')}</Typography>
                  {labels.map((label, i) => (
                    <Typography variant="body2" key={i}>
                      {i ? 'B' : 'A'} · {label}
                    </Typography>
                  ))}
                  {fromSources && match && (
                    <Typography variant="body2" fontWeight={700}>
                      {t('leads.focus')} · {match.label}
                    </Typography>
                  )}
                </Stack>
                {base ? (
                  <Typography>
                    {base.name} · {t('savedGraphs.version', { number: base.number })}
                  </Typography>
                ) : (
                  <TextField
                    label={t('savedGraphs.name')}
                    helperText={t('leads.newGraph')}
                    disabled={busy}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    slotProps={{ htmlInput: { maxLength: 120 } }}
                  />
                )}
                <Typography variant="body2" color="text.secondary">
                  {t('leads.private')}
                </Typography>
                {failed && <Alert severity="error">{t('leads.failed')}</Alert>}
              </Stack>
            ))}
          {panel === 'saved' && saved && (
            <QuestionDetail question={saved} onEdit={setSaved} close={close} />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2, flexWrap: 'wrap' }}>
          <Button disabled={busy} onClick={close}>
            {t('leads.close')}
          </Button>
          {panel === 'sources' && (
            <Button variant="contained" onClick={() => openEditor(true)}>
              {t('leads.ask')}
            </Button>
          )}
          {panel === 'write' &&
            (selection.account ? (
              <Button variant="contained" disabled={!valid || busy} onClick={save}>
                {t('leads.save')}
              </Button>
            ) : (
              <Button
                component={RouterLink}
                to="/account"
                state={{ returnTo: location.pathname + location.search }}
              >
                {t('savedGraphs.signIn')}
              </Button>
            ))}
        </DialogActions>
      </Dialog>
    </>
  );
}
