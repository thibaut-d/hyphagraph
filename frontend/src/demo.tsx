import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-700.css';
import { AppThemeProvider } from './theme';
import { DemoShell } from './workbench/DemoShell';

createRoot(document.getElementById('root')!).render(
  <HashRouter>
    <AppThemeProvider>
      <DemoShell />
    </AppThemeProvider>
  </HashRouter>,
);
