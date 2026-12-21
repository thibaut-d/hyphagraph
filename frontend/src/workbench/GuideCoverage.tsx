import { useContext, useId, useLayoutEffect, useRef, useState } from 'react';
import { CoverageContext } from './coverageSession';
import { GapReport } from './CoverageReview';
import { Box, ButtonBase, Divider, Link, ListItemButton, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Down from '@mui/icons-material/ExpandMoreRounded';
import External from '@mui/icons-material/OpenInNewRounded';
import type { DossierLink } from './model';
import { useCopy } from './useCopy';

type Coverage = NonNullable<NonNullable<DossierLink['group']>['coverage']>;

// A reference can mention topics for which the dossier has no assessed relation.
// These stay outside the link list and never become destinations in a saved path.
function ScopeDisclosure({ coverage }: { coverage: Coverage }) {
  const { t } = useCopy();
  const [expanded, setExpanded] = useState(false);
  const scope = useRef<HTMLDivElement>(null);
  const id = useId();
  const { source } = coverage;
  const session = useContext(CoverageContext);
  useLayoutEffect(() => {
    if (expanded) scope.current?.scrollIntoView?.({ block: 'center' });
  }, [expanded]);

  return (
    <Stack ref={scope} sx={{ bgcolor: 'action.hover', borderRadius: 2, scrollMargin: 12 }}>
      <ButtonBase
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-controls={id}
        aria-label={t(coverage.label)}
        aria-describedby={id + '-topics'}
        sx={{
          p: 1.5,
          gap: 1,
          textAlign: 'left',
          justifyContent: 'space-between',
          borderRadius: 2,
          '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main' },
        }}
      >
        <Stack component="span" gap={0.25}>
          <Typography component="span" fontWeight={700} lineHeight={1.4}>
            {t(coverage.label)}
          </Typography>
          <Typography component="span" variant="body2" color="text.secondary" id={id + '-topics'}>
            {coverage.topics.map((topic) => t(topic)).join(' · ')}
          </Typography>
        </Stack>
        <Down color="primary" sx={{ transform: expanded ? 'rotate(180deg)' : undefined }} />
      </ButtonBase>
      <div id={id} hidden={!expanded}>
        <Stack px={1.5} pb={1.5} gap={1}>
          <Divider />
          <Typography lineHeight={1.5}>{t(coverage.introduction)}</Typography>
          <Link
            href={source.url}
            hrefLang={source.language}
            target="_blank"
            rel="noopener noreferrer"
            variant="body2"
            underline="hover"
            fontWeight={700}
            sx={{
              display: 'inline-flex',
              gap: 0.75,
              alignSelf: 'start',
              alignItems: 'center',
              minHeight: 44,
              my: -0.75,
            }}
          >
            {t(source.label)} <External sx={{ fontSize: 16 }} />
          </Link>
          <Typography variant="body2" lineHeight={1.5} color="text.secondary">
            {t(coverage.note)}
          </Typography>
          {session && coverage.reportable && <GapReport session={session} />}
        </Stack>
      </div>
    </Stack>
  );
}

export function GuideCoverage({
  links,
  coverage,
  open,
}: {
  links: DossierLink[];
  coverage: Coverage;
  open: (button: HTMLElement, link: DossierLink) => void;
}) {
  const { t } = useCopy();
  const id = useId();
  const relations = [...new Set(links.map((link) => link.relation))];
  return (
    <Stack gap={1.5}>
      <Stack divider={<Divider />}>
        {relations.map((relation, index) => (
          <Box
            component="section"
            aria-labelledby={id + index}
            key={relation}
            sx={{ pt: 1.25, pb: 0.5 }}
          >
            <Typography
              id={id + index}
              component="h3"
              color="primary.main"
              variant="body2"
              fontWeight={700}
            >
              {t(relation)}
            </Typography>
            {links
              .filter((link) => link.relation === relation)
              .map((link) => (
                <ListItemButton
                  key={link.article.question}
                  onClick={(event) => open(event.currentTarget, link)}
                  aria-describedby={id + index}
                  sx={{
                    minHeight: 46,
                    px: 0,
                    py: 1,
                    gap: 1,
                    borderRadius: 1,
                    justifyContent: 'space-between',
                  }}
                >
                  <Typography fontWeight={700} lineHeight={1.4}>
                    {t(link.article.question)}
                  </Typography>
                  <Next color="primary" fontSize="small" />
                </ListItemButton>
              ))}
          </Box>
        ))}
      </Stack>
      <ScopeDisclosure coverage={coverage} />
    </Stack>
  );
}
