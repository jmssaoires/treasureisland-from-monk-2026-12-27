import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck2,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CloudRain,
  Coffee,
  Compass,
  Crown,
  FlaskConical,
  Gift,
  Globe2,
  GraduationCap,
  Lock,
  MessageCircle,
  MoonStar,
  Play,
  ScrollText,
  Shield,
  Sparkles,
  Star,
  Sun,
  Swords,
  TrendingUp,
  Trophy,
  Unlock,
  Users,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  CompanionPet,
  ContinentTheme,
  DerivedStats,
  PlayerProgress,
  UnitData,
  WeatherId,
  WeatherWonderOption,
} from '../types';
import { CONTINENTS } from '../data';
import {
  getEquipmentTemplate,
  getNpcByContinent,
  getTier2JobFor,
  getTier3JobFor,
  getWorldBossByContinent,
  JOBS,
  MAIN_QUESTS,
} from '../data/rpgData';
import {
  computeAlchemyPassiveBonus,
  computeStreakFromDates,
  computeTreehousePassives,
  getQuestStatus,
} from '../utils/rpgEngine';
import { getDueMistakeRecords } from '../utils/storage';
import { COSMETIC_ITEMS, CRAFT_MATERIAL_META } from '../data/partyAtelierData';
import {
  AFFIX_WORD_RECIPES,
  getCafePrestigeInfo,
  ISLAND_WEATHERS,
  WEATHER_BY_ID,
} from '../data/deepExpansionData';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { getFeatureUnlockState } from '../utils/featureUnlocks';
import { ZHONGKAO_CLOZE_PASSAGES } from '../data/zhongkaoData';
import { countTotalMysteryEggs, getAdventureStageName } from '../data/funGameData';
import { HeroPaperDoll } from './HeroPaperDoll';
import { EquipmentIcon, MaterialIcon } from './GameItemIcon';

interface WorldMapViewProps {
  units: UnitData[];
  progress: PlayerProgress;
  derived: DerivedStats;
  activePet: CompanionPet;
  activeWeatherId: WeatherId;
  speechRate: number;
  initialContinentId?: string;
  onToggleFreeExplore: () => void;
  onEnterIslandTown: (continent: ContinentTheme) => void;
  onEnterJumpQuest: (continent: ContinentTheme) => void;
  onOpenPreview: (unit: UnitData) => void;
  onStartMapleHunt: (unit: UnitData) => void;
  onStartBoss: (unit: UnitData) => void;
  onStartWorldBoss: (continent: ContinentTheme) => void;
  onStartPartyQuest: () => void;
  onOpenAtelier: () => void;
  onOpenTreehouse: () => void;
  onOpenFashionShow: () => void;
  onOpenStarTower: () => void;
  onOpenAffixAlchemy: () => void;
  onShiftWeather: (weatherId: WeatherId) => { ok: boolean; reason?: string; wasFree: boolean };
  onClaimWeatherWonder: (
    weatherId: WeatherId,
    quality: 'best' | 'good'
  ) => {
    ok: boolean;
    reason?: string;
    earnedCoins: number;
    earnedBiscuits: number;
    matKey: 'starRibbon' | 'melodyCrystal' | 'moonDew';
    matCount: number;
  };
  onOpenCharacter: () => void;
  onOpenQuests: () => void;
  onOpenIslandPlaza?: () => void;
  onOpenLearningReport?: () => void;
  onOpenTreehouseAiChat?: () => void;
  onOpenMistakeBook?: () => void;
  onOpenZhongkaoCamp?: () => void;
  onOpenPets?: () => void;
  canSpinLuckyWheel?: boolean;
  onOpenLuckyWheel?: () => void;
  onOpenAdventurerCard?: () => void;
}

function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function WorldMapView({
  units,
  progress,
  derived,
  activePet,
  activeWeatherId,
  speechRate,
  initialContinentId,
  onToggleFreeExplore,
  onEnterIslandTown,
  onEnterJumpQuest,
  onOpenPreview,
  onStartMapleHunt,
  onStartBoss,
  onStartWorldBoss,
  onStartPartyQuest,
  onOpenAtelier,
  onOpenTreehouse,
  onOpenFashionShow,
  onOpenStarTower,
  onOpenAffixAlchemy,
  onShiftWeather,
  onClaimWeatherWonder,
  onOpenCharacter,
  onOpenQuests,
  onOpenIslandPlaza,
  onOpenLearningReport,
  onOpenTreehouseAiChat,
  onOpenMistakeBook,
  onOpenZhongkaoCamp,
  onOpenPets,
  canSpinLuckyWheel = false,
  onOpenLuckyWheel,
  onOpenAdventurerCard,
}: WorldMapViewProps) {
  const totalStars = useMemo(
    () => units.reduce((sum, u) => sum + (progress.unitStars[u.id] ?? 0), 0),
    [progress.unitStars, units]
  );
  const [selectedContinentId, setSelectedContinentId] = useState<string>(
    initialContinentId && CONTINENTS.some((c) => c.id === initialContinentId)
      ? initialContinentId
      : CONTINENTS[0].id
  );
  const [astrolabeOpen, setAstrolabeOpen] = useState(false);
  const [wonderOpen, setWonderOpen] = useState(false);
  const [wonderChosen, setWonderChosen] = useState<{
    opt: WeatherWonderOption;
    earnedCoins: number;
    earnedBiscuits: number;
    matKey: 'starRibbon' | 'melodyCrystal' | 'moonDew';
    matCount: number;
  } | null>(null);
  const [weatherNotice, setWeatherNotice] = useState<string | null>(null);
  const [dailyGuideOpen, setDailyGuideOpen] = useState(true);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [playgroundOpen, setPlaygroundOpen] = useState(false);
  const [patrolNowMs, setPatrolNowMs] = useState(() => Date.now());

  const patrolRunning = Boolean(
    progress.rpg.petPatrol?.petId &&
      progress.rpg.petPatrol.startedAtMs > 0 &&
      progress.rpg.petPatrol.durationMin > 0
  );
  const patrolReady =
    patrolRunning &&
    patrolNowMs >=
      (progress.rpg.petPatrol?.startedAtMs ?? 0) +
        (progress.rpg.petPatrol?.durationMin ?? 0) * 60 * 1000;

  useEffect(() => {
    if (!patrolRunning || patrolReady) return;
    const id = window.setInterval(() => setPatrolNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [patrolRunning, patrolReady]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const selectedContinent: ContinentTheme =
    CONTINENTS.find((c) => c.id === selectedContinentId) ?? CONTINENTS[0];

  const continentUnits = useMemo(
    () => units.filter((u) => u.continentId === selectedContinent.id),
    [units, selectedContinent.id]
  );

  const isContinentUnlocked = (c: ContinentTheme) =>
    progress.freeExploreMode || totalStars >= c.requiredStars;

  const selectedUnlocked = isContinentUnlocked(selectedContinent);
  const pathPoints = CONTINENTS.map((c) => `${c.mapX * 10},${c.mapY * 4.4}`).join(' ');

  const rpg = progress.rpg;
  const currentJob = JOBS[rpg.jobId] ?? JOBS.beginner;
  const canTier1 = currentJob.tier === 0 && rpg.level >= 3;
  const canTier2 =
    currentJob.tier === 1 && rpg.level >= 8 && Boolean(getTier2JobFor(rpg.jobId));
  const canTier3 =
    currentJob.tier === 2 && rpg.level >= 15 && Boolean(getTier3JobFor(rpg.jobId));
  const canAnyAdvance = canTier1 || canTier2 || canTier3;
  const hasCharNotice = canAnyAdvance || rpg.apAvailable > 0 || rpg.spAvailable > 0;

  const npc = getNpcByContinent(selectedContinent.id);
  const continentQuests = useMemo(
    () => MAIN_QUESTS.filter((q) => q.continentId === selectedContinent.id),
    [selectedContinent.id]
  );
  const npcHasClaimable = continentQuests.some((q) => getQuestStatus(rpg, q) === 'claimable');
  const npcHasAvailable = continentQuests.some((q) => getQuestStatus(rpg, q) === 'available');
  const npcActiveCount = continentQuests.filter((q) => getQuestStatus(rpg, q) === 'active').length;

  const worldBoss = getWorldBossByContinent(selectedContinent.id);
  const bossDropTpl = getEquipmentTemplate(worldBoss.guaranteedEquipTemplateId);
  const bossClearCount = rpg.bossCleared[selectedContinent.id] ?? 0;
  const treehousePassives = useMemo(
    () => computeTreehousePassives(rpg.treehouse),
    [rpg.treehouse]
  );
  const cafePrestige = useMemo(
    () => getCafePrestigeInfo(rpg.treehouseCafe?.reputation ?? 0),
    [rpg.treehouseCafe?.reputation]
  );
  const alchemyBonus = useMemo(
    () => computeAlchemyPassiveBonus(rpg),
    [rpg]
  );
  const featureUnlocks = useMemo(
    () => getFeatureUnlockState(rpg.level, totalStars, progress.freeExploreMode),
    [rpg.level, totalStars, progress.freeExploreMode]
  );
  const isBeginnerCleanMode = !progress.freeExploreMode && rpg.level < 2 && totalStars < 1;
  const zhongkaoClozeCleared = useMemo(() => {
    const scores = rpg.zhongkao?.clozeBestScores ?? {};
    return ZHONGKAO_CLOZE_PASSAGES.filter((p) => (scores[p.id] ?? 0) >= 60).length;
  }, [rpg.zhongkao?.clozeBestScores]);

  const weatherDef = WEATHER_BY_ID[activeWeatherId];
  const todayStr = getTodayDateStr();
  const iw = rpg.islandWeather;
  const shiftsUsedToday = iw?.lastShiftDate === todayStr ? iw.shiftsToday : 0;
  const wonderClaimedToday = iw?.claimedWonderDate === todayStr;
  const loggedWeathersCount = new Set<WeatherId>([
    ...(iw?.loggedWeatherIds ?? []),
    activeWeatherId,
  ]).size;

  const dueMistakesCount = useMemo(
    () => getDueMistakeRecords(progress.mistakes).length,
    [progress.mistakes]
  );
  const totalMysteryEggs = countTotalMysteryEggs(rpg.mysteryEggs);
  const checkedInToday = rpg.learningAnalytics?.lastCheckInRewardDate === todayStr;
  const currentStreakDays = useMemo(
    () => computeStreakFromDates(rpg.learningAnalytics?.checkInDates ?? [], todayStr),
    [rpg.learningAnalytics?.checkInDates, todayStr]
  );
  const nextRecommendedUnit = useMemo(() => {
    const unlockedUnits = units.filter((u) => {
      if (progress.freeExploreMode || u.source === 'github') return true;
      const cont = CONTINENTS.find((c) => c.id === u.continentId);
      return !cont || totalStars >= cont.requiredStars;
    });
    return (
      unlockedUnits.find((u) => (progress.unitStars[u.id] ?? 0) === 0) ??
      unlockedUnits.find((u) => (progress.unitStars[u.id] ?? 0) < 3) ??
      unlockedUnits[0] ??
      units[0]
    );
  }, [units, progress.freeExploreMode, progress.unitStars, totalStars]);
  const dailyShieldDoneToday =
    rpg.learningAnalytics?.dailyShieldDate === todayStr &&
    Boolean(rpg.learningAnalytics?.dailyShieldDone);

  const handleShiftWeatherClick = (targetId: WeatherId) => {
    const res = onShiftWeather(targetId);
    if (res.ok) {
      audioEngine.playLevelUp();
      setWonderChosen(null);
      setWonderOpen(false);
      setWeatherNotice(
        `天象星仪已拨转至「${WEATHER_BY_ID[targetId].nameZh}」（${
          res.wasFree ? '今日首次免费' : '消耗 30 枫币'
        }），全岛天象与树屋窗景同步生效！`
      );
    } else {
      audioEngine.playClick();
      setWeatherNotice(res.reason ?? '暂时无法拨动天象星仪');
    }
  };

  const handleWonderOptionClick = (opt: WeatherWonderOption) => {
    if (wonderChosen) return;
    const res = onClaimWeatherWonder(activeWeatherId, opt.quality);
    if (res.ok) {
      audioEngine.playVictory();
      speakEnglish(opt.responseEn, speechRate);
      setWonderChosen({
        opt,
        earnedCoins: res.earnedCoins,
        earnedBiscuits: res.earnedBiscuits,
        matKey: res.matKey,
        matCount: res.matCount,
      });
    } else {
      audioEngine.playClick();
      setWeatherNotice(res.reason ?? '今日奇遇已完成');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
      {/* Compact control strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1D2E25] sm:text-3xl">
            语境浮岛世界地图
          </h1>
          <p className="mt-1 text-sm text-[#586B60] tabular-nums">
            {isBeginnerCleanMode
              ? '先打通第 1 关升到 Lv.2，就能陆续解锁换装工坊、宠物、浮岛城镇与更多好玩地图！'
              : `初中英语七至九年级 · 7 大主题浮岛 · ${units.length} 个单元 · 当前收集 ${totalStars} 颗星`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenCharacter}
            className="flex items-center gap-2.5 rounded-xl border border-[#D7E2D6] bg-white px-3 py-1.5 text-left transition-colors hover:border-[#1F8A5B] whitespace-nowrap shrink-0"
          >
            <HeroPaperDoll rpg={rpg} size={36} showMedal={false} />
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2E25] tabular-nums">
                <span>
                  Lv.{rpg.level} {currentJob.name}
                </span>
                {!isBeginnerCleanMode && hasCharNotice && (
                  <span className="font-extrabold text-[#D98218]">
                    {canAnyAdvance ? '· 可转职' : '· 有点数'}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-[#586B60] tabular-nums">
                {isBeginnerCleanMode
                  ? `灵伴 ${activePet.name} · 点我换形象`
                  : `战力 ${derived.combatPower} · 灵伴 ${activePet.name}`}
              </div>
            </div>
          </button>

          {onOpenAdventurerCard && (
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onOpenAdventurerCard();
              }}
              className="flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4C3E8] bg-[#F8F4FC] px-3 py-1.5 text-xs font-extrabold text-[#6F4399] transition-colors hover:border-[#7B4FA6] hover:bg-[#F0E6FA]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>冒险名片</span>
            </button>
          )}

          <div className="flex items-center gap-1 rounded-lg bg-[#E4ECE2] p-1">
            <button
              type="button"
              onClick={() => {
                if (progress.freeExploreMode) onToggleFreeExplore();
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !progress.freeExploreMode
                  ? 'bg-white text-[#1D2E25] shadow-xs'
                  : 'text-[#586B60] hover:text-[#1D2E25]'
              }`}
            >
              顺序解锁
            </button>
            <button
              type="button"
              onClick={() => {
                if (!progress.freeExploreMode) onToggleFreeExplore();
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                progress.freeExploreMode
                  ? 'bg-white text-[#1D2E25] shadow-xs'
                  : 'text-[#586B60] hover:text-[#1D2E25]'
              }`}
            >
              自由选关
            </button>
          </div>
        </div>
      </div>

      {/* Mystery Pet Egg Ready-to-Hatch Alert Banner */}
      {totalMysteryEggs > 0 && onOpenPets && (
        <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#E9C168] bg-[#FFF8E2] px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D98218] text-lg font-extrabold text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-sm font-extrabold text-[#7A4400] tabular-nums">
                你有 {totalMysteryEggs} 枚神秘魔宠蛋待孵化！
              </div>
              <p className="text-xs text-[#8C6423]">
                连敲 3 下开盲盒，有机会孵出新灵伴或稀有「✨ 闪光异色」形态（星光狂热金币 +15%）！
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenPets();
            }}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D98218] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#BF6F0E]"
          >
            <Sparkles className="h-4 w-4" />
            <span>去敲蛋开盲盒</span>
          </button>
        </section>
      )}

      {/* Daily Free Starlight Lucky Wheel Strip */}
      {onOpenLuckyWheel && (
        <section
          className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${
            canSpinLuckyWheel
              ? 'border-[#E6B85C] bg-[#FFFDF2] shadow-2xs'
              : 'border-[#DCE5DA] bg-white'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                canSpinLuckyWheel ? 'bg-[#E85D88]' : 'bg-[#9DC5B1]'
              }`}
            >
              <Gift className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2 font-display text-sm font-extrabold text-[#1D2E25]">
                <span>每日免费星光转盘</span>
                {canSpinLuckyWheel && (
                  <span className="rounded-md bg-[#FFE7EF] px-2 py-0.5 text-[11px] font-extrabold text-[#C23B69]">
                    今日可抽 1 次
                  </span>
                )}
              </div>
              <p className="text-xs text-[#586B60]">
                {canSpinLuckyWheel
                  ? '零门槛每天免费抽 1 次，最高直出稀有「星光魔蛋」、120 枫币与双倍经验糖！'
                  : '今天的免费福利已领完，明天记得再来试试欧气哦！'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenLuckyWheel();
            }}
            className={`flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
              canSpinLuckyWheel
                ? 'bg-[#E85D88] text-white hover:bg-[#CF4973]'
                : 'border border-[#D7E2D6] bg-[#F8FAF7] text-[#586B60] hover:border-[#1F8A5B] hover:text-[#1D2E25]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>{canSpinLuckyWheel ? '立即免费抽奖' : '查看转盘'}</span>
          </button>
        </section>
      )}

      {/* Collapsible Today's 3 Recommended Adventures Strip */}
      <section className="mb-5 rounded-2xl border border-[#CFE0D2] bg-white px-4 py-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-4 w-4 text-[#1F8A5B]" />
            <h2 className="font-display text-sm font-extrabold text-[#1D2E25]">
              今日浮岛冒险清单（3 件轻松推荐）
            </h2>
            <span className="text-xs font-semibold text-[#586B60] tabular-nums">
              {currentStreakDays > 0 ? `已连续打卡 ${currentStreakDays} 天` : '今日打卡领枫币'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDailyGuideOpen((v) => !v)}
            className="flex items-center gap-1 text-xs font-bold text-[#586B60] hover:text-[#1D2E25]"
          >
            <span>{dailyGuideOpen ? '收起清单' : '展开清单'}</span>
            {dailyGuideOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {dailyGuideOpen && (
          <div className="mt-3 grid gap-2.5 md:grid-cols-3">
            {/* Task 1: Check-in / Ebbinghaus Shield */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DDE9DF] bg-[#F7FBF8] px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1D2E25]">
                  <span className="text-[#1F8A5B]">①</span>
                  <span>
                    {!checkedInToday
                      ? '每日打卡领好礼'
                      : dueMistakesCount > 0 && !dailyShieldDoneToday
                      ? `3 分钟错词小护盾 (${dueMistakesCount} 词)`
                      : '今日记忆稳固 ✓'}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#586B60]">
                  {!checkedInToday
                    ? '点亮今天日历领枫币，连胜满 7 天赠补签卡'
                    : dueMistakesCount > 0
                    ? '轻松复习容易忘掉的错词，还能拿奖励'
                    : '去成长小档案看看今天学会了多少词'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  if (!checkedInToday || dueMistakesCount === 0) {
                    onOpenLearningReport?.();
                  } else {
                    onOpenMistakeBook?.();
                  }
                }}
                className="shrink-0 whitespace-nowrap rounded-lg bg-[#1F8A5B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#176F48]"
              >
                {!checkedInToday ? '去打卡' : dueMistakesCount > 0 ? '去复习' : '看档案'}
              </button>
            </div>

            {/* Task 2: Next Unit Hunt or AI Partner Chat */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DFD8F2] bg-[#FAF8FE] px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#2D2042]">
                  <span className="text-[#7B4FA6]">②</span>
                  <span>
                    {nextRecommendedUnit
                      ? isBeginnerCleanMode
                        ? `第 1 关打怪升级：${nextRecommendedUnit.code}`
                        : `主线推进：${nextRecommendedUnit.code}`
                      : '树屋 AI 伙伴自由聊'}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#5E5472]">
                  {nextRecommendedUnit
                    ? isBeginnerCleanMode
                      ? '直接点词怪就能打，拿第 1 颗星升到 Lv.2！'
                      : `${nextRecommendedUnit.title} · 打词怪掉装备`
                    : '用英语跟伙伴自由闲聊练口语'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {nextRecommendedUnit && (
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onStartMapleHunt(nextRecommendedUnit);
                    }}
                    className="whitespace-nowrap rounded-lg bg-[#7B4FA6] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#653E8C]"
                  >
                    {isBeginnerCleanMode ? '开打' : '出发'}
                  </button>
                )}
                {!isBeginnerCleanMode && onOpenTreehouseAiChat && (
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onOpenTreehouseAiChat();
                    }}
                    className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4C7EA] bg-white px-2.5 py-1.5 text-xs font-bold text-[#6F42A3] hover:bg-[#F3EEFC]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>AI聊</span>
                  </button>
                )}
              </div>
            </div>

            {/* Task 3: AI Voice Chat on Lv.1; Weather Wonder or Plaza from Lv.2+ */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EEDBB5] bg-[#FFFBF2] px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#5E3E0D]">
                  <span className="text-[#C97B24]">③</span>
                  <span>
                    {isBeginnerCleanMode
                      ? '进树屋和 AI 伙伴语音聊'
                      : !wonderClaimedToday
                      ? `天象奇遇：${weatherDef.wonderTitle}`
                      : featureUnlocks.unlocked.island_plaza
                      ? '逛浮岛广场 · 树屋串门'
                      : '树屋伙伴 · 英语语音聊'}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#7D6136]">
                  {isBeginnerCleanMode
                    ? '按麦克风用英语跟露娜/喵可打个招呼吧'
                    : !wonderClaimedToday
                    ? '1 句英语互动赢枫币、饼干与装扮材料'
                    : featureUnlocks.unlocked.island_plaza
                    ? '看名人堂榜单、给穿搭点赞留英语祝福'
                    : '直接按麦克风和露娜/喵可/栗子语音练口语'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  if (isBeginnerCleanMode) {
                    onOpenTreehouseAiChat?.();
                  } else if (!wonderClaimedToday) {
                    setWonderOpen(true);
                    setAstrolabeOpen(false);
                    speakEnglish(weatherDef.wonderPromptEn, speechRate);
                  } else if (featureUnlocks.unlocked.island_plaza && onOpenIslandPlaza) {
                    onOpenIslandPlaza();
                  } else {
                    onOpenTreehouseAiChat?.();
                  }
                }}
                className="shrink-0 whitespace-nowrap rounded-lg bg-[#D98218] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#BD6E10]"
              >
                {isBeginnerCleanMode
                  ? '语音聊'
                  : !wonderClaimedToday
                  ? '领奇遇'
                  : featureUnlocks.unlocked.island_plaza
                  ? '逛广场'
                  : '语音聊'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Fantasy Archipelago Canvas (Dynamic Live Sky & Weather) */}
      <div
        className="relative overflow-hidden rounded-2xl border shadow-sm transition-colors duration-500"
        style={{
          borderColor: weatherDef.isNight ? '#3A4A80' : '#BCD9E2',
          background: `linear-gradient(180deg, ${weatherDef.skyTop} 0%, ${weatherDef.skyMid} 52%, ${weatherDef.skyBottom} 100%)`,
        }}
      >
        <svg
          viewBox="0 0 1000 440"
          className="block h-[260px] w-full sm:h-[340px] lg:h-[390px]"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Weather Atmosphere Layer */}
          {activeWeatherId === 'starfall_night' && (
            <g aria-hidden="true">
              {/* Crescent Moon */}
              <circle cx="890" cy="64" r="24" fill="#FCE594" />
              <circle cx="900" cy="57" r="21" fill={weatherDef.skyTop} />
              {/* Shooting Star Trails */}
              <line x1="165" y1="36" x2="265" y2="86" stroke="#FFF4B8" strokeWidth="2.4" strokeLinecap="round" opacity="0.82" />
              <circle cx="266" cy="87" r="3.6" fill="#FFF9D6" />
              <line x1="680" y1="24" x2="758" y2="62" stroke="#FFE79A" strokeWidth="2" strokeLinecap="round" opacity="0.72" />
              <circle cx="759" cy="63" r="3" fill="#FFF9D6" />
              {/* Twinkling Stars */}
              {[
                [65, 42, 2.2], [120, 128, 1.8], [240, 32, 2.5], [345, 72, 1.7], [460, 28, 2.3],
                [535, 92, 1.9], [615, 38, 2.4], [790, 96, 1.8], [945, 130, 2.2], [85, 340, 1.8],
                [420, 396, 2.1], [770, 382, 2], [932, 348, 2.3],
              ].map(([sx, sy, sr], idx) => (
                <circle key={idx} cx={sx} cy={sy} r={sr} fill="#FFF7CC" opacity={idx % 2 === 0 ? 0.92 : 0.65} />
              ))}
            </g>
          )}
          {activeWeatherId === 'sakura_rain' && (
            <g aria-hidden="true">
              {[
                [95, 62], [215, 118], [320, 44], [445, 92], [560, 58], [670, 116],
                [790, 54], [895, 108], [150, 330], [360, 370], [645, 365], [840, 320],
              ].map(([px, py], idx) => (
                <ellipse
                  key={idx}
                  cx={px}
                  cy={py}
                  rx="7.5"
                  ry="4.2"
                  transform={`rotate(${idx * 29 - 25} ${px} ${py})`}
                  fill="#F59AB3"
                  opacity="0.82"
                />
              ))}
            </g>
          )}
          {activeWeatherId === 'rainbow_shower' && (
            <g aria-hidden="true">
              <path d="M180 340 A320 265 0 0 1 820 340" fill="none" stroke="#F07B8B" strokeWidth="9" opacity="0.45" />
              <path d="M190 340 A310 255 0 0 1 810 340" fill="none" stroke="#F4C542" strokeWidth="9" opacity="0.45" />
              <path d="M200 340 A300 245 0 0 1 800 340" fill="none" stroke="#6AC78C" strokeWidth="9" opacity="0.45" />
              <path d="M210 340 A290 235 0 0 1 790 340" fill="none" stroke="#6AB2E8" strokeWidth="9" opacity="0.45" />
              {[90, 195, 310, 430, 545, 660, 775, 890].map((rx, idx) => (
                <line
                  key={rx}
                  x1={rx}
                  y1={28 + (idx % 3) * 30}
                  x2={rx - 18}
                  y2={74 + (idx % 3) * 30}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.58"
                />
              ))}
            </g>
          )}
          {activeWeatherId === 'misty_dawn' && (
            <g aria-hidden="true">
              <circle cx="500" cy="96" r="46" fill="#FFE6B8" opacity="0.65" />
              <rect x="40" y="95" width="320" height="26" rx="13" fill="#FFFFFF" opacity="0.34" />
              <rect x="590" y="72" width="350" height="24" rx="12" fill="#F4F0FC" opacity="0.38" />
              <rect x="180" y="362" width="640" height="28" rx="14" fill="#FFFFFF" opacity="0.32" />
            </g>
          )}
          {activeWeatherId === 'sunny_meadow' && (
            <g aria-hidden="true">
              <circle cx="895" cy="62" r="26" fill="#FFF3B8" opacity="0.92" />
              <circle cx="895" cy="62" r="38" fill="#FFF3B8" opacity="0.28" />
            </g>
          )}

          {/* Decorative water ripples */}
          <path d="M40 90 Q80 82 120 90" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity={weatherDef.isNight ? '0.26' : '0.55'} fill="none" />
          <path d="M420 65 Q460 57 500 65" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity={weatherDef.isNight ? '0.26' : '0.55'} fill="none" />
          <path d="M820 355 Q870 347 920 355" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity={weatherDef.isNight ? '0.26' : '0.55'} fill="none" />
          <path d="M180 385 Q230 377 280 385" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity={weatherDef.isNight ? '0.22' : '0.45'} fill="none" />
          <path d="M610 385 Q650 377 690 385" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity={weatherDef.isNight ? '0.22' : '0.45'} fill="none" />

          {/* Dotted voyage trail */}
          <polyline
            points={pathPoints}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeDasharray="10 10"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={weatherDef.isNight ? '0.68' : '0.88'}
          />

          {/* Soft floating clouds */}
          <g opacity={weatherDef.isNight ? '0.22' : '0.65'} fill="#FFFFFF">
            <ellipse cx="115" cy="54" rx="34" ry="12" />
            <ellipse cx="132" cy="46" rx="22" ry="12" />
            <ellipse cx="660" cy="48" rx="38" ry="12" />
            <ellipse cx="682" cy="40" rx="20" ry="11" />
            <ellipse cx="910" cy="82" rx="32" ry="11" />
          </g>

          {/* Continent Islands */}
          {CONTINENTS.map((c) => {
            const cx = c.mapX * 10;
            const cy = c.mapY * 4.4;
            const unlocked = isContinentUnlocked(c);
            const active = c.id === selectedContinent.id;
            const cUnits = units.filter((u) => u.continentId === c.id);
            const cStars = cUnits.reduce((acc, u) => acc + (progress.unitStars[u.id] ?? 0), 0);
            const maxStars = cUnits.length * 3;
            const cQuests = MAIN_QUESTS.filter((q) => q.continentId === c.id);
            const hasQuestMark = cQuests.some(
              (q) => getQuestStatus(rpg, q) === 'claimable' || getQuestStatus(rpg, q) === 'available'
            );
            const isClaimable = cQuests.some((q) => getQuestStatus(rpg, q) === 'claimable');

            return (
              <g
                key={c.id}
                role="button"
                tabIndex={0}
                aria-label={`${c.name}（${c.gradeLabel}，${unlocked ? `已获 ${cStars}/${maxStars} 星` : `需 ${c.requiredStars} 星解锁`}）`}
                aria-pressed={active}
                onClick={() => setSelectedContinentId(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedContinentId(c.id);
                  }
                }}
                className="cursor-pointer outline-none transition-transform duration-200 focus-visible:opacity-90"
                style={{ transformOrigin: `${cx}px ${cy}px`, transform: active ? 'scale(1.06)' : 'scale(1)' }}
              >
                {/* Island underside */}
                <ellipse cx={cx} cy={cy + 14} rx={58} ry={24} fill={c.islandEdge} opacity={unlocked ? 0.95 : 0.45} />
                {/* Selection ring */}
                {active && (
                  <ellipse
                    cx={cx}
                    cy={cy + 4}
                    rx={66}
                    ry={33}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="4"
                  />
                )}
                {/* Island top */}
                <ellipse
                  cx={cx}
                  cy={cy + 2}
                  rx={56}
                  ry={24}
                  fill={c.islandColor}
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  opacity={unlocked ? 1 : 0.65}
                />
                {/* Tiny landmark */}
                {c.id === 'cloud-citadel' ? (
                  <path d={`M${cx - 12} ${cy - 2} L${cx} ${cy - 26} L${cx + 12} ${cy - 2} Z`} fill="#FFF6DC" stroke={c.accentColor} strokeWidth="2" />
                ) : c.id === 'ice-realm' ? (
                  <polygon points={`${cx - 14},${cy} ${cx - 2},${cy - 24} ${cx + 10},${cy}`} fill="#EAF8FC" stroke={c.accentColor} strokeWidth="2" />
                ) : c.id === 'golden-ruins' ? (
                  <rect x={cx - 11} y={cy - 18} width="22" height="16" rx="2" fill="#F8E7BE" stroke={c.accentColor} strokeWidth="2" />
                ) : (
                  <>
                    <circle cx={cx - 10} cy={cy - 10} r="10" fill={c.accentColor} opacity="0.22" />
                    <circle cx={cx} cy={cy - 15} r="11" fill="#FFFFFF" opacity="0.5" />
                  </>
                )}
                {/* MapleStory NPC ! / ? quest marker on map */}
                {hasQuestMark && (
                  <g transform={`translate(${cx + 38}, ${cy - 26})`}>
                    <circle
                      cx="0"
                      cy="0"
                      r="11"
                      fill={isClaimable ? '#1F8A5B' : '#F4C542'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill={isClaimable ? '#FFFFFF' : '#5E3B06'}
                      fontSize="13"
                      fontWeight="900"
                    >
                      {isClaimable ? '?' : '!'}
                    </text>
                  </g>
                )}
                {/* Continent label */}
                <text
                  x={cx}
                  y={cy + 10}
                  textAnchor="middle"
                  fill="#1D2E25"
                  fontSize="14"
                  fontWeight="700"
                >
                  {c.name}
                </text>
                {/* Grade & star sublabel */}
                <text
                  x={cx}
                  y={cy + 50}
                  textAnchor="middle"
                  fill={weatherDef.isNight ? '#F8FAFC' : '#1D2E25'}
                  fontSize="11.5"
                  fontWeight="600"
                >
                  {unlocked ? `${c.gradeLabel} · ${cStars}/${maxStars}星` : `需 ${c.requiredStars} 星解锁`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* ── Dynamic Island Weather Observatory Bar + Astrolabe + Daily Wonder (Unlocks at Lv.2+) ── */}
      {!isBeginnerCleanMode && (
      <section className="mt-4 rounded-2xl border border-[#D7E2D6] bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
              style={{ backgroundColor: weatherDef.accentColor }}
            >
              {activeWeatherId === 'starfall_night' ? (
                <MoonStar className="h-5 w-5" />
              ) : activeWeatherId === 'rainbow_shower' ? (
                <CloudRain className="h-5 w-5" />
              ) : activeWeatherId === 'sakura_rain' ? (
                <Sparkles className="h-5 w-5" />
              ) : (
                <Sun className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-extrabold text-[#1D2E25]">
                  浮岛实时天象：{weatherDef.nameZh} · {weatherDef.nameEn}
                </span>
                <span className="text-xs font-semibold text-[#586B60] tabular-nums">
                  天象图鉴 {loggedWeathersCount}/{ISLAND_WEATHERS.length}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold" style={{ color: weatherDef.accentColor }}>
                全局生效：{weatherDef.buffLabel}
              </p>
              <p className="mt-0.5 text-[11px] text-[#586B60]">{weatherDef.taglineZh}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setAstrolabeOpen((v) => !v);
                setWonderOpen(false);
              }}
              className={`flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                astrolabeOpen
                  ? 'border-[#1F8A5B] bg-[#1F8A5B] text-white'
                  : 'border-[#D7E2D6] bg-[#F8FAF7] text-[#1D2E25] hover:border-[#1F8A5B] hover:text-[#1F8A5B]'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>拨动天象星仪（{shiftsUsedToday === 0 ? '今日首调免费' : '30币'}）</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setWonderOpen((v) => {
                  const next = !v;
                  if (next && !wonderClaimedToday) {
                    speakEnglish(weatherDef.wonderPromptEn, speechRate);
                  }
                  return next;
                });
                setAstrolabeOpen(false);
              }}
              className={`flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                wonderClaimedToday
                  ? 'border border-[#D7E2D6] bg-[#F6F9F5] text-[#586B60]'
                  : 'bg-[#D98218] text-white hover:bg-[#BD6E10]'
              }`}
            >
              {wonderClaimedToday ? <Check className="h-4 w-4 text-[#1F8A5B]" /> : <Sparkles className="h-4 w-4" />}
              <span>{wonderClaimedToday ? '今日奇遇已完成' : `今日奇遇：${weatherDef.wonderTitle}`}</span>
            </button>
          </div>
        </div>

        {/* Inline Weather Notice */}
        {weatherNotice && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-[#CBE0D2] bg-[#F2FAF5] px-3.5 py-2 text-xs font-semibold text-[#176844]">
            <span>{weatherNotice}</span>
            <button
              type="button"
              onClick={() => setWeatherNotice(null)}
              className="ml-3 shrink-0 text-[11px] opacity-75 hover:opacity-100"
            >
              知道了
            </button>
          </div>
        )}

        {/* Expandable 5-Weather Astrolabe Picker */}
        {astrolabeOpen && (
          <div className="mt-3.5 border-t border-[#EDF2EC] pt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#586B60]">
              <span className="font-bold text-[#1D2E25]">
                转动天象星仪，自由切换全浮岛实时天气与树屋窗景（不同天象会引来限定小铺 VIP 贵客与奇遇）
              </span>
              <span className="tabular-nums">当前枫币：{progress.coins}</span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {ISLAND_WEATHERS.map((w) => {
                const isCurrent = w.id === activeWeatherId;
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={isCurrent}
                    onClick={() => handleShiftWeatherClick(w.id)}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                      isCurrent
                        ? 'border-[#1F8A5B] bg-[#EFF9F3]'
                        : 'border-[#DCE5DA] bg-white hover:border-[#1F8A5B] hover:bg-[#F7FBF8]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs font-extrabold text-[#1D2E25]">
                          {w.nameZh}
                        </span>
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: w.accentColor }}
                        />
                      </div>
                      <p className="text-[11px] font-medium text-[#586B60]">{w.nameEn}</p>
                      <p className="mt-1.5 text-[11px] leading-snug text-[#4D5F53]">{w.buffLabel}</p>
                    </div>
                    <div className="mt-2 text-[11px] font-bold">
                      {isCurrent ? (
                        <span className="text-[#1F8A5B]">当前天象生效中</span>
                      ) : (
                        <span style={{ color: w.accentColor }}>
                          {shiftsUsedToday === 0 ? '免费切换' : '消耗 30 枫币切换'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Expandable Daily Weather Wonder Encounter */}
        {wonderOpen && (
          <div className="mt-3.5 border-t border-[#EDF2EC] pt-3.5">
            {wonderClaimedToday && !wonderChosen ? (
              <div className="rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-4 text-xs text-[#4D5F53]">
                <p className="font-bold text-[#1F8A5B]">
                  今日的浮岛天象奇遇已完成！（累计完成 {iw?.totalWondersDone ?? 1} 次奇遇）
                </p>
                <p className="mt-1">
                  明天将会刷新全新的每日天象奇遇赠礼；你也可以先拨动天象星仪，去浮岛树屋星光小铺招待限定 VIP 贵客哦！
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E6D4AC] bg-[#FFFBF2] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold" style={{ color: weatherDef.accentColor }}>
                      {weatherDef.nameZh}限定奇遇 · {weatherDef.wonderNpcName}
                    </div>
                    <p className="mt-1.5 font-display text-sm font-extrabold text-[#1D2E25] sm:text-base">
                      “{weatherDef.wonderPromptEn}”
                    </p>
                    <p className="mt-0.5 text-xs text-[#586B60]">{weatherDef.wonderPromptZh}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglish(weatherDef.wonderPromptEn, speechRate)}
                    className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E6C58E] bg-white px-3 py-1.5 text-xs font-bold text-[#9A6512] hover:bg-[#FDF6E7]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>听语音</span>
                  </button>
                </div>

                {!wonderChosen ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {weatherDef.wonderOptions.map((opt, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-xl border border-[#E6D4AC] bg-white p-3 transition-colors hover:border-[#1F8A5B] hover:bg-[#F6FBF7]"
                      >
                        <button
                          type="button"
                          onClick={() => handleWonderOptionClick(opt)}
                          className="flex-1 text-left"
                        >
                          <p className="text-xs font-extrabold text-[#1D2E25] sm:text-sm">{opt.en}</p>
                          <p className="mt-0.5 text-[11px] text-[#586B60]">{opt.zh}</p>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakEnglish(opt.en, speechRate);
                          }}
                          aria-label="试听该句奇遇英语"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E6D4AC] bg-[#FFFDF8] text-[#6E6050] hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-[#CBE0D2] bg-white p-3.5 text-xs">
                    <p className="font-bold text-[#1D2E25]">
                      {weatherDef.wonderNpcName}：“{wonderChosen.opt.responseEn}”
                    </p>
                    <p className="text-[#586B60]">{wonderChosen.opt.responseZh}</p>
                    <div className="rounded-lg border border-[#DCE5DA] bg-[#F7FAF7] px-3 py-2 text-[#3C5044]">
                      <strong className="text-[#1F8A5B]">奇遇英语笔记：</strong>
                      {wonderChosen.opt.grammarTipZh}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-bold text-[#B86A12] tabular-nums">
                      <span>
                        收获赠礼：+{wonderChosen.earnedCoins} 枫币 · +{wonderChosen.earnedBiscuits} 宠物饼干 ·{' '}
                        {CRAFT_MATERIAL_META[wonderChosen.matKey].name} ×{wonderChosen.matCount} · +85 EXP
                      </span>
                      <button
                        type="button"
                        onClick={() => setWonderOpen(false)}
                        className="rounded-lg bg-[#1F8A5B] px-3.5 py-1.5 text-white hover:bg-[#176F48]"
                      >
                        收下好礼
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
      )}

      {/* Selected Continent Unit Panel */}
      <section className="mt-6">
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E2D6] px-5 py-4"
          style={{ backgroundColor: selectedContinent.softBg }}
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#586B60]">
              <span>第 {selectedContinent.order} 大陆</span>
              <span aria-hidden="true">·</span>
              <span>{selectedContinent.gradeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{continentUnits.length} 个单元</span>
            </div>
            <h2
              className="mt-1 font-display text-xl font-bold sm:text-2xl"
              style={{ color: selectedContinent.accentColor }}
            >
              {selectedContinent.name}
            </h2>
            <p className="mt-0.5 text-sm text-[#4D5F53]">{selectedContinent.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-sm font-medium text-[#1D2E25]">
            {selectedUnlocked ? (
              !isBeginnerCleanMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => onEnterIslandTown(selectedContinent)}
                    className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#176F48] whitespace-nowrap shrink-0"
                  >
                    <Compass className="h-4 w-4" />
                    <span>进入岛屿城镇</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterJumpQuest(selectedContinent)}
                    className="flex items-center gap-1.5 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] px-3.5 py-2.5 text-xs font-bold text-[#9A6512] transition-colors hover:bg-[#FAEBCC] whitespace-nowrap shrink-0"
                  >
                    <Trophy className="h-4 w-4" />
                    <span>忍耐跳跳乐</span>
                  </button>
                </>
              ) : (
                <span className="text-xs font-bold text-[#1F8A5B]">
                  选下面任意一个单元，点「开始打怪」就能开玩！
                </span>
              )
            ) : (
              <span className="flex items-center gap-1.5 text-sm font-medium text-[#8F6412]">
                <Lock className="h-4 w-4" />
                <span className="tabular-nums">
                  还差 {Math.max(0, selectedContinent.requiredStars - totalStars)} 颗星解锁
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Resident Island NPC + Continent World Boss Raid Strip (Unlocks at Lv.2+) */}
        {!isBeginnerCleanMode && (
        <div className="mb-5 grid gap-4 md:grid-cols-2">
          {/* Resident NPC */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#D7E2D6] bg-white p-4">
            <div className="flex items-start gap-3.5">
              <div className="relative shrink-0">
                <svg viewBox="0 0 56 56" className="h-12 w-12">
                  <circle cx="28" cy="30" r="22" fill={npc.avatarColor} opacity="0.16" />
                  <circle cx="28" cy="34" r="14" fill="#FDE4C8" stroke="#1D2E25" strokeWidth="1.8" />
                  <path d="M12 27 Q28 10 44 27 Z" fill={npc.hatColor} stroke="#1D2E25" strokeWidth="1.8" />
                  <circle cx="23" cy="34" r="2" fill="#1D2E25" />
                  <circle cx="33" cy="34" r="2" fill="#1D2E25" />
                  <path d="M25 40 Q28 43 31 40" stroke="#1D2E25" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                </svg>
                {(npcHasClaimable || npcHasAvailable) && (
                  <span
                    className={`absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-xs font-black shadow-xs ${
                      npcHasClaimable
                        ? 'bg-[#1F8A5B] text-white'
                        : 'bg-[#F4C542] text-[#5E3B06]'
                    }`}
                  >
                    {npcHasClaimable ? '?' : '!'}
                  </span>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="font-display text-sm font-bold text-[#1D2E25]">{npc.name}</h3>
                  <span className="text-xs text-[#586B60]">{npc.role}</span>
                  {npcHasClaimable ? (
                    <span className="text-xs font-bold text-[#1F8A5B]">· 任务可领奖</span>
                  ) : npcHasAvailable ? (
                    <span className="text-xs font-bold text-[#B06C14]">· 有新委托</span>
                  ) : npcActiveCount > 0 ? (
                    <span className="text-xs text-[#586B60]">· 进行中 {npcActiveCount} 项</span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#586B60]">{npc.greeting}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenQuests}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-[#D7E2D6] bg-[#F8FAF7] px-3 py-2 text-xs font-semibold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] hover:bg-[#EDF7E8] whitespace-nowrap"
            >
              <ScrollText className="h-3.5 w-3.5 text-[#1F8A5B]" />
              <span>岛屿委托</span>
            </button>
          </div>

          {/* World Boss Raid Banner */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E6C58E] bg-[#FFFBF2] p-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <EquipmentIcon template={bossDropTpl} size={52} className="rarity-sheen rounded-xl" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#9A6512] tabular-nums">
                  <span className="flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    世界 Boss 远征
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>推荐 Lv.{worldBoss.recommendedLevel}</span>
                  {bossClearCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#1F8A5B]">已击败 {bossClearCount} 次</span>
                    </>
                  )}
                </div>
                <h3 className="mt-1 truncate font-display text-base font-bold text-[#1D2E25]">
                  {worldBoss.name}{' '}
                  <span className="text-xs font-medium text-[#586B60]">（{worldBoss.title}）</span>
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                  三阶段走位破防战 · 必掉装备「{bossDropTpl.name}」+ {worldBoss.rewardExp} EXP
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!selectedUnlocked}
              onClick={() => onStartWorldBoss(selectedContinent)}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#D98218] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#BD6E10] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap"
            >
              <Swords className="h-3.5 w-3.5" />
              <span>挑战 Boss</span>
            </button>
          </div>
        </div>
        )}

        {/* Core 3 Resident Playground Cards (keeps the world map calm & approachable for kids) */}
        <div className="mb-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Always Unlocked Core 1: Cozy Treehouse & AI Voice Chat */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5D3B3] bg-[#FFFBF2] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#A15E14] tabular-nums">
                <span className="flex items-center gap-1">
                  <Coffee className="h-3.5 w-3.5" />
                  浮岛树屋 · AI 语音聊
                </span>
                <span aria-hidden="true">·</span>
                <span>温馨度 {treehousePassives.cozyScore}</span>
              </div>
              <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                布置树屋 · 语音直聊 · 甜品小铺
              </h3>
              <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                常驻经验 +{treehousePassives.expPct + cafePrestige.passiveExpPct}% · 枫币 +
                {treehousePassives.coinPct + cafePrestige.passiveCoinPct}%
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTreehouse}
              className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[#C97B24] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#AE6618] whitespace-nowrap"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>进树屋</span>
            </button>
          </div>

          {/* Always Unlocked Core 2: Mystery Pet Eggs, Patrol & Pet Park */}
          {onOpenPets && (
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${
                patrolReady
                  ? 'border-[#E6A93C] bg-[#FFF4D6]'
                  : 'border-[#E9C983] bg-[#FFF9E8]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#9E5F08] tabular-nums">
                  <span className="flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    萌宠乐园 · 神秘蛋屋
                  </span>
                  {patrolReady ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-extrabold text-[#C24B12]">寻宝归来可领!</span>
                    </>
                  ) : totalMysteryEggs > 0 ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-extrabold text-[#C24B12]">待孵化 {totalMysteryEggs}</span>
                    </>
                  ) : null}
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  敲魔蛋盲盒 · 挂机巡逻寻宝
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                  {patrolReady
                    ? '灵伴背着寻宝宝箱回来啦，快来拆开礼物！'
                    : patrolRunning
                      ? '灵伴正在浮岛巡逻寻宝中，点我查看倒计时'
                      : `已孵蛋 ${rpg.totalEggsHatched ?? 0} 枚 · 闪光灵伴 ${rpg.shinyPetIds?.length ?? 0} 只`}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPets}
                className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#D98218] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#BD6E10] whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{patrolReady ? '去领宝箱' : '进蛋屋'}</span>
              </button>
            </div>
          )}

          {/* Always Unlocked Core 3: Learning Report & Daily Check-in */}
          {onOpenLearningReport && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#CDE4D5] bg-[#F2FAF5] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#1F8A5B] tabular-nums">
                  <span className="flex items-center gap-1">
                    <TrendingUp className="h-3.5 w-3.5" />
                    冒险家手账与打卡
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>连胜 {currentStreakDays} 天</span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  每日签到 · 贴纸册与名片
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                  {dueMistakesCount > 0
                    ? `悬赏榜有 ${dueMistakesCount} 只捣蛋词怪等你双倍赏金抓捕`
                    : '翻阅你解锁的单词、贴纸与冒险战绩'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLearningReport}
                className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#176F48] whitespace-nowrap"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span>翻手账</span>
              </button>
            </div>
          )}
        </div>

        {/* Expandable Secondary Features Drawer: 奇遇游乐场 */}
        {(() => {
          const unlockedSecondaryNames: string[] = [];
          if (featureUnlocks.unlocked.character_hub) unlockedSecondaryNames.push('形象工坊');
          if (featureUnlocks.unlocked.affix_alchemy) unlockedSecondaryNames.push('词缀炼金');
          if (featureUnlocks.unlocked.party_quest) unlockedSecondaryNames.push('组队副本');
          if (featureUnlocks.unlocked.zhongkao_camp && onOpenZhongkaoCamp) unlockedSecondaryNames.push('中考实战');
          if (featureUnlocks.unlocked.fashion_show) unlockedSecondaryNames.push('主题穿搭');
          if (featureUnlocks.unlocked.star_tower) unlockedSecondaryNames.push('无尽爬塔');
          if (featureUnlocks.unlocked.island_plaza && onOpenIslandPlaza) unlockedSecondaryNames.push('云端广场');

          return (
            <div className="mb-5 rounded-2xl border border-[#DCE5DA] bg-white px-4 py-3 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setPlaygroundOpen((v) => !v);
                }}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EDFA] text-[#7B4FA6]">
                    <Compass className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-display text-sm font-extrabold text-[#1D2E25] tabular-nums">
                      <span>奇遇游乐场</span>
                      <span className="rounded-md bg-[#F2EDFA] px-2 py-0.5 text-[11px] font-bold text-[#6F4399]">
                        {unlockedSecondaryNames.length} 项已解锁
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#586B60]">
                      {unlockedSecondaryNames.length > 0
                        ? `点击展开：${unlockedSecondaryNames.join(' · ')}`
                        : '继续升级或点亮星星，解锁更多进阶冒险玩法'}
                    </p>
                  </div>
                </div>
                <span className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border border-[#D4DEC9] bg-[#F8FAF7] px-3 py-1.5 text-xs font-extrabold text-[#4D5F53] whitespace-nowrap">
                  <span>{playgroundOpen ? '收起' : '展开'}</span>
                  {playgroundOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </span>
              </button>

              {playgroundOpen && (
                <div className="mt-4 border-t border-[#E6EFE4] pt-4">
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

          {/* Lv.2+ or >=1★: Starlight Atelier */}
          {featureUnlocks.unlocked.character_hub && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#D4C3E8] bg-[#F8F4FC] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6F4399] tabular-nums">
                  <span className="flex items-center gap-1">
                    <Wand2 className="h-3.5 w-3.5" />
                    形象与星光工坊
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {rpg.unlockedCosmetics?.length ?? 0}/{COSMETIC_ITEMS.length} 件装扮
                  </span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  选性别 · 基础形象 · 服饰穿搭
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#586B60] tabular-nums">
                  <span className="inline-flex items-center gap-1 text-[#C85A7C]">
                    <MaterialIcon materialKey="starRibbon" size={16} />×{rpg.materials?.starRibbon ?? 0}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#3B6FB6]">
                    <MaterialIcon materialKey="melodyCrystal" size={16} />×{rpg.materials?.melodyCrystal ?? 0}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#7B4FA6]">
                    <MaterialIcon materialKey="moonDew" size={16} />×{rpg.materials?.moonDew ?? 0}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenAtelier}
                className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#7B4FA6] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#653D8C] whitespace-nowrap"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>穿搭</span>
              </button>
            </div>
          )}

          {/* Lv.3+ or >=3★: Affix Alchemy Deckbuilder */}
          {featureUnlocks.unlocked.affix_alchemy && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C5E2D0] bg-[#F2FAF5] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#1F8A5B] tabular-nums">
                  <span className="flex items-center gap-1">
                    <FlaskConical className="h-3.5 w-3.5" />
                    词缀魔法炼金炉
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {rpg.affixAlchemy?.discoveredWords?.length ?? 0}/{AFFIX_WORD_RECIPES.length} 构词
                  </span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  前缀+词根+后缀 · 构词卡牌对战
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                  常驻 ATK +{alchemyBonus.atk} / INT +{alchemyBonus.int} · 通关{' '}
                  {rpg.affixAlchemy?.runsCleared ?? 0} 次
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAffixAlchemy}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#176F48] whitespace-nowrap"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>启炉</span>
              </button>
            </div>
          )}

          {/* Lv.3+ or >=4★: Party Quest (PQ) */}
          {featureUnlocks.unlocked.party_quest && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EBC5D1] bg-[#FFF6F9] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#B34367] tabular-nums">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    组队副本（PQ）
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>通关 {rpg.totals.partyQuestsCleared ?? 0} 次</span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  玩具塔 · 樱花茶会 · 音乐盒
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  携露娜 / 喵可 / 栗子听音拼句，掉落装扮与树屋原料
                </p>
              </div>
              <button
                type="button"
                onClick={onStartPartyQuest}
                className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#C85A7C] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#AD4767] whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5" />
                <span>出发</span>
              </button>
            </div>
          )}

          {/* Lv.4+ or >=6★: Zhongkao Exam Camp (Cloze + AI Essay Grader) */}
          {featureUnlocks.unlocked.zhongkao_camp && onOpenZhongkaoCamp && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#CFC6E8] bg-[#F7F4FD] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#5E3B99] tabular-nums">
                  <span className="flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5" />
                    中考实战营 · 冲刺
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    完形 {zhongkaoClozeCleared}/{ZHONGKAO_CLOZE_PASSAGES.length} · 作文最高{' '}
                    {rpg.zhongkao?.bestEssayScore ?? 0}/15
                  </span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  语篇完形 60 题 · AI 作文 15 分精批
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  逐空语境解析 + AI 逐句润色与一档中考范文朗读
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenZhongkaoCamp}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#6B46A8] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#55348C] whitespace-nowrap"
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>实战</span>
              </button>
            </div>
          )}

          {/* Lv.4+ or >=6★: Fashion Show */}
          {featureUnlocks.unlocked.fashion_show && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F0C8DA] bg-[#FFF5FA] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#C85A7C] tabular-nums">
                  <span className="flex items-center gap-1">
                    <Camera className="h-3.5 w-3.5" />
                    主题穿搭秀 · OOTD
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{rpg.fashionShow?.completedThemeIds?.length ?? 0}/6 主题</span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  T 台穿搭 · 英语介绍收手账
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                  手账收藏 {rpg.fashionShow?.lookbook?.length ?? 0} 套 · 赢宠物饼干与丝带
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenFashionShow}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#C85A7C] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#AD4767] whitespace-nowrap"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>登台</span>
              </button>
            </div>
          )}

          {/* Lv.5+ or >=9★: Endless Star Tower */}
          {featureUnlocks.unlocked.star_tower && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C8D8F0] bg-[#F4F7FE] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#3B5FA6] tabular-nums">
                  <span className="flex items-center gap-1">
                    <Crown className="h-3.5 w-3.5" />
                    无尽星光爬塔
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>纪录 F{rpg.starTower?.bestFloor ?? 0}</span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  肉鸽祝福构筑 · 守塔 Boss 战
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                  已出征 {rpg.starTower?.totalRuns ?? 0} 次 · 领潜能魔方与宠物饼干
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenStarTower}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#3B5FA6] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2E4D8A] whitespace-nowrap"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>爬塔</span>
              </button>
            </div>
          )}

          {/* Lv.5+ or >=9★: Island Cloud Plaza */}
          {featureUnlocks.unlocked.island_plaza && onOpenIslandPlaza && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#CFE0F5] bg-[#F4F8FE] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#2E62A6]">
                  <span className="flex items-center gap-1">
                    <Globe2 className="h-3.5 w-3.5" />
                    浮岛云端广场
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>名人堂 / 穿搭点赞</span>
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                  赛季荣誉榜 · 树屋好友串门
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  展示星塔与构词成果，留一句英语祝福赢枫币
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenIslandPlaza}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#2E62A6] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#234E87] whitespace-nowrap"
              >
                <Globe2 className="h-3.5 w-3.5" />
                <span>进广场</span>
              </button>
            </div>
          )}
        </div>

        {/* Sleek Collapsible Progressive Unlock Roadmap for Newcomers */}
        {!featureUnlocks.allUnlocked && (
          <div className="mb-5 rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#6A7B70]" />
                <span className="font-bold text-[#1D2E25] tabular-nums">
                  进阶玩法随等级陆续解锁（还有 {featureUnlocks.lockedList.length} 项）
                </span>
                {featureUnlocks.nextUnlock && (
                  <span className="text-[#586B60] tabular-nums">
                    · 下一项：Lv.{featureUnlocks.nextUnlock.requiredLevel} 解锁「
                    {featureUnlocks.nextUnlock.label}」
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRoadmapOpen((v) => !v)}
                  className="flex items-center gap-1 rounded-lg border border-[#D4DEC9] bg-white px-2.5 py-1 text-xs font-semibold text-[#4D5F53] hover:text-[#1D2E25] whitespace-nowrap"
                >
                  <span>{roadmapOpen ? '收起预告' : '查看解锁路线'}</span>
                  {roadmapOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    onToggleFreeExplore();
                  }}
                  className="flex items-center gap-1 rounded-lg bg-[#1F8A5B] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#176F48] whitespace-nowrap"
                >
                  <Unlock className="h-3 w-3" />
                  <span>自由模式立即全开</span>
                </button>
              </div>
            </div>

            {roadmapOpen && (
              <div className="mt-3 grid gap-2 border-t border-[#E4ECE2] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                {featureUnlocks.lockedList.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E4ECE2] bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#1D2E25]">{item.label}</div>
                      <p className="truncate text-[11px] text-[#6A7B70]">{item.shortDesc}</p>
                    </div>
                    <span className="shrink-0 font-bold text-[#7B4FA6] tabular-nums">
                      Lv.{item.requiredLevel}
                      {item.altRequiredStars ? ` / ${item.altRequiredStars}★` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
                </div>
              )}
            </div>
          );
        })()}

        {/* Unit Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {continentUnits.map((unit, unitIdx) => {
            const stars = progress.unitStars[unit.id] ?? 0;
            const arenaDone = Boolean(progress.arenaCleared[unit.id]);
            const stageName = getAdventureStageName(unit, unitIdx);
            return (
              <article
                key={unit.id}
                className="flex flex-col justify-between rounded-xl border border-[#D7E2D6] bg-white p-5 transition-colors hover:border-[#A8BDA6]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#586B60]">
                    <span className="font-medium">
                      第 {unitIdx + 1} 章 · {unit.words.length} 只词怪
                      {unit.fullCoverage ? ' · 全能章' : ''}
                      {unit.source === 'github' ? ' · 同步' : ''}
                    </span>
                    <span className="flex items-center gap-0.5" aria-label={`已获得 ${stars} 颗星`}>
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${
                            n <= stars
                              ? 'fill-[#D98218] text-[#D98218]'
                              : 'text-[#D7E2D6]'
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#1D2E25]">
                    {stageName}
                  </h3>
                  <p className="mt-1 text-xs text-[#6B7E72]">
                    {unit.code} · {unit.title}
                  </p>
                  {unit.fullCoverage && (
                    <p className="mt-1.5 text-xs text-[#4D5F53]">
                      含词汇 · 对话 · 阅读 · 语法 · 拼读
                      {(() => {
                        const cleared: string[] = [];
                        if (progress.readingCleared[unit.id]) cleared.push('阅读');
                        if (progress.grammarCleared[unit.id]) cleared.push('语法');
                        if (progress.phonicsCleared[unit.id]) cleared.push('听音');
                        return cleared.length > 0 ? `（${cleared.join('/')}已通）` : '';
                      })()}
                    </p>
                  )}
                  {arenaDone && (
                    <p className="mt-1.5 text-xs font-medium text-[#1F8A5B]">
                      已完成探索 · 可继续刷级掉宝或攻克要塞
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECF1EB] pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenPreview(unit)}
                    className="flex min-h-[40px] items-center gap-1 rounded-lg border border-[#D7E2D6] bg-white px-3 py-2 text-xs font-medium text-[#1D2E25] transition-colors hover:bg-[#F3F7F2] whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>先认词</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedUnlocked}
                    onClick={() => onStartMapleHunt(unit)}
                    className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#1F8A5B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>开始打怪</span>
                  </button>

                  {!isBeginnerCleanMode && (
                    <button
                      type="button"
                      disabled={!selectedUnlocked}
                      onClick={() => onStartBoss(unit)}
                      className="flex min-h-[40px] items-center gap-1 rounded-lg border border-[#E6C58E] bg-[#FDF6E7] px-3 py-2 text-xs font-semibold text-[#9A6512] transition-colors hover:bg-[#FAEBCC] disabled:cursor-not-allowed disabled:border-[#DCE4DA] disabled:bg-[#F2F5F1] disabled:text-[#8C9A90] whitespace-nowrap shrink-0"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>要塞</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
