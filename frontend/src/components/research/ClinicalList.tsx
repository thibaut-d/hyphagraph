import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import { discoveryPath, type Language } from './discovery';
import { practicePath, tasksFor, commonArea } from './practiceNav';
import { cardThemeLabel, themesOf } from './practiceSubjects';
import { clinicalPriority } from './questionOrder';
import { listSelection, publicReadingParams } from './discoveryLinks';
import { RankedList } from './RankedList';

type Clinical = { id: string; area: string; need: string; question: Record<Language, string> };

// Browser Back reuses the list's history key. The in-app link creates a new entry
// and passes the old key along. Keep only public IDs and offsets in this tab.
const positions = new Map<string, { id: string; top: number }>();
const maxSavedLists = 30;

export function ClinicalReturn({ lang }: { lang: Language }) {
  const { state, key, hash } = useLocation();
  const origin = state?.clinicalList;
  const source = state?.clinicalSource;
  const back = useRef<HTMLAnchorElement>(null);
  const mobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  useLayoutEffect(() => {
    if (!mobile || hash || !source || !back.current) return;
    back.current.focus({ preventScroll: true });
    back.current.scrollIntoView?.({ block: 'start' });
  }, [key, hash, mobile, source]);
  if (typeof origin !== 'string') return null;
  const from = new URLSearchParams(origin);
  if (from.get('mode') !== 'physician') return null;
  return (
    <Box
      component={Link}
      ref={back}
      data-clinical-back=""
      state={source ? { clinicalRestore: source } : undefined}
      to={'/?' + from.toString()}
      sx={{
        scrollMarginTop: '80px',
        display: 'inline-flex',
        alignItems: 'center',
        color: 'primary.main',
        minHeight: 44,
        fontWeight: 600,
      }}
    >
      {from.get('goal') === 'guidance'
        ? lang === 'fr'
          ? '← Retour aux documents'
          : '← Back to documents'
        : lang === 'fr'
          ? '← Retour aux questions'
          : '← Back to questions'}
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
  const { key, hash, state } = useLocation();
  const mobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (hash || !list.current) return;
    const saved = positions.get(key) ?? positions.get(state?.clinicalRestore);
    if (!saved) return;
    const row = Array.from(list.current.querySelectorAll('a')).find(
      (a) => a.dataset.question === saved.id,
    );
    if (!row) return;
    row.focus({ preventScroll: true });
    const delta = row.getBoundingClientRect().top - saved.top;
    if (Math.abs(delta) > 1) window.scrollBy(0, delta);
  }, [key, hash, state]);
  const origin = term
    ? new URLSearchParams({ mode: 'physician', q: term, ...listSelection(params) })
    : params;
  const entries = items.map((c) => ({
    item: c,
    title: c.question[lang],
    area: c.area,
    themes: themesOf(c),
    needs: tasksFor(c),
    match: match?.get(c.id),
    ...clinicalPriority(c.id),
  }));
  const linksToList =
    term ||
    !area ||
    params.get('goal') === 'practice' ||
    Array.from(params.keys()).some((k) => k.startsWith('clinical'));
  const clinicalList = (linksToList ? origin : publicReadingParams(params)).toString();
  function navigation(id: string) {
    if (hash) {
      return { onClick: onChoose, state: linksToList ? { clinicalList } : undefined };
    }
    return {
      state: mobile || linksToList ? { clinicalList, clinicalSource: key } : undefined,
      onClick(event: MouseEvent<HTMLAnchorElement>) {
        onChoose?.();
        if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
          return;
        positions.set(key, { id, top: event.currentTarget.getBoundingClientRect().top });
        if (positions.size > maxSavedLists) positions.delete(positions.keys().next().value!);
      },
    };
  }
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
          ref={list}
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
              {...navigation(c.id)}
              data-question={c.id}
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
                    {cardThemeLabel(c, lang, params.get('clinicalTheme'))}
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
