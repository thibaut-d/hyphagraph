import { Box, Button, Divider, Stack, Typography, alpha } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import { StatusBadge } from '../components/ui';
import type { Background, Question } from './model';
import { SourceBanner } from './Provenance';
import { ReadingContext } from './ReadingContext';
import { useCopy } from './useCopy';

interface PathwayLeadProps {
  q: Question;
  background: Background;
  path: boolean;
  contextFirst?: boolean;
  inspect: (id: string) => void;
}

export function PathwayLead({ q, background, path, inspect, contextFirst }: PathwayLeadProps) {
  const { t } = useCopy();
  const root = q.assertions[0];
  const { source } = root;
  const inspectAction = (
    <Button
      startIcon={<Article />}
      onClick={() => inspect(root.id)}
      sx={{ alignSelf: 'start', minHeight: 44 }}
    >
      {t('readSource')} · {root.id}
    </Button>
  );
  return (
    <Stack gap={2} maxWidth="74ch">
      {contextFirst && (
        <>
          <ReadingContext q={q} />
          <Divider />
        </>
      )}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={0.5}
        flexWrap="wrap"
      >
        <Typography variant="body2" color="primary" fontWeight={700} fontSize={{ xs: 13, sm: 14 }}>
          {t(q.scope)} · {t('internalId', { id: root.id })}
        </Typography>
        <StatusBadge tone={root.review === 'draft' ? 'warning' : 'info'} label={t(root.review)} />
      </Stack>
      {path ? (
        <Stack gap={1.5}>
          <Typography component="h2" variant="h6">
            {t('reasoningTitle')}
          </Typography>
          <Box
            component="dl"
            sx={{
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              alignItems: 'baseline',
              gap: 1.5,
              m: 0,
            }}
          >
            {q.conditions.map((condition, index) => (
              <Box
                key={condition.name}
                sx={{
                  gridColumn: '1 / -1',
                  display: 'grid',
                  gridTemplateColumns: 'subgrid',
                  alignItems: 'baseline',
                }}
              >
                <Typography component="dt" variant="overline" color="primary">
                  {t(index === 0 ? 'reasoningIf' : q.operator)}
                </Typography>
                <Typography component="dd" sx={{ m: 0, lineHeight: 1.45 }}>
                  {t(condition.name)}
                </Typography>
              </Box>
            ))}
            <Box
              sx={{
                gridColumn: '1 / -1',
                display: 'grid',
                gridTemplateColumns: 'subgrid',
                alignItems: 'baseline',
                bgcolor: (theme) =>
                  alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.06),
                py: 1.25,
                px: 1.25,
                mx: -1.25,
                borderRadius: 1,
              }}
            >
              <Typography component="dt" variant="overline" color="primary">
                {t('reasoningThen')}
              </Typography>
              <Typography component="dd" sx={{ m: 0, fontWeight: 700, lineHeight: 1.45 }}>
                {t(background.conclusion)}
              </Typography>
            </Box>
          </Box>
        </Stack>
      ) : (
        <Typography component="p" fontWeight={700} fontSize={{ xs: 19, sm: 22 }} lineHeight={1.4}>
          {t(q.summary)}
        </Typography>
      )}
      <Stack gap={1}>
        <SourceBanner q={q} compact />
        {path && (
          <Typography
            component="blockquote"
            lang={source.language}
            cite={source.url}
            sx={{ m: 0, pl: 1.5, borderLeft: 3, borderColor: 'primary.main', lineHeight: 1.5 }}
          >
            « {source.excerpt}… »
          </Typography>
        )}
        {path && inspectAction}
      </Stack>
      <Divider />
      <Stack gap={1.25}>
        <Typography variant="h6" component="h2">
          {t(background.caseTitle)}
        </Typography>
        <Typography lineHeight={1.55}>{t(background.caseDescription)}</Typography>
        {!path && <Typography lineHeight={1.55}>{t(background.treatmentContext)}</Typography>}
        <Typography variant="body2" color="text.secondary" lineHeight={1.55}>
          {t(background.qualification)}
        </Typography>
        {!path && inspectAction}
      </Stack>
      {!contextFirst && (
        <>
          <Divider />
          <ReadingContext q={q} compact />
        </>
      )}
    </Stack>
  );
}
