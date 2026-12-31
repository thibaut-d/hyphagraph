import { Box, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { comparisonText, physicianExplanation } from './physicianReading';
import { discoverySelection } from './discoveryLinks';
import type { Language } from './discovery';
import type { StudyDetail } from './studyReading';

export function PhysicianSummary({ study, lang }: { study: StudyDetail; lang: Language }) {
  const fr = lang === 'fr';
  const [params] = useSearchParams();
  const reading = physicianExplanation(study.slug);
  if (reading) {
    const follow = new URLSearchParams({
      mode: 'physician',
      topic: 'resistance-exercise',
      ...discoverySelection(params),
    });
    return (
      <Stack gap={1.5} data-physician-reading={study.slug}>
        {reading.answer[lang].split('\n\n').map((part, i) => (
          <Typography key={i} sx={{ lineHeight: 1.6 }}>
            {part}
          </Typography>
        ))}
        <Box sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5 }}>
          <Typography fontWeight={700} variant="body2">
            {fr ? 'Comment interpréter ces résultats ?' : 'How should I interpret this?'}
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5, lineHeight: 1.55 }}>
            {reading.limits[lang]}
          </Typography>
        </Box>
        {study.slug === 'maximal-strength' && (
          <Link component={RouterLink} to={'/?' + follow} sx={{ py: 1, fontWeight: 600 }}>
            {fr
              ? 'Et pour la marche et la gêne au quotidien ?'
              : 'What about walking and the impact on daily life?'}
          </Link>
        )}
      </Stack>
    );
  }
  const comparisons = comparisonText(study, lang);
  if (!comparisons) return <Typography>{study.answer[lang]}</Typography>;
  return (
    <Stack gap={1.5} data-study-comparisons="">
      {comparisons.map(({ label, explanation, pin }) => (
        <Box key={pin.relation}>
          <Typography fontWeight={700}>{label}</Typography>
          <Typography variant="body2" sx={{ my: 0.5 }} color="text.secondary">
            {pin.timeframe[lang]} · {fr ? 'Comparaison' : 'Comparator'} · {pin.comparator[lang]}
          </Typography>
          <Typography>{explanation}</Typography>
        </Box>
      ))}
    </Stack>
  );
}
