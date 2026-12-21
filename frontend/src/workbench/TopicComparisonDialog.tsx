import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import { ComparisonAnswer } from './ComparisonAnswer';
import { Citation } from './ComparisonCitation';
import Compare from '@mui/icons-material/CompareArrowsRounded';
import type { ConceptIndex, TopicComparison } from './model';
import {
  comparisonEntries,
  comparisonScope,
  initialTopics,
  studyContrast,
} from './topicComparison';
import { useCopy } from './useCopy';

function DirectContrast({ data }: { data: TopicComparison['contrast'] }) {
  const { t, lang } = useCopy();
  const percent = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 });
  return (
    <Stack gap={1.3}>
      <Typography component="h3" fontSize={18} lineHeight={1.35} fontWeight={700}>
        {t(data.heading)}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('tcStudy')} · {data.study.author} · {data.study.year}
      </Typography>
      {studyContrast(data).map((row) => (
        <Stack key={row.label} gap={1}>
          <Divider />
          <Typography fontWeight={700}>{t(row.label)}</Typography>
          {row.counts.map(({ count, total }, i) => (
            <Box
              key={data.topics[i]}
              sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0,1fr) auto',
                alignItems: 'center',
                gap: 1,
              }}
            >
              <Typography lineHeight={1.35}>{t(data.topics[i])}</Typography>
              <Box textAlign="right">
                <Typography color="primary" fontWeight={700} fontSize={17}>
                  {percent.format(count / total)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('cgCount', { count, total })}
                </Typography>
              </Box>
              <Box
                aria-hidden
                sx={{
                  gridColumn: '1 / -1',
                  height: 5,
                  bgcolor: 'action.selected',
                  borderRadius: 3,
                }}
              >
                <Box
                  sx={{
                    width: (100 * count) / total + '%',
                    height: '100%',
                    bgcolor: 'primary.main',
                    borderRadius: 3,
                  }}
                />
              </Box>
            </Box>
          ))}
        </Stack>
      ))}
      <Divider />
      <Typography color="text.secondary" variant="body2">
        {t(data.limit)}
      </Typography>
      <Citation
        source={{ kind: 'study', credit: data.study.locator, url: data.study.url, language: 'en' }}
      />
    </Stack>
  );
}

const axes = ['tcSigns', 'tcInvestigations', 'tcBoth'] as const;

export function TopicComparisonDialog({
  pack,
  index,
  search,
  fromGraph,
  openArticle,
  close,
}: {
  pack: TopicComparison;
  index: ConceptIndex;
  search: string[];
  fromGraph: boolean;
  openArticle: (destination: string) => void;
  close: () => void;
}) {
  const { t } = useCopy();
  const id = useId();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [selection, setSelection] = useState(() => initialTopics(pack, search));
  const [draft, setDraft] = useState<string[]>();
  const [axis, setAxis] = useState<(typeof axes)[number]>('tcSigns');
  const [numbers, setNumbers] = useState(false);
  const entries = comparisonEntries(pack, index);
  const { contrast, pairs, complete } = comparisonScope(pack, selection);
  const highlights = pairs.filter((pair) => pair.highlight);
  const content = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const editing = !!draft;
  useLayoutEffect(() => {
    if (content.current) content.current.scrollTop = 0;
    if (document.activeElement?.getAttribute('role') !== 'tab')
      heading.current?.focus({ preventScroll: true });
  }, [axis, editing, numbers]);
  const apply = () => {
    if (!draft) return;
    setSelection(draft);
    setNumbers(false);
    setDraft(undefined);
  };
  const back = () => {
    if (draft) setDraft(undefined);
    else if (numbers) setNumbers(false);
    else close();
  };
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={back}
      aria-labelledby={id}
      slotProps={{ paper: small ? { sx: { borderRadius: 0 } } : undefined }}
    >
      <Stack
        direction="row"
        alignItems="center"
        gap={0.65}
        sx={{ px: 1.25, py: 0.75, minHeight: 60 }}
      >
        <IconButton
          aria-label={t(
            draft ? 'tcCancel' : numbers ? 'tcFold' : fromGraph ? 'tcReturn' : 'lookupBack',
          )}
          onClick={back}
          sx={{ width: 44, height: 44 }}
        >
          <Back />
        </IconButton>
        <Typography
          component="h2"
          id={id}
          ref={heading}
          tabIndex={-1}
          fontSize={19}
          lineHeight={1.2}
          fontWeight={700}
          flex={1}
          sx={{ outline: 'none' }}
        >
          {t(pack.title)}
        </Typography>
        {!draft && (
          <Button onClick={() => setDraft(selection)} sx={{ minHeight: 44 }}>
            {t('tcOptions')}
          </Button>
        )}
      </Stack>
      <Divider />
      {!draft && (
        <Tabs
          value={axis}
          variant="fullWidth"
          aria-label={t(pack.title)}
          onChange={(_, key) => {
            setAxis(key);
            setNumbers(false);
          }}
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          {axes.map((key) => (
            <Tab
              key={key}
              value={key}
              id={id + key}
              aria-controls={id + '-panel'}
              label={t(key)}
              onClick={() => setNumbers(false)}
              sx={{ minWidth: 0, px: 0.25, fontSize: 14 }}
            />
          ))}
        </Tabs>
      )}
      <DialogContent ref={content} sx={{ px: { xs: 2, sm: 3 }, py: 2, overflowWrap: 'anywhere' }}>
        {draft ? (
          <Stack gap={1.5}>
            <Typography fontWeight={700}>{t('tcChoose')}</Typography>
            <Stack divider={<Divider />}>
              {entries.map(({ topic }) => (
                <FormControlLabel
                  key={topic}
                  label={t(topic)}
                  sx={{ minHeight: 58, m: 0 }}
                  control={
                    <Checkbox
                      checked={draft.includes(topic)}
                      onChange={(_, on) =>
                        setDraft(on ? [...draft, topic] : draft.filter((v) => v !== topic))
                      }
                    />
                  }
                />
              ))}
            </Stack>
            <Button
              variant="contained"
              sx={{ minHeight: 48 }}
              disabled={draft.length < 2}
              onClick={apply}
            >
              {t(draft.length < 2 ? 'tcChoose' : 'tcApply', { n: draft.length })}
            </Button>
          </Stack>
        ) : (
          <Stack id={id + '-panel'} role="tabpanel" aria-labelledby={id + axis}>
            {axis === 'tcBoth' ? (
              <>
                <Typography fontSize={18} fontWeight={700}>
                  {t('tcPairs')}
                </Typography>
                <Typography variant="body2" color="text.secondary" mt={0.45} mb={0.65}>
                  {t(complete ? 'tcNoRate' : 'tcTwoOnly')}
                </Typography>
                <Stack divider={<Divider />}>
                  {pairs.map((pair) => (
                    <ComparisonAnswer key={pair.summary.text} pair={pair} placement="overlap" />
                  ))}
                </Stack>
                {complete && (
                  <Stack gap={0.6} pt={1.3} borderTop={1} borderColor="divider">
                    <Typography fontWeight={700}>{t('tcThree')}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t(pack.scope)}
                    </Typography>
                  </Stack>
                )}
              </>
            ) : numbers && contrast ? (
              <DirectContrast data={contrast} />
            ) : (
              <>
                {axis === 'tcInvestigations' && highlights.length > 0 ? (
                  highlights.map((pair) => <ComparisonAnswer key={pair.summary.text} pair={pair} />)
                ) : (
                  <Typography fontSize={18} fontWeight={700} mb={0.25}>
                    {t(axis === 'tcSigns' ? 'tcIntro' : 'tcExam')}
                  </Typography>
                )}
                <Stack divider={<Divider />}>
                  {entries
                    .filter((item) => selection.includes(item.topic))
                    .map((item) => {
                      const note = axis === 'tcSigns' ? item.signs : item.investigations;
                      return (
                        <Stack
                          key={item.topic}
                          component="section"
                          aria-label={t(item.topic)}
                          py={0.4}
                        >
                          <Button
                            endIcon={<Next />}
                            aria-label={t('tcRead', { topic: t(item.topic) })}
                            onClick={() => openArticle(item.destination)}
                            sx={{
                              px: 0,
                              pr: 0.5,
                              minHeight: 44,
                              justifyContent: 'space-between',
                              textAlign: 'left',
                              fontWeight: 700,
                              fontSize: 17,
                              lineHeight: 1.25,
                            }}
                          >
                            {t(item.topic)}
                          </Button>
                          <Typography lineHeight={1.43}>{t(note.text)}</Typography>
                          <Citation source={note.source} />
                        </Stack>
                      );
                    })}
                </Stack>
                {contrast && axis === 'tcSigns' && (
                  <Button
                    onClick={() => setNumbers(true)}
                    variant="outlined"
                    startIcon={<Compare />}
                    sx={{ minHeight: 46, my: 0.75 }}
                  >
                    {t('tcCompareLink')}
                  </Button>
                )}
                <Typography variant="body2" color="text.secondary" mt={1}>
                  {t('tcNoScore')}
                </Typography>
              </>
            )}
            <Typography mt={1.4} variant="caption" color="warning.main" fontWeight={700}>
              {t('sim')}
            </Typography>
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}
