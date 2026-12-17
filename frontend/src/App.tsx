import { useState, useEffect } from 'react';
import { ThemeProvider } from './app/ThemeContext';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { SettingsPage } from './pages/SettingsPage';
import { AppShell } from './components/AppShell';
import { VisualizerWorkspace } from './features/visualizer/VisualizerWorkspace';
import { LeetCodeWorkspace } from './features/leetcode/LeetCodeWorkspace';
import type { AppMode, AppRoute } from './types/auth';

function TraceLabRouter() {
  const { session, loading } = useAuth();
  const [route, setRoute] = useState<AppRoute>('landing');
  const [mode, setMode] = useState<AppMode>('c');

  // Support ?route=login (e.g. password reset redirect)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qRoute = params.get('route');
    if (qRoute === 'login' || qRoute === 'signup' || qRoute === 'forgot-password') {
      setRoute(qRoute);
    }
  }, []);

  // Protect workspace & settings routes
  useEffect(() => {
    if (loading) return;
    if (!session && (route === 'workspace' || route === 'settings')) {
      setRoute('login');
    }
  }, [loading, session, route]);

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-secondary)',
          fontSize: 14,
        }}
      >
        Loading TraceLab…
      </div>
    );
  }

  if (route === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(session)}
        onCreateAccount={() => setRoute('signup')}
        onLogin={() => setRoute('login')}
        onOpenWorkspace={() => setRoute('workspace')}
      />
    );
  }

  if (route === 'login' || route === 'signup' || route === 'forgot-password') {
    return (
      <AuthPage
        initialMode={route}
        onModeChange={(next) => setRoute(next)}
        onBackToLanding={() => setRoute('landing')}
        onAuthenticated={() => setRoute('workspace')}
      />
    );
  }

  if (route === 'settings') {
    return <SettingsPage onBack={() => setRoute('workspace')} />;
  }

  // Protected Workspace
  return (
    <AppShell
      mode={mode}
      onModeChange={setMode}
      onNavigateLanding={() => setRoute('landing')}
      onOpenSettings={() => setRoute('settings')}
      onSignedOut={() => setRoute('landing')}
    >
      {mode !== 'leetcode' && (
        <VisualizerWorkspace language={mode} onLanguageSync={(lang) => setMode(lang)} />
      )}
      {mode === 'leetcode' && <LeetCodeWorkspace onOpenSettings={() => setRoute('settings')} />}
    </AppShell>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TraceLabRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
