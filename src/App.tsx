import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  MessageSquareWarning,
  Music,
  Play,
  Shield,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AvatarBaseStyleId,
  AvatarGender,
  CompanionPet,
  ConsumableKey,
  ContinentTheme,
  CosmeticSlot,
  CosmeticVisualId,
  GameScreen,
  JobId,
  LootDropSummary,
  OutfitLookMode,
  PlayerProgress,
  PronunciationEvalResult,
  QuestDef,
  RewardSummary,
  ShopItemDef,
  StatKey,
  TreehouseFurnitureId,
  TreehouseSlot,
  TreehouseThemeId,
  UnitData,
  VocabEntry,
} from './types';
import { AVATAR_GENDER_META, getAvatarBaseStyleById } from './data/partyAtelierData';
import {
  CONTINENTS,
  getAllUnits,
  getContinentById,
  getPetById,
} from './data';
import {
  getEquipmentTemplate,
  getTier2JobFor,
  getTier3JobFor,
  getWorldBossByContinent,
  JOBS,
  MAIN_QUESTS,
  RARITY_META,
} from './data/rpgData';
import {
  advanceJob,
  allocateStatPoint,
  applyQuestEvent,
  applyTeaChatCompletion,
  attemptStarForce,
  autoAllocateRecommendedStats,
  claimPartnerAffinityMilestone,
  computeDerivedStats,
  countClaimableQuests,
  craftCosmeticItem,
  craftTreehouseFurniture,
  craftTreehouseTheme,
  createOwnedEquipment,
  evaluateAutoMedals,
  getQuestStatus,
  grantExpToRpg,
  mergeLootIntoRpg,
  placeTreehouseFurniture,
  refreshDailyBountiesIfNeeded,
  rerollEquipmentPotentials,
  resetAllocatedStats,
  setTreehouseTheme,
  toggleTreehouseBestiaryDisplay,
  upgradeSkill,
} from './utils/rpgEngine';
import {
  loadProgress,
  mergeCustomUnits,
  recordMistake,
  recordReviewCorrect,
  saveProgress,
} from './utils/storage';
import { audioEngine } from './utils/audio';
import { PetAvatar } from './components/PetAvatar';
import { HeroPaperDoll } from './components/HeroPaperDoll';
import { WorldMapView } from './components/WorldMapView';
import { IslandTownView } from './components/IslandTownView';
import { JumpQuestView } from './components/JumpQuestView';
import { UnitPreviewView } from './components/UnitPreviewView';
import { MapleHuntView } from './components/MapleHuntView';
import { WorldBossView } from './components/WorldBossView';
import { PartyQuestView, type PartyQuestCompletePayload } from './components/PartyQuestView';
import {
  TreehouseView,
  type TeaChatCompletePayload,
  type TeaChatCompletionSummary,
} from './components/TreehouseView';
import { CharacterHubView, type CharacterHubTab } from './components/CharacterHubView';
import { QuestCenterView } from './components/QuestCenterView';
import { ArenaGameView } from './components/ArenaGameView';
import { ShieldBossView } from './components/ShieldBossView';
import { TreasureWinView } from './components/TreasureWinView';
import { GrammarQuizView } from './components/GrammarQuizView';
import { ReadingQuestView } from './components/ReadingQuestView';
import { PhonicsQuizView } from './components/PhonicsQuizView';
import { PetHubView } from './components/PetHubView';
import { MistakeBookView } from './components/MistakeBookView';
import { GitHubSyncModal } from './components/GitHubSyncModal';
import { FeedbackModal } from './components/FeedbackModal';
import { buildWordWaves, getWaveKey } from './utils/curriculum';
import { PRONUNCIATION_POWER_TABLE } from './utils/speakingApi';
import { addBreadcrumb, setReporterContext } from './utils/bugReporter';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => {
    const loaded = loadProgress();
    return {
      ...loaded,
      rpg: refreshDailyBountiesIfNeeded(loaded.rpg),
    };
  });
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const [screen, setScreen] = useState<GameScreen>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') === '1' ? 'WORLD_MAP' : 'TITLE';
    } catch {
      return 'TITLE';
    }
  });
  const [activeUnitId, setActiveUnitId] = useState<string>('g7a-s1');
  const [activeWaveIdx, setActiveWaveIdx] = useState<number>(0);
  const [activeBossContinentId, setActiveBossContinentId] = useState<string>('meadow');
  const [activeTownContinentId, setActiveTownContinentId] = useState<string>('meadow');
  const [lastMapContinentId, setLastMapContinentId] = useState<string>('meadow');
  const [charHubInitialTab, setCharHubInitialTab] = useState<CharacterHubTab>('stats');
  const [reviewWords, setReviewWords] = useState<VocabEntry[]>([]);
  const [reward, setReward] = useState<RewardSummary | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const allUnits = useMemo(() => getAllUnits(progress.customUnits), [progress.customUnits]);
  const allVocabPool = useMemo(() => allUnits.flatMap((u) => u.words), [allUnits]);
  const activeUnit = useMemo(
    () => allUnits.find((u) => u.id === activeUnitId) ?? allUnits[0],
    [activeUnitId, allUnits]
  );
  const activeContinent = useMemo(
    () => getContinentById(activeUnit.continentId),
    [activeUnit.continentId]
  );
  const activeBossContinent = useMemo(
    () => getContinentById(activeBossContinentId),
    [activeBossContinentId]
  );
  const activeTownContinent = useMemo(
    () => getContinentById(activeTownContinentId),
    [activeTownContinentId]
  );
  const activeTownUnits = useMemo(
    () => allUnits.filter((u) => u.continentId === activeTownContinent.id),
    [activeTownContinent.id, allUnits]
  );
  const activeTownWordPool = useMemo(() => {
    const cWords = activeTownUnits.flatMap((u) => u.words);
    return cWords.length > 0 ? cWords : allVocabPool;
  }, [activeTownUnits, allVocabPool]);
  const activeWorldBoss = useMemo(
    () => getWorldBossByContinent(activeBossContinent.id),
    [activeBossContinent.id]
  );
  const activeBossWordPool = useMemo(() => {
    const cWords = allUnits
      .filter((u) => u.continentId === activeBossContinent.id)
      .flatMap((u) => u.words);
    return cWords.length > 0 ? cWords : allVocabPool;
  }, [activeBossContinent.id, allUnits, allVocabPool]);

  const activePet = useMemo(
    () => getPetById(progress.activePetId),
    [progress.activePetId]
  );
  const derived = useMemo(
    () => computeDerivedStats(progress.rpg, activePet),
    [progress.rpg, activePet]
  );
  const totalStars = useMemo(
    () => allUnits.reduce((sum, u) => sum + (progress.unitStars[u.id] ?? 0), 0),
    [allUnits, progress.unitStars]
  );
  const pendingMistakeCount = useMemo(
    () => Object.values(progress.mistakes).filter((m) => !m.mastered).length,
    [progress.mistakes]
  );
  const claimableQuests = useMemo(
    () => countClaimableQuests(progress.rpg),
    [progress.rpg]
  );

  const currentJob = JOBS[progress.rpg.jobId] ?? JOBS.beginner;
  const jobAdvanceReady =
    (currentJob.tier === 0 && progress.rpg.level >= 3) ||
    (currentJob.tier === 1 &&
      progress.rpg.level >= 8 &&
      Boolean(getTier2JobFor(progress.rpg.jobId))) ||
    (currentJob.tier === 2 &&
      progress.rpg.level >= 15 &&
      Boolean(getTier3JobFor(progress.rpg.jobId)));
  const unspentPointsCount = progress.rpg.apAvailable + progress.rpg.spAvailable;

  // Persist progress whenever it changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Keep audio engine in sync
  useEffect(() => {
    audioEngine.setPrefs(progress.audioPrefs.bgmEnabled, progress.audioPrefs.sfxEnabled);
  }, [progress.audioPrefs.bgmEnabled, progress.audioPrefs.sfxEnabled]);

  // Keep bug reporter context & breadcrumbs updated
  useEffect(() => {
    const unitInfo =
      screen === 'MAPLE_HUNT' ||
      screen === 'ARENA' ||
      screen === 'SHIELD_BOSS' ||
      screen === 'UNIT_PREVIEW' ||
      screen === 'GRAMMAR_QUIZ' ||
      screen === 'READING_QUEST' ||
      screen === 'PHONICS_QUIZ'
        ? activeUnitId === '__review__'
          ? '错题重练'
          : `${activeUnit.gradeLabel} ${activeUnit.code} ${activeUnit.title}`
        : screen === 'WORLD_BOSS'
        ? `世界Boss · ${activeWorldBoss.name}`
        : screen === 'ISLAND_TOWN'
        ? `岛屿城镇 · ${activeTownContinent.name}`
        : screen === 'JUMP_QUEST'
        ? `忍耐跳跳乐 · ${activeTownContinent.name}`
        : screen === 'PARTY_QUEST'
        ? '主题组队副本 PQ'
        : screen === 'TREEHOUSE'
        ? '浮岛树屋 · 暖茶小筑'
        : '';
    setReporterContext(screen, unitInfo);
    addBreadcrumb(`进入 ${screen}${unitInfo ? ` · ${unitInfo}` : ''}`);
  }, [
    activeTownContinent.name,
    activeUnit.code,
    activeUnit.gradeLabel,
    activeUnit.title,
    activeUnitId,
    activeWorldBoss.name,
    screen,
  ]);

  const toggleBgm = () => {
    setProgress((p) => ({
      ...p,
      audioPrefs: { ...p.audioPrefs, bgmEnabled: !p.audioPrefs.bgmEnabled },
    }));
  };

  const toggleSfx = () => {
    setProgress((p) => ({
      ...p,
      audioPrefs: { ...p.audioPrefs, sfxEnabled: !p.audioPrefs.sfxEnabled },
    }));
  };

  const setSpeechRate = (rate: number) => {
    setProgress((p) => ({
      ...p,
      audioPrefs: { ...p.audioPrefs, speechRate: rate },
    }));
  };

  const activeWaves = useMemo(() => buildWordWaves(activeUnit.words, 10), [activeUnit.words]);
  const safeWaveIdx = Math.min(activeWaveIdx, Math.max(0, activeWaves.length - 1));
  const activeWave = activeWaves[safeWaveIdx];

  const handleOpenUnit = useCallback((unit: UnitData, nextScreen: GameScreen, waveIdx = 0) => {
    audioEngine.playClick();
    setActiveUnitId(unit.id);
    setLastMapContinentId(unit.continentId);
    setActiveWaveIdx(waveIdx);
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleOpenCharacter = useCallback((tab: CharacterHubTab | 'skills' = 'stats') => {
    audioEngine.playClick();
    setReviewWords([]);
    setCharHubInitialTab(tab === 'skills' ? 'stats' : tab);
    setScreen('CHARACTER_HUB');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleWrongWord = useCallback(
    (word: VocabEntry) => {
      const unitObj = allUnits.find((u) => u.id === word.unitId);
      const unitLabel = unitObj ? `${unitObj.gradeLabel} · ${unitObj.code}` : word.gradeId;
      setProgress((p) => ({
        ...p,
        mistakes: recordMistake(p.mistakes, word, unitLabel),
      }));
    },
    [allUnits]
  );

  const handleReviewCorrect = useCallback((word: VocabEntry) => {
    setProgress((p) => {
      const nextMistakes = recordReviewCorrect(p.mistakes, word.id);
      let nextRpg = applyQuestEvent(p.rpg, 'mistake_review', 1);
      nextRpg = evaluateAutoMedals(nextRpg, p.unlockedPets.length).rpg;
      return {
        ...p,
        mistakes: nextMistakes,
        rpg: nextRpg,
      };
    });
  }, []);

  const handleUseConsumable = useCallback((key: ConsumableKey) => {
    setProgress((p) => {
      if (p.rpg.consumables[key] <= 0) return p;
      return {
        ...p,
        rpg: {
          ...p.rpg,
          consumables: {
            ...p.rpg.consumables,
            [key]: p.rpg.consumables[key] - 1,
          },
        },
      };
    });
  }, []);

  const handlePronunciationResult = useCallback(
    (result: PronunciationEvalResult, grantDirectReward = false, skipRibbonReward = false) => {
      if (result.grade === 'C') return;
      const power = PRONUNCIATION_POWER_TABLE[result.grade];
      setProgress((p) => {
        let nextRpg = applyQuestEvent(p.rpg, 'speaking_pass', 1);
        if (result.grade === 'S') {
          nextRpg = {
            ...nextRpg,
            materials: skipRibbonReward
              ? nextRpg.materials
              : {
                  ...(nextRpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 }),
                  starRibbon: (nextRpg.materials?.starRibbon ?? 0) + 1,
                },
            totals: {
              ...nextRpg.totals,
              speakingPerfectCount: (nextRpg.totals.speakingPerfectCount ?? 0) + 1,
            },
          };
        }
        let nextCoins = p.coins;
        if (grantDirectReward) {
          nextCoins += power.bonusCoins;
          nextRpg = grantExpToRpg(nextRpg, power.bonusExp).rpg;
        }
        nextRpg = evaluateAutoMedals(nextRpg, p.unlockedPets.length).rpg;
        return {
          ...p,
          coins: nextCoins,
          rpg: nextRpg,
        };
      });
    },
    []
  );

  /* ── RPG Progression Completion Handlers ──────────────────────────────────── */

  const handleMapleHuntComplete = useCallback(
    (res: {
      starsEarned: number;
      coinsEarned: number;
      expEarned: number;
      wrongCount: number;
      correctKills: number;
      maxCombo: number;
      loot: LootDropSummary;
      usedExpCharm: boolean;
      mode: 'maple_hunt' | 'review';
    }) => {
      const cur = progressRef.current;
      const isReview = res.mode === 'review';
      const prevStars = isReview ? 0 : cur.unitStars[activeUnit.id] ?? 0;
      const newBest = !isReview && res.starsEarned > prevStars;
      const waveKey = getWaveKey(activeUnit.id, safeWaveIdx);

      let nextRpg = cur.rpg;
      if (res.usedExpCharm && nextRpg.consumables.expCharm > 0) {
        nextRpg = {
          ...nextRpg,
          consumables: {
            ...nextRpg.consumables,
            expCharm: nextRpg.consumables.expCharm - 1,
          },
        };
      }
      nextRpg = mergeLootIntoRpg(nextRpg, res.loot);
      nextRpg = applyQuestEvent(nextRpg, 'monster_kill', res.correctKills);
      if (res.maxCombo > 0) {
        nextRpg = applyQuestEvent(nextRpg, 'combo_reach', res.maxCombo, true);
      }
      if (!isReview) {
        nextRpg = applyQuestEvent(nextRpg, 'unit_clear', 1);
      }
      const expRes = grantExpToRpg(nextRpg, res.expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);
      const finalRpg = medalRes.rpg;
      const claimable = countClaimableQuests(finalRpg);

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        unitStars: isReview
          ? cur.unitStars
          : {
              ...cur.unitStars,
              [activeUnit.id]: Math.max(cur.unitStars[activeUnit.id] ?? 0, res.starsEarned),
            },
        waveStars: isReview
          ? cur.waveStars
          : {
              ...cur.waveStars,
              [waveKey]: Math.max(cur.waveStars[waveKey] ?? 0, res.starsEarned),
            },
        arenaCleared: isReview
          ? cur.arenaCleared
          : { ...cur.arenaCleared, [activeUnit.id]: true },
        rpg: finalRpg,
      });

      setReward({
        unitId: activeUnit.id,
        unitTitle: isReview ? '错题横版狩猎' : `${activeUnit.code} · ${activeUnit.title}`,
        subLabel: !isReview && activeWaves.length > 1 ? activeWave?.label : undefined,
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: res.mode,
        newBest,
        expEarned: res.expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: finalRpg.level,
        maxCombo: res.maxCombo,
        loot: res.loot,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: claimable,
      });
      setScreen('TREASURE_WIN');
    },
    [activeUnit.code, activeUnit.id, activeUnit.title, activeWave?.label, activeWaves.length, safeWaveIdx]
  );

  const handleWorldBossComplete = useCallback(
    (res: {
      starsEarned: number;
      coinsEarned: number;
      expEarned: number;
      wrongCount: number;
      maxCombo: number;
      loot: LootDropSummary;
      usedExpCharm: boolean;
      mode: 'world_boss';
    }) => {
      const cur = progressRef.current;
      const prevClears = cur.rpg.bossCleared[activeBossContinent.id] ?? 0;

      let nextRpg = cur.rpg;
      if (res.usedExpCharm && nextRpg.consumables.expCharm > 0) {
        nextRpg = {
          ...nextRpg,
          consumables: {
            ...nextRpg.consumables,
            expCharm: nextRpg.consumables.expCharm - 1,
          },
        };
      }
      nextRpg = {
        ...nextRpg,
        bossCleared: {
          ...nextRpg.bossCleared,
          [activeBossContinent.id]: prevClears + 1,
        },
      };
      nextRpg = mergeLootIntoRpg(nextRpg, res.loot);
      nextRpg = applyQuestEvent(nextRpg, 'boss_clear', 1);
      if (res.maxCombo > 0) {
        nextRpg = applyQuestEvent(nextRpg, 'combo_reach', res.maxCombo, true);
      }
      const expRes = grantExpToRpg(nextRpg, res.expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);
      const finalRpg = medalRes.rpg;
      const claimable = countClaimableQuests(finalRpg);

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        rpg: finalRpg,
      });

      setReward({
        unitId: activeWorldBoss.id,
        unitTitle: `${activeBossContinent.name} · ${activeWorldBoss.name}`,
        subLabel: activeWorldBoss.title,
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: 'world_boss',
        newBest: prevClears === 0,
        expEarned: res.expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: finalRpg.level,
        maxCombo: res.maxCombo,
        loot: res.loot,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: claimable,
      });
      setScreen('TREASURE_WIN');
    },
    [activeBossContinent.id, activeBossContinent.name, activeWorldBoss.id, activeWorldBoss.name, activeWorldBoss.title]
  );

  const handleArenaComplete = useCallback(
    (res: {
      starsEarned: number;
      coinsEarned: number;
      wrongCount: number;
      mode: 'arena' | 'review';
    }) => {
      const cur = progressRef.current;
      const isReview = res.mode === 'review';
      const prevStars = isReview ? 0 : cur.unitStars[activeUnit.id] ?? 0;
      const newBest = !isReview && res.starsEarned > prevStars;
      const waveKey = getWaveKey(activeUnit.id, safeWaveIdx);
      const expEarned = Math.round((50 + res.starsEarned * 18) * derived.expMultiplier);

      let nextRpg = cur.rpg;
      if (!isReview) {
        nextRpg = applyQuestEvent(nextRpg, 'unit_clear', 1);
      }
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);
      const finalRpg = medalRes.rpg;

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        unitStars: isReview
          ? cur.unitStars
          : {
              ...cur.unitStars,
              [activeUnit.id]: Math.max(cur.unitStars[activeUnit.id] ?? 0, res.starsEarned),
            },
        waveStars: isReview
          ? cur.waveStars
          : {
              ...cur.waveStars,
              [waveKey]: Math.max(cur.waveStars[waveKey] ?? 0, res.starsEarned),
            },
        arenaCleared: isReview
          ? cur.arenaCleared
          : { ...cur.arenaCleared, [activeUnit.id]: true },
        rpg: finalRpg,
      });

      setReward({
        unitId: activeUnit.id,
        unitTitle: isReview ? '错题复习专场' : `${activeUnit.code} · ${activeUnit.title}`,
        subLabel: !isReview && activeWaves.length > 1 ? activeWave?.label : undefined,
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: res.mode,
        newBest,
        expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: finalRpg.level,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: countClaimableQuests(finalRpg),
      });
      setScreen('TREASURE_WIN');
    },
    [
      activeUnit.code,
      activeUnit.id,
      activeUnit.title,
      activeWave?.label,
      activeWaves.length,
      derived.expMultiplier,
      safeWaveIdx,
    ]
  );

  const handleGrammarComplete = useCallback(
    (res: { starsEarned: number; coinsEarned: number; wrongCount: number; mode: 'grammar' }) => {
      const cur = progressRef.current;
      const prevCleared = Boolean(cur.grammarCleared[activeUnit.id]);
      const expEarned = Math.round((45 + res.starsEarned * 15) * derived.expMultiplier);
      const nextRpg = applyQuestEvent(cur.rpg, 'unit_clear', 1);
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        grammarCleared: { ...cur.grammarCleared, [activeUnit.id]: true },
        rpg: medalRes.rpg,
      });
      setReward({
        unitId: activeUnit.id,
        unitTitle: `${activeUnit.code} · ${activeUnit.title}`,
        subLabel: '语法工坊',
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: 'grammar',
        newBest: !prevCleared,
        expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: medalRes.rpg.level,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: countClaimableQuests(medalRes.rpg),
      });
      setScreen('TREASURE_WIN');
    },
    [activeUnit.code, activeUnit.id, activeUnit.title, derived.expMultiplier]
  );

  const handleReadingComplete = useCallback(
    (res: { starsEarned: number; coinsEarned: number; wrongCount: number; mode: 'reading' }) => {
      const cur = progressRef.current;
      const prevCleared = Boolean(cur.readingCleared[activeUnit.id]);
      const expEarned = Math.round((50 + res.starsEarned * 15) * derived.expMultiplier);
      const nextRpg = applyQuestEvent(cur.rpg, 'unit_clear', 1);
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        readingCleared: { ...cur.readingCleared, [activeUnit.id]: true },
        rpg: medalRes.rpg,
      });
      setReward({
        unitId: activeUnit.id,
        unitTitle: `${activeUnit.code} · ${activeUnit.title}`,
        subLabel: '阅读闯关',
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: 'reading',
        newBest: !prevCleared,
        expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: medalRes.rpg.level,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: countClaimableQuests(medalRes.rpg),
      });
      setScreen('TREASURE_WIN');
    },
    [activeUnit.code, activeUnit.id, activeUnit.title, derived.expMultiplier]
  );

  const handlePhonicsComplete = useCallback(
    (res: { starsEarned: number; coinsEarned: number; wrongCount: number; mode: 'phonics' }) => {
      const cur = progressRef.current;
      const prevCleared = Boolean(cur.phonicsCleared[activeUnit.id]);
      const expEarned = Math.round((45 + res.starsEarned * 15) * derived.expMultiplier);
      const nextRpg = applyQuestEvent(cur.rpg, 'unit_clear', 1);
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        phonicsCleared: { ...cur.phonicsCleared, [activeUnit.id]: true },
        rpg: medalRes.rpg,
      });
      setReward({
        unitId: activeUnit.id,
        unitTitle: `${activeUnit.code} · ${activeUnit.title}`,
        subLabel: '听音辨音',
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: 'phonics',
        newBest: !prevCleared,
        expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: medalRes.rpg.level,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: countClaimableQuests(medalRes.rpg),
      });
      setScreen('TREASURE_WIN');
    },
    [activeUnit.code, activeUnit.id, activeUnit.title, derived.expMultiplier]
  );

  const handleBossComplete = useCallback(
    (res: { starsEarned: number; coinsEarned: number; wrongCount: number; mode: 'boss' }) => {
      const cur = progressRef.current;
      const prevStars = cur.unitStars[activeUnit.id] ?? 0;
      const newBest = res.starsEarned > prevStars;
      const expEarned = Math.round((75 + res.starsEarned * 22) * derived.expMultiplier);
      const nextRpg = applyQuestEvent(cur.rpg, 'unit_clear', 1);
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        unitStars: {
          ...cur.unitStars,
          [activeUnit.id]: Math.max(cur.unitStars[activeUnit.id] ?? 0, res.starsEarned),
        },
        arenaCleared: { ...cur.arenaCleared, [activeUnit.id]: true },
        rpg: medalRes.rpg,
      });

      setReward({
        unitId: activeUnit.id,
        unitTitle: `${activeUnit.code} · ${activeUnit.title}`,
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: 'boss',
        newBest,
        expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: medalRes.rpg.level,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: countClaimableQuests(medalRes.rpg),
      });
      setScreen('TREASURE_WIN');
    },
    [activeUnit.code, activeUnit.id, activeUnit.title, derived.expMultiplier]
  );

  /* ── Character, Equipment, Star Force, Shop & Quest Handlers ─────────────── */

  const handleAllocateStat = (stat: StatKey, amount = 1) => {
    setProgress((p) => ({
      ...p,
      rpg: allocateStatPoint(p.rpg, stat, amount),
    }));
  };

  const handleAutoAllocateStats = () => {
    setProgress((p) => ({
      ...p,
      rpg: autoAllocateRecommendedStats(p.rpg),
    }));
  };

  const handleResetStats = () => {
    setProgress((p) => ({
      ...p,
      rpg: resetAllocatedStats(p.rpg),
    }));
  };

  const handleAdvanceJob = (jobId: JobId) => {
    setProgress((p) => ({
      ...p,
      rpg: advanceJob(p.rpg, jobId),
    }));
  };

  const handleUpgradeSkill = (skillId: string) => {
    setProgress((p) => ({
      ...p,
      rpg: upgradeSkill(p.rpg, skillId),
    }));
  };

  const handleEquipItem = (uid: string) => {
    setProgress((p) => {
      const item = p.rpg.inventory.find((i) => i.uid === uid);
      if (!item) return p;
      const tpl = getEquipmentTemplate(item.templateId);
      let nextRpg = {
        ...p.rpg,
        equipped: {
          ...p.rpg.equipped,
          [tpl.slot]: uid,
        },
      };
      nextRpg = evaluateAutoMedals(nextRpg, p.unlockedPets.length).rpg;
      return { ...p, rpg: nextRpg };
    });
  };

  const handleDisassembleItem = (uid: string) => {
    setProgress((p) => {
      if (Object.values(p.rpg.equipped).includes(uid)) return p;
      const item = p.rpg.inventory.find((i) => i.uid === uid);
      if (!item) return p;
      const tpl = getEquipmentTemplate(item.templateId);
      const meta = RARITY_META[tpl.rarity];
      const bonusScrolls = meta.disassembleScrolls + Math.floor(item.stars / 2);
      const bonusCoins = meta.disassembleCoins + item.stars * 12;
      return {
        ...p,
        coins: p.coins + bonusCoins,
        rpg: {
          ...p.rpg,
          inventory: p.rpg.inventory.filter((i) => i.uid !== uid),
          consumables: {
            ...p.rpg.consumables,
            starScroll: p.rpg.consumables.starScroll + bonusScrolls,
          },
        },
      };
    });
  };

  const handleStarForce = (uid: string) => {
    const cur = progressRef.current;
    const res = attemptStarForce(cur.rpg, cur.coins, uid, derived.starForceLuckBonus);
    if (!res.ok) {
      return { ok: false, succeeded: false, reason: res.reason, newStars: res.newStars };
    }
    const medalRes = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
    setProgress({
      ...cur,
      coins: res.coins,
      rpg: medalRes.rpg,
    });
    return { ok: true, succeeded: res.succeeded, newStars: res.newStars };
  };

  const handleRerollPotential = (uid: string) => {
    const cur = progressRef.current;
    const res = rerollEquipmentPotentials(cur.rpg, cur.coins, uid);
    if (!res.ok) {
      return { ok: false, reason: res.reason };
    }
    const medalRes = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
    setProgress({
      ...cur,
      coins: res.coins,
      rpg: medalRes.rpg,
    });
    return { ok: true, newPotentials: res.newPotentials };
  };

  const handleJumpQuestComplete = useCallback(
    (res: {
      starsEarned: number;
      coinsEarned: number;
      expEarned: number;
      wrongCount: number;
      loot: LootDropSummary;
    }) => {
      const cur = progressRef.current;
      const isFirstClear = (cur.rpg.totals.jumpQuestsCleared ?? 0) === 0;
      let nextRpg = mergeLootIntoRpg(cur.rpg, res.loot);
      nextRpg = applyQuestEvent(nextRpg, 'jump_quest', 1);
      const expRes = grantExpToRpg(nextRpg, res.expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);
      const finalRpg = medalRes.rpg;

      setProgress({
        ...cur,
        coins: cur.coins + res.coinsEarned,
        rpg: finalRpg,
      });

      setReward({
        unitId: `jump_${activeTownContinent.id}`,
        unitTitle: `${activeTownContinent.name} · 忍耐跳跳乐塔`,
        subLabel: '云端三层词汇宝箱',
        starsEarned: res.starsEarned,
        coinsEarned: res.coinsEarned,
        wrongCount: res.wrongCount,
        mode: 'jump_quest',
        newBest: isFirstClear,
        expEarned: res.expEarned,
        leveledUp: expRes.leveledUp,
        newLevel: finalRpg.level,
        loot: res.loot,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: countClaimableQuests(finalRpg),
      });
      setScreen('TREASURE_WIN');
    },
    [activeTownContinent.id, activeTownContinent.name]
  );

  const handlePartyQuestComplete = useCallback((payload: PartyQuestCompletePayload) => {
    const cur = progressRef.current;
    const prevClears = cur.rpg.pqCleared?.[payload.pqId] ?? 0;
    const loot: LootDropSummary = {
      equipmentTemplates: [],
      hpPotions: 1,
      mpPotions: 1,
      starScrolls: payload.starsEarned === 3 ? 1 : 0,
      expCharms: 0,
      materials: payload.materials,
    };

    let nextRpg = mergeLootIntoRpg(cur.rpg, loot);
    nextRpg = {
      ...nextRpg,
      pqCleared: {
        ...(nextRpg.pqCleared ?? {}),
        [payload.pqId]: prevClears + 1,
      },
    };
    nextRpg = applyQuestEvent(nextRpg, 'party_quest', 1);
    const expRes = grantExpToRpg(nextRpg, payload.expEarned);
    const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);
    const finalRpg = medalRes.rpg;

    setProgress({
      ...cur,
      coins: cur.coins + payload.coinsEarned,
      rpg: finalRpg,
    });

    setReward({
      unitId: payload.pqId,
      unitTitle: payload.pqTitle,
      subLabel: `同行伙伴：${payload.companionNames.join(' & ')}`,
      starsEarned: payload.starsEarned,
      coinsEarned: payload.coinsEarned,
      wrongCount: payload.wrongCount,
      mode: 'party_quest',
      newBest: prevClears === 0,
      expEarned: payload.expEarned,
      leveledUp: expRes.leveledUp,
      newLevel: finalRpg.level,
      loot,
      newlyUnlockedMedals: medalRes.newlyUnlocked,
      claimableQuestsCount: countClaimableQuests(finalRpg),
    });
    setScreen('TREASURE_WIN');
  }, []);

  const handleCraftCosmetic = useCallback(
    (cosmeticId: CosmeticVisualId, perfectForge: boolean) => {
      const cur = progressRef.current;
      const res = craftCosmeticItem(cur.rpg, cur.coins, cosmeticId, perfectForge);
      if (!res.ok) {
        return { ok: false, message: res.reason ?? '材料或枫币不足' };
      }
      const medalRes = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      setProgress({
        ...cur,
        coins: res.coins,
        rpg: medalRes.rpg,
      });
      return {
        ok: true,
        message: perfectForge
          ? `完美零失误锻造成功！已为你自动换上新装扮，返还 ${res.bonusCoins} 枫币并奖励 +80 EXP！`
          : '单词锻造成功！已为你自动换上新装扮，快去城镇与冒险看看吧！',
        bonusCoins: res.bonusCoins,
      };
    },
    []
  );

  const handleEquipCosmetic = useCallback(
    (slot: CosmeticSlot, cosmeticId: CosmeticVisualId | null) => {
      setProgress((p) => {
        if (cosmeticId && !p.rpg.unlockedCosmetics?.includes(cosmeticId)) return p;
        return {
          ...p,
          rpg: {
            ...p.rpg,
            equippedCosmetics: {
              ...(p.rpg.equippedCosmetics ?? { hairpiece: null, wing: null, aura: null }),
              [slot]: cosmeticId,
            },
          },
        };
      });
    },
    []
  );

  const handleChangeHairColor = useCallback((hex: string) => {
    setProgress((p) => ({
      ...p,
      rpg: {
        ...p.rpg,
        hairColor: hex,
      },
    }));
  }, []);

  const handleSelectAvatarStyle = useCallback(
    (gender: AvatarGender, styleId: AvatarBaseStyleId, syncRecommendedHair = true) => {
      const def = getAvatarBaseStyleById(styleId);
      setProgress((p) => ({
        ...p,
        rpg: {
          ...p.rpg,
          avatarGender: def.gender ?? gender,
          avatarBaseStyle: def.id,
          hairColor: syncRecommendedHair ? def.recommendedHairColor : p.rpg.hairColor,
          outfitLookMode: 'base_style',
        },
      }));
    },
    []
  );

  const handleChangeOutfitLookMode = useCallback((mode: OutfitLookMode) => {
    setProgress((p) => ({
      ...p,
      rpg: {
        ...p.rpg,
        outfitLookMode: mode,
      },
    }));
  }, []);

  const handleToggleHideBattleHat = useCallback((hide: boolean) => {
    setProgress((p) => ({
      ...p,
      rpg: {
        ...p.rpg,
        hideBattleHat: hide,
      },
    }));
  }, []);

  const handleStartPartyQuest = useCallback(() => {
    audioEngine.playPortal();
    setScreen('PARTY_QUEST');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleOpenTreehouse = useCallback(() => {
    audioEngine.playPortal();
    setScreen('TREEHOUSE');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleCraftTreehouseFurniture = useCallback(
    (furnitureId: TreehouseFurnitureId) => {
      const cur = progressRef.current;
      const res = craftTreehouseFurniture(cur.rpg, cur.coins, furnitureId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      setProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return { ok: true };
    },
    []
  );

  const handleCraftTreehouseTheme = useCallback((themeId: TreehouseThemeId) => {
    const cur = progressRef.current;
    const res = craftTreehouseTheme(cur.rpg, cur.coins, themeId);
    if (!res.ok) return { ok: false, reason: res.reason };
    const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
    setProgress({
      ...cur,
      coins: res.coins,
      rpg: medalEval.rpg,
    });
    return { ok: true };
  }, []);

  const handlePlaceTreehouseFurniture = useCallback(
    (slot: TreehouseSlot, furnitureId: TreehouseFurnitureId | null) => {
      setProgress((p) => {
        const placed = placeTreehouseFurniture(p.rpg, slot, furnitureId);
        return {
          ...p,
          rpg: evaluateAutoMedals(placed, p.unlockedPets.length).rpg,
        };
      });
    },
    []
  );

  const handleSetTreehouseTheme = useCallback((themeId: TreehouseThemeId) => {
    setProgress((p) => {
      const themed = setTreehouseTheme(p.rpg, themeId);
      return {
        ...p,
        rpg: evaluateAutoMedals(themed, p.unlockedPets.length).rpg,
      };
    });
  }, []);

  const handleToggleBestiaryDisplay = useCallback((speciesId: string) => {
    setProgress((p) => {
      const next = toggleTreehouseBestiaryDisplay(p.rpg, speciesId);
      return {
        ...p,
        rpg: evaluateAutoMedals(next, p.unlockedPets.length).rpg,
      };
    });
  }, []);

  const handleCompleteTeaChat = useCallback(
    (payload: TeaChatCompletePayload): TeaChatCompletionSummary => {
      const cur = progressRef.current;
      const res = applyTeaChatCompletion(cur.rpg, cur.coins, payload);
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      setProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return {
        totalAffinityGain: res.totalAffinityGain,
        isDailyFirst: res.isDailyFirst,
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        partnerLvBefore: res.partnerLvBefore,
        partnerLvAfter: res.partnerLvAfter,
        earnedCoins: res.earnedCoins,
        earnedExp: res.earnedExp,
        bonusStarRibbon: payload.bonusStarRibbon,
        voiceGrade: payload.voiceGrade,
        newlyUnlockedMedals: medalEval.newlyUnlocked,
      };
    },
    []
  );

  const handleClaimAffinityMilestone = useCallback((rewardId: string) => {
    const cur = progressRef.current;
    const res = claimPartnerAffinityMilestone(cur.rpg, cur.coins, rewardId);
    if (!res.ok) return { ok: false, reason: res.reason };
    const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
    setProgress({
      ...cur,
      coins: res.coins,
      rpg: medalEval.rpg,
    });
    return { ok: true, unlockedFurnitureName: res.unlockedFurnitureName };
  }, []);

  const handleBuyShopItem = (item: ShopItemDef) => {
    const cur = progressRef.current;
    if (cur.coins < item.price) {
      return { ok: false, msg: `枫币不足（需要 ${item.price} 枫币）` };
    }
    if (item.kind === 'consumable' && item.consumableKey) {
      const k = item.consumableKey;
      setProgress({
        ...cur,
        coins: cur.coins - item.price,
        rpg: {
          ...cur.rpg,
          consumables: {
            ...cur.rpg.consumables,
            [k]: cur.rpg.consumables[k] + 1,
          },
        },
      });
      return { ok: true, msg: `已购入「${item.name}」×1` };
    }
    if (item.kind === 'equipment' && item.equipmentTemplateId) {
      const owned = createOwnedEquipment(item.equipmentTemplateId, 0);
      setProgress({
        ...cur,
        coins: cur.coins - item.price,
        rpg: {
          ...cur.rpg,
          inventory: [...cur.rpg.inventory, owned],
        },
      });
      return { ok: true, msg: `已购入装备「${item.name}」，可前往装备与强化页穿戴！` };
    }
    return { ok: false, msg: '商品暂不可购买' };
  };

  const handleAcceptQuest = (questId: string) => {
    setProgress((p) => {
      if (p.rpg.activeQuestIds.includes(questId) || p.rpg.completedQuestIds.includes(questId)) {
        return p;
      }
      return {
        ...p,
        rpg: {
          ...p.rpg,
          activeQuestIds: [...p.rpg.activeQuestIds, questId],
        },
      };
    });
  };

  const handleClaimMainQuest = (quest: QuestDef) => {
    const cur = progressRef.current;
    if (getQuestStatus(cur.rpg, quest) !== 'claimable') {
      return { leveledUp: false, newLevel: cur.rpg.level };
    }
    let nextRpg = {
      ...cur.rpg,
      activeQuestIds: cur.rpg.activeQuestIds.filter((id) => id !== quest.id),
      completedQuestIds: [...cur.rpg.completedQuestIds, quest.id],
      consumables: {
        ...cur.rpg.consumables,
        starScroll: cur.rpg.consumables.starScroll + (quest.rewardStarScrolls ?? 0),
      },
      totals: {
        ...cur.rpg.totals,
        questsCompleted: cur.rpg.totals.questsCompleted + 1,
      },
    };
    if (quest.rewardEquipmentTemplateId) {
      nextRpg = {
        ...nextRpg,
        inventory: [...nextRpg.inventory, createOwnedEquipment(quest.rewardEquipmentTemplateId, 0)],
      };
    }
    if (quest.rewardMedalId && !nextRpg.unlockedMedals.includes(quest.rewardMedalId)) {
      nextRpg = {
        ...nextRpg,
        unlockedMedals: [...nextRpg.unlockedMedals, quest.rewardMedalId],
        equippedMedalId: nextRpg.equippedMedalId ?? quest.rewardMedalId,
      };
    }
    const expRes = grantExpToRpg(nextRpg, quest.rewardExp);
    const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

    setProgress({
      ...cur,
      coins: cur.coins + quest.rewardCoins,
      rpg: medalRes.rpg,
    });
    return { leveledUp: expRes.leveledUp, newLevel: medalRes.rpg.level };
  };

  const handleClaimDailyBounty = (bountyId: string) => {
    const cur = progressRef.current;
    const rpgRefreshed = refreshDailyBountiesIfNeeded(cur.rpg);
    const target = rpgRefreshed.dailyBounties.find((b) => b.id === bountyId);
    if (!target || target.claimed || target.progress < target.targetCount) {
      return { leveledUp: false, newLevel: cur.rpg.level };
    }
    const nextRpg = {
      ...rpgRefreshed,
      dailyBounties: rpgRefreshed.dailyBounties.map((b) =>
        b.id === bountyId ? { ...b, claimed: true } : b
      ),
      consumables: {
        ...rpgRefreshed.consumables,
        starScroll: rpgRefreshed.consumables.starScroll + target.rewardStarScrolls,
      },
      totals: {
        ...rpgRefreshed.totals,
        questsCompleted: rpgRefreshed.totals.questsCompleted + 1,
      },
    };
    const expRes = grantExpToRpg(nextRpg, target.rewardExp);
    const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

    setProgress({
      ...cur,
      coins: cur.coins + target.rewardCoins,
      rpg: medalRes.rpg,
    });
    return { leveledUp: expRes.leveledUp, newLevel: medalRes.rpg.level };
  };

  const handleEquipMedal = (medalId: string | null) => {
    setProgress((p) => ({
      ...p,
      rpg: {
        ...p.rpg,
        equippedMedalId: medalId,
      },
    }));
  };

  const handleSelectPet = (petId: string) => {
    setProgress((p) => ({ ...p, activePetId: petId }));
  };

  const handleUnlockPet = (pet: CompanionPet) => {
    setProgress((p) => {
      if (p.coins < pet.unlockCoins || p.unlockedPets.includes(pet.id)) return p;
      const nextUnlocked = [...p.unlockedPets, pet.id];
      const medalRes = evaluateAutoMedals(p.rpg, nextUnlocked.length);
      return {
        ...p,
        coins: p.coins - pet.unlockCoins,
        unlockedPets: nextUnlocked,
        activePetId: pet.id,
        rpg: medalRes.rpg,
      };
    });
  };

  const handleImportUnits = (units: UnitData[], repoUrl: string, label: string) => {
    setProgress((p) => ({
      ...p,
      customUnits: mergeCustomUnits(p.customUnits, units),
      lastRepoUrl: repoUrl,
      syncedRepoLabel: label,
    }));
  };

  const handleClearCustomUnits = () => {
    setProgress((p) => ({
      ...p,
      customUnits: [],
      syncedRepoLabel: '',
    }));
  };

  const handleRemoveMistake = (vocabId: string) => {
    setProgress((p) => {
      const next = { ...p.mistakes };
      delete next[vocabId];
      return { ...p, mistakes: next };
    });
  };

  const handleRestoreProgress = (restored: PlayerProgress) => {
    setProgress({
      ...restored,
      rpg: refreshDailyBountiesIfNeeded(restored.rpg),
    });
  };

  const handleStartWorldBoss = useCallback((continent: ContinentTheme) => {
    audioEngine.playClick();
    setActiveBossContinentId(continent.id);
    setLastMapContinentId(continent.id);
    setScreen('WORLD_BOSS');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleEnterIslandTown = useCallback((continent: ContinentTheme) => {
    audioEngine.playPortal();
    setActiveTownContinentId(continent.id);
    setLastMapContinentId(continent.id);
    setScreen('ISLAND_TOWN');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleEnterJumpQuest = useCallback((continent: ContinentTheme) => {
    audioEngine.playPortal();
    setActiveTownContinentId(continent.id);
    setLastMapContinentId(continent.id);
    setScreen('JUMP_QUEST');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handlePrimaryCta = () => {
    audioEngine.playClick();
    if (screen === 'WORLD_MAP') {
      const nextUnit = allUnits.find((u) => (progress.unitStars[u.id] ?? 0) === 0) ?? allUnits[0];
      if (nextUnit) {
        setReviewWords([]);
        handleOpenUnit(nextUnit, 'MAPLE_HUNT');
      }
      return;
    }
    setScreen('WORLD_MAP');
  };

  const isReviewMode =
    (screen === 'MAPLE_HUNT' || screen === 'ARENA') &&
    reviewWords.length > 0 &&
    activeUnitId === '__review__';

  const isInGameplay =
    screen === 'ISLAND_TOWN' ||
    screen === 'JUMP_QUEST' ||
    screen === 'MAPLE_HUNT' ||
    screen === 'ARENA' ||
    screen === 'WORLD_BOSS' ||
    screen === 'PARTY_QUEST' ||
    screen === 'SHIELD_BOSS';

  return (
    <div className="min-h-screen bg-[#F3F7F2] text-[#1D2E25]">
      {/* Strict 3-zone top navigation bar */}
      <header className="sticky top-0 z-30 border-b border-[#D7E2D6] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setScreen('TITLE')}
            className="font-display text-lg font-extrabold tracking-tight text-[#1D2E25] whitespace-nowrap shrink-0"
          >
            语境浮岛
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#586B60] md:flex">
            <button
              type="button"
              onClick={() => {
                setReviewWords([]);
                if (activeUnitId === '__review__') setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
                setScreen('WORLD_MAP');
              }}
              className={`transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0 ${
                screen === 'WORLD_MAP' ? 'font-semibold text-[#1F8A5B]' : ''
              }`}
            >
              世界地图
            </button>
            <button
              type="button"
              onClick={() => handleOpenCharacter('stats')}
              className={`transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0 tabular-nums ${
                screen === 'CHARACTER_HUB' || screen === 'PET_HUB'
                  ? 'font-semibold text-[#1F8A5B]'
                  : ''
              }`}
            >
              {jobAdvanceReady
                ? '角色装备 (可转职)'
                : unspentPointsCount > 0
                ? `角色装备 (+${unspentPointsCount})`
                : '角色装备'}
            </button>
            <button
              type="button"
              onClick={() => {
                setReviewWords([]);
                if (activeUnitId === '__review__') setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
                setScreen('QUEST_CENTER');
              }}
              className={`transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0 tabular-nums ${
                screen === 'QUEST_CENTER' ? 'font-semibold text-[#1F8A5B]' : ''
              }`}
            >
              {claimableQuests > 0 ? `任务勋章 (${claimableQuests})` : '任务勋章'}
            </button>
            <button
              type="button"
              onClick={() => setScreen('MISTAKE_BOOK')}
              className={`transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0 tabular-nums ${
                screen === 'MISTAKE_BOOK' ? 'font-semibold text-[#1F8A5B]' : ''
              }`}
            >
              {pendingMistakeCount > 0 ? `复习错题 (${pendingMistakeCount})` : '复习错题'}
            </button>
            <button
              type="button"
              onClick={() => setSyncOpen(true)}
              className="transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0"
            >
              教材同步
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="rounded-xl bg-[#1F8A5B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#176F48] whitespace-nowrap shrink-0"
            >
              {screen === 'WORLD_MAP' ? '快速冒险' : totalStars > 0 ? '继续冒险' : '开始冒险'}
            </button>
          </div>
        </div>
      </header>

      {/* Compact Mobile Navigation Row for Inner Views */}
      {screen !== 'TITLE' && !isInGameplay && (
        <nav className="flex items-center justify-around border-b border-[#DCE5DA] bg-white px-2 py-2 text-xs font-medium text-[#586B60] md:hidden">
          <button
            type="button"
            onClick={() => {
              setReviewWords([]);
              if (activeUnitId === '__review__') setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
              setScreen('WORLD_MAP');
            }}
            className={`rounded-md px-2 py-1 whitespace-nowrap ${screen === 'WORLD_MAP' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
          >
            地图
          </button>
          <button
            type="button"
            onClick={() => handleOpenCharacter('stats')}
            className={`rounded-md px-2 py-1 whitespace-nowrap ${screen === 'CHARACTER_HUB' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
          >
            角色
          </button>
          <button
            type="button"
            onClick={() => {
              setReviewWords([]);
              if (activeUnitId === '__review__') setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
              setScreen('QUEST_CENTER');
            }}
            className={`rounded-md px-2 py-1 whitespace-nowrap tabular-nums ${screen === 'QUEST_CENTER' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
          >
            {claimableQuests > 0 ? `任务(${claimableQuests})` : '任务'}
          </button>
          <button
            type="button"
            onClick={() => setScreen('MISTAKE_BOOK')}
            className={`rounded-md px-2 py-1 whitespace-nowrap tabular-nums ${screen === 'MISTAKE_BOOK' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
          >
            {pendingMistakeCount > 0 ? `错题(${pendingMistakeCount})` : '错题'}
          </button>
          <button
            type="button"
            onClick={() => setSyncOpen(true)}
            className="rounded-md px-2 py-1 whitespace-nowrap"
          >
            同步
          </button>
        </nav>
      )}

      {/* Main Content */}
      <main>
        {screen === 'TITLE' && (
          <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
            <div className="grid items-stretch gap-8 lg:grid-cols-[1.15fr_0.85fr]">
              {/* Left Focal Hero */}
              <div className="flex flex-col justify-center">
                <p className="text-sm font-medium text-[#1F8A5B]">
                  2024 新版人教版初中英语 · 2D 横版冒险岛式 RPG 扩充版
                </p>
                <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight text-[#1D2E25] text-balance sm:text-5xl">
                  把背单词变成一场<br />语境浮岛横版冒险
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#586B60]">
                  在七大主题浮岛上二段跳、攀绳索、释放四大职业专属技能击破巡逻词怪：打怪爆装备与星力卷轴，四维加点养成转职，接取驻岛 NPC 委托并挑战三阶段世界 Boss。免登录、本地存档支持导出备份。
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setScreen('WORLD_MAP');
                    }}
                    className="flex items-center gap-2 rounded-xl bg-[#1F8A5B] px-7 py-3.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#176F48] whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    <span>进入语境浮岛</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenCharacter('stats')}
                    className="rounded-xl border border-[#D7E2D6] bg-white px-5 py-3.5 text-sm font-semibold text-[#1D2E25] transition-colors hover:bg-[#F8FAF7] whitespace-nowrap shrink-0"
                  >
                    角色转职与装备
                  </button>

                  <button
                    type="button"
                    onClick={() => setScreen('QUEST_CENTER')}
                    className="rounded-xl border border-[#D7E2D6] bg-white px-5 py-3.5 text-sm font-semibold text-[#1D2E25] transition-colors hover:bg-[#F8FAF7] whitespace-nowrap shrink-0"
                  >
                    NPC 委托与勋章
                  </button>
                </div>

                {/* Audio Toggles (separate BGM & SFX) */}
                <div className="mt-6 flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={toggleBgm}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                      progress.audioPrefs.bgmEnabled
                        ? 'border-[#1F8A5B] bg-[#EDF7E8] text-[#176442]'
                        : 'border-[#D7E2D6] bg-white text-[#586B60]'
                    }`}
                  >
                    <Music className="h-3.5 w-3.5" />
                    <span>背景音乐：{progress.audioPrefs.bgmEnabled ? '开' : '关'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleSfx}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                      progress.audioPrefs.sfxEnabled
                        ? 'border-[#1F8A5B] bg-[#EDF7E8] text-[#176442]'
                        : 'border-[#D7E2D6] bg-white text-[#586B60]'
                    }`}
                  >
                    {progress.audioPrefs.sfxEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>交互音效：{progress.audioPrefs.sfxEnabled ? '开' : '关'}</span>
                  </button>
                </div>
              </div>

              {/* Right Live Paper-Doll Adventurer Showcase */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#BCD9E2] bg-gradient-to-b from-[#CBE6EE] via-[#E5F2EC] to-[#EDF7E8] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#355148] tabular-nums">
                  <span className="font-bold text-[#1D2E25]">
                    Lv.{progress.rpg.level} {currentJob.name} · 战力 {derived.combatPower}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-[#D98218] text-[#D98218]" />
                      {totalStars} 星
                    </span>
                    <span className="flex items-center gap-1">
                      <Coins className="h-3.5 w-3.5 text-[#9A6512]" />
                      {progress.coins}
                    </span>
                  </span>
                </div>

                <div className="my-4 flex items-end justify-center gap-4">
                  <HeroPaperDoll rpg={progress.rpg} size={156} className="animate-float-slow" />
                  <div className="pb-2 text-center">
                    <PetAvatar pet={activePet} size={86} />
                    <p className="mt-1 text-xs font-semibold text-[#355148]">
                      灵伴 · {activePet.name}
                    </p>
                  </div>
                </div>

                {/* Live stats & quick jump strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D7E2D6] bg-white/90 px-4 py-2.5 text-xs tabular-nums">
                  <span className="font-medium text-[#4D5F53]">
                    {AVATAR_GENDER_META[progress.rpg.avatarGender ?? 'female'].label} ·{' '}
                    {getAvatarBaseStyleById(progress.rpg.avatarBaseStyle).name}
                    {derived.totalStars > 0 ? ` · 装备 ★${derived.totalStars}` : ''}
                  </span>
                  <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenCharacter('atelier')}
                      className="font-bold text-[#C85A7C] hover:underline"
                    >
                      定制性别与穿搭 →
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenCharacter('equip')}
                      className="font-semibold text-[#1F8A5B] hover:underline"
                    >
                      装备强化 →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Clean full-width curriculum & RPG feature strip below hero */}
            <section className="mt-10 grid gap-4 border-t border-[#D7E2D6] pt-8 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="font-display text-2xl font-extrabold text-[#1D2E25] tabular-nums">
                  2D 横版跳台狩猎
                </p>
                <p className="mt-1 text-sm text-[#586B60]">
                  二段跳、攀绳索与弹跳掉宝，词怪顶着英文词条在多层次平台巡逻。
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#1D2E25] tabular-nums">
                  四大职业 · ★10 星力
                </p>
                <p className="mt-1 text-sm text-[#586B60]">
                  词剑士、语魔导、音弓手、影飞侠一/二转养成，换装实时同步外观。
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#1D2E25] tabular-nums">
                  {CONTINENTS.length} 座岛屿世界 Boss
                </p>
                <p className="mt-1 text-sm text-[#586B60]">
                  躲避红圈预警、击破英语弱点词核打满破防，赢取史诗传说首领装备。
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#1D2E25] tabular-nums">
                  {allUnits.length} 单元 · {allVocabPool.length} 词
                </p>
                <p className="mt-1 text-sm text-[#586B60]">
                  覆盖七上至九上 42 单元全课标内容，配套 NPC 委托与每日悬赏。
                </p>
              </div>
            </section>

            {/* Quick Mobile Sub-Nav */}
            <div className="mt-8 flex flex-wrap gap-2 md:hidden">
              <button
                type="button"
                onClick={() => setScreen('WORLD_MAP')}
                className="rounded-lg border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-medium text-[#1D2E25]"
              >
                世界地图
              </button>
              <button
                type="button"
                onClick={() => handleOpenCharacter('stats')}
                className="rounded-lg border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-medium text-[#1D2E25]"
              >
                角色装备
              </button>
              <button
                type="button"
                onClick={() => setScreen('QUEST_CENTER')}
                className="rounded-lg border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-medium text-[#1D2E25]"
              >
                任务勋章 ({claimableQuests})
              </button>
              <button
                type="button"
                onClick={() => setScreen('MISTAKE_BOOK')}
                className="rounded-lg border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-medium text-[#1D2E25]"
              >
                复习错题 ({pendingMistakeCount})
              </button>
              <button
                type="button"
                onClick={() => setSyncOpen(true)}
                className="rounded-lg border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-medium text-[#1D2E25]"
              >
                教材同步
              </button>
            </div>
          </div>
        )}

        {screen === 'WORLD_MAP' && (
          <WorldMapView
            units={allUnits}
            progress={progress}
            derived={derived}
            activePet={activePet}
            initialContinentId={lastMapContinentId}
            onToggleFreeExplore={() =>
              setProgress((p) => ({ ...p, freeExploreMode: !p.freeExploreMode }))
            }
            onEnterIslandTown={handleEnterIslandTown}
            onEnterJumpQuest={handleEnterJumpQuest}
            onOpenPreview={(unit) => handleOpenUnit(unit, 'UNIT_PREVIEW')}
            onStartMapleHunt={(unit) => {
              setReviewWords([]);
              handleOpenUnit(unit, 'MAPLE_HUNT');
            }}
            onStartBoss={(unit) => handleOpenUnit(unit, 'SHIELD_BOSS')}
            onStartWorldBoss={handleStartWorldBoss}
            onStartPartyQuest={handleStartPartyQuest}
            onOpenAtelier={() => handleOpenCharacter('atelier')}
            onOpenTreehouse={handleOpenTreehouse}
            onOpenCharacter={() => handleOpenCharacter('stats')}
            onOpenQuests={() => setScreen('QUEST_CENTER')}
          />
        )}

        {screen === 'ISLAND_TOWN' && (
          <IslandTownView
            continent={activeTownContinent}
            units={activeTownUnits}
            unitStars={progress.unitStars}
            activePet={activePet}
            rpg={progress.rpg}
            derived={derived}
            coins={progress.coins}
            paused={syncOpen || feedbackOpen}
            onEnterHunt={(unitId) => {
              const target = allUnits.find((u) => u.id === unitId) ?? activeTownUnits[0] ?? allUnits[0];
              if (target) {
                setReviewWords([]);
                handleOpenUnit(target, 'MAPLE_HUNT');
              }
            }}
            onEnterPreview={(unitId) => {
              const target = allUnits.find((u) => u.id === unitId) ?? activeTownUnits[0] ?? allUnits[0];
              if (target) {
                handleOpenUnit(target, 'UNIT_PREVIEW');
              }
            }}
            onEnterJumpQuest={() => handleEnterJumpQuest(activeTownContinent)}
            onEnterWorldBoss={() => handleStartWorldBoss(activeTownContinent)}
            onEnterPartyQuest={handleStartPartyQuest}
            onOpenTreehouse={handleOpenTreehouse}
            onOpenCharacterHub={(tab) => handleOpenCharacter(tab ?? 'stats')}
            onOpenQuestCenter={() => setScreen('QUEST_CENTER')}
            onAcceptQuest={handleAcceptQuest}
            onClaimQuest={(questId) => {
              const q = MAIN_QUESTS.find((item) => item.id === questId);
              if (q) handleClaimMainQuest(q);
            }}
            onBackToMap={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'PARTY_QUEST' && (
          <PartyQuestView
            rpg={progress.rpg}
            derived={derived}
            allUnits={allUnits}
            speechRate={progress.audioPrefs.speechRate}
            onWrong={handleWrongWord}
            onPronunciationEval={(res) => handlePronunciationResult(res, false, true)}
            onComplete={handlePartyQuestComplete}
            onBack={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'TREEHOUSE' && (
          <TreehouseView
            rpg={progress.rpg}
            coins={progress.coins}
            activePet={activePet}
            speechRate={progress.audioPrefs.speechRate}
            onBack={() => setScreen('WORLD_MAP')}
            onCraftFurniture={handleCraftTreehouseFurniture}
            onCraftTheme={handleCraftTreehouseTheme}
            onPlaceFurniture={handlePlaceTreehouseFurniture}
            onSetTheme={handleSetTreehouseTheme}
            onToggleBestiaryDisplay={handleToggleBestiaryDisplay}
            onCompleteTeaChat={handleCompleteTeaChat}
            onClaimAffinityMilestone={handleClaimAffinityMilestone}
          />
        )}

        {screen === 'JUMP_QUEST' && (
          <JumpQuestView
            continent={activeTownContinent}
            wordPool={activeTownWordPool}
            allPool={allVocabPool}
            activePet={activePet}
            rpg={progress.rpg}
            derived={derived}
            speechRate={progress.audioPrefs.speechRate}
            paused={syncOpen || feedbackOpen}
            onWrong={handleWrongWord}
            onComplete={handleJumpQuestComplete}
            onExit={() => setScreen('ISLAND_TOWN')}
          />
        )}

        {screen === 'UNIT_PREVIEW' && (
          <UnitPreviewView
            unit={activeUnit}
            continent={activeContinent}
            progress={progress}
            speechRate={progress.audioPrefs.speechRate}
            isLocked={
              !progress.freeExploreMode &&
              activeUnit.source !== 'github' &&
              totalStars < activeContinent.requiredStars
            }
            starsNeeded={Math.max(0, activeContinent.requiredStars - totalStars)}
            onChangeSpeechRate={setSpeechRate}
            onBack={() => setScreen('WORLD_MAP')}
            onStartMapleWave={(waveIdx) => {
              setReviewWords([]);
              setActiveWaveIdx(waveIdx);
              setScreen('MAPLE_HUNT');
            }}
            onStartArenaWave={(waveIdx) => {
              setReviewWords([]);
              setActiveWaveIdx(waveIdx);
              setScreen('ARENA');
            }}
            onStartBoss={() => setScreen('SHIELD_BOSS')}
            onStartGrammar={() => setScreen('GRAMMAR_QUIZ')}
            onStartReading={() => setScreen('READING_QUEST')}
            onStartPhonics={() => setScreen('PHONICS_QUIZ')}
            onSpeakingReward={(res) => handlePronunciationResult(res, true)}
          />
        )}

        {screen === 'MAPLE_HUNT' && (
          <MapleHuntView
            unitTitle={isReviewMode ? '错题横版狩猎' : activeUnit.title}
            unitCode={
              isReviewMode
                ? '错题本'
                : activeWaves.length > 1
                ? `${activeUnit.code} · ${activeWave?.label ?? '第 1 组'}`
                : activeUnit.code
            }
            continent={activeContinent}
            words={isReviewMode ? reviewWords : activeWave?.words ?? activeUnit.words}
            allPool={allVocabPool}
            activePet={activePet}
            rpg={progress.rpg}
            derived={derived}
            speechRate={progress.audioPrefs.speechRate}
            mode={isReviewMode ? 'review' : 'maple_hunt'}
            paused={syncOpen || feedbackOpen}
            onUseConsumable={handleUseConsumable}
            onWrong={handleWrongWord}
            onReviewCorrect={isReviewMode ? handleReviewCorrect : undefined}
            onPronunciationResult={(res) => handlePronunciationResult(res, false)}
            onComplete={handleMapleHuntComplete}
            onExit={() => {
              setReviewWords([]);
              if (isReviewMode) {
                setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
                setScreen('MISTAKE_BOOK');
              } else {
                setScreen('WORLD_MAP');
              }
            }}
          />
        )}

        {screen === 'WORLD_BOSS' && (
          <WorldBossView
            boss={activeWorldBoss}
            continent={activeBossContinent}
            wordPool={activeBossWordPool}
            allPool={allVocabPool}
            activePet={activePet}
            rpg={progress.rpg}
            derived={derived}
            speechRate={progress.audioPrefs.speechRate}
            paused={syncOpen || feedbackOpen}
            onUseConsumable={handleUseConsumable}
            onWrong={handleWrongWord}
            onPronunciationResult={(res) => handlePronunciationResult(res, false)}
            onComplete={handleWorldBossComplete}
            onExit={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'CHARACTER_HUB' && (
          <CharacterHubView
            progress={progress}
            derived={derived}
            activePet={activePet}
            initialTab={charHubInitialTab}
            onAllocateStat={handleAllocateStat}
            onAutoAllocateStats={handleAutoAllocateStats}
            onResetStats={handleResetStats}
            onAdvanceJob={handleAdvanceJob}
            onUpgradeSkill={handleUpgradeSkill}
            onEquipItem={handleEquipItem}
            onDisassembleItem={handleDisassembleItem}
            onStarForce={handleStarForce}
            onRerollPotential={handleRerollPotential}
            onBuyShopItem={handleBuyShopItem}
            onSelectPet={handleSelectPet}
            onUnlockPet={handleUnlockPet}
            onCraftCosmetic={handleCraftCosmetic}
            onEquipCosmetic={handleEquipCosmetic}
            onChangeHairColor={handleChangeHairColor}
            onSelectAvatarStyle={handleSelectAvatarStyle}
            onChangeOutfitLookMode={handleChangeOutfitLookMode}
            onToggleHideBattleHat={handleToggleHideBattleHat}
            onOpenPartyQuest={handleStartPartyQuest}
          />
        )}

        {screen === 'QUEST_CENTER' && (
          <QuestCenterView
            progress={progress}
            onAcceptQuest={handleAcceptQuest}
            onClaimMainQuest={handleClaimMainQuest}
            onClaimDailyBounty={handleClaimDailyBounty}
            onEquipMedal={handleEquipMedal}
            onGoToMap={() => setScreen('WORLD_MAP')}
            onStartPartyQuest={handleStartPartyQuest}
            onOpenAtelier={() => handleOpenCharacter('atelier')}
            onOpenTreehouse={handleOpenTreehouse}
          />
        )}

        {screen === 'ARENA' && (
          <ArenaGameView
            unitTitle={isReviewMode ? '错题复习专场' : activeUnit.title}
            unitCode={
              isReviewMode
                ? '错题本'
                : activeWaves.length > 1
                ? `${activeUnit.code} · ${activeWave?.label ?? '第 1 组'}`
                : activeUnit.code
            }
            continent={activeContinent}
            words={isReviewMode ? reviewWords : activeWave?.words ?? activeUnit.words}
            allPool={allVocabPool}
            activePet={activePet}
            speechRate={progress.audioPrefs.speechRate}
            mode={isReviewMode ? 'review' : 'arena'}
            paused={syncOpen || feedbackOpen}
            onWrong={handleWrongWord}
            onReviewCorrect={isReviewMode ? handleReviewCorrect : undefined}
            onComplete={handleArenaComplete}
            onExit={() => {
              setReviewWords([]);
              if (isReviewMode) {
                setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
                setScreen('MISTAKE_BOOK');
              } else {
                setScreen('UNIT_PREVIEW');
              }
            }}
          />
        )}

        {screen === 'GRAMMAR_QUIZ' && (
          <GrammarQuizView
            unit={activeUnit}
            continent={activeContinent}
            activePet={activePet}
            speechRate={progress.audioPrefs.speechRate}
            onComplete={handleGrammarComplete}
            onExit={() => setScreen('UNIT_PREVIEW')}
          />
        )}

        {screen === 'READING_QUEST' && (
          <ReadingQuestView
            unit={activeUnit}
            continent={activeContinent}
            activePet={activePet}
            speechRate={progress.audioPrefs.speechRate}
            onComplete={handleReadingComplete}
            onExit={() => setScreen('UNIT_PREVIEW')}
          />
        )}

        {screen === 'PHONICS_QUIZ' && (
          <PhonicsQuizView
            unit={activeUnit}
            continent={activeContinent}
            activePet={activePet}
            speechRate={progress.audioPrefs.speechRate}
            onComplete={handlePhonicsComplete}
            onExit={() => setScreen('UNIT_PREVIEW')}
          />
        )}

        {screen === 'SHIELD_BOSS' && (
          <ShieldBossView
            unit={activeUnit}
            continent={activeContinent}
            allPool={allVocabPool}
            activePet={activePet}
            speechRate={progress.audioPrefs.speechRate}
            paused={syncOpen || feedbackOpen}
            onWrong={handleWrongWord}
            onComplete={handleBossComplete}
            onExit={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'TREASURE_WIN' && reward && (
          <TreasureWinView
            reward={reward}
            activePet={activePet}
            onBackToMap={() => {
              setReviewWords([]);
              if (reward.mode === 'review') {
                setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
                setScreen('MISTAKE_BOOK');
                return;
              }
              if (
                reward.mode === 'reading' ||
                reward.mode === 'phonics' ||
                reward.mode === 'grammar'
              ) {
                setScreen('UNIT_PREVIEW');
                return;
              }
              if (activeUnitId === '__review__') {
                setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
              }
              setScreen('WORLD_MAP');
            }}
            onEnterBoss={() => setScreen('SHIELD_BOSS')}
            onOpenCharacter={() =>
              handleOpenCharacter(
                (reward.loot?.equipmentTemplates.length ?? 0) > 0 ||
                  (reward.loot?.potentialCubes ?? 0) > 0
                  ? 'equip'
                  : (reward.loot?.monsterCards?.length ?? 0) > 0
                  ? 'bestiary'
                  : 'stats'
              )
            }
            onOpenAtelier={() => handleOpenCharacter('atelier')}
            onOpenQuests={() => setScreen('QUEST_CENTER')}
          />
        )}

        {screen === 'PET_HUB' && (
          <PetHubView
            progress={progress}
            onSelectPet={handleSelectPet}
            onUnlockPet={handleUnlockPet}
          />
        )}

        {screen === 'MISTAKE_BOOK' && (
          <MistakeBookView
            mistakes={progress.mistakes}
            speechRate={progress.audioPrefs.speechRate}
            onStartReview={(words) => {
              if (words.length === 0) return;
              setReviewWords(words);
              setActiveUnitId('__review__');
              setScreen('MAPLE_HUNT');
            }}
            onRemoveMistake={handleRemoveMistake}
            onGoToMap={() => setScreen('WORLD_MAP')}
          />
        )}
      </main>

      {/* Compact mid-game feedback trigger during active play */}
      {isInGameplay && (
        <button
          type="button"
          onClick={() => setFeedbackOpen(true)}
          className="fixed right-3 bottom-3 z-20 flex items-center gap-1 rounded-xl border border-[#D7E2D6] bg-white/95 px-3 py-2 text-xs font-medium text-[#586B60] shadow-xs transition-colors hover:border-[#1F8A5B] hover:text-[#1D2E25]"
        >
          <MessageSquareWarning className="h-3.5 w-3.5" />
          <span>反馈</span>
        </button>
      )}

      {/* Quiet Footer */}
      {!isInGameplay && (
        <footer className="mt-10 border-t border-[#DCE5DA] py-6">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 text-xs text-[#586B60] sm:px-6">
            <span>语境浮岛 · 英语冒险（非官方同步练习 · 本地存档 · 免注册）</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={toggleBgm}
                className="hover:text-[#1D2E25]"
              >
                音乐：{progress.audioPrefs.bgmEnabled ? '开' : '关'}
              </button>
              <button
                type="button"
                onClick={toggleSfx}
                className="hover:text-[#1D2E25]"
              >
                音效：{progress.audioPrefs.sfxEnabled ? '开' : '关'}
              </button>
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="flex items-center gap-1 hover:text-[#1D2E25]"
              >
                <MessageSquareWarning className="h-3.5 w-3.5" />
                <span>反馈问题</span>
              </button>
              <button
                type="button"
                onClick={() => setSyncOpen(true)}
                className="flex items-center gap-1 hover:text-[#1D2E25]"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>教材来源与备份</span>
              </button>
            </div>
          </div>
        </footer>
      )}

      <GitHubSyncModal
        open={syncOpen}
        progress={progress}
        onClose={() => setSyncOpen(false)}
        onImportUnits={handleImportUnits}
        onRestoreProgress={handleRestoreProgress}
        onClearCustomUnits={handleClearCustomUnits}
      />

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
      />
    </div>
  );
}
