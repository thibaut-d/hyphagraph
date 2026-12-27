import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, Divider, Stack, Typography } from '@mui/material';
import {
  researchGraphs,
  type EvidenceChange,
  type GraphVersion,
  type GraphSnapshot,
} from '../../api/researchGraphs';
import { reviewPath, type ReviewEntry, type CardRevision } from '../../api/researchReviews';
import { SectionCard } from '../ui';
import { PrepareAmendment } from './GraphField';
import type { ReviewDetail } from '../../api/researchReviews';
import { CompareEditions, OpinionHistory } from './CompareEditions';

const key = 'impact.';
interface Affected {
  version: GraphVersion;
  review?: ReviewEntry;
  change: EvidenceChange;
}

function groups(items: ReviewEntry[], library: GraphVersion[]) {
  // The same version can be present in both lists. A reviewer only knows shared versions.
  const latest = new Map<string, { version: GraphVersion; review?: ReviewEntry }>();
  for (const version of library) latest.set(version.graph_id, { version });
  for (const review of items) {
    const v = review.version;
    if ((latest.get(v.graph_id)?.version.number ?? 0) <= v.number)
      latest.set(v.graph_id, { version: v, review });
  }
  const sources = new Map<string, Affected[]>();
  for (const row of latest.values()) {
    for (const change of row.version.changes ?? []) {
      const group = sources.get(change.source_id) ?? [];
      group.push({ ...row, change });
      sources.set(change.source_id, group);
    }
  }
  return [...sources.values()];
}

function Publication({ change, compact = false }: { change: EvidenceChange; compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const edition = change.previous !== change.current;
  const previous = change.previous_date && date.format(new Date(change.previous_date));
  const current = change.current_date && date.format(new Date(change.current_date));
  const labels = change.fields.map((field) => t(key + field));
  if (change.finding_changed) labels.push(t(key + 'finding'));
  return (
    <Stack gap={0.75} sx={{ overflowWrap: 'anywhere' }}>
      <Typography color="warning.main" variant="body2" fontWeight={700}>
        {!change.current ? t(key + 'missing') : labels.join(' · ') || t(key + 'edition')}
      </Typography>
      <Typography fontWeight={700} variant="body2">
        {change.title ?? t('research.unknown')} {change.year && ' · ' + change.year}
      </Typography>
      {!compact && edition && previous && current && (
        <Typography variant="body2">
          {previous === current
            ? t(key + 'sameDay', { date: current })
            : t(key + 'dates', { old: previous, current })}
        </Typography>
      )}
      {!compact && change.current && !change.finding_changed && (
        <Typography variant="body2">{t(key + 'unchanged')}</Typography>
      )}
      {!compact && (
        <Box component="details">
          <Box component="summary" sx={{ cursor: 'pointer', py: 0.75, color: 'primary.main' }}>
            {t(key + 'trace')}
          </Box>
          <Typography variant="body2">
            {t(key + 'before')} · {change.previous ?? '—'}
          </Typography>
          <Typography variant="body2">
            {t(key + 'now')} · {change.current ?? '—'}
          </Typography>
          {change.current && (
            <Button component={RouterLink} to={'/sources/' + change.source_id}>
              {t(key + 'source')}
            </Button>
          )}
        </Box>
      )}
    </Stack>
  );
}

function Dependency({ change }: { change: EvidenceChange }) {
  const { t } = useTranslation();
  return (
    <Typography variant="body2">
      {[
        change.selected.length ? t(key + 'selected', { count: change.selected.length }) : null,
        change.omitted.length ? t(key + 'omitted', { count: change.omitted.length }) : null,
      ]
        .filter(Boolean)
        .join(' · ')}
    </Typography>
  );
}

export function ImpactQueue({ items, library }: { items: ReviewEntry[]; library: GraphVersion[] }) {
  const { t } = useTranslation();
  const queue = groups(items, library);
  if (!queue.length) return null;
  return (
    <SectionCard title={t(key + 'title')}>
      <Stack gap={2} divider={<Divider />}>
        {queue.map((group) => (
          <Stack key={group[0].change.source_id} gap={1}>
            <Publication
              change={{
                ...group[0].change,
                fields: [...new Set(group.flatMap((row) => row.change.fields))],
                finding_changed: group.some((row) => row.change.finding_changed),
              }}
              compact
            />
            <Typography variant="body2" fontWeight={700}>
              {t(key + 'selections', { count: group.length })} ·{' '}
              {t(key + 'cards', { count: group.filter((row) => row.review?.has_card).length })}
            </Typography>
            {group.map(({ version, review, change }) => (
              <Stack
                key={version.graph_id}
                sx={{ pl: 1.5, borderLeft: 3, borderColor: 'warning.main' }}
              >
                <Typography fontWeight={700}>{version.name}</Typography>
                <Dependency change={change} />
                <Stack direction="row" gap={0.75} flexWrap="wrap">
                  <Button
                    component={RouterLink}
                    to={review ? reviewPath(review) : '/?prepare=' + version.graph_id}
                  >
                    {t(key + 'inspect')}
                  </Button>
                  {review?.has_card && (
                    <Button
                      variant="outlined"
                      component={RouterLink}
                      to={reviewPath(review) + '&card=1'}
                    >
                      {t(key + 'card')}
                    </Button>
                  )}
                </Stack>
              </Stack>
            ))}
          </Stack>
        ))}
      </Stack>
    </SectionCard>
  );
}

export function ImpactDetails({
  snapshot,
  detail,
  refresh,
  received,
  card,
  review,
  reload,
}: {
  snapshot: GraphSnapshot;
  detail?: ReviewDetail;
  refresh?: () => Promise<void>;
  received?: boolean;
  card?: CardRevision;
  review?: ReviewEntry;
  reload?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const changes = snapshot.changes ?? [];
  if (!changes.length) return null;
  const manual = changes.some((change) => change.reselect);
  const affected = new Set(changes.flatMap((c) => c.selected));
  const sections = [
    ...new Set(card?.citations?.filter((c) => affected.has(c.relation)).map((c) => c.field)),
  ];
  async function restart() {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const next = await researchGraphs.reassess(snapshot);
      if (reload) await reload();
      else navigate('/?prepare=' + next.graph_id);
      document.scrollingElement?.scrollTo?.(0, 0);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <SectionCard title={t(key + (card ? 'cardHold' : 'title'))}>
      <Stack gap={1.25}>
        {changes.map((change) => (
          <Stack key={change.source_id} gap={0.75}>
            <Publication change={change} />
            <Dependency change={change} />
            {detail && <PrepareAmendment item={detail} change={change} />}
            {detail && change.previous && change.current && (
              <CompareEditions item={detail} change={change} refresh={refresh} />
            )}
          </Stack>
        ))}
        {detail && <OpinionHistory item={detail} />}
        {sections.length > 0 && (
          <Typography fontWeight={700}>
            {t(key + 'section', {
              field: sections.map((f) => t('practitionerCard.' + f)).join(', '),
            })}
          </Typography>
        )}
        {card && <Typography variant="body2">{t(key + 'locked')}</Typography>}
        {review && card && (
          <Button variant="outlined" component={RouterLink} to={reviewPath(review) + '&card=1'}>
            {t(key + 'card')}
          </Button>
        )}
        {received ? (
          <Typography variant="body2">{t(key + 'wait')}</Typography>
        ) : !snapshot.can_reassess ? (
          <Button component={RouterLink} to={'/?prepare=' + snapshot.graph_id}>
            {t(key + 'latest')}
          </Button>
        ) : manual ? (
          <>
            <Alert severity="warning">{t(key + 'manual')}</Alert>
            <Button
              component={RouterLink}
              to={'/?topic=' + snapshot.entity_id + '&work=1&resume=' + snapshot.graph_id}
            >
              {t('journeys.edit')}
            </Button>
          </>
        ) : (
          <>
            {confirm && (
              <Typography variant="body2">
                {t(key + 'explain', { number: snapshot.number + 1 })}
              </Typography>
            )}
            <Button variant="contained" disabled={busy || failed} onClick={restart}>
              {t(key + (confirm ? 'create' : 'start'))}
            </Button>
            {confirm && !failed && (
              <Button disabled={busy} onClick={() => setConfirm(false)}>
                {t('savedGraphs.cancel')}
              </Button>
            )}
            {failed && (
              <Alert severity="error">
                {t(key + 'failed')}{' '}
                <Button component={RouterLink} to="/?prepare=">
                  {t('journeys.prepare')}
                </Button>
              </Alert>
            )}
          </>
        )}
      </Stack>
    </SectionCard>
  );
}
