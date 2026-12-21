export type LaunchMode = 'single' | 'multi';
export type EngineType = 'hub' | 'stream';
export type SequenceStrategy = 'failover' | 'pipeline' | 'broadcast-sequential';

export interface HubStatus {
  status: 'stopped' | 'starting' | 'running' | 'error';
  port: number | null;
  pid: number | null;
  startedAt?: string;
  error?: string | null;
  logs: string[];
}

export interface Profile {
  id: string;
  name: string;
  profileDir: string | null;
  source: 'system' | 'discovered' | 'custom';
  color: string;
  hub: HubStatus;
}

export interface AppConfig {
  port: number;
  pin: string;
  agyPath: string;
  detectedAgyPath?: string | null;
  profilesDir: string;
  defaultWorkspace: string;
  customProfiles: Array<{
    id: string;
    name: string;
    profileDir?: string | null;
    color?: string;
  }>;
}

export interface HealthResponse {
  ok: boolean;
  version: string;
  pinRequired: boolean;
  authenticated: boolean;
  agyDetected: boolean;
  agyPath: string | null;
}

export interface ModelOption {
  id: string;
  label: string;
}
