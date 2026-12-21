import { Capacitor, registerPlugin } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { AntiAccount, MultiAntiSession } from '../types';

export const ANTIGRAVITY_CLOUD_URL = 'https://antigravity.google.com';

const ACCOUNTS_KEY = 'anti_mobile_accounts_v2';
const SESSION_KEY = 'anti_mobile_session_v2';

export const ACCOUNT_COLORS = [
  '#3b82f6',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#6366f1',
  '#ef4444'
];

interface AntiCustomTabsPluginInterface {
  openSession(options: {
    url: string;
    queue: Array<{ id: string; name: string; authUser: number }>;
    currentIndex: number;
    savedPrompt: string;
  }): Promise<{ ok: boolean }>;
  getActiveState(): Promise<{ currentIndex: number }>;
}

const AntiCustomTabs = registerPlugin<AntiCustomTabsPluginInterface>('AntiCustomTabs');

const DEFAULT_ACCOUNTS: AntiAccount[] = [
  { id: 'acc-0', name: 'Tài khoản 1', emailHint: 'Tài khoản chính (Slot 0)', authUser: 0, color: ACCOUNT_COLORS[0] },
  { id: 'acc-1', name: 'Tài khoản 2', emailHint: 'Slot 1 (authuser=1)', authUser: 1, color: ACCOUNT_COLORS[1] },
  { id: 'acc-2', name: 'Tài khoản 3', emailHint: 'Slot 2 (authuser=2)', authUser: 2, color: ACCOUNT_COLORS[2] },
  { id: 'acc-3', name: 'Tài khoản 4', emailHint: 'Slot 3 (authuser=3)', authUser: 3, color: ACCOUNT_COLORS[3] }
];

const DEFAULT_SESSION: MultiAntiSession = {
  active: false,
  mode: 'single',
  queueIds: [],
  currentIndex: 0,
  savedPrompt: '',
  autoOpenLast: false,
  lastAccountId: 'acc-0'
};

export function loadAccounts(): AntiAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return DEFAULT_ACCOUNTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ACCOUNTS;
  } catch {
    return DEFAULT_ACCOUNTS;
  }
}

export function saveAccounts(accounts: AntiAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function loadSession(): MultiAntiSession {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return DEFAULT_SESSION;
    return { ...DEFAULT_SESSION, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SESSION;
  }
}

export function saveSession(session: MultiAntiSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function buildAntigravityUrl(authUser: number): string {
  const safeSlot = Number.isFinite(authUser) && authUser >= 0 ? Math.floor(authUser) : 0;
  return `${ANTIGRAVITY_CLOUD_URL}/?authuser=${safeSlot}`;
}

export function buildGoogleAddSessionUrl(): string {
  return `https://accounts.google.com/AddSession?continue=${encodeURIComponent(
    `${ANTIGRAVITY_CLOUD_URL}/`
  )}`;
}

export function buildGoogleAccountChooserUrl(): string {
  return `https://accounts.google.com/AccountChooser?continue=${encodeURIComponent(
    `${ANTIGRAVITY_CLOUD_URL}/`
  )}`;
}

async function copyPromptToClipboard(promptText: string): Promise<void> {
  const trimmed = promptText.trim();
  if (!trimmed) return;
  try {
    await navigator.clipboard?.writeText(trimmed);
  } catch {
    // ignore clipboard permission issues on backgrounded tabs
  }
}

export async function openExternalGoogleUrl(url: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({
        url,
        presentationStyle: 'fullscreen',
        toolbarColor: '#09090b'
      });
      return;
    } catch {
      // fallback
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function launchAntigravityAccount({
  account,
  queueAccounts,
  currentIndex,
  savedPrompt,
  preferSameTab = false
}: {
  account: AntiAccount;
  queueAccounts: AntiAccount[];
  currentIndex: number;
  savedPrompt: string;
  preferSameTab?: boolean;
}): Promise<void> {
  await copyPromptToClipboard(savedPrompt);
  const url = buildAntigravityUrl(account.authUser);

  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    try {
      await AntiCustomTabs.openSession({
        url,
        queue: queueAccounts.map((a) => ({
          id: a.id,
          name: a.name,
          authUser: a.authUser
        })),
        currentIndex,
        savedPrompt: savedPrompt.trim()
      });
      return;
    } catch {
      // fallback to @capacitor/browser
    }
  }

  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({
        url,
        presentationStyle: 'fullscreen',
        toolbarColor: '#09090b'
      });
      return;
    } catch {
      // fallback
    }
  }

  if (preferSameTab) {
    window.location.assign(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export async function syncNativeQueueIndex(): Promise<number | null> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return null;
  }
  try {
    const res = await AntiCustomTabs.getActiveState();
    return typeof res?.currentIndex === 'number' ? res.currentIndex : null;
  } catch {
    return null;
  }
}
