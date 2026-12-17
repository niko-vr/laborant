import '@fontsource/nunito/cyrillic-600.css';
import '@fontsource/nunito/cyrillic-700.css';
import '@fontsource/nunito/cyrillic-800.css';
import '@fontsource/nunito/cyrillic-900.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import '@fontsource/caveat/cyrillic-500.css';
import '@fontsource/caveat/latin-500.css';
import '@fontsource/stix-two-text/latin-600-italic.css';
import '@fontsource/stix-two-text/greek-600-italic.css';
import '@fontsource/stix-two-text/latin-600.css';
import '@fontsource/stix-two-text/greek-600.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './motion.css';
import './legal.css';
import './ux.css';
import './mentor.css';
import './theme-lab.css';
import './lesson-link.css';
import './l18-fix.css';
import './benchMotion.css';
import './antislop.css';
import './offline/offline.css';
import './layout-perf.css';
import './l41-fix.css';
import { registerOfflineShell } from './offline/register';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerOfflineShell();
