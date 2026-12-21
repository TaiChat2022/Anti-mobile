export type LaunchMode = 'single' | 'multi';

export interface AntiAccount {
  id: string;
  name: string;
  emailHint: string;
  authUser: number;
  color: string;
}

export interface MultiAntiSession {
  active: boolean;
  mode: LaunchMode;
  queueIds: string[];
  currentIndex: number;
  savedPrompt: string;
  autoOpenLast: boolean;
  lastAccountId: string;
}
