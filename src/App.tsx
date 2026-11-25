import React from 'react';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { AuthGate } from './components/auth/AuthGate';
import { GatewayLayout } from './components/layout/GatewayLayout';

export function App() {
  return (
    <AuthProvider>
      <AuthGate>
        <AppProvider>
          <GatewayLayout />
        </AppProvider>
      </AuthGate>
    </AuthProvider>
  );
}

export default App;
