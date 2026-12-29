import { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { CompanionPet, MysteryEggsBag, MysteryEggTier } from '../types';
import { MYSTERY_EGG_META, countTotalMysteryEggs } from '../data/funGameData';
import { audioEngine } from '../utils/audio';
import { PetAvatar } from './PetAvatar';

export interface EggHatchDisplayResult {
  ok: boolean;
  reason?: string;
  pet?: CompanionPet;
  isNewPet?: boolean;
  isShiny?: boolean;
  bonusCoins?: number;
  bonusXp?: number;
  bonusBiscuits?: number;
  headline?: string;
  detail?: string;
}

interface MysteryEggHatcherProps {
  eggs?: MysteryEggsBag;
  totalHatched?: number;
  onHatchEgg: (tier: MysteryEggTier) => EggHatchDisplayResult;
}

const EGG_TIERS: MysteryEggTier[] = ['meadow', 'starlight', 'legendary'];

function EggSvg({
  tier,
  cracks,
  size = 84,
}: {
  tier: MysteryEggTier;
  cracks: number;
  size?: number;
}) {
  const meta = MYSTERY_EGG_META[tier];
  const shellFill =
    tier === 'legendary' ? '#FFE8A3' : tier === 'starlight' ? '#DCEAFF' : '#DCF5E2';
  const spotColor = meta.spotColor;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      role="img"
      aria-label={meta.name}
    >
      <ellipse cx="48" cy="84" rx="22" ry="6" fill="rgba(29,46,37,0.14)" />
      {cracks >= 2 && (
        <circle cx="48" cy="50" r="38" fill="#FFE680" opacity="0.35" />
      )}
      <path
        d="M48 12 C67 12, 76 38, 74 58 C72 75, 62 82, 48 82 C34 82, 24 75, 22 58 C20 38, 29 12, 48 12 Z"
        fill={shellFill}
        stroke={spotColor}
        strokeWidth="3.2"
      />
      <circle cx="36" cy="36" r="6" fill={spotColor} opacity="0.28" />
      <circle cx="59" cy="46" r="8" fill={spotColor} opacity="0.25" />
      <circle cx="41" cy="64" r="5" fill={spotColor} opacity="0.24" />
      <path
        d="M36 24 Q42 18 49 20"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.8"
      />
      {tier === 'legendary' && (
        <polygon
          points="48,22 50.5,28 57,28.5 52,32.5 53.5,39 48,35.5 42.5,39 44,32.5 39,28.5 45.5,28"
          fill="#F5B82E"
        />
      )}
      {cracks >= 1 && (
        <path
          d="M47 36 L41 45 L48 51 L43 59"
          stroke="#4E3818"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {cracks >= 2 && (
        <>
          <path
            d="M48 51 L58 46 L63 54"
            stroke="#4E3818"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M41 45 L32 49 L29 56"
            stroke="#4E3818"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="48" cy="49" r="4" fill="#FFF7B2" />
        </>
      )}
    </svg>
  );
}

export function MysteryEggHatcher({
  eggs = { meadow: 0, starlight: 0, legendary: 0 },
  totalHatched = 0,
  onHatchEgg,
}: MysteryEggHatcherProps) {
  const [selectedTier, setSelectedTier] = useState<MysteryEggTier>(() => {
    if (eggs.legendary > 0) return 'legendary';
    if (eggs.starlight > 0) return 'starlight';
    return 'meadow';
  });
  const [tapStep, setTapStep] = useState<0 | 1 | 2>(0);
  const [wobbleDir, setWobbleDir] = useState<-1 | 0 | 1>(0);
  const [reveal, setReveal] = useState<EggHatchDisplayResult | null>(null);
  const wobbleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (wobbleTimerRef.current !== null) {
        window.clearTimeout(wobbleTimerRef.current);
        wobbleTimerRef.current = null;
      }
    };
  }, []);

  const totalEggs = countTotalMysteryEggs(eggs);
  const activeTier: MysteryEggTier = selectedTier;
  const activeCount = eggs[activeTier] ?? 0;
  const activeMeta = MYSTERY_EGG_META[activeTier];

  const handleTapEgg = () => {
    if (activeCount <= 0) return;
    if (wobbleTimerRef.current !== null) {
      window.clearTimeout(wobbleTimerRef.current);
      wobbleTimerRef.current = null;
    }
    if (tapStep < 2) {
      const nextStep = (tapStep + 1) as 1 | 2;
      setTapStep(nextStep);
      setWobbleDir(nextStep === 1 ? -1 : 1);
      audioEngine.playEggTap(nextStep);
      wobbleTimerRef.current = window.setTimeout(() => {
        wobbleTimerRef.current = null;
        setWobbleDir(0);
      }, 220);
      return;
    }

    // 3rd tap: CRACK OPEN!
    const outcome = onHatchEgg(activeTier);
    setTapStep(0);
    setWobbleDir(0);
    if (outcome.ok) {
      audioEngine.playEggHatch(Boolean(outcome.isShiny));
      setReveal(outcome);
    }
  };

  return (
    <section className="mb-6 rounded-3xl border-2 border-[#E7CFA0] bg-[#FFFDF6] p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D98218]" />
            <h3 className="font-display text-lg font-extrabold text-[#1D2E25]">
              神秘魔宠蛋 · 盲盒孵化台
            </h3>
            {totalEggs > 0 && (
              <span className="rounded-lg bg-[#D98218] px-2 py-0.5 text-xs font-extrabold text-white tabular-nums">
                待孵化 ×{totalEggs}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#586B60]">
            连敲 3 下敲开盲盒！有机会直接孵出新灵伴或稀有「✨ 闪光异色」形态（星光狂热金币 +15%）！已累计孵化 {totalHatched} 枚
          </p>
        </div>
      </div>

      {/* Tier selector strip */}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {EGG_TIERS.map((tier) => {
          const meta = MYSTERY_EGG_META[tier];
          const count = eggs[tier] ?? 0;
          const isSelected = activeTier === tier;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => {
                setSelectedTier(tier);
                setTapStep(0);
              }}
              className={`flex items-center justify-between rounded-2xl border-2 px-3.5 py-2.5 text-left transition ${
                isSelected
                  ? 'border-[#D98218] bg-[#FFF7E2]'
                  : 'border-[#E6E0D0] bg-white hover:bg-[#FAF8F2]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <EggSvg tier={tier} cracks={0} size={42} />
                <div>
                  <div className="text-sm font-extrabold text-[#1D2E25]">{meta.name}</div>
                  <div className="text-[11px] text-[#66786D]">
                    闪光率 {Math.round(meta.shinyChance * 100)}%
                  </div>
                </div>
              </div>
              <span
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
                  count > 0
                    ? 'bg-[#1F8A5B] text-white'
                    : 'bg-[#EEF2EC] text-[#8B9D92]'
                }`}
              >
                ×{count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive 3-tap Hatching Pedestal */}
      <div className="mt-4 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#EFE2C6] bg-white p-5 sm:flex-row">
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={activeCount <= 0}
            onClick={handleTapEgg}
            className={`relative flex h-28 w-28 shrink-0 items-center justify-center rounded-3xl border-2 transition-transform duration-150 ${
              activeCount > 0
                ? 'cursor-pointer border-[#E8B852] bg-[#FFF9E6] hover:scale-105 active:scale-95'
                : 'cursor-not-allowed border-[#E2E8E1] bg-[#F5F8F4] opacity-70'
            }`}
            style={{
              transform:
                wobbleDir === -1
                  ? 'rotate(-10deg) scale(1.06)'
                  : wobbleDir === 1
                  ? 'rotate(10deg) scale(1.08)'
                  : undefined,
            }}
          >
            <EggSvg tier={activeTier} cracks={tapStep} size={86} />
          </button>

          <div>
            <div className="text-sm font-extrabold text-[#1D2E25]">
              {activeMeta.name}（拥有 {activeCount} 枚）
            </div>
            <p className="mt-1 text-xs text-[#586B60]">{activeMeta.tagline}</p>
            <p className="mt-2 text-xs font-bold text-[#A5620A]">
              {activeCount <= 0
                ? '通关任意打怪关卡或逛树屋「每日神秘商店」即可获得神秘魔宠蛋！'
                : tapStep === 0
                ? '👆 点击蛋壳开始孵化（还需敲 3 下）'
                : tapStep === 1
                ? '✨ 蛋壳裂开一条缝，里面好像在跳动！（再敲 2 下）'
                : '🌟 金光四射！最后用力敲 1 下破壳揭晓！'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={activeCount <= 0}
          onClick={handleTapEgg}
          className={`min-h-[48px] rounded-2xl px-6 py-3 text-sm font-extrabold transition whitespace-nowrap shrink-0 ${
            activeCount > 0
              ? 'bg-[#D98218] text-white shadow-sm hover:bg-[#BF6F0E]'
              : 'cursor-not-allowed bg-[#E7ECE6] text-[#8B9D92]'
          }`}
        >
          {activeCount <= 0
            ? '暂无此蛋'
            : tapStep === 0
            ? '敲开蛋壳（第 1/3 下）'
            : tapStep === 1
            ? '继续敲（第 2/3 下）'
            : '破壳揭晓！（第 3/3 下）'}
        </button>
      </div>

      {/* Reveal Celebration Panel */}
      {reveal && reveal.pet && (
        <div className="mt-4 rounded-2xl border-2 border-[#E6B33E] bg-[#FFF8DF] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[#F0CF7D]"
                style={{ backgroundColor: reveal.pet.secondaryColor }}
              >
                <PetAvatar pet={reveal.pet} size={84} shiny={Boolean(reveal.isShiny)} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-extrabold text-[#7A4400]">
                    {reveal.headline}
                  </span>
                  {reveal.isShiny && (
                    <span className="rounded-lg bg-[#D98218] px-2 py-0.5 text-[11px] font-extrabold text-white">
                      ✨ 闪光异色
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6C5222]">{reveal.detail}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-[#1F6A47] tabular-nums">
                  {reveal.bonusCoins ? <span>+{reveal.bonusCoins} 枫币</span> : null}
                  {reveal.bonusXp ? <span>· +{reveal.bonusXp} 亲密经验</span> : null}
                  {reveal.bonusBiscuits ? <span>· 星光饼干 ×{reveal.bonusBiscuits}</span> : null}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReveal(null)}
              className="flex min-h-[40px] items-center gap-1 rounded-xl border border-[#DFC078] bg-white px-3.5 py-2 text-xs font-bold text-[#7A4400] hover:bg-[#FFF3CC] whitespace-nowrap shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              收下惊喜
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
