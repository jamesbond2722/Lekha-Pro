import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/inter';
import './theme/themes.css';
import App from './App';
import './index.css';
import { applyTheme, applyTextSize, TEXT_SIZES } from './theme/applyTheme';
import { DEFAULT_THEME } from './theme/themeTokens';

// Before the first paint, so the window never flashes the wrong colours.
applyTheme(DEFAULT_THEME);
applyTextSize(TEXT_SIZES.normal);

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
