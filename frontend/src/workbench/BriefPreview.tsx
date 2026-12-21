import { useLayoutEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import ArrowUpward from '@mui/icons-material/ArrowUpwardRounded';
import Visibility from '@mui/icons-material/VisibilityOutlined';
import { BenefitText, ClinicalBrief, DocumentLink, ProposedNote } from './ClinicalBrief';
import { SourceLink } from './ReadingContext';
import { briefAdditions, briefTarget, impactLabel } from './briefImpact';
import {
  evidenceFor,
  type Action,
  type BriefChange,
  type EvidenceScope,
  type Question,
  type Revision,
} from './model';
import { useCopy } from './useCopy';

type PreviewProps = {
  q: Question;
  id: string;
  events: Revision[];
  evidenceScope: EvidenceScope;
  inspect: (id: string) => void;
  action: Action;
  change?: BriefChange;
  sequence?: number;
};

function Difference({ q, id, change, evidenceScope, action, inspect }: PreviewProps) {
  const { t } = useCopy();
  const brief = q.brief!;
  const target = briefTarget(q, id, evidenceScope);
  const label = impactLabel(change);
  const same = label === 'impactSame';
  const heading =
    target?.section === 'safety'
      ? 'safetyHeading'
      : target?.section === 'benefit'
        ? 'benefitHeading'
        : evidenceFor(q, id).estimate!.outcome;
  const explanation = !target
    ? 'impactUnmapped'
    : action === 'defer'
      ? 'impactDefer'
      : action === 'undo'
        ? 'impactUndo'
        : label === 'impactRemoved'
          ? 'impactWithdraw'
          : action === 'reject' || action === 'keep'
            ? 'impactNoEdit'
            : change?.after
              ? 'impactSameText'
              : 'impactOff';
  return (
    <Stack gap={2}>
      <Stack gap={0.75}>
        <Typography component="h3" variant="h6">
          {t(heading)}
        </Typography>
        {target && (
          <>
            <Typography variant="body2" color="text.secondary" fontWeight={700}>
              {t('impactBefore')}
            </Typography>
            {target.section === 'safety' && brief.safety && (
              <>
                <Typography lineHeight={1.55}>{t(brief.safety.body)}</Typography>
                <SourceLink {...brief.safety} />
              </>
            )}
            {target.section === 'benefit' && <BenefitText q={q} brief={brief} inspect={inspect} />}
            {target.section === 'additional' && !change?.before && (
              <Typography>{t('impactMissing')}</Typography>
            )}
            {change?.before && (
              <ProposedNote
                q={q}
                addition={{ target, wording: change.before }}
                label="impactEarlier"
                inspect={inspect}
              />
            )}
          </>
        )}
      </Stack>
      {target && change?.after && !same ? (
        <ProposedNote
          q={q}
          addition={{ target, wording: change.after }}
          label={label}
          inspect={inspect}
        />
      ) : (
        <Box sx={{ bgcolor: 'background.default', p: 2, borderRadius: 1.5 }}>
          <Typography color="primary" fontWeight={700} mb={0.5}>
            {t(label)}
          </Typography>
          <Typography>{t(explanation)}</Typography>
        </Box>
      )}
      {brief.guidance && (
        <>
          <Divider />
          <Stack gap={0.5}>
            <Typography variant="body2" color="text.secondary" fontWeight={700}>
              {t('impactGuidance')}
            </Typography>
            <Typography lineHeight={1.5} fontWeight={600}>
              {t(brief.position)}
            </Typography>
            <DocumentLink {...brief.guidance} />
          </Stack>
        </>
      )}
    </Stack>
  );
}

export function BriefPreview(props: PreviewProps) {
  const { q, id, events, evidenceScope, inspect, change, sequence, action } = props;
  const { t } = useCopy();
  const [open, show] = useState(false);
  const [full, setFull] = useState(false);
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const panel = useRef<HTMLDivElement>(null);
  // Keep the section heading in view when space allows. Never scroll the underlying editor.
  useLayoutEffect(() => {
    const root = panel.current;
    if (!full || !root) return;
    const note = Array.from(root.querySelectorAll<HTMLElement>('[data-brief-addition]')).find(
      (el) => el.dataset.briefAddition === id,
    );
    if (!note) return;
    const section = note.closest('[data-brief-section]') ?? note;
    const bounds = note.getBoundingClientRect();
    const start = section.getBoundingClientRect().top;
    const top = bounds.bottom - start + 32 <= root.clientHeight ? start : bounds.top;
    root.scrollTop = top - root.getBoundingClientRect().top - 16;
  }, [full, id]);
  if (!q.brief) return null;
  const close = () => show(false);
  const additions = briefAdditions(
    q,
    events,
    evidenceScope,
    sequence || !change ? undefined : { id, change },
  );
  return (
    <>
      <Button
        variant="outlined"
        sx={{ minHeight: 44 }}
        startIcon={<Visibility />}
        onClick={() => {
          setFull(false);
          show(true);
        }}
      >
        {t('seeImpact')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        fullWidth
        maxWidth="sm"
        fullScreen={phone}
        slotProps={{ paper: { sx: { height: { sm: 'min(960px, calc(100% - 64px))' } } } }}
        aria-labelledby="impact-title"
      >
        <DialogTitle
          component="h2"
          id="impact-title"
          sx={{ px: { xs: 2, sm: 3 }, pt: 1, pb: 0, fontSize: 19 }}
        >
          <Stack
            component="span"
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            {t('seeImpact')}
            <IconButton aria-label={t('close')} sx={{ width: 44, height: 44 }} onClick={close}>
              <Close />
            </IconButton>
          </Stack>
          <Typography component="span" variant="body2" color="text.secondary" display="block">
            {t(q.conditions[0].name)} · {t(q.scope)}
          </Typography>
        </DialogTitle>
        <Tabs
          value={Number(full)}
          onChange={(_, tab) => setFull(tab === 1)}
          variant="fullWidth"
          aria-label={t('seeImpact')}
        >
          {['impactDiff', 'impactFull'].map((key, i) => (
            <Tab
              key={key}
              id={'impact-tab-' + i}
              aria-controls={Number(full) === i ? 'impact-panel-' + i : undefined}
              sx={{ px: 1 }}
              label={t(key)}
            />
          ))}
        </Tabs>
        <DialogContent
          ref={panel}
          key={String(full)}
          dividers
          role="tabpanel"
          tabIndex={0}
          id={'impact-panel-' + Number(full)}
          aria-labelledby={'impact-tab-' + Number(full)}
          sx={{
            px: { xs: full ? 1 : 2, sm: 3 },
            py: 2,
            bgcolor: full ? 'background.default' : 'background.paper',
          }}
        >
          {full ? (
            <Stack gap={1.5}>
              <ClinicalBrief q={q} brief={q.brief} preview={additions} inspect={inspect} />
              {q.brief.guidance && (
                <Button
                  startIcon={<ArrowUpward />}
                  sx={{ minHeight: 44, alignSelf: 'center' }}
                  onClick={() => {
                    if (panel.current) {
                      panel.current.scrollTop = 0;
                      panel.current.focus({ preventScroll: true });
                    }
                  }}
                >
                  {t('backToGuidance')}
                </Button>
              )}
            </Stack>
          ) : (
            <Difference {...props} />
          )}
        </DialogContent>
        <DialogActions
          sx={{ flexDirection: 'column', alignItems: 'stretch', px: 2, py: 1, gap: 0.5 }}
          disableSpacing
        >
          <Typography textAlign="center" variant="caption" color="text.secondary">
            {sequence ? t('impactRecorded', { sequence }) : t('impactUnpublished')} ·{' '}
            {t(sequence ? 'recorded_' + action : action)}
          </Typography>
          <Button startIcon={<ArrowBack />} sx={{ minHeight: 44 }} onClick={close}>
            {t(sequence ? 'backToFork' : 'backDecision')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
