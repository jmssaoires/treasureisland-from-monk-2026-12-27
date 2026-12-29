import { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { LUCKY_WHEEL_PRIZES, type LuckyWheelPrizeDef } from '../data/funGameData';
import { audioEngine } from '../utils/audio';

interface DailyLuckyWheelModalProps {
  open: boolean;
  canSpin: boolean;
  totalSpins: number;
  onSpin: () => {
    ok: boolean;
    reason?: string;
    prize?: LuckyWheelPrizeDef;
    prizeIndex?: number;
  };
  onClose: () => void;
}

const SLICE_COUNT = LUCKY_WHEEL_PRIZES.length;
const SLICE_ANGLE = 360 / SLICE_COUNT;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export function DailyLuckyWheelModal({
  open,
  canSpin,
  totalSpins,
  onSpin,
  onClose,
}: DailyLuckyWheelModalProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<LuckyWheelPrizeDef | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const tickTimersRef = useRef<number[]>([]);
  const finishTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    tickTimersRef.current.forEach((id) => window.clearTimeout(id));
    tickTimersRef.current = [];
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    if (!open) return;
    setNotice(null);
    if (canSpin) setWonPrize(null);
  }, [open, canSpin]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !spinning) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, spinning, onClose]);

  if (!open) return null;

  const handleSpinClick = () => {
    if (spinning) return;
    const res = onSpin();
    if (!res.ok || !res.prize || typeof res.prizeIndex !== 'number') {
      setNotice(res.reason ?? '今天的免费机会已经用完啦，明天再来转！');
      return;
    }
    setNotice(null);
    setWonPrize(null);
    setSpinning(true);

    // Align target slice center under top pointer (angle 0)
    const sliceCenter = res.prizeIndex * SLICE_ANGLE + SLICE_ANGLE / 2;
    const normalizedCurrent = ((rotation % 360) + 360) % 360;
    const targetMod = (360 - sliceCenter) % 360;
    const delta = (targetMod - normalizedCurrent + 360) % 360;
    const nextRotation = rotation + 360 * 5 + delta;
    setRotation(nextRotation);

    clearTimers();
    const tickDelays = [
      120, 220, 320, 420, 530, 650, 780, 920, 1080, 1260, 1460, 1690, 1950, 2250, 2580, 2940,
    ];
    tickDelays.forEach((delay) => {
      const id = window.setTimeout(() => {
        audioEngine.playSpinTick();
      }, delay);
      tickTimersRef.current.push(id);
    });

    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      setSpinning(false);
      setWonPrize(res.prize ?? null);
      audioEngine.playConfettiFanfare();
    }, 3350);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-wheel-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !spinning) onClose();
      }}
    >
      <div className="animate-pop-in relative w-full max-w-[440px] rounded-2xl border-2 border-[#E6C58E] bg-[#FFFDF7] p-6 text-center shadow-xl">
        <button
          type="button"
          onClick={() => {
            if (spinning) return;
            onClose();
          }}
          aria-label="关闭星光转盘"
          className="absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DCC6] bg-white text-[#586B60] hover:border-[#D98218] hover:text-[#1D2E25] disabled:opacity-40"
          disabled={spinning}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#B86A12]">
          <Sparkles className="h-4 w-4 text-[#D98218]" />
          <span>每日免费福利 · 欧气大转盘</span>
        </div>
        <h2
          id="lucky-wheel-title"
          className="mt-1 font-display text-2xl font-extrabold text-[#1D2E25]"
        >
          星光幸运转盘
        </h2>
        <p className="mt-1 text-xs text-[#6B624F] tabular-nums">
          每天 1 次免费抽奖，有机会直接转出「稀有星光魔蛋」！累计已转 {totalSpins} 次
        </p>

        {/* Wheel Arena */}
        <div className="relative mx-auto mt-5 flex h-[286px] w-[286px] items-center justify-center">
          {/* Top Pointer */}
          <div className="pointer-events-none absolute -top-2 left-1/2 z-20 -translate-x-1/2 drop-shadow-sm">
            <svg width="32" height="34" viewBox="0 0 32 34">
              <path
                d="M16 32 L3 6 Q16 0 29 6 Z"
                fill="#D98218"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="9" r="3.5" fill="#FFF7DC" />
            </svg>
          </div>

          {/* Outer Bezel */}
          <div className="relative flex h-[268px] w-[268px] items-center justify-center rounded-full border-4 border-[#E6B85C] bg-[#FFF4D2] p-1.5 shadow-inner">
            <svg
              viewBox="0 0 260 260"
              className="h-full w-full"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? 'transform 3.3s cubic-bezier(0.12, 0.8, 0.16, 1)'
                  : 'none',
              }}
            >
              {LUCKY_WHEEL_PRIZES.map((prize, idx) => {
                const start = idx * SLICE_ANGLE;
                const end = start + SLICE_ANGLE;
                const mid = start + SLICE_ANGLE / 2;
                const labelPos = polarToCartesian(130, 130, 82, mid);
                return (
                  <g key={prize.id}>
                    <path
                      d={buildSlicePath(130, 130, 124, start, end)}
                      fill={prize.color}
                      stroke="#FFFDF7"
                      strokeWidth="2.5"
                    />
                    <g transform={`translate(${labelPos.x.toFixed(1)}, ${labelPos.y.toFixed(1)}) rotate(${mid})`}>
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="12.5"
                        fontWeight="900"
                        style={{ textShadow: '0 1px 2px rgba(0,0,0,0.28)' }}
                      >
                        {prize.shortLabel}
                      </text>
                    </g>
                  </g>
                );
              })}
              {/* Inner ring */}
              <circle cx="130" cy="130" r="28" fill="#FFFDF7" stroke="#E6B85C" strokeWidth="3.5" />
            </svg>

            {/* Center static button cap */}
            <button
              type="button"
              disabled={spinning || (!canSpin && !wonPrize)}
              onClick={handleSpinClick}
              className={`absolute top-1/2 left-1/2 z-10 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white font-display text-xs font-extrabold shadow-md transition-transform ${
                spinning
                  ? 'scale-95 bg-[#D98218] text-white'
                  : canSpin
                  ? 'bg-[#1F8A5B] text-white hover:scale-105 hover:bg-[#176F48]'
                  : 'bg-[#DCE4DA] text-[#6B7E72]'
              }`}
            >
              {spinning ? '转动中' : canSpin ? 'GO!' : '已抽'}
            </button>
          </div>
        </div>

        {/* Result or CTA */}
        <div className="mt-5">
          {wonPrize ? (
            <div className="animate-pop-in rounded-xl border-2 border-[#E6B85C] bg-[#FFF8E4] px-4 py-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-sm font-extrabold text-[#9A5208]">
                <Gift className="h-4 w-4 text-[#D98218]" />
                <span>恭喜转中：{wonPrize.label}！</span>
              </div>
              <p className="mt-1 text-xs text-[#6E5422]">{wonPrize.desc}</p>
            </div>
          ) : notice ? (
            <div className="rounded-xl border border-[#DCE4DA] bg-[#F5F8F4] px-4 py-2.5 text-xs font-semibold text-[#586B60]">
              {notice}
            </div>
          ) : null}

          <div className="mt-4 flex justify-center gap-2.5">
            {canSpin && !wonPrize ? (
              <button
                type="button"
                disabled={spinning}
                onClick={handleSpinClick}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D98218] px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#BF6F0E] disabled:bg-[#E2C290]"
              >
                <Sparkles className="h-4 w-4" />
                <span>{spinning ? '星光转动中…' : '免费抽一次！'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={spinning}
                onClick={onClose}
                className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#176F48]"
              >
                {wonPrize ? '太开心，收下好礼！' : '明天再来转'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
