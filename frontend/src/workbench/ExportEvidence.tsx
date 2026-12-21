import { PairValues } from './MeasurementView';
import { Box, Divider, Stack, Typography } from '@mui/material';
import { evidenceFor, type Question } from './model';
import { sourceLabel } from './evidence';
import { CompactEstimate } from './Estimate';
import { EvidenceButton, ExportDetails } from './ExportSelection';
import type { GraphPackage, selectedDecisions } from './interchange';
import { useCopy } from './useCopy';

import { actionLabel } from './reviewCase';

type Entries = ReturnType<typeof selectedDecisions>;

export function DecisionList({ entries }: { entries: Entries }) {
  const { t, lang } = useCopy();
  return (
    <Stack gap={1.5} divider={<Divider />}>
      {entries.map((item) => (
        <Box key={item.revision}>
          <Typography variant="body2" fontWeight={700}>
            {item.audit_ref} · {t(actionLabel(item.action))}
          </Typography>
          <Typography variant="body2">
            {t('working')} {item.revision} · {new Date(item.at).toLocaleString(lang)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t(item.passage_checked ? 'exportVerified' : 'exportNotVerified')}
            {item.supersedes && ' · ' + t('exportSupersedes', { id: item.supersedes })}
          </Typography>
        </Box>
      ))}
    </Stack>
  );
}

export function ExportEvidence({
  q,
  data,
  inspect,
  entries,
  sharing,
}: {
  q: Question;
  data: GraphPackage;
  inspect: (id: string) => void;
  entries: Entries;
  sharing: boolean;
}) {
  const { t } = useCopy();
  return (
    <Stack gap={2} divider={<Divider />}>
      {data.references.map((ref) => {
        const items = data.audit!.assertions.filter((a) => a.source === ref.id);
        const source = evidenceFor(q, items[0].assertion).source;
        return (
          <Stack gap={1.5} key={ref.id}>
            <Box>
              <Typography fontWeight={700} component="h3" fontSize={16}>
                {sourceLabel(source, t)}
              </Typography>
              {ref.publication && (
                <Typography variant="body2" color="text.secondary">
                  {ref.id} · {ref.language.toUpperCase()}
                </Typography>
              )}
            </Box>
            {items.map((item) => {
              const a = evidenceFor(q, item.assertion);
              const locator = ref.locators.find((l) => l.assertion === item.assertion)!;
              const links = data.relationships.filter((r) => r.audit_refs.includes(item.id));
              const sourceLocation = locator.section ?? (locator.page ? 'p. ' + locator.page : '');
              const related = entries.filter((d) => d.audit_ref === item.id);
              return (
                <Stack
                  key={item.id}
                  sx={{ pl: 1.75, borderLeft: 2, borderColor: 'divider' }}
                  gap={0.75}
                >
                  <Typography variant="body2" color="primary" fontWeight={700}>
                    {[item.id, sourceLocation].filter(Boolean).join(' · ')}
                  </Typography>
                  {a.estimate && (
                    <>
                      <Typography variant="body2">
                        {t(a.estimate.outcome)} · {t(a.estimate.time)}
                      </Typography>
                      <CompactEstimate estimate={a.estimate} />
                    </>
                  )}
                  <Typography>{item.statement}</Typography>
                  {q.series && <PairValues q={q} id={item.assertion} compact />}
                  {a.estimate && typeof a.estimate.studies !== 'number' && (
                    <Typography variant="body2" fontWeight={700}>
                      {t('countConflict')}
                    </Typography>
                  )}
                  {item.bibliography && (
                    <Typography variant="body2">
                      {t('exportBibliography', { count: item.bibliography.length })}
                    </Typography>
                  )}
                  {item.reports && (
                    <Typography variant="body2">
                      {t('exportArms', { count: item.reports.length })}
                    </Typography>
                  )}
                  <Typography variant="body2" color="text.secondary">
                    {item.review}
                    {a.estimate && ' · ' + t('certaintyShort') + ' · ' + t(a.certainty)}
                  </Typography>
                  {!links.length && <Typography variant="body2">{t('exportAuditOnly')}</Typography>}
                  {item.duplicateOf && (
                    <Typography variant="body2">
                      {t('duplicate')} {item.duplicateOf} · {t('weight')} {item.weight}
                    </Typography>
                  )}
                  <EvidenceButton id={item.assertion} inspect={inspect} />
                  {related.length > 0 && (
                    <Box sx={{ bgcolor: 'background.default', borderRadius: 1.75, px: 1.75 }}>
                      <ExportDetails title={t('exportLogPreview', { count: related.length })}>
                        <Typography variant="body2">
                          {t(sharing ? 'exportLogOn' : 'exportPrivate')}
                        </Typography>
                        <DecisionList entries={related} />
                      </ExportDetails>
                    </Box>
                  )}
                </Stack>
              );
            })}
          </Stack>
        );
      })}
      {data.audit?.calculation && <Typography variant="body2">{data.audit.calculation}</Typography>}
      <Typography variant="body2">{t('exportSourceNote')}</Typography>
    </Stack>
  );
}
