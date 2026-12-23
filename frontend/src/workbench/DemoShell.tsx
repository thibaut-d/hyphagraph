import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import Dark from '@mui/icons-material/DarkModeOutlined';
import Light from '@mui/icons-material/LightModeOutlined';
import Restart from '@mui/icons-material/RestartAltRounded';
import Hub from '@mui/icons-material/HubRounded';
import { PageSlots } from '../components/layout/PageSlots';
import i18n from '../i18n';
import { useColorMode } from '../theme';
import { WorkbenchHomeView } from '../views/WorkbenchView';
import { useCopy } from './useCopy';

export function DemoShell() {
  const { t, lang } = useCopy();
  const { mode, toggleColorMode } = useColorMode();
  const [navigation, setNavigation] = useState<HTMLElement | null>(null);
  const [search, setSearch] = useState<HTMLElement | null>(null);
  const [confirm, setConfirm] = useState(false);
  const themeAction = t(mode === 'light' ? 'demoDark' : 'demoLight');
  const nextLanguage = lang === 'fr' ? 'en' : 'fr';
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'fr' ? 'HyphaGraph · Démo' : 'HyphaGraph · Demo';
  }, [lang]);
  return (
    <PageSlots.Provider value={{ navigation, search }}>
      <Button
        onClick={() => document.getElementById('content')?.focus()}
        sx={{
          position: 'absolute',
          top: -100,
          '&:focus': { top: 0, zIndex: 1500, bgcolor: 'background.paper' },
        }}
      >
        {t('demoSkip')}
      </Button>
      <Box
        component="header"
        sx={{
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
          position: 'sticky',
          top: 0,
          zIndex: (theme) => theme.zIndex.appBar,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          mx="auto"
          maxWidth={1420}
          px={{ xs: 1.5, md: 4 }}
          py={0.75}
          gap={{ xs: 0.25, sm: 1 }}
        >
          <Hub color="primary" sx={{ display: { xs: 'none', sm: 'block' } }} />
          <Typography
            color="primary"
            fontSize={21}
            fontWeight={800}
            sx={{ display: { xs: 'none', lg: 'block' }, mr: 3 }}
          >
            HyphaGraph
          </Typography>
          <Box ref={setSearch} sx={{ minWidth: 0, mr: 'auto' }} />
          <Button
            lang={nextLanguage}
            aria-label={lang === 'fr' ? 'English' : 'Français'}
            sx={{ minWidth: 44, minHeight: 44 }}
            onClick={() => void i18n.changeLanguage(nextLanguage)}
          >
            {nextLanguage.toUpperCase()}
          </Button>
          <Tooltip title={themeAction}>
            <IconButton
              aria-label={themeAction}
              onClick={toggleColorMode}
              sx={{ width: 44, height: 44 }}
            >
              {mode === 'light' ? <Dark /> : <Light />}
            </IconButton>
          </Tooltip>
          <Tooltip title={t('demoRestart')}>
            <IconButton
              aria-label={t('demoRestart')}
              onClick={() => setConfirm(true)}
              sx={{ width: 44, height: 44 }}
            >
              <Restart />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
      <Stack
        direction="row"
        alignItems="start"
        mx="auto"
        maxWidth={1420}
        gap={3}
        px={{ xs: 1.5, md: 4 }}
        py={{ xs: 1.5, md: 3 }}
      >
        <Box
          component="nav"
          aria-label={t('navTitle')}
          ref={setNavigation}
          sx={{
            '&:empty': { display: 'none' },
            width: 245,
            position: 'sticky',
            top: 88,
            bgcolor: 'background.paper',
            py: 1,
            borderRadius: 4,
          }}
        />
        <Box
          component="main"
          id="content"
          tabIndex={-1}
          sx={{ minWidth: 0, flex: 1, outline: 'none', scrollMarginTop: 80 }}
        >
          <WorkbenchHomeView />
        </Box>
      </Stack>
      <Dialog open={confirm} onClose={() => setConfirm(false)} aria-labelledby="demo-reset">
        <DialogTitle id="demo-reset">{t('demoConfirm')}</DialogTitle>
        <DialogContent>
          <DialogContentText>{t('demoEffects')}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirm(false)}>
            {t('demoCancel')}
          </Button>
          <Button variant="contained" onClick={() => window.location.reload()}>
            {t('demoRestart')}
          </Button>
        </DialogActions>
      </Dialog>
    </PageSlots.Provider>
  );
}
