import { useId, useState } from 'react';
import { Box, ButtonBase, Link, Stack, Typography } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMoreRounded';
import OpenInNew from '@mui/icons-material/OpenInNewRounded';
import type { Label, Question } from './model';
import { useCopy } from './useCopy';

export function SourceLink({ citation, url }: { citation: Label; url: string }) {
  const { t } = useCopy();
  return (
    <Link
      href={url}
      rel="noopener noreferrer"
      target="_blank"
      variant="body2"
      underline="hover"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        alignSelf: 'start',
        gap: 0.75,
        minHeight: 44,
        fontWeight: 600,
      }}
    >
      {t(citation)}
      <OpenInNew sx={{ fontSize: 16 }} />
    </Link>
  );
}

export function ReadingContext({ q, compact = false }: { q: Question; compact?: boolean }) {
  const { t } = useCopy();
  const id = useId();
  const [open, setOpen] = useState(!compact);
  const background = q.background;
  if (!background) {
    return <Typography sx={{ maxWidth: '70ch', lineHeight: 1.65 }}>{t(q.definition)}</Typography>;
  }

  return (
    <Box>
      <Typography component="h2" variant="h6">
        <ButtonBase
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          sx={{
            width: '100%',
            minHeight: 44,
            textAlign: 'left',
            justifyContent: 'space-between',
            gap: 1,
            typography: 'h6',
            borderRadius: 1,
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          {t(background.title)}
          <ExpandMore color="primary" sx={{ transform: open ? 'rotate(180deg)' : undefined }} />
        </ButtonBase>
      </Typography>
      <Box id={id} hidden={!open}>
        <Typography sx={{ mt: 1, lineHeight: 1.65, maxWidth: '74ch' }}>
          {t(q.definition)}
        </Typography>
        <Box
          component="dl"
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            gap: { xs: 2.5, md: 4 },
            mt: 3,
            mb: 1,
          }}
        >
          {background.terms.map((term) => (
            <Stack key={term.label} gap={0.75}>
              <Box component="dt">
                <Typography component="span" variant="body2" color="primary" fontWeight={700}>
                  {t(term.label)}
                </Typography>
                <Typography component="span" display="block" fontWeight={700} fontSize={18}>
                  {t(term.heading)}
                </Typography>
              </Box>
              <Typography component="dd" sx={{ m: 0, lineHeight: 1.65 }}>
                {t(term.body)}
              </Typography>
            </Stack>
          ))}
        </Box>
        <SourceLink {...background} />
      </Box>
    </Box>
  );
}
