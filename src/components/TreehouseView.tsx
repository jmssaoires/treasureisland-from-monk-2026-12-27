import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Coffee,
  Eye,
  EyeOff,
  Gift,
  Heart,
  Home,
  Languages,
  Lock,
  MessageCircle,
  Mic,
  Music,
  Palette,
  ShoppingBag,
  Sparkles,
  Store,
  Volume2,
} from 'lucide-react';
import type {
  CompanionPet,
  PartnerId,
  PronunciationEvalResult,
  RpgState,
  TeaChatOption,
  TeaChatScenario,
  TreehouseFurnitureId,
  TreehouseSlot,
  TreehouseThemeId,
  WeatherId,
} from '../types';
import { BESTIARY_SPECIES, getMedalById } from '../data/rpgData';
import { CRAFT_MATERIAL_META, PARTY_COMPANIONS } from '../data/partyAtelierData';
import {
  getPartnerAffinityInfo,
  getTeaScenariosByPartner,
  PARTNER_AFFINITY_MILESTONES,
  TEA_SCENARIOS,
  TREEHOUSE_FURNITURE,
  TREEHOUSE_SLOT_META,
  TREEHOUSE_SLOTS,
  TREEHOUSE_THEMES,
} from '../data/treehouseData';
import {
  PARTNER_STORY_CHAPTERS,
  type PartnerStoryChapterDef,
} from '../data/depthSystemsData';
import { computeTreehousePassives } from '../utils/rpgEngine';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { TreehouseScene } from './TreehouseScene';
import {
  TreehouseCafePanel,
  type CafeShiftCompletePayload,
  type CafeShiftCompleteSummary,
} from './TreehouseCafePanel';
import { VoiceChantModal } from './VoiceChantModal';
import { FurnitureIcon, MaterialIcon, ScenicBackdropImage } from './GameItemIcon';
import { TreehouseAiChatPanel } from './TreehouseAiChatPanel';
import { ILLUSTRATED_ASSETS, PARTNER_PORTRAIT_URLS } from '../data/illustratedAssets';
import {
  MAGIC_CAULDRON_BREWS,
  TREEHOUSE_JUKEBOX_TRACKS,
  countTotalMysteryEggs,
  getDailyMysteryShopOffers,
} from '../data/funGameData';

export type TreehouseTab =
  | 'tea'
  | 'ai_chat'
  | 'cafe'
  | 'mystery_shop'
  | 'story'
  | 'decorate'
  | 'collection';
type TeaSessionPhase = 'dialogue' | 'speak_bonus' | 'summary';

export interface TeaChatCompletePayload {
  scenarioId: string;
  partnerId: PartnerId;
  baseAffinityGain: number;
  voiceBonusAffinity: number;
  rewardCoins: number;
  rewardExp: number;
  bonusStarRibbon: number;
  voiceGrade?: PronunciationEvalResult['grade'];
}

export interface TeaChatCompletionSummary {
  totalAffinityGain: number;
  isDailyFirst: boolean;
  leveledUp: boolean;
  newLevel: number;
  partnerLvBefore: number;
  partnerLvAfter: number;
  earnedCoins: number;
  earnedExp: number;
  bonusStarRibbon: number;
  voiceGrade?: PronunciationEvalResult['grade'];
  newlyUnlockedMedals?: string[];
}

interface TreehouseViewProps {
  rpg: RpgState;
  coins: number;
  activePet: CompanionPet;
  activeWeatherId: WeatherId;
  speechRate: number;
  onBack: () => void;
  onCraftFurniture: (furnitureId: TreehouseFurnitureId) => { ok: boolean; reason?: string };
  onCraftTheme: (themeId: TreehouseThemeId) => { ok: boolean; reason?: string };
  onPlaceFurniture: (slot: TreehouseSlot, furnitureId: TreehouseFurnitureId | null) => void;
  onSetTheme: (themeId: TreehouseThemeId) => void;
  onToggleBestiaryDisplay: (speciesId: string) => void;
  onCompleteTeaChat: (payload: TeaChatCompletePayload) => TeaChatCompletionSummary;
  onClaimAffinityMilestone: (
    rewardId: string
  ) => { ok: boolean; reason?: string; unlockedFurnitureName?: string };
  onCompleteStoryChapter: (
    chapterId: string,
    choiceId: string
  ) => { ok: boolean; reason?: string; nicknameGranted: string; isFirstClear: boolean };
  onUnlockCafeDish: (dishId: string) => { ok: boolean; reason?: string };
  onCompleteCafeShift: (payload: CafeShiftCompletePayload) => CafeShiftCompleteSummary;
  onAiChatReward?: (partnerId: PartnerId, score: number, isVoice?: boolean) => void;
  onBuyMysteryShopOffer?: (offerId: string) => { ok: boolean; reason?: string; message?: string };
  onOpenPetHub?: () => void;
  onSwitchBgmTrack?: (continentId: string) => void;
  initialTab?: TreehouseTab;
}

const PARTNER_BONDS_DESC: Record<PartnerId, string> = {
  luna: '好感 Lv.4 永久解锁：全冒险经验 +3%',
  moko: '好感 Lv.4 永久解锁：全冒险枫币 +3%',
  kuri: '好感 Lv.4 永久解锁：全基础属性 +2',
};

const PARTNER_IDLE_GREETINGS: Record<PartnerId, { en: string; mood: string }> = {
  luna: {
    en: 'Your treehouse feels so peaceful today! Shall we have some herbal tea?',
    mood: '轻捧花茶',
  },
  moko: {
    en: 'Whoa, this loft is super cozy! Ready to chat in English over macarons?',
    mood: '开心挥手',
  },
  kuri: {
    en: 'What a lovely breeze by the window! Let us share our adventure stories.',
    mood: '微风轻笑',
  },
};

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function TreehouseView({
  rpg,
  coins,
  activePet,
  activeWeatherId,
  speechRate,
  onBack,
  onCraftFurniture,
  onCraftTheme,
  onPlaceFurniture,
  onSetTheme,
  onToggleBestiaryDisplay,
  onCompleteTeaChat,
  onClaimAffinityMilestone,
  onCompleteStoryChapter,
  onUnlockCafeDish,
  onCompleteCafeShift,
  onAiChatReward,
  onBuyMysteryShopOffer,
  onOpenPetHub,
  onSwitchBgmTrack,
  initialTab,
}: TreehouseViewProps) {
  const [tab, setTab] = useState<TreehouseTab>(initialTab ?? 'tea');
  const [jukeboxIdx, setJukeboxIdx] = useState(0);
  const [cauldronBrew, setCauldronBrew] = useState<(typeof MAGIC_CAULDRON_BREWS)[number] | null>(null);
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<PartnerId>('luna');
  const [aiLiveSpeech, setAiLiveSpeech] = useState<{ text: string; mood: string } | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TreehouseSlot>('tea_table');
  const [photoMode, setPhotoMode] = useState(false);
  const [activeStory, setActiveStory] = useState<PartnerStoryChapterDef | null>(null);
  const [storyLineIdx, setStoryLineIdx] = useState(0);
  const [storyChosenReply, setStoryChosenReply] = useState<{
    en: string;
    zh: string;
    nickname: string;
    isFirstClear: boolean;
  } | null>(null);
  const [openLetterId, setOpenLetterId] = useState<string | null>(null);

  // Live preview states for Furniture & Theme Workshop
  const [previewThemeId, setPreviewThemeId] = useState<TreehouseThemeId | null>(null);
  const [previewFurniture, setPreviewFurniture] = useState<{
    slot: TreehouseSlot;
    id: TreehouseFurnitureId | null;
  } | null>(null);

  // Inline feedback banner
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  // Active Tea-Chat English Dialogue session state
  const [activeScenario, setActiveScenario] = useState<TeaChatScenario | null>(null);
  const [sessionPhase, setSessionPhase] = useState<TeaSessionPhase>('dialogue');
  const [turnIndex, setTurnIndex] = useState(0);
  const [chosenOption, setChosenOption] = useState<TeaChatOption | null>(null);
  const [accAffinity, setAccAffinity] = useState(0);
  const [showTranslation, setShowTranslation] = useState(true);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [completionSummary, setCompletionSummary] = useState<TeaChatCompletionSummary | null>(null);
  const [optionShuffleSeed, setOptionShuffleSeed] = useState(0);
  const sessionSettledRef = useRef(false);

  // Stop any ongoing speech synthesis cleanly when leaving TreehouseView
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const th = rpg.treehouse;
  const passives = useMemo(() => computeTreehousePassives(th), [th]);
  const mats = rpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 };
  const today = getTodayStr();
  const isDailyBonusAvailable = th.dailyTeaDate !== today || th.dailyTeaCount === 0;
  const hasTrophyShelfPlaced = Boolean(th.placedFurniture?.trophy_shelf);

  const selectedPartner =
    PARTY_COMPANIONS.find((p) => p.id === selectedPartnerId) ?? PARTY_COMPANIONS[0];
  const partnerScenarios = useMemo(
    () => getTeaScenariosByPartner(selectedPartnerId),
    [selectedPartnerId]
  );
  const partnerMilestones = useMemo(
    () => PARTNER_AFFINITY_MILESTONES.filter((m) => m.partnerId === selectedPartnerId),
    [selectedPartnerId]
  );
  const slotFurnitureList = useMemo(
    () => TREEHOUSE_FURNITURE.filter((f) => f.slot === selectedSlot),
    [selectedSlot]
  );

  const showNotice = (text: string, tone: 'ok' | 'warn' = 'ok') => {
    setNotice({ text, tone });
  };

  // Compute live partner speech bubble for the TreehouseScene
  const sceneSpeech = useMemo(() => {
    if (activeScenario) {
      if (sessionPhase === 'dialogue') {
        const turn = activeScenario.turns[turnIndex];
        if (chosenOption) {
          return { text: chosenOption.replyEn, mood: '开心回应' };
        }
        return { text: turn?.partnerEn ?? '', mood: turn?.moodLabel ?? '暖茶对话' };
      }
      if (sessionPhase === 'speak_bonus') {
        return {
          text: 'Try saying our golden phrase out loud — I am listening!',
          mood: '期待聆听',
        };
      }
      return {
        text: activeScenario.diaryQuoteEn,
        mood: '手账纪念',
      };
    }
    if (tab === 'ai_chat' && aiLiveSpeech) {
      return aiLiveSpeech;
    }
    const idle = PARTNER_IDLE_GREETINGS[selectedPartnerId];
    const nick = rpg.partnerStories?.customNicknames?.[selectedPartnerId];
    return {
      text: nick ? `Hi ${nick}! ${idle.en}` : idle.en,
      mood: nick ? `专属称呼：${nick}` : idle.mood,
    };
  }, [activeScenario, sessionPhase, turnIndex, chosenOption, selectedPartnerId, rpg.partnerStories?.customNicknames, tab, aiLiveSpeech]);

  const startTeaScenario = (scenario: TeaChatScenario) => {
    audioEngine.playClick();
    stopSpeaking();
    sessionSettledRef.current = false;
    setNotice(null);
    setPhotoMode(false);
    setPreviewThemeId(null);
    setPreviewFurniture(null);
    setSelectedPartnerId(scenario.partnerId);
    setActiveScenario(scenario);
    setSessionPhase('dialogue');
    setTurnIndex(0);
    setChosenOption(null);
    setAccAffinity(0);
    setCompletionSummary(null);
    setOptionShuffleSeed((s) => s + 1);
    const firstTurn = scenario.turns[0];
    if (firstTurn) {
      speakEnglish(firstTurn.partnerEn, speechRate);
    }
  };

  const handleChooseOption = (option: TeaChatOption) => {
    if (chosenOption) return;
    if (option.quality === 'ok') {
      audioEngine.playClick();
    } else {
      audioEngine.playCorrect();
    }
    setChosenOption(option);
    setAccAffinity((prev) => prev + option.affinityGain);
    speakEnglish(option.replyEn, speechRate);
  };

  const handleAdvanceTurn = () => {
    if (!activeScenario) return;
    audioEngine.playClick();
    stopSpeaking();
    if (turnIndex + 1 < activeScenario.turns.length) {
      const nextIdx = turnIndex + 1;
      setTurnIndex(nextIdx);
      setChosenOption(null);
      const nextTurn = activeScenario.turns[nextIdx];
      if (nextTurn) {
        speakEnglish(nextTurn.partnerEn, speechRate);
      }
    } else {
      setChosenOption(null);
      setSessionPhase('speak_bonus');
    }
  };

  const finishTeaSession = (voiceEval?: PronunciationEvalResult) => {
    if (!activeScenario || sessionSettledRef.current) return;
    sessionSettledRef.current = true;
    stopSpeaking();
    let voiceBonusAffinity = 0;
    let bonusStarRibbon = 0;
    if (voiceEval) {
      if (voiceEval.grade === 'S') {
        voiceBonusAffinity = 18;
        bonusStarRibbon = 1;
      } else if (voiceEval.grade === 'A') {
        voiceBonusAffinity = 12;
        bonusStarRibbon = 1;
      } else if (voiceEval.grade === 'B') {
        voiceBonusAffinity = 6;
      }
    }
    const res = onCompleteTeaChat({
      scenarioId: activeScenario.id,
      partnerId: activeScenario.partnerId,
      baseAffinityGain: accAffinity,
      voiceBonusAffinity,
      rewardCoins: activeScenario.rewardCoins,
      rewardExp: activeScenario.rewardExp,
      bonusStarRibbon,
      voiceGrade: voiceEval?.grade,
    });
    if (res.partnerLvAfter > res.partnerLvBefore || res.leveledUp) {
      audioEngine.playLevelUp();
    } else {
      audioEngine.playVictory();
    }
    setCompletionSummary({
      ...res,
      voiceGrade: voiceEval?.grade,
    });
    setSessionPhase('summary');
  };

  const exitTeaSession = () => {
    audioEngine.playClick();
    stopSpeaking();
    sessionSettledRef.current = false;
    setVoiceModalOpen(false);
    setActiveScenario(null);
    setSessionPhase('dialogue');
    setChosenOption(null);
    setCompletionSummary(null);
  };

  const handleSceneSelectSlot = (slot: TreehouseSlot) => {
    if (activeScenario) return;
    audioEngine.playClick();
    setSelectedSlot(slot);
    setTab('decorate');
  };

  const handleCraftThemeClick = (themeId: TreehouseThemeId, name: string) => {
    const res = onCraftTheme(themeId);
    if (res.ok) {
      audioEngine.playLevelUp();
      setPreviewThemeId(null);
      showNotice(`已解锁并切换树屋主题「${name}」，温馨度提升！`, 'ok');
    } else {
      audioEngine.playClick();
      showNotice(res.reason ?? '材料或枫币不足', 'warn');
    }
  };

  const handleCraftFurnitureClick = (furnitureId: TreehouseFurnitureId, name: string) => {
    const res = onCraftFurniture(furnitureId);
    if (res.ok) {
      audioEngine.playLevelUp();
      setPreviewFurniture(null);
      showNotice(`制作完成！「${name}」已摆进树屋，温馨度提升！`, 'ok');
    } else {
      audioEngine.playClick();
      showNotice(res.reason ?? '材料或枫币不足', 'warn');
    }
  };

  const handleClaimMilestoneClick = (rewardId: string) => {
    const res = onClaimAffinityMilestone(rewardId);
    if (res.ok) {
      audioEngine.playLevelUp();
      showNotice(
        res.unlockedFurnitureName
          ? `领取成功！专属纪念家具「${res.unlockedFurnitureName}」已自动摆进树屋！`
          : '好感里程碑赠礼已收入行囊！',
        'ok'
      );
    } else {
      showNotice(res.reason ?? '暂时无法领取', 'warn');
    }
  };

  const currentTurn =
    activeScenario && sessionPhase === 'dialogue' ? activeScenario.turns[turnIndex] : null;

  // Shuffle the 3 dialogue options per turn so the best answer is never predictably in slot #1
  const shuffledTurnOptions = useMemo(() => {
    if (!currentTurn || !activeScenario) return [];
    const copy = [...currentTurn.options];
    // Seeded deterministic permutation per session + scenario + turnIndex
    let hash = optionShuffleSeed * 31 + turnIndex * 17;
    for (let i = 0; i < activeScenario.id.length; i++) {
      hash = (hash * 33 + activeScenario.id.charCodeAt(i)) >>> 0;
    }
    for (let i = copy.length - 1; i > 0; i--) {
      hash = (hash * 1664525 + 1013904223) >>> 0;
      const j = hash % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [activeScenario, currentTurn, optionShuffleSeed, turnIndex]);

  return (
    <div className="mx-auto w-full max-w-[1060px] px-4 pb-12 pt-5 sm:px-6">
      {/* ── Top Navigation & Cozy Summary Bar ─────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              stopSpeaking();
              onBack();
            }}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4DEC9] bg-white px-3.5 py-2 text-xs font-bold text-[#1D2E25] shadow-2xs transition-colors hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>返回地图</span>
          </button>
          <div className="flex items-center gap-3">
            <div className="relative hidden h-11 w-16 shrink-0 overflow-hidden rounded-xl border border-[#D4DEC9] bg-[#E8F2E6] sm:block">
              <ScenicBackdropImage
                src={ILLUSTRATED_ASSETS.treehouseBackdrop}
                alt="浮岛树屋温馨手绘插画"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h1 className="font-display text-lg font-extrabold text-[#1D2E25] sm:text-xl">
                浮岛树屋 · 暖茶小筑
              </h1>
              <p className="text-xs text-[#586B60] tabular-nums">
                温馨度 <strong className="text-[#1F8A5B]">{passives.cozyScore}</strong> · 冒险经验{' '}
                <strong className="text-[#1F8A5B]">+{passives.expPct}%</strong> · 枫币掉落{' '}
                <strong className="text-[#D98218]">+{passives.coinPct}%</strong>
                {passives.allStat > 0 && (
                  <>
                    {' '}
                    · 全属性 <strong className="text-[#6F4FA6]">+{passives.allStat}</strong>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Right Materials & Photo Mode Toggle */}
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <div className="flex items-center gap-3 rounded-xl border border-[#DDE6D8] bg-white px-3.5 py-1.5 text-[#4D5F53]">
            <span>
              枫币 <strong className="text-[#B86A12]">{coins}</strong>
            </span>
            <span className="text-[#D4DEC9]">|</span>
            <span className="inline-flex items-center gap-1">
              <MaterialIcon materialKey="starRibbon" size={20} />
              <strong className="text-[#C85A7C]">{mats.starRibbon}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <MaterialIcon materialKey="melodyCrystal" size={20} />
              <strong className="text-[#3B6FB6]">{mats.melodyCrystal}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <MaterialIcon materialKey="moonDew" size={20} />
              <strong className="text-[#7B4FA6]">{mats.moonDew}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setPhotoMode((v) => !v);
            }}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
              photoMode
                ? 'border-[#1F8A5B] bg-[#1F8A5B] text-white'
                : 'border-[#D4DEC9] bg-white text-[#4D5F53] hover:border-[#1F8A5B] hover:text-[#1F8A5B]'
            }`}
          >
            {photoMode ? <EyeOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
            <span>{photoMode ? '退出留影' : '纯净留影'}</span>
          </button>
        </div>
      </div>

      {/* ── Focal Interactive Treehouse Scene ─────────────────────────────── */}
      <div className="mt-4">
        <TreehouseScene
          rpg={rpg}
          activePet={activePet}
          invitedPartnerId={selectedPartnerId}
          weatherId={activeWeatherId}
          previewThemeId={previewThemeId}
          previewFurniture={previewFurniture}
          activeSlot={tab === 'decorate' ? selectedSlot : null}
          partnerSpeech={sceneSpeech.text}
          partnerMood={sceneSpeech.mood}
          hideSpeechBubble={
            !activeScenario &&
            ((tab !== 'tea' && tab !== 'ai_chat') || Boolean(previewThemeId || previewFurniture))
          }
          photoMode={photoMode}
          onSelectSlot={handleSceneSelectSlot}
        />

        {/* Preview indicator bar if trying on unowned theme/furniture */}
        {(previewThemeId || previewFurniture) && (
          <div className="mt-2 flex items-center justify-between rounded-xl border border-[#E9D7A8] bg-[#FFFBEB] px-3.5 py-2 text-xs text-[#7A5412]">
            <span>正在树屋场景中实时预览外观效果（尚未应用到存档）</span>
            <button
              type="button"
              onClick={() => {
                setPreviewThemeId(null);
                setPreviewFurniture(null);
              }}
              className="shrink-0 whitespace-nowrap font-bold text-[#B86A12] underline hover:text-[#7A5412]"
            >
              恢复当前布置
            </button>
          </div>
        )}

        {/* Secret Base Interactive Toys Strip (Jukebox + Magic Cauldron + Egg Hatcher) */}
        {!photoMode && (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                const nextIdx = (jukeboxIdx + 1) % TREEHOUSE_JUKEBOX_TRACKS.length;
                setJukeboxIdx(nextIdx);
                const track = TREEHOUSE_JUKEBOX_TRACKS[nextIdx];
                onSwitchBgmTrack?.(track.id);
                audioEngine.playClick();
                showNotice(`🎵 点唱机已切换：「${track.name}」（${track.vibe}）`, 'ok');
              }}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-left transition-colors hover:border-[#1F8A5B] hover:bg-[#F5FBF7]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Music className="h-4 w-4 shrink-0 text-[#1F8A5B]" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[#1D2E25]">
                    点唱机切歌 · {TREEHOUSE_JUKEBOX_TRACKS[jukeboxIdx].name}
                  </div>
                  <div className="text-[11px] text-[#586B60]">点我切换 5 首树屋治愈 BGM</div>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-[#1F8A5B]">
                换曲
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const brew =
                  MAGIC_CAULDRON_BREWS[Math.floor(Math.random() * MAGIC_CAULDRON_BREWS.length)];
                setCauldronBrew(brew);
                audioEngine.playBubblePop();
                speakEnglish(brew.en, speechRate);
                showNotice(`🧪 魔法泡泡锅沸腾啦！调制出「${brew.name}」：${brew.zh}`, 'ok');
              }}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#DFD2EE] bg-[#FAF6FE] px-3.5 py-2 text-left transition-colors hover:border-[#7B4FA6]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-[#7B4FA6]" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[#2D2042]">
                    {cauldronBrew ? `泡泡锅：${cauldronBrew.name}` : '魔法泡泡锅 · 调制彩蛋'}
                  </div>
                  <div className="text-[11px] text-[#66567A]">
                    {cauldronBrew ? cauldronBrew.en : '点我冒泡泡、听趣味英语惊呼！'}
                  </div>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-[#7B4FA6]">
                熬煮
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onOpenPetHub?.();
              }}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#E8CFA0] bg-[#FFFBF0] px-3.5 py-2 text-left transition-colors hover:border-[#D98218]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Gift className="h-4 w-4 shrink-0 text-[#D98218]" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[#5E3E0D]">
                    神秘魔宠蛋孵化台
                  </div>
                  <div className="text-[11px] text-[#8A6A34] tabular-nums">
                    {countTotalMysteryEggs(rpg.mysteryEggs) > 0
                      ? `待孵化 ${countTotalMysteryEggs(rpg.mysteryEggs)} 枚 · 冲刺闪光萌宠！`
                      : '查看已孵出的灵伴与闪光图鉴'}
                  </div>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-lg bg-[#D98218] px-2.5 py-1 text-[11px] font-extrabold text-white">
                {countTotalMysteryEggs(rpg.mysteryEggs) > 0
                  ? `去敲蛋 (${countTotalMysteryEggs(rpg.mysteryEggs)})`
                  : '进蛋屋'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ── Inline Notice Banner ──────────────────────────────────────────── */}
      {notice && (
        <div
          className={`mt-3 flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.tone === 'ok'
              ? 'border-[#BFE3CE] bg-[#EFF9F3] text-[#176844]'
              : 'border-[#F0C89B] bg-[#FFF6EB] text-[#9A5212]'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-3 shrink-0 text-[11px] opacity-75 hover:opacity-100"
          >
            知道了
          </button>
        </div>
      )}

      {/* ── Main Segmented Tabs (Hidden during active Tea-Chat session) ──── */}
      {!activeScenario && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-b border-[#DCE5DA] pb-3">
          {(
            [
              { id: 'tea', label: '伙伴英语喝茶', icon: Coffee },
              { id: 'ai_chat', label: 'AI 自由英语聊', icon: MessageCircle },
              { id: 'cafe', label: '星光英语小铺', icon: Store },
              { id: 'mystery_shop', label: '每日神秘商店', icon: ShoppingBag },
              { id: 'story', label: '伙伴剧情小剧场', icon: Heart },
              { id: 'decorate', label: '家具工坊与布置', icon: Palette },
              { id: 'collection', label: '手办展柜与英语手账', icon: BookOpen },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setTab(item.id);
                  if (item.id !== 'decorate') {
                    setPreviewThemeId(null);
                    setPreviewFurniture(null);
                  }
                }}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  active
                    ? 'bg-[#1F8A5B] text-white shadow-2xs'
                    : 'border border-[#DCE5DA] bg-white text-[#4D5F53] hover:border-[#1F8A5B] hover:text-[#1F8A5B]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ACTIVE TEA-CHAT ENGLISH DIALOGUE SESSION                           */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeScenario && (
        <div className="mt-5 rounded-2xl border border-[#CFE0D2] bg-white p-5 shadow-xs">
          {/* Session Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECF1EB] pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#1F8A5B]">
                <Coffee className="h-4 w-4" />
                <span>
                  与 {selectedPartner.name} ({selectedPartner.enName}) 的下午茶 ·{' '}
                  {activeScenario.title}
                  {rpg.partnerStories?.customNicknames?.[selectedPartnerId]
                    ? ` · 亲昵称呼「${rpg.partnerStories.customNicknames[selectedPartnerId]}」`
                    : ''}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                {sessionPhase === 'dialogue'
                  ? `第 ${turnIndex + 1} / ${activeScenario.turns.length} 轮对话 · 本场已积累 +${accAffinity} 好感`
                  : sessionPhase === 'speak_bonus'
                  ? '最后一步：可选 AI 口语暖心朗读（冲刺额外好感与星尘丝带）'
                  : '本次树屋下午茶圆满完成！'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {sessionPhase === 'dialogue' && (
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D7E2D6] bg-[#F8FAF7] px-2.5 py-1.5 text-xs font-semibold text-[#4D5F53] hover:text-[#1D2E25]"
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>{showTranslation ? '隐藏中文' : '显示中文'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={exitTeaSession}
                className="shrink-0 whitespace-nowrap rounded-lg border border-[#D7E2D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#586B60] hover:text-[#1D2E25]"
              >
                返回列表
              </button>
            </div>
          </div>

          {/* Phase 1: 3-Turn Dialogue */}
          {sessionPhase === 'dialogue' && currentTurn && (
            <div className="mt-4 space-y-4">
              {/* Partner English Prompt */}
              <div className="rounded-xl border border-[#DCE8DD] bg-[#F4F9F5] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#1F8A5B]">
                      {selectedPartner.name} · {currentTurn.moodLabel}
                    </p>
                    <p className="mt-1.5 font-display text-base font-extrabold leading-snug text-[#1D2E25] sm:text-lg">
                      “{currentTurn.partnerEn}”
                    </p>
                    {showTranslation && (
                      <p className="mt-1 text-xs text-[#586B60]">{currentTurn.partnerZh}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentTurn.partnerEn, speechRate)}
                    className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#C6DFD2] bg-white px-3 py-1.5 text-xs font-bold text-[#1F8A5B] hover:bg-[#EAF5EE]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>重听</span>
                  </button>
                </div>
              </div>

              {/* Reply Choices or Partner Reaction */}
              {!chosenOption ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#4D5F53]">
                    选一句最自然地道的英语回复 {selectedPartner.name}：
                  </p>
                  {shuffledTurnOptions.map((opt, idx) => (
                    <div
                      key={`${turnIndex}-${idx}`}
                      className="flex items-center gap-2 rounded-xl border border-[#DCE5DA] bg-white p-3 transition-colors hover:border-[#1F8A5B] hover:bg-[#F7FBF8]"
                    >
                      <button
                        type="button"
                        onClick={() => handleChooseOption(opt)}
                        className="flex-1 text-left"
                      >
                        <p className="text-sm font-bold text-[#1D2E25]">{opt.en}</p>
                        {showTranslation && (
                          <p className="mt-0.5 text-xs text-[#586B60]">{opt.zh}</p>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakEnglish(opt.en, speechRate);
                        }}
                        aria-label="试听该句英语读音"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2EAE1] bg-[#F8FAF7] text-[#586B60] hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Player Choice + Partner Reply */}
                  <div className="rounded-xl border border-[#CDE3D4] bg-[#F2FAF5] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                      <span
                        className={
                          chosenOption.quality === 'best'
                            ? 'text-[#1F8A5B]'
                            : chosenOption.quality === 'good'
                            ? 'text-[#3B6FB6]'
                            : 'text-[#B86A12]'
                        }
                      >
                        {chosenOption.quality === 'best'
                          ? '超地道自然的英语表达！'
                          : chosenOption.quality === 'good'
                          ? '礼貌清晰的英语回复！'
                          : '暖心表达小贴士'}
                      </span>
                      <span className="text-[#C85A7C] tabular-nums">
                        +{chosenOption.affinityGain} 好感
                      </span>
                    </div>

                    <p className="mt-2 rounded-lg bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#4D5F53]">
                      你的回复：“{chosenOption.en}”
                    </p>

                    <p className="mt-2.5 text-sm font-bold text-[#1D2E25]">
                      {selectedPartner.name}：“{chosenOption.replyEn}”
                    </p>
                    <p className="mt-0.5 text-xs text-[#4D5F53]">{chosenOption.replyZh}</p>

                    <div className="mt-3 rounded-lg border border-[#DCE5DA] bg-white px-3 py-2 text-xs text-[#3C5044]">
                      <strong className="text-[#1F8A5B]">初中英语笔记：</strong>
                      {chosenOption.tipZh}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleAdvanceTurn}
                      className="rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#176F48]"
                    >
                      {turnIndex + 1 < activeScenario.turns.length
                        ? '继续下一轮对话'
                        : '进入暖茶口语时刻'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Phase 2: Optional AI Speaking Bonus */}
          {sessionPhase === 'speak_bonus' && (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-[#DCE8DD] bg-[#F6FAF7] p-5 text-center">
                <p className="text-xs font-bold text-[#1F8A5B]">
                  可选加分环节 · 用英语大声送出今天的树屋暖心金句
                </p>
                <p className="mt-2 font-display text-xl font-extrabold text-[#1D2E25] sm:text-2xl">
                  “{activeScenario.speakBonusLine.en}”
                </p>
                <p className="mt-1 font-mono text-xs text-[#4A579E]">
                  {activeScenario.speakBonusLine.phonetic}
                </p>
                <p className="mt-1 text-xs text-[#586B60]">{activeScenario.speakBonusLine.zh}</p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => speakEnglish(activeScenario.speakBonusLine.en, speechRate)}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4DEC9] bg-white px-4 py-2.5 text-xs font-bold text-[#1D2E25] hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>听示范读音</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceModalOpen(true)}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#176F48]"
                  >
                    <Mic className="h-4 w-4" />
                    <span>开口朗读赢额外好感 & 丝带</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => finishTeaSession()}
                    className="shrink-0 whitespace-nowrap rounded-xl border border-[#D7E2D6] bg-white px-4 py-2.5 text-xs font-semibold text-[#586B60] hover:text-[#1D2E25]"
                  >
                    跳过开麦，直接结算茶会
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Phase 3: Tea Session Summary */}
          {sessionPhase === 'summary' && completionSummary && (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-[#C5E2D0] bg-[#F2FAF5] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#1F8A5B]" />
                    <h3 className="font-display text-base font-extrabold text-[#1D2E25]">
                      树屋下午茶圆满结束！
                    </h3>
                  </div>
                  {completionSummary.isDailyFirst && (
                    <span className="text-xs font-bold text-[#D98218]">
                      今日首次茶会 · 1.5× 好感加成已生效
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs tabular-nums sm:grid-cols-4">
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">{selectedPartner.name}好感</div>
                    <div className="mt-0.5 text-base font-extrabold text-[#C85A7C]">
                      +{completionSummary.totalAffinityGain}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">枫币奖励</div>
                    <div className="mt-0.5 text-base font-extrabold text-[#B86A12]">
                      +{completionSummary.earnedCoins}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">冒险经验</div>
                    <div className="mt-0.5 text-base font-extrabold text-[#1F8A5B]">
                      +{completionSummary.earnedExp}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">口语心意</div>
                    <div className="mt-0.5 text-base font-extrabold text-[#3B6FB6]">
                      {completionSummary.voiceGrade
                        ? `${completionSummary.voiceGrade} 级${completionSummary.bonusStarRibbon > 0 ? ' +丝带' : ''}`
                        : '温馨完成'}
                    </div>
                  </div>
                </div>

                {completionSummary.partnerLvAfter > completionSummary.partnerLvBefore && (
                  <div className="mt-3 rounded-lg border border-[#F0C9D4] bg-[#FDF1F5] px-3.5 py-2 text-xs font-bold text-[#B33D62]">
                    好感升级！{selectedPartner.name} 达到了 Lv.{completionSummary.partnerLvAfter}，快去好感里程碑领取专属赠礼吧！
                  </div>
                )}

                {completionSummary.newlyUnlockedMedals && completionSummary.newlyUnlockedMedals.length > 0 && (
                  <div className="mt-2.5 rounded-lg border border-[#E7D4A1] bg-[#FFFBEB] px-3.5 py-2 text-xs font-bold text-[#9A6512]">
                    新解锁勋章：
                    {completionSummary.newlyUnlockedMedals
                      .map((id) => getMedalById(id)?.name ?? id)
                      .join(' · ')}
                  </div>
                )}

                <div className="mt-3 rounded-lg border border-[#DCE5DA] bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1F8A5B]">已收录至树屋英语手账</span>
                    <button
                      type="button"
                      onClick={() => speakEnglish(activeScenario.diaryQuoteEn, speechRate)}
                      className="flex items-center gap-1 text-xs font-bold text-[#1F8A5B] hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>朗读金句</span>
                    </button>
                  </div>
                  <p className="mt-1 font-display text-sm font-extrabold text-[#1D2E25]">
                    “{activeScenario.diaryQuoteEn}”
                  </p>
                  <p className="mt-0.5 text-xs text-[#586B60]">{activeScenario.diaryQuoteZh}</p>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={exitTeaSession}
                    className="rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#176F48]"
                  >
                    返回树屋茶室
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: PARTNER TEA-CHAT & AFFINITY                                 */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!activeScenario && tab === 'tea' && (
        <div className="mt-5 space-y-5">
          {/* 3 Partner Affinity Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {PARTY_COMPANIONS.map((p) => {
              const pId = p.id as PartnerId;
              const pts = th.partnerAffinity?.[pId] ?? 0;
              const info = getPartnerAffinityInfo(pts);
              const active = selectedPartnerId === pId;
              const customNick = rpg.partnerStories?.customNicknames?.[pId];
              const hasClaimable = PARTNER_AFFINITY_MILESTONES.some(
                (m) =>
                  m.partnerId === pId &&
                  info.level >= m.reqLevel &&
                  !th.claimedAffinityRewards.includes(m.rewardId)
              );

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setSelectedPartnerId(pId);
                  }}
                  className={`rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? 'border-[#1F8A5B] bg-[#F4FAF6] shadow-xs'
                      : 'border-[#DCE5DA] bg-white hover:border-[#A8C9B5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={PARTNER_PORTRAIT_URLS[pId]}
                        alt={`${p.name} 伙伴立绘`}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#DCE5DA] object-cover shadow-2xs"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: p.primaryColor }}
                          />
                          <span className="truncate font-display text-sm font-extrabold text-[#1D2E25]">
                            {p.name} · {p.enName}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[#586B60]">
                          {p.roleTitle}
                          {customNick ? ` · 叫你「${customNick}」` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-xs font-extrabold text-[#C85A7C]">
                        Lv.{info.level}
                      </span>
                      <p className="text-[11px] text-[#586B60]">{info.title}</p>
                    </div>
                  </div>

                  {/* Affinity Progress Bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-[#586B60] tabular-nums">
                      <span className="flex items-center gap-1">
                        <Heart className="h-3 w-3 text-[#C85A7C]" />
                        <span>好感 {pts}</span>
                      </span>
                      <span>
                        {info.nextPoints !== null ? `下一级 ${info.nextPoints}` : '已满级'}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#E5EDE4]">
                      <div
                        className="h-full rounded-full bg-[#D96B8E] transition-all"
                        style={{ width: `${info.progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#4D5F53]">{PARTNER_BONDS_DESC[pId]}</span>
                    {hasClaimable && (
                      <span className="shrink-0 whitespace-nowrap font-bold text-[#C85A7C]">
                        有赠礼可领
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Partner Milestone Gifts Strip */}
          <div className="rounded-2xl border border-[#DCE5DA] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2E25]">
                <Gift className="h-4 w-4 text-[#C85A7C]" />
                <span>{selectedPartner.name} 的好感里程碑赠礼</span>
              </div>
              <span className="text-[11px] text-[#586B60]">
                达到对应好感等级即可免费领取专属家具与稀有材料
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {partnerMilestones.map((m) => {
                const lv = getPartnerAffinityInfo(
                  th.partnerAffinity?.[selectedPartnerId] ?? 0
                ).level;
                const claimed = th.claimedAffinityRewards.includes(m.rewardId);
                const canClaim = !claimed && lv >= m.reqLevel;
                return (
                  <div
                    key={m.rewardId}
                    className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 text-xs ${
                      claimed
                        ? 'border-[#E2EAE1] bg-[#F8FAF7] text-[#6E7F74]'
                        : canClaim
                        ? 'border-[#E6AFC0] bg-[#FDF4F7] text-[#1D2E25]'
                        : 'border-[#E5EDE4] bg-white text-[#4D5F53]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-[#C85A7C] tabular-nums">好感 Lv.{m.reqLevel}</span>
                        {claimed && (
                          <span className="flex items-center gap-1 text-[11px] text-[#1F8A5B]">
                            <Check className="h-3.5 w-3.5" /> 已领取
                          </span>
                        )}
                      </div>
                      <p className="mt-1 leading-relaxed">{m.label}</p>
                    </div>
                    {!claimed && (
                      <button
                        type="button"
                        disabled={!canClaim}
                        onClick={() => handleClaimMilestoneClick(m.rewardId)}
                        className={`w-full rounded-lg py-1.5 text-xs font-bold transition-colors ${
                          canClaim
                            ? 'bg-[#C85A7C] text-white hover:bg-[#AE4868]'
                            : 'cursor-not-allowed bg-[#EEF2ED] text-[#8A9A90]'
                        }`}
                      >
                        {canClaim ? '领取专属赠礼' : `还差 Lv.${m.reqLevel}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Everyday Junior-High English Tea-Chat Scenarios */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                邀约 {selectedPartner.name} 英语喝茶（初中日常情景对话）
              </h2>
              <span className="text-xs font-semibold text-[#1F8A5B]">
                {isDailyBonusAvailable
                  ? '今日首次下午茶享 1.5× 好感与额外枫币！'
                  : '今日已完成首杯暖茶，随时可继续畅聊练英语'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {partnerScenarios.map((sc) => {
                const done = th.teaChatsCompletedIds.includes(sc.id);
                const partnerLv = getPartnerAffinityInfo(
                  th.partnerAffinity?.[selectedPartnerId] ?? 0
                ).level;
                const locked = partnerLv < sc.reqAffinityLv;
                return (
                  <div
                    key={sc.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                      locked
                        ? 'border-[#E6ECE5] bg-[#F8FAF7]'
                        : 'border-[#DCE5DA] bg-white hover:border-[#A8C9B5]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="text-[#1F8A5B]">
                          {sc.gradeHint} · {sc.teaDrinkName}
                        </span>
                        {done && (
                          <span className="flex items-center gap-0.5 text-[#586B60]">
                            <Check className="h-3.5 w-3.5 text-[#1F8A5B]" /> 已畅聊
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-sm font-extrabold text-[#1D2E25]">
                        {sc.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#586B60]">
                        {sc.summaryZh}
                      </p>
                      <p className="mt-2.5 text-[11px] text-[#4D5F53] tabular-nums">
                        3 轮英语互动 · 奖励 {sc.rewardCoins} 枫币 · {sc.rewardExp} EXP
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => startTeaScenario(sc)}
                      className={`mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors ${
                        locked
                          ? 'cursor-not-allowed bg-[#E5ECE4] text-[#7A8A80]'
                          : 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                      }`}
                    >
                      {locked ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>好感 Lv.{sc.reqAffinityLv} 解锁</span>
                        </>
                      ) : (
                        <>
                          <Coffee className="h-3.5 w-3.5" />
                          <span>{done ? '再喝一杯重温对话' : '泡茶开始英语聊天'}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 1.5: AI FREE ENGLISH CHAT WITH PARTNER                          */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!activeScenario && tab === 'ai_chat' && (
        <TreehouseAiChatPanel
          selectedPartnerId={selectedPartnerId}
          onSelectPartner={(id) => {
            setSelectedPartnerId(id);
            setAiLiveSpeech(null);
          }}
          activeWeatherId={activeWeatherId}
          speechRate={speechRate}
          customNickname={rpg.partnerStories?.customNicknames?.[selectedPartnerId]}
          onPartnerReply={(enText, moodTag) =>
            setAiLiveSpeech({ text: enText, mood: moodTag })
          }
          onAiChatReward={onAiChatReward}
        />
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: FURNITURE & THEME WORKSHOP                                  */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!activeScenario && tab === 'decorate' && (
        <div className="mt-5 space-y-6">
          {/* 4 Treehouse Themes */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                树屋全景主题（影响整体墙面、窗外风光与基础温馨度）
              </h2>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {TREEHOUSE_THEMES.map((t) => {
                const owned = th.unlockedThemes.includes(t.id);
                const equipped = th.themeId === t.id;
                const previewing = previewThemeId === t.id;
                return (
                  <div
                    key={t.id}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 ${
                      equipped
                        ? 'border-[#1F8A5B] bg-[#F4FAF6]'
                        : 'border-[#DCE5DA] bg-white'
                    }`}
                  >
                    <div>
                      <div
                        className="mb-2.5 flex h-10 items-end justify-between overflow-hidden rounded-xl border border-black/8 px-2.5 pb-1.5"
                        style={{
                          background: `linear-gradient(180deg, ${t.skyTop} 0%, ${t.wallTop} 52%, ${t.floorColor} 100%)`,
                        }}
                      >
                        <span
                          className="rounded-md bg-white/88 px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                          style={{ color: t.accentColor }}
                        >
                          +{t.cozyBonus} 温馨
                        </span>
                      </div>
                      <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                        {t.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#586B60]">{t.desc}</p>
                      {!owned && (
                        <div className="mt-2 text-[11px] font-semibold text-[#7A5412] tabular-nums">
                          配方：{t.coinCost} 枫币
                          {t.recipe.starRibbon ? ` · 丝带×${t.recipe.starRibbon}` : ''}
                          {t.recipe.melodyCrystal ? ` · 水晶×${t.recipe.melodyCrystal}` : ''}
                          {t.recipe.moonDew ? ` · 花露×${t.recipe.moonDew}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          setPreviewThemeId(previewing ? null : t.id);
                        }}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4DEC9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4D5F53] hover:text-[#1D2E25]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{previewing ? '取消' : '预览'}</span>
                      </button>

                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => {
                            audioEngine.playClick();
                            setPreviewThemeId(null);
                            onSetTheme(t.id);
                            showNotice(`已切换树屋主题「${t.name}」！`, 'ok');
                          }}
                          className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                            equipped
                              ? 'bg-[#DCEEE3] text-[#176844]'
                              : 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                          }`}
                        >
                          {equipped ? '使用中' : '切换主题'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCraftThemeClick(t.id, t.name)}
                          className="flex-1 rounded-lg bg-[#D98218] py-1.5 text-xs font-bold text-white hover:bg-[#BD6E10]"
                        >
                          制作解锁
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6 Furniture Slots Workshop */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                家具工坊（点上方树屋场景任意角落也可快速切换位置）
              </h2>
              <span className="text-xs text-[#586B60]">
                {TREEHOUSE_SLOT_META[selectedSlot].shortHint}
              </span>
            </div>

            {/* Slot Filter Tabs */}
            <div className="mt-3 flex flex-wrap gap-2">
              {TREEHOUSE_SLOTS.map((slot) => {
                const active = selectedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedSlot(slot);
                      setPreviewFurniture(null);
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-[#1D2E25] text-white'
                        : 'border border-[#DCE5DA] bg-white text-[#4D5F53] hover:border-[#1F8A5B]'
                    }`}
                  >
                    {TREEHOUSE_SLOT_META[slot].label}
                  </button>
                );
              })}
            </div>

            {/* Furniture Items for Active Slot */}
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {slotFurnitureList.map((f) => {
                const owned = th.unlockedFurniture.includes(f.id);
                const placedHere = th.placedFurniture[selectedSlot] === f.id;
                const previewing =
                  previewFurniture?.slot === selectedSlot && previewFurniture?.id === f.id;
                const giftPartner = f.giftFromPartner
                  ? PARTY_COMPANIONS.find((p) => p.id === f.giftFromPartner)
                  : null;

                return (
                  <div
                    key={f.id}
                    className={`item-card-lift flex flex-col justify-between rounded-2xl border p-4 ${
                      placedHere
                        ? 'border-[#1F8A5B] bg-[#F4FAF6]'
                        : 'border-[#DCE5DA] bg-white hover:border-[#A8C9B5]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start gap-3">
                        <FurnitureIcon furniture={f} size={52} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="truncate font-display text-sm font-extrabold text-[#1D2E25]">
                              {f.name}
                            </h3>
                            <span className="shrink-0 text-xs font-bold text-[#1F8A5B] tabular-nums">
                              +{f.cozyPoints} 温馨
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#586B60]">{f.desc}</p>
                        </div>
                      </div>

                      {!owned && !giftPartner && (
                        <div className="mt-2.5 text-[11px] font-semibold text-[#7A5412] tabular-nums">
                          制作需要：{f.coinCost} 枫币
                          {f.recipe.starRibbon
                            ? ` · ${CRAFT_MATERIAL_META.starRibbon.name}×${f.recipe.starRibbon}`
                            : ''}
                          {f.recipe.melodyCrystal
                            ? ` · ${CRAFT_MATERIAL_META.melodyCrystal.name}×${f.recipe.melodyCrystal}`
                            : ''}
                          {f.recipe.moonDew
                            ? ` · ${CRAFT_MATERIAL_META.moonDew.name}×${f.recipe.moonDew}`
                            : ''}
                        </div>
                      )}
                      {!owned && giftPartner && (
                        <div className="mt-2.5 text-[11px] font-bold text-[#C85A7C]">
                          {giftPartner.name} 好感 Lv.{f.giftReqLevel ?? 2} 免费纪念赠礼
                        </div>
                      )}
                    </div>

                    <div className="mt-3.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          setPreviewFurniture(
                            previewing ? null : { slot: selectedSlot, id: f.id }
                          );
                        }}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4DEC9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4D5F53] hover:text-[#1D2E25]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{previewing ? '取消' : '试摆'}</span>
                      </button>

                      {owned ? (
                        <button
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setPreviewFurniture(null);
                            onPlaceFurniture(selectedSlot, placedHere ? null : f.id);
                            showNotice(
                              placedHere ? `已收起「${f.name}」` : `已将「${f.name}」摆进树屋！`,
                              'ok'
                            );
                          }}
                          className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                            placedHere
                              ? 'border border-[#1F8A5B] bg-white text-[#1F8A5B] hover:bg-[#EFF9F3]'
                              : 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                          }`}
                        >
                          {placedHere ? '已摆放（点此收起）' : '摆进树屋'}
                        </button>
                      ) : giftPartner ? (
                        <button
                          type="button"
                          onClick={() => {
                            audioEngine.playClick();
                            setSelectedPartnerId(giftPartner.id as PartnerId);
                            setTab('tea');
                          }}
                          className="flex-1 rounded-lg border border-[#E6AFC0] bg-[#FDF4F7] py-1.5 text-xs font-bold text-[#C85A7C] hover:bg-[#FAE7EE]"
                        >
                          去和{giftPartner.name}喝茶
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCraftFurnitureClick(f.id, f.name)}
                          className="flex-1 rounded-lg bg-[#D98218] py-1.5 text-xs font-bold text-white hover:bg-[#BD6E10]"
                        >
                          制作并摆放
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: BESTIARY TROPHY DISPLAY & ENGLISH TEA DIARY                 */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!activeScenario && tab === 'collection' && (
        <div className="mt-5 space-y-6">
          {/* Bestiary Mini Figurine Shelf Selector */}
          <div className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                  词怪手办陈列柜（已陈列 {th.displayedBestiaryIds.length} / 3 只）
                </h2>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  在各大陆打怪收集到词怪图鉴卡片后，即可把萌萌迷你手办摆上树屋右上角展柜，每只额外 +6 温馨度！
                </p>
              </div>
              <span className="text-xs font-bold text-[#1F8A5B] tabular-nums">
                当前展柜加成：+{hasTrophyShelfPlaced ? th.displayedBestiaryIds.length * 6 : 0} 温馨度
              </span>
            </div>

            {!hasTrophyShelfPlaced && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0C89B] bg-[#FFF6EB] px-3.5 py-2.5 text-xs font-semibold text-[#9A5212]">
                <span>你当前收起了「手办展柜」，重新摆上展柜后，这里选中的词怪手办与温馨度加成才会显示在树屋中！</span>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setSelectedSlot('trophy_shelf');
                    setTab('decorate');
                  }}
                  className="shrink-0 whitespace-nowrap rounded-lg bg-[#D98218] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#BD6E10]"
                >
                  去摆上展柜
                </button>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {BESTIARY_SPECIES.map((sp) => {
                const entry = rpg.bestiary?.[sp.id];
                const collected = (entry?.cards ?? 0) > 0;
                const displayed = th.displayedBestiaryIds.includes(sp.id);

                return (
                  <button
                    key={sp.id}
                    type="button"
                    disabled={!collected}
                    onClick={() => {
                      audioEngine.playClick();
                      onToggleBestiaryDisplay(sp.id);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                      displayed
                        ? 'border-[#1F8A5B] bg-[#F2FAF5]'
                        : collected
                        ? 'border-[#DCE5DA] bg-white hover:border-[#A8C9B5]'
                        : 'cursor-not-allowed border-[#ECEFEA] bg-[#F8FAF7] opacity-65'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: collected ? sp.primaryColor : '#B8C2BC' }}
                        />
                        <span className="truncate text-xs font-bold text-[#1D2E25]">
                          {sp.name}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#586B60]">
                        {collected ? `已收集 ${entry.cards} 张` : `${sp.continentHint}掉落`}
                      </p>
                    </div>
                    {displayed ? (
                      <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-[#1F8A5B]">
                        展柜中
                      </span>
                    ) : collected ? (
                      <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-[#586B60]">
                        摆上去
                      </span>
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#9AA89F]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Treehouse English Tea Diary */}
          <div className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                  树屋英语喝茶手账（已收录 {th.teaChatsCompletedIds.length} / {TEA_SCENARIOS.length} 篇）
                </h2>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  每次和伙伴完成下午茶对话都会珍藏一句地道初中英语金句与语法要点，随时点喇叭跟读复习！
                </p>
              </div>
              <Home className="h-4 w-4 text-[#1F8A5B]" />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {TEA_SCENARIOS.map((sc) => {
                const unlocked = th.teaChatsCompletedIds.includes(sc.id);
                const partner = PARTY_COMPANIONS.find((p) => p.id === sc.partnerId);
                return (
                  <div
                    key={sc.id}
                    className={`rounded-xl border p-3.5 ${
                      unlocked
                        ? 'border-[#D5E6D9] bg-[#F7FBF8]'
                        : 'border-[#EAEFEA] bg-[#F9FAF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="text-[#1F8A5B]">
                        {partner?.name} · {sc.title}
                      </span>
                      {unlocked && (
                        <button
                          type="button"
                          onClick={() => speakEnglish(sc.diaryQuoteEn, speechRate)}
                          className="flex items-center gap-0.5 text-[#1F8A5B] hover:underline"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>听读</span>
                        </button>
                      )}
                    </div>
                    {unlocked ? (
                      <>
                        <p className="mt-2 font-display text-sm font-extrabold leading-snug text-[#1D2E25]">
                          “{sc.diaryQuoteEn}”
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#586B60]">
                          {sc.diaryQuoteZh}
                        </p>
                      </>
                    ) : (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-[#7E8F84]">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>完成「{sc.title}」下午茶后解锁金句与语法手账</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: PARTNER MINI-STORY THEATER & COLLECTIBLE LETTERS            */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!activeScenario && tab === 'story' && (() => {
        const ps = rpg.partnerStories ?? {
          completedChapterIds: [],
          customNicknames: {},
          unlockedLetters: [],
        };
        const partner = PARTY_COMPANIONS.find((p) => p.id === selectedPartnerId) ?? PARTY_COMPANIONS[0];
        const partnerLv = getPartnerAffinityInfo(th.partnerAffinity?.[selectedPartnerId] ?? 0).level;
        const chapters = PARTNER_STORY_CHAPTERS.filter((c) => c.partnerId === selectedPartnerId);
        const curNick = ps.customNicknames[selectedPartnerId];

        return (
          <div className="mt-5 space-y-5">
            {/* Partner Selector Strip */}
            <div className="grid gap-3 sm:grid-cols-3">
              {PARTY_COMPANIONS.map((p) => {
                const lv = getPartnerAffinityInfo(th.partnerAffinity?.[p.id] ?? 0).level;
                const nick = ps.customNicknames[p.id];
                const doneCount = PARTNER_STORY_CHAPTERS.filter(
                  (c) => c.partnerId === p.id && ps.completedChapterIds.includes(c.id)
                ).length;
                const active = p.id === selectedPartnerId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      stopSpeaking();
                      setSelectedPartnerId(p.id);
                      setActiveStory(null);
                      setStoryChosenReply(null);
                    }}
                    className={`rounded-2xl border-2 p-4 text-left transition ${
                      active
                        ? 'border-[#C85A7C] bg-[#FFF6F9]'
                        : 'border-[#DCE5DA] bg-white hover:border-[#C9D8C7]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span style={{ color: p.primaryColor }}>{p.name} · {p.enName}</span>
                      <span className="text-[#586B60] tabular-nums">好感 Lv.{lv}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-[#586B60]">
                      剧情进度 {doneCount}/3 章{nick ? ` · 叫你「${nick}」` : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Story Visual-Novel Reader */}
            {activeStory ? (
              <div className="rounded-3xl border-2 border-[#EBC0D0] bg-gradient-to-br from-[#FFF9FB] via-white to-[#FFF8EC] p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E0E7] pb-3">
                  <div>
                    <div className="text-xs font-extrabold" style={{ color: partner.primaryColor }}>
                      {partner.name}支线小剧场 · 第 {activeStory.chapterNum} 章
                    </div>
                    <h3 className="font-display text-lg font-extrabold text-[#1E3328]">
                      {activeStory.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setActiveStory(null);
                      setStoryChosenReply(null);
                    }}
                    className="rounded-xl border border-[#DCE5DA] bg-white px-3 py-1.5 text-xs font-bold text-[#586B60] hover:bg-[#F5FAF4]"
                  >
                    返回章节列表
                  </button>
                </div>

                {/* Story Lines */}
                <div className="mt-4 space-y-2.5">
                  {activeStory.lines.slice(0, storyLineIdx + 1).map((line, i) => (
                    <div
                      key={i}
                      className={`rounded-2xl border p-3.5 ${
                        line.speaker === 'narrator'
                          ? 'border-[#ECE6DC] bg-[#FBF9F4] text-[#6B5F52]'
                          : 'border-[#F0DCE4] bg-white text-[#1E3328]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold" style={{ color: line.speaker === 'narrator' ? '#8A7B68' : partner.primaryColor }}>
                          {line.speaker === 'narrator' ? '旁白' : `${partner.name} (${partner.enName})`}
                        </span>
                        <button
                          type="button"
                          onClick={() => speakEnglish(line.en, speechRate)}
                          className="flex items-center gap-1 text-[11px] font-bold text-[#1F8A5B] hover:underline"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          朗读
                        </button>
                      </div>
                      <p className="mt-1 font-en text-sm font-bold leading-relaxed">{line.en}</p>
                      <p className="mt-0.5 text-xs text-[#5B6E62]">{line.zh}</p>
                    </div>
                  ))}
                </div>

                {/* Next Line OR Branch Choice OR Ending Reply */}
                {storyLineIdx < activeStory.lines.length - 1 ? (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        const nextIdx = storyLineIdx + 1;
                        setStoryLineIdx(nextIdx);
                        speakEnglish(activeStory.lines[nextIdx].en, speechRate);
                      }}
                      className="min-h-[42px] rounded-xl bg-[#C85A7C] px-5 text-xs font-extrabold text-white hover:bg-[#B04868]"
                    >
                      继续剧情 ({storyLineIdx + 1}/{activeStory.lines.length}) →
                    </button>
                  </div>
                ) : !storyChosenReply ? (
                  <div className="mt-5 rounded-2xl border border-[#F0D5DF] bg-[#FFF5F8] p-4">
                    <div className="mb-2.5 text-xs font-extrabold text-[#A83C5E]">
                      做出你的回应（将解锁专属称呼与伙伴手写信）：
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {activeStory.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => {
                            const res = onCompleteStoryChapter(activeStory.id, ch.id);
                            if (res.ok) {
                              audioEngine.playVictory();
                              speakEnglish(ch.partnerReplyEn, speechRate);
                              setStoryChosenReply({
                                en: ch.partnerReplyEn,
                                zh: ch.partnerReplyZh,
                                nickname: res.nicknameGranted,
                                isFirstClear: res.isFirstClear,
                              });
                              showNotice(
                                res.isFirstClear
                                  ? `完成剧情「${activeStory.title}」！获得专属称呼「${res.nicknameGranted}」、手写信与丰厚奖励！`
                                  : `已将 ${partner.name} 对你的专属称呼更新为「${res.nicknameGranted}」！`,
                                'ok'
                              );
                            }
                          }}
                          className="rounded-xl border-2 border-[#EBC6D4] bg-white p-3.5 text-left transition hover:border-[#C85A7C] hover:bg-[#FFF9FB]"
                        >
                          <div className="font-en text-xs font-extrabold text-[#1E3328]">
                            “{ch.labelEn}”
                          </div>
                          <div className="mt-0.5 text-xs text-[#5E6E64]">{ch.labelZh}</div>
                          <div className="mt-1.5 text-[11px] font-bold text-[#C85A7C]">
                            解锁称呼：「{ch.nicknameGranted}」
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3 rounded-2xl border border-[#C6E5D0] bg-[#F2FBF5] p-4">
                    <div className="text-xs font-extrabold text-[#176442]">
                      {partner.name} 开心地回应了你 · 专属称呼「{storyChosenReply.nickname}」已生效！
                    </div>
                    <p className="font-en text-sm font-bold text-[#1E3328]">
                      “{storyChosenReply.en}”
                    </p>
                    <p className="text-xs text-[#4C6255]">{storyChosenReply.zh}</p>
                    {storyChosenReply.isFirstClear && (
                      <div className="text-xs font-extrabold text-[#9A5B13] tabular-nums">
                        首通奖励：+{activeStory.rewardCoins} 枫币 · +{activeStory.rewardExp} EXP · +{activeStory.rewardBiscuits} 宠物饼干 · +{activeStory.rewardStarRibbon} 星光丝带
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenLetterId(activeStory.id);
                          setActiveStory(null);
                          setStoryChosenReply(null);
                        }}
                        className="min-h-[38px] rounded-xl bg-[#1F8A5B] px-4 text-xs font-extrabold text-white hover:bg-[#176F48]"
                      >
                        拆开「{activeStory.letterTitle}」
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          stopSpeaking();
                          setActiveStory(null);
                          setStoryChosenReply(null);
                        }}
                        className="min-h-[38px] rounded-xl border border-[#C6DFD2] bg-white px-4 text-xs font-bold text-[#2F4538]"
                      >
                        返回小剧场
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Chapter List */
              <div className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-extrabold text-[#1E3328]">
                      {partner.name}的浮岛支线小剧场
                    </h2>
                    <p className="text-xs text-[#586B60]">
                      当前好感 Lv.{partnerLv}{curNick ? ` · ${partner.name}现在亲切地叫你「${curNick}」` : ' · 完成第一章即可定制伙伴对你的专属称呼！'}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  {chapters.map((ch) => {
                    const unlocked = partnerLv >= ch.reqAffinityLevel;
                    const done = ps.completedChapterIds.includes(ch.id);
                    return (
                      <div
                        key={ch.id}
                        className={`flex flex-col justify-between rounded-2xl border p-4 ${
                          done
                            ? 'border-[#C6E5D0] bg-[#F4FBF6]'
                            : unlocked
                            ? 'border-[#EBD0DB] bg-[#FFF9FB]'
                            : 'border-[#E6ECE4] bg-[#F9FAF8]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-extrabold">
                            <span style={{ color: partner.primaryColor }}>第 {ch.chapterNum} 章</span>
                            <span className="text-[#667B6E]">
                              {done ? '✓ 已通关' : unlocked ? '可立即体验' : `需好感 Lv.${ch.reqAffinityLevel}`}
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-sm font-extrabold text-[#1E3328]">
                            {ch.title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#5D7366]">{ch.subtitle}</p>
                          <p className="mt-2 text-[11px] font-semibold text-[#9A5B13] tabular-nums">
                            首通礼：{ch.rewardCoins} 枫币 · {ch.rewardBiscuits} 宠物饼干 · 专属手写信
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => {
                            audioEngine.playClick();
                            setActiveStory(ch);
                            setStoryLineIdx(0);
                            setStoryChosenReply(null);
                            speakEnglish(ch.lines[0].en, speechRate);
                          }}
                          className={`mt-3 min-h-[38px] w-full rounded-xl text-xs font-extrabold transition ${
                            unlocked
                              ? 'bg-[#C85A7C] text-white hover:bg-[#B04868]'
                              : 'cursor-not-allowed bg-[#EAEFE8] text-[#8E9E93]'
                          }`}
                        >
                          {unlocked ? (done ? '重温剧情 / 更换称呼' : '开始阅读剧情') : `与${partner.name}喝茶升至 Lv.${ch.reqAffinityLevel}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Collectible Partner Letters Box */}
            <div className="rounded-2xl border border-[#E5DEC9] bg-[#FFFCF5] p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#3B2E1E]">
                    伙伴专属手写信收藏匣
                  </h3>
                  <p className="text-xs text-[#736451]">
                    已收藏 {ps.unlockedLetters.length} / {PARTNER_STORY_CHAPTERS.length} 封伙伴亲笔英文手写信
                  </p>
                </div>
                <Sparkles className="h-4 w-4 text-[#C48216]" />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PARTNER_STORY_CHAPTERS.map((ch) => {
                  const hasLetter = ps.unlockedLetters.includes(ch.id);
                  const letterPartner = PARTY_COMPANIONS.find((p) => p.id === ch.partnerId);
                  const expanded = openLetterId === ch.id;
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        hasLetter
                          ? 'border-[#E6D4AC] bg-white shadow-2xs'
                          : 'border-[#ECE7DC] bg-[#F8F6F0]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span style={{ color: letterPartner?.primaryColor ?? '#586B60' }}>
                          {letterPartner?.name} · 第{ch.chapterNum}章纪念信
                        </span>
                        {hasLetter && (
                          <button
                            type="button"
                            onClick={() => speakEnglish(ch.letterBodyEn, speechRate)}
                            className="flex items-center gap-0.5 text-[#1F8A5B] hover:underline"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            听读
                          </button>
                        )}
                      </div>
                      <div className="mt-1 font-display text-sm font-extrabold text-[#2D2216]">
                        {ch.letterTitle}
                      </div>
                      {hasLetter ? (
                        <>
                          <p className={`mt-1.5 font-en text-xs leading-relaxed text-[#3A3127] ${expanded ? '' : 'line-clamp-2'}`}>
                            {ch.letterBodyEn}
                          </p>
                          <p className={`mt-1 text-[11px] leading-relaxed text-[#6E6050] ${expanded ? '' : 'line-clamp-2'}`}>
                            {ch.letterBodyZh}
                          </p>
                          <button
                            type="button"
                            onClick={() => setOpenLetterId(expanded ? null : ch.id)}
                            className="mt-2 text-[11px] font-bold text-[#9A5B13] hover:underline"
                          >
                            {expanded ? '收起信纸' : '展开全文'}
                          </button>
                        </>
                      ) : (
                        <p className="mt-2 flex items-center gap-1 text-xs text-[#8A7E6D]">
                          <Lock className="h-3.5 w-3.5" />
                          <span>完成剧情「{ch.title}」拆封此信</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: TREEHOUSE ENGLISH CAFÉ MANAGEMENT                           */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!activeScenario && tab === 'cafe' && (
        <TreehouseCafePanel
          rpg={rpg}
          coins={coins}
          activeWeatherId={activeWeatherId}
          speechRate={speechRate}
          onUnlockDish={onUnlockCafeDish}
          onCompleteShift={onCompleteCafeShift}
          onShowNotice={showNotice}
        />
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB: DAILY MYSTERY SHOP (Rotating Flash Deals)                     */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!activeScenario && tab === 'mystery_shop' && (() => {
        const offers = getDailyMysteryShopOffers(today);
        const shopState =
          rpg.dailyMysteryShop?.date === today
            ? rpg.dailyMysteryShop
            : { date: today, boughtOfferIds: [] };
        return (
          <section className="mt-5 rounded-2xl border border-[#E6CFA0] bg-[#FFFDF6] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-[#D98218]" />
                  <h2 className="font-display text-lg font-extrabold text-[#1D2E25]">
                    树屋 · 每日神秘商店
                  </h2>
                  <span className="rounded-lg bg-[#FFF2CC] px-2 py-0.5 text-[11px] font-extrabold text-[#9A5B06] tabular-nums">
                    今日批次 {today}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#586B60]">
                  每天零点自动刷新 4 件限时惊喜：含 1 件免材料特惠装扮、神秘魔宠蛋、饼干大餐与冒险礼袋！
                </p>
              </div>
              <div className="rounded-xl border border-[#E8D5A8] bg-white px-3.5 py-2 text-xs font-extrabold text-[#9A5B13] tabular-nums">
                当前枫币：{coins}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {offers.map((offer) => {
                const bought = shopState.boughtOfferIds.includes(offer.id);
                const alreadyOwnedCosmetic =
                  offer.kind === 'cosmetic' &&
                  Boolean(offer.cosmeticId && rpg.unlockedCosmetics.includes(offer.cosmeticId));
                const canAfford = coins >= offer.priceCoins;
                const disabled = bought || alreadyOwnedCosmetic || !canAfford || !onBuyMysteryShopOffer;
                return (
                  <article
                    key={offer.id}
                    className={`flex flex-col justify-between rounded-2xl border-2 bg-white p-4 transition ${
                      bought || alreadyOwnedCosmetic ? 'border-[#E2E8E1] opacity-75' : 'border-[#EBD9B4]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="rounded-md px-2 py-0.5 text-[10px] font-extrabold text-white"
                          style={{ backgroundColor: offer.accentColor }}
                        >
                          {offer.badge}
                        </span>
                        <span className="text-sm font-extrabold text-[#B06C14] tabular-nums">
                          {offer.priceCoins} 枫币
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-base font-extrabold text-[#1D2E25]">
                        {offer.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#586B60]">{offer.subtitle}</p>
                    </div>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (!onBuyMysteryShopOffer) return;
                        const res = onBuyMysteryShopOffer(offer.id);
                        if (res.ok) {
                          audioEngine.playVictory();
                          showNotice(res.message ?? `已抢购「${offer.name}」！`, 'ok');
                        } else {
                          audioEngine.playClick();
                          showNotice(res.reason ?? '暂时无法购买', 'warn');
                        }
                      }}
                      className={`mt-4 min-h-[44px] w-full rounded-xl text-xs font-extrabold transition ${
                        bought
                          ? 'bg-[#EAF2EC] text-[#586B60]'
                          : alreadyOwnedCosmetic
                          ? 'bg-[#EEF2F5] text-[#586B60]'
                          : canAfford
                          ? 'bg-[#D98218] text-white hover:bg-[#BF6F0E]'
                          : 'cursor-not-allowed bg-[#E8ECE7] text-[#8B9D92]'
                      }`}
                    >
                      {bought
                        ? '今日已抢购 ✓'
                        : alreadyOwnedCosmetic
                        ? '已拥有此装扮'
                        : canAfford
                        ? `立刻抢购（${offer.priceCoins} 枫币）`
                        : `还差 ${offer.priceCoins - coins} 枫币`}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* ── Optional AI Voice Speaking Bonus Modal ────────────────────────── */}
      {activeScenario && (
        <VoiceChantModal
          open={voiceModalOpen}
          context="tea"
          targetText={activeScenario.speakBonusLine.en}
          phonetic={activeScenario.speakBonusLine.phonetic}
          meaningZh={activeScenario.speakBonusLine.zh}
          mode="sentence"
          speechRate={speechRate}
          onApplyResult={(evalRes) => {
            setVoiceModalOpen(false);
            if (evalRes.grade === 'C') {
              showNotice(
                '本次发音暂未达 B 级，可以听示范音再读一次，或点击「跳过开麦」直接结算茶会。',
                'warn'
              );
              return;
            }
            finishTeaSession(evalRes);
          }}
          onClose={() => setVoiceModalOpen(false)}
        />
      )}
    </div>
  );
}
