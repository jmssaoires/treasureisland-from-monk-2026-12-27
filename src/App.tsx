import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Cloud,
  Coins,
  LogIn,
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
  BonusFlipRewardKind,
  CompanionPet,
  ConsumableKey,
  ContinentTheme,
  CosmeticSlot,
  CosmeticVisualId,
  FashionShowEntry,
  GameScreen,
  JobId,
  LootDropSummary,
  MistakeRecord,
  MysteryEggTier,
  OutfitLookMode,
  PartnerId,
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
  WeatherId,
} from './types';
import { AVATAR_GENDER_META, getAvatarBaseStyleById } from './data/partyAtelierData';
import { getPetStageForXp } from './data/depthSystemsData';
import {
  COMPANION_PETS,
  CONTINENTS,
  getAllUnits,
  getContinentById,
  getPetById,
} from './data';
import {
  getEquipmentTemplate,
  getLocalDateString,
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
  applyAlchemyRunComplete,
  applyCafeShiftComplete,
  applyFashionShowResult,
  applyMistPurified,
  applyQuestEvent,
  applyStarTowerRun,
  applyTeaChatCompletion,
  attemptStarForce,
  autoAllocateRecommendedStats,
  buyDailyMysteryShopOffer,
  claimAlchemyMilestone,
  claimBonusFlipReward,
  claimDailyCheckIn,
  claimPartnerAffinityMilestone,
  claimPetPatrolReward,
  claimPreviewSupplyBiscuit,
  claimPurificationMilestone,
  claimTowerMilestone,
  claimWeatherWonder,
  completePartnerStoryChapter,
  computeDerivedStats,
  countClaimableQuests,
  craftCosmeticItem,
  craftTreehouseFurniture,
  craftTreehouseTheme,
  createOwnedEquipment,
  equipStarChartCard,
  evaluateAutoMedals,
  feedPetBiscuit,
  getActiveWeatherId,
  getQuestStatus,
  grantExpToRpg,
  hatchMysteryEgg,
  markDailyShieldComplete,
  mergeLootIntoRpg,
  placeTreehouseFurniture,
  recordStudyActivity,
  refreshDailyBountiesIfNeeded,
  rerollEquipmentPotentials,
  resetAllocatedStats,
  setTreehouseTheme,
  shiftIslandWeather,
  spinDailyLuckyWheel,
  startPetPatrol,
  toggleTreehouseBestiaryDisplay,
  unlockCafeDish,
  upgradeSkill,
  useMakeupCardForYesterday,
} from './utils/rpgEngine';
import {
  getDueMistakeRecords,
  loadProgress,
  mergeCustomUnits,
  recordMistake,
  recordReviewCorrect,
  saveProgress,
} from './utils/storage';
import { audioEngine, stopSpeaking } from './utils/audio';
import { PetAvatar } from './components/PetAvatar';
import { HeroPaperDoll } from './components/HeroPaperDoll';
import { ScenicBackdropImage } from './components/GameItemIcon';
import { ILLUSTRATED_ASSETS } from './data/illustratedAssets';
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
  type TreehouseTab,
} from './components/TreehouseView';
import type { CafeShiftCompletePayload } from './components/TreehouseCafePanel';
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
import { FashionShowView } from './components/FashionShowView';
import { StarTowerView } from './components/StarTowerView';
import { AffixAlchemyView } from './components/AffixAlchemyView';
import { IslandPlazaView } from './components/IslandPlazaView';
import { LearningReportView } from './components/LearningReportView';
import { ZhongkaoCampView } from './components/ZhongkaoCampView';
import { NewPlayerGuideModal } from './components/NewPlayerGuideModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GitHubSyncModal } from './components/GitHubSyncModal';
import { FeedbackModal } from './components/FeedbackModal';
import { DailyLuckyWheelModal } from './components/DailyLuckyWheelModal';
import { AdventurerCardModal } from './components/AdventurerCardModal';
import { AccountModal, type CloudConflictState } from './components/AccountModal';
import { auth, FIREBASE_CONFIG_META, isQuotaExceededError } from './firebase';
import {
  computeProgressFingerprint,
  computeProgressRichness,
  loadCloudProfileAndSave,
  sanitizeDisplayName,
  saveCloudProgressAtomic,
  signInWithGooglePopup,
  signOutGoogleAccount,
  updateCloudDisplayName,
} from './utils/cloudSync';
import { buildWordWaves, getWaveKey } from './utils/curriculum';
import { getFeatureUnlockState } from './utils/featureUnlocks';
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

  const commitProgress = useCallback((next: PlayerProgress) => {
    progressRef.current = next;
    setProgress(next);
  }, []);

  const [screen, setScreen] = useState<GameScreen>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') === '1' ? 'WORLD_MAP' : 'TITLE';
    } catch {
      return 'TITLE';
    }
  });

  useEffect(() => {
    stopSpeaking();
    if (screen !== 'MAPLE_HUNT') {
      setStarterWarmupActive(false);
    }
  }, [screen]);
  const [activeUnitId, setActiveUnitId] = useState<string>('g7a-s1');
  const [activeWaveIdx, setActiveWaveIdx] = useState<number>(0);
  const [activeBossContinentId, setActiveBossContinentId] = useState<string>('meadow');
  const [activeTownContinentId, setActiveTownContinentId] = useState<string>('meadow');
  const [lastMapContinentId, setLastMapContinentId] = useState<string>('meadow');
  const [charHubInitialTab, setCharHubInitialTab] = useState<CharacterHubTab>('stats');
  const [treehouseInitialTab, setTreehouseInitialTab] = useState<TreehouseTab>('tea');
  const shieldReviewActiveRef = useRef(false);
  const [starterWarmupActive, setStarterWarmupActive] = useState(false);
  const starterWarmupRef = useRef(false);
  starterWarmupRef.current = starterWarmupActive;
  const [reviewWords, setReviewWords] = useState<VocabEntry[]>([]);
  const [reward, setReward] = useState<RewardSummary | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  // Firebase Auth & Cloud Save state
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [cloudDisplayName, setCloudDisplayName] = useState('浮岛冒险家');
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const [lastSyncedAtMs, setLastSyncedAtMs] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudConflict, setCloudConflict] = useState<CloudConflictState | null>(null);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [luckyWheelOpen, setLuckyWheelOpen] = useState(false);
  const [adventurerCardOpen, setAdventurerCardOpen] = useState(false);
  const [heroPetWobble, setHeroPetWobble] = useState(false);
  const [heroPetPopMsg, setHeroPetPopMsg] = useState<string | null>(null);
  const heroPetTapRef = useRef(0);

  const cloudDisplayNameRef = useRef(cloudDisplayName);
  cloudDisplayNameRef.current = cloudDisplayName;
  const hasCloudProfileRef = useRef(false);
  const hasCloudSaveRef = useRef(false);
  const lastSyncedFingerprintRef = useRef<string | null>(null);
  const syncInFlightRef = useRef(false);
  const authSessionSeqRef = useRef(0);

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
  const activePetStage = useMemo(
    () => getPetStageForXp(progress.rpg.petGrowth?.[activePet.id]?.xp ?? 0),
    [activePet.id, progress.rpg.petGrowth]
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

  // Persist progress locally whenever it changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Sync per-continent dynamic BGM melody theme based on active scene
  useEffect(() => {
    if (screen === 'WORLD_BOSS') {
      audioEngine.setContinentTheme(activeBossContinent.id);
    } else if (screen === 'ISLAND_TOWN' || screen === 'JUMP_QUEST') {
      audioEngine.setContinentTheme(activeTownContinent.id);
    } else if (screen === 'STAR_TOWER' || screen === 'ISLAND_PLAZA') {
      audioEngine.setContinentTheme('cloud-citadel');
    } else if (
      screen === 'MAPLE_HUNT' ||
      screen === 'ARENA' ||
      screen === 'UNIT_PREVIEW' ||
      screen === 'SHIELD_BOSS' ||
      screen === 'GRAMMAR_QUIZ' ||
      screen === 'READING_QUEST' ||
      screen === 'PHONICS_QUIZ'
    ) {
      audioEngine.setContinentTheme(activeContinent.id);
    } else {
      audioEngine.setContinentTheme(lastMapContinentId);
    }
  }, [
    screen,
    activeBossContinent.id,
    activeTownContinent.id,
    activeContinent.id,
    lastMapContinentId,
  ]);

  const formatCloudError = useCallback((err: unknown): string => {
    if (isQuotaExceededError(err)) {
      return `今日免费云端读写额度已用完（太平洋时间午夜重置），你的本机进度已安全保存；如需更高额度，可在 Firebase 控制台（项目 ${FIREBASE_CONFIG_META.projectId}）升级方案。`;
    }
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-blocked') {
      return '浏览器拦截了 Google 登录弹窗，请允许本页面弹窗后重试。';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return '已取消 Google 登录，你仍可以访客身份继续在本地游玩。';
    }
    if (code === 'auth/network-request-failed') {
      return '网络连接不稳定，暂时无法连接云端存档服务，本机存档已保留。';
    }
    return err instanceof Error && err.message
      ? err.message
      : '云端同步遇到临时波动，本机进度已安全保存，请稍后重试。';
  }, []);

  // Subscribe to Firebase Auth & hydrate cloud save on sign-in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const seq = ++authSessionSeqRef.current;

      if (!user) {
        setAuthUser(null);
        setAuthReady(true);
        setCloudHydrated(false);
        setCloudConflict(null);
        setCloudSyncStatus('idle');
        setCloudError(null);
        setLastSyncedAtMs(null);
        setCloudDisplayName('浮岛冒险家');
        hasCloudProfileRef.current = false;
        hasCloudSaveRef.current = false;
        lastSyncedFingerprintRef.current = null;
        return;
      }

      setAuthUser(user);
      setAuthReady(true);
      setCloudError(null);

      if (!user.emailVerified) {
        setCloudHydrated(false);
        setCloudSyncStatus('error');
        setCloudError('当前 Google 账号邮箱尚未完成验证，暂无法启用云端同步。');
        return;
      }

      const fallbackName = sanitizeDisplayName(user.displayName, '浮岛冒险家');
      setCloudDisplayName(fallbackName);
      setCloudSyncStatus('syncing');

      try {
        const loaded = await loadCloudProfileAndSave(user.uid);
        if (seq !== authSessionSeqRef.current) return;

        hasCloudProfileRef.current = loaded.hasProfile;
        hasCloudSaveRef.current = loaded.hasSave;

        const effectiveName = loaded.profile?.displayName ?? fallbackName;
        setCloudDisplayName(effectiveName);

        if (!loaded.hasSave || !loaded.cloudProgress) {
          const currentLocal = progressRef.current;
          const saved = await saveCloudProgressAtomic({
            uid: user.uid,
            displayName: effectiveName,
            progress: currentLocal,
            hasExistingProfile: loaded.hasProfile,
            hasExistingSave: false,
          });
          if (seq !== authSessionSeqRef.current) return;

          hasCloudProfileRef.current = true;
          hasCloudSaveRef.current = true;
          lastSyncedFingerprintRef.current = computeProgressFingerprint(currentLocal);
          setLastSyncedAtMs(saved.savedAtMs);
          setCloudSyncStatus('saved');
          setCloudConflict(null);
          setCloudHydrated(true);
          return;
        }

        const localNow = progressRef.current;
        const cloudFp = computeProgressFingerprint(loaded.cloudProgress);
        const localFp = computeProgressFingerprint(localNow);

        if (cloudFp === localFp) {
          lastSyncedFingerprintRef.current = cloudFp;
          setLastSyncedAtMs(loaded.saveUpdatedAtMs ?? Date.now());
          setCloudSyncStatus('saved');
          setCloudConflict(null);
          setCloudHydrated(true);
          return;
        }

        const localRichness = computeProgressRichness(localNow);
        if (localRichness <= 10) {
          const merged: PlayerProgress = {
            ...loaded.cloudProgress,
            customUnits: localNow.customUnits,
            rpg: refreshDailyBountiesIfNeeded(loaded.cloudProgress.rpg),
          };
          commitProgress(merged);
          lastSyncedFingerprintRef.current = computeProgressFingerprint(merged);
          setLastSyncedAtMs(loaded.saveUpdatedAtMs ?? Date.now());
          setCloudSyncStatus('saved');
          setCloudConflict(null);
          setCloudHydrated(true);
          return;
        }

        // Both local and cloud have meaningful differing progress: let the user decide safely
        setCloudConflict({
          cloudProgress: loaded.cloudProgress,
          cloudProfile: loaded.profile ?? {
            uid: user.uid,
            displayName: effectiveName,
            avatarGender: loaded.cloudProgress.rpg.avatarGender,
            avatarBaseStyleId: loaded.cloudProgress.rpg.avatarBaseStyle,
            level: loaded.cloudProgress.rpg.level,
            coins: loaded.cloudProgress.coins,
            totalStars: Object.values(loaded.cloudProgress.unitStars ?? {}).reduce(
              (sum, s) => sum + (Number.isFinite(s) ? s : 0),
              0
            ),
            updatedAtMs: loaded.saveUpdatedAtMs,
          },
          cloudUpdatedAtMs: loaded.saveUpdatedAtMs,
          cloudDeviceLabel: loaded.deviceLabel,
        });
        setCloudSyncStatus('idle');
        setCloudHydrated(false);
        setAccountOpen(true);
      } catch (err) {
        if (seq !== authSessionSeqRef.current) return;
        setCloudSyncStatus('error');
        setCloudError(formatCloudError(err));
      }
    });

    return () => {
      unsubscribe();
    };
  }, [commitProgress, formatCloudError]);

  // Debounced auto-sync (2.5s) to Firestore whenever progress changes meaningfully
  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified || !cloudHydrated || cloudConflict) {
      return;
    }

    const nextFp = computeProgressFingerprint(progress);
    if (nextFp === lastSyncedFingerprintRef.current) {
      return;
    }

    const timer = window.setTimeout(async () => {
      if (syncInFlightRef.current) return;
      const latestProgress = progressRef.current;
      const latestFp = computeProgressFingerprint(latestProgress);
      if (latestFp === lastSyncedFingerprintRef.current) return;

      syncInFlightRef.current = true;
      setCloudSyncStatus('syncing');
      try {
        const res = await saveCloudProgressAtomic({
          uid: authUser.uid,
          displayName: cloudDisplayNameRef.current,
          progress: latestProgress,
          hasExistingProfile: hasCloudProfileRef.current,
          hasExistingSave: hasCloudSaveRef.current,
        });
        hasCloudProfileRef.current = true;
        hasCloudSaveRef.current = true;
        lastSyncedFingerprintRef.current = latestFp;
        setLastSyncedAtMs(res.savedAtMs);
        setCloudSyncStatus('saved');
        setCloudError(null);
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudError(formatCloudError(err));
      } finally {
        syncInFlightRef.current = false;
      }
    }, 2500);

    return () => {
      window.clearTimeout(timer);
    };
  }, [authReady, authUser, cloudConflict, cloudHydrated, formatCloudError, progress]);

  const handleSignInGoogle = useCallback(async () => {
    setCloudError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setCloudError(formatCloudError(err));
    }
  }, [formatCloudError]);

  const handleSignOutAccount = useCallback(async () => {
    setCloudError(null);
    try {
      if (
        authUser &&
        authUser.emailVerified &&
        cloudHydrated &&
        !cloudConflict &&
        !syncInFlightRef.current
      ) {
        const latestProgress = progressRef.current;
        const latestFp = computeProgressFingerprint(latestProgress);
        if (latestFp !== lastSyncedFingerprintRef.current) {
          await saveCloudProgressAtomic({
            uid: authUser.uid,
            displayName: cloudDisplayNameRef.current,
            progress: latestProgress,
            hasExistingProfile: hasCloudProfileRef.current,
            hasExistingSave: hasCloudSaveRef.current,
          }).catch(() => {});
        }
      }
      await signOutGoogleAccount();
    } catch (err) {
      setCloudError(formatCloudError(err));
    }
  }, [authUser, cloudConflict, cloudHydrated, formatCloudError]);

  const handleSaveDisplayName = useCallback(
    async (nextName: string) => {
      if (!authUser || !authUser.emailVerified) return;
      setCloudError(null);
      try {
        if (hasCloudProfileRef.current) {
          const savedName = await updateCloudDisplayName(authUser.uid, nextName);
          setCloudDisplayName(savedName);
        } else {
          const res = await saveCloudProgressAtomic({
            uid: authUser.uid,
            displayName: nextName,
            progress: progressRef.current,
            hasExistingProfile: false,
            hasExistingSave: hasCloudSaveRef.current,
          });
          hasCloudProfileRef.current = true;
          hasCloudSaveRef.current = true;
          lastSyncedFingerprintRef.current = computeProgressFingerprint(progressRef.current);
          setCloudDisplayName(res.profile.displayName);
          setLastSyncedAtMs(res.savedAtMs);
          setCloudSyncStatus('saved');
        }
      } catch (err) {
        setCloudError(formatCloudError(err));
        throw err;
      }
    },
    [authUser, formatCloudError]
  );

  const handleSyncCloudNow = useCallback(async () => {
    if (!authUser || !authUser.emailVerified) return;
    setCloudError(null);
    setCloudSyncStatus('syncing');
    syncInFlightRef.current = true;
    try {
      const latestProgress = progressRef.current;
      const res = await saveCloudProgressAtomic({
        uid: authUser.uid,
        displayName: cloudDisplayNameRef.current,
        progress: latestProgress,
        hasExistingProfile: hasCloudProfileRef.current,
        hasExistingSave: hasCloudSaveRef.current,
      });
      hasCloudProfileRef.current = true;
      hasCloudSaveRef.current = true;
      lastSyncedFingerprintRef.current = computeProgressFingerprint(latestProgress);
      setLastSyncedAtMs(res.savedAtMs);
      setCloudSyncStatus('saved');
      setCloudHydrated(true);
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudError(formatCloudError(err));
      throw err;
    } finally {
      syncInFlightRef.current = false;
    }
  }, [authUser, formatCloudError]);

  const handlePullFromCloud = useCallback(async () => {
    if (!authUser || !authUser.emailVerified) return;
    setCloudError(null);
    setCloudSyncStatus('syncing');
    try {
      const loaded = await loadCloudProfileAndSave(authUser.uid);
      hasCloudProfileRef.current = loaded.hasProfile;
      hasCloudSaveRef.current = loaded.hasSave;
      if (loaded.profile) {
        setCloudDisplayName(loaded.profile.displayName);
      }
      if (loaded.hasSave && loaded.cloudProgress) {
        const merged: PlayerProgress = {
          ...loaded.cloudProgress,
          customUnits: progressRef.current.customUnits,
          rpg: refreshDailyBountiesIfNeeded(loaded.cloudProgress.rpg),
        };
        commitProgress(merged);
        lastSyncedFingerprintRef.current = computeProgressFingerprint(merged);
        setLastSyncedAtMs(loaded.saveUpdatedAtMs ?? Date.now());
        setCloudSyncStatus('saved');
        setCloudHydrated(true);
      } else {
        setCloudSyncStatus('idle');
        setCloudError('云端暂无已保存记录，请点击「立即同步到云端」创建云端存档。');
      }
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudError(formatCloudError(err));
      throw err;
    }
  }, [authUser, commitProgress, formatCloudError]);

  const handleResolveConflictUseCloud = useCallback(() => {
    if (!cloudConflict) return;
    const merged: PlayerProgress = {
      ...cloudConflict.cloudProgress,
      customUnits: progressRef.current.customUnits,
      rpg: refreshDailyBountiesIfNeeded(cloudConflict.cloudProgress.rpg),
    };
    commitProgress(merged);
    lastSyncedFingerprintRef.current = computeProgressFingerprint(merged);
    setLastSyncedAtMs(cloudConflict.cloudUpdatedAtMs ?? Date.now());
    setCloudConflict(null);
    setCloudHydrated(true);
    setCloudSyncStatus('saved');
    setCloudError(null);
  }, [cloudConflict, commitProgress]);

  const handleResolveConflictUseLocal = useCallback(async () => {
    if (!authUser || !authUser.emailVerified) return;
    setCloudError(null);
    setCloudSyncStatus('syncing');
    syncInFlightRef.current = true;
    try {
      const latestProgress = progressRef.current;
      const res = await saveCloudProgressAtomic({
        uid: authUser.uid,
        displayName: cloudDisplayNameRef.current,
        progress: latestProgress,
        hasExistingProfile: hasCloudProfileRef.current,
        hasExistingSave: hasCloudSaveRef.current,
      });
      hasCloudProfileRef.current = true;
      hasCloudSaveRef.current = true;
      lastSyncedFingerprintRef.current = computeProgressFingerprint(latestProgress);
      setLastSyncedAtMs(res.savedAtMs);
      setCloudConflict(null);
      setCloudHydrated(true);
      setCloudSyncStatus('saved');
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudError(formatCloudError(err));
      throw err;
    } finally {
      syncInFlightRef.current = false;
    }
  }, [authUser, formatCloudError]);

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
        : screen === 'FASHION_SHOW'
        ? '浮岛主题穿搭秀'
        : screen === 'STAR_TOWER'
        ? '无尽星光爬塔'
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
      const wasMastered = Boolean(p.mistakes[word.id]?.mastered);
      const nextMistakes = recordReviewCorrect(p.mistakes, word.id);
      const nowMastered = Boolean(nextMistakes[word.id]?.mastered);
      let nextRpg =
        !wasMastered && nowMastered
          ? applyMistPurified(p.rpg, 1)
          : applyQuestEvent(p.rpg, 'mistake_review', 1);
      nextRpg = recordStudyActivity(nextRpg, { reviews: 1 });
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
        nextRpg = recordStudyActivity(nextRpg, { speaking: 1 });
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
      feverCoinsEarned?: number;
      goldenMimicsCaught?: number;
      loot: LootDropSummary;
      usedExpCharm: boolean;
      mode: 'maple_hunt' | 'review';
    }) => {
      const cur = progressRef.current;
      const isReview = res.mode === 'review';
      const prevStars = isReview ? 0 : cur.unitStars[activeUnit.id] ?? 0;
      const newBest = !isReview && res.starsEarned > prevStars;
      const waveKey = getWaveKey(activeUnit.id, safeWaveIdx);

      // Pillar 4: Revenge Bounty Hunts grant 2x double coins + 1 guaranteed Pet Biscuit!
      const revengeDoubleCoins = isReview ? res.coinsEarned : 0;
      const effectiveLoot: LootDropSummary = isReview
        ? { ...res.loot, petBiscuits: (res.loot.petBiscuits ?? 0) + 1 }
        : res.loot;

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
      nextRpg = mergeLootIntoRpg(nextRpg, effectiveLoot);
      nextRpg = applyQuestEvent(nextRpg, 'monster_kill', res.correctKills);
      if (res.maxCombo > 0) {
        nextRpg = applyQuestEvent(nextRpg, 'combo_reach', res.maxCombo, true);
      }
      if (!isReview) {
        nextRpg = applyQuestEvent(nextRpg, 'unit_clear', 1);
      }
      nextRpg = recordStudyActivity(
        nextRpg,
        isReview ? { reviews: Math.max(1, res.correctKills) } : { words: Math.max(1, res.correctKills) }
      );
      const levelBefore = cur.rpg.level;
      let shieldBonusCoins = 0;
      let shieldBonusExp = 0;
      if (isReview && shieldReviewActiveRef.current) {
        const shieldRes = markDailyShieldComplete(nextRpg);
        nextRpg = shieldRes.rpg;
        shieldBonusCoins = shieldRes.rewardCoins;
        shieldBonusExp = shieldRes.rewardExp;
        shieldReviewActiveRef.current = false;
      }
      const expBonus =
        !isReview && starterWarmupRef.current ? Math.max(0, 110 - res.expEarned) : 0;
      const wasStarterWarmup = !isReview && starterWarmupRef.current;
      if (wasStarterWarmup) {
        starterWarmupRef.current = false;
        setStarterWarmupActive(false);
      }
      const expRes = grantExpToRpg(nextRpg, res.expEarned + expBonus);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);
      const finalRpg = {
        ...medalRes.rpg,
        goldenMimicsCaught:
          (medalRes.rpg.goldenMimicsCaught ?? 0) + (res.goldenMimicsCaught ?? 0),
        maxComboEver: Math.max(medalRes.rpg.maxComboEver ?? 0, res.maxCombo),
      };
      const claimable = countClaimableQuests(finalRpg);
      const totalCoinsGain = res.coinsEarned + revengeDoubleCoins + shieldBonusCoins;

      commitProgress({
        ...cur,
        coins: cur.coins + totalCoinsGain,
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
        unitTitle: isReview
          ? '通缉悬赏 · 复仇大捷'
          : wasStarterWarmup
          ? `${activeUnit.code} · 新手热身通关`
          : `${activeUnit.code} · ${activeUnit.title}`,
        subLabel:
          shieldBonusCoins > 0
            ? '今日悬赏突击已完成 · 双倍金币到手！'
            : wasStarterWarmup
            ? '30 秒首关热身完成！已解锁换装工坊、神秘蛋与更多浮岛玩法'
            : !isReview && activeWaves.length > 1
            ? activeWave?.label
            : undefined,
        starsEarned: res.starsEarned,
        coinsEarned: totalCoinsGain,
        wrongCount: res.wrongCount,
        mode: res.mode,
        newBest,
        expEarned: res.expEarned + expBonus + shieldBonusExp,
        leveledUp: finalRpg.level > levelBefore,
        newLevel: finalRpg.level,
        maxCombo: res.maxCombo,
        revengeDoubleCoins: revengeDoubleCoins > 0 ? revengeDoubleCoins : undefined,
        feverCoinsEarned: (res.feverCoinsEarned ?? 0) > 0 ? res.feverCoinsEarned : undefined,
        loot: effectiveLoot,
        newlyUnlockedMedals: medalRes.newlyUnlocked,
        claimableQuestsCount: claimable,
      });
      setScreen('TREASURE_WIN');
    },
    [
      activeUnit.code,
      activeUnit.id,
      activeUnit.title,
      activeWave?.label,
      activeWaves.length,
      commitProgress,
      safeWaveIdx,
    ]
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

      commitProgress({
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
    [
      activeBossContinent.id,
      activeBossContinent.name,
      activeWorldBoss.id,
      activeWorldBoss.name,
      activeWorldBoss.title,
      commitProgress,
    ]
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
      nextRpg = recordStudyActivity(nextRpg, isReview ? { reviews: 5 } : { words: 8 });
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);
      const finalRpg = medalRes.rpg;

      commitProgress({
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
      commitProgress,
      derived.expMultiplier,
      safeWaveIdx,
    ]
  );

  const handleGrammarComplete = useCallback(
    (res: { starsEarned: number; coinsEarned: number; wrongCount: number; mode: 'grammar' }) => {
      const cur = progressRef.current;
      const prevCleared = Boolean(cur.grammarCleared[activeUnit.id]);
      const expEarned = Math.round((45 + res.starsEarned * 15) * derived.expMultiplier);
      let nextRpg = applyQuestEvent(cur.rpg, 'unit_clear', 1);
      nextRpg = recordStudyActivity(nextRpg, { grammar: 1 });
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

      commitProgress({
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
    [activeUnit.code, activeUnit.id, activeUnit.title, commitProgress, derived.expMultiplier]
  );

  const handleReadingComplete = useCallback(
    (res: { starsEarned: number; coinsEarned: number; wrongCount: number; mode: 'reading' }) => {
      const cur = progressRef.current;
      const prevCleared = Boolean(cur.readingCleared[activeUnit.id]);
      const expEarned = Math.round((50 + res.starsEarned * 15) * derived.expMultiplier);
      let nextRpg = applyQuestEvent(cur.rpg, 'unit_clear', 1);
      nextRpg = recordStudyActivity(nextRpg, { reading: 1 });
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

      commitProgress({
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
    [activeUnit.code, activeUnit.id, activeUnit.title, commitProgress, derived.expMultiplier]
  );

  const handlePhonicsComplete = useCallback(
    (res: { starsEarned: number; coinsEarned: number; wrongCount: number; mode: 'phonics' }) => {
      const cur = progressRef.current;
      const prevCleared = Boolean(cur.phonicsCleared[activeUnit.id]);
      const expEarned = Math.round((45 + res.starsEarned * 15) * derived.expMultiplier);
      let nextRpg = applyQuestEvent(cur.rpg, 'unit_clear', 1);
      nextRpg = recordStudyActivity(nextRpg, { phonics: 1 });
      const expRes = grantExpToRpg(nextRpg, expEarned);
      const medalRes = evaluateAutoMedals(expRes.rpg, cur.unlockedPets.length);

      commitProgress({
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
    [activeUnit.code, activeUnit.id, activeUnit.title, commitProgress, derived.expMultiplier]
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

      commitProgress({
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
    [activeUnit.code, activeUnit.id, activeUnit.title, commitProgress, derived.expMultiplier]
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
    setProgress((p) => {
      const advanced = advanceJob(p.rpg, jobId);
      if (advanced === p.rpg) return p;
      return {
        ...p,
        rpg: evaluateAutoMedals(advanced, p.unlockedPets.length).rpg,
      };
    });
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
    commitProgress({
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
    commitProgress({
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

      commitProgress({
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
    [activeTownContinent.id, activeTownContinent.name, commitProgress]
  );

  const handlePartyQuestComplete = useCallback(
    (payload: PartyQuestCompletePayload) => {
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

      commitProgress({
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
    },
    [commitProgress]
  );

  const handleCraftCosmetic = useCallback(
    (cosmeticId: CosmeticVisualId, perfectForge: boolean) => {
      const cur = progressRef.current;
      const res = craftCosmeticItem(cur.rpg, cur.coins, cosmeticId, perfectForge);
      if (!res.ok) {
        return { ok: false, message: res.reason ?? '材料或枫币不足' };
      }
      const medalRes = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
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
    [commitProgress]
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

  const handleOpenTreehouse = useCallback((initialTab: TreehouseTab = 'tea') => {
    audioEngine.playPortal();
    setTreehouseInitialTab(initialTab);
    setScreen('TREEHOUSE');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleOpenIslandPlaza = useCallback(() => {
    audioEngine.playPortal();
    setScreen('ISLAND_PLAZA');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleOpenLearningReport = useCallback(() => {
    audioEngine.playClick();
    setScreen('LEARNING_REPORT');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleOpenFashionShow = useCallback(() => {
    audioEngine.playPortal();
    setScreen('FASHION_SHOW');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleOpenStarTower = useCallback(() => {
    audioEngine.playPortal();
    setScreen('STAR_TOWER');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleCraftTreehouseFurniture = useCallback(
    (furnitureId: TreehouseFurnitureId) => {
      const cur = progressRef.current;
      const res = craftTreehouseFurniture(cur.rpg, cur.coins, furnitureId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return { ok: true };
    },
    [commitProgress]
  );

  const handleCraftTreehouseTheme = useCallback(
    (themeId: TreehouseThemeId) => {
      const cur = progressRef.current;
      const res = craftTreehouseTheme(cur.rpg, cur.coins, themeId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return { ok: true };
    },
    [commitProgress]
  );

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
      commitProgress({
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
    [commitProgress]
  );

  const handleClaimAffinityMilestone = useCallback(
    (rewardId: string) => {
      const cur = progressRef.current;
      const res = claimPartnerAffinityMilestone(cur.rpg, cur.coins, rewardId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return { ok: true, unlockedFurnitureName: res.unlockedFurnitureName };
    },
    [commitProgress]
  );

  /* ── 5 Depth Systems Handlers ───────────────────────────────────────────── */

  const handleFeedPet = useCallback(
    (petId: string) => {
      const cur = progressRef.current;
      const res = feedPetBiscuit(cur.rpg, petId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        rpg: medalEval.rpg,
      });
      return { ok: true, evolved: res.evolved, stageAfter: res.stageAfter };
    },
    [commitProgress]
  );

  const handleHatchMysteryEgg = useCallback(
    (tier: MysteryEggTier) => {
      const cur = progressRef.current;
      const outcome = hatchMysteryEgg(cur, tier, COMPANION_PETS);
      if (!outcome.ok) return outcome;
      const medalEval = evaluateAutoMedals(outcome.progress.rpg, outcome.progress.unlockedPets.length);
      commitProgress({
        ...outcome.progress,
        rpg: medalEval.rpg,
      });
      return outcome;
    },
    [commitProgress]
  );

  const handleStartPetPatrol = useCallback(
    (petId: string, durationMin: 2 | 10) => {
      const res = startPetPatrol(progressRef.current, petId, durationMin);
      if (!res.ok) return { ok: false, reason: res.reason };
      commitProgress(res.progress);
      return { ok: true };
    },
    [commitProgress]
  );

  const handleClaimPetPatrol = useCallback(() => {
    const res = claimPetPatrolReward(progressRef.current);
    if (!res.ok) return { ok: false, reason: res.reason };
    commitProgress(res.progress);
    return { ok: true, summary: res.summary };
  }, [commitProgress]);

  const handleBuyMysteryShopOffer = useCallback(
    (offerId: string) => {
      const cur = progressRef.current;
      const res = buyDailyMysteryShopOffer(cur, offerId, getLocalDateString());
      if (!res.ok) return { ok: false, reason: res.reason };
      commitProgress(res.progress);
      return { ok: true, message: res.message };
    },
    [commitProgress]
  );

  const handleSwitchBgmTrack = useCallback((continentId: string) => {
    audioEngine.setContinentTheme(continentId);
    setProgress((p) => {
      if (p.audioPrefs.bgmEnabled) return p;
      const next = {
        ...p,
        audioPrefs: { ...p.audioPrefs, bgmEnabled: true },
      };
      audioEngine.setPrefs(true, next.audioPrefs.sfxEnabled);
      return next;
    });
  }, []);

  const handleEquipStarChart = useCallback(
    (slotIndex: 0 | 1 | 2, speciesId: string | null) => {
      const cur = progressRef.current;
      const res = equipStarChartCard(cur.rpg, slotIndex, speciesId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        rpg: medalEval.rpg,
      });
      return { ok: true };
    },
    [commitProgress]
  );

  const handleCompleteFashionShow = useCallback(
    (payload: {
      entry: FashionShowEntry;
      rewardCoins: number;
      rewardExp: number;
      rewardBiscuits: number;
      rewardStarRibbon: number;
    }) => {
      const cur = progressRef.current;
      const res = applyFashionShowResult(cur.rpg, cur.coins, payload);
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return {
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        isNewThemeBest: res.isNewThemeBest,
      };
    },
    [commitProgress]
  );

  const handleCompleteStarTower = useCallback(
    (payload: {
      floorsCleared: number;
      earnedCoins: number;
      earnedExp: number;
      earnedBiscuits: number;
      earnedStarRibbon: number;
    }) => {
      const cur = progressRef.current;
      const res = applyStarTowerRun(cur.rpg, cur.coins, payload);
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return {
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        isNewRecord: res.isNewRecord,
      };
    },
    [commitProgress]
  );

  const handleClaimTowerMilestone = useCallback(
    (milestoneId: string) => {
      const cur = progressRef.current;
      const res = claimTowerMilestone(cur.rpg, cur.coins, milestoneId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return { ok: true };
    },
    [commitProgress]
  );

  const handleRecordMistakeWithLabel = useCallback((word: VocabEntry, unitLabel: string) => {
    setProgress((p) => ({
      ...p,
      mistakes: recordMistake(p.mistakes, word, unitLabel),
    }));
  }, []);

  const handlePurifyMistakeCorrect = useCallback(
    (vocabId: string) => {
      const cur = progressRef.current;
      const prevRec = cur.mistakes[vocabId];
      if (!prevRec) return { purifiedNow: false, streakAfter: 0 };
      const wasMastered = Boolean(prevRec.mastered);
      const nextMistakes = recordReviewCorrect(cur.mistakes, vocabId);
      const nextRec = nextMistakes[vocabId];
      const nowMastered = Boolean(nextRec?.mastered);
      const purifiedNow = !wasMastered && nowMastered;

      let nextRpg = purifiedNow
        ? applyMistPurified(cur.rpg, 1)
        : applyQuestEvent(cur.rpg, 'mistake_review', 1);
      nextRpg = recordStudyActivity(nextRpg, { reviews: 1 });
      nextRpg = evaluateAutoMedals(nextRpg, cur.unlockedPets.length).rpg;

      commitProgress({
        ...cur,
        mistakes: nextMistakes,
        rpg: nextRpg,
      });
      return {
        purifiedNow,
        streakAfter: nextRec?.streakCorrect ?? 0,
      };
    },
    [commitProgress]
  );

  const handleClaimPurificationMilestone = useCallback(
    (milestoneId: string) => {
      const cur = progressRef.current;
      const masteredCount = Object.values(cur.mistakes).filter((m) => m.mastered).length;
      const baseMp = cur.rpg.mistPurification ?? { purifiedTotal: 0, claimedMilestones: [] };
      const syncedRpg =
        baseMp.purifiedTotal < masteredCount
          ? {
              ...cur.rpg,
              mistPurification: { ...baseMp, purifiedTotal: masteredCount },
            }
          : cur.rpg;
      const res = claimPurificationMilestone(syncedRpg, cur.coins, milestoneId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return { ok: true };
    },
    [commitProgress]
  );

  const handleCompleteStoryChapter = useCallback(
    (chapterId: string, choiceId: string) => {
      const cur = progressRef.current;
      const res = completePartnerStoryChapter(cur.rpg, cur.coins, chapterId, choiceId);
      if (!res.ok) {
        return { ok: false, reason: res.reason, nicknameGranted: '', isFirstClear: false };
      }
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return {
        ok: true,
        nicknameGranted: res.nicknameGranted,
        isFirstClear: res.isFirstClear,
      };
    },
    [commitProgress]
  );

  const handleOpenAffixAlchemy = useCallback(() => {
    audioEngine.playPortal();
    setScreen('AFFIX_ALCHEMY');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleCompleteAlchemyRun = useCallback(
    (payload: {
      won: boolean;
      newlyForgedWords: string[];
      wordsForgedCount: number;
      draftedCardIds: string[];
      earnedCoins: number;
      earnedExp: number;
      earnedBiscuits: number;
      earnedStarRibbon: number;
    }) => {
      const cur = progressRef.current;
      const res = applyAlchemyRunComplete(cur.rpg, cur.coins, payload);
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return {
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        newlyDiscoveredCount: res.newlyDiscoveredCount,
        newlyUnlockedCards: res.newlyUnlockedCards,
      };
    },
    [commitProgress]
  );

  const handleClaimAlchemyMilestone = useCallback(
    (milestoneId: string) => {
      const cur = progressRef.current;
      const res = claimAlchemyMilestone(cur.rpg, cur.coins, milestoneId);
      if (!res.ok) return { ok: false, reason: res.reason };
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return { ok: true };
    },
    [commitProgress]
  );

  const handleUnlockCafeDish = useCallback(
    (dishId: string) => {
      const cur = progressRef.current;
      const res = unlockCafeDish(cur.rpg, cur.coins, dishId);
      if (!res.ok) return { ok: false, reason: res.reason };
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: res.rpg,
      });
      return { ok: true };
    },
    [commitProgress]
  );

  const handleCompleteCafeShift = useCallback(
    (payload: CafeShiftCompletePayload) => {
      const cur = progressRef.current;
      const res = applyCafeShiftComplete(cur.rpg, cur.coins, payload);
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return {
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        cafeLvBefore: res.cafeLvBefore,
        cafeLvAfter: res.cafeLvAfter,
      };
    },
    [commitProgress]
  );

  const handleShiftWeather = useCallback(
    (targetWeatherId: WeatherId) => {
      const cur = progressRef.current;
      const res = shiftIslandWeather(cur.rpg, cur.coins, targetWeatherId);
      if (!res.ok) return { ok: false, reason: res.reason, wasFree: false };
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: res.rpg,
      });
      return { ok: true, wasFree: res.wasFree };
    },
    [commitProgress]
  );

  const handleClaimWeatherWonder = useCallback(
    (weatherId: WeatherId, quality: 'best' | 'good') => {
      const cur = progressRef.current;
      const res = claimWeatherWonder(cur.rpg, cur.coins, weatherId, quality);
      if (!res.ok) {
        return {
          ok: false,
          reason: res.reason,
          earnedCoins: 0,
          earnedBiscuits: 0,
          matKey: res.matKey,
          matCount: 0,
        };
      }
      const medalEval = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: res.coins,
        rpg: medalEval.rpg,
      });
      return {
        ok: true,
        earnedCoins: res.earnedCoins,
        earnedBiscuits: res.earnedBiscuits,
        matKey: res.matKey,
        matCount: res.matCount,
      };
    },
    [commitProgress]
  );

  const handleBuyShopItem = (item: ShopItemDef) => {
    const cur = progressRef.current;
    if (cur.coins < item.price) {
      return { ok: false, msg: `枫币不足（需要 ${item.price} 枫币）` };
    }
    if (item.kind === 'consumable' && item.consumableKey) {
      const k = item.consumableKey;
      commitProgress({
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
      commitProgress({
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
      const q = MAIN_QUESTS.find((item) => item.id === questId);
      if (!q || getQuestStatus(p.rpg, q) !== 'available') {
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

    commitProgress({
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

    commitProgress({
      ...cur,
      coins: cur.coins + target.rewardCoins,
      rpg: medalRes.rpg,
    });
    return { leveledUp: expRes.leveledUp, newLevel: medalRes.rpg.level };
  };

  const handleEquipMedal = (medalId: string | null) => {
    setProgress((p) => {
      if (medalId !== null && !p.rpg.unlockedMedals.includes(medalId)) return p;
      return {
        ...p,
        rpg: {
          ...p.rpg,
          equippedMedalId: medalId,
        },
      };
    });
  };

  const handleSelectPet = (petId: string) => {
    setProgress((p) => {
      if (!p.unlockedPets.includes(petId)) return p;
      return { ...p, activePetId: petId };
    });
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

  const handleClearMasteredMistakes = useCallback(() => {
    setProgress((p) => {
      const next: typeof p.mistakes = {};
      for (const [id, rec] of Object.entries(p.mistakes)) {
        if (!rec.mastered) next[id] = rec;
      }
      return { ...p, mistakes: next };
    });
  }, []);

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

  /* ── New 5-Direction Upgrade Handlers (AI Chat, Analytics, Plaza, Onboarding) ── */

  const handleCompleteAiPartnerChat = useCallback(
    (partnerId: PartnerId, score: number, isVoice = false) => {
      const cur = progressRef.current;
      const affinityGain = (score >= 88 ? 14 : score >= 75 ? 10 : 8) + (isVoice ? 4 : 0);
      const coinGain = isVoice ? 22 : 15;
      const expGain = isVoice ? 35 : 25;
      const prevAffinity = cur.rpg.treehouse.partnerAffinity?.[partnerId] ?? 0;
      let nextRpg = {
        ...cur.rpg,
        treehouse: {
          ...cur.rpg.treehouse,
          partnerAffinity: {
            ...cur.rpg.treehouse.partnerAffinity,
            [partnerId]: prevAffinity + affinityGain,
          },
        },
      };
      nextRpg = recordStudyActivity(nextRpg, { speaking: isVoice ? 2 : 1 });
      nextRpg = grantExpToRpg(nextRpg, expGain).rpg;
      nextRpg = evaluateAutoMedals(nextRpg, cur.unlockedPets.length).rpg;
      commitProgress({
        ...cur,
        coins: cur.coins + coinGain,
        rpg: nextRpg,
      });
    },
    [commitProgress]
  );

  const handleOpenZhongkaoCamp = useCallback(() => {
    audioEngine.playPortal();
    setScreen('ZHONGKAO_CAMP');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleCompleteCloze = useCallback(
    (payload: {
      passageId: string;
      scorePct: number;
      correctCount: number;
      totalBlanks: number;
    }) => {
      const cur = progressRef.current;
      const prevZk = cur.rpg.zhongkao ?? {
        clozeBestScores: {},
        clozeCompletedCount: 0,
        essaysGradedCount: 0,
        bestEssayScore: 0,
      };
      const prevBest = prevZk.clozeBestScores[payload.passageId] ?? 0;
      const isNewBest = payload.scorePct > prevBest;
      const earnedCoins = Math.max(15, Math.round(payload.correctCount * 4.5 + (isNewBest ? 15 : 0)));
      const earnedExp = Math.max(25, Math.round(payload.correctCount * 7 + (isNewBest ? 20 : 0)));

      let nextRpg: PlayerProgress['rpg'] = {
        ...cur.rpg,
        zhongkao: {
          ...prevZk,
          clozeBestScores: {
            ...prevZk.clozeBestScores,
            [payload.passageId]: Math.max(prevBest, payload.scorePct),
          },
          clozeCompletedCount: prevZk.clozeCompletedCount + 1,
        },
      };
      nextRpg = recordStudyActivity(nextRpg, { reading: 1, grammar: 1 });
      nextRpg = grantExpToRpg(nextRpg, earnedExp).rpg;
      nextRpg = evaluateAutoMedals(nextRpg, cur.unlockedPets.length).rpg;

      commitProgress({
        ...cur,
        coins: cur.coins + earnedCoins,
        rpg: nextRpg,
      });
      return { earnedCoins, earnedExp, isNewBest };
    },
    [commitProgress]
  );

  const handleCompleteEssayGrade = useCallback(
    (payload: { topicTitle: string; totalScore: number }) => {
      const cur = progressRef.current;
      const prevZk = cur.rpg.zhongkao ?? {
        clozeBestScores: {},
        clozeCompletedCount: 0,
        essaysGradedCount: 0,
        bestEssayScore: 0,
      };
      const isNewBest = payload.totalScore > prevZk.bestEssayScore;
      const earnedCoins = 25 + payload.totalScore * 2 + (isNewBest ? 15 : 0);
      const earnedExp = 40 + payload.totalScore * 3 + (isNewBest ? 20 : 0);

      let nextRpg: PlayerProgress['rpg'] = {
        ...cur.rpg,
        zhongkao: {
          ...prevZk,
          essaysGradedCount: prevZk.essaysGradedCount + 1,
          bestEssayScore: Math.max(prevZk.bestEssayScore, payload.totalScore),
          lastEssayTopic: payload.topicTitle.slice(0, 120),
        },
      };
      nextRpg = recordStudyActivity(nextRpg, { reading: 1, grammar: 1 });
      nextRpg = grantExpToRpg(nextRpg, earnedExp).rpg;
      nextRpg = evaluateAutoMedals(nextRpg, cur.unlockedPets.length).rpg;

      commitProgress({
        ...cur,
        coins: cur.coins + earnedCoins,
        rpg: nextRpg,
      });
      return { earnedCoins, earnedExp, isNewBest };
    },
    [commitProgress]
  );

  const handleStoryCompleteBonus = useCallback(
    (correctCount: number) => {
      const cur = progressRef.current;
      let nextRpg = recordStudyActivity(cur.rpg, {
        reading: 1,
        reviews: Math.max(1, correctCount),
      });
      nextRpg = grantExpToRpg(nextRpg, 40).rpg;
      nextRpg = evaluateAutoMedals(nextRpg, cur.unlockedPets.length).rpg;
      commitProgress({
        ...cur,
        coins: cur.coins + 30,
        rpg: nextRpg,
      });
    },
    [commitProgress]
  );

  const handleClaimCheckIn = useCallback(() => {
    const cur = progressRef.current;
    const res = claimDailyCheckIn(cur.rpg);
    if (!res.alreadyCheckedIn) {
      // claimDailyCheckIn already grants rewardExp internally; avoid double EXP
      const medalRes = evaluateAutoMedals(res.rpg, cur.unlockedPets.length);
      commitProgress({
        ...cur,
        coins: cur.coins + res.rewardCoins,
        rpg: medalRes.rpg,
      });
      audioEngine.playVictory();
    }
    return {
      alreadyCheckedIn: res.alreadyCheckedIn,
      rewardCoins: res.rewardCoins,
      rewardExp: res.rewardExp,
      streakDays: res.streakDays,
      grantedMakeupCard: res.grantedMakeupCard,
    };
  }, [commitProgress]);

  const handleUseMakeupCard = useCallback(() => {
    const cur = progressRef.current;
    const res = useMakeupCardForYesterday(cur.rpg);
    if (res.ok) {
      commitProgress({
        ...cur,
        rpg: res.rpg,
      });
      audioEngine.playStar();
    }
    return { ok: res.ok, reason: res.reason, streakDays: res.streakDays };
  }, [commitProgress]);

  const handleStartDailyShieldFromRecords = useCallback((records: MistakeRecord[]) => {
    const words: VocabEntry[] = records.map((r) => ({
      id: r.vocabId,
      word: r.word,
      phonetic: r.phonetic,
      pos: r.pos,
      meaning: r.meaning,
      exampleEn: r.exampleEn,
      exampleZh: r.exampleZh,
      unitId: r.unitId,
      gradeId: r.gradeId,
    }));
    if (words.length === 0) {
      setScreen('MISTAKE_BOOK');
      return;
    }
    shieldReviewActiveRef.current = true;
    setReviewWords(words);
    setActiveUnitId('__review__');
    setScreen('MAPLE_HUNT');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleStartDailyShield = useCallback(() => {
    const due = getDueMistakeRecords(progressRef.current.mistakes);
    if (due.length === 0) {
      const pending = Object.values(progressRef.current.mistakes).filter((m) => !m.mastered);
      if (pending.length === 0) {
        setScreen('MISTAKE_BOOK');
        return;
      }
      handleStartDailyShieldFromRecords(pending.slice(0, 8));
      return;
    }
    handleStartDailyShieldFromRecords(due.slice(0, 8));
  }, [handleStartDailyShieldFromRecords]);

  const handleJumpWeakArea = useCallback(
    (area: 'vocab' | 'grammar' | 'reading' | 'phonics' | 'speaking') => {
      if (area === 'speaking') {
        handleOpenTreehouse('ai_chat');
        return;
      }
      if (area === 'vocab') {
        setScreen('WORLD_MAP');
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }
      const cur = progressRef.current;
      const targetUnit =
        area === 'grammar'
          ? allUnits.find((u) => (u.grammarQuiz?.length ?? 0) > 0 && !cur.grammarCleared[u.id]) ??
            allUnits.find((u) => (u.grammarQuiz?.length ?? 0) > 0)
          : area === 'reading'
          ? allUnits.find((u) => Boolean(u.reading) && !cur.readingCleared[u.id]) ??
            allUnits.find((u) => Boolean(u.reading))
          : allUnits.find((u) => (u.phonicsQuiz?.length ?? 0) > 0 && !cur.phonicsCleared[u.id]) ??
            allUnits.find((u) => (u.phonicsQuiz?.length ?? 0) > 0);
      if (!targetUnit) {
        setScreen('WORLD_MAP');
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }
      setActiveUnitId(targetUnit.id);
      setLastMapContinentId(targetUnit.continentId);
      if (area === 'grammar') setScreen('GRAMMAR_QUIZ');
      else if (area === 'reading') setScreen('READING_QUEST');
      else setScreen('PHONICS_QUIZ');
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [allUnits, handleOpenTreehouse]
  );

  const handleGrantVisitorCoinBonus = useCallback(
    (bonusCoins: number, _reason: string): boolean => {
      if (bonusCoins <= 0) return false;
      const cur = progressRef.current;
      const todayStr = getLocalDateString();
      const baseLa = cur.rpg.learningAnalytics ?? {
        checkInDates: [],
        lastCheckInRewardDate: '',
        streakDays: 0,
        bestStreakDays: 0,
        makeupCards: 1,
        dailyShieldDate: '',
        dailyShieldDone: false,
        weeklyLog: {},
        plazaLikesGivenDate: '',
        plazaLikesGivenToday: 0,
      };
      const givenToday =
        baseLa.plazaLikesGivenDate === todayStr ? baseLa.plazaLikesGivenToday : 0;
      if (givenToday >= 5) return false; // Cap rewarded social bonuses at 5/day
      commitProgress({
        ...cur,
        coins: cur.coins + bonusCoins,
        rpg: {
          ...cur.rpg,
          learningAnalytics: {
            ...baseLa,
            plazaLikesGivenDate: todayStr,
            plazaLikesGivenToday: givenToday + 1,
          },
        },
      });
      return true;
    },
    [commitProgress]
  );

  const handleDismissOnboarding = useCallback(() => {
    setProgress((p) => ({
      ...p,
      rpg: {
        ...p.rpg,
        onboardingDone: true,
      },
    }));
  }, []);

  const handlePrimaryCta = () => {
    audioEngine.playClick();
    if (screen === 'WORLD_MAP') {
      const unlockedUnits = allUnits.filter((u) => {
        if (progress.freeExploreMode || u.source === 'github') return true;
        return totalStars >= getContinentById(u.continentId).requiredStars;
      });
      const nextUnit =
        unlockedUnits.find((u) => (progress.unitStars[u.id] ?? 0) === 0) ??
        unlockedUnits.find((u) => (progress.unitStars[u.id] ?? 0) < 3) ??
        unlockedUnits[0] ??
        allUnits[0];
      if (nextUnit) {
        shieldReviewActiveRef.current = false;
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

  const activeWeatherId = useMemo(
    () => getActiveWeatherId(progress.rpg),
    [progress.rpg]
  );

  const navUnlocks = useMemo(
    () => getFeatureUnlockState(progress.rpg.level, totalStars, progress.freeExploreMode),
    [progress.rpg.level, totalStars, progress.freeExploreMode]
  );

  const isInGameplay =
    screen === 'ISLAND_TOWN' ||
    screen === 'JUMP_QUEST' ||
    screen === 'MAPLE_HUNT' ||
    screen === 'ARENA' ||
    screen === 'WORLD_BOSS' ||
    screen === 'PARTY_QUEST' ||
    screen === 'STAR_TOWER' ||
    screen === 'AFFIX_ALCHEMY' ||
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

          <nav className="hidden items-center gap-5 text-sm font-medium text-[#586B60] md:flex">
            <button
              type="button"
              onClick={() => {
                setStarterWarmupActive(false);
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
            {navUnlocks.unlocked.island_plaza && (
              <button
                type="button"
                onClick={handleOpenIslandPlaza}
                className={`transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0 ${
                  screen === 'ISLAND_PLAZA' ? 'font-semibold text-[#1F8A5B]' : ''
                }`}
              >
                浮岛广场
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenLearningReport}
              className={`transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0 ${
                screen === 'LEARNING_REPORT' ? 'font-semibold text-[#1F8A5B]' : ''
              }`}
            >
              冒险手账
            </button>
            {navUnlocks.unlocked.character_hub && (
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
            )}
            {navUnlocks.unlocked.quest_center && (
              <button
                type="button"
                onClick={() => {
                  setStarterWarmupActive(false);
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
            )}
            <button
              type="button"
              onClick={() => setScreen('MISTAKE_BOOK')}
              className={`transition-colors hover:text-[#1D2E25] whitespace-nowrap shrink-0 tabular-nums ${
                screen === 'MISTAKE_BOOK' ? 'font-semibold text-[#1F8A5B]' : ''
              }`}
            >
              {pendingMistakeCount > 0 ? `悬赏榜 (${pendingMistakeCount})` : '悬赏榜'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                authUser
                  ? 'border-[#BFE3CE] bg-[#EFF9F3] text-[#176844] hover:border-[#1F8A5B]'
                  : 'border-[#D7E2D6] bg-white text-[#1D2E25] hover:border-[#1F8A5B] hover:text-[#1F8A5B]'
              }`}
              title={authUser ? `已登录：${cloudDisplayName}` : '登录 Google 账号以开启跨设备云端存档'}
            >
              {authUser ? (
                <>
                  <Cloud className="h-3.5 w-3.5 shrink-0 text-[#1F8A5B]" />
                  <span className="max-w-[92px] truncate">{cloudDisplayName}</span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  <span>登录云档</span>
                </>
              )}
            </button>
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
              setStarterWarmupActive(false);
              setReviewWords([]);
              if (activeUnitId === '__review__') setActiveUnitId(allUnits[0]?.id ?? 'g7a-s1');
              setScreen('WORLD_MAP');
            }}
            className={`rounded-md px-2 py-1 whitespace-nowrap ${screen === 'WORLD_MAP' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
          >
            地图
          </button>
          {navUnlocks.unlocked.island_plaza && (
            <button
              type="button"
              onClick={handleOpenIslandPlaza}
              className={`rounded-md px-2 py-1 whitespace-nowrap ${screen === 'ISLAND_PLAZA' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
            >
              广场
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenLearningReport}
            className={`rounded-md px-2 py-1 whitespace-nowrap ${screen === 'LEARNING_REPORT' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
          >
            手账
          </button>
          {navUnlocks.unlocked.character_hub && (
            <button
              type="button"
              onClick={() => handleOpenCharacter('stats')}
              className={`rounded-md px-2 py-1 whitespace-nowrap ${screen === 'CHARACTER_HUB' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
            >
              角色
            </button>
          )}
          <button
            type="button"
            onClick={() => setScreen('MISTAKE_BOOK')}
            className={`rounded-md px-2 py-1 whitespace-nowrap tabular-nums ${screen === 'MISTAKE_BOOK' ? 'bg-[#EDF7E8] font-semibold text-[#1F8A5B]' : ''}`}
          >
            {pendingMistakeCount > 0 ? `悬赏(${pendingMistakeCount})` : '悬赏榜'}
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
                <p className="text-sm font-bold text-[#1F8A5B]">
                  欢迎登上语境浮岛 · 属于你的奇幻冒险岛
                </p>
                <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight text-[#1D2E25] text-balance sm:text-5xl">
                  跳上浮岛打词怪<br />敲开神秘魔宠蛋
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#586B60]">
                  二段跳、攀绳索、抓逃跑的金色宝箱怪！每 3 连击开启 7 秒「星光狂热爆金币」，还能收集 12 枚浮岛闪亮贴纸、每日免费转转盘、孵出闪光异色神宠，顺手把英语词怪全通关！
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
                    onClick={() => setAccountOpen(true)}
                    className={`flex items-center gap-1.5 rounded-xl border px-5 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      authUser
                        ? 'border-[#BFE3CE] bg-[#EFF9F3] text-[#176844] hover:border-[#1F8A5B]'
                        : 'border-[#D7E2D6] bg-white text-[#1D2E25] hover:bg-[#F8FAF7]'
                    }`}
                  >
                    {authUser ? (
                      <>
                        <Cloud className="h-4 w-4 text-[#1F8A5B]" />
                        <span>云存档 · {cloudDisplayName}</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="h-4 w-4 text-[#1F8A5B]" />
                        <span>登录保存云端进度</span>
                      </>
                    )}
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
                  <PWAInstallButton compact />
                </div>
              </div>

              {/* Right Live Paper-Doll Adventurer Showcase */}
              <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#BCD9E2] bg-gradient-to-b from-[#CBE6EE] via-[#E5F2EC] to-[#EDF7E8] p-6 shadow-xs">
                <ScenicBackdropImage
                  src={ILLUSTRATED_ASSETS.heroFloatingIslands}
                  alt="阳光云海与七大浮岛全景手绘插画"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-92"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.14) 36%, rgba(255, 255, 255, 0.22) 72%, rgba(243, 247, 242, 0.76) 100%)',
                  }}
                />
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/85 px-3.5 py-2 text-xs font-medium text-[#355148] shadow-2xs backdrop-blur-xs tabular-nums">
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

                <div className="relative z-10 my-5 flex items-end justify-center gap-4">
                  <HeroPaperDoll
                    rpg={progress.rpg}
                    size={162}
                    className="animate-float-slow drop-shadow-md"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      heroPetTapRef.current += 1;
                      const step = ((heroPetTapRef.current - 1) % 3) + 1;
                      audioEngine.playEggTap(step);
                      setHeroPetWobble(false);
                      window.requestAnimationFrame(() => setHeroPetWobble(true));
                      const lines = [
                        `「点我陪你冲关！」`,
                        `「听说今天转盘有星光魔蛋！」`,
                        `「3 连击就狂热爆金币哦！」`,
                      ];
                      setHeroPetPopMsg(lines[(heroPetTapRef.current - 1) % lines.length]);
                      window.setTimeout(() => setHeroPetWobble(false), 620);
                    }}
                    className="group relative pb-2 text-center focus:outline-none"
                    title="戳一戳灵伴打招呼！"
                  >
                    {heroPetPopMsg && (
                      <div className="animate-pop-in absolute -top-9 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-xl border border-[#E6B85C] bg-[#FFFDF2] px-2.5 py-1 text-[11px] font-extrabold text-[#8A5006] shadow-sm">
                        {heroPetPopMsg}
                      </div>
                    )}
                    <div className={heroPetWobble ? 'animate-gentle-wobble' : 'transition-transform group-hover:scale-105'}>
                      <PetAvatar
                        pet={activePet}
                        size={86}
                        stage={activePetStage}
                        shiny={Boolean(progress.rpg.shinyPetIds?.includes(activePet.id))}
                        className="drop-shadow-sm"
                      />
                    </div>
                    <p className="mt-1 rounded-md bg-white/88 px-2 py-0.5 text-xs font-bold text-[#254036] shadow-2xs">
                      戳我 · {activePet.name}
                    </p>
                  </button>
                </div>

                {/* Live stats & quick jump strip */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/92 px-4 py-2.5 text-xs shadow-2xs backdrop-blur-xs tabular-nums">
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
                  树屋 AI 语音直聊
                </p>
                <p className="mt-1 text-sm text-[#586B60]">
                  点击麦克风直接用英语和伙伴对话，实时听懂并点评发音与地道句型。
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#1D2E25] tabular-nums">
                  {allUnits.length} 大章节 · 满载宝藏
                </p>
                <p className="mt-1 text-sm text-[#586B60]">
                  边玩边通七至九年级 {allVocabPool.length} 词（同步 2024 新课标与云端存档）。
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
            activeWeatherId={activeWeatherId}
            speechRate={progress.audioPrefs.speechRate}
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
            onOpenTreehouse={() => handleOpenTreehouse('tea')}
            onOpenTreehouseAiChat={() => handleOpenTreehouse('ai_chat')}
            onOpenFashionShow={handleOpenFashionShow}
            onOpenStarTower={handleOpenStarTower}
            onOpenAffixAlchemy={handleOpenAffixAlchemy}
            onOpenIslandPlaza={handleOpenIslandPlaza}
            onOpenLearningReport={handleOpenLearningReport}
            onOpenMistakeBook={() => setScreen('MISTAKE_BOOK')}
            onOpenZhongkaoCamp={handleOpenZhongkaoCamp}
            onShiftWeather={handleShiftWeather}
            onClaimWeatherWonder={handleClaimWeatherWonder}
            onOpenCharacter={() => handleOpenCharacter('stats')}
            onOpenQuests={() => setScreen('QUEST_CENTER')}
            onOpenPets={() => setScreen('PET_HUB')}
            canSpinLuckyWheel={progress.rpg.lastLuckySpinDate !== getLocalDateString()}
            onOpenLuckyWheel={() => setLuckyWheelOpen(true)}
            onOpenAdventurerCard={() => setAdventurerCardOpen(true)}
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
            paused={syncOpen || feedbackOpen || accountOpen}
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
            onOpenTreehouse={() => handleOpenTreehouse('tea')}
            onOpenFashionShow={handleOpenFashionShow}
            onOpenStarTower={handleOpenStarTower}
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
            activeWeatherId={activeWeatherId}
            speechRate={progress.audioPrefs.speechRate}
            initialTab={treehouseInitialTab}
            onBack={() => setScreen('WORLD_MAP')}
            onCraftFurniture={handleCraftTreehouseFurniture}
            onCraftTheme={handleCraftTreehouseTheme}
            onPlaceFurniture={handlePlaceTreehouseFurniture}
            onSetTheme={handleSetTreehouseTheme}
            onToggleBestiaryDisplay={handleToggleBestiaryDisplay}
            onCompleteTeaChat={handleCompleteTeaChat}
            onClaimAffinityMilestone={handleClaimAffinityMilestone}
            onCompleteStoryChapter={handleCompleteStoryChapter}
            onUnlockCafeDish={handleUnlockCafeDish}
            onCompleteCafeShift={handleCompleteCafeShift}
            onAiChatReward={handleCompleteAiPartnerChat}
            onBuyMysteryShopOffer={handleBuyMysteryShopOffer}
            onOpenPetHub={() => setScreen('PET_HUB')}
            onSwitchBgmTrack={handleSwitchBgmTrack}
          />
        )}

        {screen === 'ISLAND_PLAZA' && (
          <IslandPlazaView
            authUser={authUser}
            displayName={cloudDisplayName}
            progress={progress}
            activeWeatherId={activeWeatherId}
            speechRate={progress.audioPrefs.speechRate}
            onOpenAccount={() => setAccountOpen(true)}
            onGrantVisitorCoinBonus={handleGrantVisitorCoinBonus}
            onBack={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'LEARNING_REPORT' && (
          <LearningReportView
            progress={progress}
            allUnits={allUnits}
            onClaimCheckIn={handleClaimCheckIn}
            onUseMakeupCard={handleUseMakeupCard}
            onStartDailyShield={handleStartDailyShield}
            onJumpWeakArea={handleJumpWeakArea}
            onOpenAdventurerCard={() => setAdventurerCardOpen(true)}
            onBack={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'ZHONGKAO_CAMP' && (
          <ZhongkaoCampView
            zhongkao={progress.rpg.zhongkao}
            speechRate={progress.audioPrefs.speechRate}
            onCompleteCloze={handleCompleteCloze}
            onCompleteEssayGrade={handleCompleteEssayGrade}
            onBack={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'FASHION_SHOW' && (
          <FashionShowView
            progress={progress}
            onSelectAvatarStyle={handleSelectAvatarStyle}
            onChangeHairColor={handleChangeHairColor}
            onEquipCosmetic={handleEquipCosmetic}
            onChangeOutfitLookMode={handleChangeOutfitLookMode}
            onOpenAtelier={() => handleOpenCharacter('atelier')}
            onCompleteShow={handleCompleteFashionShow}
            onBack={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'STAR_TOWER' && (
          <StarTowerView
            progress={progress}
            derived={derived}
            activePet={activePet}
            allUnits={allUnits}
            onRecordMistake={handleRecordMistakeWithLabel}
            onCompleteRun={handleCompleteStarTower}
            onClaimMilestone={handleClaimTowerMilestone}
            onBack={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'AFFIX_ALCHEMY' && (
          <AffixAlchemyView
            progress={progress}
            derived={derived}
            activePet={activePet}
            onCompleteRun={handleCompleteAlchemyRun}
            onClaimMilestone={handleClaimAlchemyMilestone}
            onBack={() => setScreen('WORLD_MAP')}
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
            paused={syncOpen || feedbackOpen || accountOpen}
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
            hasClaimedSupply={Boolean(progress.rpg.previewSupplyUnitIds?.includes(activeUnit.id))}
            onClaimSupplyBiscuit={() => {
              const res = claimPreviewSupplyBiscuit(progressRef.current, activeUnit.id);
              if (res.ok) {
                commitProgress(res.progress);
                return true;
              }
              return false;
            }}
          />
        )}

        {screen === 'MAPLE_HUNT' && (
          <MapleHuntView
            unitTitle={
              isReviewMode
                ? '错题横版狩猎'
                : starterWarmupActive
                ? `${activeUnit.title}（新手 3 词轻松热身）`
                : activeUnit.title
            }
            unitCode={
              isReviewMode
                ? '悬赏榜 · 2× 赏金'
                : starterWarmupActive
                ? '第 1 关热身'
                : activeWaves.length > 1
                ? `${activeUnit.code} · ${activeWave?.label ?? '第 1 组'}`
                : activeUnit.code
            }
            continent={activeContinent}
            words={
              isReviewMode
                ? reviewWords
                : starterWarmupActive
                ? (activeWave?.words ?? activeUnit.words).slice(0, 3)
                : activeWave?.words ?? activeUnit.words
            }
            allPool={allVocabPool}
            activePet={activePet}
            rpg={progress.rpg}
            derived={derived}
            speechRate={progress.audioPrefs.speechRate}
            mode={isReviewMode ? 'review' : 'maple_hunt'}
            starterWarmup={starterWarmupActive && !isReviewMode}
            paused={syncOpen || feedbackOpen || accountOpen}
            onUseConsumable={handleUseConsumable}
            onWrong={handleWrongWord}
            onReviewCorrect={isReviewMode ? handleReviewCorrect : undefined}
            onPronunciationResult={(res) => handlePronunciationResult(res, false)}
            onComplete={handleMapleHuntComplete}
            onExit={() => {
              shieldReviewActiveRef.current = false;
              setStarterWarmupActive(false);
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
            paused={syncOpen || feedbackOpen || accountOpen}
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
            onFeedPet={handleFeedPet}
            onEquipStarChart={handleEquipStarChart}
            onCraftCosmetic={handleCraftCosmetic}
            onEquipCosmetic={handleEquipCosmetic}
            onChangeHairColor={handleChangeHairColor}
            onSelectAvatarStyle={handleSelectAvatarStyle}
            onChangeOutfitLookMode={handleChangeOutfitLookMode}
            onToggleHideBattleHat={handleToggleHideBattleHat}
            onOpenPartyQuest={handleStartPartyQuest}
            onOpenFashionShow={handleOpenFashionShow}
            onHatchEgg={handleHatchMysteryEgg}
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
            onOpenTreehouse={() => handleOpenTreehouse('tea')}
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
            paused={syncOpen || feedbackOpen || accountOpen}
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
            paused={syncOpen || feedbackOpen || accountOpen}
            onWrong={handleWrongWord}
            onComplete={handleBossComplete}
            onExit={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'TREASURE_WIN' && reward && (
          <TreasureWinView
            reward={reward}
            activePet={activePet}
            petStage={getPetStageForXp(progress.rpg.petGrowth?.[activePet.id]?.xp ?? 0)}
            onClaimBonusFlip={(kind: BonusFlipRewardKind, amount: number) => {
              commitProgress(claimBonusFlipReward(progressRef.current, kind, amount));
            }}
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
            onOpenPets={() => setScreen('PET_HUB')}
          />
        )}

        {screen === 'PET_HUB' && (
          <PetHubView
            pets={COMPANION_PETS}
            unlockedPets={progress.unlockedPets}
            activePetId={progress.activePetId}
            coins={progress.coins}
            biscuits={progress.rpg.consumables.petBiscuit ?? 0}
            petGrowth={progress.rpg.petGrowth ?? {}}
            mysteryEggs={progress.rpg.mysteryEggs}
            shinyPetIds={progress.rpg.shinyPetIds}
            totalEggsHatched={progress.rpg.totalEggsHatched ?? 0}
            petPatrol={progress.rpg.petPatrol ?? null}
            onStartPatrol={handleStartPetPatrol}
            onClaimPatrol={handleClaimPetPatrol}
            onHatchEgg={handleHatchMysteryEgg}
            onSelectPet={handleSelectPet}
            onUnlockPet={handleUnlockPet}
            onFeedPet={handleFeedPet}
            onBack={() => setScreen('WORLD_MAP')}
          />
        )}

        {screen === 'MISTAKE_BOOK' && (
          <MistakeBookView
            mistakes={progress.mistakes}
            speechRate={progress.audioPrefs.speechRate}
            mistPurification={progress.rpg.mistPurification}
            dailyShieldDone={
              progress.rpg.learningAnalytics?.dailyShieldDate === getLocalDateString() &&
              Boolean(progress.rpg.learningAnalytics?.dailyShieldDone)
            }
            onStartReview={(records) => {
              shieldReviewActiveRef.current = false;
              const words: VocabEntry[] = records.map((r) => ({
                id: r.vocabId,
                word: r.word,
                phonetic: r.phonetic,
                pos: r.pos,
                meaning: r.meaning,
                exampleEn: r.exampleEn,
                exampleZh: r.exampleZh,
                unitId: r.unitId,
                gradeId: r.gradeId,
              }));
              if (words.length === 0) return;
              setReviewWords(words);
              setActiveUnitId('__review__');
              setScreen('MAPLE_HUNT');
            }}
            onStartDailyShield={handleStartDailyShieldFromRecords}
            onStoryCompleteBonus={handleStoryCompleteBonus}
            onPurifyCorrect={handlePurifyMistakeCorrect}
            onClaimPurificationMilestone={handleClaimPurificationMilestone}
            onClearMastered={handleClearMasteredMistakes}
            onBack={() => setScreen('WORLD_MAP')}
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
            <span>语境浮岛 · 英语冒险（支持 Google 云端存档与本地备份）</span>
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
                onClick={() => setAccountOpen(true)}
                className="flex items-center gap-1 hover:text-[#1D2E25]"
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>{authUser ? `云存档（${cloudDisplayName}）` : '登录云存档'}</span>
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
              <PWAInstallButton compact />
            </div>
          </div>
        </footer>
      )}

      <NewPlayerGuideModal
        open={
          screen === 'WORLD_MAP' &&
          !progress.rpg.onboardingDone &&
          totalStars === 0 &&
          progress.rpg.level <= 1
        }
        rpg={progress.rpg}
        onSelectAvatarStyle={handleSelectAvatarStyle}
        onChangeHairColor={handleChangeHairColor}
        onStartFirstAdventure={() => {
          handleDismissOnboarding();
          const starter = allUnits[0];
          if (starter) {
            setReviewWords([]);
            setStarterWarmupActive(true);
            handleOpenUnit(starter, 'MAPLE_HUNT');
          }
        }}
        onDismiss={handleDismissOnboarding}
      />

      <OfflineIndicator />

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

      <AccountModal
        open={accountOpen}
        authReady={authReady}
        user={authUser}
        displayName={cloudDisplayName}
        progress={progress}
        syncStatus={cloudSyncStatus}
        lastSyncedAtMs={lastSyncedAtMs}
        errorMessage={cloudError}
        conflict={cloudConflict}
        onClose={() => setAccountOpen(false)}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOutAccount}
        onSaveDisplayName={handleSaveDisplayName}
        onSyncNow={handleSyncCloudNow}
        onPullFromCloud={handlePullFromCloud}
        onResolveConflictUseCloud={handleResolveConflictUseCloud}
        onResolveConflictUseLocal={handleResolveConflictUseLocal}
      />

      <DailyLuckyWheelModal
        open={luckyWheelOpen}
        canSpin={progress.rpg.lastLuckySpinDate !== getLocalDateString()}
        totalSpins={progress.rpg.totalLuckySpins ?? 0}
        onSpin={() => {
          const res = spinDailyLuckyWheel(progressRef.current, getLocalDateString());
          if (res.ok) {
            commitProgress(res.progress);
          }
          return {
            ok: res.ok,
            reason: res.reason,
            prize: res.prize,
            prizeIndex: res.prizeIndex,
          };
        }}
        onClose={() => setLuckyWheelOpen(false)}
      />

      {adventurerCardOpen && (
        <AdventurerCardModal
          progress={progress}
          derived={derived}
          activePet={activePet}
          onClose={() => setAdventurerCardOpen(false)}
        />
      )}
    </div>
  );
}
