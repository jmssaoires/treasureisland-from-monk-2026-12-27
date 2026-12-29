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
  WeatherId,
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
import { BESTIARY_SPECIES, EQUIPMENT_TEMPLATES, getEquipmentTemplate, JOBS, MAIN_QUESTS, MEDALS, SKILLS } from '../data/rpgData';
import {
  FASHION_THEMES,
  getPetStageForXp,
  PARTNER_STORY_CHAPTERS,
  PURIFICATION_MILESTONES,
  TOWER_MILESTONES,
} from '../data/depthSystemsData';
import {
  AFFIX_CARDS,
  AFFIX_WORD_RECIPES,
  ALCHEMY_MILESTONES,
  CAFE_DISHES,
  ISLAND_WEATHERS,
  STARTER_AFFIX_CARD_IDS,
} from '../data/deepExpansionData';
import {
  createInitialRpgState,
  createInitialTreehouseState,
  formatPotentialLabel,
  MAX_STARS,
  refreshDailyBountiesIfNeeded,
  rollPotentialsForRarity,
} from './rpgEngine';

const VALID_FASHION_THEME_IDS = new Set<string>(FASHION_THEMES.map((t) => t.id));
const VALID_TOWER_MILESTONES = new Set<string>(TOWER_MILESTONES.map((m) => m.id));
const VALID_PURIFY_MILESTONES = new Set<string>(PURIFICATION_MILESTONES.map((m) => m.id));
const VALID_STORY_CHAPTER_IDS = new Set<string>(PARTNER_STORY_CHAPTERS.map((c) => c.id));
const VALID_AFFIX_WORDS = new Set<string>(AFFIX_WORD_RECIPES.map((r) => r.word));
const VALID_AFFIX_CARDS = new Set<string>(AFFIX_CARDS.map((c) => c.id));
const VALID_ALCHEMY_MILESTONES = new Set<string>(ALCHEMY_MILESTONES.map((m) => m.id));
const VALID_CAFE_DISH_IDS = new Set<string>(CAFE_DISHES.map((d) => d.id));
const VALID_WEATHER_IDS = new Set<string>(ISLAND_WEATHERS.map((w) => w.id));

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
const VALID_QUEST_IDS = new Set(MAIN_QUESTS.map((q) => q.id));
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

function sanitizeStarMap(raw: unknown): Record<string, number> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.min(3, Math.floor(v));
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
    const memoryStage =
      typeof v.memoryStage === 'number' && Number.isFinite(v.memoryStage) && v.memoryStage >= 0
        ? Math.min(5, Math.floor(v.memoryStage))
        : streakCorrect >= 2
        ? 2
        : streakCorrect;
    const nextReviewAt =
      typeof v.nextReviewAt === 'number' && Number.isFinite(v.nextReviewAt) && v.nextReviewAt >= 0
        ? v.nextReviewAt
        : lastWrongAt;
    const lastReviewedAt =
      typeof v.lastReviewedAt === 'number' && Number.isFinite(v.lastReviewedAt) && v.lastReviewedAt >= 0
        ? v.lastReviewedAt
        : undefined;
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
      memoryStage,
      nextReviewAt,
      ...(lastReviewedAt !== undefined ? { lastReviewedAt } : {}),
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
  const seenUids = new Set<string>();
  const inventory: OwnedEquipment[] = rawInv
    .filter((item): item is Record<string, unknown> => isPlainObject(item))
    .filter((item) => {
      if (
        typeof item.uid !== 'string' ||
        item.uid.trim().length === 0 ||
        typeof item.templateId !== 'string' ||
        !VALID_TEMPLATE_IDS.has(item.templateId)
      ) {
        return false;
      }
      if (seenUids.has(item.uid)) return false;
      seenUids.add(item.uid);
      return true;
    })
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
    petBiscuit: sanitizeNonNegInt(rawBag.petBiscuit, fallback.consumables.petBiscuit, 999),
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
    petGrowth: (() => {
      const out: RpgState['petGrowth'] = {};
      if (isPlainObject(raw.petGrowth)) {
        for (const [petId, rec] of Object.entries(raw.petGrowth)) {
          if (!VALID_PET_IDS.has(petId) || !isPlainObject(rec)) continue;
          const xp = sanitizeNonNegInt(rec.xp, 0, 500);
          out[petId] = {
            xp,
            stage: getPetStageForXp(xp),
            fedCount: sanitizeNonNegInt(rec.fedCount, 0, 999),
          };
        }
      }
      return out;
    })(),
    starChartSlots: (() => {
      const out: [string | null, string | null, string | null] = [null, null, null];
      if (Array.isArray(raw.starChartSlots)) {
        const used = new Set<string>();
        for (let i = 0; i < 3; i++) {
          const val = raw.starChartSlots[i];
          if (
            typeof val === 'string' &&
            VALID_BESTIARY_IDS.has(val) &&
            (bestiary[val]?.cards ?? 0) > 0 &&
            !used.has(val)
          ) {
            out[i] = val;
            used.add(val);
          }
        }
      }
      return out;
    })(),
    fashionShow: (() => {
      const rawFs = isPlainObject(raw.fashionShow) ? raw.fashionShow : {};
      const bestScores = sanitizeNumberMap(rawFs.bestScores);
      const completedThemeIds = Array.isArray(rawFs.completedThemeIds)
        ? Array.from(
            new Set(
              rawFs.completedThemeIds.filter(
                (id): id is string => typeof id === 'string' && VALID_FASHION_THEME_IDS.has(id)
              )
            )
          )
        : [];
      const lookbook = Array.isArray(rawFs.lookbook)
        ? rawFs.lookbook
            .filter((e): e is Record<string, unknown> => isPlainObject(e))
            .filter(
              (e) =>
                typeof e.id === 'string' &&
                typeof e.themeId === 'string' &&
                typeof e.ootdSentenceEn === 'string'
            )
            .slice(0, 18)
            .map((e) => {
              const g: AvatarGender = e.avatarGender === 'male' ? 'male' : 'female';
              const bs =
                typeof e.avatarBaseStyle === 'string' && VALID_AVATAR_STYLES.has(e.avatarBaseStyle)
                  ? (e.avatarBaseStyle as AvatarBaseStyleId)
                  : AVATAR_GENDER_META[g].defaultStyleId;
              const rawC = isPlainObject(e.equippedCosmetics) ? e.equippedCosmetics : {};
              const grade: 'S' | 'A' | 'B' =
                e.grade === 'S' || e.grade === 'A' || e.grade === 'B' ? e.grade : 'A';
              return {
                id: String(e.id),
                themeId: String(e.themeId),
                themeTitle: typeof e.themeTitle === 'string' ? e.themeTitle : '主题穿搭秀',
                grade,
                score: sanitizeNonNegInt(e.score, 80, 100),
                ootdSentenceEn: String(e.ootdSentenceEn),
                ootdSentenceZh: typeof e.ootdSentenceZh === 'string' ? e.ootdSentenceZh : '',
                usedVoice: e.usedVoice === true,
                avatarGender: g,
                avatarBaseStyle: bs,
                hairColor:
                  typeof e.hairColor === 'string' && VALID_HAIR_COLORS.has(e.hairColor)
                    ? e.hairColor
                    : fallback.hairColor,
                equippedCosmetics: {
                  hairpiece:
                    typeof rawC.hairpiece === 'string' && VALID_COSMETIC_IDS.has(rawC.hairpiece)
                      ? (rawC.hairpiece as CosmeticVisualId)
                      : null,
                  wing:
                    typeof rawC.wing === 'string' && VALID_COSMETIC_IDS.has(rawC.wing)
                      ? (rawC.wing as CosmeticVisualId)
                      : null,
                  aura:
                    typeof rawC.aura === 'string' && VALID_COSMETIC_IDS.has(rawC.aura)
                      ? (rawC.aura as CosmeticVisualId)
                      : null,
                },
                outfitLookMode: (e.outfitLookMode === 'equipment' ? 'equipment' : 'base_style') as OutfitLookMode,
                createdAt: sanitizeNonNegInt(e.createdAt, Date.now(), Number.MAX_SAFE_INTEGER),
              };
            })
        : [];
      return {
        bestScores,
        completedThemeIds,
        lookbook,
        totalShows: sanitizeNonNegInt(rawFs.totalShows, lookbook.length, 9999),
      };
    })(),
    starTower: (() => {
      const rawSt = isPlainObject(raw.starTower) ? raw.starTower : {};
      return {
        bestFloor: sanitizeNonNegInt(rawSt.bestFloor, 0, 999),
        totalRuns: sanitizeNonNegInt(rawSt.totalRuns, 0, 9999),
        claimedMilestones: Array.isArray(rawSt.claimedMilestones)
          ? Array.from(
              new Set(
                rawSt.claimedMilestones.filter(
                  (id): id is string => typeof id === 'string' && VALID_TOWER_MILESTONES.has(id)
                )
              )
            )
          : [],
      };
    })(),
    partnerStories: (() => {
      const rawPs = isPlainObject(raw.partnerStories) ? raw.partnerStories : {};
      const rawNick = isPlainObject(rawPs.customNicknames) ? rawPs.customNicknames : {};
      const customNicknames: RpgState['partnerStories']['customNicknames'] = {};
      for (const pid of ['luna', 'moko', 'kuri'] as const) {
        if (typeof rawNick[pid] === 'string' && rawNick[pid].trim()) {
          customNicknames[pid] = String(rawNick[pid]).trim().slice(0, 16);
        }
      }
      return {
        completedChapterIds: Array.isArray(rawPs.completedChapterIds)
          ? Array.from(
              new Set(
                rawPs.completedChapterIds.filter(
                  (id): id is string => typeof id === 'string' && VALID_STORY_CHAPTER_IDS.has(id)
                )
              )
            )
          : [],
        customNicknames,
        unlockedLetters: Array.isArray(rawPs.unlockedLetters)
          ? Array.from(
              new Set(
                rawPs.unlockedLetters.filter(
                  (id): id is string => typeof id === 'string' && VALID_STORY_CHAPTER_IDS.has(id)
                )
              )
            )
          : [],
      };
    })(),
    mistPurification: (() => {
      const rawMp = isPlainObject(raw.mistPurification) ? raw.mistPurification : {};
      return {
        purifiedTotal: sanitizeNonNegInt(rawMp.purifiedTotal, 0, 9999),
        claimedMilestones: Array.isArray(rawMp.claimedMilestones)
          ? Array.from(
              new Set(
                rawMp.claimedMilestones.filter(
                  (id): id is string => typeof id === 'string' && VALID_PURIFY_MILESTONES.has(id)
                )
              )
            )
          : [],
      };
    })(),
    affixAlchemy: (() => {
      const rawAlc = isPlainObject(raw.affixAlchemy) ? raw.affixAlchemy : {};
      const unlockedCards = new Set<string>(STARTER_AFFIX_CARD_IDS);
      if (Array.isArray(rawAlc.unlockedCardIds)) {
        for (const id of rawAlc.unlockedCardIds) {
          if (typeof id === 'string' && VALID_AFFIX_CARDS.has(id)) unlockedCards.add(id);
        }
      }
      return {
        discoveredWords: Array.isArray(rawAlc.discoveredWords)
          ? Array.from(
              new Set(
                rawAlc.discoveredWords.filter(
                  (w): w is string => typeof w === 'string' && VALID_AFFIX_WORDS.has(w)
                )
              )
            )
          : [],
        unlockedCardIds: Array.from(unlockedCards),
        runsCleared: sanitizeNonNegInt(rawAlc.runsCleared, 0, 9999),
        claimedMilestones: Array.isArray(rawAlc.claimedMilestones)
          ? Array.from(
              new Set(
                rawAlc.claimedMilestones.filter(
                  (id): id is string => typeof id === 'string' && VALID_ALCHEMY_MILESTONES.has(id)
                )
              )
            )
          : [],
      };
    })(),
    treehouseCafe: (() => {
      const rawCafe = isPlainObject(raw.treehouseCafe) ? raw.treehouseCafe : {};
      const dishes = new Set<string>(CAFE_DISHES.filter((d) => d.starter).map((d) => d.id));
      if (Array.isArray(rawCafe.unlockedDishIds)) {
        for (const id of rawCafe.unlockedDishIds) {
          if (typeof id === 'string' && VALID_CAFE_DISH_IDS.has(id)) dishes.add(id);
        }
      }
      return {
        reputation: sanitizeNonNegInt(rawCafe.reputation, 0, 99999),
        unlockedDishIds: Array.from(dishes),
        totalServed: sanitizeNonNegInt(rawCafe.totalServed, 0, 99999),
        totalRevenue: sanitizeNonNegInt(rawCafe.totalRevenue, 0, 9999999),
        lastShiftDate:
          typeof rawCafe.lastShiftDate === 'string'
            ? rawCafe.lastShiftDate
            : fallback.treehouseCafe.lastShiftDate,
        shiftsToday: sanitizeNonNegInt(rawCafe.shiftsToday, 0, 999),
      };
    })(),
    islandWeather: (() => {
      const rawIw = isPlainObject(raw.islandWeather) ? raw.islandWeather : {};
      const overrideWeatherId =
        typeof rawIw.overrideWeatherId === 'string' && VALID_WEATHER_IDS.has(rawIw.overrideWeatherId)
          ? (rawIw.overrideWeatherId as WeatherId)
          : null;
      const claimedWonderWeatherId =
        typeof rawIw.claimedWonderWeatherId === 'string' &&
        VALID_WEATHER_IDS.has(rawIw.claimedWonderWeatherId)
          ? (rawIw.claimedWonderWeatherId as WeatherId)
          : null;
      const logged = new Set<WeatherId>(fallback.islandWeather.loggedWeatherIds);
      if (Array.isArray(rawIw.loggedWeatherIds)) {
        for (const id of rawIw.loggedWeatherIds) {
          if (typeof id === 'string' && VALID_WEATHER_IDS.has(id)) logged.add(id as WeatherId);
        }
      }
      return {
        overrideWeatherId,
        overrideDate: typeof rawIw.overrideDate === 'string' ? rawIw.overrideDate : '',
        lastShiftDate: typeof rawIw.lastShiftDate === 'string' ? rawIw.lastShiftDate : '',
        shiftsToday: sanitizeNonNegInt(rawIw.shiftsToday, 0, 99),
        claimedWonderDate: typeof rawIw.claimedWonderDate === 'string' ? rawIw.claimedWonderDate : '',
        claimedWonderWeatherId,
        loggedWeatherIds: Array.from(logged),
        totalWondersDone: sanitizeNonNegInt(rawIw.totalWondersDone, 0, 9999),
      };
    })(),
    learningAnalytics: (() => {
      const rawLa = isPlainObject(raw.learningAnalytics) ? raw.learningAnalytics : null;
      if (!rawLa) return fallback.learningAnalytics;
      const dateRe = /^\d{4}-\d{2}-\d{2}$/;
      const checkInDates = Array.isArray(rawLa.checkInDates)
        ? Array.from(
            new Set(
              rawLa.checkInDates.filter(
                (d): d is string => typeof d === 'string' && dateRe.test(d)
              )
            )
          )
            .sort()
            .slice(-60)
        : [];
      const weeklyLog: RpgState['learningAnalytics']['weeklyLog'] = {};
      if (isPlainObject(rawLa.weeklyLog)) {
        const keys = Object.keys(rawLa.weeklyLog)
          .filter((k) => dateRe.test(k))
          .sort()
          .slice(-14);
        for (const k of keys) {
          const entry = rawLa.weeklyLog[k];
          if (!isPlainObject(entry)) continue;
          weeklyLog[k] = {
            words: sanitizeNonNegInt(entry.words, 0, 5000),
            grammar: sanitizeNonNegInt(entry.grammar, 0, 500),
            reading: sanitizeNonNegInt(entry.reading, 0, 500),
            phonics: sanitizeNonNegInt(entry.phonics, 0, 500),
            speaking: sanitizeNonNegInt(entry.speaking, 0, 500),
            reviews: sanitizeNonNegInt(entry.reviews, 0, 5000),
          };
        }
      }
      return {
        checkInDates,
        lastCheckInRewardDate:
          typeof rawLa.lastCheckInRewardDate === 'string' && dateRe.test(rawLa.lastCheckInRewardDate)
            ? rawLa.lastCheckInRewardDate
            : '',
        streakDays: sanitizeNonNegInt(rawLa.streakDays, 0, 3650),
        bestStreakDays: sanitizeNonNegInt(rawLa.bestStreakDays, 0, 3650),
        makeupCards: sanitizeNonNegInt(rawLa.makeupCards, 1, 99),
        dailyShieldDate:
          typeof rawLa.dailyShieldDate === 'string' && dateRe.test(rawLa.dailyShieldDate)
            ? rawLa.dailyShieldDate
            : '',
        dailyShieldDone: rawLa.dailyShieldDone === true,
        weeklyLog,
        plazaLikesGivenDate:
          typeof rawLa.plazaLikesGivenDate === 'string' && dateRe.test(rawLa.plazaLikesGivenDate)
            ? rawLa.plazaLikesGivenDate
            : '',
        plazaLikesGivenToday: sanitizeNonNegInt(rawLa.plazaLikesGivenToday, 0, 50),
      };
    })(),
    mysteryEggs: (() => {
      const rawEggs = isPlainObject(raw.mysteryEggs) ? raw.mysteryEggs : null;
      const hatched = sanitizeNonNegInt(raw.totalEggsHatched, 0, 9999);
      if (!rawEggs) {
        return { meadow: hatched === 0 ? 1 : 0, starlight: 0, legendary: 0 };
      }
      return {
        meadow: sanitizeNonNegInt(rawEggs.meadow, 0, 99),
        starlight: sanitizeNonNegInt(rawEggs.starlight, 0, 99),
        legendary: sanitizeNonNegInt(rawEggs.legendary, 0, 99),
      };
    })(),
    shinyPetIds: Array.isArray(raw.shinyPetIds)
      ? Array.from(
          new Set(
            raw.shinyPetIds.filter((id): id is string => typeof id === 'string' && VALID_PET_IDS.has(id))
          )
        )
      : [],
    totalEggsHatched: sanitizeNonNegInt(raw.totalEggsHatched, 0, 9999),
    dailyMysteryShop: (() => {
      const rawShop = isPlainObject(raw.dailyMysteryShop) ? raw.dailyMysteryShop : null;
      if (!rawShop) return { date: '', boughtOfferIds: [] };
      const dateStr =
        typeof rawShop.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawShop.date)
          ? rawShop.date
          : '';
      const boughtOfferIds = Array.isArray(rawShop.boughtOfferIds)
        ? Array.from(
            new Set(
              rawShop.boughtOfferIds
                .filter((id): id is string => typeof id === 'string' && id.length <= 80)
                .slice(0, 12)
            )
          )
        : [];
      return { date: dateStr, boughtOfferIds };
    })(),
    lastLuckySpinDate:
      typeof raw.lastLuckySpinDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastLuckySpinDate)
        ? raw.lastLuckySpinDate
        : '',
    totalLuckySpins: sanitizeNonNegInt(raw.totalLuckySpins, 0, 9999),
    goldenMimicsCaught: sanitizeNonNegInt(raw.goldenMimicsCaught, 0, 9999),
    maxComboEver: sanitizeNonNegInt(raw.maxComboEver, 0, 9999),
    previewSupplyUnitIds: Array.isArray(raw.previewSupplyUnitIds)
      ? Array.from(
          new Set(
            raw.previewSupplyUnitIds
              .filter((id): id is string => typeof id === 'string' && id.length <= 80)
              .slice(0, 120)
          )
        )
      : [],
    petPatrol: (() => {
      const p = isPlainObject(raw.petPatrol) ? raw.petPatrol : null;
      if (!p) return null;
      const petId = typeof p.petId === 'string' && p.petId.length <= 60 ? p.petId : '';
      const startedAtMs =
        typeof p.startedAtMs === 'number' && Number.isFinite(p.startedAtMs) && p.startedAtMs > 0
          ? Math.floor(p.startedAtMs)
          : 0;
      const durationMin =
        typeof p.durationMin === 'number' && Number.isFinite(p.durationMin)
          ? Math.min(120, Math.max(0, Math.floor(p.durationMin)))
          : 0;
      const totalPatrols = sanitizeNonNegInt(p.totalPatrols, 0, 99999);
      return {
        petId: startedAtMs > 0 && durationMin > 0 ? petId : '',
        startedAtMs: petId && durationMin > 0 ? startedAtMs : 0,
        durationMin: petId && startedAtMs > 0 ? durationMin : 0,
        totalPatrols,
      };
    })(),
    onboardingDone:
      typeof raw.onboardingDone === 'boolean'
        ? raw.onboardingDone
        : legacyTotalStars > 0 || sanitizeNonNegInt(raw.level, 1) > 1,
    activeQuestIds: (() => {
      const completed = new Set(
        Array.isArray(raw.completedQuestIds)
          ? raw.completedQuestIds.filter(
              (q): q is string => typeof q === 'string' && VALID_QUEST_IDS.has(q)
            )
          : []
      );
      const base = Array.isArray(raw.activeQuestIds)
        ? raw.activeQuestIds.filter(
            (q): q is string => typeof q === 'string' && VALID_QUEST_IDS.has(q) && !completed.has(q)
          )
        : fallback.activeQuestIds.filter((q) => !completed.has(q));
      const merged = new Set(base);
      for (const qid of ['q_party_quest', 'q_atelier_craft', 'q_treehouse_tea', 'q_treehouse_decor']) {
        if (VALID_QUEST_IDS.has(qid) && !completed.has(qid)) merged.add(qid);
      }
      return Array.from(merged);
    })(),
    questProgress: sanitizeNumberMap(raw.questProgress),
    completedQuestIds: Array.from(
      new Set(
        Array.isArray(raw.completedQuestIds)
          ? raw.completedQuestIds.filter(
              (q): q is string => typeof q === 'string' && VALID_QUEST_IDS.has(q)
            )
          : []
      )
    ),
    dailyDate: typeof raw.dailyDate === 'string' ? raw.dailyDate : fallback.dailyDate,
    dailyBounties: dailyBounties.length > 0 ? dailyBounties : fallback.dailyBounties,
    unlockedMedals,
    equippedMedalId,
    bossCleared: sanitizeNumberMap(raw.bossCleared),
    bestiary,
    zhongkao: (() => {
      const rawZk = isPlainObject(raw.zhongkao) ? raw.zhongkao : {};
      const rawScores = isPlainObject(rawZk.clozeBestScores) ? rawZk.clozeBestScores : {};
      const clozeBestScores: Record<string, number> = {};
      for (const [k, v] of Object.entries(rawScores)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          clozeBestScores[k.slice(0, 48)] = Math.min(100, Math.floor(v));
        }
      }
      const lastTopic =
        typeof rawZk.lastEssayTopic === 'string' && rawZk.lastEssayTopic.trim()
          ? rawZk.lastEssayTopic.trim().slice(0, 120)
          : undefined;
      return {
        clozeBestScores,
        clozeCompletedCount: sanitizeNonNegInt(rawZk.clozeCompletedCount, 0, 5000),
        essaysGradedCount: sanitizeNonNegInt(rawZk.essaysGradedCount, 0, 5000),
        bestEssayScore: sanitizeNonNegInt(rawZk.bestEssayScore, 0, 15),
        ...(lastTopic ? { lastEssayTopic: lastTopic } : {}),
      };
    })(),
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
      fashionShowsDone: sanitizeNonNegInt(rawTotals.fashionShowsDone, 0),
      towerBestFloor: sanitizeNonNegInt(rawTotals.towerBestFloor, 0),
      petsEvolved: sanitizeNonNegInt(rawTotals.petsEvolved, 0),
      mistakesPurified: sanitizeNonNegInt(rawTotals.mistakesPurified, 0),
      storyChaptersRead: sanitizeNonNegInt(rawTotals.storyChaptersRead, 0),
      alchemyWordsForged: sanitizeNonNegInt(rawTotals.alchemyWordsForged, 0),
      cafeCustomersServed: sanitizeNonNegInt(rawTotals.cafeCustomersServed, 0),
      weatherWondersCompleted: sanitizeNonNegInt(rawTotals.weatherWondersCompleted, 0),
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

  const unitStars = sanitizeStarMap(raw.unitStars);
  const totalStars = getTotalStars(unitStars);
  const mistakes = sanitizeMistakes(raw.mistakes);
  const masteredMistakeCount = Object.values(mistakes).filter((m) => m.mastered).length;
  const rpg = sanitizeRpgState(raw.rpg, totalStars);
  if (rpg.mistPurification && rpg.mistPurification.purifiedTotal < masteredMistakeCount) {
    rpg.mistPurification = {
      ...rpg.mistPurification,
      purifiedTotal: masteredMistakeCount,
    };
  }

  return {
    coins,
    unitStars,
    waveStars: sanitizeStarMap(raw.waveStars),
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
    mistakes,
    customUnits: sanitizeCustomUnits(raw.customUnits),
    lastRepoUrl:
      typeof raw.lastRepoUrl === 'string' && raw.lastRepoUrl.trim()
        ? raw.lastRepoUrl
        : DEFAULT_GITHUB_REPO,
    syncedRepoLabel: typeof raw.syncedRepoLabel === 'string' ? raw.syncedRepoLabel : '',
    rpg,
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

export const EBBINGHAUS_INTERVAL_DAYS = [0, 1, 2, 4, 7, 15] as const;

export function getEbbinghausIntervalDays(stage: number): number {
  const clamped = Math.max(0, Math.min(EBBINGHAUS_INTERVAL_DAYS.length - 1, Math.floor(stage)));
  return EBBINGHAUS_INTERVAL_DAYS[clamped];
}

export function getDueMistakeRecords(
  mistakes: Record<string, MistakeRecord>,
  now = Date.now()
): MistakeRecord[] {
  return Object.values(mistakes)
    .filter((m) => {
      const stage = m.memoryStage ?? (m.mastered ? 2 : 0);
      if (stage >= 5 && m.mastered) return false;
      const dueAt = m.nextReviewAt ?? m.lastWrongAt;
      return dueAt <= now;
    })
    .sort((a, b) => {
      const dueA = a.nextReviewAt ?? a.lastWrongAt;
      const dueB = b.nextReviewAt ?? b.lastWrongAt;
      if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
      return dueA - dueB;
    });
}

export function recordMistake(
  prev: Record<string, MistakeRecord>,
  word: VocabEntry,
  unitLabel: string
): Record<string, MistakeRecord> {
  const now = Date.now();
  const existing = prev[word.id];
  const next: MistakeRecord = existing
    ? {
        ...existing,
        errorCount: existing.errorCount + 1,
        streakCorrect: 0,
        lastWrongAt: now,
        mastered: false,
        memoryStage: 0,
        nextReviewAt: now,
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
        lastWrongAt: now,
        mastered: false,
        memoryStage: 0,
        nextReviewAt: now,
      };
  return { ...prev, [word.id]: next };
}

export function recordReviewCorrect(
  prev: Record<string, MistakeRecord>,
  vocabId: string
): Record<string, MistakeRecord> {
  const existing = prev[vocabId];
  if (!existing) return prev;
  const now = Date.now();
  const streak = existing.streakCorrect + 1;
  const nextStage = Math.min(5, (existing.memoryStage ?? 0) + 1);
  const intervalDays = getEbbinghausIntervalDays(nextStage);
  const nextReviewAt = now + intervalDays * 24 * 60 * 60 * 1000;
  return {
    ...prev,
    [vocabId]: {
      ...existing,
      streakCorrect: streak,
      mastered: streak >= 2,
      memoryStage: nextStage,
      lastReviewedAt: now,
      nextReviewAt,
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
