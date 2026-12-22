import { useState, type ReactNode } from 'react';
import { Button, Divider, Link, Stack, Typography } from '@mui/material';
import External from '@mui/icons-material/OpenInNewRounded';
import type { ComparisonPair, DossierArticle, DossierLink, DossierNetwork } from './model';
import { ComparisonAnswer } from './ComparisonAnswer';
import { neighbors } from './readingPaths';
import { GuideCoverage } from './GuideCoverage';
import { Task } from './Task';
import { useCopy } from './useCopy';

export function GuideConnections({
  network,
  comparisons,
  initialGroup,
  article,
  open,
  children,
}: {
  children: ReactNode;
  network: DossierNetwork;
  comparisons?: ComparisonPair[];
  initialGroup?: string;
  article: DossierArticle;
  open: (button: HTMLElement, link: DossierLink) => void;
}) {
  const { t } = useCopy();
  const { links, incoming } = neighbors(network.pairs, article.question);
  const groups = [...new Set(links.flatMap((link) => (link.group ? [link.group] : [])))];
  const [selected, select] = useState(() =>
    initialGroup
      ? Math.max(
          0,
          groups.findIndex((group) => group.label === initialGroup),
        )
      : 0,
  );
  const group = groups[selected];
  const members = links.filter((link) => link.group === group);
  if (!links.length && !incoming.length) return <>{children}</>;
  const task = (link: DossierLink) => (
    <Task
      key={link.article.question}
      eyebrow={link.group ? undefined : t(link.relation)}
      title={t(link.article.question)}
      description={t(link.teaser, {
        papers: link.article.readings.map((reading) => reading.citation).join(' / '),
      })}
      open={(button) => open(button, link)}
    />
  );
  const related = (items: DossierLink[]) =>
    items.length > 0 && (
      <Stack
        component="nav"
        aria-label={t(network.label)}
        divider={<Divider />}
        sx={{ bgcolor: 'action.hover', px: 1.5, borderRadius: 2 }}
      >
        {comparisons
          ?.filter(
            (pair) =>
              pair.highlight &&
              pair.topics.includes(article.question) &&
              items.some(({ article: other }) => pair.topics.includes(other.question)),
          )
          .map((pair) => (
            <ComparisonAnswer key={pair.summary.text} placement="dossier" pair={pair} />
          ))}
        {items.map(task)}
      </Stack>
    );
  return (
    <Stack gap={1.5}>
      {group && (
        <>
          <Stack
            direction="row"
            flexWrap="wrap"
            role="group"
            aria-label={t(network.label)}
            gap={0.75}
          >
            {groups.map(({ label }, i) => (
              <Button
                key={label}
                size="small"
                variant={selected === i ? 'contained' : 'outlined'}
                aria-pressed={selected === i}
                onClick={() => select(i)}
                sx={{ minHeight: 44, minWidth: 0, px: 1, flexGrow: 1 }}
              >
                {t(label)}
              </Button>
            ))}
          </Stack>
          {group.coverage && (
            <GuideCoverage
              key={group.label}
              links={members}
              coverage={group.coverage}
              open={open}
            />
          )}
          <Stack aria-live="polite" gap={0.25}>
            {group.summaryHeading && (
              <Typography component="h3" fontWeight={700}>
                {t(group.summaryHeading)}
              </Typography>
            )}
            <Typography variant="body2" lineHeight={1.5}>
              {t(group.summary)}
            </Typography>
            {group.citation && (
              <Link
                href={group.citation.url}
                hrefLang={group.citation.language}
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
                fontWeight={700}
                underline="hover"
                sx={{
                  display: 'inline-flex',
                  alignSelf: 'start',
                  alignItems: 'center',
                  gap: 0.6,
                  minHeight: 44,
                  my: -0.75,
                }}
              >
                {group.citation.title} <External sx={{ fontSize: 16 }} />
              </Link>
            )}
          </Stack>
          {!group.coverage && (
            <Stack divider={<Divider />} sx={{ pl: 1.75, borderLeft: 3, borderColor: 'divider' }}>
              {members.map(task)}
            </Stack>
          )}
        </>
      )}
      {related(links.filter((link) => !link.group))}
      {group && related(incoming)}
      {children}
      {!group && related(incoming)}
    </Stack>
  );
}
