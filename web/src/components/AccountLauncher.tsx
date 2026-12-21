import React, { useEffect, useState } from 'react';
import {
  User,
  Layers,
  Plus,
  UserPlus,
  Play,
  ChevronRight,
  ChevronLeft,
  Zap,
  Pencil,
  Trash2,
  X,
  ClipboardCopy,
  Check,
  Sparkles,
  RotateCcw
} from 'lucide-react';
import { AntiAccount, LaunchMode, MultiAntiSession } from '../types';
import {
  ACCOUNT_COLORS,
  buildGoogleAccountChooserUrl,
  buildGoogleAddSessionUrl,
  launchAntigravityAccount,
  loadAccounts,
  loadSession,
  openExternalGoogleUrl,
  saveAccounts,
  saveSession,
  syncNativeQueueIndex
} from '../lib/antigravityCloud';

export const AccountLauncher: React.FC = () => {
  const [accounts, setAccounts] = useState<AntiAccount[]>(() => loadAccounts());
  const [session, setSession] = useState<MultiAntiSession>(() => loadSession());
  const [mode, setMode] = useState<LaunchMode>(() => loadSession().mode || 'single');
  const [multiOrder, setMultiOrder] = useState<string[]>(() => loadSession().queueIds || []);
  const [showPromptBox, setShowPromptBox] = useState<boolean>(() =>
    Boolean(loadSession().savedPrompt)
  );
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Auto-open countdown when user enabled autoOpenLast
  const [autoCountdown, setAutoCountdown] = useState<number | null>(() =>
    loadSession().autoOpenLast ? 2 : null
  );

  // Edit / Add Account modal
  const [editing, setEditing] = useState<AntiAccount | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);

  // Persist accounts & session
  useEffect(() => {
    saveAccounts(accounts);
  }, [accounts]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  // Sync active index back from Android Custom Tabs on resume
  useEffect(() => {
    const handleResume = async () => {
      const idx = await syncNativeQueueIndex();
      if (idx !== null) {
        setSession((prev) =>
          prev.active && idx !== prev.currentIndex ? { ...prev, currentIndex: idx } : prev
        );
      }
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, []);

  // Optional 2s auto-launch countdown for "Auto-open 100% Antigravity"
  useEffect(() => {
    if (autoCountdown === null) return;
    if (autoCountdown <= 0) {
      setAutoCountdown(null);
      const target =
        accounts.find((a) => a.id === session.lastAccountId) || accounts[0];
      if (target) {
        launchAntigravityAccount({
          account: target,
          queueAccounts: [target],
          currentIndex: 0,
          savedPrompt: session.savedPrompt,
          preferSameTab: true
        });
      }
      return;
    }
    const timer = setTimeout(() => setAutoCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [autoCountdown, accounts, session.lastAccountId, session.savedPrompt]);

  const activeQueueAccounts = session.queueIds
    .map((id) => accounts.find((a) => a.id === id))
    .filter((a): a is AntiAccount => Boolean(a));

  const currentMultiAccount =
    activeQueueAccounts[session.currentIndex] || activeQueueAccounts[0] || null;

  const launchSingle = async (account: AntiAccount) => {
    const nextSession: MultiAntiSession = {
      ...session,
      active: false,
      mode: 'single',
      lastAccountId: account.id
    };
    setSession(nextSession);
    await launchAntigravityAccount({
      account,
      queueAccounts: [account],
      currentIndex: 0,
      savedPrompt: session.savedPrompt
    });
  };

  const startMultiSequence = async () => {
    const queue = multiOrder
      .map((id) => accounts.find((a) => a.id === id))
      .filter((a): a is AntiAccount => Boolean(a));
    if (queue.length === 0) return;

    const nextSession: MultiAntiSession = {
      ...session,
      active: true,
      mode: 'multi',
      queueIds: queue.map((a) => a.id),
      currentIndex: 0,
      lastAccountId: queue[0].id
    };
    setSession(nextSession);

    await launchAntigravityAccount({
      account: queue[0],
      queueAccounts: queue,
      currentIndex: 0,
      savedPrompt: session.savedPrompt
    });
  };

  const jumpMultiIndex = async (nextIdx: number) => {
    if (activeQueueAccounts.length === 0) return;
    const bounded =
      ((nextIdx % activeQueueAccounts.length) + activeQueueAccounts.length) %
      activeQueueAccounts.length;
    const target = activeQueueAccounts[bounded];

    setSession((prev) => ({
      ...prev,
      active: true,
      currentIndex: bounded,
      lastAccountId: target.id
    }));

    if (session.savedPrompt.trim()) {
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 1800);
    }

    await launchAntigravityAccount({
      account: target,
      queueAccounts: activeQueueAccounts,
      currentIndex: bounded,
      savedPrompt: session.savedPrompt
    });
  };

  const toggleMultiOrder = (id: string) => {
    setMultiOrder((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openNewSlotModal = () => {
    const maxSlot = accounts.reduce((m, a) => Math.max(m, a.authUser), -1);
    setIsNewModal(true);
    setEditing({
      id: `acc-${Date.now()}`,
      name: `Tài khoản ${accounts.length + 1}`,
      emailHint: `Slot ${maxSlot + 1} (authuser=${maxSlot + 1})`,
      authUser: maxSlot + 1,
      color: ACCOUNT_COLORS[accounts.length % ACCOUNT_COLORS.length]
    });
  };

  const saveAccountModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (isNewModal) {
      setAccounts((prev) => [...prev, editing]);
    } else {
      setAccounts((prev) => prev.map((a) => (a.id === editing.id ? editing : a)));
    }
    setEditing(null);
    setIsNewModal(false);
  };

  const deleteAccount = (id: string) => {
    if (accounts.length <= 1) return;
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    setMultiOrder((prev) => prev.filter((x) => x !== id));
    setEditing(null);
  };

  const selectedPreview = multiOrder
    .map((id) => accounts.find((a) => a.id === id))
    .filter((a): a is AntiAccount => Boolean(a));

  return (
    <div className="h-full flex flex-col bg-zinc-950 safe-top safe-bottom">
      {/* Header */}
      <header className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-zinc-900 shrink-0">
        <div className="flex items-center gap-2.5">
          <img src="./icon.svg" alt="Anti-Mobile" className="w-9 h-9 rounded-xl shadow" />
          <div>
            <h1 className="text-base font-bold tracking-tight text-zinc-100 leading-tight">
              Anti-Mobile
            </h1>
            <p className="text-[11px] text-emerald-400">
              100% Antigravity Cloud • Không cần PC
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => openExternalGoogleUrl(buildGoogleAddSessionUrl())}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-sky-400 font-medium flex items-center gap-1 active:scale-95 transition"
            title="Đăng nhập thêm tài khoản Google"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Google</span>
          </button>
          <button
            onClick={openNewSlotModal}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 active:scale-95 transition"
            title="Thêm slot tài khoản"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Auto-open cancelable countdown banner */}
      {autoCountdown !== null && (
        <div className="mx-4 mt-3 p-3 rounded-2xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-between">
          <span className="text-xs text-sky-200">
            Đang tự mở 100% Antigravity sau {autoCountdown}s...
          </span>
          <button
            onClick={() => setAutoCountdown(null)}
            className="px-2.5 py-1 rounded-lg bg-zinc-900 text-xs text-white font-medium"
          >
            Hủy
          </button>
        </div>
      )}

      {/* Active Multi-Anti Sequential Control Banner */}
      {session.active && activeQueueAccounts.length > 0 && currentMultiAccount && (
        <div className="mx-4 mt-3 p-3.5 rounded-2xl bg-gradient-to-br from-blue-600/20 via-violet-600/15 to-zinc-900 border border-blue-500/40 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-zinc-100 truncate">
                Multi-Anti: {session.currentIndex + 1}/{activeQueueAccounts.length} —{' '}
                {currentMultiAccount.name}
              </span>
            </div>
            <button
              onClick={() => setSession((p) => ({ ...p, active: false }))}
              className="text-[11px] text-zinc-400 hover:text-white px-1.5"
            >
              Đóng
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => jumpMultiIndex(session.currentIndex - 1)}
              className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-200 active:scale-95"
              title="Acc trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={() => jumpMultiIndex(session.currentIndex + 1)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              <span>
                Chuyển sang Acc tiếp (
                {((session.currentIndex + 1) % activeQueueAccounts.length) + 1}/
                {activeQueueAccounts.length})
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => jumpMultiIndex(session.currentIndex)}
              className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-200 active:scale-95"
              title="Mở lại Acc hiện tại"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {copiedNotice && (
            <p className="text-[11px] text-emerald-400 flex items-center gap-1">
              <Check className="w-3 h-3" /> Đã copy sẵn Prompt nháp vào Clipboard!
            </p>
          )}
        </div>
      )}

      {/* Mode Switcher */}
      <div className="px-4 pt-3 space-y-2.5 shrink-0">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-900 rounded-2xl border border-zinc-800">
          <button
            onClick={() => {
              setMode('single');
              setSession((p) => ({ ...p, mode: 'single' }));
            }}
            className={`py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
              mode === 'single'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            1 Tài khoản
          </button>
          <button
            onClick={() => {
              setMode('multi');
              setSession((p) => ({ ...p, mode: 'multi' }));
            }}
            className={`py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
              mode === 'multi'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Multi-Anti (Liên tiếp)
          </button>
        </div>

        {/* Prompt Carry Helper + Auto-open row */}
        <div className="flex items-center justify-between text-[11px] text-zinc-400 px-1">
          <button
            onClick={() => setShowPromptBox((v) => !v)}
            className="flex items-center gap-1 text-sky-400 hover:underline"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span>{showPromptBox ? 'Ẩn Prompt nháp' : 'Lưu sẵn Prompt khi đổi acc'}</span>
          </button>

          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={session.autoOpenLast}
              onChange={(e) =>
                setSession((p) => ({ ...p, autoOpenLast: e.target.checked }))
              }
              className="accent-sky-500 rounded"
            />
            <span>Tự mở khi vào app</span>
          </label>
        </div>

        {showPromptBox && (
          <textarea
            rows={2}
            value={session.savedPrompt}
            onChange={(e) =>
              setSession((p) => ({ ...p, savedPrompt: e.target.value }))
            }
            placeholder="Nhập prompt nháp... mỗi lần đổi sang tài khoản Anti tiếp theo app sẽ tự copy sẵn vào Clipboard để bạn dán chạy tiếp."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-sky-500 resize-none"
          />
        )}
      </div>

      {/* Helper hint */}
      <div className="px-4 pt-2.5 pb-1 flex items-center justify-between text-xs text-zinc-400 shrink-0">
        <span>
          {mode === 'single'
            ? 'Chạm 1 tài khoản để mở 100% Antigravity:'
            : 'Chạm theo thứ tự để chạy nhiều Anti liên tiếp:'}
        </span>
        {mode === 'multi' && multiOrder.length > 0 && (
          <button
            onClick={() => setMultiOrder([])}
            className="text-sky-400 hover:underline"
          >
            Bỏ chọn ({multiOrder.length})
          </button>
        )}
      </div>

      {/* Account List */}
      <main className="flex-1 overflow-y-auto px-4 py-2 space-y-2.5 pb-32">
        {accounts.map((account) => {
          const orderIdx = multiOrder.indexOf(account.id);
          const isSelected = orderIdx !== -1;

          return (
            <div
              key={account.id}
              onClick={() =>
                mode === 'single' ? launchSingle(account) : toggleMultiOrder(account.id)
              }
              className={`relative rounded-2xl p-3.5 border transition cursor-pointer active:scale-[0.99] flex items-center justify-between ${
                isSelected
                  ? 'bg-blue-500/10 border-blue-500/60'
                  : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0"
                  style={{ backgroundColor: account.color }}
                >
                  {mode === 'multi' && isSelected ? (
                    <span>{orderIdx + 1}</span>
                  ) : (
                    <span>{account.authUser + 1}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-zinc-100 truncate">
                      {account.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-zinc-800 text-zinc-400 font-mono">
                      authuser={account.authUser}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 truncate">
                    {account.emailHint || 'antigravity.google.com'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsNewModal(false);
                    setEditing(account);
                  }}
                  className="p-2 rounded-xl bg-zinc-950/70 border border-zinc-800 text-zinc-400 hover:text-zinc-200"
                  title="Sửa tài khoản"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {mode === 'single' && (
                  <ChevronRight className="w-4 h-4 text-zinc-500" />
                )}
              </div>
            </div>
          );
        })}

        {/* Quick Google Account Chooser button */}
        <button
          onClick={() => openExternalGoogleUrl(buildGoogleAccountChooserUrl())}
          className="w-full py-3 rounded-2xl bg-zinc-900/50 border border-dashed border-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 flex items-center justify-center gap-2"
        >
          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
          <span>Mở bộ chọn tài khoản Google (AccountChooser)</span>
        </button>
      </main>

      {/* Multi-Anti Floating Launch Bar */}
      {mode === 'multi' && multiOrder.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 p-4 bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent safe-bottom">
          <div className="max-w-lg mx-auto bg-zinc-900 border border-zinc-800 rounded-2xl p-3 shadow-2xl">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mb-2.5">
              {selectedPreview.map((p, idx) => (
                <React.Fragment key={p.id}>
                  <span className="text-[11px] px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-200 whitespace-nowrap">
                    {idx + 1}. {p.name}
                  </span>
                  {idx < selectedPreview.length - 1 && (
                    <span className="text-zinc-600 text-xs">→</span>
                  )}
                </React.Fragment>
              ))}
            </div>
            <button
              onClick={startMultiSequence}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:opacity-95 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              <Play className="w-4 h-4 fill-current" />
              Chạy Multi-Anti ({multiOrder.length} tài khoản liên tiếp)
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Account Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={saveAccountModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 safe-bottom"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                {isNewModal ? 'Thêm Slot Tài khoản' : 'Chỉnh sửa Tài khoản'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-full hover:bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Tên hiển thị</label>
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Ghi chú / Email gợi nhớ</label>
              <input
                value={editing.emailHint}
                onChange={(e) => setEditing({ ...editing, emailHint: e.target.value })}
                placeholder="VD: tai.work@gmail.com"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Thứ tự tài khoản Google (authuser = 0, 1, 2...)
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={editing.authUser}
                onChange={(e) =>
                  setEditing({ ...editing, authUser: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 font-mono"
              />
            </div>

            <div className="flex gap-2 pt-1">
              {!isNewModal && accounts.length > 1 && (
                <button
                  type="button"
                  onClick={() => deleteAccount(editing.id)}
                  className="px-4 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Xóa
                </button>
              )}
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold"
              >
                Lưu tài khoản
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
