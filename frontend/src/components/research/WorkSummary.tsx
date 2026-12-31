import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ReviewDetail } from '../../api/researchReviews';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Divider,
  Link,
  Stack,
  Tab,
  Tabs,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import { SectionCard } from '../ui';
import { FindingDirection, OriginalPassage } from './OriginalPassage';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { ClaimInference, InferenceRead } from '../../types/inference';
import { formatClaimStatement } from '../../utils/claimPresentation';
import { comparisonFields, pairFor, mixedScales, type Finding } from './comparison';
import { graphSelection } from './neighbours';
import { ReadingState } from './ReadingState';
import { RelationContour, ResultSummary } from './RelationGraph';
import { useSelection } from './selectionContext';
import { SavedGraphs } from './SavedGraphs';
import { researchGraphs, type GraphFieldEdit } from '../../api/researchGraphs';
import { PairActions } from './PairActions';
import {
  comparisonLine,
  downloadSummary,
  summaryText,
  synthesisHeading,
  synthesisLine,
} from './summaryText';
import { SavedQuestions } from './SavedQuestions';
import { assertionText, originalPassage } from './readingTrail';
import {
  citationPins,
  directionSummary,
  firstUnseenDirection,
  resolveSelection,
  type Pin,
  type SelectionGroup,
} from './workGraph';
import { filterClaims, opposed } from './researchSelection';

export function WorkSummary({
  reading,
  subject,
  onOpen,
}: {
  reading: InferenceRead;
  subject: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { pins, remove, base, dirty, restore } = useSelection();
  const [params, update] = useSearchParams();
  const resume = params.get('resume');
  const version = useAsyncResource({
    deps: [resume],
    enabled: !!resume,
    load: async () => {
      const [head] = await researchGraphs.history(resume!);
      if (head.entity_id !== reading.entity_id) throw new Error('Dossier mismatch');
      return researchGraphs.read(head.graph_id, head.number);
    },
  });
  const amendments = useAsyncResource({
    deps: [base?.id, base?.number, base?.hasEdits],
    enabled: !!base?.hasEdits,
    load: () => researchGraphs.read(base!.id, base!.number),
  });
  if (base?.hasEdits && (amendments.loading || !amendments.data))
    return <ReadingState request={amendments} />;
  if (resume)
    return (
      <SectionCard title={t('journeys.edit')}>
        <ReadingState request={version} />
        {version.data && !version.loading && (
          <Stack gap={1}>
            <Typography>
              {version.data.name} · {t('savedGraphs.version', { number: version.data.number })}
            </Typography>
            <Typography>{t(dirty ? 'savedGraphs.replace' : 'savedGraphs.reopen')}</Typography>
            <Button
              variant="contained"
              onClick={() => {
                restore(version.data!, version.data!.number);
                const next = new URLSearchParams(params);
                next.delete('resume');
                update(next, { replace: true });
              }}
            >
              {t('savedGraphs.open')}
            </Button>
          </Stack>
        )}
        <Button component={RouterLink} to={'/?prepare=' + encodeURIComponent(resume)}>
          {t('savedGraphs.cancel')}
        </Button>
      </SectionCard>
    );
  return (
    <Stack gap={2}>
      <Button
        startIcon={<Back />}
        sx={{ alignSelf: 'start' }}
        onClick={() => {
          const next = new URLSearchParams(params);
          next.delete('work');
          next.delete('workNode');
          update(next);
        }}
      >
        {t('workGraph.back')}
      </Button>
      <Typography variant="h4" component="h1" sx={{ fontSize: { xs: 24, sm: 30 } }}>
        {t('workGraph.title')} · {subject}
      </Typography>
      <SavedGraphs entity={reading.entity_id} onOpen={onOpen} />
      {!pins.length ? (
        <Alert severity="info">{t('workGraph.empty')}</Alert>
      ) : (
        <ResolvedSummary
          key={pins.map((p) => p.relation).join(',')}
          reading={reading}
          pins={pins}
          remove={remove}
          saved={!!base && !dirty}
          personalGraph={base?.id}
          edits={base?.hasEdits ? amendments.data?.field_edits : undefined}
        />
      )}
    </Stack>
  );
}

type Remove = (id: string) => void;

export function ResolvedSummary({
  reading,
  pins,
  remove,
  saved,
  personalGraph,
  edits,
  correction,
  children,
}: {
  reading: InferenceRead;
  pins: Pin[];
  remove?: Remove;
  saved?: boolean;
  personalGraph?: string;
  edits?: GraphFieldEdit[];
  correction?: ReviewDetail['correction'];
  children?: ReactNode;
}) {
  const [params, update] = useSearchParams();
  const graphical = params.has('workNode');
  const { t, i18n } = useTranslation();
  const request = useAsyncResource({
    deps: [reading, pins, edits],
    load: () => resolveSelection(reading, pins, edits),
  });
  if (!request.data || request.loading)
    return (
      <>
        <ReadingState request={request} />
        {request.error && personalGraph && <SavedQuestions graph={personalGraph} />}
      </>
    );
  const resolved = request.data;
  const { groups, rows, sourceCount, stale } = resolved;
  const citations = citationPins(groups);
  return (
    <>
      {!!stale.length && (
        <Alert severity="warning">
          {t('workGraph.stale')}
          {remove &&
            stale.map((pin) => (
              <Button key={pin.relation} onClick={() => remove(pin.relation)}>
                {t('workGraph.remove')} · {pin.relation.slice(0, 8)}
              </Button>
            ))}
        </Alert>
      )}
      {!rows.length && personalGraph && <SavedQuestions graph={personalGraph} />}
      {!!rows.length && (
        <SectionCard>
          <Stack gap={1.5}>
            <Typography component="h2" fontWeight={700} fontSize={18}>
              {t('research.extractedCount', { count: rows.length })} ·{' '}
              {t('research.sourceCount', { count: sourceCount })}
            </Typography>
            <Tabs
              aria-label={t('workGraph.title')}
              variant="fullWidth"
              value={graphical ? 'map' : 'summary'}
              onChange={(_, value) => {
                const next = new URLSearchParams(params);
                next.delete('evidenceRevision');
                if (value === 'map') next.set('workNode', reading.entity_id);
                else next.delete('workNode');
                update(next, { replace: true });
              }}
            >
              <Tab value="summary" label={t('workGraph.summary')} />
              <Tab value="map" label={t('workGraph.map')} />
            </Tabs>
            <Stack
              gap={0.5}
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'start', sm: 'center' }}
              justifyContent="space-between"
            >
              <Typography color="text.secondary" variant="body2">
                {t(
                  graphical
                    ? 'workGraph.hint'
                    : !remove && !personalGraph
                      ? 'reviewGraph.scope'
                      : saved
                        ? 'personalSynthesis.checked'
                        : 'workGraph.scope',
                )}
              </Typography>
              {personalGraph && (
                <SavedQuestions
                  key={personalGraph}
                  graph={personalGraph}
                  citations={graphical ? undefined : citations}
                />
              )}
            </Stack>
            <Stack divider={<Divider />} gap={2.5}>
              {groups.map((group) => (
                <GroupSummary
                  key={group.claim.claim_id}
                  group={group}
                  start={rows.indexOf(group.rows[0]) + 1}
                  remove={remove}
                  correction={correction}
                />
              ))}
            </Stack>
            {remove &&
              !stale.length &&
              rows.length === 2 &&
              rows.every((r) =>
                r.relation.roles.some((role) => role.entity_id === reading.entity_id),
              ) && (
                <PairActions
                  left={rows[0]}
                  right={rows[1]}
                  leftClaim={groups[0].claim.claim_id}
                  rightClaim={groups[groups.length - 1].claim.claim_id}
                  via={reading.entity_id}
                  entity={reading.entity_id}
                />
              )}
            {!!remove && !graphical && !stale.length && (
              <Button
                variant="outlined"
                sx={{ alignSelf: { sm: 'start' }, minHeight: 44 }}
                onClick={() =>
                  downloadSummary(
                    summaryText(
                      resolved,
                      reading.entity_id,
                      window.location.origin,
                      i18n.language,
                      t,
                    ),
                  )
                }
              >
                {t('workGraph.download')}
              </Button>
            )}
          </Stack>
        </SectionCard>
      )}
      {!stale.length && rows.length > 0 && children}
    </>
  );
}

function focus(params: URLSearchParams, claim: ClaimInference, relation: string) {
  const next = graphSelection(params, claim.claim_id, relation);
  next.delete('work');
  next.delete('workNode');
  const review = params.get('review');
  if (review) {
    next.set('fromReview', review);
    next.delete('review');
  }
  const context = params.get('context') ?? '';
  if (!filterClaims([claim], context, false).length) next.delete('context');
  if (!opposed(claim)) next.delete('opposed');
  return next;
}

function GroupSummary({
  group,
  start,
  remove,
  correction,
}: {
  group: SelectionGroup;
  start: number;
  remove?: Remove;
  correction?: ReviewDetail['correction'];
}) {
  const { claim, rows, omitted } = group;
  const { t, i18n } = useTranslation();
  const [params, update] = useSearchParams();
  const personal = !!remove && !params.has('workNode');
  const split = directionSummary(rows);
  const pair = pairFor(rows, null, null);
  const unseen = firstUnseenDirection(rows, omitted);
  const graphical = params.has('workNode');
  return (
    <Stack gap={1.25}>
      <Typography component="h3" fontSize={17} fontWeight={700} lineHeight={1.35}>
        {personal
          ? synthesisHeading(claim, t, i18n.language)
          : formatClaimStatement(claim, t, i18n.language)}
      </Typography>
      {personal && split ? (
        <Box sx={{ borderLeft: 3, borderColor: 'warning.main', pl: 1.5 }}>
          <Typography variant="body2" fontWeight={700}>
            {t(
              split === 'workGraph.opposed'
                ? 'personalSynthesis.opposed'
                : 'personalSynthesis.mixed',
            )}
          </Typography>
          <Typography variant="body2">
            {t(split === 'workGraph.opposed' ? split : 'personalSynthesis.divergence')}
          </Typography>
          {pair &&
            mixedScales(
              comparisonFields(pair[0], claim.participants).statistic,
              comparisonFields(pair[1], claim.participants).statistic,
            ) && <Typography variant="body2">{t('personalSynthesis.scales')}</Typography>}
        </Box>
      ) : (
        !graphical &&
        split && (
          <Typography variant="body2" fontWeight={700}>
            {t(split)}
          </Typography>
        )
      )}
      <Stack gap={2} sx={{ borderLeft: '2px solid', borderColor: 'divider', ml: 0.75, pl: 2 }}>
        {rows.map((row, index) => (
          <SummaryLine
            number={start + index}
            key={row.relation.id}
            row={row}
            claim={claim}
            remove={remove}
            wording={correction?.items.find((i) => i.relation === row.relation.id)?.wording}
          />
        ))}
      </Stack>
      {!graphical && pair && (
        <Button
          variant="outlined"
          sx={{ alignSelf: 'start' }}
          onClick={() => {
            const next = focus(params, claim, pair[0].relation.id);
            next.set('layer', 'compare');
            next.set('against', pair[1].relation.id);
            update(next);
          }}
        >
          {t('compare.action')}
        </Button>
      )}
      {!graphical && !!omitted.length && (
        <Box>
          <Typography variant="body2" color={unseen ? 'warning.main' : 'text.secondary'}>
            {t('workGraph.omitted', { count: omitted.length })}
            {unseen && ' ' + t('workGraph.unseen.' + unseen.relation.direction)}
          </Typography>
          <Button
            size="small"
            sx={{ minHeight: 40 }}
            onClick={() => update(focus(params, claim, (unseen ?? omitted[0]).relation.id))}
          >
            {t(unseen ? 'workGraph.inspectDifference' : 'workGraph.inspectRest')}
          </Button>
        </Box>
      )}
    </Stack>
  );
}

function SummaryLine({
  number,
  wording,
  row,
  claim,
  remove,
}: {
  number: number;
  wording?: string;
  row: Finding;
  claim: ClaimInference;
  remove?: Remove;
}) {
  const { t, i18n } = useTranslation();
  const [params, update] = useSearchParams();
  const [inspect, setInspect] = useState(false);
  const { relation, source } = row;
  const highlighted =
    params.has('prepare') &&
    params.has('workNode') &&
    params.get('evidenceRevision') === relation.roles[0]?.relation_revision_id;
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (highlighted) target.current?.focus();
  }, [highlighted, params]);
  const members = [...claim.participants, ...claim.comparators];
  const fields = comparisonFields(row, members, i18n.language);
  const trail = {
    query: params.toString(),
    members,
    sourceId: source.source_id,
    focusId: relation.id,
  };
  if (remove && !params.has('workNode')) {
    const passage = originalPassage(relation);
    const conflict = relation.passage?.assessment === 'conflict';
    const citation = [
      source.source_authors?.[0] || source.source_title || t('research.unknown'),
      source.source_year,
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <Stack gap={0.5} sx={{ overflowWrap: 'anywhere' }}>
        <Button
          aria-haspopup="dialog"
          onClick={() => setInspect(true)}
          sx={{ alignSelf: 'start', minHeight: 44, px: 0, textAlign: 'left', gap: 1 }}
        >
          <Box
            component="span"
            sx={{ bgcolor: 'action.selected', borderRadius: 1.5, px: 1, py: 0.5 }}
          >
            [{number}]
          </Box>
          {citation}
        </Button>
        {conflict && (
          <Typography color="warning.main" variant="body2" fontWeight={700}>
            {t('personalSynthesis.conflict')}
          </Typography>
        )}
        {!passage && !conflict && (
          <Box>
            <FindingDirection relation={relation} />
          </Box>
        )}
        <Typography sx={{ lineHeight: 1.6 }}>{synthesisLine(row, i18n.language, t)}</Typography>
        {row.fieldEdit && (
          <Typography variant="body2">
            {t('graphEdit.' + row.fieldEdit.field)} · {row.fieldEdit.value}
          </Typography>
        )}
        <Dialog
          open={inspect}
          onClose={() => setInspect(false)}
          fullWidth
          maxWidth="sm"
          aria-labelledby={'source-' + number}
          slotProps={{
            paper: { sx: { m: 1.5, width: 'calc(100% - 24px)', overflowWrap: 'anywhere' } },
          }}
        >
          <DialogTitle id={'source-' + number}>
            {t('personalSynthesis.citation', { number })} · {citation}
          </DialogTitle>
          <DialogContent>
            <Stack gap={1.5}>
              {conflict && (
                <Box>
                  <Typography variant="subtitle2">{t('research.text')}</Typography>
                  <Typography>{assertionText(relation) ?? t('research.noText')}</Typography>
                </Box>
              )}
              <OriginalPassage relation={relation} showMissing expanded />
              <Link
                component={RouterLink}
                to={'/sources/' + source.source_id}
                state={{ reading: trail }}
              >
                {t('research.trace')}
              </Link>
              <Box component="details">
                <Box
                  component="summary"
                  sx={{ cursor: 'pointer', color: 'primary.main', py: 1.25, fontWeight: 700 }}
                >
                  {t('personalSynthesis.context')}
                </Box>
                <Typography variant="body2">{comparisonLine(fields, t)}</Typography>
                <ResultSummary row={row} trail={trail} hidePassage />
              </Box>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <Button
                  variant="outlined"
                  onClick={() => update(focus(params, claim, relation.id))}
                >
                  {t('workGraph.open')}
                </Button>
                <Button onClick={() => remove(relation.id)}>{t('workGraph.remove')}</Button>
              </Stack>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setInspect(false)}>{t('leads.close')}</Button>
          </DialogActions>
        </Dialog>
      </Stack>
    );
  }
  return (
    <Stack
      ref={target}
      tabIndex={highlighted ? -1 : undefined}
      gap={0.75}
      sx={{
        ...(highlighted && {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: 5,
          scrollMarginTop: 100,
        }),
        position: 'relative',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 7,
          left: -22,
          width: 10,
          height: 10,
          borderRadius: '50%',
          bgcolor: 'primary.main',
        },
      }}
    >
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <Link
          component={RouterLink}
          to={'/sources/' + source.source_id}
          state={{ reading: trail }}
          fontWeight={700}
        >
          {source.source_authors?.[0] || source.source_title || t('research.unknown')}{' '}
          {source.source_year}
        </Link>
        <FindingDirection relation={relation} />
      </Stack>
      {wording && (
        <Box component="details">
          <Box
            component="summary"
            sx={{ cursor: 'pointer', color: 'primary.main', py: 1.25, fontWeight: 700 }}
          >
            {t('correction.private')}
          </Box>
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{wording}</Typography>
        </Box>
      )}
      {row.fieldEdit && (
        <Stack sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5 }}>
          <Typography variant="body2" fontWeight={700}>
            {t('graphEdit.' + row.fieldEdit.field)} · {t('graphEdit.proposed')}
          </Typography>
          <Typography>{row.fieldEdit.value}</Typography>
        </Stack>
      )}
      <OriginalPassage relation={relation} />
      {params.has('workNode') ? (
        <>
          <RelationContour
            highlight
            roles={relation.roles}
            members={members}
            via={params.get('workNode') ?? ''}
            toggle={(id) => {
              const next = new URLSearchParams(params);
              next.set('workNode', id === params.get('workNode') ? '' : id);
              update(next, { replace: true });
            }}
          />
          <Button
            size="small"
            sx={{ alignSelf: 'start' }}
            onClick={() => update(focus(params, claim, relation.id))}
          >
            {t('workGraph.open')}
          </Button>
        </>
      ) : (
        <>
          <Typography variant="body2">{comparisonLine(fields, t)}</Typography>
          <Box component="details">
            <Box
              component="summary"
              sx={{
                cursor: 'pointer',
                color: 'primary.main',
                fontWeight: 700,
                fontSize: 14,
                py: 1,
              }}
            >
              {t('workGraph.inspect')}
            </Box>
            <ResultSummary row={row} trail={trail} hidePassage />
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Button onClick={() => update(focus(params, claim, relation.id))}>
                {t('workGraph.open')}
              </Button>
            </Stack>
          </Box>
        </>
      )}
    </Stack>
  );
}
