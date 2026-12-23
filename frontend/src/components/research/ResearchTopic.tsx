import { useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import { getEntity } from '../../api/entities';
import { getInferenceForEntity } from '../../api/inferences';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import {
  formatClaimStatement,
  formatClaimComparators,
  reviewOverlapSummary,
  participantName,
} from '../../utils/claimPresentation';
import { entityPath } from '../../utils/entityPath';
import type { ClaimInference, ClaimParticipant, InferenceRead } from '../../types/inference';
import { SectionCard } from '../ui';
import { ResearchEvidence } from './ResearchEvidence';

import { ReadingState } from './ReadingState';
import { opposed, filterClaims } from './researchSelection';

export function ResearchTopic({ topic }: { topic: string }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const q = params.get('q');
  const request = useAsyncResource({
    deps: [topic],
    load: async () => {
      const entity = await getEntity(encodeURIComponent(topic));
      const reading = await getInferenceForEntity(entity.id);
      if (reading.entity_id !== entity.id) throw new Error('Entity mismatch');
      return { entity, reading };
    },
  });
  return (
    <Stack gap={2} sx={{ mx: 'auto', maxWidth: 1050, overflowWrap: 'anywhere' }}>
      {!(request.data && params.get('claim') && params.get('layer') === 'compare') && (
        <Stack direction="row" justifyContent="space-between" flexWrap="wrap">
          <Button
            component={RouterLink}
            to={q ? '/?' + new URLSearchParams({ q }) : '/'}
            startIcon={<Back />}
          >
            {t('research.topics')}
          </Button>
          {request.data && (
            <Button component={RouterLink} to={entityPath(request.data.entity)}>
              {t('research.details')}
            </Button>
          )}
        </Stack>
      )}
      <ReadingState request={request} />
      {request.data && <Groups reading={request.data.reading} slug={request.data.entity.slug} />}
    </Stack>
  );
}

function Groups({ reading, slug }: { reading: InferenceRead; slug: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language;
  const [params, update] = useSearchParams();
  const context = params.get('context') ?? '';
  const conflicts = params.get('opposed') === '1';
  const active = params.get('claim');
  const comparing = params.get('layer') === 'compare';
  const [limit, setLimit] = useState(12);
  const claims = reading.claim_inferences ?? [];
  const topics = new Map<string, ClaimParticipant>();
  for (const claim of claims)
    for (const p of claim.participants) if (p.entity_slug) topics.set(p.entity_slug, p);
  const name = (key: string) => {
    const item = topics.get(key);
    return item ? participantName(item, lang) : key.replace(/[-_]/g, ' ');
  };
  const options = Array.from(topics.keys())
    .filter((k) => k !== slug)
    .sort((a, b) => name(a).localeCompare(name(b), lang));
  const matches = filterClaims(claims, context, conflicts);
  const selected = matches.find((c) => c.claim_id === active);
  const change = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    for (const k of ['claim', 'relation', 'layer', 'against', 'panel']) next.delete(k);
    if (value) next.set(key, value);
    else next.delete(key);
    update(next);
  };
  useEffect(() => {
    document.scrollingElement?.scrollTo?.(0, 0);
  }, [active, comparing]);
  const summary = (c: ClaimInference) => {
    const comparator = formatClaimComparators(c, t, lang);
    const overlap = reviewOverlapSummary(c, t);
    return (
      <Stack gap={0.75} minWidth={0}>
        <Typography fontWeight={700} fontSize={17} lineHeight={1.4}>
          {formatClaimStatement(c, t, lang)}
        </Typography>
        {comparator && (
          <Typography color="text.secondary" variant="body2">
            {comparator}
          </Typography>
        )}
        <Stack direction="row" useFlexGap flexWrap="wrap" gap={1.4}>
          {[
            [t('research.sources'), c.source_count],
            [t('research.for'), c.supporting_count],
            [t('research.neutral'), c.neutral_count],
            [t('research.against'), c.contradicting_count],
          ].map(([label, count]) => (
            <Typography key={label} variant="body2">
              {label} <strong>{count}</strong>
            </Typography>
          ))}
        </Stack>
        {overlap && (
          <Typography variant="body2" color={opposed(c) ? 'warning.main' : 'text.secondary'}>
            {overlap}
          </Typography>
        )}
        {opposed(c) && (!overlap || (c.supporting_count > 0 && c.contradicting_count > 0)) && (
          <Typography variant="body2" fontWeight={700} color="warning.main">
            {t('research.disputed')}
          </Typography>
        )}
      </Stack>
    );
  };
  return (
    <>
      <Typography
        variant="h4"
        component="h1"
        sx={{ fontSize: { xs: comparing ? 21 : 24, sm: 30 }, textWrap: 'balance' }}
      >
        {name(slug)}
        {context && ' × ' + name(context)}
      </Typography>
      {active ? (
        <>
          <Button
            sx={{ alignSelf: 'start' }}
            startIcon={<Back />}
            onClick={() => change('claim', null)}
          >
            {t('research.back')}
          </Button>
          {selected ? (
            <>
              {!comparing && <SectionCard>{summary(selected)}</SectionCard>}
              <ResearchEvidence key={active} claim={selected} reading={reading} slug={slug} />
            </>
          ) : (
            <Alert severity="warning">{t('research.invalid')}</Alert>
          )}
        </>
      ) : (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems={{ sm: 'center' }}>
            <Autocomplete
              sx={{ flex: 1, bgcolor: 'background.paper', borderRadius: 3 }}
              options={options}
              value={context || null}
              getOptionLabel={name}
              onChange={(_, key) => change('context', key)}
              renderInput={(props) => (
                <TextField
                  {...props}
                  label={t('research.related')}
                  placeholder={t('research.any')}
                />
              )}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={conflicts}
                  onChange={(_, v) => change('opposed', v ? '1' : null)}
                />
              }
              label={t('research.only')}
            />
          </Stack>
          <SectionCard
            title={t('research.groups') + ' · ' + matches.length}
            subtitle={t('research.groupNote')}
          >
            <Stack divider={<Divider />}>
              {!matches.length && <Typography>{t('research.none')}</Typography>}
              {matches.slice(0, limit).map((c) => (
                <ListItemButton
                  key={c.claim_id}
                  onClick={() => change('claim', c.claim_id)}
                  sx={{ px: 0, py: 2, gap: 1, justifyContent: 'space-between' }}
                >
                  {summary(c)}
                  <Next color="primary" />
                </ListItemButton>
              ))}
              {matches.length > limit && (
                <Button onClick={() => setLimit((n) => n + 12)}>{t('research.more')}</Button>
              )}
            </Stack>
          </SectionCard>
        </>
      )}
    </>
  );
}
