import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { publicReadingParams } from './discoveryLinks';
import {
  Alert,
  Autocomplete,
  Button,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material';
import Hub from '@mui/icons-material/HubRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import Previous from '@mui/icons-material/ChevronLeftRounded';
import Fork from '@mui/icons-material/AltRouteRounded';
import type { ClaimInference, InferenceRead } from '../../types/inference';
import {
  formatClaimComparators,
  formatClaimStatement,
  participantName,
  qualifiedName,
} from '../../utils/claimPresentation';
import { graphSelection, type Branch } from './neighbours';
import { roleKeys } from './readingTrail';
import { opposed } from './researchSelection';
import { clearNode, visibleLead, topicGraph, type TopicNode } from './topicIndex';
import { GraphFlow } from './GraphFlow';

const conceptsPerPage = 4;
const groupsPerPage = 3;

function Pager({
  page,
  size,
  total,
  change,
  label,
}: {
  page: number;
  size: number;
  total: number;
  change: (page: number) => void;
  label: string;
}) {
  const { t } = useTranslation();
  if (total <= size) return null;
  return (
    <Stack
      direction="row"
      justifyContent="center"
      alignItems="center"
      sx={{ bgcolor: 'background.paper', borderRadius: 4 }}
    >
      <IconButton
        aria-label={t('topicGraph.previous', { label })}
        disabled={!page}
        onClick={() => change(page - 1)}
      >
        <Previous />
      </IconButton>
      <Typography variant="caption" fontWeight={700}>
        {page * size + 1}–{Math.min((page + 1) * size, total)} / {total}
      </Typography>
      <IconButton
        aria-label={t('topicGraph.next', { label })}
        disabled={(page + 1) * size >= total}
        onClick={() => change(page + 1)}
      >
        <Next />
      </IconButton>
    </Stack>
  );
}

function Warning({ disputed, conflict }: { disputed: boolean; conflict: boolean }) {
  const { t } = useTranslation();
  if (!disputed && !conflict) return null;
  return (
    <Typography component="span" variant="caption" fontWeight={700} color="warning.main">
      {[disputed && t('research.disputed'), conflict && t('outcomes.caution')]
        .filter(Boolean)
        .join(' · ')}
    </Typography>
  );
}

interface Props {
  reading: InferenceRead;
  matches: ClaimInference[];
  title: string;
  context: string;
  flagged: Set<string>;
  showAll: () => void;
  divergent: number;
  setContext: (key: string | null) => void;
  toggleDivergent: () => void;
}

export function TopicGraph({
  reading,
  matches,
  title,
  context,
  flagged,
  showAll,
  divergent,
  setContext,
  toggleDivergent,
}: Props) {
  const { t, i18n } = useTranslation();
  const [query, update] = useSearchParams();
  const params = publicReadingParams(query);
  // Paging, changing the active node or inspecting another role leaves this projection intact.
  const { nodes, outside, branches } = useMemo(
    () => topicGraph(reading, matches, context, flagged),
    [reading, matches, context, flagged],
  );
  const role = params.get('nodeRole') || '';
  const choices = role ? nodes.filter((n) => n.member.role_type === role) : nodes;
  const key = params.get('node');
  const index = key ? choices.findIndex((n) => n.key === key) : 0;
  const selected = choices[index];
  const page = Math.floor(index / conceptsPerPage);
  const groupPage = Number(params.get('groupPage') || '0');
  const offset = groupPage * groupsPerPage;
  const label = (n: TopicNode) => participantName(n.member, i18n.language);
  const roleLabel = (value: string) =>
    roleKeys[value] ? t('research.' + roleKeys[value]) : value.replace(/[-_]/g, ' ');
  const go = (nextRole: string, node?: TopicNode, group = 0) => {
    const next = new URLSearchParams(params);
    clearNode(next);
    if (nextRole) next.set('nodeRole', nextRole);
    if (node) next.set('node', node.key);
    if (group) next.set('groupPage', String(group));
    update(next);
  };
  const opposedOnly = params.get('opposed') === '1';
  if (!matches.length)
    return (
      <Alert
        severity="info"
        action={
          opposedOnly ? (
            <Button onClick={toggleDivergent}>{t('topicGraph.reset')}</Button>
          ) : context ? (
            <Button onClick={() => setContext(null)}>{t('topicGraph.reset')}</Button>
          ) : null
        }
      >
        {t('research.none')}
      </Alert>
    );
  if (!nodes.length)
    return (
      <Alert severity="info" action={<Button onClick={showAll}>{t('topicGraph.list')}</Button>}>
        {t('topicGraph.noLinks')}
      </Alert>
    );
  if (
    !selected ||
    !Number.isSafeInteger(groupPage) ||
    groupPage < 0 ||
    offset >= selected.groups.length
  )
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => go('')}>{t('topicGraph.reset')}</Button>}
      >
        {t('research.invalid')}
      </Alert>
    );

  const route = (group: Branch, via?: string, branch?: string) => {
    const next = graphSelection(params, group.claim.claim_id, group.relation.id, via, branch);
    next.set('node', selected.key);
    return '?' + next;
  };
  const groups = selected.groups.slice(offset, offset + groupsPerPage);
  const linked = visibleLead(branches, groups, selected.member, context);
  const viaName = linked && participantName(linked.via, i18n.language);
  const active = label(selected);
  const counts = (n: TopicNode) => t('outcomes.groups', { count: n.groups.length });
  const roles = Array.from(new Set(nodes.map((n) => n.member.role_type)));
  const graphNodes = choices.slice(page * conceptsPerPage, (page + 1) * conceptsPerPage);
  return (
    <Stack component="section" aria-label={t('topicGraph.title')} gap={1.5}>
      <Typography variant="body2" color="text.secondary">
        {t('topicGraph.explore')}
      </Typography>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <TextField
          select
          size="small"
          sx={{ width: { xs: 152, sm: 168 } }}
          value={role || '*'}
          label={t('topicGraph.role')}
          onChange={(e) => go(e.target.value === '*' ? '' : e.target.value)}
        >
          <MenuItem value="*">{t('topicGraph.allRoles')}</MenuItem>
          {roles.map((value) => (
            <MenuItem key={value} value={value}>
              {roleLabel(value)}
            </MenuItem>
          ))}
        </TextField>
        <Autocomplete
          sx={{ flex: { xs: '1 1 100%', sm: 1 }, minWidth: 0, order: { xs: 1, sm: 0 } }}
          size="small"
          options={choices}
          value={selected}
          disableClearable
          getOptionKey={(n) => n.key}
          getOptionLabel={(n) => label(n) + ' · ' + roleLabel(n.member.role_type)}
          autoHighlight
          isOptionEqualToValue={(a, b) => a.key === b.key}
          onChange={(_, node) => go(role, node)}
          renderInput={(props) => (
            <TextField {...props} label={t('topicGraph.find', { count: choices.length })} />
          )}
          noOptionsText={t('research.none')}
        />
        {(divergent > 0 || opposedOnly) && (
          <Button
            size="small"
            color="warning"
            sx={{ minHeight: 40, flexGrow: { xs: 1, sm: 0 } }}
            variant={opposedOnly ? 'contained' : 'outlined'}
            aria-pressed={opposedOnly}
            onClick={toggleDivergent}
          >
            {t('topicGraph.divergent', { count: divergent })}
          </Button>
        )}
      </Stack>
      <GraphFlow>
        <Stack
          data-hub=""
          gap={0.5}
          alignItems="center"
          sx={(theme) => ({
            textAlign: 'center',
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            borderRadius: 4,
            p: { xs: 1.25, md: 2 },
            boxShadow: '0 0 0 6px ' + alpha(theme.palette.primary.main, 0.09),
          })}
        >
          <Hub sx={{ fontSize: 28, display: { xs: 'none', md: 'block' } }} />
          <Typography fontWeight={700} lineHeight={1.3}>
            {title}
          </Typography>
          <Typography variant="body2">{t('outcomes.groups', { count: matches.length })}</Typography>
        </Stack>
        <Stack gap={1} minWidth={0}>
          {graphNodes.map((n) => {
            const current = n.key === selected.key;
            return (
              <Button
                key={n.key}
                data-node=""
                aria-pressed={current}
                onClick={() => go(role, n)}
                sx={(theme) => ({
                  border: current ? 2 : 1,
                  borderColor: current ? 'primary.main' : 'divider',
                  bgcolor: 'background.paper',
                  borderRadius: 2.5,
                  py: 1,
                  px: 1.5,
                  textAlign: 'left',
                  justifyContent: 'space-between',
                  gap: 1,
                  minHeight: 52,
                  color: current ? 'primary.main' : 'text.primary',
                  '&:hover': {
                    borderColor: 'primary.main',
                    bgcolor: theme.palette.background.paper,
                  },
                })}
              >
                <Stack component="span" minWidth={0}>
                  <Typography component="span" fontWeight={700} lineHeight={1.3}>
                    {label(n)}
                  </Typography>
                  <Typography component="span" variant="caption" color="text.secondary">
                    {roleLabel(n.member.role_type)} · {counts(n)}
                  </Typography>
                  <Warning disputed={n.disputed} conflict={n.conflict} />
                </Stack>
                <Next color={current ? 'primary' : 'disabled'} fontSize="small" />
              </Button>
            );
          })}
          <Pager
            page={page}
            total={choices.length}
            size={conceptsPerPage}
            label={t('topicGraph.concepts')}
            change={(p) => go(role, choices[p * conceptsPerPage])}
          />
        </Stack>
        <Stack
          gap={1}
          minWidth={0}
          role="group"
          aria-label={t('topicGraph.groups', { name: active })}
        >
          {groups.map((group) => {
            const c = group.claim;
            const fullTitle = formatClaimStatement(c, t, i18n.language);
            const rest = c.participants
              .filter(
                (p) =>
                  p.entity_id !== reading.entity_id &&
                  p.entity_id !== selected.member.entity_id &&
                  (!context || p.entity_slug !== context),
              )
              .map((p) => qualifiedName(c, p, t, i18n.language))
              .join(' · ');
            const comparator = formatClaimComparators(c, t, i18n.language);
            const heading = rest || (c.qualifiers?.length ? fullTitle : comparator || fullTitle);
            return (
              <Button
                key={c.claim_id}
                component={RouterLink}
                to={route(group)}
                data-group=""
                title={fullTitle}
                aria-description={fullTitle}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  gap: 0.75,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2.5,
                  px: 1.5,
                  py: 1,
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  '&:hover': { borderColor: 'primary.main', bgcolor: 'background.paper' },
                }}
              >
                <Stack component="span" minWidth={0} gap={0.25}>
                  <Typography component="span" lineHeight={1.3} fontSize={15} fontWeight={700}>
                    {heading}
                  </Typography>
                  {comparator && comparator !== heading && (
                    <Typography
                      component="span"
                      variant="caption"
                      color="text.secondary"
                      lineHeight={1.35}
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {comparator}
                    </Typography>
                  )}
                  <Typography component="span" variant="caption" color="primary" fontWeight={700}>
                    {t('research.extractedCount', { count: c.finding_count })} ·{' '}
                    {t('research.sourceCount', { count: c.source_count })}
                  </Typography>
                  <Warning
                    disputed={opposed(c)}
                    conflict={c.relation_ids.some((id) => flagged.has(id))}
                  />
                </Stack>
                <Next color="primary" fontSize="small" />
              </Button>
            );
          })}
          <Pager
            page={groupPage}
            size={groupsPerPage}
            total={selected.groups.length}
            label={t('research.groups')}
            change={(p) => go(role, selected, p)}
          />
        </Stack>
      </GraphFlow>
      <Stack direction={{ xs: 'column', md: 'row' }} gap={1.25} alignItems={{ md: 'center' }}>
        <Stack flex={1} gap={0.5} aria-live="polite">
          <Typography fontWeight={700}>
            {t('topicGraph.groups', { name: active })} · {counts(selected)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('topicGraph.review')}
          </Typography>
        </Stack>
        {context ? (
          <Button onClick={() => setContext(null)}>{t('topicGraph.reset')}</Button>
        ) : (
          selected.member.entity_slug && (
            <Button onClick={() => setContext(selected.member.entity_slug!)}>
              {t('topicGraph.focus')}
            </Button>
          )
        )}
        {linked && (
          <Button
            component={RouterLink}
            startIcon={<Fork />}
            variant="outlined"
            to={route(linked.start, linked.via.entity_id, linked.relation.id)}
            sx={{ minHeight: 44 }}
          >
            {t('topicGraph.follow', { name: viaName })}
          </Button>
        )}
      </Stack>
      {linked && (
        <Typography variant="body2" color="text.secondary">
          {t('topicGraph.lead', {
            first: participantName(linked.first, i18n.language),
            second: participantName(linked.second, i18n.language),
            via: viaName,
          })}
        </Typography>
      )}
      <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
        <Button onClick={showAll}>{t('outcomes.all', { count: matches.length })}</Button>
        {outside > 0 && (
          <Typography variant="body2" color="text.secondary">
            {t('topicGraph.outside', { count: outside })}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}
