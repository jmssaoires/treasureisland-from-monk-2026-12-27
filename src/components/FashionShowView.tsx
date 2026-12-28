import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Coins,
  Mic,
  Palette,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import type {
  AvatarBaseStyleId,
  AvatarGender,
  CosmeticSlot,
  CosmeticVisualId,
  FashionShowEntry,
  OutfitLookMode,
  PlayerProgress,
  PronunciationEvalResult,
} from '../types';
import {
  AVATAR_BASE_STYLES,
  AVATAR_GENDER_META,
  COSMETIC_ITEMS,
  HAIR_COLOR_PRESETS,
  PARTY_COMPANIONS,
} from '../data/partyAtelierData';
import {
  FASHION_OOTD_CLOSINGS,
  FASHION_OOTD_DETAILS,
  FASHION_OOTD_OPENERS,
  FASHION_THEMES,
  type FashionThemeDef,
} from '../data/depthSystemsData';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { HeroPaperDoll } from './HeroPaperDoll';
import { VoiceChantModal } from './VoiceChantModal';

interface FashionShowViewProps {
  progress: PlayerProgress;
  onSelectAvatarStyle: (
    gender: AvatarGender,
    styleId: AvatarBaseStyleId,
    syncRecommendedHair?: boolean
  ) => void;
  onChangeHairColor: (hex: string) => void;
  onEquipCosmetic: (slot: CosmeticSlot, cosmeticId: CosmeticVisualId | null) => void;
  onChangeOutfitLookMode: (mode: OutfitLookMode) => void;
  onOpenAtelier: () => void;
  onCompleteShow: (payload: {
    entry: FashionShowEntry;
    rewardCoins: number;
    rewardExp: number;
    rewardBiscuits: number;
    rewardStarRibbon: number;
  }) => { leveledUp: boolean; newLevel: number; isNewThemeBest: boolean };
  onBack: () => void;
}

interface JudgeVerdict {
  score: number;
  grade: 'S' | 'A' | 'B';
  styleScore: number;
  expressionScore: number;
  voiceBonus: number;
  lunaNote: string;
  mokoNote: string;
  kuriNote: string;
  rewardCoins: number;
  rewardExp: number;
  rewardBiscuits: number;
  rewardStarRibbon: number;
  leveledUp: boolean;
  newLevel: number;
  isNewThemeBest: boolean;
}

export function FashionShowView({
  progress,
  onSelectAvatarStyle,
  onChangeHairColor,
  onEquipCosmetic,
  onChangeOutfitLookMode,
  onOpenAtelier,
  onCompleteShow,
  onBack,
}: FashionShowViewProps) {
  const { rpg } = progress;
  const fsState = rpg.fashionShow ?? {
    bestScores: {},
    completedThemeIds: [],
    lookbook: [],
    totalShows: 0,
  };

  const [tab, setTab] = useState<'runway' | 'lookbook'>('runway');
  const [selectedThemeId, setSelectedThemeId] = useState<string>(FASHION_THEMES[0].id);
  const [openerId, setOpenerId] = useState<string>(FASHION_OOTD_OPENERS[0].id);
  const [detailId, setDetailId] = useState<string>(FASHION_OOTD_DETAILS[0].id);
  const [closingId, setClosingId] = useState<string>(FASHION_OOTD_CLOSINGS[0].id);
  const [voiceEval, setVoiceEval] = useState<PronunciationEvalResult | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [verdict, setVerdict] = useState<JudgeVerdict | null>(null);
  const [judgedSignature, setJudgedSignature] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const theme: FashionThemeDef = useMemo(
    () => FASHION_THEMES.find((t) => t.id === selectedThemeId) ?? FASHION_THEMES[0],
    [selectedThemeId]
  );

  const opener = useMemo(
    () => FASHION_OOTD_OPENERS.find((o) => o.id === openerId) ?? FASHION_OOTD_OPENERS[0],
    [openerId]
  );
  const detail = useMemo(
    () => FASHION_OOTD_DETAILS.find((d) => d.id === detailId) ?? FASHION_OOTD_DETAILS[0],
    [detailId]
  );
  const closing = useMemo(
    () => FASHION_OOTD_CLOSINGS.find((c) => c.id === closingId) ?? FASHION_OOTD_CLOSINGS[0],
    [closingId]
  );

  const ootdEn = `${opener.en} ${detail.en} ${closing.en}`;
  const ootdZh = `${opener.zh}，${detail.zh}，${closing.zh}`;

  const genderStyles = useMemo(
    () => AVATAR_BASE_STYLES.filter((s) => s.gender === rpg.avatarGender),
    [rpg.avatarGender]
  );

  const unlockedBySlot = useMemo(() => {
    const map: Record<CosmeticSlot, typeof COSMETIC_ITEMS> = {
      hairpiece: [],
      wing: [],
      aura: [],
    };
    for (const item of COSMETIC_ITEMS) {
      if (rpg.unlockedCosmetics.includes(item.id)) {
        map[item.slot].push(item);
      }
    }
    return map;
  }, [rpg.unlockedCosmetics]);

  const setupSignature = useMemo(
    () =>
      [
        selectedThemeId,
        rpg.avatarGender,
        rpg.avatarBaseStyle,
        rpg.hairColor.toLowerCase(),
        rpg.outfitLookMode,
        rpg.equippedCosmetics.hairpiece ?? '',
        rpg.equippedCosmetics.wing ?? '',
        rpg.equippedCosmetics.aura ?? '',
        openerId,
        detailId,
        closingId,
        voiceEval?.grade ?? '',
      ].join('|'),
    [
      selectedThemeId,
      rpg.avatarGender,
      rpg.avatarBaseStyle,
      rpg.hairColor,
      rpg.outfitLookMode,
      rpg.equippedCosmetics.hairpiece,
      rpg.equippedCosmetics.wing,
      rpg.equippedCosmetics.aura,
      openerId,
      detailId,
      closingId,
      voiceEval?.grade,
    ]
  );

  const alreadyJudgedCurrent = Boolean(verdict && judgedSignature === setupSignature);

  const handleSelectTheme = (id: string) => {
    audioEngine.playClick();
    stopSpeaking();
    setSelectedThemeId(id);
    setVerdict(null);
    setJudgedSignature(null);
    setVoiceEval(null);
  };

  const handleRunwayJudge = () => {
    if (alreadyJudgedCurrent) return;
    // 1. Style Score (max 58)
    let styleScore = 30;
    if (theme.preferredBaseStyles.includes(rpg.avatarBaseStyle)) {
      styleScore += 12;
    } else {
      styleScore += 5;
    }
    const curHairLower = rpg.hairColor.toLowerCase();
    if (theme.preferredHairColors.some((hex) => hex.toLowerCase() === curHairLower)) {
      styleScore += 6;
    } else {
      styleScore += 2;
    }
    const wornCosmetics = [
      rpg.equippedCosmetics.hairpiece,
      rpg.equippedCosmetics.wing,
      rpg.equippedCosmetics.aura,
    ].filter((c): c is CosmeticVisualId => Boolean(c));
    let cosMatchCount = 0;
    for (const c of wornCosmetics) {
      if (theme.preferredCosmetics.includes(c)) cosMatchCount += 1;
    }
    styleScore += Math.min(10, wornCosmetics.length * 2 + cosMatchCount * 4);
    styleScore = Math.min(58, styleScore);

    // 2. English OOTD Expression Score (max 32)
    let expressionScore = 14;
    const chosenTags = [opener.tag, detail.tag, closing.tag];
    for (const tag of chosenTags) {
      if (theme.preferredTags.includes(tag)) {
        expressionScore += 6;
      } else {
        expressionScore += 2;
      }
    }
    expressionScore = Math.min(32, expressionScore);

    // 3. Optional AI Voice Runway Bonus (max +12)
    const voiceBonus = voiceEval
      ? voiceEval.grade === 'S'
        ? 12
        : voiceEval.grade === 'A'
        ? 9
        : voiceEval.grade === 'B'
        ? 6
        : 3
      : 0;

    const totalScore = Math.min(100, styleScore + expressionScore + voiceBonus);
    const grade: 'S' | 'A' | 'B' = totalScore >= 86 ? 'S' : totalScore >= 72 ? 'A' : 'B';

    const mult = grade === 'S' ? 1.25 : grade === 'A' ? 1.0 : 0.8;
    const rewardCoins = Math.round(theme.rewardCoins * mult);
    const rewardExp = Math.round(theme.rewardExp * mult);
    const rewardBiscuits = theme.rewardBiscuits + (grade === 'S' ? 1 : 0);
    const rewardStarRibbon = theme.rewardStarRibbon + (grade === 'S' ? 1 : 0);

    const entry: FashionShowEntry = {
      id: `ootd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      themeId: theme.id,
      themeTitle: theme.titleZh,
      grade,
      score: totalScore,
      ootdSentenceEn: ootdEn,
      ootdSentenceZh: ootdZh,
      usedVoice: Boolean(voiceEval),
      avatarGender: rpg.avatarGender,
      avatarBaseStyle: rpg.avatarBaseStyle,
      hairColor: rpg.hairColor,
      equippedCosmetics: { ...rpg.equippedCosmetics },
      outfitLookMode: rpg.outfitLookMode,
      createdAt: Date.now(),
    };

    const res = onCompleteShow({
      entry,
      rewardCoins,
      rewardExp,
      rewardBiscuits,
      rewardStarRibbon,
    });

    if (grade === 'S') {
      audioEngine.playVictory();
    } else {
      audioEngine.playStar();
    }

    setVerdict({
      score: totalScore,
      grade,
      styleScore,
      expressionScore,
      voiceBonus,
      lunaNote:
        grade === 'S'
          ? '色彩层次和主题氛围简直浑然天成，这就是浮岛杂志封面级 OOTD！'
          : '整体剪裁很和谐！试试搭配主题偏好的基础风格或限定头饰，还能冲刺 S 级哦。',
      mokoNote:
        wornCosmetics.length > 0
          ? '头饰和羽翼在舞台灯下闪闪发亮，全场掌声停不下来喵！'
          : '造型很清爽！如果再去星光工坊添一件蝴蝶结或羽翼，气场直接翻倍喵！',
      kuriNote: voiceEval
        ? `你的英文 OOTD 走秀宣言发音获得 ${voiceEval.grade} 级，额外斩获 +${voiceBonus} 舞台加分！`
        : '英文搭配句式清晰自然！下次点一下「AI 语音走秀」念出来，还能多拿最高 +12 分！',
      rewardCoins,
      rewardExp,
      rewardBiscuits,
      rewardStarRibbon,
      leveledUp: res.leveledUp,
      newLevel: res.newLevel,
      isNewThemeBest: res.isNewThemeBest,
    });
    setJudgedSignature(setupSignature);
  };

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Top Bar */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE6D9] bg-white px-4 py-2 text-sm font-bold text-[#2F4538] shadow-xs hover:bg-[#F5FAF3]"
            >
              <ArrowLeft className="h-4 w-4" />
              返回浮岛
            </button>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1E3328] sm:text-2xl">
                浮岛主题穿搭秀
              </h1>
              <p className="text-xs font-medium text-[#5D7366]">
                搭配造型 · 组合英语 OOTD 走秀宣言 · 收集 S 级时尚手账封面
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-2xl border border-[#DCE6D9] bg-white p-1">
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setTab('runway');
                }}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold whitespace-nowrap transition ${
                  tab === 'runway'
                    ? 'bg-[#C85A7C] text-white'
                    : 'text-[#556B5E] hover:text-[#1E3328]'
                }`}
              >
                星光 T 台
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setTab('lookbook');
                }}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold whitespace-nowrap transition tabular-nums ${
                  tab === 'lookbook'
                    ? 'bg-[#C85A7C] text-white'
                    : 'text-[#556B5E] hover:text-[#1E3328]'
                }`}
              >
                OOTD 手账相册 ({fsState.lookbook.length})
              </button>
            </div>
            <div className="hidden items-center gap-1.5 rounded-2xl border border-[#EFE2BE] bg-[#FDF7E7] px-3.5 py-2 text-xs font-extrabold text-[#8E6514] tabular-nums sm:flex">
              <Coins className="h-4 w-4 text-[#D49B2A]" />
              {progress.coins}
            </div>
          </div>
        </header>

        {tab === 'lookbook' ? (
          /* ── OOTD Lookbook Gallery ── */
          <section className="rounded-3xl border border-[#E6DCE4] bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#1E3328]">
                  我的 OOTD 时尚手账相册
                </h2>
                <p className="text-xs text-[#5D7366]">
                  已登台 {fsState.totalShows} 次 · 已点亮 {fsState.completedThemeIds.length} / {FASHION_THEMES.length} 个主题舞台
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('runway')}
                className="min-h-[42px] rounded-xl bg-[#C85A7C] px-4 text-xs font-bold text-white hover:bg-[#B04868]"
              >
                去拍新的一套 OOTD
              </button>
            </div>

            {fsState.lookbook.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DFD2DC] bg-[#FDF9FB] px-6 py-12 text-center">
                <Camera className="mx-auto h-9 w-9 text-[#C85A7C] opacity-70" />
                <p className="mt-2 text-sm font-bold text-[#3D2C36]">还没有 OOTD 手账照片哦</p>
                <p className="mt-1 text-xs text-[#735F6A]">
                  回到星光 T 台挑选主题并完成一次走秀，就能收藏你的专属英语时尚画报！
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {fsState.lookbook.map((entry) => {
                  const th = FASHION_THEMES.find((t) => t.id === entry.themeId) ?? FASHION_THEMES[0];
                  return (
                    <article
                      key={entry.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-[#E8DCE3] bg-white shadow-xs"
                    >
                      <div
                        className="relative flex flex-col items-center justify-center px-4 pb-3 pt-4"
                        style={{ background: th.stageGradient }}
                      >
                        <div className="flex w-full items-center justify-between text-xs font-extrabold">
                          <span style={{ color: th.accentColor }}>{entry.themeTitle}</span>
                          <span
                            className={`rounded-lg px-2 py-0.5 text-xs font-black tabular-nums ${
                              entry.grade === 'S'
                                ? 'bg-[#FFF3CC] text-[#A16207]'
                                : entry.grade === 'A'
                                ? 'bg-[#FCE7F3] text-[#BE185D]'
                                : 'bg-white/90 text-[#4B5563]'
                            }`}
                          >
                            {entry.grade} 级 · {entry.score}分
                          </span>
                        </div>
                        <HeroPaperDoll
                          rpg={rpg}
                          previewOverride={{
                            avatarGender: entry.avatarGender,
                            avatarBaseStyle: entry.avatarBaseStyle,
                            hairColor: entry.hairColor,
                            hairpiece: entry.equippedCosmetics.hairpiece,
                            wing: entry.equippedCosmetics.wing,
                            aura: entry.equippedCosmetics.aura,
                            outfitLookMode: entry.outfitLookMode,
                            hideWeapon: true,
                          }}
                          size={136}
                          showMedal={false}
                        />
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <p className="font-en text-xs font-bold leading-relaxed text-[#1E3328]">
                            “{entry.ootdSentenceEn}”
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-[#627569]">
                            {entry.ootdSentenceZh}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-[#F0EAEF] pt-2.5 text-[11px] text-[#786872]">
                          <span>{entry.usedVoice ? 'AI 语音走秀认证' : '经典手账留念'}</span>
                          <button
                            type="button"
                            onClick={() => speakEnglish(entry.ootdSentenceEn, progress.audioPrefs.speechRate)}
                            className="flex items-center gap-1 font-bold text-[#C85A7C] hover:underline"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            朗读
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* ── Main Runway & Styling Split Layout ── */
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: Live Runway Stage + Backstage Quick Stylist */}
            <div className="space-y-4 lg:col-span-5">
              {/* Spotlight Stage Card */}
              <div
                className="relative overflow-hidden rounded-3xl border border-[#E8D5E0] p-5 shadow-sm"
                style={{ background: theme.stageGradient }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: theme.accentColor }}>
                      {theme.titleEn}
                    </div>
                    <h2 className="font-display text-lg font-extrabold text-[#231B22]">
                      {theme.titleZh}
                    </h2>
                  </div>
                  {(fsState.bestScores[theme.id] ?? 0) > 0 && (
                    <span className="rounded-xl bg-white/85 px-2.5 py-1 text-xs font-extrabold text-[#9A5B13] tabular-nums">
                      最高 {fsState.bestScores[theme.id]} 分
                    </span>
                  )}
                </div>

                <div className="my-3 flex flex-col items-center justify-center">
                  <div className="relative flex items-center justify-center">
                    <div
                      className="pointer-events-none absolute -bottom-1 h-7 w-40 rounded-full blur-md"
                      style={{ backgroundColor: `${theme.accentColor}38` }}
                    />
                    <HeroPaperDoll
                      rpg={rpg}
                      previewOverride={{ hideWeapon: true }}
                      size={186}
                    />
                  </div>
                </div>

                <p className="rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs leading-relaxed text-[#453540]">
                  <span className="font-extrabold" style={{ color: theme.accentColor }}>
                    主题提示：
                  </span>
                  {theme.subtitle}
                </p>
              </div>

              {/* Backstage Quick Stylist */}
              <div className="rounded-3xl border border-[#E2E8DF] bg-white p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#1E3328]">
                    <Palette className="h-4 w-4 text-[#C85A7C]" />
                    后台快捷更衣镜
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAtelier}
                    className="text-xs font-bold text-[#7B4FA6] hover:underline"
                  >
                    去星光工坊做新外观 →
                  </button>
                </div>

                {/* Gender + Base Style */}
                <div className="mb-3 flex items-center gap-2">
                  {(['female', 'male'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        onSelectAvatarStyle(g, AVATAR_GENDER_META[g].defaultStyleId, false);
                      }}
                      className={`flex-1 rounded-xl border py-1.5 text-xs font-bold transition ${
                        rpg.avatarGender === g
                          ? 'border-[#C85A7C] bg-[#FDF2F6] text-[#A83C5E]'
                          : 'border-[#DCE5DA] bg-[#FAFBF9] text-[#586B60]'
                      }`}
                    >
                      {AVATAR_GENDER_META[g].label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onChangeOutfitLookMode(
                        rpg.outfitLookMode === 'base_style' ? 'equipment' : 'base_style'
                      );
                    }}
                    className="rounded-xl border border-[#DCE5DA] bg-[#F7FAF6] px-2.5 py-1.5 text-xs font-bold text-[#2F4538]"
                  >
                    {rpg.outfitLookMode === 'base_style' ? '显示：风尚衣橱' : '显示：冒险战甲'}
                  </button>
                </div>

                <div className="mb-3 grid grid-cols-3 gap-1.5">
                  {genderStyles.map((st) => {
                    const active = rpg.avatarBaseStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          onSelectAvatarStyle(st.gender, st.id, false);
                        }}
                        className={`rounded-xl border px-2 py-2 text-center text-xs font-bold transition ${
                          active
                            ? 'border-[#C85A7C] bg-[#FDF2F6] text-[#A83C5E]'
                            : 'border-[#E2EAE0] bg-white text-[#4C6255] hover:bg-[#F7FAF6]'
                        }`}
                      >
                        {st.name}
                      </button>
                    );
                  })}
                </div>

                {/* Hair Color Swatches */}
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-[#5D7366]">发色：</span>
                  {HAIR_COLOR_PRESETS.map((hc) => {
                    const active = rpg.hairColor === hc.hex;
                    return (
                      <button
                        key={hc.id}
                        type="button"
                        title={hc.name}
                        aria-label={hc.name}
                        onClick={() => {
                          audioEngine.playClick();
                          onChangeHairColor(hc.hex);
                        }}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          active ? 'scale-110 border-[#C85A7C] ring-2 ring-[#F8C8D8]' : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: hc.hex }}
                      />
                    );
                  })}
                </div>

                {/* Unlocked Cosmetics Switcher */}
                <div className="space-y-2 border-t border-[#ECF1EB] pt-2.5">
                  {(['hairpiece', 'wing', 'aura'] as const).map((slot) => {
                    const list = unlockedBySlot[slot];
                    const slotTitle = slot === 'hairpiece' ? '头饰' : slot === 'wing' ? '羽翼' : '光环';
                    return (
                      <div key={slot} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="w-9 shrink-0 font-bold text-[#5D7366]">{slotTitle}：</span>
                        <button
                          type="button"
                          onClick={() => onEquipCosmetic(slot, null)}
                          className={`rounded-lg border px-2 py-1 font-semibold ${
                            rpg.equippedCosmetics[slot] === null
                              ? 'border-[#1F8A5B] bg-[#EEF9F1] text-[#176442]'
                              : 'border-[#E2EAE0] text-[#66786D]'
                          }`}
                        >
                          无
                        </button>
                        {list.length === 0 ? (
                          <span className="text-[#8E9E93]">尚未制作（去星光工坊解锁）</span>
                        ) : (
                          list.map((c) => {
                            const worn = rpg.equippedCosmetics[slot] === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  audioEngine.playClick();
                                  onEquipCosmetic(slot, worn ? null : c.id);
                                }}
                                className={`rounded-lg border px-2 py-1 font-semibold ${
                                  worn
                                    ? 'border-[#C85A7C] bg-[#FDF2F6] text-[#A83C5E]'
                                    : 'border-[#E2EAE0] text-[#4C6255]'
                                }`}
                              >
                                {c.name}
                              </button>
                            );
                          })
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Theme Picker + English OOTD Builder + Judge Result */}
            <div className="space-y-4 lg:col-span-7">
              {/* Theme Selector Grid */}
              <div className="rounded-3xl border border-[#E2E8DF] bg-white p-4 shadow-xs">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#1E3328]">1. 选择今日走秀主题</h3>
                  <span className="text-xs font-semibold text-[#64796C] tabular-nums">
                    已点亮 {fsState.completedThemeIds.length} / {FASHION_THEMES.length}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {FASHION_THEMES.map((t) => {
                    const active = t.id === theme.id;
                    const best = fsState.bestScores[t.id] ?? 0;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectTheme(t.id)}
                        className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                          active
                            ? 'border-[#C85A7C] bg-[#FFF5F8] shadow-xs'
                            : 'border-[#E4EBE1] bg-[#FAFCFA] hover:border-[#D7BCC8]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between text-[11px] font-bold">
                          <span style={{ color: t.accentColor }}>{t.titleEn.split(' ')[0]}</span>
                          {best > 0 && (
                            <span className="text-[#9A5B13] tabular-nums">{best}分</span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs font-extrabold text-[#1E3328]">
                          {t.titleZh}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* English OOTD Statement Builder */}
              <div className="rounded-3xl border border-[#E2E8DF] bg-white p-5 shadow-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#1E3328]">
                      2. 组合你的英文 OOTD 走秀宣言
                    </h3>
                    <p className="text-xs text-[#5D7366]">
                      选择最契合「{theme.titleZh}」主题的 3 段英文表达，让三位评委听懂你的搭配灵感！
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglish(ootdEn, progress.audioPrefs.speechRate)}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE6D9] bg-[#F5FAF4] px-3 text-xs font-bold text-[#1F8A5B] hover:bg-[#E7F5EA]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    试听整句
                  </button>
                </div>

                {/* Live Assembled English OOTD Preview */}
                <div className="mb-4 rounded-2xl border border-[#F0DAE3] bg-[#FFF8FA] p-3.5">
                  <p className="font-en text-sm font-bold leading-relaxed text-[#2A1D24]">
                    “{ootdEn}”
                  </p>
                  <p className="mt-1 text-xs text-[#6B5761]">{ootdZh}</p>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      label: '风格开场',
                      items: FASHION_OOTD_OPENERS,
                      selectedId: openerId,
                      onSelect: (id: string) => {
                        setOpenerId(id);
                        setVoiceEval(null);
                      },
                    },
                    {
                      label: '细节亮点',
                      items: FASHION_OOTD_DETAILS,
                      selectedId: detailId,
                      onSelect: (id: string) => {
                        setDetailId(id);
                        setVoiceEval(null);
                      },
                    },
                    {
                      label: '场景主题',
                      items: FASHION_OOTD_CLOSINGS,
                      selectedId: closingId,
                      onSelect: (id: string) => {
                        setClosingId(id);
                        setVoiceEval(null);
                      },
                    },
                  ].map((group) => (
                    <div key={group.label}>
                      <div className="mb-1.5 text-[11px] font-extrabold text-[#5D7366]">
                        {group.label}
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {group.items.map((chip) => {
                          const active = chip.id === group.selectedId;
                          return (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => {
                                audioEngine.playClick();
                                group.onSelect(chip.id);
                              }}
                              className={`rounded-xl border px-3 py-2 text-left transition ${
                                active
                                  ? 'border-[#C85A7C] bg-[#FDF2F6]'
                                  : 'border-[#E6ECE3] bg-[#FAFCFA] hover:border-[#D4BCC7]'
                              }`}
                            >
                              <div className="font-en text-xs font-bold text-[#1E3328]">{chip.en}</div>
                              <div className="text-[11px] text-[#667A6E]">{chip.zh}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Action Row: Optional AI Voice + Launch Runway */}
                <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#ECF1EB] pt-4">
                  <button
                    type="button"
                    onClick={() => setVoiceModalOpen(true)}
                    className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 px-4 text-sm font-extrabold transition ${
                      voiceEval
                        ? 'border-[#1F8A5B] bg-[#EEF9F1] text-[#176442]'
                        : 'border-[#DFC6EE] bg-[#FAF4FF] text-[#6E3E9E] hover:bg-[#F2E7FC]'
                    }`}
                  >
                    {voiceEval ? <Check className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    {voiceEval
                      ? `AI 语音走秀已认证（${voiceEval.grade} 级加分）`
                      : 'AI 语音朗读 OOTD（最高 +12 分）'}
                  </button>
                  <button
                    type="button"
                    disabled={alreadyJudgedCurrent}
                    onClick={handleRunwayJudge}
                    className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold shadow-sm transition ${
                      alreadyJudgedCurrent
                        ? 'cursor-not-allowed bg-[#E5DDE1] text-[#7D6C74]'
                        : 'bg-[#C85A7C] text-white hover:bg-[#B04868]'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                    {alreadyJudgedCurrent
                      ? '本套造型已打分 · 换装/换词或换主题可再秀'
                      : '登台走秀 · 评委打分'}
                  </button>
                </div>
              </div>

              {/* Judge Verdict Ceremony Card */}
              {verdict && (
                <div className="animate-pop-in rounded-3xl border-2 border-[#EBC0D0] bg-gradient-to-br from-[#FFF9FB] via-white to-[#FFF7EA] p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-2xl font-black text-[#C85A7C] tabular-nums">
                          {verdict.grade} 级评定 · {verdict.score} / 100
                        </span>
                        {verdict.isNewThemeBest && (
                          <span className="rounded-lg bg-[#FFF3CC] px-2 py-0.5 text-xs font-extrabold text-[#9A5B13]">
                            主题新纪录！
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-[#5E6E64] tabular-nums">
                        穿搭契合 {verdict.styleScore}/58 · 英语宣言 {verdict.expressionScore}/32
                        {verdict.voiceBonus > 0 ? ` · 语音加分 +${verdict.voiceBonus}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const idx = FASHION_THEMES.findIndex((t) => t.id === selectedThemeId);
                          const nextTheme = FASHION_THEMES[(idx + 1) % FASHION_THEMES.length];
                          handleSelectTheme(nextTheme.id);
                        }}
                        className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C85A7C] px-3.5 text-xs font-bold text-white hover:bg-[#B04868]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        挑战下一主题
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          stopSpeaking();
                          setTab('lookbook');
                        }}
                        className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5C6D2] bg-white px-3.5 text-xs font-bold text-[#A83C5E] hover:bg-[#FFF2F6]"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        查看手账封面
                      </button>
                    </div>
                  </div>

                  {/* Three Companion Judges Feedback */}
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                    {PARTY_COMPANIONS.map((p) => {
                      const note =
                        p.id === 'luna'
                          ? verdict.lunaNote
                          : p.id === 'moko'
                          ? verdict.mokoNote
                          : verdict.kuriNote;
                      return (
                        <div
                          key={p.id}
                          className="rounded-2xl border border-[#ECE4E8] bg-white p-3 text-xs"
                        >
                          <div className="flex items-center gap-1.5 font-extrabold" style={{ color: p.primaryColor }}>
                            <Star className="h-3.5 w-3.5 fill-current" />
                            评委 {p.name}
                          </div>
                          <p className="mt-1 leading-relaxed text-[#4C5E53]">{note}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Rewards Banner */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EEF9F1] px-4 py-2.5 text-xs font-extrabold text-[#176442] tabular-nums">
                    <span>
                      舞台奖励：+{verdict.rewardCoins} 枫币 · +{verdict.rewardExp} EXP · +{verdict.rewardBiscuits} 宠物饼干 · +{verdict.rewardStarRibbon} 星光丝带
                    </span>
                    {verdict.leveledUp && (
                      <span className="text-[#B87614]">恭喜升至 Lv.{verdict.newLevel}！</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <VoiceChantModal
        open={voiceModalOpen}
        context="fashion"
        mode="sentence"
        targetText={ootdEn}
        meaningZh={ootdZh}
        speechRate={progress.audioPrefs.speechRate}
        onApplyResult={(res) => {
          setVoiceEval(res);
          setVoiceModalOpen(false);
        }}
        onClose={() => setVoiceModalOpen(false)}
      />
    </div>
  );
}
