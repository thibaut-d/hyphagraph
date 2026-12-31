import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { discoveryOrigin, publicReadingParams } from './discoveryLinks';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Link,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material';
import Add from '@mui/icons-material/AddRounded';
import Remove from '@mui/icons-material/RemoveRounded';
import type { ExplanationRequest, useLeadBranch } from './useLeadBranch';
import type {
  ClaimInference,
  ClaimParticipant,
  InferenceRead,
  TopicRead,
  GraphEdge,
} from '../../types/inference';
import type { RoleRead } from '../../types/relation';
import { formatClaimStatement, participantName } from '../../utils/claimPresentation';
import { FindingDirection, OriginalPassage } from './OriginalPassage';
import { ExtractedFinding } from './ExtractedFinding';
import { ReadingState } from './ReadingState';
import { PairActions } from './PairActions';
import { comparisonFields, type Finding } from './comparison';
import { graphSelection, neighbours, type Branch } from './neighbours';
import { roleKeys, type ReadingTrail } from './readingTrail';
import { bindEvidence } from './researchSelection';
import { PinFinding } from './WorkingSelection';

function name(role: GraphEdge['roles'][number], members: ClaimParticipant[], language: string) {
  const match = members.find((p) => p.entity_id === role.entity_id);
  return match
    ? participantName(match, language)
    : (role.entity_slug || role.entity_id).replace(/-/g, ' ');
}

interface EvidenceProps {
  claimId: string;
  row: Finding;
  trail: ReadingTrail;
  via: string;
  toggle?: (id: string) => void;
}

function Extraction({ row }: { row: Finding }) {
  const { t, i18n } = useTranslation();
  const { relation, source } = row;
  return (
    <ExtractedFinding key={relation.id} relation={relation} url={source.source_url}>
      <Typography variant="body2">
        {t('research.weight')} ·{' '}
        <span title={String(source.evidence_weight)}>
          {new Intl.NumberFormat(i18n.language, { maximumSignificantDigits: 4 }).format(
            source.evidence_weight,
          )}
        </span>
      </Typography>
    </ExtractedFinding>
  );
}

export function RelationContour({
  roles,
  members,
  via,
  toggle,
  highlight = false,
}: {
  roles: RoleRead[];
  members: ClaimParticipant[];
  via: string;
  toggle?: (id: string) => void;
  highlight?: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <Box
      component="section"
      aria-label={t('research.roles')}
      sx={{
        border: '1.5px solid',
        borderColor: 'primary.main',
        borderRadius: '36px 50px 38px 46px',
        p: { xs: 1.75, sm: 2.5 },
        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.055),
      }}
    >
      {!highlight && !via && (
        <Typography component="h3" textAlign="center" fontWeight={700} mb={1.25}>
          {t('research.roles')}
        </Typography>
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(min(125px,100%),1fr))',
          gap: 1,
        }}
      >
        {roles.map((role) => {
          const active = role.entity_id === via;
          const label = name(role, members, i18n.language);
          const caption = roleKeys[role.role_type]
            ? t('research.' + roleKeys[role.role_type])
            : role.role_type.replace(/_/g, ' ');
          const content = (
            <>
              <Typography
                component="span"
                color={active ? 'inherit' : 'text.secondary'}
                fontSize={13}
              >
                {caption}
              </Typography>
              <Stack component="span" direction="row" alignItems="center" gap={0.25}>
                {label}
                {toggle &&
                  !highlight &&
                  (active ? <Remove fontSize="small" /> : <Add fontSize="small" />)}
              </Stack>
            </>
          );
          const sx = {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: 0,
            flexDirection: 'column',
            textAlign: 'center',
            bgcolor: active ? 'primary.main' : 'background.paper',
            color: active ? 'primary.contrastText' : 'primary.main',
            borderRadius: 2,
            p: 0.75,
            fontWeight: 700,
            fontSize: 14,
            '&:hover': { bgcolor: active ? 'primary.dark' : 'background.paper' },
          };
          return toggle ? (
            <Button
              key={role.id}
              sx={sx}
              aria-pressed={highlight ? active : undefined}
              aria-expanded={highlight ? undefined : active}
              aria-label={t(
                highlight
                  ? 'workGraph.highlight'
                  : active
                    ? 'research.foldNode'
                    : 'research.expandNode',
                {
                  name: label,
                  role: caption,
                },
              )}
              onClick={() => toggle(role.entity_id)}
            >
              {content}
            </Button>
          ) : (
            <Box key={role.id} sx={sx}>
              {content}
            </Box>
          );
        })}
        {!roles.length && <Typography>{t('research.missing')}</Typography>}
      </Box>
    </Box>
  );
}

function RelationEvidence({ row, trail, via, toggle, claimId }: EvidenceProps) {
  const { t, i18n } = useTranslation();
  const { relation, source } = row;
  const { comparator, within } = comparisonFields(row, trail.members, i18n.language);
  const title = source.source_title || t('research.unknown');
  const author = source.source_authors?.[0];
  const citation = (
    <Link
      component={RouterLink}
      to={'/sources/' + source.source_id}
      state={{ reading: trail }}
      title={title}
      fontWeight={700}
    >
      {via && author ? author : title} {source.source_year}
    </Link>
  );
  return (
    <Stack gap={1.25}>
      <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
        <FindingDirection relation={relation} />
        {via ? (
          citation
        ) : (
          <>
            {within && <Typography variant="body2">{t('compare.within')}</Typography>}
            {comparator && (
              <Typography variant="body2">
                {t('research.comparison')} · {comparator}
              </Typography>
            )}
          </>
        )}
        {source.statement_kind !== 'finding' && (
          <Typography variant="body2">
            {t('research.context')} · {source.statement_kind}
          </Typography>
        )}
      </Stack>
      <RelationContour roles={relation.roles} members={trail.members} via={via} toggle={toggle} />
      <PinFinding claim={claimId} row={row} showOpen={!via || !toggle} />
      {!via && (
        <>
          {citation}
          <OriginalPassage relation={relation} />
          <Extraction row={row} />
        </>
      )}
      {!via && (
        <Button
          component={RouterLink}
          to={'/relations/' + relation.id}
          state={{ reading: trail }}
          sx={{ alignSelf: 'start' }}
        >
          {t('research.relationRecord')}
        </Button>
      )}
    </Stack>
  );
}

interface Props {
  navigation?: TopicRead;
  lead: ReturnType<typeof useLeadBranch>;
  reading: InferenceRead;
  claim: ClaimInference;
  matches: ClaimInference[];
  current: Finding;
  trail: ReadingTrail;
}

export function RelationGraph({
  reading,
  navigation = reading,
  claim,
  matches,
  current,
  trail,
  lead,
}: Props) {
  const { t, i18n } = useTranslation();
  const [query, update] = useSearchParams();
  const params = publicReadingParams(query);
  const via = params.get('via') ?? '';
  const id = params.get('branch');
  const root = current.relation;
  const graph = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (via) graph.current?.scrollIntoView?.({ block: 'start' });
  }, [via, root.id]);
  const node = root.roles.find((r) => r.entity_id === via);
  const { choices, selected } = lead;
  const choose = (entity: string, branch?: string) =>
    update(graphSelection(params, claim.claim_id, root.id, entity, branch), { replace: true });
  const toggle = (entity: string) => {
    if (entity === via) return choose('');
    const first = neighbours(navigation, matches, root, entity)[0];
    choose(entity, first?.relation.id);
  };
  const branchLabel = ({ claim: c, relation: r }: Branch) => {
    const members = [...c.participants, ...c.comparators];
    const labels = r.roles
      .filter((role) => role.entity_id !== via)
      .map((role) => name(role, members, i18n.language));
    return labels.join(' · ') || t('research.relation');
  };
  const invalid =
    (!node && (via || id !== null)) || ((id !== null || choices.length > 0) && !selected);
  return (
    <Stack gap={1.25} ref={graph} sx={{ scrollMarginTop: 96 }}>
      <RelationEvidence
        claimId={claim.claim_id}
        row={current}
        trail={trail}
        via={via}
        toggle={toggle}
      />
      {invalid ? (
        <Alert
          severity="warning"
          action={<Button onClick={() => choose('')}>{t('research.closeBranch')}</Button>}
        >
          {t('research.invalid')}
        </Alert>
      ) : (
        node && (
          <>
            <Box
              sx={{ width: 2, height: 16, bgcolor: 'primary.main', alignSelf: 'center', my: -1.25 }}
            />
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
              <Typography component="h3" fontWeight={700}>
                {t('research.via', { name: name(node, trail.members, i18n.language) })}
              </Typography>
              <Button onClick={() => choose('')}>{t('research.closeBranch')}</Button>
            </Stack>
            {choices.length > 0 ? (
              <Autocomplete
                key={via}
                blurOnSelect
                size="small"
                disableClearable
                options={choices}
                value={selected}
                getOptionLabel={branchLabel}
                getOptionKey={(option) => option.relation.id}
                isOptionEqualToValue={(a, b) => a.relation.id === b.relation.id}
                onChange={(_, option) => choose(via, option.relation.id)}
                renderOption={(props, option) => {
                  const { key, ...rest } = props;
                  return (
                    <li key={key} {...rest}>
                      <Stack gap={0.5} sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
                        <Typography fontWeight={700}>
                          {choices.indexOf(option) + 1} · {branchLabel(option)}
                        </Typography>
                        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                          <FindingDirection relation={option.relation} />
                          {typeof option.relation.scope?.comparator === 'string' && (
                            <Typography variant="body2">
                              {option.relation.scope.comparator}
                            </Typography>
                          )}
                        </Stack>
                      </Stack>
                    </li>
                  );
                }}
                noOptionsText={t('research.none')}
                renderInput={(input) => (
                  <TextField {...input} label={t('research.linked', { count: choices.length })} />
                )}
              />
            ) : (
              <Typography>{t('research.noBranch')}</Typography>
            )}
            {selected && (
              <Neighbour
                key={selected.claim.claim_id}
                rootClaim={claim.claim_id}
                reading={reading}
                branch={selected}
                request={lead.request}
                current={current}
                rootTrail={trail}
                via={via}
              />
            )}
            <Link
              component={RouterLink}
              to={
                '?' +
                new URLSearchParams({
                  topic: node.entity_slug || node.entity_id,
                  ...discoveryOrigin(params),
                })
              }
              sx={{ py: 1 }}
            >
              {t('research.allNode', { name: name(node, trail.members, i18n.language) })}
            </Link>
          </>
        )
      )}
    </Stack>
  );
}

export function ResultSummary({
  row,
  trail,
  hidePassage,
}: {
  row: Finding;
  trail: ReadingTrail;
  hidePassage?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const data = comparisonFields(row, trail.members, i18n.language);
  const kind = row.relation.kind;
  const participants = row.relation.roles.map((role) => ({
    ...role,
    display_names: trail.members.find((member) => member.entity_id === role.entity_id)
      ?.display_names,
  }));
  return (
    <Stack gap={0.75} sx={{ borderLeft: '2px solid', borderColor: 'divider', pl: 1.5 }}>
      <Typography fontWeight={700}>
        {row.source.source_title || t('research.unknown')} {row.source.source_year}
      </Typography>
      <FindingDirection relation={row.relation} />
      {kind && (
        <Typography>{formatClaimStatement({ kind, participants }, t, i18n.language)}</Typography>
      )}
      {data.within && <Typography variant="body2">{t('compare.within')}</Typography>}
      {(['outcome', 'population', 'comparator', 'timeframe'] as const).map(
        (key) =>
          data[key] && (
            <Typography key={key} variant="body2">
              <strong>{t('compare.' + key)}</strong> · {data[key]}
            </Typography>
          ),
      )}
      {!hidePassage && <OriginalPassage relation={row.relation} />}
      <Extraction row={row} />
    </Stack>
  );
}

function Neighbour({
  rootClaim,
  reading,
  branch,
  request,
  current,
  rootTrail,
  via,
}: {
  reading: InferenceRead;
  rootClaim: string;
  branch: Branch;
  request: ExplanationRequest;
  current: Finding;
  rootTrail: ReadingTrail;
  via: string;
}) {
  const { t } = useTranslation();
  const [query, update] = useSearchParams();
  const params = publicReadingParams(query);
  const { claim, relation } = branch;
  if (request.loading || !request.data) return <ReadingState request={request} />;
  const row = bindEvidence(reading, claim, request.data)?.find(
    (r) => r.relation.id === relation.id,
  );
  if (!row) return <Alert severity="warning">{t('research.missing')}</Alert>;
  const trail = {
    query: params.toString(),
    members: [...claim.participants, ...claim.comparators],
    sourceId: row.source.source_id,
    focusId: relation.id,
  };
  return (
    <>
      <Typography variant="body2" color="text.secondary">
        {t(
          row.source.source_id === current.source.source_id
            ? 'research.samePaper'
            : 'research.otherPaper',
        )}
      </Typography>
      <RelationEvidence claimId={claim.claim_id} row={row} trail={trail} via={via} />
      <PairActions
        left={current}
        right={row}
        leftClaim={rootClaim}
        rightClaim={claim.claim_id}
        via={via}
        entity={reading.entity_id}
      />
      <Box component="details" key={relation.id}>
        <Box
          component="summary"
          sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 700, py: 1.25 }}
        >
          {t('research.selectionSummary')}
        </Box>
        <Stack gap={2}>
          <Typography variant="body2" color="text.secondary">
            {t('research.selectionLimit')}
          </Typography>
          <ResultSummary row={current} trail={rootTrail} />
          <ResultSummary row={row} trail={trail} />
        </Stack>
      </Box>
      <Button
        variant="outlined"
        sx={{ minHeight: 44, alignSelf: { sm: 'start' } }}
        onClick={() =>
          update(graphSelection(params, claim.claim_id, relation.id, via, current.relation.id))
        }
      >
        {t('research.refocus')}
      </Button>
    </>
  );
}
