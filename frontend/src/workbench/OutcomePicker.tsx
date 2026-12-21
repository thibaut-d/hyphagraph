import { MenuItem, TextField } from '@mui/material';
import type { ReadingProps } from './Reading';
import { groupFor, selectFinding } from './reportSets';
import { useCopy } from './useCopy';

// The same assertion drives the three readings. Selecting a criterion moves
// the focus without widening an explicitly isolated graph or its export.
export function OutcomePicker({
  q,
  selection,
  change,
}: Pick<ReadingProps, 'q' | 'selection' | 'change'>) {
  const { t } = useCopy();
  const map = q.reviewMap;
  if (!map || map.groups.length < 2) return null;
  const current = groupFor(map, selection.focus);
  return (
    <TextField
      select
      fullWidth
      size="small"
      label={t('outcome') + ' · ' + (map.groups.indexOf(current) + 1) + ' / ' + map.groups.length}
      value={current.findings[0]}
      onChange={(event) => {
        const focus = event.target.value;
        if (!current.findings.includes(focus))
          change({ ...selectFinding(q, selection, focus), outcomeOpen: true }, true);
      }}
      sx={{
        mt: 0.5,
        mb: 1.5,
        maxWidth: 560,
        '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' },
        '& .MuiSelect-select': { py: 1.4, whiteSpace: 'normal', height: 'auto', fontWeight: 700 },
      }}
    >
      {map.groups.map((group) => (
        <MenuItem
          key={group.label}
          value={group.findings[0]}
          sx={{ minHeight: 44, whiteSpace: 'normal' }}
        >
          {t(group.label)}
        </MenuItem>
      ))}
    </TextField>
  );
}
