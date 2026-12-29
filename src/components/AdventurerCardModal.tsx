import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Sparkles,
  Star,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import type { CompanionPet, DerivedStats, PlayerProgress } from '../types';
import { FLOATING_STICKERS } from '../data/funGameData';
import { getPetStageForXp } from '../data/depthSystemsData';
import { getMedalById, JOBS } from '../data/rpgData';
import { computeUnlockedStickerIds } from '../utils/rpgEngine';
import { audioEngine } from '../utils/audio';
import { HeroPaperDoll } from './HeroPaperDoll';
import { PetAvatar } from './PetAvatar';

type CardThemeId = 'meadow' | 'starlight' | 'sakura' | 'amber';

interface CardThemeDef {
  id: CardThemeId;
  label: string;
  swatch: string;
  surfaceClass: string;
  borderClass: string;
  titleClass: string;
  subClass: string;
  tileBgClass: string;
  accentBadgeClass: string;
  isDark: boolean;
}

const CARD_THEMES: CardThemeDef[] = [
  {
    id: 'meadow',
    label: '森林晨雾',
    swatch: '#1F8A5B',
    surfaceClass: 'bg-gradient-to-br from-[#F2FBF5] via-[#FFFFFF] to-[#E6F4EC]',
    borderClass: 'border-[#B8DFC6]',
    titleClass: 'text-[#183024]',
    subClass: 'text-[#4D6959]',
    tileBgClass: 'bg-white/90 border-[#D2E6D9]',
    accentBadgeClass: 'bg-[#E2F4E9] text-[#176F48]',
    isDark: false,
  },
  {
    id: 'starlight',
    label: '星光紫夜',
    swatch: '#5B3FA6',
    surfaceClass: 'bg-gradient-to-br from-[#231B45] via-[#342663] to-[#1D2852]',
    borderClass: 'border-[#6D5AB3]',
    titleClass: 'text-[#FFFDF5]',
    subClass: 'text-[#CFC6F0]',
    tileBgClass: 'bg-white/10 border-white/15',
    accentBadgeClass: 'bg-[#F5CA4F]/20 text-[#FFE184]',
    isDark: true,
  },
  {
    id: 'sakura',
    label: '樱花蜜糖',
    swatch: '#D45B84',
    surfaceClass: 'bg-gradient-to-br from-[#FFF2F6] via-[#FFFFFF] to-[#FDE7F0]',
    borderClass: 'border-[#F0BBD0]',
    titleClass: 'text-[#4A1F31]',
    subClass: 'text-[#875068]',
    tileBgClass: 'bg-white/90 border-[#F3CFDD]',
    accentBadgeClass: 'bg-[#FFE4EE] text-[#B83B66]',
    isDark: false,
  },
  {
    id: 'amber',
    label: '金秋秘境',
    swatch: '#C97B18',
    surfaceClass: 'bg-gradient-to-br from-[#FFF8E4] via-[#FFFFFF] to-[#FDEAC3]',
    borderClass: 'border-[#E8C47B]',
    titleClass: 'text-[#4A2E07]',
    subClass: 'text-[#825B24]',
    tileBgClass: 'bg-white/90 border-[#EED69F]',
    accentBadgeClass: 'bg-[#FFEFC7] text-[#9E5B08]',
    isDark: false,
  },
];

interface AdventurerCardModalProps {
  progress: PlayerProgress;
  derived: DerivedStats;
  activePet: CompanionPet;
  onClose: () => void;
}

export function AdventurerCardModal({
  progress,
  derived,
  activePet,
  onClose,
}: AdventurerCardModalProps) {
  const [themeId, setThemeId] = useState<CardThemeId>('meadow');
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [onClose]);

  const theme = CARD_THEMES.find((t) => t.id === themeId) ?? CARD_THEMES[0];
  const rpg = progress.rpg;
  const jobDef = JOBS[rpg.jobId];
  const medalDef = rpg.equippedMedalId ? getMedalById(rpg.equippedMedalId) : null;
  const activePetXp = rpg.petGrowth[activePet.id]?.xp ?? 0;
  const activePetStage = getPetStageForXp(activePetXp);
  const activePetShiny = (rpg.shinyPetIds ?? []).includes(activePet.id);

  const totalStars = useMemo(
    () => Object.values(progress.unitStars).reduce((sum, s) => sum + s, 0),
    [progress.unitStars]
  );

  const unlockedStickerIds = useMemo(
    () => computeUnlockedStickerIds(progress),
    [progress]
  );
  const unlockedStickers = useMemo(
    () => FLOATING_STICKERS.filter((st) => unlockedStickerIds.has(st.id)),
    [unlockedStickerIds]
  );

  const maxCombo = rpg.maxComboEver ?? 0;
  const totalEggs = rpg.totalEggsHatched ?? 0;
  const mimicsCaught = rpg.goldenMimicsCaught ?? 0;
  const shinyCount = rpg.shinyPetIds?.length ?? 0;
  const streakDays = Math.max(
    rpg.learningAnalytics?.bestStreakDays ?? 0,
    rpg.learningAnalytics?.streakDays ?? 0
  );

  const handleCopySummary = async () => {
    audioEngine.playClick();
    const lines = [
      `【语境浮岛 · 冒险家名片】`,
      `Lv.${rpg.level} ${jobDef?.name ?? '浮岛旅人'}${medalDef ? `「${medalDef.titleText}」` : ''}`,
      `战力 ${derived.combatPower} · 总星数 ${totalStars}★ · 最高连击 ×${maxCombo}`,
      `搭档灵伴：${activePetShiny ? '闪光异色 ' : ''}${activePet.name}（${activePetStage}阶）`,
      `已孵魔蛋 ${totalEggs} 枚 · 闪亮贴纸 ${unlockedStickers.length}/${FLOATING_STICKERS.length} · 抓获宝箱怪 ${mimicsCaught} 只`,
    ].join('\n');
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    try {
      await navigator.clipboard.writeText(lines);
      setCopyFailed(false);
      setCopied(true);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2200);
    } catch {
      setCopied(false);
      setCopyFailed(true);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopyFailed(false);
      }, 2600);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="冒险家炫耀名片"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[540px] rounded-3xl bg-white p-4 shadow-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Controls */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-[#1D2E25]">名片皮肤</span>
            <div className="flex items-center gap-1.5">
              {CARD_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-label={t.label}
                  onClick={() => {
                    audioEngine.playClick();
                    setThemeId(t.id);
                  }}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform ${
                    themeId === t.id ? 'scale-110 border-[#1D2E25]' : 'border-white shadow-xs hover:scale-105'
                  }`}
                  style={{ backgroundColor: t.swatch }}
                >
                  {themeId === t.id && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-semibold text-[#6A7B70]">{theme.label}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭名片"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE5DA] bg-[#F8FAF7] text-[#4C6255] transition-colors hover:bg-[#EDF4EC] hover:text-[#1D2E25]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Printable / Screenshot-worthy Showcase Card */}
        <div
          className={`relative overflow-hidden rounded-3xl border-2 p-5 shadow-inner ${theme.surfaceClass} ${theme.borderClass}`}
        >
          {/* Decorative corner sparkles */}
          <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/25 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-8 -left-8 h-28 w-28 rounded-full bg-white/20 blur-2xl" />

          {/* Header Band */}
          <div className="relative flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className={`text-[11px] font-extrabold tracking-widest uppercase ${theme.subClass}`}>
                语境浮岛 · 冒险家荣誉名片
              </div>
              <div className={`mt-1 flex flex-wrap items-center gap-2 ${theme.titleClass}`}>
                <span className="font-display text-2xl font-extrabold tabular-nums">
                  Lv.{rpg.level}
                </span>
                <span className="font-display text-lg font-extrabold">
                  {jobDef?.name ?? '浮岛旅人'}
                </span>
              </div>
              {medalDef && (
                <div
                  className={`mt-1 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${theme.accentBadgeClass}`}
                >
                  <Crown className="h-3 w-3" />
                  <span>{medalDef.titleText}</span>
                </div>
              )}
            </div>

            <div className={`rounded-2xl border px-3 py-1.5 text-right ${theme.tileBgClass}`}>
              <div className={`text-[10px] font-bold ${theme.subClass}`}>综合战力</div>
              <div className={`font-display text-xl font-extrabold tabular-nums ${theme.titleClass}`}>
                {derived.combatPower}
              </div>
            </div>
          </div>

          {/* Center Pedestal: Hero + Active Pet */}
          <div
            className={`relative mt-4 flex items-center justify-center gap-4 rounded-2xl border px-4 py-3 ${theme.tileBgClass}`}
          >
            <div className="flex flex-col items-center">
              <HeroPaperDoll rpg={rpg} size={136} showMedal={false} />
            </div>
            <div className="flex flex-col items-center">
              <PetAvatar
                pet={activePet}
                size={96}
                stage={activePetStage}
                shiny={activePetShiny}
              />
              <div className={`mt-1 text-center text-xs font-extrabold ${theme.titleClass}`}>
                {activePetShiny && <span className="mr-1 text-[#E59B12]">✨</span>}
                {activePet.name}
              </div>
              <div className={`text-[10px] font-semibold ${theme.subClass}`}>
                {activePetStage} 阶搭档 · {activePetShiny ? '闪光异色' : '星光同行'}
              </div>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="relative mt-4 grid grid-cols-4 gap-2">
            <div className={`rounded-xl border px-2 py-2.5 text-center ${theme.tileBgClass}`}>
              <Star className="mx-auto h-4 w-4 text-[#E3A018]" />
              <div className={`mt-1 font-display text-base font-extrabold tabular-nums ${theme.titleClass}`}>
                {totalStars}
              </div>
              <div className={`text-[10px] font-semibold ${theme.subClass}`}>总星数</div>
            </div>
            <div className={`rounded-xl border px-2 py-2.5 text-center ${theme.tileBgClass}`}>
              <Swords className="mx-auto h-4 w-4 text-[#D95B5B]" />
              <div className={`mt-1 font-display text-base font-extrabold tabular-nums ${theme.titleClass}`}>
                ×{maxCombo}
              </div>
              <div className={`text-[10px] font-semibold ${theme.subClass}`}>最高连击</div>
            </div>
            <div className={`rounded-xl border px-2 py-2.5 text-center ${theme.tileBgClass}`}>
              <Sparkles className="mx-auto h-4 w-4 text-[#8E5BC9]" />
              <div className={`mt-1 font-display text-base font-extrabold tabular-nums ${theme.titleClass}`}>
                {totalEggs}
              </div>
              <div className={`text-[10px] font-semibold ${theme.subClass}`}>孵蛋总数</div>
            </div>
            <div className={`rounded-xl border px-2 py-2.5 text-center ${theme.tileBgClass}`}>
              <Trophy className="mx-auto h-4 w-4 text-[#1F8A5B]" />
              <div className={`mt-1 font-display text-base font-extrabold tabular-nums ${theme.titleClass}`}>
                {streakDays}天
              </div>
              <div className={`text-[10px] font-semibold ${theme.subClass}`}>最高连胜</div>
            </div>
          </div>

          {/* Rare feats strip */}
          {(mimicsCaught > 0 || shinyCount > 0) && (
            <div className={`relative mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold ${theme.subClass}`}>
              {shinyCount > 0 && (
                <span className={`rounded-lg px-2.5 py-1 ${theme.accentBadgeClass} tabular-nums`}>
                  闪光萌宠 ×{shinyCount}
                </span>
              )}
              {mimicsCaught > 0 && (
                <span className={`rounded-lg px-2.5 py-1 ${theme.accentBadgeClass} tabular-nums`}>
                  抓获宝箱怪 ×{mimicsCaught}
                </span>
              )}
            </div>
          )}

          {/* Stickers Showcase */}
          <div className={`relative mt-4 rounded-2xl border p-3 ${theme.tileBgClass}`}>
            <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold">
              <span className={theme.titleClass}>闪亮贴纸收藏墙</span>
              <span className={`tabular-nums ${theme.subClass}`}>
                {unlockedStickers.length} / {FLOATING_STICKERS.length}
              </span>
            </div>
            {unlockedStickers.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {unlockedStickers.slice(0, 8).map((st) => (
                  <span
                    key={st.id}
                    className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-extrabold"
                    style={{
                      backgroundColor: st.softBg,
                      color: st.color,
                      borderColor: `${st.color}40`,
                    }}
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    <span>{st.name}</span>
                  </span>
                ))}
                {unlockedStickers.length > 8 && (
                  <span className={`self-center text-[10px] font-bold ${theme.subClass}`}>
                    +{unlockedStickers.length - 8} 枚
                  </span>
                )}
              </div>
            ) : (
              <p className={`text-[11px] ${theme.subClass}`}>
                去敲一枚神秘魔蛋、转一次转盘或打出 5 连击，就能点亮你的第一张闪亮贴纸啦！
              </p>
            )}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-[#6A7B70]">
            {copyFailed
              ? '当前环境暂不支持自动复制，直接截图保存名片也很棒哦！'
              : '可以直接截图保存，或复制名片文字分享给好朋友炫耀哦！'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4DFD5] bg-[#F8FAF7] px-3.5 py-2 text-xs font-extrabold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] hover:bg-[#ECF8F1]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#1F8A5B]" />
                  <span className="text-[#1F8A5B]">已复制文字</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>复制名片战绩</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[40px] items-center whitespace-nowrap rounded-xl bg-[#1F8A5B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#176F48]"
            >
              收好名片
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
