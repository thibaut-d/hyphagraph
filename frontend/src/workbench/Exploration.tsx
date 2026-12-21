import { useLayoutEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  DialogContent,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import Bookmark from '@mui/icons-material/BookmarkRounded';
import BookmarkOutline from '@mui/icons-material/BookmarkBorderRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import MapIcon from '@mui/icons-material/AccountTreeOutlined';
import RouteIcon from '@mui/icons-material/RouteRounded';
import { StatusBadge } from '../components/ui';
import {
  endpoint,
  pathKeys,
  samePath,
  type ReadingPath,
  type useReadingPaths,
} from './readingPaths';
import { useCopy } from './useCopy';

type Memory = ReturnType<typeof useReadingPaths>;
type Resume = (route: ReadingPath) => void;

function steps(route: ReadingPath) {
  return [route.first, ...route.links].map((_, i) => ({
    ...route,
    links: route.links.slice(0, i),
  }));
}

function Step({
  route,
  resume,
  current,
  number,
  shared,
  recent,
  saved,
}: {
  route: ReadingPath;
  resume: Resume;
  current?: boolean;
  number?: number;
  shared?: boolean;
  recent?: boolean;
  saved?: boolean;
}) {
  const { t } = useCopy();
  const link = route.links[route.links.length - 1];
  const title = t(endpoint(route).question);
  const caption = t(link?.relation ?? 'journeyStart');
  const via = route.links.length
    ? t('journeyVia', {
        title: t((route.links[route.links.length - 2]?.article ?? route.first).question),
      })
    : undefined;
  const context = recent ? via : shared ? t('journeyShared') : undefined;
  return (
    <ButtonBase
      onClick={() => resume(route)}
      aria-current={current ? 'step' : undefined}
      aria-label={[caption, title, recent && via].filter(Boolean).join(' · ')}
      aria-description={
        [shared && via, shared && t('journeyShared'), saved && t('journeySaved')]
          .filter(Boolean)
          .join(' · ') || undefined
      }
      sx={{
        width: '100%',
        minHeight: 62,
        gap: 1.25,
        textAlign: 'left',
        px: 1.5,
        py: 1.25,
        borderRadius: 2,
        bgcolor: current ? 'action.selected' : 'background.paper',
        border: 1,
        borderColor: current ? 'primary.main' : 'divider',
        '&:hover': { bgcolor: 'action.hover' },
        '&.Mui-focusVisible': {
          outline: '3px solid',
          outlineColor: 'primary.main',
          outlineOffset: 2,
        },
      }}
    >
      {number && (
        <Box
          aria-hidden
          sx={{
            fontWeight: 700,
            fontSize: 14,
            borderRadius: '50%',
            width: 28,
            height: 28,
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            color: current ? 'primary.contrastText' : 'primary.main',
            bgcolor: current ? 'primary.main' : 'action.selected',
          }}
        >
          {number}
        </Box>
      )}
      <Stack component="span" gap={0.25} minWidth={0} flex={1}>
        <Typography
          component="span"
          variant="body2"
          color="primary.main"
          lineHeight={1.4}
          fontWeight={700}
        >
          {caption}
          {current && ' · ' + t('journeyCurrent')}
        </Typography>
        <Typography component="span" lineHeight={1.28} fontWeight={700}>
          {title}
        </Typography>
        {context && (
          <Typography component="span" variant="body2" color="text.secondary">
            {context}
          </Typography>
        )}
      </Stack>
      {saved && <Bookmark color="primary" fontSize="small" titleAccess={t('journeySaved')} />}
      <Next
        color="primary"
        fontSize="small"
        sx={saved ? { '@media (max-width: 374px)': { display: 'none' } } : undefined}
      />
    </ButtonBase>
  );
}

// Merge only identical prefixes. A second route to the same article keeps its own incoming label.
interface Branch {
  route: ReadingPath;
  children: Branch[];
  saved: boolean;
}

function tree(paths: ReadingPath[]) {
  const roots: Branch[] = [];
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const path of paths) {
    let siblings = roots;
    for (const route of steps(path)) {
      let branch = siblings.find((item) => samePath(route, item.route));
      if (!branch) {
        branch = { route, children: [], saved: false };
        siblings.push(branch);
        const id = endpoint(route).question;
        if (seen.has(id)) repeated.add(id);
        seen.add(id);
      }
      if (samePath(route, path)) branch.saved = true;
      siblings = branch.children;
    }
  }
  return { roots, repeated };
}

function SavedMap({ paths, resume }: { paths: ReadingPath[]; resume: Resume }) {
  const { roots, repeated } = tree(paths);
  function node({ route, children, saved }: Branch) {
    return (
      <>
        <Step
          route={route}
          saved={saved}
          shared={repeated.has(endpoint(route).question)}
          resume={resume}
        />
        {children.length > 0 && (
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {children.map((child, i) => (
              <Box
                component="li"
                key={endpoint(child.route).question}
                sx={{
                  position: 'relative',
                  pl: 3.25,
                  '@media (max-width: 374px)': {
                    pl: 2,
                    '&&::before, &&::after': { left: 6 },
                    '&&::before': { width: 10 },
                  },
                  pt: 1.5,
                  '&::before, &::after': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 10,
                    borderLeft: 2,
                    borderColor: 'primary.main',
                    opacity: 0.55,
                  },
                  '&::before': {
                    height: 44,
                    width: 16,
                    borderBottom: 2,
                    borderBottomColor: 'primary.main',
                    borderBottomLeftRadius: 14,
                  },
                  '&::after': {
                    top: i === children.length - 1 ? 0 : 30,
                    bottom: 0,
                    display: i === children.length - 1 ? 'none' : 'block',
                  },
                }}
              >
                {node(child)}
              </Box>
            ))}
          </Box>
        )}
      </>
    );
  }
  return (
    <Stack gap={2}>
      {roots.map((root) => (
        <div key={JSON.stringify(pathKeys(root.route))}>{node(root)}</div>
      ))}
    </Stack>
  );
}

export function Exploration({
  title,
  current,
  memory,
  resume,
}: {
  title: string;
  current?: ReadingPath;
  memory: Memory;
  resume: Resume;
}) {
  const { t } = useCopy();
  const { recent, paths, warning, toggle, clear } = memory;
  const [map, showMap] = useState(!current && (paths.length > 0 || !!warning));
  const [confirm, ask] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const saved = current && paths.some((path) => samePath(path, current));
  const others = recent.filter((item) => !current || !samePath(item, current));
  return (
    <DialogContent sx={{ px: { xs: 2.5, sm: 4 }, pt: 2, pb: 2, overflowWrap: 'anywhere' }}>
      <Stack gap={2}>
        <Stack gap={0.75} alignItems="start">
          <StatusBadge tone="warning" label={t('topicDraft')} />
          <Typography
            id={title}
            ref={heading}
            variant="h4"
            component="h2"
            tabIndex={-1}
            sx={{ outline: 'none', fontSize: { xs: 24, sm: 28 } }}
          >
            {t('journeyOpen')}
          </Typography>
        </Stack>
        <Stack direction="row" role="group" aria-label={t('journeyOpen')} gap={1}>
          {[false, true].map((value) => (
            <Button
              key={String(value)}
              aria-pressed={map === value}
              variant={map === value ? 'contained' : 'outlined'}
              onClick={() => {
                showMap(value);
                ask(false);
              }}
              startIcon={value ? <MapIcon /> : <RouteIcon />}
              sx={{ minHeight: 46, flex: '1 1 auto', px: 1, minWidth: 0, lineHeight: 1.3 }}
            >
              {value ? t('journeyMap') + ' (' + paths.length + ')' : t('journeyRoute')}
            </Button>
          ))}
        </Stack>
        {warning && <Alert severity="warning">{t(warning)}</Alert>}
        {map ? (
          <>
            <Typography variant="body2" color="text.secondary" lineHeight={1.5}>
              {t(paths.length ? 'journeyMapHint' : 'journeyEmpty')}
            </Typography>
            <SavedMap paths={paths} resume={resume} />
            {(paths.length > 0 || warning === 'journeyOutdated') &&
              (confirm ? (
                <Stack direction="row" gap={1}>
                  <Button sx={{ minHeight: 44 }} onClick={() => ask(false)}>
                    {t('journeyCancel')}
                  </Button>
                  <Button
                    sx={{ minHeight: 44 }}
                    color="error"
                    onClick={() => {
                      clear();
                      ask(false);
                    }}
                  >
                    {t('journeyConfirm')}
                  </Button>
                </Stack>
              ) : (
                <Button sx={{ minHeight: 44, alignSelf: 'start' }} onClick={() => ask(true)}>
                  {t('journeyClear')}
                </Button>
              ))}
          </>
        ) : (
          <>
            {!current && !others.length && <Typography>{t('journeyNoPath')}</Typography>}
            {current && (
              <>
                <Typography variant="body2" color="text.secondary">
                  {t('journeyIntro')}
                </Typography>
                <Stack>
                  {steps(current).map((route, i) => (
                    <Box key={endpoint(route).question}>
                      {i > 0 && (
                        <Box
                          sx={{
                            ml: '26px',
                            height: 14,
                            borderLeft: '2px dashed',
                            borderColor: 'primary.main',
                            opacity: 0.6,
                          }}
                        />
                      )}
                      <Step
                        route={route}
                        resume={resume}
                        current={i === current.links.length}
                        number={i + 1}
                      />
                    </Box>
                  ))}
                </Stack>
                <Button
                  variant={saved ? 'outlined' : 'contained'}
                  startIcon={saved ? <Bookmark /> : <BookmarkOutline />}
                  sx={{ minHeight: 48 }}
                  onClick={() => toggle(current)}
                >
                  {t(saved ? 'journeyUnsave' : 'journeySave')}
                </Button>
                {saved && (
                  <Typography role="status" variant="body2" fontWeight={700} color="primary.main">
                    {t('journeySavedHint')}
                  </Typography>
                )}
              </>
            )}
            {others.length > 0 && (
              <>
                <Divider />
                <Stack gap={1.25}>
                  <Typography variant="h6" component="h3">
                    {t('journeyRecent')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('journeyRecentHint')}
                  </Typography>
                  {others.map((route) => (
                    <Step
                      key={JSON.stringify(pathKeys(route))}
                      recent
                      route={route}
                      resume={resume}
                      saved={paths.some((item) => samePath(item, route))}
                    />
                  ))}
                </Stack>
              </>
            )}
          </>
        )}
        <Typography variant="body2" lineHeight={1.5} color="text.secondary">
          {t('journeyTab')}
        </Typography>
      </Stack>
    </DialogContent>
  );
}
