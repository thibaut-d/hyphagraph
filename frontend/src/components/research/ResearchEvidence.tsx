import { Favorite } from '../notebook/Favorite';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import {
  Alert,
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
} from '@mui/material';
import { RelationGraph } from './RelationGraph';
import { useLeadBranch } from './useLeadBranch';
import { Contribute } from './Contribute';
import { ReportContent } from '../report/ReportContent';
import type { ReadingTrail } from './readingTrail';
import { getExplanation } from '../../api/explanations';
import type { ClaimInference, TopicRead } from '../../types/inference';
import { useGraphEvidence } from './useGraphEvidence';
import { claimPath } from '../../utils/claimPresentation';
import { ClaimSummary } from './ClaimSummary';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { SectionCard } from '../ui';
import { FindingDirection } from './OriginalPassage';
import { ReadingState } from './ReadingState';

import CompareIcon from '@mui/icons-material/CompareArrowsRounded';
import { PublicationComparison } from './PublicationComparison';
import { pairFor, researchQuestion } from './comparison';
import { bindEvidence } from './researchSelection';
import { publicReadingParams } from './discoveryLinks';

export function ResearchEvidence({
  reading,
  claim,
  slug,
  matches,
}: {
  reading: TopicRead;
  claim: ClaimInference;
  slug: string;
  matches: ClaimInference[];
}) {
  const { t, i18n } = useTranslation();
  const [query, update] = useSearchParams();
  const params = publicReadingParams(query);
  const relationTab = useRef<HTMLButtonElement>(null);
  const request = useAsyncResource({
    deps: [reading, claim],
    load: () => getExplanation(reading.entity_id, claim.claim_id),
  });
  const lead = useLeadBranch(reading, matches, claim, request);
  const evidence = useGraphEvidence(reading, claim, lead.selected?.claim);
  if (!request.data) return <ReadingState request={request} />;
  if (!evidence.data && !evidence.stale) return <ReadingState request={evidence} />;
  const rows = evidence.data && bindEvidence(evidence.data, claim, request.data);
  if (!evidence.data || !rows?.length)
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
    if (relation !== id) {
      next.delete('via');
      next.delete('branch');
    }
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
  const { source } = current;
  const resultLink = new URLSearchParams(params);
  resultLink.set('relation', id);
  const publications = Array.from(new Set(rows.map((r) => r.relation.source_id)));
  const offer = pairFor(rows, source.statement_kind === 'finding' ? id : null, null);

  const trail: ReadingTrail = {
    query: params.toString(),
    sourceId: source.source_id,
    focusId: id,
    members,
  };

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
                  if (offer[0].relation.id !== id) {
                    next.delete('via');
                    next.delete('branch');
                  }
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
                      <FindingDirection relation={r} />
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
            <Favorite
              kind="finding"
              id={id}
              title={
                (source.source_title || t('research.unknown')) +
                ' · ' +
                (source.source_year ?? '') +
                ' · ' +
                (rows.indexOf(current) + 1)
              }
              version={current.relation.roles[0]?.relation_revision_id}
              to={'/?' + resultLink}
            />
            <Contribute key={id} entity={reading.entity_id} claim={claim.claim_id} row={current} />
            <ReportContent
              type="finding"
              id={id}
              version={current.relation.roles[0]?.relation_revision_id}
              title={(source.source_title || t('research.unknown')).slice(0, 500)}
            />
            <RelationGraph
              lead={lead}
              reading={evidence.data}
              navigation={reading}
              claim={claim}
              matches={matches}
              current={current}
              trail={trail}
            />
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
