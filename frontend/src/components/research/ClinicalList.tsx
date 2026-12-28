import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import { discoveryPath, type Language } from './discovery';
import { practicePath, areaLabel, tasksFor, commonArea } from './practiceNav';
import { clinicalPriority } from './questionOrder';
import { listSelection } from './discoveryLinks';
import { RankedList } from './RankedList';

type Clinical = { id: string; area: string; need: string; question: Record<Language, string> };

export function ClinicalReturn({ lang }: { lang: Language }) {
  const origin = useLocation().state?.clinicalList;
  if (typeof origin !== 'string') return null;
  const from = new URLSearchParams(origin);
  if (from.get('mode') !== 'physician') return null;
  return (
    <Box
      component={Link}
      to={'/?' + from.toString()}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        color: 'primary.main',
        minHeight: 44,
        fontWeight: 600,
      }}
    >
      {lang === 'fr' ? '← Retour aux questions' : '← Back to questions'}
    </Box>
  );
}

type Props = {
  lang: Language;
  items: Clinical[];
  area?: string;
  first?: string;
  title?: string;
  start?: boolean;
  match?: Map<string, number>;
  onChoose?: () => void;
  term?: string;
};
export function ClinicalList({
  lang,
  items,
  area,
  first,
  title,
  start,
  match,
  onChoose,
  term,
}: Props) {
  const [params] = useSearchParams();
  const origin = term
    ? new URLSearchParams({ mode: 'physician', q: term, ...listSelection(params) })
    : params;
  const entries = items.map((c) => ({
    item: c,
    title: c.question[lang],
    area: c.area,
    needs: tasksFor(c),
    match: match?.get(c.id),
    ...clinicalPriority(c.id),
  }));
  const linksToList =
    term ||
    !area ||
    params.get('goal') === 'practice' ||
    Array.from(params.keys()).some((k) => k.startsWith('clinical'));
  return (
    <RankedList
      kind="clinical"
      entries={entries}
      lang={lang}
      title={title}
      start={start}
      term={term}
    >
      {(rows) => (
        <Box
          data-clinical-list=""
          sx={{
            bgcolor: 'background.paper',
            px: { xs: 1.75, sm: 2.5 },
            border: 1,
            borderColor: 'divider',
            borderRadius: '18px',
            '& > a': {
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              py: 1.5,
              color: 'text.primary',
              textDecoration: 'none',
              minHeight: 54,
              fontWeight: 600,
              lineHeight: 1.4,
              textWrap: 'pretty',
            },
            '& > a:hover': { color: 'primary.main', bgcolor: 'action.hover' },
            '& > a+a': { borderTop: 1, borderColor: 'divider' },
          }}
        >
          {rows.map((c) => (
            <Link
              key={c.id}
              onClick={onChoose}
              data-question={c.id}
              state={linksToList ? { clinicalList: origin.toString() } : undefined}
              to={
                c.id.startsWith('consultation-')
                  ? discoveryPath(true, {
                      area: area === commonArea ? undefined : area,
                      goal: 'consultation',
                      facet: c.id,
                    })
                  : practicePath(c.area, c.id, first)
              }
            >
              <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                {!area && (
                  <Typography
                    component="small"
                    sx={{ display: 'block', fontSize: 13, color: 'text.secondary', mb: 0.25 }}
                  >
                    {areaLabel(c.area, lang)}
                  </Typography>
                )}
                {c.question[lang]}
              </Box>
              <Next color="primary" fontSize="small" />
            </Link>
          ))}
        </Box>
      )}
    </RankedList>
  );
}
