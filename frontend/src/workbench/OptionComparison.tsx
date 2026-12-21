import { useState } from 'react';
import {
  alpha,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import type {
  DossierArticle,
  DossierGoal,
  DossierCriterion,
  DossierOption,
  DossierGroup,
} from './model';
import { useCopy } from './useCopy';
import { OutcomeButton } from './PriorityOptions';

type Inspect = (option: DossierOption, button: HTMLElement, result?: DossierArticle) => void;

export function GoalChooser({
  goals,
  index,
  choose,
}: {
  goals: DossierGoal[];
  index: number;
  choose: (index: number) => void;
}) {
  const { t } = useCopy();
  return (
    <ToggleButtonGroup
      exclusive
      fullWidth
      value={index}
      onChange={(_, next: number | null) => {
        if (next !== null) choose(next);
      }}
      aria-label={t('optGoalLabel')}
      sx={{
        bgcolor: 'background.default',
        p: 0.5,
        borderRadius: 2,
        gap: 0.25,
        '& .MuiToggleButtonGroup-grouped': {
          border: 0,
          m: 0,
          borderRadius: '12px !important',
          minHeight: 44,
          px: 0.25,
          py: 0.5,
          fontSize: { xs: 13, sm: 14 },
          textTransform: 'none',
          fontWeight: 700,
          color: 'text.primary',
          lineHeight: 1.2,
          '&.Mui-selected, &.Mui-selected:hover': {
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
          },
          '&.Mui-focusVisible': {
            outline: '2px solid',
            outlineOffset: 2,
            outlineColor: 'primary.main',
          },
        },
        '@media (max-width: 355px)': { display: 'grid', gridTemplateColumns: '1fr 1fr' },
      }}
    >
      {goals.map((goal, i) => (
        <ToggleButton key={goal.label} value={i}>
          {t(goal.label)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export function OptionPicker({
  goal,
  nameFirst = false,
  options,
  selected,
  select,
  inspect,
}: {
  goal?: DossierGoal;
  nameFirst?: boolean;
  options: DossierOption[];
  selected: DossierOption[];
  select: (next: DossierOption[]) => void;
  inspect: Inspect;
}) {
  const { t } = useCopy();
  const [all, showAll] = useState(false);
  // A change of goal must never hide an already selected treatment.
  const visible =
    goal && !all
      ? options.filter((option) => goal.featured.includes(option.name) || selected.includes(option))
      : options;
  return (
    <Stack>
      {goal && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Typography variant="body2" fontWeight={700}>
            {!all && visible.length > goal.featured.length
              ? t('optRetained', { n: goal.featured.length })
              : t('optExamples', { n: visible.length })}
          </Typography>
          <Button
            size="small"
            sx={{ minHeight: 44 }}
            aria-expanded={all}
            onClick={() => showAll(!all)}
          >
            {all ? t('optShowFocus') : t('optShowAll', { n: options.length })}
          </Button>
        </Stack>
      )}
      <Stack divider={<Divider />}>
        {visible.map((option, index) => {
          const title = t(nameFirst ? option.name : option.context);
          const description = t(nameFirst ? option.context : option.name);
          const result = goal?.criterion[2][option.name];
          if (goal && !result) throw Error('Missing outcome for ' + option.name);
          const checked = selected.includes(option);
          const full = !checked && selected.length === 2;
          return (
            <Stack key={option.name}>
              {option.category && option.category !== visible[index - 1]?.category && (
                <Typography
                  component="h3"
                  variant="body2"
                  fontWeight={700}
                  color="text.secondary"
                  pt={goal && index === 0 ? 0.25 : 1.25}
                  pb={0.5}
                >
                  {t(option.category)}
                </Typography>
              )}
              <Stack
                direction="row"
                alignItems="center"
                sx={(theme) => ({
                  bgcolor: checked ? alpha(theme.palette.primary.main, 0.09) : undefined,
                  borderRadius: 1,
                })}
              >
                <FormControlLabel
                  sx={{ m: 0, flex: 1, minWidth: 0, py: goal ? 1 : 1.5, gap: 0.5 }}
                  disableTypography
                  control={
                    <Checkbox
                      slotProps={{
                        input: {
                          'aria-label': [
                            title,
                            description,
                            ...(result ? [t(result.summary)] : []),
                          ].join(' · '),
                        },
                      }}
                      checked={checked}
                      disabled={full}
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
                    <Stack component="span" gap={0.25}>
                      <Typography component="span" lineHeight={1.3} fontWeight={700}>
                        {title}
                      </Typography>
                      <Typography
                        component="span"
                        variant="body2"
                        lineHeight={1.4}
                        color="text.secondary"
                      >
                        {description}
                      </Typography>
                      {result && (
                        <Typography
                          variant="body2"
                          component="span"
                          lineHeight={1.4}
                          fontWeight={600}
                        >
                          {t(result.summary)}
                        </Typography>
                      )}
                    </Stack>
                  }
                />
                <IconButton
                  color="primary"
                  aria-label={t('optDetails', { name: t(option.name) })}
                  sx={{ width: 44, height: 44 }}
                  onClick={(e) =>
                    inspect(
                      option,
                      e.currentTarget,
                      goal && result ? { question: goal.criterion[1], ...result } : undefined,
                    )
                  }
                >
                  <Next />
                </IconButton>
              </Stack>
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}

const generalCriteria = [
  ['when', 'optWhen'],
  ['benefit', 'optBenefit'],
  ['limit', 'optLimit'],
  ['access', 'optAccess'],
] as const;

export function OptionComparison({
  presentation,
  pair,
  priorities = [],
  inspect,
  format,
}: {
  presentation?: DossierGroup['presentation'];
  pair: DossierOption[];
  priorities?: DossierGoal[];
  inspect: Inspect;
  format: (rate: number) => string;
}) {
  const { t } = useCopy();

  const criteria: readonly DossierCriterion[] = presentation?.criteria ?? generalCriteria;

  function describe(option: DossierOption, criterion: DossierCriterion) {
    const [field] = criterion;
    if (criterion[0] === 'outcome') {
      return <OutcomeButton option={option} criterion={criterion} inspect={inspect} />;
    }
    const key =
      criterion[0] === 'practical'
        ? (option.adverseEffects ?? option.access)
        : option[criterion[0]];
    if (!key) throw Error('Missing ' + field + ' for ' + option.name);
    const row = option.readings.find((r) => r.rates)?.rates?.rows[0];
    if (field !== 'benefit' || !row) return t(key);
    const value = t(option.benefit, { first: format(row[1]), second: format(row[2]) });
    return presentation ? (
      <Stack gap={0.5}>
        <Typography component="span" fontSize="inherit" fontWeight={700} lineHeight="inherit">
          {value}
        </Typography>
        <Typography component="span" variant="body2" color="text.secondary">
          {t(row[0])}
        </Typography>
      </Stack>
    ) : (
      value
    );
  }

  return (
    <Table
      stickyHeader
      size="small"
      aria-label={t(presentation?.comparison ?? 'optTitle')}
      sx={{
        tableLayout: 'fixed',
        '& td, & th': { border: 0, textTransform: 'none' },
        '& tbody td': {
          verticalAlign: 'top',
          fontSize: { xs: 15, sm: 16 },
          lineHeight: 1.45,
          py: 1.25,
          px: 1.25,
        },
        '& td:first-of-type': { pl: 0 },
        '& td:last-of-type': { pr: 0, borderLeft: 1, borderColor: 'divider' },
      }}
    >
      <TableHead>
        <TableRow>
          {pair.map((option) => (
            <TableCell
              key={option.name}
              align="center"
              scope="col"
              sx={{ pt: 0.5, pb: 0, px: 0, bgcolor: 'background.paper', color: 'text.primary' }}
            >
              <Typography fontWeight={700} fontSize={{ xs: 16, sm: 17 }} lineHeight={1.25}>
                {t(option.shortName)}
              </Typography>
              <Button
                size="small"
                endIcon={<Next />}
                sx={{ minHeight: 44, px: 1 }}
                aria-label={t(presentation?.columnAction ? 'optColumnAction' : 'optDetails', {
                  name: t(option.name),
                  action: presentation?.columnAction ? t(presentation.columnAction) : '',
                })}
                onClick={(e) => inspect(option, e.currentTarget)}
              >
                {t(presentation?.columnAction ?? 'optSources')}
              </Button>
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      {criteria.map((criterion) => (
        <TableBody
          key={criterion[1]}
          sx={
            criterion[0] === 'outcome'
              ? { '&& td': { py: 0.25, verticalAlign: 'middle' } }
              : undefined
          }
        >
          <TableRow>
            <TableCell
              colSpan={2}
              component="th"
              scope="rowgroup"
              sx={{
                px: 1.25,
                py: 0.85,
                bgcolor: 'background.default',
                fontSize: 15,
                fontWeight: 700,
                color: 'text.primary',
              }}
            >
              {t(criterion[1])}
              {priorities.length > 1 && priorities.some((g) => g.criterion === criterion) && (
                <Typography
                  component="span"
                  variant="body2"
                  color="primary.main"
                  fontWeight={700}
                  ml={1.5}
                >
                  {t('optPriority')}
                </Typography>
              )}
            </TableCell>
          </TableRow>
          <TableRow>
            {pair.map((option) => (
              <TableCell key={option.name}>{describe(option, criterion)}</TableCell>
            ))}
          </TableRow>
        </TableBody>
      ))}
    </Table>
  );
}
