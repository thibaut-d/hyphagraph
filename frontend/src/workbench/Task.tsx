import { useId, type ReactNode } from 'react';
import { Box, ListItemButton, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';

export function Task({
  title,
  eyebrow,
  description,
  icon,
  open,
}: {
  title: string;
  eyebrow?: string;
  description: string;
  icon?: ReactNode;
  open: (button: HTMLElement) => void;
}) {
  const descriptionId = useId();
  return (
    <ListItemButton
      onClick={(event) => open(event.currentTarget)}
      aria-label={eyebrow ? [eyebrow, title].join(' · ') : title}
      aria-describedby={descriptionId}
      sx={{ gap: 1.35, px: 0, py: 1.6, minHeight: 60, borderRadius: 1 }}
    >
      {icon && <Box sx={{ display: 'flex', color: 'primary.main' }}>{icon}</Box>}
      <Stack gap={0.35} minWidth={0} flex={1}>
        {eyebrow && (
          <Typography variant="body2" color="primary.main" fontWeight={700}>
            {eyebrow}
          </Typography>
        )}
        <Typography fontWeight={700} lineHeight={1.35}>
          {title}
        </Typography>
        <Typography id={descriptionId} variant="body2" color="text.secondary" lineHeight={1.45}>
          {description}
        </Typography>
      </Stack>
      <Next fontSize="small" color="primary" />
    </ListItemButton>
  );
}
