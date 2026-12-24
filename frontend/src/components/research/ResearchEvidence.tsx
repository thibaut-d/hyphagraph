import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Divider,
  Link,
  ListItemButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  alpha,
} from '@mui/material';
import { ExtractedFinding } from './ExtractedFinding';
import { roleKeys, type ReadingTrail } from './readingTrail';
import { getExplanation } from '../../api/explanations';
import type { ClaimInference, InferenceRead } from '../../types/inference';
import { claimPath, participantName } from '../../utils/claimPresentation';
import { ClaimSummary } from './ClaimSummary';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { DirectionBadge, SectionCard } from '../ui';
import { ReadingState } from './ReadingState';

import CompareIcon from '@mui/icons-material/CompareArrowsRounded';
import { PublicationComparison } from './PublicationComparison';
import { comparisonFields, pairFor, researchQuestion } from './comparison';
import { bindEvidence } from './researchSelection';

export function ResearchEvidence({
  reading,
  claim,
  slug,
}: {
  reading: InferenceRead;
  claim: ClaimInference;
  slug: string;
}) {
  const { t, i18n } = useTranslation();
  const [params, update] = useSearchParams();
  const relationTab = useRef<HTMLButtonElement>(null);
  const request = useAsyncResource({
    deps: [reading, claim],
    load: () => getExplanation(reading.entity_id, claim.claim_id),
  });
  if (!request.data) return <ReadingState request={request} />;
  const rows = bindEvidence(reading, claim, request.data);
  if (!rows?.length)
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => window.location.reload()}>{t('research.retry')}</Button>}
      >
        {t('research.missing')}
      </Alert>
    );
  const members = [...claim.participants, ...claim.comparators];
  if (params.get('layer') === 'compare') {
    return <PublicationComparison rows={rows} members={members} />;
  }
  const id = params.get('relation') ?? rows[0].relation.id;
  const current = rows.find((r) => r.relation.id === id);
  const sources = params.get('layer') === 'sources';
  const set = (relation: string, showSources: boolean) => {
    const next = new URLSearchParams(params);
    next.set('relation', relation);
    if (showSources) next.set('layer', 'sources');
    else next.delete('layer');
    update(next, { replace: true });
  };
  if (!current)
    return (
      <Alert
        severity="warning"
        action={
          <Button onClick={() => set(rows[0].relation.id, false)}>{t('research.back')}</Button>
        }
      >
        {t('research.invalid')}
      </Alert>
    );
  const { relation, source } = current;
  const { comparator, within } = comparisonFields(current, members, i18n.language);
  const publications = Array.from(new Set(rows.map((r) => r.relation.source_id)));
  const offer = pairFor(rows, source.statement_kind === 'finding' ? id : null, null);

  const trail: ReadingTrail = {
    query: params.toString(),
    sourceId: source.source_id,
    focusId: id,
    members,
  };
  const title = source.source_title || t('research.unknown');
  const weight = new Intl.NumberFormat(i18n.language, { maximumSignificantDigits: 4 });
  return (
    <Stack gap={2}>
      <SectionCard>
        <Stack gap={1}>
          <ClaimSummary
            claim={claim}
            evidence={{
              rows,
              open: (relationId) => {
                set(relationId, false);
                relationTab.current?.focus({ preventScroll: true });
                relationTab.current?.scrollIntoView({ block: 'start' });
              },
            }}
          />
          {offer && (
            <>
              <Divider sx={{ my: 0.5 }} />
              <Typography fontWeight={600}>
                {t(researchQuestion(offer, members, i18n.language))}
              </Typography>
              <Button
                variant="contained"
                startIcon={<CompareIcon />}
                sx={{ alignSelf: { sm: 'start' }, minHeight: 44 }}
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.set('layer', 'compare');
                  next.set('relation', offer[0].relation.id);
                  next.set('against', offer[1].relation.id);
                  next.delete('panel');
                  update(next);
                }}
              >
                {t('compare.action')}
              </Button>
            </>
          )}
        </Stack>
      </SectionCard>
      <SectionCard>
        <Tabs
          value={sources ? 'sources' : 'relation'}
          onChange={(_, layer) => set(id, layer === 'sources')}
          variant="fullWidth"
          aria-label={t('research.focus')}
        >
          <Tab
            component="button"
            ref={relationTab}
            sx={{ scrollMarginTop: 96 }}
            value="relation"
            label={t('research.relation') + ' · ' + rows.length}
          />
          <Tab value="sources" label={t('research.sources') + ' · ' + publications.length} />
        </Tabs>
        {sources ? (
          <Stack divider={<Divider />}>
            {publications.map((key) => {
              const records = rows.filter((r) => r.relation.source_id === key);
              const first = records[0].source;
              return (
                <Stack key={key} gap={1} py={2}>
                  <Link
                    component={RouterLink}
                    to={'/sources/' + key}
                    state={{
                      reading: {
                        ...trail,
                        sourceId: key,
                        focusId: key === source.source_id ? id : undefined,
                      },
                    }}
                    fontWeight={700}
                  >
                    {first.source_title || t('research.unknown')} {first.source_year}
                  </Link>
                  {records.map(({ relation: r, source: c }) => (
                    <ListItemButton
                      key={r.id}
                      selected={r.id === id}
                      aria-current={r.id === id ? 'true' : undefined}
                      onClick={() => set(r.id, false)}
                      sx={{ gap: 1, flexWrap: 'wrap', borderRadius: 2, py: 1.5 }}
                    >
                      <Typography fontWeight={700}>
                        {t('research.relation')} {rows.findIndex((x) => x.relation.id === r.id) + 1}
                      </Typography>
                      <DirectionBadge direction={r.direction} />
                      <Typography variant="body2">
                        {t('research.weight')} ·{' '}
                        <span title={String(c.evidence_weight)}>
                          {weight.format(c.evidence_weight)}
                        </span>
                      </Typography>
                    </ListItemButton>
                  ))}
                </Stack>
              );
            })}
          </Stack>
        ) : (
          <Stack gap={2} mt={2.5}>
            <TextField
              select
              fullWidth
              label={t('research.select')}
              value={id}
              onChange={(e) => set(e.target.value, false)}
            >
              {rows.map(({ source: c, relation: r }, index) => (
                <MenuItem
                  key={r.id}
                  value={r.id}
                  sx={{ whiteSpace: 'normal', maxWidth: 'min(650px,88vw)' }}
                >
                  {index + 1} · {c.source_year} {c.source_title || t('research.unknown')}
                </MenuItem>
              ))}
            </TextField>
            <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
              <DirectionBadge direction={relation.direction} />
              {within && <Typography variant="body2">{t('compare.within')}</Typography>}
              {comparator && (
                <Typography variant="body2">
                  {t('research.comparison')} · {comparator}
                </Typography>
              )}
              {source.statement_kind !== 'finding' && (
                <Typography variant="body2">
                  {t('research.context')} · {source.statement_kind}
                </Typography>
              )}
            </Stack>
            <Box
              component="section"
              aria-label={t('research.roles')}
              sx={{
                border: '1.5px solid',
                borderColor: 'primary.main',
                borderRadius: '36px 50px 38px 46px',
                p: { xs: 2, sm: 2.5 },
                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.055),
              }}
            >
              <Typography component="h3" textAlign="center" fontWeight={700} mb={1.5}>
                {t('research.roles')}
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit,minmax(min(135px,100%),1fr))',
                  gap: 1,
                }}
              >
                {relation.roles.map((r) => {
                  const known = members.find((p) => p.entity_id === r.entity_id);
                  return (
                    <Button
                      component={RouterLink}
                      to={'?topic=' + encodeURIComponent(r.entity_slug || r.entity_id)}
                      key={r.id}
                      sx={{
                        flexDirection: 'column',
                        bgcolor: 'background.paper',
                        textAlign: 'center',
                        borderRadius: 2,
                        py: 1,
                      }}
                    >
                      <Typography component="span" color="text.secondary" fontSize={13}>
                        {roleKeys[r.role_type]
                          ? t('research.' + roleKeys[r.role_type])
                          : r.role_type.replace(/_/g, ' ')}
                      </Typography>
                      {known
                        ? participantName(known, i18n.language)
                        : (r.entity_slug || r.entity_id).replace(/-/g, ' ')}
                    </Button>
                  );
                })}
                {!relation.roles.length && <Typography>{t('research.missing')}</Typography>}
              </Box>
            </Box>
            <Stack gap={1.5}>
              <ExtractedFinding key={id} relation={relation} url={source.source_url}>
                <Typography variant="body2">
                  {t('research.weight')} ·{' '}
                  <span title={String(source.evidence_weight)}>
                    {weight.format(source.evidence_weight)}
                  </span>
                </Typography>
              </ExtractedFinding>
              <Link
                component={RouterLink}
                to={'/sources/' + source.source_id}
                state={{ reading: trail }}
                fontWeight={700}
              >
                {title} {source.source_year}
              </Link>
            </Stack>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Button
                component={RouterLink}
                to={'/relations/' + relation.id}
                state={{ reading: trail }}
              >
                {t('research.relationRecord')}
              </Button>
            </Stack>
          </Stack>
        )}
      </SectionCard>
      <Button
        component={RouterLink}
        to={claimPath(slug, claim.claim_id)}
        state={{ fromResearchClaim: claim.claim_id }}
        variant="outlined"
        sx={{ alignSelf: 'start', minHeight: 44 }}
      >
        {t('research.calculation')}
      </Button>
    </Stack>
  );
}
