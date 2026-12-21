import { useId, useLayoutEffect, useRef } from 'react';
import {
  alpha,
  Box,
  Button,
  Dialog,
  DialogContent,
  Divider,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import { StudyNotes } from './ComparisonAnswer';
import { relationReading } from './topicRelations';
import { useCopy } from './useCopy';
import type { ConceptReading, TopicRelations } from './model';

type Navigation = { map: TopicRelations; open: (key: string) => void };

function RelationMap({ map, open }: Navigation) {
  const { t } = useCopy();
  const { subject, branches, facets, unresolved } = map;
  return (
    <Stack gap={1.75}>
      <Typography lineHeight={1.45}>{t(map.overview)}</Typography>
      <Box>
        <Button
          variant="contained"
          fullWidth
          data-reading={subject.title}
          onClick={() => open(subject.title)}
          sx={{ justifyContent: 'space-between', py: 1, px: 2, minHeight: 52, textAlign: 'left' }}
          endIcon={<Next />}
        >
          <Stack component="span" gap={0.15}>
            <Typography component="span" variant="body2">
              {t(subject.role)}
            </Typography>
            <Typography component="span" fontSize={18} lineHeight={1.25} fontWeight={700}>
              {t(subject.title)}
            </Typography>
          </Stack>
        </Button>
        {branches.map(({ title, role }, i) => (
          <Box
            key={title}
            sx={{
              position: 'relative',
              pl: 4,
              pt: 1.15,
              '&:before': {
                content: '""',
                position: 'absolute',
                top: 0,
                bottom: i === branches.length - 1 ? 'calc(50% - 5px)' : 0,
                left: 15,
                borderLeft: 1.5,
                borderColor: 'primary.main',
              },
              '&:after': {
                content: '""',
                position: 'absolute',
                top: 'calc(50% + 5px)',
                left: 15,
                width: 17,
                borderTop: 1.5,
                borderColor: 'primary.main',
              },
            }}
          >
            <Button
              fullWidth
              data-reading={title}
              onClick={() => open(title)}
              endIcon={<Next />}
              sx={{
                justifyContent: 'space-between',
                textAlign: 'left',
                py: 0.95,
                px: 1.5,
                minHeight: 60,
                borderRadius: '13px',
                bgcolor: (theme) =>
                  alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.12 : 0.05),
              }}
            >
              <Stack component="span" gap={0.25}>
                <Typography component="span" fontWeight={700} lineHeight={1.3}>
                  {t(title)}
                </Typography>
                <Typography
                  component="span"
                  color="text.secondary"
                  variant="body2"
                  lineHeight={1.3}
                >
                  {t(role)}
                </Typography>
              </Stack>
            </Button>
          </Box>
        ))}
      </Box>
      <Divider />
      <Typography component="h3" fontSize={17} fontWeight={700}>
        {t('pmxSubtitle')}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1.2 }}>
        {facets.map(({ role, title }) => (
          <Button
            key={title}
            data-reading={title}
            onClick={() => open(title)}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              justifyContent: 'start',
              border: 1,
              borderColor: 'divider',
              gap: 1,
              px: 1.35,
              py: 1.25,
              textAlign: 'left',
              borderRadius: '14px',
            }}
          >
            <Typography component="span" variant="body2" fontWeight={700} lineHeight={1.25}>
              {t(role)}
            </Typography>
            <Typography
              component="span"
              fontSize={16}
              color="text.primary"
              fontWeight={600}
              lineHeight={1.32}
            >
              {t(title)}
            </Typography>
            <Next sx={{ alignSelf: 'end', mt: 'auto', fontSize: 20 }} />
          </Button>
        ))}
      </Box>
      <Button
        data-reading={unresolved.title}
        onClick={() => open(unresolved.title)}
        endIcon={<Next />}
        sx={{
          minHeight: 62,
          textAlign: 'left',
          justifyContent: 'space-between',
          border: 1,
          borderStyle: 'dashed',
          borderColor: 'warning.main',
          px: 1.5,
          py: 1.15,
          borderRadius: '14px',
        }}
      >
        <Stack component="span" gap={0.45}>
          <Typography component="span" fontWeight={700} color="warning.main" variant="body2">
            {t(unresolved.role)}
          </Typography>
          <Typography component="span" color="text.primary" lineHeight={1.3} fontWeight={700}>
            {t(unresolved.title)}
          </Typography>
        </Stack>
      </Button>
    </Stack>
  );
}

function RelationDetail({ reading, map, open }: Navigation & { reading: ConceptReading }) {
  const { t } = useCopy();
  return (
    <Stack gap={1.5}>
      <Stack gap={0.8}>
        <Typography fontSize={20} component="h3" lineHeight={1.25} fontWeight={700}>
          {t(reading.question)}
        </Typography>
        <Typography lineHeight={1.45}>{t(reading.answer)}</Typography>
      </Stack>
      <StudyNotes items={reading.evidence} />
      <Divider />
      <Stack component="nav" aria-label={t('pmxRelated')}>
        <Typography fontWeight={700} mb={0.6}>
          {t('pmxRelated')}
        </Typography>
        {reading.related.map((key) => {
          const target = relationReading(map, key);
          return (
            <Button
              key={key}
              onClick={() => open(key)}
              endIcon={<Next />}
              sx={{
                textAlign: 'left',
                justifyContent: 'space-between',
                pl: 0,
                pr: 0.6,
                minHeight: 46,
                lineHeight: 1.35,
              }}
            >
              {t(target.title)}
            </Button>
          );
        })}
      </Stack>
    </Stack>
  );
}

export function TopicRelationsDialog({
  map,
  current,
  open,
  back,
}: Navigation & { current?: string; back: () => void }) {
  const { t } = useCopy();
  const id = useId();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const content = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<string | undefined>(undefined);
  const reading = current ? relationReading(map, current) : undefined;
  useLayoutEffect(() => {
    // Return focus to the matching map item, including after switching readings.
    if (current && content.current) content.current.scrollTop = 0;
    if (!current && previous.current) {
      const items = content.current?.querySelectorAll<HTMLButtonElement>('[data-reading]');
      const item = Array.from(items ?? []).find(
        (button) => button.dataset.reading === previous.current,
      );
      if (item) item.focus();
      else heading.current?.focus({ preventScroll: true });
    } else heading.current?.focus({ preventScroll: true });
    previous.current = current;
  }, [current]);
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={back}
      aria-labelledby={id}
      slotProps={{ paper: small ? { sx: { borderRadius: 0 } } : undefined }}
    >
      <Stack direction="row" alignItems="center" gap={0.7} sx={{ px: 1.3, py: 1, minHeight: 60 }}>
        <IconButton
          onClick={back}
          aria-label={t(reading ? 'pmxBack' : 'tcDirectoryBack')}
          sx={{ width: 44, height: 44 }}
        >
          <Back />
        </IconButton>
        <Typography
          ref={heading}
          id={id}
          component="h2"
          tabIndex={-1}
          fontSize={19}
          fontWeight={700}
          lineHeight={1.2}
          sx={{ outline: 'none' }}
        >
          {t(reading?.title ?? map.title)}
        </Typography>
      </Stack>
      <Divider />
      <DialogContent ref={content} sx={{ px: { xs: 2, sm: 3 }, py: 2, overflowWrap: 'anywhere' }}>
        {reading ? (
          <RelationDetail map={map} reading={reading} open={open} />
        ) : (
          <RelationMap map={map} open={open} />
        )}
        <Typography component="p" variant="caption" fontWeight={700} color="warning.main" mt={2}>
          {t('sim')}
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
