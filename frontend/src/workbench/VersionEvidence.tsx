import { Box, Button, Divider, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import Next from '@mui/icons-material/ArrowForwardRounded';
import { StatusBadge } from '../components/ui';
import { DocumentLink } from './ClinicalBrief';
import { format } from './evidence';
import { editionDate, versionState, type VersionBook } from './cardVersions';
import { useCopy } from './useCopy';
import { jinArticle } from './reassessment';

export function EditionReader({
  book,
  archive = false,
  inspect,
}: {
  book: VersionBook;
  archive?: boolean;
  inspect: () => void;
}) {
  const { t, lang } = useCopy();
  const { current, active, last } = versionState(book);
  const edition = archive ? book.baseline : current;
  const [guidance, , estimate] = book.items;
  const date = editionDate(active && !archive ? last!.at : book.validated, lang);
  const paper = edition.addition && book.revision?.paper;
  const measuredBenefit = (
    <Stack gap={1.1}>
      {estimate.fixed.map((line) => (
        <Typography lineHeight={1.5} key={line}>
          {line}
        </Typography>
      ))}
      <Button sx={{ alignSelf: 'start', px: 0 }} onClick={inspect} endIcon={<Next />}>
        {estimate.citation}
      </Button>
    </Stack>
  );
  return (
    <Stack gap={2} data-edition={edition.number}>
      <Stack gap={0.45}>
        <StatusBadge
          tone={archive ? 'pending' : 'success'}
          label={t(archive ? 'cvArchive' : 'cvValid', { n: edition.number, date })}
        />
        <Typography variant="body2" color="text.secondary">
          {t('cgCountry')}
        </Typography>
      </Stack>
      <Stack gap={1.1}>
        <Typography component="h3" color="primary" fontWeight={700}>
          {t('cgPosition')}
        </Typography>
        <Typography fontSize={18} lineHeight={1.4} fontWeight={700}>
          {guidance.fixed[0]}
        </Typography>
        <Typography lineHeight={1.45}>{guidance.wording}</Typography>
        <DocumentLink {...book.study.brief.guidance!} />
      </Stack>
      <Divider />
      <Stack gap={1.1}>
        <Typography component="h3" color="primary" fontWeight={700}>
          {t('benefitHeading')}
        </Typography>
        <Typography lineHeight={1.45} fontWeight={700}>
          {edition.effect}
        </Typography>
        {paper && (
          <>
            <Typography lineHeight={1.5}>{edition.addition}</Typography>
            <Link
              href={paper.source.url}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                minHeight: 44,
                fontWeight: 700,
              }}
            >
              {paper.source.citation}
              <Open fontSize="small" />
            </Link>
            <Divider />
          </>
        )}
        {paper ? (
          <Box
            component="details"
            sx={{
              '& summary': {
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 700,
                color: 'primary.main',
                minHeight: 44,
                py: 1.1,
              },
            }}
          >
            <summary>{t('cvMagnitude')}</summary>
            {measuredBenefit}
          </Box>
        ) : (
          measuredBenefit
        )}
      </Stack>
    </Stack>
  );
}

export function NewEvidence({
  book,
  includeFatigue = false,
}: {
  book: VersionBook;
  includeFatigue?: boolean;
}) {
  const { t, lang } = useCopy();
  const { paper } = book.revision!;
  const { source } = paper;
  return (
    <Stack gap={1.7}>
      <Stack gap={0.55}>
        <Typography component="h3" fontWeight={700} fontSize={19}>
          {source.citation}
        </Typography>
        <Typography lang="en" lineHeight={1.4}>
          {source.publication!.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {source.publication!.issuer} · {editionDate(paper.published, lang)}
        </Typography>
      </Stack>
      {includeFatigue && (
        <Stack gap={0.7}>
          <Typography fontWeight={700}>
            {t('fatigueLevel')} · {t('ciOverall')}
          </Typography>
          <Typography lineHeight={1.45}>{t(paper.fatigue.summary)}</Typography>
          <Typography variant="body2">{t(paper.fatigue.subgroup)}</Typography>
          <Link
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            sx={{
              display: 'inline-flex',
              gap: 0.75,
              alignItems: 'center',
              minHeight: 44,
              fontWeight: 700,
            }}
          >
            {t('ciFatigueSource')}
            <Open fontSize="small" />
          </Link>
          <Typography>{t('rpFatigue')}</Typography>
          <Link
            href={jinArticle}
            target="_blank"
            rel="noopener noreferrer"
            sx={{
              display: 'inline-flex',
              gap: 0.75,
              alignItems: 'center',
              minHeight: 44,
              fontWeight: 700,
            }}
          >
            {t('rpFull')} · Fig. 4A / 4B
            <Open fontSize="small" />
          </Link>
          <Divider />
        </Stack>
      )}
      <Stack gap={0.8}>
        <Typography fontWeight={700}>{t('cvShort')}</Typography>
        <Typography variant="body2">{t('cvUnits')}</Typography>
        <Typography color="primary" fontSize={19} fontWeight={700}>
          {format(paper.value, lang)}{' '}
          <Typography component="span" color="text.primary" fontSize={15}>
            {t('cvCI')} [{format(paper.lower, lang)} {t('cvTo')} {format(paper.upper, lang)}]
          </Typography>
        </Typography>
        <Typography variant="body2">{t('cvHet', { i: format(paper.i2, lang) })}</Typography>
      </Stack>
      <Stack gap={0.8} sx={{ p: 1.75, bgcolor: 'background.default', borderRadius: 2 }}>
        <Typography color="primary" fontWeight={700} variant="body2">
          {t('cvExcerpts')}
        </Typography>
        {[paper.methods, source.excerpt].map((text) => (
          <Box
            key={text}
            component="blockquote"
            lang="en"
            sx={{
              m: 0,
              pl: 1.5,
              borderLeft: 2,
              borderColor: 'primary.main',
              fontSize: 15,
              lineHeight: 1.45,
            }}
          >
            “{text}…”
          </Box>
        ))}
      </Stack>
      <Typography lineHeight={1.45}>{t('cvNoMerge')}</Typography>
      <Link
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        sx={{ display: 'flex', gap: 1, alignItems: 'center', minHeight: 44, fontWeight: 700 }}
      >
        {t('cvOriginal')} <Open fontSize="small" />
      </Link>
      <Link
        variant="body2"
        href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12927717/"
        target="_blank"
        rel="noopener noreferrer"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 44 }}
      >
        {t('cvLetter')}
        <Open fontSize="small" />
      </Link>
    </Stack>
  );
}

export function Changes({ book, inspect }: { book: VersionBook; inspect: () => void }) {
  const { t } = useCopy();
  const { edition, paper } = book.revision!;
  return (
    <Stack gap={1.8}>
      <Typography component="h3" fontWeight={700} fontSize={19}>
        {t('cvCompareTitle')}
      </Typography>
      <Stack gap={0.7}>
        <Typography fontWeight={700} color="text.secondary" variant="body2">
          {t('cvKept')}
        </Typography>
        <Typography fontWeight={700} lineHeight={1.45}>
          {book.baseline.effect}
        </Typography>
      </Stack>
      <Stack
        gap={0.85}
        sx={{
          borderLeft: 3,
          borderColor: 'primary.main',
          bgcolor: 'background.default',
          py: 1.55,
          px: 1.75,
          borderRadius: 1,
        }}
      >
        <Typography color="primary" variant="body2" fontWeight={700}>
          {t('cvAdded')}
        </Typography>
        <Typography lineHeight={1.5}>{edition.addition}</Typography>
        <Button
          endIcon={<Next />}
          sx={{ alignSelf: 'start', px: 0, textAlign: 'left' }}
          onClick={inspect}
        >
          {t('cvEvidence')} · {paper.source.citation}
        </Button>
      </Stack>
      <Divider />
      <Typography fontWeight={700}>{t('cvUnchanged')}</Typography>
      <Typography lineHeight={1.45}>
        {t('cvStill', { amount: format(-book.study.overview.estimate!.value, book.lang) })}
      </Typography>
    </Stack>
  );
}
