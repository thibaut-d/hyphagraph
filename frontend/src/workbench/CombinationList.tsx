import { useId } from 'react';
import { ButtonBase, Divider, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import type { DossierCombination, DossierCombinations, DossierOption } from './model';
import { useCopy } from './useCopy';

export function CombinationList({
  data,
  selected,
  open,
}: {
  data: DossierCombinations;
  selected: DossierOption[];
  open: (item: DossierCombination, button: HTMLElement) => void;
}) {
  const { t } = useCopy();
  const prefix = useId();
  const isSelected = (item: DossierCombination) =>
    selected.length === 2 &&
    item.members.every((name) => selected.some((option) => option.name === name));
  const match = data.trials.find(isSelected);
  const trials = match ? [match, ...data.trials.filter((item) => item !== match)] : data.trials;

  function row(item: DossierCombination) {
    const id = prefix + item.question;
    return (
      <ButtonBase
        key={item.question}
        aria-label={t('optDetails', { name: t(item.question) })}
        aria-describedby={[id, ...item.outcomes.map((key) => id + key)].join(' ')}
        onClick={(event) => open(item, event.currentTarget)}
        sx={{
          width: '100%',
          py: 1.5,
          textAlign: 'left',
          borderRadius: 1,
          justifyContent: 'start',
          '&:hover': { bgcolor: 'action.hover' },
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <Stack component="span" width="100%" gap={0.75}>
          <Stack
            component="span"
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <Typography component="span" fontWeight={700} lineHeight={1.35}>
              {t(item.question)}
            </Typography>
            <Next color="primary" fontSize="small" />
          </Stack>
          <Typography
            id={id}
            component="span"
            variant="body2"
            color="text.secondary"
            lineHeight={1.4}
          >
            {t(item.context)}
          </Typography>
          {item.outcomes.map((key, i) => (
            <Stack key={key} id={id + key} component="span" direction="row" gap={1}>
              <Typography
                component="span"
                variant="body2"
                fontWeight={700}
                sx={{ width: '5.25em', flexShrink: 0 }}
              >
                {t(data.scope[i][1])}
              </Typography>
              <Typography component="span" variant="body2" lineHeight={1.45}>
                {t(key)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </ButtonBase>
    );
  }

  return (
    <Stack gap={1}>
      {selected.length === 2 && (
        <Stack gap={0.5} p={1.5} mb={0.75} sx={{ bgcolor: 'background.default', borderRadius: 2 }}>
          <Typography variant="body2" fontWeight={700}>
            {t('assocSelected')} · {selected.map((item) => t(item.shortName)).join(' + ')}
          </Typography>
          <Typography variant="body2" lineHeight={1.45}>
            {t(match ? 'assocMatched' : 'assocUnknown')}
          </Typography>
        </Stack>
      )}
      <Typography component="h3" color="primary.main" fontWeight={700}>
        {t('assocTested')}
      </Typography>
      <Stack divider={<Divider />}>{trials.map(row)}</Stack>
      <Divider />
      <Typography component="h3" mt={0.75} fontWeight={700}>
        {t('assocSeparate')}
      </Typography>
      {row(data.separateExample)}
    </Stack>
  );
}
