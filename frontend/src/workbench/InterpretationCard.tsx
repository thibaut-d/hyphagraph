import { Button, Divider, Stack, Typography } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import { SectionCard, StatusBadge } from '../components/ui';
import { DocumentLink } from './ClinicalBrief';
import { activeBranches, evidenceFor, type Question } from './model';
import type { ReadingProps } from './Reading';
import { useCopy } from './useCopy';

// Show the source's published categories without collecting or scoring user input.
export function InterpretationCard({
  q,
  interpretation,
  evidenceScope,
  inspect,
}: Pick<ReadingProps, 'q' | 'evidenceScope' | 'inspect'> & {
  interpretation: NonNullable<Question['interpretation']>;
}) {
  const { t } = useCopy();
  const root = q.assertions[0];
  const basis = evidenceFor(q, interpretation.basisId);
  function sourceAction(id: string) {
    const { page } = evidenceFor(q, id).source;
    return page === undefined ? t('readSource') : t('viewPassage', { page });
  }
  return (
    <SectionCard>
      <Stack gap={1.6} maxWidth="74ch">
        <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
          <StatusBadge tone={root.review === 'draft' ? 'warning' : 'info'} label={t(root.review)} />
        </Stack>
        <Typography component="h2" fontSize={{ xs: 19, sm: 22 }} fontWeight={700} lineHeight={1.4}>
          {t(q.summary)}
        </Typography>
        <DocumentLink
          source={root.source}
          reference={root.source.locator && t(root.source.locator)}
          basis={basis.source}
        />
        <Stack divider={<Divider />} gap={1.5}>
          {activeBranches(q, evidenceScope).map(({ id, term, criterion }) => (
            <Stack key={id} component="section" gap={0.65}>
              <Typography component="h3" color="primary" fontSize={17} fontWeight={700}>
                {t(term.name)}
              </Typography>
              {criterion && <Typography lineHeight={1.5}>{t(criterion)}</Typography>}
              <Button
                size="small"
                startIcon={<Article />}
                onClick={() => inspect(id)}
                sx={{ alignSelf: 'start', minHeight: 44 }}
              >
                {sourceAction(id)}
              </Button>
            </Stack>
          ))}
        </Stack>
        <Divider />
        <Typography lineHeight={1.5}>{t(q.limits)}</Typography>
        <Typography color="text.secondary" variant="body2">
          {t(q.definition)}
        </Typography>
      </Stack>
    </SectionCard>
  );
}
