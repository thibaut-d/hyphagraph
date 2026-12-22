import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useState } from 'react';
import Close from '@mui/icons-material/CloseRounded';
import Download from '@mui/icons-material/DownloadRounded';
import ArrowForward from '@mui/icons-material/ArrowForwardRounded';
import {
  packageFor,
  prepareFile,
  type ExportFormat,
  type GraphPackage,
  type Inputs,
} from './interchange';
import { useCopy } from './useCopy';
import type { ReadingProps } from './Reading';
import type { Revision } from './model';
import { DecisionList, ExportEvidence } from './ExportEvidence';
import { ExportDetails, ExportSelection } from './ExportSelection';

type FileOptions = { format: ExportFormat; audit: boolean; shareLog: boolean };
type Props = Inputs &
  Pick<ReadingProps, 'change' | 'inspect'> & { events: Revision[]; close: () => void };

function FilePane({
  file,
  options,
  update,
  data,
}: {
  file: ReturnType<typeof prepareFile>;
  options: FileOptions;
  update: (next: FileOptions) => void;
  data: GraphPackage;
}) {
  const { t } = useCopy();
  const { format, audit, shareLog } = options;
  const { snapshot, updated, policy, projection, lang } = data.manifest;
  const hasDecisions = file.available.length > 0;
  return (
    <Stack gap={1.75}>
      <ToggleButtonGroup
        fullWidth
        exclusive
        value={format}
        aria-label={t('format')}
        onChange={(_, value: ExportFormat | null) => {
          if (value) update({ ...options, format: value, shareLog: false });
        }}
        sx={{
          '& .MuiToggleButton-root': {
            minHeight: 46,
            textTransform: 'none',
            fontWeight: 700,
            color: 'text.secondary',
          },
          '& .MuiToggleButton-root.Mui-selected': {
            color: 'primary.main',
            bgcolor: 'action.selected',
            borderColor: 'primary.main',
          },
        }}
      >
        <ToggleButton value="cypher">Neo4j · Cypher</ToggleButton>
        <ToggleButton value="json">JSON</ToggleButton>
      </ToggleButtonGroup>
      <Typography variant="body2">
        {t(format === 'json' ? 'exportJson' : 'exportScript')}
        {format === 'json' &&
          data.manifest.omitted.length > 0 &&
          ' ' + t('exportListed', { ids: data.manifest.omitted.join(', ') })}
      </Typography>
      {format === 'json' && (
        <Box>
          <FormControlLabel
            sx={{ minHeight: 44 }}
            control={
              <Checkbox
                checked={audit}
                onChange={(_, checked) => update({ ...options, audit: checked, shareLog: false })}
              />
            }
            label={<strong>{t('exportAudit')}</strong>}
          />
          {audit && (
            <Typography variant="body2" color="text.secondary">
              {t('exportAuditFields')}
            </Typography>
          )}
        </Box>
      )}
      <Box sx={{ bgcolor: 'background.default', p: 1.75, borderRadius: 1.75 }}>
        {format === 'json' && audit && hasDecisions ? (
          <>
            <FormControlLabel
              sx={{ mr: 0, minHeight: 44 }}
              control={
                <Checkbox
                  checked={shareLog}
                  onChange={(_, checked) => update({ ...options, shareLog: checked })}
                />
              }
              label={<strong>{t('exportShare', { count: file.available.length })}</strong>}
            />
            <Typography variant="body2">
              {t(shareLog ? 'exportLogInfo' : 'exportPrivate')}
            </Typography>
            {shareLog && (
              <Box mt={1.5}>
                <DecisionList entries={file.decisions} />
              </Box>
            )}
          </>
        ) : (
          <>
            <Typography fontWeight={700} mb={0.5}>
              {t('exportLogOff')}
            </Typography>
            <Typography variant="body2">
              {t(hasDecisions ? 'exportReviewNote' : 'exportNoChanges')}
            </Typography>
          </>
        )}
        <Typography variant="body2" color="text.secondary" mt={1}>
          {t('exportNoPrivate')}
        </Typography>
      </Box>
      <Box>
        <Typography fontWeight={700}>{file.name}</Typography>
        <Typography variant="body2" color="text.secondary">
          {snapshot} · {lang.toUpperCase()} · {updated}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('filters')} · {t(data.manifest.evidenceScope)}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('exportNoAttachment')}
        </Typography>
      </Box>
      <Box>
        <Divider />
        {format === 'cypher' && (
          <>
            <ExportDetails title={t('exportImport')}>
              <Typography variant="body2">{t('importGuide')}</Typography>
              <Box component="code" sx={{ overflowWrap: 'anywhere' }}>
                cypher-shell -f {file.name}
              </Box>
            </ExportDetails>
            <Divider />
          </>
        )}
        <ExportDetails title={t('exportManifest')}>
          <Typography variant="body2">
            {snapshot} · {policy} · {lang.toUpperCase()}
          </Typography>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {projection}
          </Typography>
        </ExportDetails>
      </Box>
    </Stack>
  );
}

export function ExportDialog(props: Props) {
  const { q, selection, inspect, change, evidenceScope, events, close } = props;
  const { t, lang } = useCopy();
  const [tab, go] = useState(0);
  const [options, update] = useState<FileOptions>({
    format: 'cypher',
    audit: true,
    shareLog: false,
  });
  const data = packageFor(props, lang, t, true);
  const { nodes, links, sourceCount } = data.manifest;
  const subject = q.series
    ? data.nodes.find((n) => n.id === 'junction')!.name + ' · ' + t(q.scope)
    : q.reviewMap
      ? t(q.conditions[0].name) +
        ' · ' +
        (selection.isolateOutcome
          ? data.nodes.find((n) => n.kind === 'outcome')!.name
          : t('allOutcomes'))
      : data.manifest.scope;
  const file = prepareFile(data, events, options.format, options.audit, options.shareLog);
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([file.serialize()], { type: file.mime + ';charset=utf-8' }),
    );
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const select: ReadingProps['change'] = (updates) => {
    update({ ...options, shareLog: false });
    change(updates);
  };
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: { height: { sm: 'min(900px, calc(100% - 64px))' } } } }}
      fullScreen={useMediaQuery(useTheme().breakpoints.down('sm'))}
      aria-labelledby="export-title"
    >
      <DialogTitle
        component="h2"
        id="export-title"
        sx={{ fontSize: 19, px: { xs: 2, sm: 3 }, pt: 1, pb: 0 }}
      >
        <Stack component="span" direction="row" alignItems="center" justifyContent="space-between">
          {t('exportTitle')}
          <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Stack>
        <Typography variant="body2" component="span" display="block" color="text.secondary">
          {t(q.series ? 'demoMeasurement' : 'sim')}
        </Typography>
      </DialogTitle>
      <Tabs
        value={tab}
        onChange={(_, next) => go(next)}
        variant="fullWidth"
        aria-label={t('export')}
      >
        {['exportSelection', 'exportProof', 'exportFile'].map((key, i) => (
          <Tab
            key={key}
            id={'export-tab-' + i}
            aria-controls={i === tab ? 'export-panel' : undefined}
            sx={{ px: 0.5, minWidth: 0 }}
            label={t(key)}
          />
        ))}
      </Tabs>
      <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.25, bgcolor: 'background.default' }}>
        <Typography role="status" fontWeight={700} fontSize={15}>
          {t('exportCounts', {
            nodes,
            links,
            sources: t(sourceCount === 1 ? 'oneSource' : 'sourceCountLabel', {
              count: sourceCount,
            }),
          })}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subject}
        </Typography>
      </Box>
      <DialogContent
        dividers
        key={tab}
        role="tabpanel"
        id="export-panel"
        aria-labelledby={'export-tab-' + tab}
        tabIndex={0}
        sx={{ px: { xs: 2, sm: 3 }, py: 2.25, overflowWrap: 'anywhere' }}
      >
        {tab === 0 && (
          <ExportSelection
            q={q}
            data={data}
            selection={selection}
            evidenceScope={evidenceScope}
            inspect={inspect}
            change={select}
          />
        )}
        {tab === 1 && (
          <ExportEvidence
            q={q}
            data={data}
            inspect={inspect}
            entries={file.available}
            sharing={file.decisions.length > 0}
          />
        )}
        {tab === 2 && <FilePane data={data} file={file} options={options} update={update} />}
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.25 }}>
        {tab === 2 ? (
          <Button
            disabled={!nodes}
            fullWidth
            variant="contained"
            sx={{ minHeight: 46 }}
            startIcon={<Download />}
            onClick={save}
          >
            {t('exportDownload', { format: options.format === 'json' ? 'JSON' : 'Cypher' })}
          </Button>
        ) : (
          <Button
            fullWidth
            variant="contained"
            sx={{ minHeight: 46 }}
            endIcon={<ArrowForward />}
            onClick={() => go(2)}
          >
            {t('exportPrepare')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
