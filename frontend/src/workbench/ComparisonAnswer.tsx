import { useId, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import Expand from '@mui/icons-material/ExpandMoreRounded';
import { Citation } from './ComparisonCitation';
import type { ComparisonEvidence, ComparisonPair } from './model';
import { useCopy } from './useCopy';

export function StudyNotes({ items }: { items: ComparisonEvidence[] }) {
  const { t } = useCopy();
  return (
    <>
      {items.map(({ heading, text, detail, source }) => (
        <Stack
          component="section"
          key={heading}
          gap={0.6}
          pt={1.5}
          borderTop={1}
          borderColor="divider"
        >
          <Typography component="h4" fontSize={16} lineHeight={1.35} fontWeight={700}>
            {t(heading)}
          </Typography>
          <Typography lineHeight={1.45}>{t(text)}</Typography>
          {detail && (
            <Typography variant="body2" lineHeight={1.5} color="text.secondary">
              {t(detail)}
            </Typography>
          )}
          <Citation source={source} />
        </Stack>
      ))}
    </>
  );
}

export function ComparisonAnswer({
  pair,
  placement = 'tests',
}: {
  pair: ComparisonPair;
  placement?: 'search' | 'overlap' | 'tests' | 'dossier';
}) {
  const { t } = useCopy();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const { highlight, summary, studies } = pair;
  const overlap = placement === 'overlap';
  const search = placement === 'search';
  const dossier = placement === 'dossier';
  const title =
    overlap || !highlight ? pair.topics.map((topic) => t(topic)).join(' + ') : t(highlight.heading);
  return (
    <Stack
      component="section"
      aria-label={title}
      gap={0.75}
      sx={
        overlap || dossier
          ? { py: 1.35 }
          : search
            ? { p: 2.2, mb: 1, bgcolor: 'background.paper', borderRadius: '20px', boxShadow: 1 }
            : { px: 1.55, py: 1.25, mb: 1, bgcolor: 'action.hover', borderRadius: '14px' }
      }
    >
      {dossier ? (
        <Button
          fullWidth
          aria-expanded={expanded}
          sx={{
            minHeight: 44,
            px: 0,
            textAlign: 'left',
            justifyContent: 'space-between',
            fontWeight: 700,
          }}
          endIcon={<Expand sx={{ transform: expanded ? 'rotate(180deg)' : undefined }} />}
          onClick={(event) => {
            const button = event.currentTarget;
            if (!expanded) requestAnimationFrame(() => button.scrollIntoView?.({ block: 'start' }));
            setExpanded(!expanded);
          }}
        >
          {title}
        </Button>
      ) : (
        <Typography
          component={search ? 'h1' : 'h3'}
          fontSize={search ? 19 : 17}
          fontWeight={700}
          lineHeight={1.3}
        >
          {title}
        </Typography>
      )}
      {(!dossier || expanded) && (
        <>
          {pair.context && (
            <Stack>
              <Typography lineHeight={1.42}>{t(pair.context.text)}</Typography>
              <Citation source={pair.context.source} />
            </Stack>
          )}
          <Typography lineHeight={1.42}>{t(summary.text)}</Typography>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
            columnGap={1}
            my={-0.65}
          >
            <Citation source={summary.source} />
            {!dossier && (
              <Button
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
                aria-controls={id}
                size="small"
                endIcon={<Expand sx={{ transform: expanded ? 'rotate(180deg)' : undefined }} />}
                sx={{
                  px: 0,
                  minHeight: 44,
                  textAlign: 'left',
                  justifyContent: 'space-between',
                  ...((search || pair.context) && {
                    width: '100%',
                    borderTop: 1,
                    borderColor: 'divider',
                    borderRadius: 0,
                    mt: 0.25,
                  }),
                }}
              >
                {t(expanded ? 'tcHide' : (highlight?.disclosure ?? 'tcMore'))}
              </Button>
            )}
          </Stack>
          <Box hidden={!expanded && !dossier} id={id}>
            <Stack gap={1.1} mt={1}>
              {highlight && (
                <Typography lineHeight={1.43} fontWeight={600}>
                  {t(highlight.distinction)}
                </Typography>
              )}
              <StudyNotes items={studies} />
            </Stack>
          </Box>
        </>
      )}
    </Stack>
  );
}
