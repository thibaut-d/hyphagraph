import { Box, Divider, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { type CardDecision } from './cardDecisions';
import { useCopy } from './useCopy';

const summaryStyle = {
  cursor: 'pointer',
  minHeight: 44,
  color: 'primary.main',
  fontWeight: 700,
  fontSize: 14,
  py: 1.25,
};

export function HistoryDisclosure({ log }: { log: CardDecision[] }) {
  const { t } = useCopy();
  return (
    <Box component="details" sx={{ '& summary': summaryStyle }}>
      <summary>
        {t('crHistory')} ({log.length})
      </summary>
      <CardHistory log={log} />
    </Box>
  );
}

export function CardHistory({ log }: { log: CardDecision[] }) {
  const { t, lang } = useCopy();
  const superseded = new Set(log.map((e) => e.supersedes));
  return (
    <Stack gap={2} divider={<Divider />} sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="body2" color="text.secondary">
        {t('crHistoryIntro')}
      </Typography>
      {log
        .slice()
        .reverse()
        .map((e) => (
          <Stack key={e.sequence} gap={0.75} data-decision={e.sequence}>
            <Typography fontSize={14} color="text.secondary">
              #{e.sequence} · {t('crActor_' + e.actor)} ·{' '}
              {new Date(e.at).toLocaleString(lang, {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Typography>
            <Typography component="h3" fontSize={16} fontWeight={700}>
              {t('crTitle_' + e.item.section)}
            </Typography>
            <Typography
              fontSize={14}
              fontWeight={700}
              color={superseded.has(e.sequence) ? 'text.secondary' : 'primary'}
            >
              {t('crState_' + e.action)}
              {superseded.has(e.sequence) && ' · ' + t('crArchived')}
            </Typography>
            <Typography lang={e.item.lang} lineHeight={1.45}>
              {e.reason}
            </Typography>
            <Box component="details" sx={{ '& summary': summaryStyle }}>
              <summary>{t('crTrace')}</summary>
              <Stack gap={1} lang={e.item.lang}>
                <Typography variant="body2">
                  {e.item.citation} · {e.item.lang.toUpperCase()}
                </Typography>
                {e.item.fixed.map((value) => (
                  <Typography variant="body2" key={value}>
                    {value}
                  </Typography>
                ))}
                {e.before && e.before !== e.after && (
                  <Typography variant="body2">
                    <strong>{t('crPrevious')}</strong> · {e.before}
                  </Typography>
                )}
                {e.after && (
                  <Typography variant="body2">
                    <strong>{t('crText')}</strong> · {e.after}
                  </Typography>
                )}
                {e.item.sources.map(({ id, label, url, language }) =>
                  url ? (
                    <Link
                      key={id}
                      href={url}
                      hrefLang={language}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="body2"
                      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minHeight: 44 }}
                    >
                      {label} <Open fontSize="small" />
                    </Link>
                  ) : (
                    <Typography key={id} variant="body2">
                      {label}
                    </Typography>
                  ),
                )}
                {e.checked && <Typography variant="body2">{t('crChecked')}</Typography>}
                {e.supersedes && (
                  <Typography variant="body2">{t('crReplaces', { id: e.supersedes })}</Typography>
                )}
              </Stack>
            </Box>
          </Stack>
        ))}
    </Stack>
  );
}
