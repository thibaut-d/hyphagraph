import { Box, Button, Stack, Typography } from '@mui/material';
import Arrow from '@mui/icons-material/ArrowDownwardRounded';
import { useTranslation } from 'react-i18next';
import { GraphFlow } from './GraphFlow';
import { questionLabels } from './questionLabels';
import { focusQuestionPart } from './topicNavigation';
import { studyFlags, type StudyReading } from './studyReading';

type Props = {
  selection: Extract<StudyReading, { stale: false }>;
  picked?: string;
  onPick: (id: string) => void;
  onSummary: () => void;
};

// A projection of the two verified relations, not a search for similar titles.
// The results can come from the same publication, even from the same table.
export function QuestionGraph({ selection, picked, onPick, onSummary }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const { study, results } = selection;
  const labels = questionLabels(results, lang, t('study.comparator'));
  const { correction, retracted, flagged } = studyFlags(study);
  return (
    <Box
      component="section"
      id="question-graph"
      tabIndex={-1}
      aria-label={t('study.graph')}
      sx={{ scrollMarginTop: 96 }}
    >
      <GraphFlow>
        <Box
          data-hub
          sx={{
            bgcolor: 'background.paper',
            p: 1.75,
            borderRadius: 2,
            border: 1,
            borderColor: 'divider',
          }}
        >
          <Typography color="primary" fontWeight={700} variant="body2">
            {t('study.graph')}
          </Typography>
          <Typography component="h2" variant="h6" sx={{ mt: 0.5, lineHeight: 1.3 }}>
            {study.question[lang]}
          </Typography>
        </Box>
        <Button
          data-node
          aria-pressed="true"
          variant="contained"
          onClick={onSummary}
          sx={{ minHeight: 48, flexDirection: 'column' }}
        >
          {t('study.summary')}
          {(flagged || retracted) && (
            <span>{t(retracted ? 'topicGraph.retraction' : 'topicGraph.notes')}</span>
          )}
        </Button>
        <Stack gap={1.5}>
          {results.map(({ pin }, index) => (
            <Button
              key={pin.relation}
              data-group={pin.relation}
              aria-current={picked === pin.relation || undefined}
              aria-controls={'finding-' + pin.relation}
              onClick={() => {
                onPick(pin.relation);
                // Let the previous passage collapse before measuring the next one.
                requestAnimationFrame(() => focusQuestionPart('finding-' + pin.relation, true));
              }}
              endIcon={<Arrow />}
              variant="outlined"
              sx={{
                justifyContent: 'space-between',
                bgcolor: picked === pin.relation ? 'action.selected' : 'background.paper',
                textAlign: 'left',
                py: 1.25,
                px: 1.75,
              }}
            >
              <Stack component="span" gap={0.25}>
                <Typography component="span" fontWeight={700}>
                  {labels[index] ?? pin.author + ' · ' + pin.year}
                </Typography>
                {labels[index] && (
                  <Typography component="span" variant="body2" color="text.primary">
                    {pin.author} · {pin.year}
                  </Typography>
                )}
                <Typography component="span" variant="body2" color="text.primary">
                  {pin.timeframe[lang]}
                </Typography>
                <Typography component="span" variant="body2" color="text.secondary">
                  PMID {pin.pmid}
                </Typography>
                {correction?.article === pin.pmid && (
                  <Typography component="span" variant="body2" color="warning.main">
                    {t('study.corrected')}
                  </Typography>
                )}
              </Stack>
            </Button>
          ))}
        </Stack>
      </GraphFlow>
    </Box>
  );
}
