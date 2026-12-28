import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  LogIn,
  LogOut,
  Pencil,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { PlayerProgress } from '../types';
import { HeroPaperDoll } from './HeroPaperDoll';
import {
  computeTotalStars,
  DISPLAY_NAME_MAX_LEN,
  type CloudProfileSummary,
} from '../utils/cloudSync';

export interface CloudConflictState {
  cloudProgress: PlayerProgress;
  cloudProfile: CloudProfileSummary;
  cloudUpdatedAtMs: number | null;
  cloudDeviceLabel: string | null;
}

interface AccountModalProps {
  open: boolean;
  authReady: boolean;
  user: User | null;
  displayName: string;
  progress: PlayerProgress;
  syncStatus: 'idle' | 'syncing' | 'saved' | 'error';
  lastSyncedAtMs: number | null;
  errorMessage: string | null;
  conflict: CloudConflictState | null;
  onClose: () => void;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveDisplayName: (nextName: string) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onPullFromCloud: () => Promise<void>;
  onResolveConflictUseCloud: () => void;
  onResolveConflictUseLocal: () => Promise<void>;
}

function formatTime(ms: number | null): string {
  if (!ms) return '尚未同步';
  try {
    const d = new Date(ms);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${mi}`;
  } catch {
    return '刚刚';
  }
}

export function AccountModal({
  open,
  authReady,
  user,
  displayName,
  progress,
  syncStatus,
  lastSyncedAtMs,
  errorMessage,
  conflict,
  onClose,
  onSignInGoogle,
  onSignOut,
  onSaveDisplayName,
  onSyncNow,
  onPullFromCloud,
  onResolveConflictUseCloud,
  onResolveConflictUseLocal,
}: AccountModalProps) {
  const [nameDraft, setNameDraft] = useState(displayName);
  const [editingName, setEditingName] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(displayName);
  }, [displayName, open]);

  useEffect(() => {
    if (!open) {
      setEditingName(false);
      setLocalNotice(null);
    }
  }, [open]);

  if (!open) return null;

  const localStars = computeTotalStars(progress);
  const localCosmetics = progress.rpg.unlockedCosmetics?.length ?? 0;
  const localAlchemyWords = progress.rpg.affixAlchemy?.discoveredWords?.length ?? 0;
  const localCafeDishes = progress.rpg.treehouseCafe?.unlockedDishIds?.length ?? 0;

  const handleAction = async (label: string, fn: () => Promise<void>, okMsg?: string) => {
    setBusyAction(label);
    setLocalNotice(null);
    try {
      await fn();
      if (okMsg) setLocalNotice(okMsg);
    } catch {
      // Error message is already displayed in the AccountModal error banner
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D2E25]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="冒险家云端账号"
      onClick={(e) => {
        if (e.target === e.currentTarget && !conflict) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D4DEC9] bg-[#FCFDFB] p-5 shadow-xl sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EDE4] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5EE] text-[#1F8A5B]">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#1D2E25]">
                冒险家账号与云端存档
              </h2>
              <p className="text-xs text-[#586B60]">
                跨设备自动记住角色形象、穿搭装扮、树屋小铺、构词图鉴与全部进度
              </p>
            </div>
          </div>
          {!conflict && (
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭账号窗口"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE5DA] bg-white text-[#586B60] hover:border-[#1F8A5B] hover:text-[#1D2E25]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mt-4 rounded-xl border border-[#F0C89B] bg-[#FFF6EB] px-3.5 py-2.5 text-xs font-semibold text-[#9A5212]">
            {errorMessage}
          </div>
        )}

        {/* Inline Success Notice */}
        {localNotice && (
          <div className="mt-4 flex items-center gap-1.5 rounded-xl border border-[#BFE3CE] bg-[#EFF9F3] px-3.5 py-2.5 text-xs font-semibold text-[#176844]">
            <Check className="h-4 w-4 shrink-0" />
            <span>{localNotice}</span>
          </div>
        )}

        {/* ── CONFLICT RESOLVER (When both local & cloud have meaningful progress) ── */}
        {user && conflict && (
          <div className="mt-4 space-y-4 rounded-2xl border border-[#E6C58E] bg-[#FFFBF2] p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B86A12]" />
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                  检测到本机与云端各有一份冒险存档
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  为防止误覆盖你的心血进度，请选择要保留的一份存档继续游玩：
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs tabular-nums">
              <div className="rounded-xl border border-[#C5E2D0] bg-white p-3.5">
                <div className="font-bold text-[#1F8A5B]">云端存档（推荐跨设备延续）</div>
                <div className="mt-2 space-y-1 text-[#4D5F53]">
                  <div>
                    等级：<strong className="text-[#1D2E25]">Lv.{conflict.cloudProgress.rpg.level}</strong>
                  </div>
                  <div>
                    星星 / 枫币：
                    <strong className="text-[#1D2E25]">
                      {computeTotalStars(conflict.cloudProgress)} 星 · {conflict.cloudProgress.coins} 币
                    </strong>
                  </div>
                  <div>
                    装扮 / 构词：
                    <strong className="text-[#1D2E25]">
                      {conflict.cloudProgress.rpg.unlockedCosmetics?.length ?? 0} 件 ·{' '}
                      {conflict.cloudProgress.rpg.affixAlchemy?.discoveredWords?.length ?? 0} 词
                    </strong>
                  </div>
                  <div className="text-[11px] text-[#6E7F74]">
                    上次同步：{formatTime(conflict.cloudUpdatedAtMs)}
                    {conflict.cloudDeviceLabel ? `（${conflict.cloudDeviceLabel}）` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => {
                    onResolveConflictUseCloud();
                    setLocalNotice('已加载云端存档，后续进度将自动同步！');
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1F8A5B] py-2.5 text-xs font-bold text-white hover:bg-[#176F48] disabled:opacity-50"
                >
                  <CloudDownload className="h-3.5 w-3.5" />
                  <span>使用云端存档</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#E6D4AC] bg-white p-3.5">
                <div className="font-bold text-[#B86A12]">当前本机存档</div>
                <div className="mt-2 space-y-1 text-[#4D5F53]">
                  <div>
                    等级：<strong className="text-[#1D2E25]">Lv.{progress.rpg.level}</strong>
                  </div>
                  <div>
                    星星 / 枫币：
                    <strong className="text-[#1D2E25]">
                      {localStars} 星 · {progress.coins} 币
                    </strong>
                  </div>
                  <div>
                    装扮 / 构词：
                    <strong className="text-[#1D2E25]">
                      {localCosmetics} 件 · {localAlchemyWords} 词
                    </strong>
                  </div>
                  <div className="text-[11px] text-[#6E7F74]">当前浏览器本地数据</div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() =>
                    handleAction(
                      'resolveLocal',
                      onResolveConflictUseLocal,
                      '已将本机进度上传并覆盖到云端！'
                    )
                  }
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D98218] bg-[#FDF6E7] py-2.5 text-xs font-bold text-[#9A5212] hover:bg-[#FAEBCC] disabled:opacity-50"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  <span>{busyAction === 'resolveLocal' ? '上传中...' : '用本机覆盖云端'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── SIGNED-OUT GUEST STATE ── */}
        {!user && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-4 rounded-2xl border border-[#DCE5DA] bg-white p-4">
              <div className="shrink-0">
                <HeroPaperDoll rpg={progress.rpg} size={74} showMedal={false} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#586B60]">当前状态：访客本地存档</div>
                <p className="mt-1 text-sm font-extrabold text-[#1D2E25] tabular-nums">
                  Lv.{progress.rpg.level} · {localStars} 颗星 · {progress.coins} 枫币
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#586B60]">
                  登录后，你当前的本机角色形象、穿搭与全部闯关记录会自动上传至云端，换电脑或手机登录同一个 Google 账号即可无缝接着玩！
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DCE8DD] bg-[#F5FAF6] p-4 text-xs text-[#3C5044]">
              <div className="flex items-center gap-1.5 font-bold text-[#1F8A5B]">
                <Sparkles className="h-4 w-4" />
                <span>云端账号自动记住你的全部个人特色：</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <span>• 角色性别、基础形象与发色</span>
                <span>• 星光工坊装扮与 OOTD 手账</span>
                <span>• 职业转职、装备与灵伴进化</span>
                <span>• 树屋布置、伙伴好感与星光小铺</span>
                <span>• 词缀魔法炼金词典与卡组</span>
                <span>• 浮岛天象图鉴与迷雾错题本</span>
              </div>
            </div>

            <button
              type="button"
              disabled={!authReady || busyAction === 'login'}
              onClick={() => handleAction('login', onSignInGoogle)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1F8A5B] px-5 py-3.5 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#176F48] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>{busyAction === 'login' ? '正在打开 Google 登录窗口...' : '使用 Google 账号一键登录'}</span>
            </button>
          </div>
        )}

        {/* ── SIGNED-IN ACCOUNT PANEL ── */}
        {user && !conflict && (
          <div className="mt-5 space-y-4">
            {/* Profile Card */}
            <div className="flex items-start gap-4 rounded-2xl border border-[#CFE0D2] bg-white p-4">
              <div className="shrink-0">
                <HeroPaperDoll rpg={progress.rpg} size={82} showMedal={false} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1F8A5B]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Google 账号已绑定 · 自动云端同步已开启</span>
                </div>

                {!editingName ? (
                  <div className="mt-1 flex items-center gap-2">
                    <span className="truncate font-display text-base font-extrabold text-[#1D2E25]">
                      {displayName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingName(true)}
                      aria-label="修改冒险家昵称"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#DCE5DA] bg-[#F8FAF7] text-[#586B60] hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="text"
                      value={nameDraft}
                      maxLength={DISPLAY_NAME_MAX_LEN}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="输入你的浮岛冒险家昵称"
                      className="w-full rounded-lg border border-[#1F8A5B] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1D2E25] outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyAction === 'rename' || !nameDraft.trim()}
                      onClick={() =>
                        handleAction(
                          'rename',
                          async () => {
                            await onSaveDisplayName(nameDraft.trim());
                            setEditingName(false);
                          },
                          '冒险家昵称已保存到云端！'
                        )
                      }
                      className="shrink-0 whitespace-nowrap rounded-lg bg-[#1F8A5B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#176F48] disabled:opacity-50"
                    >
                      保存
                    </button>
                  </div>
                )}

                {user.email && (
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#586B60]">
                    <UserIcon className="h-3 w-3 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4D5F53] tabular-nums">
                  <span>
                    等级 <strong className="text-[#1D2E25]">Lv.{progress.rpg.level}</strong>
                  </span>
                  <span>
                    星星 <strong className="text-[#1F8A5B]">{localStars}</strong>
                  </span>
                  <span>
                    装扮 <strong className="text-[#7B4FA6]">{localCosmetics}</strong>
                  </span>
                  <span>
                    食谱 <strong className="text-[#B86A12]">{localCafeDishes}</strong>
                  </span>
                  <span>
                    构词 <strong className="text-[#1F8A5B]">{localAlchemyWords}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Cloud Sync Status & Manual Controls */}
            <div className="rounded-2xl border border-[#DCE5DA] bg-[#F8FAF7] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#1D2E25]">
                  云端存档状态：
                  <span
                    className={
                      syncStatus === 'error'
                        ? 'text-[#B86A12]'
                        : syncStatus === 'syncing'
                        ? 'text-[#3B6FB6]'
                        : 'text-[#1F8A5B]'
                    }
                  >
                    {syncStatus === 'syncing'
                      ? '正在同步中...'
                      : syncStatus === 'error'
                      ? '同步待重试'
                      : '已安全同步'}
                  </span>
                </span>
                <span className="text-[#586B60] tabular-nums">
                  最近同步：{formatTime(lastSyncedAtMs)}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={Boolean(busyAction) || syncStatus === 'syncing'}
                  onClick={() =>
                    handleAction('syncNow', onSyncNow, '当前全部进度与个人装扮已同步到云端！')
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#176F48] disabled:opacity-50"
                >
                  <CloudUpload className="h-4 w-4" />
                  <span>{busyAction === 'syncNow' ? '正在同步...' : '立即同步到云端'}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyAction) || syncStatus === 'syncing'}
                  onClick={() =>
                    handleAction('pullCloud', onPullFromCloud, '已从云端拉取最新存档！')
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D4DEC9] bg-white px-4 py-2.5 text-xs font-bold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] hover:text-[#1F8A5B] disabled:opacity-50"
                >
                  <CloudDownload className="h-4 w-4" />
                  <span>{busyAction === 'pullCloud' ? '正在拉取...' : '从云端刷新存档'}</span>
                </button>
              </div>
            </div>

            {/* Sign Out */}
            <div className="flex items-center justify-between border-t border-[#E5EDE4] pt-3">
              <span className="text-[11px] text-[#6E7F74]">
                退出登录后本机浏览器进度仍会保留，随时可重新登录同步
              </span>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  handleAction('logout', onSignOut, '已安全退出云端账号，切换回本地存档模式。')
                }
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5D3D0] bg-white px-3.5 py-2 text-xs font-bold text-[#9A4238] hover:bg-[#FDF3F2] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>退出登录</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
