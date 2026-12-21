import {
  Box,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import Launch from '@mui/icons-material/OpenInNewRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import { type ManualPassage, usableUrl } from './manual';
import type { Source } from './model';
import { useCopy } from './useCopy';

function useReference() {
  const { t } = useCopy();
  return (s: Source, group = false) => {
    const publisher = [
      s.publication?.jurisdiction === 'FR' && t('france'),
      s.publication?.authors,
      s.publication?.issuer,
    ]
      .filter(Boolean)
      .join(' · ');
    if (group) return [publisher, s.publication?.year].join(' · ');
    const locator = s.locator ? t(s.locator) : 'p. ' + s.page;
    return (
      <>
        {publisher}
        <Box component="span" sx={{ display: 'block', fontWeight: 500, color: 'text.secondary' }}>
          {s.publication?.year} · {locator} · {t(s.language === 'fr' ? 'originFr' : 'originEn')}
        </Box>
      </>
    );
  };
}

export function PassageCard({
  passage,
  compact = false,
  showTitle = true,
}: {
  passage: ManualPassage;
  compact?: boolean;
  showTitle?: boolean;
}) {
  const { t } = useCopy();
  const reference = useReference();
  const original = passage.origin === 'library' ? passage.source : undefined;
  const title =
    passage.origin === 'library'
      ? reference(passage.source)
      : [passage.reference, passage.locator].join(' · ');
  const document = passage.origin === 'library' ? passage.source : passage;
  return (
    <Stack gap={0.75} sx={{ overflowWrap: 'anywhere' }}>
      <Stack direction="row" gap={1} alignItems="center">
        <Article color="primary" fontSize="small" />
        <Typography variant="body2" fontWeight={700}>
          {title}
        </Typography>
      </Stack>
      {!compact && showTitle && original && (
        <Typography variant="body2" color="text.secondary" lang={original.language}>
          {original.publication!.title}
        </Typography>
      )}
      {!original && (
        <Typography variant="body2" color="text.secondary">
          {t('authorPasted')}
        </Typography>
      )}
      <Typography
        component="blockquote"
        lang={original?.language}
        sx={{
          my: 0.25,
          mx: 0,
          pl: 1.75,
          py: 0.5,
          borderLeft: 3,
          borderColor: 'primary.main',
          fontSize: compact ? 14 : 16,
          lineHeight: 1.55,
          whiteSpace: 'pre-line',
        }}
      >
        {original?.methodsExcerpt && (
          <Box component="span" sx={{ display: 'block', mb: 0.75 }}>
            «&nbsp;{original.methodsExcerpt}&nbsp;»
          </Box>
        )}
        «&nbsp;{document.excerpt}&nbsp;»
      </Typography>
      {original?.columns && <Typography variant="body2">{t(original.columns)}</Typography>}
      {!compact && document.url?.trim() && usableUrl(document.url) && (
        <Link
          href={document.url.trim()}
          target="_blank"
          rel="noopener noreferrer"
          sx={{
            minHeight: 44,
            display: 'inline-flex',
            gap: 1,
            alignItems: 'center',
            alignSelf: 'start',
            fontWeight: 700,
            fontSize: 15,
          }}
        >
          {t('openDocument')} <Launch fontSize="small" />
        </Link>
      )}
    </Stack>
  );
}

export function PassageEditor({
  sources,
  passage,
  change,
}: {
  sources: Source[];
  passage?: ManualPassage;
  change: (p: ManualPassage) => void;
}) {
  const { t } = useCopy();
  const reference = useReference();
  const custom = passage?.origin === 'author';
  const badUrl = custom && !!passage.url.trim() && !usableUrl(passage.url);
  const documents = sources.filter((s, i) => sources.findIndex((first) => first.id === s.id) === i);
  const excerpts =
    passage?.origin === 'library' ? sources.filter((s) => s.id === passage.source.id) : [];
  return (
    <Stack gap={2.25}>
      <TextField
        select
        fullWidth
        label={t('authorReference')}
        value={custom ? 'custom' : (passage?.source.id ?? '')}
        onChange={(event) => {
          const id = event.target.value;
          if (id === 'custom')
            change({ origin: 'author', reference: '', locator: '', excerpt: '', url: '' });
          else change({ origin: 'library', source: sources.find((s) => s.id === id)! });
        }}
        sx={{ '& .MuiSelect-select': { whiteSpace: 'normal', height: 'auto' } }}
        slotProps={{
          select: {
            renderValue: (value) => {
              if (value === 'custom') return t('authorOwn');
              const s = sources.find((item) => item.id === value)!;
              return (
                <Box lang={s.language} sx={{ whiteSpace: 'normal', pr: 1, lineHeight: 1.4 }}>
                  {s.publication!.title}
                </Box>
              );
            },
          },
        }}
      >
        {documents.map((s) => (
          <MenuItem key={s.id} value={s.id} sx={{ py: 1.5, whiteSpace: 'normal' }}>
            <Box>
              <Typography fontWeight={700} variant="body2">
                {reference(
                  s,
                  sources.some((item) => item !== s && item.id === s.id),
                )}
              </Typography>
              <Typography variant="body2" lang={s.language} color="text.secondary">
                {s.publication!.title}
              </Typography>
            </Box>
          </MenuItem>
        ))}
        <MenuItem value="custom" sx={{ minHeight: 48, color: 'primary.main', fontWeight: 700 }}>
          {t('authorOwn')}
        </MenuItem>
      </TextField>
      {!passage ? (
        <Typography color="text.secondary">{t('authorPickHelp')}</Typography>
      ) : custom ? (
        <>
          <TextField
            required
            label={t('authorCitation')}
            value={passage.reference}
            multiline
            maxRows={4}
            onChange={(event) => change({ ...passage, reference: event.target.value })}
          />
          <TextField
            required
            label={t('authorLocator')}
            value={passage.locator}
            onChange={(event) => change({ ...passage, locator: event.target.value })}
          />
          <TextField
            required
            label={t('authorQuote')}
            value={passage.excerpt}
            multiline
            minRows={3}
            maxRows={8}
            onChange={(event) => change({ ...passage, excerpt: event.target.value })}
          />
          <TextField
            label={t('authorUrl')}
            value={passage.url}
            error={badUrl}
            helperText={badUrl ? t('authorUrlBad') : t('authorPasted')}
            onChange={(event) => change({ ...passage, url: event.target.value })}
          />
        </>
      ) : (
        <>
          {excerpts.length > 1 && (
            <ToggleButtonGroup
              exclusive
              fullWidth
              aria-label={t('authorQuote')}
              value={passage.source.passageId}
              onChange={(_, key) => {
                if (key)
                  change({ origin: 'library', source: excerpts.find((s) => s.passageId === key)! });
              }}
              sx={{
                '& .MuiToggleButton-root': {
                  minHeight: 44,
                  fontWeight: 700,
                  fontSize: 14,
                  px: 1,
                  textTransform: 'none',
                },
                '& .Mui-selected': {
                  color: 'primary.main',
                  borderColor: 'primary.main',
                  bgcolor: 'action.selected',
                },
              }}
            >
              {excerpts.map((s) => (
                <ToggleButton key={s.passageId} value={s.passageId!}>
                  {t(s.locator!)}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
          <PassageCard passage={passage} showTitle={false} />
          {passage.source.glossary && (
            <Stack gap={1.25} sx={{ bgcolor: 'background.default', p: 2, borderRadius: 2 }}>
              {passage.source.glossary.entries.map((entry) => (
                <Typography key={entry.role} variant="body2">
                  <strong>{t(entry.role)}</strong> · {t(entry.name)}
                </Typography>
              ))}
              <Link
                href={passage.source.glossary.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  display: 'inline-flex',
                  gap: 1,
                  minHeight: 44,
                  alignItems: 'center',
                  fontWeight: 700,
                  fontSize: 14,
                  alignSelf: 'start',
                }}
              >
                {t(passage.source.glossary.locator)} <Launch fontSize="small" />
              </Link>
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}
