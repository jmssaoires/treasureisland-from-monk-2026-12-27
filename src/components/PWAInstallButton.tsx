import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={`flex items-center gap-1.5 rounded-xl border border-[#BFE3CE] bg-[#EFF9F3] font-semibold text-[#176844] transition-colors hover:border-[#1F8A5B] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>安装到桌面</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`flex items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white font-semibold text-[#355148] transition-colors hover:border-[#1F8A5B] hover:text-[#1F8A5B] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Smartphone className="h-3.5 w-3.5 shrink-0" />
        <span>{isIOS ? '添加到主屏幕' : '离线安装版'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D2E25]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="添加到主屏幕指南"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#D4DEC9] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5EDE4] pb-3">
              <h3 className="font-display text-base font-extrabold text-[#1D2E25]">
                安装《语境浮岛》到主屏幕
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="关闭安装指南"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE5DA] text-[#586B60] hover:text-[#1D2E25]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#4D5F53]">
              {isIOS ? (
                <>
                  <p>
                    1. 点击 Safari 浏览器底部的 <strong>分享按钮（方框向上箭头）</strong>。
                  </p>
                  <p>
                    2. 向下滑动，点击 <strong>「添加到主屏幕」</strong>，即可像原生 App 一样全屏沉浸游玩。
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. 在 Chrome / Edge 地址栏右侧或浏览器菜单中点击 <strong>「安装应用」</strong> 或 <strong>「添加到主屏幕」</strong>。
                  </p>
                  <p>
                    2. 安装后支持离线刷词与闯关，重新联网后 Google 云端存档会自动同步。
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl bg-[#1F8A5B] py-2.5 text-xs font-bold text-white hover:bg-[#176F48]"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}
