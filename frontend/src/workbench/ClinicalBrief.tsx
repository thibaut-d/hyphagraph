import { useState, type ReactNode } from 'react';
import FolderOpen from '@mui/icons-material/FolderOpenRounded';
import { ReadingSection, TopicDossier } from './TopicDossier';
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import OpenInNew from '@mui/icons-material/OpenInNewRounded';
import ArrowForward from '@mui/icons-material/ArrowForwardRounded';
import { SectionCard, StatusBadge } from '../components/ui';
import { publications, sourceLabel, publishedBenefit } from './evidence';
import { SourceLink } from './ReadingContext';
import { evidenceFor, type Brief, type Question, type Source } from './model';
import type { BriefAddition } from './briefImpact';
import { useCopy } from './useCopy';
import { ReportOverlap } from './ReportOverlap';
import type { GuidanceRelease } from './reappraisal';
import { RevisedGuidance } from './RevisedGuidance';

export function DocumentLink({
  source,
  reference,
  basis,
}: {
  source: Source;
  reference?: string;
  basis?: Source;
}) {
  const { t } = useCopy();
  const pub = source.publication;
  const label =
    reference && pub ? (
      <span>
        {[pub.jurisdiction === 'FR' && t('france'), pub.issuer].filter(Boolean).join(' · ')}
        <Box component="span" display="block" color="text.secondary">
          {[pub.year, reference, 'p. ' + source.page].join(' · ')}
        </Box>
      </span>
    ) : (
      sourceLabel(source, t)
    );
  const citation = (
    <Link
      variant="body2"
      href={source.url}
      hrefLang={source.language}
      target="_blank"
      rel="noopener noreferrer"
      underline="hover"
      sx={{
        display: 'inline-flex',
        gap: 1,
        alignItems: 'center',
        fontWeight: 700,
        minHeight: 44,
        alignSelf: 'start',
      }}
    >
      {label}
      <OpenInNew sx={{ fontSize: 16 }} />
    </Link>
  );
  if (!basis) return citation;
  if (!basis.url || !basis.locator || basis.id !== source.id)
    throw new Error('Unbound guideline basis for ' + source.id);
  return (
    <Stack gap={0.25}>
      {citation}
      <SourceLink citation={basis.locator} url={basis.url} />
    </Stack>
  );
}

// These examples describe reductions on lower-is-better pain scales. Never
// silently reverse a changed estimate or transfer the wording to another unit.
function roundedReduction(q: Question, id: string) {
  const e = evidenceFor(q, id).estimate;
  if (!e || e.unit !== 'points100' || e.outcome !== 'intensity' || e.value >= 0)
    throw new Error('Review the clinical wording for ' + id);
  return Math.round(-e.value);
}

type BriefProps = { q: Question; brief: Brief; inspect: (id: string) => void };

export function BenefitText({
  q,
  brief,
  inspect,
  wording,
  clarification,
  estimateNote,
}: BriefProps & { wording?: string; clarification?: string; estimateNote?: ReactNode }) {
  const { finding, benefit, limit, takeaway } = publishedBenefit(q, brief, useCopy());

  return (
    <>
      {(wording || takeaway) && (
        <Typography fontWeight={700} lineHeight={1.5}>
          {wording ?? takeaway}
        </Typography>
      )}
      {estimateNote}
      <Typography lineHeight={1.55}>{benefit}</Typography>
      <Typography lineHeight={1.55}>{limit}</Typography>
      {clarification && <Typography lineHeight={1.55}>{clarification}</Typography>}
      <Button
        size="small"
        sx={{ alignSelf: 'start', minHeight: 44, px: 0 }}
        onClick={() => inspect(finding.id)}
        endIcon={<ArrowForward />}
      >
        {finding.source.publication!.issuer.split(' · ')[0]} ({finding.source.publication!.year})
      </Button>
    </>
  );
}

export function ProposedNote({
  q,
  addition,
  inspect,
  label = 'impactAdded',
}: {
  q: Question;
  addition: BriefAddition;
  inspect: (id: string) => void;
  label?: string;
}) {
  const { t } = useCopy();
  const { target, wording, sequence } = addition;
  const citation = (id: string) => {
    const source = q.branches.find((b) => b.id === id);
    if (!source) throw new Error('Unbound brief citation ' + id);
    return (
      <Button
        onClick={() => inspect(id)}
        endIcon={<ArrowForward />}
        size="small"
        sx={{ alignSelf: 'start', minHeight: 44, px: 0, textAlign: 'left' }}
      >
        {t(source.term.name)} · {id}
      </Button>
    );
  };
  return (
    <Stack
      data-brief-addition={target.id}
      gap={0.5}
      sx={{
        px: 2,
        pt: 1.75,
        pb: 0.75,
        borderLeft: 3,
        borderColor: 'primary.main',
        borderRadius: 1.5,
        bgcolor: 'background.default',
        overflowWrap: 'anywhere',
      }}
    >
      <Typography variant="body2" fontWeight={700} color="primary">
        {t(label)}
        {sequence && ' · H1.' + sequence}
      </Typography>
      <Typography lineHeight={1.55} lang={wording.lang}>
        {wording.text}
      </Typography>
      {target.qualifier && <Typography lineHeight={1.55}>{t(target.qualifier)}</Typography>}
      {citation(target.id)}
      {target.context && (
        <>
          <Typography lineHeight={1.55}>{t(target.context.note)}</Typography>
          {citation(target.context.id)}
        </>
      )}
    </Stack>
  );
}

export function ClinicalBrief({
  q,
  brief,
  analyse,
  inspect,
  navigate,
  preview,
  release,
}: BriefProps &
  (
    | { preview: BriefAddition[]; analyse?: never; navigate?: never; release?: never }
    | {
        preview?: undefined;
        analyse: () => void;
        navigate: (key: string) => void;
        release?: GuidanceRelease;
      }
  )) {
  const { t, lang } = useCopy();
  const papers = publications(q);
  const values = brief.reductionId ? { points: roundedReduction(q, brief.reductionId) } : undefined;
  const related = brief.related;
  const [dossierOpen, setDossierOpen] = useState(false);
  const dossier = !preview && !release ? q.dossier : undefined;
  const finding = brief.benefitId ? evidenceFor(q, brief.benefitId) : undefined;
  if (finding && brief.guidance) {
    const showSource = !release && !preview && !!brief.guidance.entryLabel;
    const additions = (section: BriefAddition['target']['section']) =>
      preview
        ?.filter((a) => a.target.section === section)
        .map((a) => (
          <Stack
            gap={1}
            key={a.target.id}
            data-brief-section={section === 'additional' ? section : undefined}
          >
            {section === 'additional' && (
              <>
                <Divider />
                <Typography variant="h6" component="h2">
                  {t(evidenceFor(q, a.target.id).estimate!.outcome)}
                </Typography>
              </>
            )}
            <ProposedNote q={q} addition={a} inspect={inspect} />
          </Stack>
        ));
    return (
      <SectionCard>
        <Stack gap={2} maxWidth="74ch">
          <Stack
            direction="row"
            flexWrap="wrap"
            alignItems="center"
            justifyContent="space-between"
            gap={dossier ? 0.25 : 0.75}
          >
            {dossier ? (
              <Button
                size="small"
                startIcon={<FolderOpen />}
                aria-haspopup="dialog"
                aria-label={t(q.scope) + ' · ' + t(dossier.shortcut)}
                onClick={() => setDossierOpen(true)}
                sx={{
                  px: 0,
                  minHeight: 44,
                  my: -1,
                  fontSize: { xs: 13, sm: 14 },
                  '& .MuiButton-startIcon': { ml: 0, mr: 0.5 },
                }}
              >
                {t(q.scope)}
              </Button>
            ) : (
              <Typography
                variant="body2"
                color="primary"
                fontWeight={700}
                fontSize={{ xs: 13, sm: 14 }}
              >
                {t(q.scope)}
              </Typography>
            )}
            {release ? (
              <StatusBadge tone="info" label={t('pcEdition', { n: release.number })} />
            ) : (
              <StatusBadge tone="warning" label={t(showSource ? 'homeNoCard' : 'draft')} />
            )}
          </Stack>
          {release && (
            <>
              <RevisedGuidance release={release} />
              <Divider />
            </>
          )}
          <Stack gap={1.25}>
            {(release || showSource) && (
              <Typography variant="h6" component="h2">
                {t('pcAuthority')}
              </Typography>
            )}
            <Typography
              component={release || showSource ? 'p' : 'h2'}
              fontSize={release ? 16 : { xs: 19, sm: 22 }}
              lineHeight={1.4}
              fontWeight={700}
            >
              {showSource && brief.guidance.source.language === lang
                ? '« ' + brief.guidance.source.excerpt + ' »'
                : t(brief.position)}
            </Typography>
            <DocumentLink {...brief.guidance} />
            <Typography lineHeight={1.55}>{t(brief.scope)}</Typography>
            {showSource && brief.guidance.otherPosition && (
              <ReadingSection reading={brief.guidance.otherPosition} inline />
            )}
          </Stack>
          <Divider />
          <Stack gap={1.25} data-brief-section="benefit">
            {showSource && <StatusBadge tone="warning" label={t('homePracticeDraft')} />}
            <Typography variant="h6" component="h2">
              {t('benefitHeading')}
            </Typography>
            <BenefitText q={q} brief={brief} inspect={inspect} />
            {!preview && <ReportOverlap q={q} practitioner />}
            {additions('benefit')}
          </Stack>
          {brief.safety && (
            <>
              <Divider />
              <Stack gap={1} data-brief-section="safety">
                <Typography variant="h6" component="h2">
                  {t('safetyHeading')}
                </Typography>
                <Typography lineHeight={1.55}>{t(brief.safety.body)}</Typography>
                <SourceLink {...brief.safety} />
                {additions('safety')}
              </Stack>
            </>
          )}
          {additions('additional')}
          {related && (
            <Stack gap={0.5}>
              <Typography variant="h6" component="h2">
                {t(dossier ? 'topicNext' : 'alternativeHeading')}
              </Typography>
              <Typography lineHeight={1.55}>{t(related.position)}</Typography>
              {navigate && (
                <Button
                  sx={{ alignSelf: 'start', minHeight: 44, px: 0 }}
                  endIcon={<ArrowForward />}
                  onClick={() => navigate(related.key)}
                >
                  {t(related.label)}
                </Button>
              )}
            </Stack>
          )}
          {dossier && (
            <Stack gap={1.5}>
              <Typography lineHeight={1.55}>{t(dossier.introduction)}</Typography>
              <Button
                variant="contained"
                endIcon={<ArrowForward />}
                aria-haspopup="dialog"
                onClick={() => setDossierOpen(true)}
                sx={{ minHeight: 46, alignSelf: { sm: 'start' } }}
              >
                {t(dossier.open)}
              </Button>
              {dossierOpen && (
                <TopicDossier dossier={dossier} close={() => setDossierOpen(false)} />
              )}
            </Stack>
          )}
          <Divider />
          <Stack gap={1}>
            <Typography variant="body2" color="text.secondary">
              {t(release ? 'pcSession' : 'briefDraft')} ·{' '}
              {t('reviewCount', { count: papers.length })}
            </Typography>
            {analyse && (
              <Button
                variant="outlined"
                sx={{ minHeight: 44, alignSelf: 'start' }}
                onClick={analyse}
                endIcon={<ArrowForward />}
              >
                {t('analysisAction')}
              </Button>
            )}
          </Stack>
        </Stack>
      </SectionCard>
    );
  }
  return (
    <SectionCard>
      <Stack gap={2.5}>
        <Stack
          gap={0.75}
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ md: 'center' }}
        >
          <StatusBadge tone="warning" label={t('briefDraft')} />
          {brief.guidance ? (
            <DocumentLink {...brief.guidance} />
          ) : (
            <DocumentLink source={papers[0]} />
          )}
        </Stack>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))' },
            gap: { xs: 3, md: 5 },
          }}
        >
          <Stack gap={1.25} maxWidth="62ch">
            <Typography variant="h6" component="h2">
              {t('positionHeading')}
            </Typography>
            <Typography fontSize={18} lineHeight={1.5} fontWeight={700}>
              {t(brief.position)}
            </Typography>
            <Typography lineHeight={1.65}>{t(brief.scope)}</Typography>
            {brief.detail && (
              <Box
                component="details"
                sx={{
                  '& summary': {
                    cursor: 'pointer',
                    color: 'primary.main',
                    fontWeight: 700,
                    py: 1.25,
                    textWrap: 'balance',
                  },
                }}
              >
                <summary>{t(brief.detail.title)}</summary>
                <Typography lineHeight={1.65}>{t(brief.detail.body)}</Typography>
                <SourceLink citation={brief.detail.citation} url={brief.detail.url} />
              </Box>
            )}
          </Stack>
          <Stack gap={1.25} maxWidth="62ch">
            <Typography variant="h6" component="h2">
              {t('benefitHeading')}
            </Typography>
            <Typography fontSize={18} lineHeight={1.5} fontWeight={700}>
              {t(brief.benefit, values)}
            </Typography>
            <Typography lineHeight={1.65}>{t(brief.limit, values)}</Typography>
            {brief.guidance && brief.reductionId && (
              <DocumentLink source={evidenceFor(q, brief.reductionId).source} />
            )}
          </Stack>
        </Box>
        {related && navigate && (
          <Button
            sx={{ alignSelf: 'start', minHeight: 44 }}
            endIcon={<ArrowForward />}
            onClick={() => navigate(related.key)}
          >
            {t(related.label)}
          </Button>
        )}
        <Divider />
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          gap={1.5}
        >
          <Typography variant="body2" color="text.secondary">
            {t(papers.length === 2 ? 'researchPair' : 'metaAnalysis')} · {t('analysisNote')}
          </Typography>
          {analyse && (
            <Button
              variant="outlined"
              sx={{ minHeight: 44 }}
              onClick={analyse}
              endIcon={<ArrowForward />}
            >
              {t('analysisAction')}
            </Button>
          )}
        </Stack>
      </Stack>
    </SectionCard>
  );
}

export function BriefChecks({
  q,
  inspect,
  brief,
  checked,
  next,
  toggle,
}: BriefProps & {
  checked: string[];
  next?: string;
  toggle: (key: string) => void;
}) {
  const { t } = useCopy();
  const guidance = brief.guidance;
  const [showText, setShowText] = useState(false);
  return (
    <Stack gap={1.5} sx={{ maxWidth: '78ch' }}>
      <Typography fontWeight={700} aria-live="polite">
        {t('checkBrief')} · {checked.length}/{brief.checks.length}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('checkScratch')}
      </Typography>
      {guidance && (
        <Box sx={{ borderLeft: 3, borderColor: 'divider', pl: 2 }}>
          <Typography lang={guidance.source.language}>“{guidance.source.excerpt}”</Typography>
          <DocumentLink {...guidance} />
          <Typography variant="body2">{t('separateGuidance')}</Typography>
        </Box>
      )}
      {guidance && brief.benefitId && (
        <Stack gap={1}>
          <Button
            variant="outlined"
            sx={{ alignSelf: 'start', minHeight: 44 }}
            aria-expanded={showText}
            onClick={() => setShowText(!showText)}
          >
            {t(showText ? 'tcHide' : 'checkCardText')}
          </Button>
          {showText && (
            <Stack gap={1} sx={{ pl: 1.5, borderLeft: 3, borderColor: 'divider' }}>
              <Typography fontWeight={700}>{t('homePracticeDraft')}</Typography>
              <Typography>{t(brief.scope)}</Typography>
              <BenefitText q={q} brief={brief} inspect={inspect} />
            </Stack>
          )}
        </Stack>
      )}
      {brief.checks.map((key) => (
        <FormControlLabel
          key={key}
          control={
            <Checkbox
              autoFocus={key === next}
              checked={checked.includes(key)}
              onChange={() => toggle(key)}
            />
          }
          label={t(key)}
        />
      ))}
    </Stack>
  );
}
