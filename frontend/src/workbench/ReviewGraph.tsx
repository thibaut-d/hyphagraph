import { useId, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import Hub from '@mui/icons-material/HubOutlined';
import ExpandMore from '@mui/icons-material/ExpandMoreRounded';
import Close from '@mui/icons-material/CloseRounded';
import ZoomIn from '@mui/icons-material/ZoomInRounded';
import ZoomOut from '@mui/icons-material/ZoomOutRounded';
import { SectionCard, StatusBadge } from '../components/ui';
import { evidenceFor, type Report, type ReviewMap } from './model';
import {
  groupFor,
  reportFocus,
  reportFor,
  reportLabel,
  findingsForReport,
  selectFinding,
} from './reportSets';
import { participants } from './projection';
import { ReportDetail, ReportDiagram } from './ReportDiagram';
import { FindingDiagram } from './FindingDiagram';
import { format } from './evidence';
import { CompactEstimate, Sample } from './Estimate';
import type { ReadingProps } from './Reading';
import { useCopy } from './useCopy';
import { ReportOverlap } from './ReportOverlap';

type Props = ReadingProps & { map: ReviewMap };

export function ReviewGraph(props: Props) {
  const { q, map, selection: s, change, inspect } = props;
  const { t, lang } = useCopy();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [detail, setDetail] = useState<Report>();
  const [list, setList] = useState(false);
  const menuId = useId();
  const sources = s.reviewLayer === 'reports';
  const finding = evidenceFor(q, s.focus);
  const estimate = finding.estimate!;
  const participant = participants(q, s.focus).find((term) => term.name === s.participant);
  const analysis = map.analyses.find((a) => a.assertion === s.focus);
  const group = groupFor(map, s.focus);
  const selected = reportFor(map, s.focus, s.reportId);
  const linked = selected ? findingsForReport(map, s.focus, selected) : [];
  const nameKey = (id: string) => q.branches.find((b) => b.id === id)!.term.name;
  const label = (id: string) => t(nameKey(id));
  const evidenceLabel = t('readSource') + ' · ' + s.focus;
  const choose = (focus: string) => {
    setAnchor(null);
    if (focus !== s.focus) change(selectFinding(q, s, focus), true);
  };
  const openReport = (report: Report) => {
    const next = reportFocus(map, s.focus, report);
    change(
      { ...next, node: next.focus === s.focus ? s.node : nameKey(next.focus) },
      s.reportId !== report.pmid,
    );
    setDetail(report);
  };
  const title = sources
    ? analysis
      ? s.compareReports
        ? t('reportMap')
        : t('reportCount', { count: analysis.rows.length })
      : map.bibliography[s.focus]
        ? t('reportCount', { count: map.bibliography[s.focus]!.length })
        : t(s.focus === map.overview.assertion ? 'umbrellaReview' : 'analysisLabel')
    : t('findingRoles');
  const graphProps = { ...props, openReport, list };
  return (
    <SectionCard>
      <Stack gap={1} maxWidth={780} mx="auto">
        <Stack
          direction="row"
          role="group"
          aria-label={t('graphLayer')}
          sx={{ p: 0.5, gap: 0.5, bgcolor: 'background.default', borderRadius: 2 }}
        >
          {(['findings', 'reports'] as const).map((layer) => {
            const active = layer === (s.reviewLayer ?? 'findings');
            return (
              <Button
                key={layer}
                startIcon={layer === 'findings' ? <Hub /> : <Article />}
                aria-pressed={active}
                variant={active ? 'contained' : 'text'}
                onClick={() => {
                  if (!active) change({ reviewLayer: layer }, true);
                }}
                sx={{ minHeight: 44, flex: 1, minWidth: 0, px: 0.5 }}
              >
                {t(layer === 'findings' ? 'relations' : 'sources')}
              </Button>
            );
          })}
        </Stack>
        <Box data-finding={s.focus} aria-live="polite">
          <Stack direction="row" alignItems="center" gap={0.75}>
            <ButtonBase
              aria-label={t('chooseFinding') + ' · ' + s.focus + ' · ' + label(s.focus)}
              aria-haspopup="menu"
              aria-controls={anchor ? menuId : undefined}
              aria-expanded={!!anchor}
              onClick={(e) => setAnchor(e.currentTarget)}
              sx={{
                minWidth: 0,
                minHeight: 44,
                gap: 1,
                textAlign: 'left',
                borderRadius: 1,
                '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
              }}
            >
              <Box
                component="span"
                sx={{
                  color: 'primary.main',
                  fontWeight: 700,
                  fontSize: 14,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  px: 1,
                  py: 0.375,
                  borderRadius: 1,
                  bgcolor: 'background.default',
                }}
              >
                {s.focus}
              </Box>
              <Typography component="span" fontSize={16} fontWeight={700}>
                {label(s.focus)}
              </Typography>
              <ExpandMore color="primary" />
            </ButtonBase>
            <Tooltip title={evidenceLabel}>
              <IconButton
                aria-label={evidenceLabel}
                sx={{ ml: 'auto', minHeight: 44, minWidth: 44 }}
                color="primary"
                onClick={() => inspect(s.focus)}
              >
                <Article fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
          <Menu
            id={menuId}
            open={!!anchor}
            anchorEl={anchor}
            onClose={() => setAnchor(null)}
            slotProps={{ list: { 'aria-label': t('chooseFinding') } }}
          >
            {q.branches.map(({ id }) => {
              const e = evidenceFor(q, id).estimate!;
              return (
                <MenuItem
                  key={id}
                  selected={id === s.focus}
                  onClick={() => choose(id)}
                  sx={{ display: 'block', py: 1, whiteSpace: 'normal', maxWidth: 360 }}
                >
                  <Typography fontWeight={700}>
                    {id} · {label(id)}
                  </Typography>
                  <Typography variant="body2">
                    {t(groupFor(map, id).label)} · {format(e.value, lang)}{' '}
                    {t(e.unit === 'centimetres' ? 'cmShort' : e.unit)} · {t(e.time)}
                  </Typography>
                </MenuItem>
              );
            })}
          </Menu>
          {(participant || group !== map.groups[0]) && (
            <Typography variant="body2" fontWeight={700} color="primary" mb={0.25}>
              {participant && participant.role !== 'outcome'
                ? t(participant.role) + ' · ' + t(participant.name) + ' / '
                : ''}
              {t('outcome')} · {t(group.label)}
            </Typography>
          )}
          <CompactEstimate estimate={estimate} />
          <Typography variant="body2" color="text.secondary">
            {t(estimate.time)} ·{' '}
            <Box component="span" sx={{ display: 'inline-block' }}>
              {t('certaintyShort')} {t(finding.certainty).toLocaleLowerCase(lang)}
            </Box>
          </Typography>
        </Box>
        {selected && (
          <Stack
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            sx={{ bgcolor: 'background.default', borderRadius: 1.25, px: 0.5 }}
          >
            <Button
              size="small"
              sx={{ minHeight: 44, px: 0.75 }}
              onClick={() => setDetail(selected)}
            >
              {reportLabel(selected)}
            </Button>
            <Stack direction="row" role="group" aria-label={t('relatedFindings')} ml="auto">
              {linked.map((id) => (
                <Button
                  key={id}
                  aria-label={t('relations') + ' · ' + id + ' · ' + label(id)}
                  aria-pressed={s.focus === id}
                  variant={s.focus === id ? 'contained' : 'text'}
                  size="small"
                  onClick={() => choose(id)}
                  sx={{
                    fontWeight: 700,
                    minHeight: 44,
                    minWidth: 44,
                    px: 0.25,
                  }}
                >
                  {id}
                </Button>
              ))}
            </Stack>
            <IconButton
              aria-label={t('clearReport')}
              sx={{ minWidth: 44, minHeight: 44 }}
              onClick={() => change({ reportId: undefined }, true)}
            >
              <Close fontSize="small" />
            </IconButton>
          </Stack>
        )}
        <Divider />
        <Stack direction="row" gap={0.25} alignItems="center">
          <Typography
            component="h2"
            fontWeight={700}
            fontSize={{ xs: 15, sm: 18 }}
            lineHeight={1.25}
            flex={1}
          >
            {title}
          </Typography>
          {(!sources || analysis) && (
            <>
              <Button
                size="small"
                variant="outlined"
                sx={{ minWidth: 52, minHeight: 44, px: 1 }}
                onClick={() => setList(!list)}
              >
                {t(list ? 'diagram' : 'shortList')}
              </Button>
              {!list &&
                [-1, 1].map((direction) => (
                  <IconButton
                    key={direction}
                    aria-label={t(direction < 0 ? 'smaller' : 'larger')}
                    disabled={direction < 0 ? s.zoom <= 0.8 : s.zoom >= 1.8}
                    color="primary"
                    sx={{ minWidth: 44, minHeight: 44 }}
                    onClick={() => change({ zoom: Math.round(s.zoom * 5 + direction) / 5 })}
                  >
                    {direction < 0 ? <ZoomOut /> : <ZoomIn />}
                  </IconButton>
                ))}
            </>
          )}
        </Stack>
        {sources ? <ReportDiagram {...graphProps} /> : <FindingDiagram {...graphProps} />}
        {group === map.groups[0] && <ReportOverlap q={q} selection={s} change={change} />}
        <Divider />
        <Stack gap={1} pt={0.75}>
          <Typography component="h3" fontWeight={700}>
            {s.focus} · {label(s.focus)}
          </Typography>
          <StatusBadge tone="warning" label={t(finding.review)} />
          <Typography>{t(finding.statement)}</Typography>
          <Sample estimate={estimate} />
        </Stack>
      </Stack>
      {detail && (
        <ReportDetail
          q={q}
          map={map}
          focus={s.focus}
          report={detail}
          close={() => setDetail(undefined)}
          trace={() => {
            setDetail(undefined);
            change({ reading: 'hyper', reviewLayer: 'findings', showSources: true }, true);
          }}
        />
      )}
    </SectionCard>
  );
}
