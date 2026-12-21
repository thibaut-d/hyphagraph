import { useId, useState } from 'react';
import { Box, Button, Divider, Link, Stack, Tab, Tabs, Typography } from '@mui/material';
import External from '@mui/icons-material/OpenInNewRounded';
import type { DossierArticle, DossierMap } from './model';
import { Task } from './Task';
import { useCopy } from './useCopy';

export function GuideMap({
  map,
  topic,
  open,
}: {
  map: DossierMap;
  topic?: string;
  open: (button: HTMLElement, article: DossierArticle) => void;
}) {
  const { t } = useCopy();
  const [selected, select] = useState(0);
  const [view, setView] = useState<'feature' | 'investigation'>('feature');
  const current = topic ? map.topics.find((item) => item.label === topic) : map.topics[selected];
  const id = useId();
  if (!current) throw new Error('Unknown symptom in this guide');

  return (
    <Stack gap={1.25}>
      {!topic && (
        <>
          <Typography variant="body2" fontWeight={700}>
            {t(map.topicLabel)}
          </Typography>
          <Box
            display="grid"
            gridTemplateColumns={{ xs: 'repeat(2,minmax(0,1fr))', sm: 'repeat(4,minmax(0,1fr))' }}
            role="group"
            aria-label={t(map.topicLabel)}
            gap={0.75}
          >
            {map.topics.map(({ label }, i) => (
              <Button
                key={label}
                size="small"
                variant={selected === i ? 'contained' : 'outlined'}
                aria-pressed={selected === i}
                onClick={() => select(i)}
                sx={{ minHeight: 44, minWidth: 0, px: 1.15, flexGrow: 1 }}
              >
                {t(label)}
              </Button>
            ))}
          </Box>
        </>
      )}
      <Tabs
        value={view}
        onChange={(_, key) => setView(key)}
        aria-label={t(map.viewLabel)}
        variant="fullWidth"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab
          id={id + '-feature'}
          aria-controls={id}
          value="feature"
          label={t(map.features)}
          sx={{ px: 0.5 }}
        />
        <Tab
          id={id + '-investigation'}
          aria-controls={id}
          value="investigation"
          label={t(map.investigations)}
          sx={{ px: 0.5 }}
        />
      </Tabs>
      <Stack id={id} role="tabpanel" aria-labelledby={id + '-' + view} gap={0.75}>
        {view === 'investigation' && (
          <Typography variant="body2" color="text.secondary">
            {t(map.caveat)}
          </Typography>
        )}
        <Stack component="ul" aria-label={t(current.label)} sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {current.branches.map((branch, i) => (
            <Box
              component="li"
              key={branch.question}
              sx={{
                position: 'relative',
                pl: 3.75,
                '&::before': {
                  content: '""',
                  position: 'absolute',
                  left: 5,
                  top: i === 0 ? '50%' : 0,
                  bottom: i === current.branches.length - 1 ? '50%' : 0,
                  width: 2,
                  bgcolor: 'divider',
                },
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  left: 6,
                  top: '50%',
                  width: 15,
                  height: 2,
                  bgcolor: 'divider',
                },
              }}
            >
              <Box
                aria-hidden
                sx={{
                  position: 'absolute',
                  left: 1,
                  top: '50%',
                  transform: 'translateY(-42%)',
                  width: 10,
                  height: 10,
                  zIndex: 1,
                  borderRadius: '50%',
                  border: 2,
                  borderColor: 'primary.main',
                  bgcolor: 'background.paper',
                }}
              />
              {i > 0 && <Divider />}
              <Task
                title={t(branch.question)}
                description={t(branch[view])}
                open={(button) => open(button, branch)}
              />
            </Box>
          ))}
        </Stack>
      </Stack>
      {view === 'feature' && current.references && (
        <Stack direction="row" flexWrap="wrap" columnGap={2}>
          {current.references.map((ref) => (
            <Link
              key={ref.label}
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              hrefLang="en"
              variant="body2"
              fontWeight={700}
              underline="hover"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, minHeight: 44 }}
            >
              {t(ref.label)} <External sx={{ fontSize: 16 }} />
            </Link>
          ))}
        </Stack>
      )}
      <Divider />
    </Stack>
  );
}
