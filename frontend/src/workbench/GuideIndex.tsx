import { useState } from 'react';
import { Button, Divider, Stack, Typography } from '@mui/material';
import type { DossierArticle, DossierGuide } from './model';
import { GuideMap } from './GuideMap';
import { Task } from './Task';
import { useCopy } from './useCopy';

export function GuideIndex({
  guide,
  topic,
  open,
}: {
  guide: DossierGuide;
  topic?: string;
  open: (button: HTMLElement, section: DossierArticle) => void;
}) {
  const { t } = useCopy();
  const { scope, filters } = guide;
  const [selected, select] = useState(0);
  const categories = filters?.items[selected]?.categories;
  if (guide.map && topic) return <GuideMap map={guide.map} topic={topic} open={open} />;

  return (
    <Stack gap={0.75}>
      {guide.map && <GuideMap map={guide.map} open={open} />}
      {scope && (
        <details>
          <Typography
            component="summary"
            variant="body2"
            fontWeight={700}
            color="primary.main"
            sx={{ cursor: 'pointer', minHeight: 44, py: 1.5 }}
          >
            {t(scope.label)}
          </Typography>
          <Stack gap={1} pb={1.5}>
            {scope.items.map((item) => (
              <Typography key={item} variant="body2">
                {t(item)}
              </Typography>
            ))}
          </Stack>
        </details>
      )}
      {filters && (
        <Stack
          direction="row"
          flexWrap="wrap"
          role="group"
          aria-label={t(filters.label)}
          gap={0.75}
        >
          {filters.items.map(({ label }, i) => (
            <Button
              key={label}
              size="small"
              variant={selected === i ? 'contained' : 'outlined'}
              aria-pressed={selected === i}
              onClick={() => select(i)}
              sx={{ minHeight: 44, minWidth: 0, px: 1.3, flexGrow: 1 }}
            >
              {t(label)}
            </Button>
          ))}
        </Stack>
      )}
      <Stack divider={<Divider />}>
        {guide.sections
          .filter((section) => !categories || categories.includes(section.category))
          .map((section) => (
            <Task
              key={section.question}
              eyebrow={t(section.category)}
              title={t(section.question)}
              description={t(section.teaser)}
              open={(button) => open(button, section)}
            />
          ))}
      </Stack>
    </Stack>
  );
}
