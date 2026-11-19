import React from 'react';
import { AppProvider } from './context/AppContext';
import { GatewayLayout } from './components/layout/GatewayLayout';

export function App() {
  return (
    <AppProvider>
      <GatewayLayout />
    </AppProvider>
  );
}

export default App;
