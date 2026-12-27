import type {
  AvatarBaseStyleId,
  AvatarGender,
  BestiaryEntry,
  ConsumableBag,
  CosmeticLoadout,
  CosmeticVisualId,
  CraftMaterialsBag,
  DailyBounty,
  EquipSlot,
  EquipmentPotentialLine,
  JobId,
  MistakeRecord,
  OutfitLookMode,
  OwnedEquipment,
  PlayerProgress,
  PotentialStatKey,
  RpgState,
  TreehouseFurnitureId,
  TreehouseSlot,
  TreehouseState,
  TreehouseThemeId,
  UnitData,
  VocabEntry,
} from '../types';
import { COMPANION_PETS, DEFAULT_GITHUB_REPO } from '../data';
import {
  AVATAR_BASE_STYLES,
  AVATAR_GENDER_META,
  COSMETIC_ITEMS,
  HAIR_COLOR_PRESETS,
} from '../data/partyAtelierData';
import {
  PARTNER_AFFINITY_MILESTONES,
  TEA_SCENARIOS,
  TREEHOUSE_FURNITURE,
  TREEHOUSE_SLOTS,
  TREEHOUSE_THEMES,
} from '../data/treehouseData';
import { BESTIARY_SPECIES, EQUIPMENT_TEMPLATES, getEquipmentTemplate, JOBS, MEDALS, SKILLS } from '../data/rpgData';
import {
  createInitialRpgState,
  createInitialTreehouseState,
  formatPotentialLabel,
  MAX_STARS,
  refreshDailyBountiesIfNeeded,
  rollPotentialsForRarity,
} from './rpgEngine';

const VALID_COSMETIC_IDS = new Set<string>(COSMETIC_ITEMS.map((c) => c.id));
const VALID_HAIR_COLORS = new Set<string>(HAIR_COLOR_PRESETS.map((h) => h.hex));
const VALID_AVATAR_STYLES = new Set<string>(AVATAR_BASE_STYLES.map((s) => s.id));
const VALID_THEME_IDS = new Set<string>(TREEHOUSE_THEMES.map((t) => t.id));
const VALID_FURNITURE_IDS = new Set<string>(TREEHOUSE_FURNITURE.map((f) => f.id));
const VALID_TEA_IDS = new Set<string>(TEA_SCENARIOS.map((s) => s.id));
const VALID_AFF_REWARDS = new Set<string>(PARTNER_AFFINITY_MILESTONES.map((m) => m.rewardId));

const STORAGE_KEY = 'qihuan-english-pep-2024-v1';
const VALID_PET_IDS = new Set(COMPANION_PETS.map((p) => p.id));
const VALID_JOB_IDS = new Set(Object.keys(JOBS));
const VALID_TEMPLATE_IDS = new Set(EQUIPMENT_TEMPLATES.map((t) => t.templateId));
const VALID_MEDAL_IDS = new Set(MEDALS.map((m) => m.id));
const VALID_BESTIARY_IDS = new Set(BESTIARY_SPECIES.map((b) => b.id));
const VALID_POTENTIAL_STATS = new Set<PotentialStatKey>([
  'atkPct',
  'hpPct',
  'critPct',
  'expPct',
  'coinPct',
  'allStat',
  'mistakeGuard',
]);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function sanitizeNumberMap(raw: unknown): Record<string, number> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

function sanitizeBoolMap(raw: unknown): Record<string, boolean> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'boolean' && v) {
      out[k] = true;
    }
  }
  return out;
}

function sanitizeMistakes(raw: unknown): Record<string, MistakeRecord> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, MistakeRecord> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!isPlainObject(v)) continue;
    const vocabId = typeof v.vocabId === 'string' && v.vocabId.trim() ? v.vocabId : k;
    const word = typeof v.word === 'string' ? v.word.trim() : '';
    const meaning = typeof v.meaning === 'string' ? v.meaning.trim() : '';
    const gradeId = typeof v.gradeId === 'string' ? v.gradeId : '7A';
    if (!vocabId || !word || !meaning) continue;
    const errorCount =
      typeof v.errorCount === 'number' && Number.isFinite(v.errorCount) && v.errorCount >= 0
        ? Math.floor(v.errorCount)
        : 1;
    const streakCorrect =
      typeof v.streakCorrect === 'number' &&
      Number.isFinite(v.streakCorrect) &&
      v.streakCorrect >= 0
        ? Math.floor(v.streakCorrect)
        : 0;
    const lastWrongAt =
      typeof v.lastWrongAt === 'number' && Number.isFinite(v.lastWrongAt) && v.lastWrongAt >= 0
        ? v.lastWrongAt
        : Date.now();
    out[vocabId] = {
      vocabId,
      word,
      phonetic: typeof v.phonetic === 'string' ? v.phonetic : '',
      pos: typeof v.pos === 'string' ? v.pos : '',
      meaning,
      exampleEn: typeof v.exampleEn === 'string' ? v.exampleEn : '',
      exampleZh: typeof v.exampleZh === 'string' ? v.exampleZh : '',
      unitId: typeof v.unitId === 'string' ? v.unitId : '',
      unitLabel: typeof v.unitLabel === 'string' ? v.unitLabel : gradeId,
      gradeId: gradeId as MistakeRecord['gradeId'],
      errorCount,
      streakCorrect,
      lastWrongAt,
      mastered: Boolean(v.mastered) || streakCorrect >= 2,
    };
  }
  return out;
}

function sanitizeCustomUnits(raw: unknown): UnitData[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((u): u is UnitData => {
    if (!isPlainObject(u)) return false;
    if (typeof u.id !== 'string' || !u.id.trim()) return false;
    if (typeof u.title !== 'string' || !u.title.trim()) return false;
    if (!Array.isArray(u.words) || u.words.length === 0) return false;
    return u.words.every(
      (w) =>
        isPlainObject(w) &&
        typeof w.id === 'string' &&
        typeof w.word === 'string' &&
        w.word.trim().length > 0 &&
        typeof w.meaning === 'string' &&
        w.meaning.trim().length > 0
    );
  });
}

function sanitizeNonNegInt(v: unknown, fallback: number, max = 999999): number {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
    return Math.min(max, Math.floor(v));
  }
  return fallback;
}

function sanitizeRpgState(raw: unknown, legacyTotalStars: number): RpgState {
  const fallback = createInitialRpgState(legacyTotalStars);
  if (!isPlainObject(raw)) return fallback;

  const jobId: JobId =
    typeof raw.jobId === 'string' && VALID_JOB_IDS.has(raw.jobId)
      ? (raw.jobId as JobId)
      : 'beginner';

  const rawStats = isPlainObject(raw.baseStats) ? raw.baseStats : {};
  const baseStats = {
    str: Math.max(5, sanitizeNonNegInt(rawStats.str, 5, 300)),
    int: Math.max(5, sanitizeNonNegInt(rawStats.int, 5, 300)),
    dex: Math.max(5, sanitizeNonNegInt(rawStats.dex, 5, 300)),
    luk: Math.max(5, sanitizeNonNegInt(rawStats.luk, 5, 300)),
  };

  const rawInv = Array.isArray(raw.inventory) ? raw.inventory : [];
  const inventory: OwnedEquipment[] = rawInv
    .filter((item): item is Record<string, unknown> => isPlainObject(item))
    .filter(
      (item) =>
        typeof item.uid === 'string' &&
        item.uid.trim().length > 0 &&
        typeof item.templateId === 'string' &&
        VALID_TEMPLATE_IDS.has(item.templateId)
    )
    .map((item) => {
      const tpl = getEquipmentTemplate(String(item.templateId));
      const rawPots = Array.isArray(item.potentials) ? item.potentials : null;
      const sanitizedPots: EquipmentPotentialLine[] = rawPots
        ? rawPots
            .filter((p): p is Record<string, unknown> => isPlainObject(p))
            .filter(
              (p) =>
                typeof p.stat === 'string' &&
                VALID_POTENTIAL_STATS.has(p.stat as PotentialStatKey) &&
                typeof p.value === 'number' &&
                Number.isFinite(p.value) &&
                p.value > 0
            )
            .slice(0, 3)
            .map((p) => {
              const stat = p.stat as PotentialStatKey;
              const value = Math.min(35, Math.max(1, Math.floor(p.value as number)));
              const tier =
                p.tier === 'legendary' || p.tier === 'epic' || p.tier === 'rare'
                  ? p.tier
                  : 'rare';
              return {
                stat,
                value,
                tier,
                label: formatPotentialLabel(stat, value),
              };
            })
        : [];

      return {
        uid: String(item.uid),
        templateId: String(item.templateId),
        stars: sanitizeNonNegInt(item.stars, 0, MAX_STARS),
        pityCount: sanitizeNonNegInt(item.pityCount, 0, 10),
        obtainedAt: sanitizeNonNegInt(item.obtainedAt, Date.now(), Number.MAX_SAFE_INTEGER),
        potentials: sanitizedPots.length > 0 ? sanitizedPots : rollPotentialsForRarity(tpl.rarity),
      };
    });

  const finalInventory = inventory.length > 0 ? inventory : fallback.inventory;
  const invByUid = new Map(finalInventory.map((i) => [i.uid, i]));

  const rawEq = isPlainObject(raw.equipped) ? raw.equipped : {};
  const pickEquipped = (slot: EquipSlot): string | null => {
    const val = rawEq[slot];
    if (typeof val === 'string') {
      const found = invByUid.get(val);
      if (found && getEquipmentTemplate(found.templateId).slot === slot) {
        return val;
      }
    }
    return inventory.length === 0 ? fallback.equipped[slot] : null;
  };

  const rawBag = isPlainObject(raw.consumables) ? raw.consumables : {};
  const consumables: ConsumableBag = {
    hpPotion: sanitizeNonNegInt(rawBag.hpPotion, fallback.consumables.hpPotion, 999),
    mpPotion: sanitizeNonNegInt(rawBag.mpPotion, fallback.consumables.mpPotion, 999),
    expCharm: sanitizeNonNegInt(rawBag.expCharm, fallback.consumables.expCharm, 999),
    starScroll: sanitizeNonNegInt(rawBag.starScroll, fallback.consumables.starScroll, 999),
    shieldScroll: sanitizeNonNegInt(rawBag.shieldScroll, fallback.consumables.shieldScroll, 999),
    resetScroll: sanitizeNonNegInt(rawBag.resetScroll, fallback.consumables.resetScroll, 999),
    potentialCube: sanitizeNonNegInt(rawBag.potentialCube, fallback.consumables.potentialCube, 999),
  };

  const rawDailies = Array.isArray(raw.dailyBounties) ? raw.dailyBounties : [];
  const dailyBounties: DailyBounty[] = rawDailies
    .filter((b): b is Record<string, unknown> => isPlainObject(b))
    .filter((b) => typeof b.id === 'string' && typeof b.title === 'string')
    .map((b) => ({
      id: String(b.id),
      title: String(b.title),
      objectiveType: (typeof b.objectiveType === 'string' ? b.objectiveType : 'monster_kill') as DailyBounty['objectiveType'],
      targetCount: Math.max(1, sanitizeNonNegInt(b.targetCount, 5, 100)),
      progress: sanitizeNonNegInt(b.progress, 0, 100),
      rewardExp: sanitizeNonNegInt(b.rewardExp, 100, 2000),
      rewardCoins: sanitizeNonNegInt(b.rewardCoins, 80, 2000),
      rewardStarScrolls: sanitizeNonNegInt(b.rewardStarScrolls, 1, 20),
      claimed: b.claimed === true,
    }));

  const unlockedMedals = Array.isArray(raw.unlockedMedals)
    ? Array.from(
        new Set(
          raw.unlockedMedals.filter(
            (id): id is string => typeof id === 'string' && VALID_MEDAL_IDS.has(id)
          )
        )
      )
    : [];

  const equippedMedalId =
    typeof raw.equippedMedalId === 'string' && unlockedMedals.includes(raw.equippedMedalId)
      ? raw.equippedMedalId
      : null;

  const rawTotals = isPlainObject(raw.totals) ? raw.totals : {};
  const rawMats = isPlainObject(raw.materials) ? raw.materials : {};
  const materials: CraftMaterialsBag = {
    starRibbon: sanitizeNonNegInt(rawMats.starRibbon, fallback.materials.starRibbon, 999),
    melodyCrystal: sanitizeNonNegInt(rawMats.melodyCrystal, fallback.materials.melodyCrystal, 999),
    moonDew: sanitizeNonNegInt(rawMats.moonDew, fallback.materials.moonDew, 999),
  };

  const unlockedCosmetics: CosmeticVisualId[] = Array.isArray(raw.unlockedCosmetics)
    ? Array.from(
        new Set(
          raw.unlockedCosmetics.filter(
            (id): id is CosmeticVisualId => typeof id === 'string' && VALID_COSMETIC_IDS.has(id)
          )
        )
      )
    : [];

  const rawEqCos = isPlainObject(raw.equippedCosmetics) ? raw.equippedCosmetics : {};
  const pickCosmetic = (slot: keyof CosmeticLoadout): CosmeticVisualId | null => {
    const v = rawEqCos[slot];
    if (typeof v === 'string' && unlockedCosmetics.includes(v as CosmeticVisualId)) {
      const def = COSMETIC_ITEMS.find((c) => c.id === v);
      if (def && def.slot === slot) return v as CosmeticVisualId;
    }
    return null;
  };

  const hairColor =
    typeof raw.hairColor === 'string' && VALID_HAIR_COLORS.has(raw.hairColor)
      ? raw.hairColor
      : fallback.hairColor;

  const avatarGender: AvatarGender =
    raw.avatarGender === 'male' || raw.avatarGender === 'female'
      ? raw.avatarGender
      : fallback.avatarGender;

  const rawBaseStyle =
    typeof raw.avatarBaseStyle === 'string' && VALID_AVATAR_STYLES.has(raw.avatarBaseStyle)
      ? (raw.avatarBaseStyle as AvatarBaseStyleId)
      : null;
  const matchedStyle = rawBaseStyle
    ? AVATAR_BASE_STYLES.find((s) => s.id === rawBaseStyle)
    : null;
  const avatarBaseStyle: AvatarBaseStyleId =
    matchedStyle && matchedStyle.gender === avatarGender
      ? matchedStyle.id
      : AVATAR_GENDER_META[avatarGender].defaultStyleId;

  const outfitLookMode: OutfitLookMode =
    raw.outfitLookMode === 'equipment' || raw.outfitLookMode === 'base_style'
      ? raw.outfitLookMode
      : fallback.outfitLookMode;

  const hideBattleHat: boolean =
    typeof raw.hideBattleHat === 'boolean' ? raw.hideBattleHat : fallback.hideBattleHat;

  const bestiary: Record<string, BestiaryEntry> = (() => {
    const out: Record<string, BestiaryEntry> = {};
    if (isPlainObject(raw.bestiary)) {
      for (const [id, entry] of Object.entries(raw.bestiary)) {
        if (!VALID_BESTIARY_IDS.has(id) || !isPlainObject(entry)) continue;
        out[id] = {
          kills: sanitizeNonNegInt(entry.kills, 0, 99999),
          cards: sanitizeNonNegInt(entry.cards, 0, 99),
        };
      }
    }
    return out;
  })();

  const treehouse: TreehouseState = (() => {
    const defTh = createInitialTreehouseState(fallback.dailyDate);
    if (!isPlainObject(raw.treehouse)) return defTh;
    const rt = raw.treehouse;
    const unlockedThemes = Array.from(
      new Set<TreehouseThemeId>([
        'theme_meadow_wood',
        ...(Array.isArray(rt.unlockedThemes)
          ? rt.unlockedThemes.filter(
              (id): id is TreehouseThemeId => typeof id === 'string' && VALID_THEME_IDS.has(id)
            )
          : []),
      ])
    );
    const themeId: TreehouseThemeId =
      typeof rt.themeId === 'string' && unlockedThemes.includes(rt.themeId as TreehouseThemeId)
        ? (rt.themeId as TreehouseThemeId)
        : 'theme_meadow_wood';

    const unlockedFurniture = Array.from(
      new Set<TreehouseFurnitureId>([
        ...defTh.unlockedFurniture,
        ...(Array.isArray(rt.unlockedFurniture)
          ? rt.unlockedFurniture.filter(
              (id): id is TreehouseFurnitureId =>
                typeof id === 'string' && VALID_FURNITURE_IDS.has(id)
            )
          : []),
      ])
    );

    const rawPlaced = isPlainObject(rt.placedFurniture) ? rt.placedFurniture : {};
    const placedFurniture = { ...defTh.placedFurniture };
    for (const slot of TREEHOUSE_SLOTS) {
      const val = rawPlaced[slot as TreehouseSlot];
      if (val === null) {
        placedFurniture[slot] = null;
      } else if (
        typeof val === 'string' &&
        unlockedFurniture.includes(val as TreehouseFurnitureId)
      ) {
        const fDef = TREEHOUSE_FURNITURE.find((f) => f.id === val);
        if (fDef && fDef.slot === slot) {
          placedFurniture[slot] = val as TreehouseFurnitureId;
        }
      }
    }

    const rawAff = isPlainObject(rt.partnerAffinity) ? rt.partnerAffinity : {};
    const displayedBestiaryIds = Array.isArray(rt.displayedBestiaryIds)
      ? Array.from(
          new Set(
            rt.displayedBestiaryIds.filter(
              (id): id is string =>
                typeof id === 'string' &&
                VALID_BESTIARY_IDS.has(id) &&
                (bestiary[id]?.cards ?? 0) > 0
            )
          )
        ).slice(0, 3)
      : [];

    const claimedAffinityRewards = Array.isArray(rt.claimedAffinityRewards)
      ? Array.from(
          new Set(
            rt.claimedAffinityRewards.filter(
              (id): id is string => typeof id === 'string' && VALID_AFF_REWARDS.has(id)
            )
          )
        )
      : [];

    const teaChatsCompletedIds = Array.isArray(rt.teaChatsCompletedIds)
      ? Array.from(
          new Set(
            rt.teaChatsCompletedIds.filter(
              (id): id is string => typeof id === 'string' && VALID_TEA_IDS.has(id)
            )
          )
        )
      : [];

    return {
      themeId,
      unlockedThemes,
      unlockedFurniture,
      placedFurniture,
      displayedBestiaryIds,
      partnerAffinity: {
        luna: sanitizeNonNegInt(rawAff.luna, 0, 9999),
        moko: sanitizeNonNegInt(rawAff.moko, 0, 9999),
        kuri: sanitizeNonNegInt(rawAff.kuri, 0, 9999),
      },
      claimedAffinityRewards,
      teaChatsCompletedIds,
      dailyTeaDate: typeof rt.dailyTeaDate === 'string' ? rt.dailyTeaDate : defTh.dailyTeaDate,
      dailyTeaCount: sanitizeNonNegInt(rt.dailyTeaCount, 0, 99),
    };
  })();

  const sanitized: RpgState = {
    level: Math.max(1, sanitizeNonNegInt(raw.level, fallback.level, 50)),
    exp: sanitizeNonNegInt(raw.exp, 0, 1000000),
    jobId,
    apAvailable: sanitizeNonNegInt(raw.apAvailable, fallback.apAvailable, 500),
    spAvailable: sanitizeNonNegInt(raw.spAvailable, fallback.spAvailable, 200),
    baseStats,
    skillLevels: (() => {
      const merged: Record<string, number> = { ...fallback.skillLevels };
      for (const [sid, lv] of Object.entries(sanitizeNumberMap(raw.skillLevels))) {
        const sk = SKILLS[sid];
        if (sk) {
          merged[sid] = Math.min(sk.maxLevel, Math.max(0, lv));
        }
      }
      return merged;
    })(),
    equipped: {
      weapon: pickEquipped('weapon'),
      hat: pickEquipped('hat'),
      cape: pickEquipped('cape'),
      outfit: pickEquipped('outfit'),
    },
    inventory: finalInventory,
    consumables,
    materials,
    unlockedCosmetics,
    equippedCosmetics: {
      hairpiece: pickCosmetic('hairpiece'),
      wing: pickCosmetic('wing'),
      aura: pickCosmetic('aura'),
    },
    hairColor,
    avatarGender,
    avatarBaseStyle,
    outfitLookMode,
    hideBattleHat,
    pqCleared: sanitizeNumberMap(raw.pqCleared),
    treehouse,
    activeQuestIds: (() => {
      const completed = Array.isArray(raw.completedQuestIds)
        ? raw.completedQuestIds.filter((q): q is string => typeof q === 'string')
        : [];
      const base = Array.isArray(raw.activeQuestIds)
        ? raw.activeQuestIds.filter((q): q is string => typeof q === 'string')
        : fallback.activeQuestIds;
      const merged = new Set(base);
      for (const qid of ['q_party_quest', 'q_atelier_craft', 'q_treehouse_tea', 'q_treehouse_decor']) {
        if (!completed.includes(qid)) merged.add(qid);
      }
      return Array.from(merged);
    })(),
    questProgress: sanitizeNumberMap(raw.questProgress),
    completedQuestIds: Array.isArray(raw.completedQuestIds)
      ? raw.completedQuestIds.filter((q): q is string => typeof q === 'string')
      : [],
    dailyDate: typeof raw.dailyDate === 'string' ? raw.dailyDate : fallback.dailyDate,
    dailyBounties: dailyBounties.length > 0 ? dailyBounties : fallback.dailyBounties,
    unlockedMedals,
    equippedMedalId,
    bossCleared: sanitizeNumberMap(raw.bossCleared),
    bestiary,
    totals: {
      monstersDefeated: sanitizeNonNegInt(rawTotals.monstersDefeated, 0),
      bossesDefeated: sanitizeNonNegInt(rawTotals.bossesDefeated, 0),
      maxCombo: sanitizeNonNegInt(rawTotals.maxCombo, 0),
      starForcesDone: sanitizeNonNegInt(rawTotals.starForcesDone, 0),
      mistakesReviewed: sanitizeNonNegInt(rawTotals.mistakesReviewed, 0),
      questsCompleted: sanitizeNonNegInt(rawTotals.questsCompleted, 0),
      jumpQuestsCleared: sanitizeNonNegInt(rawTotals.jumpQuestsCleared, 0),
      cubesUsed: sanitizeNonNegInt(rawTotals.cubesUsed, 0),
      speakingPassed: sanitizeNonNegInt(rawTotals.speakingPassed, 0),
      speakingPerfectCount: sanitizeNonNegInt(rawTotals.speakingPerfectCount, 0),
      partyQuestsCleared: sanitizeNonNegInt(rawTotals.partyQuestsCleared, 0),
      cosmeticsCrafted: sanitizeNonNegInt(rawTotals.cosmeticsCrafted, 0),
      teaChatsCompleted: sanitizeNonNegInt(rawTotals.teaChatsCompleted, 0),
      furnitureCrafted: sanitizeNonNegInt(rawTotals.furnitureCrafted, 0),
    },
  };

  return refreshDailyBountiesIfNeeded(sanitized);
}

export function createDefaultProgress(): PlayerProgress {
  return {
    coins: 120,
    unitStars: {},
    waveStars: {},
    grammarCleared: {},
    readingCleared: {},
    phonicsCleared: {},
    arenaCleared: {},
    unlockedPets: ['xingli'],
    activePetId: 'xingli',
    freeExploreMode: false,
    audioPrefs: {
      bgmEnabled: false,
      sfxEnabled: true,
      speechRate: 0.92,
    },
    mistakes: {},
    customUnits: [],
    lastRepoUrl: DEFAULT_GITHUB_REPO,
    syncedRepoLabel: '',
    rpg: createInitialRpgState(0),
  };
}

export const DEFAULT_PROGRESS: PlayerProgress = createDefaultProgress();

export function sanitizeProgress(raw: unknown): PlayerProgress {
  const defaults = createDefaultProgress();
  if (!isPlainObject(raw)) return defaults;
  const coins =
    typeof raw.coins === 'number' && Number.isFinite(raw.coins) && raw.coins >= 0
      ? Math.floor(raw.coins)
      : defaults.coins;

  const rawPets = Array.isArray(raw.unlockedPets) ? raw.unlockedPets : [];
  const validPets = Array.from(
    new Set(rawPets.filter((id): id is string => typeof id === 'string' && VALID_PET_IDS.has(id)))
  );
  if (!validPets.includes('xingli')) validPets.unshift('xingli');

  const activePetId =
    typeof raw.activePetId === 'string' && validPets.includes(raw.activePetId)
      ? raw.activePetId
      : 'xingli';

  const rawAudio = isPlainObject(raw.audioPrefs) ? raw.audioPrefs : {};
  const rawRate = rawAudio.speechRate;
  const speechRate =
    typeof rawRate === 'number' && Number.isFinite(rawRate)
      ? Math.max(0.65, Math.min(1.25, rawRate))
      : DEFAULT_PROGRESS.audioPrefs.speechRate;

  const unitStars = sanitizeNumberMap(raw.unitStars);
  const totalStars = getTotalStars(unitStars);

  return {
    coins,
    unitStars,
    waveStars: sanitizeNumberMap(raw.waveStars),
    grammarCleared: sanitizeBoolMap(raw.grammarCleared),
    readingCleared: sanitizeBoolMap(raw.readingCleared),
    phonicsCleared: sanitizeBoolMap(raw.phonicsCleared),
    arenaCleared: sanitizeBoolMap(raw.arenaCleared),
    unlockedPets: validPets,
    activePetId,
    freeExploreMode: raw.freeExploreMode === true,
    audioPrefs: {
      bgmEnabled: rawAudio.bgmEnabled === true,
      sfxEnabled: typeof rawAudio.sfxEnabled === 'boolean' ? rawAudio.sfxEnabled : true,
      speechRate,
    },
    mistakes: sanitizeMistakes(raw.mistakes),
    customUnits: sanitizeCustomUnits(raw.customUnits),
    lastRepoUrl:
      typeof raw.lastRepoUrl === 'string' && raw.lastRepoUrl.trim()
        ? raw.lastRepoUrl
        : DEFAULT_GITHUB_REPO,
    syncedRepoLabel: typeof raw.syncedRepoLabel === 'string' ? raw.syncedRepoLabel : '',
    rpg: sanitizeRpgState(raw.rpg, totalStars),
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getTotalStars(unitStars: Record<string, number>): number {
  return Object.values(unitStars).reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
}

export function recordMistake(
  prev: Record<string, MistakeRecord>,
  word: VocabEntry,
  unitLabel: string
): Record<string, MistakeRecord> {
  const existing = prev[word.id];
  const next: MistakeRecord = existing
    ? {
        ...existing,
        errorCount: existing.errorCount + 1,
        streakCorrect: 0,
        lastWrongAt: Date.now(),
        mastered: false,
      }
    : {
        vocabId: word.id,
        word: word.word,
        phonetic: word.phonetic,
        pos: word.pos,
        meaning: word.meaning,
        exampleEn: word.exampleEn,
        exampleZh: word.exampleZh,
        unitId: word.unitId,
        unitLabel,
        gradeId: word.gradeId,
        errorCount: 1,
        streakCorrect: 0,
        lastWrongAt: Date.now(),
        mastered: false,
      };
  return { ...prev, [word.id]: next };
}

export function recordReviewCorrect(
  prev: Record<string, MistakeRecord>,
  vocabId: string
): Record<string, MistakeRecord> {
  const existing = prev[vocabId];
  if (!existing) return prev;
  const streak = existing.streakCorrect + 1;
  return {
    ...prev,
    [vocabId]: {
      ...existing,
      streakCorrect: streak,
      mastered: streak >= 2,
    },
  };
}

export function exportProgressJson(progress: PlayerProgress): void {
  const blob = new Blob([JSON.stringify(progress, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `语境浮岛冒险进度_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function mergeCustomUnits(existing: UnitData[], incoming: UnitData[]): UnitData[] {
  const byId = new Map<string, UnitData>();
  existing.forEach((u) => byId.set(u.id, u));
  incoming.forEach((u) => byId.set(u.id, u));
  return Array.from(byId.values());
}
