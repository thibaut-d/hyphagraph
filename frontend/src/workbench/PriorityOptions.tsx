import { useState, type ReactNode } from 'react';
import {
  alpha,
  Button,
  ButtonBase,
  Checkbox,
  Divider,
  FormControlLabel,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import Add from '@mui/icons-material/AddRounded';
import Close from '@mui/icons-material/CloseRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import type { DossierArticle, DossierGoal, DossierOption } from './model';
import { useCopy } from './useCopy';

type Inspect = (option: DossierOption, button: HTMLElement, result?: DossierArticle) => void;

export function PriorityBar({
  goals,
  active,
  change,
  children,
}: {
  goals: DossierGoal[];
  active: DossierGoal[];
  change: (next: DossierGoal[]) => void;
  children: ReactNode;
}) {
  const { t } = useCopy();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const remaining = goals.filter((item) => !active.includes(item));
  const multiple = active.length > 1;
  return (
    <Stack
      direction={multiple ? 'row' : 'column'}
      gap={0.75}
      alignItems={multiple ? 'center' : 'stretch'}
      flexWrap="wrap"
    >
      {multiple
        ? active.map((item) => (
            <Button
              key={item.label}
              variant="contained"
              endIcon={<Close />}
              aria-label={t('optRemoveGoal', { goal: t(item.label) })}
              sx={{ minHeight: 44, px: 1.5, '& .MuiButton-endIcon': { ml: 0.75 } }}
              onClick={() => change(active.filter((g) => g !== item))}
            >
              {t(item.label)}
            </Button>
          ))
        : children}
      {remaining.length > 0 && (
        <Button
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          aria-label={t('optAddGoal')}
          sx={{
            minHeight: 44,
            minWidth: 44,
            alignSelf: multiple ? 'center' : 'start',
            px: multiple ? 0 : 1,
          }}
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          <Add fontSize="small" sx={{ mr: multiple ? 0 : 0.5 }} />
          {!multiple && t('optAddGoal')}
        </Button>
      )}
      <Menu
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        slotProps={{ list: { 'aria-label': t('optMenu') } }}
      >
        {remaining.map((item) => (
          <MenuItem
            key={item.label}
            sx={{ minHeight: 48, minWidth: 205 }}
            onClick={() => {
              setAnchor(null);
              change([...active, item]);
            }}
          >
            {t(item.criterion[1])}
          </MenuItem>
        ))}
      </Menu>
    </Stack>
  );
}

export function OutcomeButton({
  option,
  criterion,
  inspect,
  label,
}: {
  option: DossierOption;
  criterion: DossierGoal['criterion'];
  inspect: Inspect;
  label?: string;
}) {
  const { t } = useCopy();
  const heading = criterion[1];
  const result = criterion[2][option.name];
  if (!result) throw Error('Missing ' + heading + ' for ' + option.name);
  return (
    <ButtonBase
      aria-label={t('optOutcomeLink', {
        name: t(option.name),
        goal: t(heading),
        result: t(result.summary),
      })}
      onClick={(event) => inspect(option, event.currentTarget, { question: heading, ...result })}
      sx={{
        width: '100%',
        minHeight: 44,
        py: 0.75,
        gap: label ? 0.75 : 0.25,
        justifyContent: 'space-between',
        textAlign: 'left',
        font: 'inherit',
        color: 'text.primary',
        borderRadius: 1,
        '&:hover': { bgcolor: 'action.hover' },
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
      }}
    >
      {label && (
        <Typography component="span" variant="body2" fontWeight={700} sx={{ minWidth: '5.25em' }}>
          {label}
        </Typography>
      )}
      <span style={{ flex: 1 }}>{t(result.summary)}</span>
      <Next color="primary" sx={{ fontSize: 18 }} />
    </ButtonBase>
  );
}

export function PriorityOptions({
  active,
  options,
  selected,
  select,
  inspect,
}: {
  active: DossierGoal[];
  options: DossierOption[];
  selected: DossierOption[];
  select: (next: DossierOption[]) => void;
  inspect: Inspect;
}) {
  const { t } = useCopy();
  const [expanded, setExpanded] = useState(false);
  // A signal for each outcome says nothing about a joint response in a participant.
  const matches = options.filter((option) =>
    active.every((item) => item.benefitSignals.includes(option.name)),
  );
  const others = options.filter((option) => !matches.includes(option));
  const retained = others.filter((option) => selected.includes(option));

  function rows(items: DossierOption[]) {
    return (
      <Stack divider={<Divider />}>
        {items.map((option, index) => {
          const checked = selected.includes(option);
          return (
            <Stack
              key={option.name}
              sx={(theme) => ({
                py: 0.75,
                mx: -1,
                px: 1,
                bgcolor: checked ? alpha(theme.palette.primary.main, 0.08) : undefined,
                borderRadius: 1,
              })}
            >
              {option.category && option.category !== items[index - 1]?.category && (
                <Typography variant="body2" color="text.secondary" fontWeight={700}>
                  {t(option.category)}
                </Typography>
              )}
              <FormControlLabel
                disableTypography
                sx={{ m: 0, minHeight: 48, py: 0.5 }}
                control={
                  <Checkbox
                    checked={checked}
                    disabled={!checked && selected.length === 2}
                    sx={{ width: 44, height: 44 }}
                    onChange={() =>
                      select(
                        options.filter((item) =>
                          item === option ? !checked : selected.includes(item),
                        ),
                      )
                    }
                  />
                }
                label={
                  <Stack component="span">
                    <Typography component="span" fontWeight={700}>
                      {t(option.name)}
                    </Typography>
                    <Typography component="span" variant="body2" lineHeight={1.4}>
                      {t(option.priorityContext ?? option.context)}
                    </Typography>
                  </Stack>
                }
              />
              <Stack divider={<Divider />} sx={{ fontSize: 14, lineHeight: 1.35 }}>
                {active.map((item) => (
                  <OutcomeButton
                    key={item.label}
                    label={t(item.label)}
                    criterion={item.criterion}
                    option={option}
                    inspect={inspect}
                  />
                ))}
              </Stack>
            </Stack>
          );
        })}
      </Stack>
    );
  }
  return (
    <Stack gap={0.5}>
      <Typography variant="body1" component="h3" fontWeight={700} aria-live="polite">
        {t(matches.length ? 'optJointTitle' : 'optJointEmpty')}
      </Typography>
      {matches.length > 0 && (
        <Typography variant="body2" lineHeight={1.4} color="text.secondary">
          {t('optJointNote')}
        </Typography>
      )}
      {rows(matches)}
      {others.length > retained.length && matches.length > 0 && (
        <Button
          aria-expanded={expanded}
          sx={{ alignSelf: 'start', minHeight: 44 }}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? t('optFewerOptions')
            : t('optMoreOptions', { n: others.length - retained.length })}
        </Button>
      )}
      {(expanded || retained.length > 0 || !matches.length) && (
        <>
          <Typography component="h3" fontWeight={700}>
            {t('optOtherTitle')}
          </Typography>
          {rows(expanded || !matches.length ? others : retained)}
        </>
      )}
      <Typography variant="body2" lineHeight={1.5} color="text.secondary" mt={1}>
        {t('optReviewGoal')}
      </Typography>
    </Stack>
  );
}
