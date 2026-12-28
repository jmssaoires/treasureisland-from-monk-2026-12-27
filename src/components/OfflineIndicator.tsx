import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border border-[#E6C58E] bg-[#FFF8EB] px-3.5 py-2 text-xs font-semibold text-[#9A5212] shadow-md">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>离线模式 · 本地刷词正常保存，联网后自动同步云档</span>
    </div>
  );
}
