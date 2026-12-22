import { useContext } from 'react';
import { createPortal } from 'react-dom';
import { alpha } from '@mui/material/styles';
import {
  Box,
  Button,
  ButtonBase,
  Divider,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Card from '@mui/icons-material/ArticleOutlined';
import Evidence from '@mui/icons-material/HubOutlined';
import Edit from '@mui/icons-material/EditNoteRounded';
import Search from '@mui/icons-material/SearchRounded';
import Home from '@mui/icons-material/HomeOutlined';
import Back from '@mui/icons-material/ArrowBackRounded';
import { PageSlots } from '../components/layout/PageSlots';
import { useCopy } from './useCopy';
import type { ReadingMode } from './model';

export type Destination = ReadingMode | 'studio';
const destinationIcons = { practitioner: Card, researcher: Evidence, studio: Edit };

export function DestinationIcon({ id, size = 24 }: { id: Destination; size?: number }) {
  const Icon = destinationIcons[id];
  return <Icon sx={{ fontSize: size }} />;
}

/** Both layouts move the same selection between two readings and a separate workspace. */
export function WorkbenchNavigation({
  active,
  measurements,
  select,
  search,
  home,
  returnToInbox,
  returnToSummary,
}: {
  active: Destination;
  measurements?: boolean;
  select: (destination: Destination) => void;
  search: () => void;
  home?: () => void;
  returnToInbox?: boolean;
  returnToSummary?: boolean;
}) {
  const { t } = useCopy();
  const slots = useContext(PageSlots);
  const large = useMediaQuery(useTheme().breakpoints.up('lg'));
  const sidebar = large && !!slots.navigation;
  const item = (id: Destination) => {
    const selected = active === id;
    const prefix = measurements && id !== 'studio' ? 'pair_' : '';
    return (
      <ButtonBase
        key={id}
        aria-label={t(prefix + 'dest_' + id)}
        aria-pressed={selected}
        onClick={() => select(id)}
        sx={{
          flex: sidebar ? undefined : 1,
          minWidth: 0,
          minHeight: sidebar ? 68 : 60,
          px: sidebar ? 1.5 : 0.25,
          py: 0.75,
          gap: sidebar ? 1.6 : 0.25,
          flexDirection: sidebar ? 'row' : 'column',
          justifyContent: sidebar ? 'start' : 'center',
          textAlign: sidebar ? 'left' : 'center',
          borderRadius: 2,
          color: selected ? 'primary.main' : 'text.secondary',
          bgcolor: (theme) => (selected ? alpha(theme.palette.primary.main, 0.1) : 'transparent'),
          '&:hover': { bgcolor: selected ? undefined : 'action.hover' },
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <DestinationIcon id={id} size={sidebar ? 24 : 22} />
        <Stack component="span" gap={0.25}>
          <Typography
            component="span"
            fontSize={sidebar ? 16 : 13}
            fontWeight={700}
            lineHeight={1.3}
            color={selected ? 'primary.main' : sidebar ? 'text.primary' : 'text.secondary'}
          >
            {t(prefix + 'short_' + id)}
          </Typography>
          {sidebar && (
            <Typography component="span" variant="body2" color="text.secondary">
              {t(prefix + 'hint_' + id)}
            </Typography>
          )}
        </Stack>
      </ButtonBase>
    );
  };
  const destinations = (
    <Stack
      component={sidebar ? 'div' : 'nav'}
      aria-label={sidebar ? undefined : t('navTitle')}
      direction={sidebar ? 'column' : 'row'}
      gap={0.65}
      sx={
        sidebar
          ? { px: 2, py: 1 }
          : {
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: (theme) => theme.zIndex.appBar,
              bgcolor: 'background.paper',
              borderTop: 1,
              borderColor: 'divider',
              px: 1,
              pt: 0.75,
              pb: 'calc(6px + env(safe-area-inset-bottom))',
              '& > *': { maxWidth: 500 },
              justifyContent: 'center',
            }
      }
    >
      {sidebar && (
        <Typography variant="body2" fontWeight={700} color="text.secondary" sx={{ px: 1.5, py: 1 }}>
          {t('navRead')}
        </Typography>
      )}
      <Stack
        role="group"
        aria-label={t('readingMode')}
        direction={sidebar ? 'column' : 'row'}
        gap={0.65}
        sx={{ flex: sidebar ? undefined : 2 }}
      >
        {item('practitioner')}
        {item('researcher')}
      </Stack>
      <Divider orientation={sidebar ? 'horizontal' : 'vertical'} flexItem sx={{ my: 1 }} />
      {sidebar && (
        <Typography variant="body2" fontWeight={700} color="text.secondary" sx={{ px: 1.5, py: 1 }}>
          {t('navContribute')}
        </Typography>
      )}
      {item('studio')}
    </Stack>
  );
  const backLabel = t(
    returnToSummary ? 'subBack' : returnToInbox ? 'nfBack' : home ? 'homeBack' : 'change',
  );
  const field = (
    <Button
      onClick={home ?? search}
      aria-label={backLabel}
      title={backLabel}
      sx={{
        bgcolor: 'background.paper',
        borderRadius: 8,
        minHeight: 44,
        minWidth: 44,
        maxWidth: 560,
        width: '100%',
        justifyContent: { xs: 'center', sm: 'start' },
        gap: 0.8,
        px: { xs: 0.5, sm: 2 },
        whiteSpace: 'nowrap',
        '@media(max-width:349px)': { width: 44 },
      }}
    >
      {returnToInbox || returnToSummary ? (
        <Back fontSize="small" />
      ) : home ? (
        <Home fontSize="small" />
      ) : (
        <Search fontSize="small" />
      )}
      <Box
        component="span"
        sx={{
          display: { xs: 'inline', sm: 'none' },
          '@media(max-width:349px)': { display: 'none' },
          ...((returnToInbox || returnToSummary) && {
            '@media(max-width:379px)': { display: 'none' },
          }),
        }}
      >
        {t(
          returnToSummary ? 'subShort' : returnToInbox ? 'nfTitle' : home ? 'homeBack' : 'question',
        )}
      </Box>
      <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, color: 'text.secondary' }}>
        {backLabel}
      </Box>
    </Button>
  );
  return (
    <>
      {slots.search ? createPortal(field, slots.search) : field}
      {sidebar && slots.navigation ? createPortal(destinations, slots.navigation) : destinations}
    </>
  );
}
