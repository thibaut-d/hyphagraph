import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSourcesBatch } from '../../api/sources';
import type { SourceRead } from '../../types/source';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { physicianQuery } from './guidanceNavigation';
import {
  guidanceDocuments,
  indexedStatements,
  passageLink,
  searchable,
  type IndexedStatement,
  type GuidanceSelection,
} from './guidanceIndex';
import fr from './indexedGuidance.fr.json';
import en from './indexedGuidance.en.json';

type Labels = typeof en;
const summary = {
  cursor: 'pointer',
  color: 'primary.main',
  py: 1.25,
  fontWeight: 700,
  minHeight: 44,
};
const groupSize = 5;
function typeLabel(x: Labels, key: string) {
  return Object.prototype.hasOwnProperty.call(x.kinds, key)
    ? x.kinds[key as keyof Labels['kinds']]
    : x.other;
}
function countryLabel(x: Labels, key: string) {
  return Object.prototype.hasOwnProperty.call(x.countries, key)
    ? x.countries[key as keyof Labels['countries']]
    : key;
}

function Statement({
  item,
  source,
  x,
  query,
}: {
  item: IndexedStatement;
  source: SourceRead;
  x: Labels;
  query?: string;
}) {
  const link = passageLink(item, source);
  const [locator, ...body] = item.statement.split(' — ');
  return (
    <Stack
      id={'guidance-' + item.relation}
      tabIndex={-1}
      gap={0.75}
      sx={{ '&:focus': { bgcolor: 'action.selected', borderRadius: 1, outlineOffset: 3 } }}
    >
      <Typography lang="fr" fontWeight={700} variant="body2">
        {body.length ? locator : item.key}
      </Typography>
      <Typography lang="fr">{body.length ? body.join(' — ') : item.statement}</Typography>
      <Typography variant="body2" color="text.secondary">
        {x.index} · {item.model}
      </Typography>
      <Stack
        direction="row"
        gap={1.5}
        rowGap={0}
        flexWrap="wrap"
        alignItems="center"
        sx={{ '& a': { display: 'inline-block', py: 1.25, minHeight: 44 } }}
      >
        <Link
          component={RouterLink}
          to={
            '/sources/' + item.source + '?relation=' + item.relation + '#relation-' + item.relation
          }
          state={query && { guidance: { query, source: item.source, relation: item.relation } }}
        >
          {x.internal}
        </Link>
        {link ? (
          <Link href={link.href} target="_blank" rel="noopener noreferrer">
            {link.page ? x.page + ' ' + link.page : link.anchored ? x.passage : x.original}{' '}
            <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
          </Link>
        ) : (
          <Typography variant="body2">{x.invalid}</Typography>
        )}
      </Stack>
    </Stack>
  );
}

function DocumentGroup({
  source,
  rows,
  x,
  focus,
}: {
  source: SourceRead;
  rows: IndexedStatement[];
  x: Labels;
  focus?: string;
}) {
  const position = rows.findIndex((item) => item.relation === focus);
  const [limit, setLimit] = useState(Math.max(groupSize, position + 1));
  const [expanded, setExpanded] = useState(position >= 0);
  const query = physicianQuery(useLocation().search);
  const first = rows[0];
  return (
    <Box component="details" open={expanded} onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <Box component="summary" sx={summary}>
        {[source.origin, source.year, countryLabel(x, first.jurisdiction)]
          .filter(Boolean)
          .join(' · ')}
        <Typography component="span" sx={{ display: 'block', mt: 0.5, color: 'text.primary' }}>
          {source.title}
        </Typography>
        <Typography component="span" variant="body2" color="text.secondary">
          {typeLabel(x, first.kind)} · {x.count} ({rows.length})
        </Typography>
      </Box>
      {expanded && (
        <Stack gap={1.5} pb={1.5}>
          <Typography variant="body2">
            <strong>{x.scope} · </strong>
            <span lang="fr">{first.scope}</span>
          </Typography>
          <Stack gap={1.5} divider={<Divider />}>
            {rows.slice(0, limit).map((item) => (
              <Statement key={item.relation} item={item} source={source} x={x} query={query} />
            ))}
          </Stack>
          {rows.length > limit && (
            <Button onClick={() => setLimit((n) => n + groupSize)}>
              {x.more} ({rows.length - limit})
            </Button>
          )}
        </Stack>
      )}
    </Box>
  );
}

function Documents({ items, x, focus }: { items: IndexedStatement[]; x: Labels; focus?: string }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const ids = Array.from(new Set(items.map((item) => item.source)));
  const request = useAsyncResource({ deps: [ids.join(',')], load: () => getSourcesBatch(ids) });
  useEffect(() => {
    if (!focus || !request.data) return;
    const row = document.getElementById('guidance-' + focus);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ behavior: 'instant', block: 'center' });
  }, [focus, request.data]);
  if (!request.data || request.error || request.loading) return <ReadingState request={request} />;
  const groups = guidanceDocuments(items, request.data);
  const hidden = groups.reduce((n, g) => n + g.rows.length, 0) !== items.length;
  const kinds = Array.from(new Set(groups.map((g) => g.rows[0].kind)));
  const terms = searchable(query).split(' ').filter(Boolean);
  const visible = groups.flatMap(({ source, rows }) => {
    const first = rows[0];
    if (type && type !== first.kind) return [];
    const heading = [
      source.title,
      source.origin,
      source.year,
      countryLabel(x, first.jurisdiction),
      typeLabel(x, first.kind),
    ].join(' ');
    const found = terms.length
      ? rows.filter((item) => {
          const text = ' ' + searchable([heading, item.key, item.statement].join(' ')) + ' ';
          return terms.every((term) =>
            /\d/.test(term) ? text.includes(' ' + term + ' ') : text.includes(term),
          );
        })
      : rows;
    return found.length ? [{ source, rows: found }] : [];
  });
  return (
    <Stack gap={1.5} mt={1}>
      <Typography variant="body2">{x.indexLanguage}</Typography>
      {hidden && <Alert severity="warning">{x.unavailable}</Alert>}
      {items.length > groupSize && groups.length > 0 && (
        <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5}>
          <TextField
            fullWidth
            type="search"
            value={query}
            label={x.search}
            helperText={x.example}
            onChange={(e) => setQuery(e.target.value)}
          />
          {kinds.length > 1 && (
            <TextField
              fullWidth
              select
              label={x.type}
              value={type}
              onChange={(e) => setType(e.target.value)}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            >
              <MenuItem value="">{x.all}</MenuItem>
              {kinds.map((key) => (
                <MenuItem key={key} value={key}>
                  {typeLabel(x, key)}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Stack>
      )}
      <Typography role="status" variant="body2" color="text.secondary">
        {visible.length
          ? x.documents +
            ' (' +
            visible.length +
            ') · ' +
            x.count +
            ' (' +
            visible.reduce((n, d) => n + d.rows.length, 0) +
            ')'
          : groups.length
            ? x.noMatch
            : ''}
      </Typography>
      <Stack divider={<Divider />}>
        {visible.map(({ source, rows }) => (
          <DocumentGroup key={source.id} source={source} rows={rows} x={x} focus={focus} />
        ))}
      </Stack>
    </Stack>
  );
}

export function IndexedGuidance(props: GuidanceSelection) {
  const items = indexedStatements(props);
  if (!items.length) return null;
  return <GuidancePanel items={items} slug={props.slug} />;
}

function GuidancePanel({ items, slug }: { items: IndexedStatement[]; slug: string }) {
  const { i18n } = useTranslation();
  const x = i18n.language.startsWith('fr') ? fr : en;
  const { state } = useLocation();
  const focus = items.find((item) => item.relation === state?.guidanceFocus)?.relation;
  const [open, setOpen] = useState(!!focus);
  return (
    <SectionCard>
      <Box
        component="details"
        open={open}
        sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
        onToggle={(e) => setOpen(e.currentTarget.open)}
      >
        <Box component="summary" sx={summary}>
          {x.title}
          <Typography
            variant="body2"
            component="span"
            color="text.secondary"
            sx={{ display: 'block', mt: 0.75 }}
          >
            {x.count} ({items.length}) · {x.hint}
          </Typography>
        </Box>
        {open && (
          <Documents
            key={slug + ':' + items.map((item) => item.relation).join(',')}
            items={items}
            x={x}
            focus={focus}
          />
        )}
      </Box>
    </SectionCard>
  );
}
