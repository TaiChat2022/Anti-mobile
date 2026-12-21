import { useCallback, useEffect, useState } from 'react';
import { EngineType, HealthResponse, LaunchMode, Profile } from './types';
import { PinGate } from './components/PinGate';
import { AccountLauncher } from './components/AccountLauncher';
import { AntiViewport } from './components/AntiViewport';
import { QrConnectModal } from './components/QrConnectModal';
import { SettingsModal } from './components/SettingsModal';
import { ServerConnect } from './components/ServerConnect';
import { StandaloneChat } from './components/StandaloneChat';
import { apiFetch, getServerUrl, isNativeApp } from './lib/api';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [standaloneMode, setStandaloneMode] = useState(false);
  const [needsServer, setNeedsServer] = useState<boolean>(() => isNativeApp() && !getServerUrl());
  const [connectError, setConnectError] = useState('');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  const [session, setSession] = useState<{
    selectedIds: string[];
    mode: LaunchMode;
    engine: EngineType;
  } | null>(null);

  const [qrOpen, setQrOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await apiFetch('/api/health');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: HealthResponse = await res.json();
      setHealth(data);
      if (res.ok) {
        setNeedsServer(false);
        setConnectError('');
      }
      return data;
    } catch {
      if (getServerUrl()) {
        setConnectError('Không thể kết nối tới Anti-Mobile Bridge Server.');
      }
      setNeedsServer(true);
      return null;
    }
  }, []);

  const fetchProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const res = await apiFetch('/api/profiles');
      if (res.ok) {
        const data = await res.json();
        setProfiles(Array.isArray(data.profiles) ? data.profiles : []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingProfiles(false);
    }
  }, []);

  useEffect(() => {
    if (needsServer) return;
    fetchHealth().then((h) => {
      if (h && (!h.pinRequired || h.authenticated)) {
        fetchProfiles();
      }
    });
  }, [needsServer, fetchHealth, fetchProfiles]);

  if (standaloneMode) {
    return <StandaloneChat onBackToLauncher={() => setStandaloneMode(false)} />;
  }

  if (needsServer) {
    return (
      <ServerConnect
        initialError={connectError}
        onOpenStandalone={() => setStandaloneMode(true)}
        onConnected={() => {
          setNeedsServer(false);
          fetchHealth().then((h) => {
            if (h && (!h.pinRequired || h.authenticated)) {
              fetchProfiles();
            }
          });
        }}
      />
    );
  }

  if (!health) {
    return (
      <div className="h-full flex items-center justify-center bg-zinc-950 text-zinc-400 text-sm">
        Đang kết nối tới Anti-Mobile Bridge...
      </div>
    );
  }

  if (health.pinRequired && !health.authenticated) {
    return (
      <PinGate
        onVerified={async () => {
          await fetchHealth();
          await fetchProfiles();
        }}
      />
    );
  }

  if (session) {
    return (
      <AntiViewport
        profiles={profiles}
        selectedIds={session.selectedIds}
        mode={session.mode}
        initialEngine={session.engine}
        onExit={() => {
          setSession(null);
          fetchProfiles();
        }}
      />
    );
  }

  return (
    <>
      <AccountLauncher
        profiles={profiles}
        loading={loadingProfiles}
        onRefresh={fetchProfiles}
        onOpenQr={() => setQrOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onChangeServer={() => setNeedsServer(true)}
        onLaunch={(selectedIds, mode, engine) =>
          setSession({ selectedIds, mode, engine })
        }
      />
      <QrConnectModal open={qrOpen} onClose={() => setQrOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => {
          fetchHealth();
          fetchProfiles();
        }}
      />
    </>
  );
}

export default App;
