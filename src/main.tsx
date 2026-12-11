import React from 'react';
import ReactDOM from 'react-dom/client';
import './i18n/bundledFonts';
import './theme/themes.css';
import './theme/printTokens.css';
import App from './App';
import './index.css';
import { applyLanguageTypography, applyTheme, applyTextSize, TEXT_SIZES } from './theme/applyTheme';
import { DEFAULT_THEME } from './theme/themeTokens';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Before the first paint, so the window never flashes the wrong colours or fonts.
applyTheme(DEFAULT_THEME);
applyTextSize(TEXT_SIZES.normal);
applyLanguageTypography('en', 'classic');

// Prevent mouse-wheel scroll from silently changing focused numeric inputs.
document.addEventListener(
  'wheel',
  (e) => {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === 'number') {
      e.preventDefault();
    }
  },
  { passive: false }
);

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary scope="app" screenTitle="LekhaPro Workspace">
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
