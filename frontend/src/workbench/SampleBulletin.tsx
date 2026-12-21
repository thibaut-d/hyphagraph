import { Button, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { SectionCard } from '../components/ui';
import { NoticeLabel } from './ReaderNotice';
import { useCopy } from './useCopy';
import type { Bulletin } from './cardFollowing';
import { evidenceFor, type Question } from './model';

export function SampleBulletin({ bulletin, question }: { bulletin: Bulletin; question: Question }) {
  const { t, lang } = useCopy();
  if (bulletin.kind === 'published')
    return (
      <Stack gap={0.5} mb={2} role="status">
        <Typography fontWeight={700} color="primary">
          {t(question.background ? 'nfDemoLabel' : 'nfRoutine')}
        </Typography>
        <Typography>{bulletin.reason}</Typography>
      </Stack>
    );
  const source = evidenceFor(question, 'F6').source;
  return (
    <SectionCard>
      <Stack gap={2} role="alert">
        <Stack gap={1.25}>
          <Stack
            direction="row"
            gap={1}
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
          >
            <NoticeLabel notice={bulletin} />
            <Typography color="text.secondary" variant="body2">
              {new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(
                new Date(bulletin.at),
              )}
            </Typography>
          </Stack>
          <Typography fontSize={20} fontWeight={700} lineHeight={1.35}>
            {t('noticeStop')}
          </Typography>
        </Stack>
        <Stack gap={0.5}>
          <Typography fontWeight={700}>{t('noticeWhyHeld')}</Typography>
          <Typography>{bulletin.reason}</Typography>
          <Typography color="text.secondary">{t('nfScope')}</Typography>
        </Stack>
        <Stack gap={0.5}>
          <Typography fontWeight={700}>{t('noticeNext')}</Typography>
          <Typography>{t('noticeNextText')}</Typography>
        </Stack>
        {source.url && (
          <Button
            variant="outlined"
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            endIcon={<Open />}
            sx={{ minHeight: 46 }}
          >
            {t('nfSource')} · {source.citation}
          </Button>
        )}
      </Stack>
    </SectionCard>
  );
}
