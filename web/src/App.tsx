import { useCallback, useEffect, useState } from 'react';
import { EngineType, HealthResponse, LaunchMode, Profile } from './types';
import { PinGate } from './components/PinGate';
import { AccountLauncher } from './components/AccountLauncher';
import { AntiViewport } from './components/AntiViewport';
import { QrConnectModal } from './components/QrConnectModal';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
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
      const res = await fetch('/api/health', { credentials: 'include' });
      const data: HealthResponse = await res.json();
      setHealth(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  const fetchProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const res = await fetch('/api/profiles', { credentials: 'include' });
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
    fetchHealth().then((h) => {
      if (h && (!h.pinRequired || h.authenticated)) {
        fetchProfiles();
      }
    });
  }, [fetchHealth, fetchProfiles]);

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
