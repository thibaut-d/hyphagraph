import { useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link,
  ListItemButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import { useTranslation } from 'react-i18next';
import { researchQuestions, type Question } from '../../api/researchQuestions';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';
import type { Pair } from './bibliography';
import { trialLinks, type LinkedTrial } from './trialLinks';

function Level({ hit }: { hit: LinkedTrial }) {
  const { t } = useTranslation();
  const { kind, visits } = hit.report;
  const common = kind === 'table' && visits.some((v) => v.months_after !== null);
  return (
    <Typography variant="body2" fontWeight={700} color={common ? 'primary.main' : 'text.secondary'}>
      {t('trialSearch.' + (kind === 'table' && !common ? 'unknown' : kind))}
    </Typography>
  );
}

export function TrialExplorer({
  question,
  pair,
  numbers,
  back,
}: {
  question: Question;
  pair: NonNullable<Pair>;
  numbers?: number[];
  back: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const [shared, setShared] = useState(false);
  const [selected, setSelected] = useState<string>();
  const request = useAsyncResource({
    deps: [question.id],
    load: () => researchQuestions.trials(question.id),
  });
  const data = request.data;
  const hits = trialLinks(pair, data?.reports ?? [], question.focus);
  const active = hits.find((h) => h.report.pmid === selected);
  const visible = hits.filter((h) => !shared || h.links.length === 2);
  return (
    <Stack gap={1.25}>
      <Button
        autoFocus
        key={selected ?? 'list'}
        sx={{ alignSelf: 'start', minHeight: 44 }}
        startIcon={<Back />}
        onClick={active ? () => setSelected(undefined) : back}
      >
        {t(active ? 'trialSearch.from' : 'trialSearch.return')}
      </Button>
      <ReadingState request={request} />
      {!request.loading &&
        !request.error &&
        (!data || !hits.length ? (
          <Typography>{t('trialSearch.empty')}</Typography>
        ) : active ? (
          <TrialDetail hit={active} numbers={numbers} question={question} />
        ) : (
          <>
            <Box>
              <Typography variant="body2" color="text.secondary">
                {data.label[lang]}
              </Typography>
              <Typography fontSize={21} fontWeight={700} component="h3">
                {data.outcomes.map((o) => o[lang]).join(' + ')}
              </Typography>
            </Box>
            <Typography variant="body2">{t('trialSearch.scope')}</Typography>
            <FormControlLabel
              control={<Checkbox checked={shared} onChange={(_, value) => setShared(value)} />}
              label={t('trialSearch.shared')}
            />
            <Stack divider={<Divider />}>
              {visible.map((hit) => (
                <ListItemButton
                  sx={{ px: 0, py: 1.75, gap: 1 }}
                  key={hit.report.pmid}
                  onClick={() => setSelected(hit.report.pmid)}
                >
                  <Stack gap={0.5} flexGrow={1}>
                    <Typography fontSize={17} fontWeight={700}>
                      {hit.label}
                    </Typography>
                    <Level hit={hit} />
                    <Typography variant="body2" color="text.secondary">
                      {t(hit.links.length === 2 ? 'trialSearch.both' : 'trialSearch.one')}
                      {hit.focused && ' · ' + t('trialSearch.candidate')}
                    </Typography>
                  </Stack>
                  <Next color="primary" />
                </ListItemButton>
              ))}
            </Stack>
            {!visible.length && <Typography>{t('trialSearch.noShared')}</Typography>}
            <Typography
              variant="body2"
              sx={{ borderLeft: 3, borderColor: 'warning.main', pl: 1.5 }}
            >
              {t('trialSearch.unverified')}
            </Typography>
          </>
        ))}
    </Stack>
  );
}

function TrialDetail({
  hit,
  question,
  numbers,
}: {
  hit: LinkedTrial;
  question: Question;
  numbers?: number[];
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const { report: r } = hit;
  const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  return (
    <Stack gap={1.25}>
      <Box>
        <Typography component="h3" fontSize={20} fontWeight={700}>
          {hit.label}
        </Typography>
        <Level hit={hit} />
      </Box>
      <Typography>{r.method[lang]}</Typography>
      {r.table && r.group && (
        <Box>
          <Typography variant="body2" fontWeight={700}>
            {t('trialSearch.tablePage', { table: r.table, page: r.page })}
          </Typography>
          <Typography variant="body2">
            {t('trialSearch.means', { group: r.group[lang] })}
          </Typography>
          {!!r.visits.length && (
            <Table
              size="small"
              sx={{
                tableLayout: 'fixed',
                '& .MuiTableCell-root': {
                  py: 0.8,
                  px: 0.4,
                  fontSize: 14,
                  fontVariantNumeric: 'tabular-nums',
                },
              }}
            >
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: '40%' }}>{t('trialSearch.time')}</TableCell>
                  {r.rows.map((row) => (
                    <TableCell key={row} align="right">
                      {row}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {r.visits.map(({ months_after: m, means }) => (
                  <TableRow key={m ?? 'start'}>
                    <TableCell component="th" scope="row">
                      {m === null
                        ? t('trialSearch.baseline')
                        : m === 0
                          ? t('trialSearch.end')
                          : t('trialSearch.later', { count: m })}
                    </TableCell>
                    {means.map((v, i) => (
                      <TableCell key={r.rows[i]} align="right">
                        {fmt.format(v)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Box>
      )}
      <Typography variant="body2" sx={{ borderLeft: 3, pl: 1.25, borderColor: 'warning.main' }}>
        {t(
          r.kind === 'abstract'
            ? 'trialSearch.abstractNote'
            : r.visits.length
              ? 'trialSearch.limits'
              : 'trialSearch.unknown',
        )}
      </Typography>
      <Button
        variant="outlined"
        sx={{ minHeight: 44 }}
        href={
          r.kind === 'abstract'
            ? 'https://pubmed.ncbi.nlm.nih.gov/' + r.pmid + '/'
            : 'https://doi.org/' + r.doi
        }
        target="_blank"
        rel="noopener noreferrer"
      >
        {t('trialSearch.open')} ↗
      </Button>
      <Box component="details">
        <Box
          component="summary"
          sx={{ cursor: 'pointer', color: 'primary.main', py: 1.25, fontWeight: 700 }}
        >
          {t('trialSearch.trace')} ·{' '}
          {t(hit.links.length === 2 ? 'trialSearch.both' : 'trialSearch.one')}
        </Box>
        <Stack gap={1}>
          {hit.links.map(({ entry, index, url, table }) => (
            <Box key={url}>
              <Link display="block" py={1} href={url} target="_blank" rel="noopener noreferrer">
                {numbers ? '[' + numbers[index] + '] ' : ''}
                {question.evidence[index].title} · {t('trialSearch.ref', { number: entry.ref })}
              </Link>
              {entry.different_marker && (
                <Typography variant="body2">
                  {t('trialSearch.warning', { marker: entry.different_marker, ref: entry.ref })}{' '}
                  <Link href={table} target="_blank" rel="noopener noreferrer">
                    {t('leads.table')}
                  </Link>
                </Typography>
              )}
            </Box>
          ))}
          <Typography variant="body2">{t('trialSearch.hint')}</Typography>
          <Typography variant="caption">
            PMID {r.pmid} · DOI {r.doi}
          </Typography>
        </Stack>
      </Box>
    </Stack>
  );
}
