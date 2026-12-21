import { useId, useState } from 'react';
import { Box, ButtonBase, Divider, Link, Stack, Typography } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMoreRounded';
import OpenInNew from '@mui/icons-material/OpenInNewRounded';
import MenuBook from '@mui/icons-material/MenuBookRounded';
import type { Question, Source } from './model';
import { publications, sourceLabel } from './evidence';
import { useCopy } from './useCopy';

export function Citation({ source, compact = false }: { source: Source; compact?: boolean }) {
  const { t } = useCopy();
  if (!source.publication) return <Typography variant="body2">{source.citation}</Typography>;
  return (
    <Stack gap={0.5}>
      {!compact && <Typography fontWeight={700}>{sourceLabel(source, t)}</Typography>}
      <Typography lang={source.language} sx={{ fontStyle: 'italic' }}>
        {source.publication.title}
      </Typography>
      {!compact && (
        <Typography variant="body2" color="text.secondary">
          {t(source.language === 'fr' ? 'originFr' : 'originEn')} ·{' '}
          {source.locator ? t(source.locator) : source.page ? 'p. ' + source.page : source.id}
        </Typography>
      )}
    </Stack>
  );
}

export function SourceBanner({ q, compact = false }: { q: Question; compact?: boolean }) {
  const { t } = useCopy();
  const id = useId();
  const [open, toggle] = useState(false);
  const papers = publications(q);
  const pub = papers[0]?.publication;
  if (!pub) return null;
  const national = pub.jurisdiction === 'FR';
  const multiple = papers.length > 1;
  const inline = compact && !multiple;
  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        borderRadius: inline ? 0 : 1.75,
        mb: inline ? 0 : 1.5,
        overflow: 'hidden',
      }}
    >
      <ButtonBase
        aria-expanded={open}
        aria-controls={id}
        onClick={() => toggle(!open)}
        sx={{
          px: inline ? 0 : { xs: 1.75, sm: 2.5 },
          py: inline ? 0.5 : 1.5,
          width: '100%',
          gap: inline ? 0.5 : 1.5,
          textAlign: 'left',
          '&.Mui-focusVisible': {
            outline: '2px solid',
            outlineOffset: -3,
            outlineColor: 'primary.main',
          },
        }}
      >
        <MenuBook color="primary" sx={{ display: { xs: 'none', sm: 'block' } }} />
        {inline ? (
          <Stack component="span" flex={1} gap={0.25}>
            <Typography component="span" variant="body2" fontWeight={700} color="primary">
              {national && t('france') + ' · '}
              {pub.issuer}
            </Typography>
            <Typography component="span" variant="body2" color="text.secondary">
              {t(pub.type)} · {pub.year}
              {papers[0].page && ' · p. ' + papers[0].page} · {t('oneDoc')}
            </Typography>
          </Stack>
        ) : (
          <Stack component="span" flex={1} gap={0.5}>
            <Typography component="span" variant="body2" fontWeight={700} color="primary">
              {national && t('france') + ' · '}
              {multiple
                ? t('reviewCount', { count: papers.length })
                : t(pub.type) + ' · ' + pub.year}
            </Typography>
            <Typography
              component="span"
              fontWeight={700}
              sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.75 }}
            >
              {multiple
                ? papers.map((s) => (
                    <span key={s.id}>
                      {s.publication!.issuer.split(' · ')[0]} ({s.publication!.year})
                    </span>
                  ))
                : pub.issuer}
            </Typography>
            {!multiple && (
              <Typography component="span" variant="body2" color="text.secondary">
                {t('oneDoc')} · {t(papers[0].language === 'fr' ? 'originFr' : 'originEn')}
              </Typography>
            )}
          </Stack>
        )}
        <Typography component="span" variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }}>
          {t('origin')}
        </Typography>
        <ExpandMore color="primary" sx={{ transform: open ? 'rotate(180deg)' : undefined }} />
      </ButtonBase>
      <Box id={id} hidden={!open}>
        <Stack
          gap={2}
          sx={{ px: inline ? 0 : { xs: 1.75, sm: 2.5 }, pt: inline ? 1 : 0, pb: 1.5 }}
          divider={<Divider />}
        >
          <Typography>
            {t(national ? 'nationalScope' : multiple ? 'researchScope' : 'researchSingle')}
          </Typography>
          {papers.map((s) => (
            <Box key={s.id}>
              <Citation source={s} compact={!multiple} />
              {inline && (
                <Typography variant="body2">
                  {t(s.language === 'fr' ? 'originFr' : 'originEn')}
                </Typography>
              )}
              <Link
                href={multiple ? s.url?.split('#')[0] : s.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{ minHeight: 44, display: 'inline-flex', gap: 1, alignItems: 'center' }}
              >
                {t('openPaper')}
                <OpenInNew fontSize="small" />
              </Link>
            </Box>
          ))}
        </Stack>
      </Box>
    </Box>
  );
}
