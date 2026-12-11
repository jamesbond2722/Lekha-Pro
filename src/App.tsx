import React, { useEffect } from 'react';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { AuthGate } from './components/auth/AuthGate';
import { GatewayLayout } from './components/layout/GatewayLayout';
import { AppDialogHost } from './components/common/AppDialogHost';
import { handleRootRequestClose } from './utils/appCloseBridge';
import { attachKeyboardSelectOnFocus } from './utils/keyboardFocusSelect';

export function App() {
  useEffect(() => attachKeyboardSelectOnFocus(document), []);

  useEffect(() => {
    const api = (
      window as { electronAPI?: { onRequestClose?: (cb: () => void) => () => void } }
    ).electronAPI;
    if (!api?.onRequestClose) return;
    return api.onRequestClose(handleRootRequestClose);
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <AuthGate>
          <AppProvider>
            <GatewayLayout />
          </AppProvider>
        </AuthGate>
      </AuthProvider>
      <AppDialogHost />
    </LanguageProvider>
  );
}

export default App;
