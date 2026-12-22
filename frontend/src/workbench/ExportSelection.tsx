import { MeasurePicker, PairValues } from './MeasurementView';
import type { ReactNode } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowForward from '@mui/icons-material/ArrowForwardRounded';
import { StatusBadge } from '../components/ui';
import { CompactEstimate } from './Estimate';
import { SourceBanner } from './Provenance';
import { ReviewContext } from './DraftComparison';
import { activeBranches, changeMembership, evidenceFor, isExpanded, type Question } from './model';
import { groupFor } from './reportSets';
import { useCopy } from './useCopy';
import type { GraphPackage } from './interchange';
import type { ReadingProps } from './Reading';

export function ExportDetails({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box
      component="details"
      onToggle={(event) => {
        const panel = event.currentTarget;
        if (panel.open) panel.scrollIntoView?.({ block: 'nearest' });
      }}
      sx={{
        '& summary': {
          cursor: 'pointer',
          color: 'primary.main',
          fontWeight: 700,
          fontSize: 15,
          py: 1.5,
          minHeight: 44,
        },
      }}
    >
      <summary>{title}</summary>
      <Stack gap={1} pb={1.5}>
        {children}
      </Stack>
    </Box>
  );
}

export function EvidenceButton({ id, inspect }: Pick<ReadingProps, 'inspect'> & { id: string }) {
  const { t } = useCopy();
  return (
    <Button
      aria-haspopup="dialog"
      size="small"
      sx={{ minHeight: 44, px: 0.5, alignSelf: 'start' }}
      onClick={() => inspect(id)}
      endIcon={<ArrowForward />}
    >
      {t('exportSourceAction')} · {id}
    </Button>
  );
}

function Inventory({ data }: { data: GraphPackage }) {
  const { t } = useCopy();
  return (
    <ExportDetails title={t('exportTechnical')}>
      <Typography fontWeight={700}>{t('nodes')}</Typography>
      {data.nodes.map((n) => (
        <Typography variant="body2" key={n.id}>
          <strong>{n.id}</strong> · {n.name} · {n.role}
        </Typography>
      ))}
      <Divider />
      <Typography fontWeight={700}>{t('links')}</Typography>
      {data.relationships.map((r) => (
        <Box key={r.id}>
          <Typography variant="body2" fontWeight={700}>
            {r.id} · {r.caption}
          </Typography>
          <Typography variant="body2">
            {r.from_id} → {r.to_id}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {r.audit_refs.join(' · ')}
          </Typography>
        </Box>
      ))}
    </ExportDetails>
  );
}

function Omissions({ q, data }: { q: Question; data: GraphPackage }) {
  const { t } = useCopy();
  const { omitted, omissionKind } = data.manifest;
  if (!omitted.length) return null;
  const folded = omissionKind === 'folded_details';
  return (
    <ExportDetails title={t(folded ? 'exportFolded' : 'exportOmitted') + ' · ' + omitted.length}>
      <Typography variant="body2">
        {t(folded ? 'exportFoldExplanation' : 'exportOutside')}
      </Typography>
      {q.series
        ? q.series.measures.map((m) => {
            const ids = q.assertions
              .filter((a) => a.observation?.metric === m.key && omitted.includes(a.id))
              .map((a) => a.id);
            return (
              ids.length > 0 && (
                <Typography key={m.key} variant="body2">
                  <strong>{t(m.label)}</strong> · {ids.join(' · ')}
                </Typography>
              )
            );
          })
        : q.reviewMap
          ? q.reviewMap.groups.map((group) => {
              const ids = group.findings.filter((id) => omitted.includes(id));
              return (
                ids.length > 0 && (
                  <Typography key={group.label} variant="body2">
                    <strong>{t(group.label)}</strong> · {ids.join(' · ')}
                  </Typography>
                )
              );
            })
          : omitted.map((id) => (
              <Typography variant="body2" key={id}>
                {id} · {t(q.branches.find((b) => b.detail?.id === id)!.detail!.term.name)}
              </Typography>
            ))}
    </ExportDetails>
  );
}

function ResultBranches({
  q,
  data,
  inspect,
}: {
  q: Question;
  data: GraphPackage;
  inspect: ReadingProps['inspect'];
}) {
  const { t } = useCopy();
  const outcomes = data.nodes.filter((n) => n.kind === 'outcome');
  const incoming = data.relationships.filter((r) => r.to_id === 'junction');
  const results = data.relationships.filter((r) => r.from_id === 'junction');
  return (
    <Stack gap={1.5}>
      <Box>
        <Typography component="h3" fontSize={16} fontWeight={700}>
          {t('exportContext', { count: incoming.length })}
        </Typography>
        <ReviewContext q={q} />
      </Box>
      <Divider />
      <Stack gap={1}>
        <Typography component="h3" fontSize={16} fontWeight={700}>
          {t(results.length === 1 ? 'exportOneResult' : 'exportResults', { count: results.length })}
        </Typography>
        {outcomes.map((n) => {
          const links = results.filter((r) => r.to_id === n.id);
          return (
            <Box key={n.id}>
              {outcomes.length > 1 && (
                <Typography variant="body2" fontWeight={700} mb={0.75}>
                  {n.name}
                </Typography>
              )}
              <Stack
                sx={{ borderLeft: 2, borderColor: 'divider', pl: 1.75 }}
                gap={1}
                divider={<Divider />}
              >
                {links.map((edge) => {
                  const id = data.audit!.assertions.find((a) => a.id === edge.audit_ref)!.assertion;
                  const assertion = evidenceFor(q, id);
                  const pub = assertion.source.publication!;
                  return (
                    <Stack gap={0.25} key={edge.id}>
                      <Typography fontWeight={700} fontSize={15}>
                        {pub.issuer.split(' · ')[0]} ({pub.year})
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {t(assertion.estimate!.time)}
                      </Typography>
                      <CompactEstimate estimate={assertion.estimate!} />
                      {'study_count_status' in edge && (
                        <Typography variant="body2" fontWeight={700}>
                          {t('countConflict')}
                        </Typography>
                      )}
                      <EvidenceButton inspect={inspect} id={id} />
                    </Stack>
                  );
                })}
              </Stack>
            </Box>
          );
        })}
      </Stack>
      {results.length > 1 && <Typography variant="body2">{t('exportNotPooled')}</Typography>}
      {data.relationships.some((r) => r.overlap) && (
        <Typography variant="body2">{t('overlapNote')}</Typography>
      )}
    </Stack>
  );
}

function LinkedSteps({
  q,
  data,
  inspect,
}: {
  q: Question;
  data: GraphPackage;
  inspect: ReadingProps['inspect'];
}) {
  const { t } = useCopy();
  const node = (id: string) => data.nodes.find((n) => n.id === id)!.name;
  return (
    <Stack gap={1.25}>
      <Typography component="h3" fontWeight={700}>
        {t('exportRelations')}
      </Typography>
      {data.relationships.map((r) => (
        <Box key={r.id} sx={{ pl: 1.5, borderLeft: 2, borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary">
            {r.caption} · {r.audit_refs.join(' · ')}
          </Typography>
          <Typography>
            {node(r.from_id)} → <strong>{node(r.to_id)}</strong>
          </Typography>
          {q.series && r.from_id === 'junction' && (
            <PairValues
              q={q}
              id={data.audit!.assertions.find((a) => a.id === r.audit_ref)!.assertion}
              compact
            />
          )}
        </Box>
      ))}
      <Stack direction="row" flexWrap="wrap" columnGap={1}>
        {data
          .audit!.assertions.filter((a) =>
            data.relationships.some((r) => r.audit_refs.includes(a.id)),
          )
          .map((a) => (
            <EvidenceButton key={a.id} inspect={inspect} id={a.assertion} />
          ))}
      </Stack>
      {q.comparison && <Typography variant="body2">{t('noJointPool')}</Typography>}
    </Stack>
  );
}

export function ExportSelection({
  q,
  data,
  selection: s,
  inspect,
  change,
  evidenceScope,
}: ReadingProps & { data: GraphPackage }) {
  const { t } = useCopy();
  const map = q.reviewMap;
  const active = map && groupFor(map, s.focus);
  const guidance = q.brief?.guidance;
  const optional = activeBranches(q, evidenceScope).flatMap((b) => (b.detail ? [b.detail] : []));
  return (
    <Stack gap={1.75}>
      {q.series ? (
        <>
          <MeasurePicker q={q} selection={s} change={change} />
          <Typography variant="body2">{t('measureScope')}</Typography>
        </>
      ) : map && active ? (
        <TextField
          label={t('exportScopeField')}
          select
          fullWidth
          value={s.isolateOutcome ? active.label : 'all'}
          helperText={t('exportSync')}
          onChange={(event) => {
            const key = event.target.value;
            if (key === 'all') {
              change({ isolateOutcome: false });
              return;
            }
            const group = map.groups.find((g) => g.label === key)!;
            const focus = group.findings.includes(s.focus) ? s.focus : group.findings[0];
            change({
              focus,
              isolateOutcome: true,
              outcomeOpen: true,
              node: q.branches.find((b) => b.id === focus)!.term.name,
              participant: evidenceFor(q, focus).estimate!.outcome,
            });
          }}
        >
          <MenuItem value="all">{t('allOutcomes')}</MenuItem>
          {map.groups.map((g) => (
            <MenuItem key={g.label} value={g.label}>
              {t(g.label)}
            </MenuItem>
          ))}
        </TextField>
      ) : (
        <>
          <Typography fontWeight={700}>{t(q.title)}</Typography>
          <SourceBanner q={q} />
        </>
      )}
      {optional.length > 0 && (
        <Box>
          <Typography component="h3" fontWeight={700}>
            {t('exportAdditional')}
          </Typography>
          <Typography variant="body2" mb={0.5}>
            {t('preserved')}
          </Typography>
          {optional.map((d) => (
            <FormControlLabel
              key={d.id}
              sx={{ minHeight: 44, display: 'flex' }}
              control={
                <Checkbox
                  checked={isExpanded(s, d.id)}
                  disabled={s.pins.includes(d.id)}
                  onChange={() =>
                    change({
                      expanded: changeMembership(s.expanded, d.id),
                      focus: q.assertions[0].id,
                      node: undefined,
                    })
                  }
                />
              }
              label={
                d.id + ' · ' + t(d.term.name) + (s.pins.includes(d.id) ? ' · ' + t('pinned') : '')
              }
            />
          ))}
        </Box>
      )}
      {map ? (
        <ResultBranches q={q} data={data} inspect={inspect} />
      ) : (
        <LinkedSteps q={q} data={data} inspect={inspect} />
      )}
      <Box>
        <Divider />
        <Omissions q={q} data={data} />
        {data.manifest.omitted.length > 0 && <Divider />}
        <Inventory data={data} />
      </Box>
      {guidance && (
        <Typography variant="body2" color="text.secondary">
          {t('exportNoGuidance', {
            issuer: [
              guidance.source.publication?.jurisdiction === 'FR' && t('france'),
              guidance.source.publication?.issuer,
            ]
              .filter(Boolean)
              .join(' · '),
            ref: guidance.reference,
          })}
        </Typography>
      )}
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
        <Typography variant="body2" color="text.secondary">
          {t('filters')} · {t(evidenceScope)}
        </Typography>
        <StatusBadge
          tone={q.assertions[0].review === 'draft' ? 'warning' : 'info'}
          label={t(q.assertions[0].review)}
        />
      </Stack>
    </Stack>
  );
}
