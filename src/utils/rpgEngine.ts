import type {
  ActiveSetBonus,
  BaseStats,
  BestiaryBonusSummary,
  CompanionPet,
  CosmeticVisualId,
  CraftMaterialsBag,
  DailyStudyLogEntry,
  DerivedStats,
  EquipSlot,
  EquipmentPotentialLine,
  EquipmentSetId,
  EquipmentTemplate,
  BonusFlipRewardKind,
  ItemRarity,
  JobId,
  LootDropSummary,
  LuckyWheelPrizeKind,
  MysteryEggTier,
  MysteryEggsBag,
  OwnedEquipment,
  PartnerId,
  PetEvolutionBonusSummary,
  PetGrowthRecord,
  PlayerProgress,
  PotentialStatKey,
  QuestDef,
  QuestObjectiveType,
  RpgState,
  StarChartArchetype,
  StarChartBonusSummary,
  StatKey,
  TreehouseFurnitureId,
  TreehouseSlot,
  TreehouseState,
  TreehouseThemeId,
  FashionShowEntry,
  WeatherId,
} from '../types';
import {
  AFFIX_CARDS,
  AFFIX_WORD_RECIPES,
  ALCHEMY_MILESTONES,
  CAFE_DISHES,
  getCafePrestigeInfo,
  getNaturalWeatherForNow,
  STARTER_AFFIX_CARD_IDS,
  WEATHER_BY_ID,
} from '../data/deepExpansionData';
import {
  FASHION_THEMES,
  getPetStageForXp,
  PARTNER_STORY_CHAPTERS,
  PET_BISCUIT_XP,
  PET_EVOLUTION_STAGES,
  PET_SKILLS_BY_ID,
  PURIFICATION_MILESTONES,
  STAR_CHART_EFFECTS,
  STAR_CHART_RESONANCES,
  TOWER_MILESTONES,
} from '../data/depthSystemsData';
import { getCosmeticById } from '../data/partyAtelierData';
import {
  getDailyMysteryShopOffers,
  LUCKY_WHEEL_PRIZES,
  MYSTERY_EGG_META,
  type LuckyWheelPrizeDef,
} from '../data/funGameData';
import {
  getPartnerAffinityInfo,
  getTreehouseFurnitureById,
  getTreehouseThemeById,
  PARTNER_AFFINITY_MILESTONES,
  TREEHOUSE_SLOTS,
} from '../data/treehouseData';
import {
  BESTIARY_SPECIES,
  EQUIPMENT_SETS,
  EQUIPMENT_TEMPLATES,
  JOBS,
  MAIN_QUESTS,
  MEDALS,
  SKILLS,
  generateDailyBounties,
  getEquipmentTemplate,
  getLocalDateString,
  getMedalById,
  getTier2JobFor,
  getTier3JobFor,
} from '../data/rpgData';

export const MAX_STARS = 10;

export function expRequiredForLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  return Math.round(90 + (safeLv - 1) * 55 + Math.pow(safeLv - 1, 1.55) * 18);
}

export function formatPotentialLabel(stat: PotentialStatKey, value: number): string {
  switch (stat) {
    case 'atkPct':
      return `攻击力 +${value}%`;
    case 'hpPct':
      return `最大生命 +${value}%`;
    case 'critPct':
      return `暴击率 +${value}%`;
    case 'expPct':
      return `答题 EXP +${value}%`;
    case 'coinPct':
      return `枫币掉落 +${value}%`;
    case 'allStat':
      return `全属性 +${value}`;
    case 'mistakeGuard':
      return `答错免伤几率 +${value}%`;
  }
}

export function rollPotentialsForRarity(rarity: ItemRarity): EquipmentPotentialLine[] {
  const lineCount = rarity === 'common' ? 1 : rarity === 'rare' ? 2 : 3;
  const statsPool: PotentialStatKey[] = [
    'atkPct',
    'hpPct',
    'critPct',
    'expPct',
    'coinPct',
    'allStat',
    'mistakeGuard',
  ];

  const lines: EquipmentPotentialLine[] = [];
  for (let i = 0; i < lineCount; i++) {
    const stat = statsPool[Math.floor(Math.random() * statsPool.length)];
    const r = Math.random();
    let tier: 'rare' | 'epic' | 'legendary' = 'rare';
    if (rarity === 'legendary') {
      tier = i === 0 || r < 0.42 ? 'legendary' : r < 0.85 ? 'epic' : 'rare';
    } else if (rarity === 'epic') {
      tier = r < 0.2 ? 'legendary' : i === 0 || r < 0.72 ? 'epic' : 'rare';
    } else if (rarity === 'rare') {
      tier = r < 0.3 ? 'epic' : 'rare';
    }

    const tierMult = tier === 'legendary' ? 3 : tier === 'epic' ? 2 : 1;
    let value = 3;
    switch (stat) {
      case 'atkPct':
        value = 3 * tierMult + Math.floor(Math.random() * 2);
        break;
      case 'hpPct':
        value = 4 * tierMult + Math.floor(Math.random() * 3);
        break;
      case 'critPct':
        value = 2 * tierMult + 1;
        break;
      case 'expPct':
        value = 4 * tierMult + 1;
        break;
      case 'coinPct':
        value = 4 * tierMult + 2;
        break;
      case 'allStat':
        value = 2 * tierMult;
        break;
      case 'mistakeGuard':
        value = 3 * tierMult + 1;
        break;
    }

    lines.push({
      stat,
      value,
      tier,
      label: formatPotentialLabel(stat, value),
    });
  }
  return lines;
}

let equipUidSeq = 0;

export function createOwnedEquipment(templateId: string, stars = 0): OwnedEquipment {
  const tpl = getEquipmentTemplate(templateId);
  equipUidSeq += 1;
  return {
    uid: `eq_${Date.now().toString(36)}_${equipUidSeq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    templateId,
    stars: Math.max(0, Math.min(MAX_STARS, stars)),
    pityCount: 0,
    obtainedAt: Date.now(),
    potentials: rollPotentialsForRarity(tpl.rarity),
  };
}

export function createInitialTreehouseState(today = getLocalDateString()): TreehouseState {
  return {
    themeId: 'theme_meadow_wood',
    unlockedThemes: ['theme_meadow_wood'],
    unlockedFurniture: [
      'furn_tea_honey',
      'furn_win_ivy',
      'furn_shelf_oak',
      'furn_trophy_wood',
    ],
    placedFurniture: {
      tea_table: 'furn_tea_honey',
      window_decor: 'furn_win_ivy',
      bookshelf: 'furn_shelf_oak',
      rug: null,
      music_box: null,
      trophy_shelf: 'furn_trophy_wood',
    },
    displayedBestiaryIds: [],
    partnerAffinity: {
      luna: 0,
      moko: 0,
      kuri: 0,
    },
    claimedAffinityRewards: [],
    teaChatsCompletedIds: [],
    dailyTeaDate: today,
    dailyTeaCount: 0,
  };
}

export function createInitialRpgState(legacyTotalStars = 0): RpgState {
  const starterWeapon = createOwnedEquipment('wp_wood_sword', 0);
  const starterHat = createOwnedEquipment('hat_leaf_cap', 0);
  const starterOutfit = createOwnedEquipment('out_novice', 0);
  const starterCape = createOwnedEquipment('cape_cloth', 0);

  // Gracefully grant starter levels to returning players who already earned stars
  const bonusLv = Math.min(6, Math.floor(legacyTotalStars / 6));
  const level = 1 + bonusLv;
  const apAvailable = 4 + bonusLv * 5;
  const spAvailable = 1 + bonusLv * 2;
  const today = getLocalDateString();

  return {
    level,
    exp: 0,
    jobId: 'beginner',
    apAvailable,
    spAvailable,
    baseStats: { str: 5, int: 5, dex: 5, luk: 5 },
    skillLevels: {
      maple_strike: 1,
      wind_hop: 1,
      curious_heart: 1,
    },
    equipped: {
      weapon: starterWeapon.uid,
      hat: starterHat.uid,
      outfit: starterOutfit.uid,
      cape: starterCape.uid,
    },
    inventory: [starterWeapon, starterHat, starterOutfit, starterCape],
    consumables: {
      hpPotion: 5,
      mpPotion: 4,
      expCharm: 1,
      starScroll: 3,
      shieldScroll: 2,
      resetScroll: 1,
      potentialCube: 2,
      petBiscuit: 3,
    },
    materials: {
      starRibbon: 2,
      melodyCrystal: 0,
      moonDew: 0,
    },
    unlockedCosmetics: [],
    equippedCosmetics: {
      hairpiece: null,
      wing: null,
      aura: null,
    },
    hairColor: '#5C3D2E',
    avatarGender: 'female',
    avatarBaseStyle: 'female_cute',
    outfitLookMode: 'base_style',
    hideBattleHat: true,
    pqCleared: {},
    treehouse: createInitialTreehouseState(today),
    petGrowth: {},
    starChartSlots: [null, null, null],
    fashionShow: {
      bestScores: {},
      completedThemeIds: [],
      lookbook: [],
      totalShows: 0,
    },
    starTower: {
      bestFloor: 0,
      totalRuns: 0,
      claimedMilestones: [],
    },
    partnerStories: {
      completedChapterIds: [],
      customNicknames: {},
      unlockedLetters: [],
    },
    mistPurification: {
      purifiedTotal: 0,
      claimedMilestones: [],
    },
    affixAlchemy: {
      discoveredWords: [],
      unlockedCardIds: [...STARTER_AFFIX_CARD_IDS],
      runsCleared: 0,
      claimedMilestones: [],
    },
    treehouseCafe: {
      reputation: 0,
      unlockedDishIds: CAFE_DISHES.filter((d) => d.starter).map((d) => d.id),
      totalServed: 0,
      totalRevenue: 0,
      lastShiftDate: today,
      shiftsToday: 0,
    },
    islandWeather: {
      overrideWeatherId: null,
      overrideDate: '',
      lastShiftDate: '',
      shiftsToday: 0,
      claimedWonderDate: '',
      claimedWonderWeatherId: null,
      loggedWeatherIds: [getNaturalWeatherForNow()],
      totalWondersDone: 0,
    },
    learningAnalytics: {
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
    },
    mysteryEggs: { meadow: 1, starlight: 0, legendary: 0 },
    shinyPetIds: [],
    totalEggsHatched: 0,
    dailyMysteryShop: { date: '', boughtOfferIds: [] },
    lastLuckySpinDate: '',
    totalLuckySpins: 0,
    goldenMimicsCaught: 0,
    maxComboEver: 0,
    previewSupplyUnitIds: [],
    petPatrol: null,
    onboardingDone: legacyTotalStars > 0,
    activeQuestIds: [
      'q_first_hunt',
      'q_job_advance',
      'q_star_force_forge',
      'q_mistake_hunter',
      'q_jump_tower',
      'q_voice_chant',
      'q_party_quest',
      'q_atelier_craft',
      'q_treehouse_tea',
      'q_treehouse_decor',
    ],
    questProgress: {},
    completedQuestIds: [],
    dailyDate: today,
    dailyBounties: generateDailyBounties(today),
    unlockedMedals: [],
    equippedMedalId: null,
    bossCleared: {},
    bestiary: {},
    zhongkao: {
      clozeBestScores: {},
      clozeCompletedCount: 0,
      essaysGradedCount: 0,
      bestEssayScore: 0,
    },
    totals: {
      monstersDefeated: 0,
      bossesDefeated: 0,
      maxCombo: 0,
      starForcesDone: 0,
      mistakesReviewed: 0,
      questsCompleted: 0,
      jumpQuestsCleared: 0,
      cubesUsed: 0,
      speakingPassed: 0,
      speakingPerfectCount: 0,
      partyQuestsCleared: 0,
      cosmeticsCrafted: 0,
      teaChatsCompleted: 0,
      furnitureCrafted: 0,
      fashionShowsDone: 0,
      towerBestFloor: 0,
      petsEvolved: 0,
      mistakesPurified: 0,
      storyChaptersRead: 0,
      alchemyWordsForged: 0,
      cafeCustomersServed: 0,
      weatherWondersCompleted: 0,
    },
  };
}

/* ── Equipment Stat Scaling with Star Force ───────────────────────────────── */

export function getEquipmentEffectiveStats(item: OwnedEquipment): {
  stats: BaseStats;
  bonusHp: number;
  bonusAtk: number;
} {
  const tpl = getEquipmentTemplate(item.templateId);
  const s = item.stars;
  const rarityMult =
    tpl.rarity === 'legendary' ? 1.5 : tpl.rarity === 'epic' ? 1.25 : tpl.rarity === 'rare' ? 1.1 : 1;

  // Each star adds flat stats + attack/HP depending on slot
  const starAll = Math.floor(s * 0.65 * rarityMult);
  const starPrimary = Math.round(s * 1.1 * rarityMult);

  const stats: BaseStats = {
    str: (tpl.baseStats.str ?? 0) + starAll + (tpl.slot === 'weapon' && tpl.branchHint === 'warrior' ? starPrimary : 0),
    int: (tpl.baseStats.int ?? 0) + starAll + (tpl.slot === 'weapon' && tpl.branchHint === 'mage' ? starPrimary : 0),
    dex: (tpl.baseStats.dex ?? 0) + starAll + (tpl.slot === 'weapon' && tpl.branchHint === 'archer' ? starPrimary : 0),
    luk: (tpl.baseStats.luk ?? 0) + starAll + (tpl.slot === 'weapon' && tpl.branchHint === 'thief' ? starPrimary : 0),
  };

  const bonusHp = (tpl.bonusHp ?? 0) + (tpl.slot !== 'weapon' ? Math.round(s * 6 * rarityMult) : 0);
  const bonusAtk = (tpl.bonusAtk ?? 0) + (tpl.slot === 'weapon' ? Math.round(s * 4.5 * rarityMult) : Math.round(s * 1.2 * rarityMult));

  return { stats, bonusHp, bonusAtk };
}

/* ── Set Synergy & Bestiary Passive Computation ───────────────────────────── */

export function computeActiveSetBonuses(rpg: RpgState): ActiveSetBonus[] {
  const counts: Partial<Record<EquipmentSetId, number>> = {};
  const slots: EquipSlot[] = ['weapon', 'hat', 'cape', 'outfit'];
  for (const slot of slots) {
    const uid = rpg.equipped[slot];
    if (!uid) continue;
    const item = rpg.inventory.find((i) => i.uid === uid);
    if (!item) continue;
    const tpl = getEquipmentTemplate(item.templateId);
    if (tpl.setId) {
      counts[tpl.setId] = (counts[tpl.setId] ?? 0) + 1;
    }
  }

  const active: ActiveSetBonus[] = [];
  for (const [setId, count] of Object.entries(counts) as Array<[EquipmentSetId, number]>) {
    const def = EQUIPMENT_SETS[setId];
    if (!def || count <= 0) continue;
    const activeBonuses = def.bonuses.filter((b) => count >= b.count);
    active.push({
      setId,
      name: def.name,
      equippedCount: count,
      accentColor: def.accentColor,
      activeBonuses,
    });
  }
  return active.sort((a, b) => b.equippedCount - a.equippedCount);
}

export function computeBestiaryBonuses(rpg: RpgState): BestiaryBonusSummary {
  const sum: BestiaryBonusSummary = {
    str: 0,
    int: 0,
    dex: 0,
    luk: 0,
    atk: 0,
    hp: 0,
    expPct: 0,
    coinPct: 0,
    dropPct: 0,
  };
  const book = rpg.bestiary ?? {};
  for (const sp of BESTIARY_SPECIES) {
    const entry = book[sp.id];
    if (!entry || entry.cards <= 0) continue;
    for (const tier of sp.tiers) {
      if (entry.cards >= tier.cards) {
        if (tier.stat && tier.statVal) {
          sum[tier.stat] += tier.statVal;
        }
        sum.atk += tier.atk ?? 0;
        sum.hp += tier.hp ?? 0;
        sum.expPct += tier.expPct ?? 0;
        sum.coinPct += tier.coinPct ?? 0;
        sum.dropPct += tier.dropPct ?? 0;
      }
    }
  }
  return sum;
}

export function getPetGrowthRecord(rpg: RpgState, petId: string): PetGrowthRecord {
  const rec = rpg.petGrowth?.[petId];
  if (!rec) return { xp: 0, stage: 1, fedCount: 0 };
  return {
    xp: Math.max(0, rec.xp),
    stage: getPetStageForXp(rec.xp),
    fedCount: Math.max(0, rec.fedCount),
  };
}

export function computePetEvolutionBonus(
  rpg: RpgState,
  activePet: CompanionPet
): PetEvolutionBonusSummary {
  const growth = getPetGrowthRecord(rpg, activePet.id);
  const stageMeta =
    PET_EVOLUTION_STAGES.find((s) => s.stage === growth.stage) ?? PET_EVOLUTION_STAGES[0];
  const skills = PET_SKILLS_BY_ID[activePet.id] ?? PET_SKILLS_BY_ID.xingli;
  const activeTier =
    skills.find((s) => s.stage === growth.stage) ?? skills[0];

  return {
    petId: activePet.id,
    stage: growth.stage,
    stageName: stageMeta.name,
    activeSkillName: activeTier.skillName,
    atk: activeTier.atk ?? 0,
    hp: activeTier.hp ?? 0,
    critPct: activeTier.critPct ?? 0,
    expPct: activeTier.expPct ?? 0,
    coinPct: activeTier.coinPct ?? 0,
    dropPct: activeTier.dropPct ?? 0,
    mistakeGuardPct: activeTier.mistakeGuardPct ?? 0,
  };
}

export function computeStarChartBonus(rpg: RpgState): StarChartBonusSummary {
  const slots = rpg.starChartSlots ?? [null, null, null];
  const book = rpg.bestiary ?? {};
  const equippedIds: string[] = [];
  const archCounts: Partial<Record<StarChartArchetype, number>> = {};

  let atk = 0;
  let hp = 0;
  let critPct = 0;
  let expPct = 0;
  let coinPct = 0;
  let dropPct = 0;
  let mistakeGuardPct = 0;

  for (const sid of slots) {
    if (!sid || equippedIds.includes(sid)) continue;
    const cards = book[sid]?.cards ?? 0;
    const eff = STAR_CHART_EFFECTS[sid];
    if (cards <= 0 || !eff) continue;
    equippedIds.push(sid);
    const mult = 1 + Math.min(4, cards - 1) * 0.15;
    atk += Math.round((eff.atk ?? 0) * mult);
    hp += Math.round((eff.hp ?? 0) * mult);
    critPct += Math.round((eff.critPct ?? 0) * mult);
    expPct += Math.round((eff.expPct ?? 0) * mult);
    coinPct += Math.round((eff.coinPct ?? 0) * mult);
    dropPct += Math.round((eff.dropPct ?? 0) * mult);
    mistakeGuardPct += Math.round((eff.mistakeGuardPct ?? 0) * mult);
    archCounts[eff.archetype] = (archCounts[eff.archetype] ?? 0) + 1;
  }

  let resonanceId: string | null = null;
  const topArch = (Object.entries(archCounts) as Array<[StarChartArchetype, number]>).sort(
    (a, b) => b[1] - a[1]
  )[0];

  if (topArch && topArch[1] >= 2) {
    resonanceId = `triple_${topArch[0]}`;
  } else if (equippedIds.length >= 3) {
    resonanceId = 'rainbow_trio';
  }

  const resDef = resonanceId ? STAR_CHART_RESONANCES[resonanceId] : null;
  if (resDef) {
    atk += resDef.atk ?? 0;
    hp += resDef.hp ?? 0;
    critPct += resDef.critPct ?? 0;
    expPct += resDef.expPct ?? 0;
    coinPct += resDef.coinPct ?? 0;
    mistakeGuardPct += resDef.mistakeGuardPct ?? 0;
  }

  return {
    equippedIds,
    atk,
    hp,
    critPct,
    expPct,
    coinPct,
    dropPct,
    mistakeGuardPct,
    resonanceId: resDef ? resDef.id : null,
    resonanceName: resDef ? resDef.name : null,
    resonanceDesc: resDef ? resDef.desc : null,
  };
}

/* ── Derived Combat & Learning Panel Calculation ──────────────────────────── */

export function computeDerivedStats(rpg: RpgState, activePet: CompanionPet): DerivedStats {
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  let str = rpg.baseStats.str;
  let int = rpg.baseStats.int;
  let dex = rpg.baseStats.dex;
  let luk = rpg.baseStats.luk;
  let equipHp = 0;
  let equipAtk = 0;
  let totalStars = 0;

  // Potential accumulators
  let potAtkPct = 0;
  let potHpPct = 0;
  let potCritPct = 0;
  let potExpPct = 0;
  let potCoinPct = 0;
  let mistakeGuardPct = 0;

  const slots: EquipSlot[] = ['weapon', 'hat', 'cape', 'outfit'];
  for (const slot of slots) {
    const uid = rpg.equipped[slot];
    if (!uid) continue;
    const item = rpg.inventory.find((i) => i.uid === uid);
    if (!item) continue;
    totalStars += item.stars;
    const eff = getEquipmentEffectiveStats(item);
    str += eff.stats.str;
    int += eff.stats.int;
    dex += eff.stats.dex;
    luk += eff.stats.luk;
    equipHp += eff.bonusHp;
    equipAtk += eff.bonusAtk;

    for (const p of item.potentials ?? []) {
      switch (p.stat) {
        case 'atkPct':
          potAtkPct += p.value;
          break;
        case 'hpPct':
          potHpPct += p.value;
          break;
        case 'critPct':
          potCritPct += p.value;
          break;
        case 'expPct':
          potExpPct += p.value;
          break;
        case 'coinPct':
          potCoinPct += p.value;
          break;
        case 'allStat':
          str += p.value;
          int += p.value;
          dex += p.value;
          luk += p.value;
          break;
        case 'mistakeGuard':
          mistakeGuardPct += p.value;
          break;
      }
    }
  }

  // Equipment Set Bonuses (2pc & 4pc)
  const activeSets = computeActiveSetBonuses(rpg);
  let expPct = potExpPct;
  let coinPct = potCoinPct;
  let setCritPct = 0;
  for (const s of activeSets) {
    for (const b of s.activeBonuses) {
      str += b.bonusStats?.str ?? 0;
      int += b.bonusStats?.int ?? 0;
      dex += b.bonusStats?.dex ?? 0;
      luk += b.bonusStats?.luk ?? 0;
      equipAtk += b.bonusAtk ?? 0;
      equipHp += b.bonusHp ?? 0;
      expPct += b.bonusExpPct ?? 0;
      coinPct += b.bonusCoinPct ?? 0;
      setCritPct += b.bonusCritPct ?? 0;
      mistakeGuardPct += b.mistakeGuardPct ?? 0;
    }
  }

  // Bestiary card collection passives + 3-Slot Star Chart passives
  const bestiaryBonus = computeBestiaryBonuses(rpg);
  str += bestiaryBonus.str;
  int += bestiaryBonus.int;
  dex += bestiaryBonus.dex;
  luk += bestiaryBonus.luk;
  equipAtk += bestiaryBonus.atk;
  equipHp += bestiaryBonus.hp;
  expPct += bestiaryBonus.expPct;
  coinPct += bestiaryBonus.coinPct;

  const starChartBonus = computeStarChartBonus(rpg);
  equipAtk += starChartBonus.atk;
  equipHp += starChartBonus.hp;
  setCritPct += starChartBonus.critPct;
  expPct += starChartBonus.expPct;
  coinPct += starChartBonus.coinPct;
  mistakeGuardPct += starChartBonus.mistakeGuardPct;

  // Medal bonuses
  const medal = getMedalById(rpg.equippedMedalId);
  if (medal) {
    str += medal.bonusStats.str ?? 0;
    int += medal.bonusStats.int ?? 0;
    dex += medal.bonusStats.dex ?? 0;
    luk += medal.bonusStats.luk ?? 0;
    expPct += medal.bonusExpPct ?? 0;
    coinPct += medal.bonusCoinPct ?? 0;
  }

  // Maple Treehouse Cozy & Partner Affinity Passives
  const treehousePassives = computeTreehousePassives(rpg.treehouse);
  str += treehousePassives.allStat;
  int += treehousePassives.allStat;
  dex += treehousePassives.allStat;
  luk += treehousePassives.allStat;
  expPct += treehousePassives.expPct;
  coinPct += treehousePassives.coinPct;

  // Affix Alchemy Grimoire Milestone Passives
  const alchemyBonus = computeAlchemyPassiveBonus(rpg);
  equipAtk += alchemyBonus.atk;
  int += alchemyBonus.int;

  // Treehouse Cafe Prestige Passives
  const cafePrestige = getCafePrestigeInfo(rpg.treehouseCafe?.reputation ?? 0);
  expPct += cafePrestige.passiveExpPct;
  coinPct += cafePrestige.passiveCoinPct;

  // Dynamic Island Weather Active Passives
  const activeWeather = WEATHER_BY_ID[getActiveWeatherId(rpg)];
  expPct += activeWeather.expPct;
  coinPct += activeWeather.coinPct;
  const weatherDropPct = activeWeather.dropPct;

  // Tier passive bonus (Tier 0 -> 1 -> 2 -> 3)
  const tierBonus = job.tier === 3 ? 1.36 : job.tier === 2 ? 1.22 : job.tier === 1 ? 1.1 : 1.0;

  // Passive skills
  const curiousLv = rpg.skillLevels.curious_heart ?? 0;
  const titanLv = rpg.skillLevels.titan_might ?? 0;
  const wisdomLv = rpg.skillLevels.wisdom_flow ?? 0;
  const galeLv = rpg.skillLevels.gale_stride ?? 0;
  const luckyLv = rpg.skillLevels.lucky_seven ?? 0;

  expPct += curiousLv * 5 + wisdomLv * 6;
  coinPct += curiousLv * 5 + luckyLv * 6;

  // Pet passives + 3-Stage Pet Evolution active skills
  const petBonus = computePetEvolutionBonus(rpg, activePet);
  const petHpBonus = (activePet.bonusType === 'EXTRA_HEART' ? 28 : 0) + petBonus.hp;
  const petCoinBonus =
    (activePet.bonusType === 'EXTRA_COINS' ? (activePet.id === 'yueling' ? 35 : 20) : 0) +
    petBonus.coinPct;
  equipAtk += petBonus.atk;
  setCritPct += petBonus.critPct;
  expPct += petBonus.expPct;
  mistakeGuardPct += petBonus.mistakeGuardPct;

  const primaryVal =
    job.primaryStat === 'str'
      ? str
      : job.primaryStat === 'int'
      ? int
      : job.primaryStat === 'dex'
      ? dex
      : luk;

  const maxHp = Math.round(
    (95 + rpg.level * 12 + str * 2.2 + equipHp + titanLv * 14 + petHpBonus) *
      (job.branch === 'warrior' ? 1.15 : 1) *
      (1 + potHpPct / 100)
  );
  const maxMp = Math.round(
    (65 + rpg.level * 7 + int * 2.6 + wisdomLv * 12) * (job.branch === 'mage' ? 1.2 : 1)
  );
  const attackPower = Math.round(
    (22 + rpg.level * 3.5 + primaryVal * 1.9 + str * 0.4 + equipAtk + titanLv * 5) *
      tierBonus *
      (1 + potAtkPct / 100)
  );

  const critRate = Math.min(
    0.75,
    0.1 + dex * 0.008 + luk * 0.006 + galeLv * 0.04 + (potCritPct + setCritPct) / 100
  );
  const moveSpeed = Math.min(6.4, 4.35 + dex * 0.032 + galeLv * 0.12 + (job.tier === 3 ? 0.25 : 0));
  const jumpPower = Math.min(13.4, 11.4 + dex * 0.025 + galeLv * 0.14 + (job.tier === 3 ? 0.2 : 0));
  const expMultiplier = Number((1 + (expPct + int * 0.8) / 100).toFixed(2));
  const coinMultiplier = Number((1 + (coinPct + petCoinBonus + luk * 1.1) / 100).toFixed(2));
  const dropRateBonus = Math.min(
    0.85,
    luk * 0.012 +
      luckyLv * 0.06 +
      (bestiaryBonus.dropPct + starChartBonus.dropPct + petBonus.dropPct + weatherDropPct) / 100
  );
  const starForceLuckBonus = Math.min(0.24, luk * 0.004 + luckyLv * 0.02);
  const mistakeGuardChance = Math.min(0.5, mistakeGuardPct / 100);

  const combatPower = Math.round(
    attackPower * 4.2 +
      maxHp * 0.55 +
      maxMp * 0.4 +
      critRate * 220 +
      totalStars * 28 +
      mistakeGuardChance * 180
  );

  return {
    str,
    int,
    dex,
    luk,
    maxHp,
    maxMp,
    attackPower,
    critRate,
    moveSpeed,
    jumpPower,
    expMultiplier,
    coinMultiplier,
    dropRateBonus,
    starForceLuckBonus,
    mistakeGuardChance,
    combatPower,
    totalStars,
    activeSets,
    bestiaryBonus,
    starChartBonus,
    petBonus,
  };
}

/* ── EXP & Level-Up Handler ───────────────────────────────────────────────── */

export function grantExpToRpg(
  rpg: RpgState,
  rawExp: number
): { rpg: RpgState; leveledUp: boolean; levelsGained: number } {
  let level = Number.isFinite(rpg.level) ? Math.max(1, Math.min(50, Math.floor(rpg.level))) : 1;
  const baseExp = Number.isFinite(rpg.exp) ? Math.max(0, rpg.exp) : 0;
  const safeGain = Number.isFinite(rawExp) ? Math.max(0, Math.round(rawExp)) : 0;
  let exp = baseExp + safeGain;
  let apAvailable = Number.isFinite(rpg.apAvailable) ? Math.max(0, rpg.apAvailable) : 0;
  let spAvailable = Number.isFinite(rpg.spAvailable) ? Math.max(0, rpg.spAvailable) : 0;
  let levelsGained = 0;

  while (exp >= expRequiredForLevel(level) && level < 50) {
    exp -= expRequiredForLevel(level);
    level += 1;
    apAvailable += 5;
    spAvailable += 2;
    levelsGained += 1;
  }

  if (level >= 50) {
    level = 50;
    exp = 0;
  }

  return {
    rpg: {
      ...rpg,
      level,
      exp,
      apAvailable,
      spAvailable,
    },
    leveledUp: levelsGained > 0,
    levelsGained,
  };
}

/* ── Stat Allocation & Recommended Build ──────────────────────────────────── */

export function allocateStatPoint(rpg: RpgState, stat: StatKey, amount = 1): RpgState {
  const spend = Math.min(amount, rpg.apAvailable);
  if (spend <= 0) return rpg;
  return {
    ...rpg,
    apAvailable: rpg.apAvailable - spend,
    baseStats: {
      ...rpg.baseStats,
      [stat]: rpg.baseStats[stat] + spend,
    },
  };
}

export function autoAllocateRecommendedStats(rpg: RpgState): RpgState {
  if (rpg.apAvailable <= 0) return rpg;
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  const primary = job.primaryStat;
  const secondary: StatKey =
    primary === 'str' ? 'dex' : primary === 'int' ? 'luk' : primary === 'dex' ? 'str' : 'dex';

  const toPrimary = Math.ceil(rpg.apAvailable * 0.7);
  const toSecondary = rpg.apAvailable - toPrimary;

  return {
    ...rpg,
    apAvailable: 0,
    baseStats: {
      ...rpg.baseStats,
      [primary]: rpg.baseStats[primary] + toPrimary,
      [secondary]: rpg.baseStats[secondary] + toSecondary,
    },
  };
}

export function resetAllocatedStats(rpg: RpgState): RpgState {
  if (rpg.consumables.resetScroll <= 0) return rpg;
  const spent =
    Math.max(0, rpg.baseStats.str - 5) +
    Math.max(0, rpg.baseStats.int - 5) +
    Math.max(0, rpg.baseStats.dex - 5) +
    Math.max(0, rpg.baseStats.luk - 5);
  if (spent === 0) return rpg;

  return {
    ...rpg,
    apAvailable: rpg.apAvailable + spent,
    baseStats: { str: 5, int: 5, dex: 5, luk: 5 },
    consumables: {
      ...rpg.consumables,
      resetScroll: rpg.consumables.resetScroll - 1,
    },
  };
}

/* ── Job Advancement & Skill Upgrade ──────────────────────────────────────── */

export function advanceJob(rpg: RpgState, targetJobId: JobId): RpgState {
  const current = JOBS[rpg.jobId] ?? JOBS.beginner;
  const target = JOBS[targetJobId];
  if (!target || target.tier === 0) return rpg;
  if (rpg.level < target.requiredLevel) return rpg;
  if (target.tier === 1 && current.tier !== 0) return rpg;
  if (target.tier === 2 && getTier2JobFor(rpg.jobId) !== targetJobId) return rpg;
  if (target.tier === 3 && getTier3JobFor(rpg.jobId) !== targetJobId) return rpg;

  const nextSkills = { ...rpg.skillLevels };
  for (const sid of target.skillIds) {
    if (!nextSkills[sid]) nextSkills[sid] = 1;
  }

  let nextRpg: RpgState = {
    ...rpg,
    jobId: targetJobId,
    spAvailable: rpg.spAvailable + (target.tier === 3 ? 3 : 2),
    apAvailable: rpg.apAvailable + (target.tier === 3 ? 5 : 0),
    skillLevels: nextSkills,
  };

  nextRpg = applyQuestEvent(nextRpg, 'job_advance', target.tier, true);
  return evaluateAutoMedals(nextRpg, 1).rpg;
}

export function upgradeSkill(rpg: RpgState, skillId: string): RpgState {
  const skill = SKILLS[skillId];
  const curJob = JOBS[rpg.jobId] ?? JOBS.beginner;
  if (!skill || rpg.spAvailable <= 0 || !curJob.skillIds.includes(skillId)) return rpg;
  const curLv = rpg.skillLevels[skillId] ?? 0;
  if (curLv >= skill.maxLevel) return rpg;

  return {
    ...rpg,
    spAvailable: rpg.spAvailable - 1,
    skillLevels: {
      ...rpg.skillLevels,
      [skillId]: curLv + 1,
    },
  };
}

/* ── Star Force Enhancement (★0 -> ★10, No Item Destruction + Pity System) ── */

export function getStarForceMeta(
  item: OwnedEquipment,
  luckBonus: number
): {
  nextStar: number;
  coinCost: number;
  scrollCost: number;
  successRate: number; // 0..1
  guaranteedByPity: boolean;
} {
  const nextStar = item.stars + 1;
  const coinCost = 35 + item.stars * 28;
  const scrollCost = item.stars < 5 ? 1 : 2;
  const guaranteedByPity = item.stars >= 5 && item.pityCount >= 2;
  if (item.stars < 5 || guaranteedByPity) {
    return { nextStar, coinCost, scrollCost, successRate: 1, guaranteedByPity };
  }
  const baseRates = [1, 1, 1, 1, 1, 0.72, 0.62, 0.52, 0.44, 0.36];
  const base = baseRates[item.stars] ?? 0.36;
  const successRate = Math.min(0.95, Number((base + luckBonus).toFixed(2)));
  return { nextStar, coinCost, scrollCost, successRate, guaranteedByPity };
}

export function attemptStarForce(
  rpg: RpgState,
  coins: number,
  itemUid: string,
  luckBonus: number
): {
  ok: boolean;
  succeeded: boolean;
  reason?: string;
  rpg: RpgState;
  coins: number;
  newStars: number;
} {
  const idx = rpg.inventory.findIndex((i) => i.uid === itemUid);
  if (idx === -1) {
    return { ok: false, succeeded: false, reason: '未找到该装备', rpg, coins, newStars: 0 };
  }
  const item = rpg.inventory[idx];
  if (item.stars >= MAX_STARS) {
    return { ok: false, succeeded: false, reason: '该装备已达到最高 ★10', rpg, coins, newStars: item.stars };
  }

  const meta = getStarForceMeta(item, luckBonus);
  if (coins < meta.coinCost) {
    return { ok: false, succeeded: false, reason: `枫币不足（需要 ${meta.coinCost}）`, rpg, coins, newStars: item.stars };
  }
  if (rpg.consumables.starScroll < meta.scrollCost) {
    return {
      ok: false,
      succeeded: false,
      reason: `星力强化卷轴不足（需要 ${meta.scrollCost} 张）`,
      rpg,
      coins,
      newStars: item.stars,
    };
  }

  const succeeded = meta.guaranteedByPity || Math.random() < meta.successRate;
  const updatedItem: OwnedEquipment = succeeded
    ? { ...item, stars: item.stars + 1, pityCount: 0 }
    : { ...item, pityCount: item.pityCount + 1 };

  const nextInv = [...rpg.inventory];
  nextInv[idx] = updatedItem;

  let nextRpg: RpgState = {
    ...rpg,
    inventory: nextInv,
    consumables: {
      ...rpg.consumables,
      starScroll: rpg.consumables.starScroll - meta.scrollCost,
    },
    totals: {
      ...rpg.totals,
      starForcesDone: rpg.totals.starForcesDone + (succeeded ? 1 : 0),
    },
  };

  if (succeeded) {
    nextRpg = applyQuestEvent(nextRpg, 'star_force', 1);
  }

  return {
    ok: true,
    succeeded,
    rpg: nextRpg,
    coins: coins - meta.coinCost,
    newStars: updatedItem.stars,
  };
}

/* ── Potential Cube Reroll (Miracle Cube) ─────────────────────────────────── */

export function rerollEquipmentPotentials(
  rpg: RpgState,
  coins: number,
  itemUid: string
): {
  ok: boolean;
  reason?: string;
  rpg: RpgState;
  coins: number;
  newPotentials: EquipmentPotentialLine[];
} {
  const idx = rpg.inventory.findIndex((i) => i.uid === itemUid);
  if (idx === -1) {
    return { ok: false, reason: '未找到该装备', rpg, coins, newPotentials: [] };
  }
  const coinFee = 25;
  if (rpg.consumables.potentialCube <= 0) {
    return { ok: false, reason: '奇幻潜能魔方不足（可在商店购买或击破精英/Boss/跳跳乐获得）', rpg, coins, newPotentials: [] };
  }
  if (coins < coinFee) {
    return { ok: false, reason: `洗练手续费不足（需要 ${coinFee} 枫币）`, rpg, coins, newPotentials: [] };
  }

  const item = rpg.inventory[idx];
  const tpl = getEquipmentTemplate(item.templateId);
  const newPotentials = rollPotentialsForRarity(tpl.rarity);
  const nextInv = [...rpg.inventory];
  nextInv[idx] = { ...item, potentials: newPotentials };

  let nextRpg: RpgState = {
    ...rpg,
    inventory: nextInv,
    consumables: {
      ...rpg.consumables,
      potentialCube: rpg.consumables.potentialCube - 1,
    },
    totals: {
      ...rpg.totals,
      cubesUsed: (rpg.totals.cubesUsed ?? 0) + 1,
    },
  };
  nextRpg = applyQuestEvent(nextRpg, 'cube_reroll', 1);
  nextRpg = evaluateAutoMedals(nextRpg, 1).rpg;

  return {
    ok: true,
    rpg: nextRpg,
    coins: coins - coinFee,
    newPotentials,
  };
}

/* ── Loot Rolling for Monster Kills & Boss Raids ──────────────────────────── */

export function rollHuntLoot(
  continentOrder: number,
  dropRateBonus: number,
  correctKills: number
): LootDropSummary {
  const result: LootDropSummary = {
    equipmentTemplates: [],
    hpPotions: 0,
    mpPotions: 0,
    starScrolls: 0,
    expCharms: 0,
    potentialCubes: 0,
    monsterCards: [],
  };

  for (let i = 0; i < correctKills; i++) {
    const r = Math.random();
    if (r < 0.16 + dropRateBonus * 0.25) result.hpPotions += 1;
    else if (r < 0.28 + dropRateBonus * 0.35) result.mpPotions += 1;
    else if (r < 0.36 + dropRateBonus * 0.45) result.starScrolls += 1;
    else if (r < 0.41 + dropRateBonus * 0.5) result.potentialCubes = (result.potentialCubes ?? 0) + 1;
  }

  // Roll equipment drop at end of hunt
  const equipChance = Math.min(0.85, 0.38 + dropRateBonus * 0.5 + correctKills * 0.025);
  if (Math.random() < equipChance) {
    const pool = EQUIPMENT_TEMPLATES.filter((t) => {
      if (t.bossContinentId) return false;
      if (continentOrder <= 2) return t.rarity === 'common' || t.rarity === 'rare';
      if (continentOrder <= 4) return t.rarity === 'rare' || t.rarity === 'epic';
      return t.rarity === 'rare' || t.rarity === 'epic' || t.rarity === 'legendary';
    });
    if (pool.length > 0) {
      const picked = pool[Math.floor(Math.random() * pool.length)];
      result.equipmentTemplates.push(picked);
    }
  }

  return result;
}

export function mergeLootIntoRpg(rpg: RpgState, loot: LootDropSummary): RpgState {
  const newItems = loot.equipmentTemplates.map((tpl) => createOwnedEquipment(tpl.templateId, 0));
  const nextBestiary = { ...(rpg.bestiary ?? {}) };
  for (const card of loot.monsterCards ?? []) {
    if (!card.monsterId || card.count <= 0) continue;
    const prev = nextBestiary[card.monsterId] ?? { kills: 0, cards: 0 };
    nextBestiary[card.monsterId] = {
      kills: prev.kills + card.count,
      cards: Math.min(99, prev.cards + card.count),
    };
  }
  const prevMats: CraftMaterialsBag = rpg.materials ?? {
    starRibbon: 0,
    melodyCrystal: 0,
    moonDew: 0,
  };
  const addedMats = loot.materials ?? {};

  const prevEggs: MysteryEggsBag = rpg.mysteryEggs ?? {
    meadow: 0,
    starlight: 0,
    legendary: 0,
  };
  const addedEggs = loot.mysteryEggs ?? {};

  return {
    ...rpg,
    inventory: [...rpg.inventory, ...newItems],
    bestiary: nextBestiary,
    materials: {
      starRibbon: prevMats.starRibbon + (addedMats.starRibbon ?? 0),
      melodyCrystal: prevMats.melodyCrystal + (addedMats.melodyCrystal ?? 0),
      moonDew: prevMats.moonDew + (addedMats.moonDew ?? 0),
    },
    mysteryEggs: {
      meadow: prevEggs.meadow + (addedEggs.meadow ?? 0),
      starlight: prevEggs.starlight + (addedEggs.starlight ?? 0),
      legendary: prevEggs.legendary + (addedEggs.legendary ?? 0),
    },
    consumables: {
      ...rpg.consumables,
      hpPotion: rpg.consumables.hpPotion + loot.hpPotions,
      mpPotion: rpg.consumables.mpPotion + loot.mpPotions,
      starScroll: rpg.consumables.starScroll + loot.starScrolls,
      expCharm: rpg.consumables.expCharm + loot.expCharms,
      potentialCube: rpg.consumables.potentialCube + (loot.potentialCubes ?? 0),
      petBiscuit:
        (rpg.consumables.petBiscuit ?? 0) +
        (loot.petBiscuits ?? (loot.equipmentTemplates.length > 0 ? 1 : 0)),
    },
  };
}

/* ── Starlight Atelier Cosmetic Crafting ──────────────────────────────────── */

export function craftCosmeticItem(
  rpg: RpgState,
  coins: number,
  cosmeticId: CosmeticVisualId,
  perfectForge = false
): {
  ok: boolean;
  reason?: string;
  rpg: RpgState;
  coins: number;
  expBonus: number;
  bonusCoins: number;
} {
  const def = getCosmeticById(cosmeticId);
  if (!def) {
    return { ok: false, reason: '未找到该装扮图纸', rpg, coins, expBonus: 0, bonusCoins: 0 };
  }
  if (rpg.unlockedCosmetics.includes(cosmeticId)) {
    return {
      ok: false,
      reason: '这件限定装扮已经制作过啦，可直接穿戴！',
      rpg,
      coins,
      expBonus: 0,
      bonusCoins: 0,
    };
  }
  const mats: CraftMaterialsBag = rpg.materials ?? {
    starRibbon: 0,
    melodyCrystal: 0,
    moonDew: 0,
  };
  const needRibbon = def.recipe.starRibbon ?? 0;
  const needCrystal = def.recipe.melodyCrystal ?? 0;
  const needDew = def.recipe.moonDew ?? 0;

  if (mats.starRibbon < needRibbon || mats.melodyCrystal < needCrystal || mats.moonDew < needDew) {
    return {
      ok: false,
      reason: '制作原料不足，先去挑战主题组队副本（PQ）收集吧！',
      rpg,
      coins,
      expBonus: 0,
      bonusCoins: 0,
    };
  }
  if (coins < def.coinCost) {
    return {
      ok: false,
      reason: `枫币不足（需要 ${def.coinCost} 枫币）`,
      rpg,
      coins,
      expBonus: 0,
      bonusCoins: 0,
    };
  }

  const rebate = perfectForge ? Math.round(def.coinCost * 0.25) : 0;
  const expBonus = perfectForge ? 80 : 45;

  let nextRpg: RpgState = {
    ...rpg,
    materials: {
      starRibbon: mats.starRibbon - needRibbon,
      melodyCrystal: mats.melodyCrystal - needCrystal,
      moonDew: mats.moonDew - needDew,
    },
    unlockedCosmetics: [...rpg.unlockedCosmetics, cosmeticId],
    equippedCosmetics: {
      ...rpg.equippedCosmetics,
      [def.slot]: cosmeticId,
    },
  };
  nextRpg = applyQuestEvent(nextRpg, 'atelier_craft', 1);
  nextRpg = grantExpToRpg(nextRpg, expBonus).rpg;
  nextRpg = evaluateAutoMedals(nextRpg, 1).rpg;

  return {
    ok: true,
    rpg: nextRpg,
    coins: coins - def.coinCost + rebate,
    expBonus,
    bonusCoins: rebate,
  };
}

/* ── Maple Treehouse Cozy Score, Crafting & Partner Tea-Chat Engine ───────── */

export function computeTreehouseCozyScore(treehouse?: TreehouseState): number {
  if (!treehouse) return 0;
  const theme = getTreehouseThemeById(treehouse.themeId);
  let score = theme.cozyBonus;
  for (const slot of TREEHOUSE_SLOTS) {
    const fId = treehouse.placedFurniture?.[slot];
    const fDef = getTreehouseFurnitureById(fId);
    if (fDef) score += fDef.cozyPoints;
  }
  if (treehouse.placedFurniture?.trophy_shelf) {
    score += Math.min(3, treehouse.displayedBestiaryIds?.length ?? 0) * 6;
  }
  return score;
}

export function computeTreehousePassives(treehouse?: TreehouseState): {
  cozyScore: number;
  expPct: number;
  coinPct: number;
  allStat: number;
} {
  if (!treehouse) return { cozyScore: 0, expPct: 0, coinPct: 0, allStat: 0 };
  const cozyScore = computeTreehouseCozyScore(treehouse);
  const tiers = Math.min(6, Math.floor(cozyScore / 20));
  let expPct = tiers * 2;
  let coinPct = tiers * 2;
  let allStat = 0;

  if (getPartnerAffinityInfo(treehouse.partnerAffinity?.luna ?? 0).level >= 4) expPct += 3;
  if (getPartnerAffinityInfo(treehouse.partnerAffinity?.moko ?? 0).level >= 4) coinPct += 3;
  if (getPartnerAffinityInfo(treehouse.partnerAffinity?.kuri ?? 0).level >= 4) allStat += 2;

  return { cozyScore, expPct, coinPct, allStat };
}

export function craftTreehouseFurniture(
  rpg: RpgState,
  coins: number,
  furnitureId: TreehouseFurnitureId
): { ok: boolean; reason?: string; rpg: RpgState; coins: number } {
  const def = getTreehouseFurnitureById(furnitureId);
  if (!def) return { ok: false, reason: '未找到该家具图纸', rpg, coins };
  const th = rpg.treehouse ?? createInitialTreehouseState();
  if (th.unlockedFurniture.includes(furnitureId)) {
    return { ok: false, reason: '这件家具已经拥有啦，直接摆放即可！', rpg, coins };
  }
  if (def.giftFromPartner) {
    return {
      ok: false,
      reason: `这是伙伴好感 Lv.${def.giftReqLevel ?? 2} 专属纪念赠礼，请通过喝茶提升好感度领取！`,
      rpg,
      coins,
    };
  }
  const mats = rpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 };
  const needRibbon = def.recipe.starRibbon ?? 0;
  const needCrystal = def.recipe.melodyCrystal ?? 0;
  const needDew = def.recipe.moonDew ?? 0;
  if (mats.starRibbon < needRibbon || mats.melodyCrystal < needCrystal || mats.moonDew < needDew) {
    return { ok: false, reason: '制作材料不足，去组队副本或伙伴茶会收集吧！', rpg, coins };
  }
  if (coins < def.coinCost) {
    return { ok: false, reason: `枫币不足（需要 ${def.coinCost} 枫币）`, rpg, coins };
  }

  let nextRpg: RpgState = {
    ...rpg,
    materials: {
      starRibbon: mats.starRibbon - needRibbon,
      melodyCrystal: mats.melodyCrystal - needCrystal,
      moonDew: mats.moonDew - needDew,
    },
    treehouse: {
      ...th,
      unlockedFurniture: [...th.unlockedFurniture, furnitureId],
      placedFurniture: {
        ...th.placedFurniture,
        [def.slot]: furnitureId,
      },
    },
  };
  nextRpg = applyQuestEvent(nextRpg, 'treehouse_decorate', 1);
  nextRpg = grantExpToRpg(nextRpg, 35).rpg;
  return { ok: true, rpg: nextRpg, coins: coins - def.coinCost };
}

export function craftTreehouseTheme(
  rpg: RpgState,
  coins: number,
  themeId: TreehouseThemeId
): { ok: boolean; reason?: string; rpg: RpgState; coins: number } {
  const def = getTreehouseThemeById(themeId);
  const th = rpg.treehouse ?? createInitialTreehouseState();
  if (th.unlockedThemes.includes(themeId)) {
    return { ok: false, reason: '这套树屋主题已经解锁啦！', rpg, coins };
  }
  const mats = rpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 };
  const needRibbon = def.recipe.starRibbon ?? 0;
  const needCrystal = def.recipe.melodyCrystal ?? 0;
  const needDew = def.recipe.moonDew ?? 0;
  if (mats.starRibbon < needRibbon || mats.melodyCrystal < needCrystal || mats.moonDew < needDew) {
    return { ok: false, reason: '主题材料不足，先去收集星尘丝带/音符水晶/月光花露吧！', rpg, coins };
  }
  if (coins < def.coinCost) {
    return { ok: false, reason: `枫币不足（需要 ${def.coinCost} 枫币）`, rpg, coins };
  }

  let nextRpg: RpgState = {
    ...rpg,
    materials: {
      starRibbon: mats.starRibbon - needRibbon,
      melodyCrystal: mats.melodyCrystal - needCrystal,
      moonDew: mats.moonDew - needDew,
    },
    treehouse: {
      ...th,
      themeId,
      unlockedThemes: [...th.unlockedThemes, themeId],
    },
  };
  nextRpg = applyQuestEvent(nextRpg, 'treehouse_decorate', 1);
  nextRpg = grantExpToRpg(nextRpg, 50).rpg;
  return { ok: true, rpg: nextRpg, coins: coins - def.coinCost };
}

export function placeTreehouseFurniture(
  rpg: RpgState,
  slot: TreehouseSlot,
  furnitureId: TreehouseFurnitureId | null
): RpgState {
  const th = rpg.treehouse ?? createInitialTreehouseState();
  if (furnitureId) {
    const def = getTreehouseFurnitureById(furnitureId);
    if (!def || def.slot !== slot || !th.unlockedFurniture.includes(furnitureId)) {
      return rpg;
    }
  }
  return {
    ...rpg,
    treehouse: {
      ...th,
      placedFurniture: {
        ...th.placedFurniture,
        [slot]: furnitureId,
      },
    },
  };
}

export function setTreehouseTheme(rpg: RpgState, themeId: TreehouseThemeId): RpgState {
  const th = rpg.treehouse ?? createInitialTreehouseState();
  if (!th.unlockedThemes.includes(themeId)) return rpg;
  return {
    ...rpg,
    treehouse: {
      ...th,
      themeId,
    },
  };
}

export function toggleTreehouseBestiaryDisplay(rpg: RpgState, speciesId: string): RpgState {
  const th = rpg.treehouse ?? createInitialTreehouseState();
  const entry = rpg.bestiary?.[speciesId];
  if (!entry || entry.cards <= 0) return rpg;
  const cur = th.displayedBestiaryIds ?? [];
  if (cur.includes(speciesId)) {
    return {
      ...rpg,
      treehouse: {
        ...th,
        displayedBestiaryIds: cur.filter((id) => id !== speciesId),
      },
    };
  }
  const next = cur.length >= 3 ? [...cur.slice(1), speciesId] : [...cur, speciesId];
  return {
    ...rpg,
    treehouse: {
      ...th,
      displayedBestiaryIds: next,
    },
  };
}

export function applyTeaChatCompletion(
  rpg: RpgState,
  coins: number,
  payload: {
    scenarioId: string;
    partnerId: PartnerId;
    baseAffinityGain: number;
    voiceBonusAffinity: number;
    rewardCoins: number;
    rewardExp: number;
    bonusStarRibbon?: number;
    voiceGrade?: 'S' | 'A' | 'B' | 'C';
  }
): {
  rpg: RpgState;
  coins: number;
  earnedCoins: number;
  earnedExp: number;
  totalAffinityGain: number;
  isDailyFirst: boolean;
  leveledUp: boolean;
  newLevel: number;
  partnerLvBefore: number;
  partnerLvAfter: number;
} {
  const th = rpg.treehouse ?? createInitialTreehouseState();
  const today = getLocalDateString();
  const isDailyFirst = th.dailyTeaDate !== today || th.dailyTeaCount === 0;
  const dailyMult = isDailyFirst ? 1.5 : 1;
  const activeWeatherDef = WEATHER_BY_ID[getActiveWeatherId(rpg)];
  const weatherAffMult = 1 + activeWeatherDef.affinityPct / 100;
  const safeBaseAff = Math.max(0, Math.round(payload.baseAffinityGain));
  const safeVoiceAff = Math.max(0, Math.round(payload.voiceBonusAffinity));
  const totalAffinityGain = Math.round((safeBaseAff + safeVoiceAff) * dailyMult * weatherAffMult);
  const earnedCoins = Math.round(Math.max(0, payload.rewardCoins) * (isDailyFirst ? 1.3 : 1));
  const earnedExp = Math.round(Math.max(0, payload.rewardExp) * (isDailyFirst ? 1.25 : 1));

  const prevPts = th.partnerAffinity?.[payload.partnerId] ?? 0;
  const partnerLvBefore = getPartnerAffinityInfo(prevPts).level;
  const nextPts = prevPts + totalAffinityGain;
  const partnerLvAfter = getPartnerAffinityInfo(nextPts).level;

  const completedSet = new Set(th.teaChatsCompletedIds ?? []);
  completedSet.add(payload.scenarioId);

  const prevMats = rpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 };
  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + 1,
    },
    materials: {
      ...prevMats,
      starRibbon: prevMats.starRibbon + Math.max(0, payload.bonusStarRibbon ?? 0),
    },
    treehouse: {
      ...th,
      partnerAffinity: {
        ...th.partnerAffinity,
        [payload.partnerId]: nextPts,
      },
      teaChatsCompletedIds: Array.from(completedSet),
      dailyTeaDate: today,
      dailyTeaCount: th.dailyTeaDate === today ? th.dailyTeaCount + 1 : 1,
    },
  };

  nextRpg = applyQuestEvent(nextRpg, 'tea_chat', 1);
  if (payload.voiceGrade && payload.voiceGrade !== 'C') {
    nextRpg = applyQuestEvent(nextRpg, 'speaking_pass', 1);
    if (payload.voiceGrade === 'S') {
      nextRpg = {
        ...nextRpg,
        totals: {
          ...nextRpg.totals,
          speakingPerfectCount: (nextRpg.totals.speakingPerfectCount ?? 0) + 1,
        },
      };
    }
  }
  const expRes = grantExpToRpg(nextRpg, earnedExp);

  return {
    rpg: expRes.rpg,
    coins: coins + earnedCoins,
    earnedCoins,
    earnedExp,
    totalAffinityGain,
    isDailyFirst,
    leveledUp: expRes.leveledUp,
    newLevel: expRes.rpg.level,
    partnerLvBefore,
    partnerLvAfter,
  };
}

export function claimPartnerAffinityMilestone(
  rpg: RpgState,
  coins: number,
  rewardId: string
): { ok: boolean; reason?: string; rpg: RpgState; coins: number; unlockedFurnitureName?: string } {
  const def = PARTNER_AFFINITY_MILESTONES.find((m) => m.rewardId === rewardId);
  if (!def) return { ok: false, reason: '未找到好感里程碑', rpg, coins };
  const th = rpg.treehouse ?? createInitialTreehouseState();
  if (th.claimedAffinityRewards.includes(rewardId)) {
    return { ok: false, reason: '该好感礼物已经领取过啦！', rpg, coins };
  }
  const lv = getPartnerAffinityInfo(th.partnerAffinity?.[def.partnerId] ?? 0).level;
  if (lv < def.reqLevel) {
    return { ok: false, reason: `需要好感达到 Lv.${def.reqLevel} 才可领取`, rpg, coins };
  }

  const nextFurn = new Set(th.unlockedFurniture);
  const nextPlaced = { ...th.placedFurniture };
  let unlockedFurnitureName: string | undefined;
  if (def.furnitureId) {
    nextFurn.add(def.furnitureId);
    const fDef = getTreehouseFurnitureById(def.furnitureId);
    if (fDef) {
      unlockedFurnitureName = fDef.name;
      nextPlaced[fDef.slot] = def.furnitureId;
    }
  }

  const mats = rpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 };
  const nextRpg: RpgState = {
    ...rpg,
    materials: {
      starRibbon: mats.starRibbon + (def.starRibbon ?? 0),
      melodyCrystal: mats.melodyCrystal + (def.melodyCrystal ?? 0),
      moonDew: mats.moonDew + (def.moonDew ?? 0),
    },
    treehouse: {
      ...th,
      unlockedFurniture: Array.from(nextFurn),
      placedFurniture: nextPlaced,
      claimedAffinityRewards: [...th.claimedAffinityRewards, rewardId],
    },
  };

  return {
    ok: true,
    rpg: nextRpg,
    coins: coins + def.coins,
    unlockedFurnitureName,
  };
}

/* ── Quest & Daily Bounty Progression Engine ──────────────────────────────── */

export function refreshDailyBountiesIfNeeded(rpg: RpgState): RpgState {
  const today = getLocalDateString();
  if (rpg.dailyDate === today && rpg.dailyBounties.length > 0) {
    return rpg;
  }
  return {
    ...rpg,
    dailyDate: today,
    dailyBounties: generateDailyBounties(today),
  };
}

export function getQuestStatus(
  rpg: RpgState,
  quest: QuestDef
): 'locked' | 'available' | 'active' | 'claimable' | 'completed' {
  if (rpg.completedQuestIds.includes(quest.id)) return 'completed';
  if (quest.prereqQuestId && !rpg.completedQuestIds.includes(quest.prereqQuestId)) {
    return 'locked';
  }
  const prog = getQuestCurrentProgress(rpg, quest);
  if (rpg.activeQuestIds.includes(quest.id)) {
    return prog >= quest.targetCount ? 'claimable' : 'active';
  }
  return 'available';
}

export function getQuestCurrentProgress(rpg: RpgState, quest: QuestDef): number {
  const direct = rpg.questProgress[quest.id] ?? 0;
  switch (quest.objectiveType) {
    case 'monster_kill':
      return Math.max(direct, rpg.totals.monstersDefeated);
    case 'boss_clear':
      return Math.max(direct, rpg.totals.bossesDefeated);
    case 'combo_reach':
      return Math.max(direct, rpg.totals.maxCombo);
    case 'star_force':
      return Math.max(direct, rpg.totals.starForcesDone);
    case 'mistake_review':
      return Math.max(direct, rpg.totals.mistakesReviewed);
    case 'job_advance':
      return Math.max(direct, JOBS[rpg.jobId]?.tier ?? 0);
    case 'jump_quest':
      return Math.max(direct, rpg.totals.jumpQuestsCleared ?? 0);
    case 'cube_reroll':
      return Math.max(direct, rpg.totals.cubesUsed ?? 0);
    case 'speaking_pass':
      return Math.max(direct, rpg.totals.speakingPassed ?? 0);
    case 'party_quest':
      return Math.max(direct, rpg.totals.partyQuestsCleared ?? 0);
    case 'atelier_craft':
      return Math.max(direct, rpg.totals.cosmeticsCrafted ?? 0);
    case 'tea_chat':
      return Math.max(direct, rpg.totals.teaChatsCompleted ?? 0);
    case 'treehouse_decorate':
      return Math.max(direct, rpg.totals.furnitureCrafted ?? 0);
    default:
      return direct;
  }
}

export function applyQuestEvent(
  rpgInput: RpgState,
  type: QuestObjectiveType,
  value: number,
  isAbsoluteMax = false
): RpgState {
  const rpg = refreshDailyBountiesIfNeeded(rpgInput);
  const nextProgress = { ...rpg.questProgress };
  const nextTotals = { ...rpg.totals };

  if (type === 'monster_kill') nextTotals.monstersDefeated += value;
  if (type === 'boss_clear') nextTotals.bossesDefeated += value;
  if (type === 'combo_reach') nextTotals.maxCombo = Math.max(nextTotals.maxCombo, value);
  if (type === 'mistake_review') nextTotals.mistakesReviewed += value;
  if (type === 'jump_quest') nextTotals.jumpQuestsCleared = (nextTotals.jumpQuestsCleared ?? 0) + value;
  if (type === 'speaking_pass') nextTotals.speakingPassed = (nextTotals.speakingPassed ?? 0) + value;
  if (type === 'party_quest') nextTotals.partyQuestsCleared = (nextTotals.partyQuestsCleared ?? 0) + value;
  if (type === 'atelier_craft') nextTotals.cosmeticsCrafted = (nextTotals.cosmeticsCrafted ?? 0) + value;
  if (type === 'tea_chat') nextTotals.teaChatsCompleted = (nextTotals.teaChatsCompleted ?? 0) + value;
  if (type === 'treehouse_decorate') nextTotals.furnitureCrafted = (nextTotals.furnitureCrafted ?? 0) + value;

  for (const q of MAIN_QUESTS) {
    if (!rpg.activeQuestIds.includes(q.id) || rpg.completedQuestIds.includes(q.id)) continue;
    if (q.objectiveType !== type) continue;
    const prev = nextProgress[q.id] ?? 0;
    nextProgress[q.id] = isAbsoluteMax ? Math.max(prev, value) : prev + value;
  }

  const nextDailies = rpg.dailyBounties.map((b) => {
    if (b.claimed) return b;
    const match =
      b.objectiveType === type ||
      (b.objectiveType === 'unit_clear' &&
        (type === 'boss_clear' || type === 'jump_quest' || type === 'party_quest'));
    if (!match) return b;
    const nextVal =
      b.objectiveType === 'combo_reach' || isAbsoluteMax
        ? Math.max(b.progress, value)
        : b.progress + value;
    return { ...b, progress: Math.min(b.targetCount, nextVal) };
  });

  return {
    ...rpg,
    questProgress: nextProgress,
    dailyBounties: nextDailies,
    totals: nextTotals,
  };
}

export function countClaimableQuests(rpg: RpgState): number {
  const refreshed = refreshDailyBountiesIfNeeded(rpg);
  const mainCount = MAIN_QUESTS.filter((q) => getQuestStatus(refreshed, q) === 'claimable').length;
  const dailyCount = refreshed.dailyBounties.filter(
    (b) => !b.claimed && b.progress >= b.targetCount
  ).length;
  return mainCount + dailyCount;
}

export function evaluateAutoMedals(
  rpg: RpgState,
  unlockedPetsCount: number
): { rpg: RpgState; newlyUnlocked: string[] } {
  const have = new Set(rpg.unlockedMedals);
  const newlyUnlocked: string[] = [];

  const grant = (id: string) => {
    if (!have.has(id) && MEDALS.some((m) => m.id === id)) {
      have.add(id);
      newlyUnlocked.push(id);
    }
  };

  const tier = JOBS[rpg.jobId]?.tier ?? 0;
  if (tier >= 1) grant('medal_job_awakened');
  if (tier >= 2) grant('medal_grand_master');
  if (tier >= 3) grant('medal_tier3_legend');
  if (rpg.totals.bossesDefeated >= 1) grant('medal_first_raider');
  if (rpg.totals.bossesDefeated >= 3) grant('medal_raid_commander');
  if (rpg.totals.maxCombo >= 10) grant('medal_combo_ace');
  if (rpg.totals.starForcesDone >= 3) grant('medal_star_smith');
  if (rpg.totals.monstersDefeated >= 30) grant('medal_word_hunter');
  if (rpg.totals.mistakesReviewed >= 5) grant('medal_scholar_clean');
  if ((rpg.totals.jumpQuestsCleared ?? 0) >= 1) grant('medal_jump_master');
  if ((rpg.totals.cubesUsed ?? 0) >= 3) grant('medal_cube_artisan');
  if ((rpg.totals.speakingPerfectCount ?? 0) >= 3) grant('medal_golden_voice');
  if ((rpg.totals.partyQuestsCleared ?? 0) >= 1) grant('medal_party_star');
  if ((rpg.totals.cosmeticsCrafted ?? 0) >= 2) grant('medal_atelier_designer');
  if ((rpg.totals.teaChatsCompleted ?? 0) >= 2) grant('medal_tea_host');
  if ((rpg.totals.furnitureCrafted ?? 0) >= 2) grant('medal_cozy_architect');
  if (unlockedPetsCount >= 3) grant('medal_pet_friend');
  if ((rpg.bossCleared['cloud-citadel'] ?? 0) >= 1) grant('medal_dragon_slayer');

  const totalBestiaryCards = Object.values(rpg.bestiary ?? {}).reduce(
    (sum, e) => sum + (e?.cards ?? 0),
    0
  );
  if (totalBestiaryCards >= 10) grant('medal_bestiary_collector');

  // Total equipped stars >= 10
  const equippedStars = (['weapon', 'hat', 'cape', 'outfit'] as EquipSlot[]).reduce((sum, s) => {
    const uid = rpg.equipped[s];
    const item = rpg.inventory.find((i) => i.uid === uid);
    return sum + (item?.stars ?? 0);
  }, 0);
  if (equippedStars >= 10) grant('medal_star_ten');

  // 5 new depth-system medals
  const hasFashionS = (rpg.fashionShow?.lookbook ?? []).some((e) => e.grade === 'S');
  if (hasFashionS) grant('medal_fashion_icon');
  if ((rpg.starTower?.bestFloor ?? 0) >= 6) grant('medal_star_tower');
  const anyPetEvolved = Object.values(rpg.petGrowth ?? {}).some((g) => (g?.stage ?? 1) >= 2);
  if (anyPetEvolved || (rpg.totals.petsEvolved ?? 0) >= 1) grant('medal_pet_awakener');
  const socketedCount = (rpg.starChartSlots ?? []).filter(Boolean).length;
  if (socketedCount >= 3) grant('medal_star_chart');
  if ((rpg.mistPurification?.purifiedTotal ?? 0) >= 5) grant('medal_mist_purifier');

  const equippedMedalId = rpg.equippedMedalId ?? newlyUnlocked[0] ?? null;

  return {
    rpg: {
      ...rpg,
      unlockedMedals: Array.from(have),
      equippedMedalId,
    },
    newlyUnlocked,
  };
}

/* ── 5 Depth Systems Engine Actions ───────────────────────────────────────── */

export function feedPetBiscuit(
  rpg: RpgState,
  petId: string
): {
  ok: boolean;
  reason?: string;
  rpg: RpgState;
  evolved: boolean;
  stageBefore: 1 | 2 | 3;
  stageAfter: 1 | 2 | 3;
  xpAfter: number;
} {
  const biscuits = rpg.consumables.petBiscuit ?? 0;
  if (biscuits <= 0) {
    return {
      ok: false,
      reason: '星光宠物饼干不足！可在商店购买，或通过穿搭秀、无尽星塔、净化错题与树屋茶会获得。',
      rpg,
      evolved: false,
      stageBefore: 1,
      stageAfter: 1,
      xpAfter: 0,
    };
  }
  const cur = getPetGrowthRecord(rpg, petId);
  if (cur.stage >= 3 && cur.xp >= 200) {
    return {
      ok: false,
      reason: '这只灵伴已经达到三阶星光觉醒巅峰啦！',
      rpg,
      evolved: false,
      stageBefore: 3,
      stageAfter: 3,
      xpAfter: cur.xp,
    };
  }

  const nextXp = Math.min(200, cur.xp + PET_BISCUIT_XP);
  const nextStage = getPetStageForXp(nextXp);
  const evolved = nextStage > cur.stage;

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: biscuits - 1,
    },
    petGrowth: {
      ...(rpg.petGrowth ?? {}),
      [petId]: {
        xp: nextXp,
        stage: nextStage,
        fedCount: cur.fedCount + 1,
      },
    },
    totals: {
      ...rpg.totals,
      petsEvolved: (rpg.totals.petsEvolved ?? 0) + (evolved ? 1 : 0),
    },
  };

  nextRpg = evaluateAutoMedals(nextRpg, 1).rpg;

  return {
    ok: true,
    rpg: nextRpg,
    evolved,
    stageBefore: cur.stage,
    stageAfter: nextStage,
    xpAfter: nextXp,
  };
}

export function equipStarChartCard(
  rpg: RpgState,
  slotIndex: 0 | 1 | 2,
  speciesId: string | null
): { ok: boolean; reason?: string; rpg: RpgState } {
  const curSlots: [string | null, string | null, string | null] = [
    rpg.starChartSlots?.[0] ?? null,
    rpg.starChartSlots?.[1] ?? null,
    rpg.starChartSlots?.[2] ?? null,
  ];

  if (speciesId === null) {
    curSlots[slotIndex] = null;
    return { ok: true, rpg: { ...rpg, starChartSlots: curSlots } };
  }

  const cards = rpg.bestiary?.[speciesId]?.cards ?? 0;
  if (cards <= 0 || !STAR_CHART_EFFECTS[speciesId]) {
    return { ok: false, reason: '需要先收集至少 1 张该词怪卡片才可镶嵌！', rpg };
  }

  // Remove from any other slot if already socketed
  for (let i = 0; i < 3; i++) {
    if (curSlots[i] === speciesId) curSlots[i] = null;
  }
  curSlots[slotIndex] = speciesId;

  const nextRpg = evaluateAutoMedals({ ...rpg, starChartSlots: curSlots }, 1).rpg;
  return { ok: true, rpg: nextRpg };
}

export function applyFashionShowResult(
  rpg: RpgState,
  coins: number,
  payload: {
    entry: FashionShowEntry;
    rewardCoins: number;
    rewardExp: number;
    rewardBiscuits: number;
    rewardStarRibbon: number;
  }
): {
  rpg: RpgState;
  coins: number;
  leveledUp: boolean;
  newLevel: number;
  isNewThemeBest: boolean;
} {
  const fs = rpg.fashionShow ?? {
    bestScores: {},
    completedThemeIds: [],
    lookbook: [],
    totalShows: 0,
  };
  const prevBest = fs.bestScores[payload.entry.themeId] ?? 0;
  const isNewThemeBest = payload.entry.score > prevBest;
  const completedSet = new Set(fs.completedThemeIds);
  if (FASHION_THEMES.some((t) => t.id === payload.entry.themeId)) {
    completedSet.add(payload.entry.themeId);
  }

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + Math.max(0, payload.rewardBiscuits),
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + Math.max(0, payload.rewardStarRibbon),
    },
    fashionShow: {
      bestScores: {
        ...fs.bestScores,
        [payload.entry.themeId]: Math.max(prevBest, payload.entry.score),
      },
      completedThemeIds: Array.from(completedSet),
      lookbook: [payload.entry, ...fs.lookbook].slice(0, 18),
      totalShows: fs.totalShows + 1,
    },
    totals: {
      ...rpg.totals,
      fashionShowsDone: (rpg.totals.fashionShowsDone ?? 0) + 1,
    },
  };

  if (payload.entry.usedVoice) {
    nextRpg = applyQuestEvent(nextRpg, 'speaking_pass', 1);
  }
  const expRes = grantExpToRpg(nextRpg, payload.rewardExp);
  nextRpg = evaluateAutoMedals(expRes.rpg, 1).rpg;

  return {
    rpg: nextRpg,
    coins: coins + Math.max(0, payload.rewardCoins),
    leveledUp: expRes.leveledUp,
    newLevel: expRes.rpg.level,
    isNewThemeBest,
  };
}

export function applyStarTowerRun(
  rpg: RpgState,
  coins: number,
  payload: {
    floorsCleared: number;
    earnedCoins: number;
    earnedExp: number;
    earnedBiscuits: number;
    earnedStarRibbon: number;
  }
): {
  rpg: RpgState;
  coins: number;
  leveledUp: boolean;
  newLevel: number;
  isNewRecord: boolean;
} {
  const st = rpg.starTower ?? { bestFloor: 0, totalRuns: 0, claimedMilestones: [] };
  const isNewRecord = payload.floorsCleared > st.bestFloor;
  const bestFloor = Math.max(st.bestFloor, payload.floorsCleared);

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + Math.max(0, payload.earnedBiscuits),
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + Math.max(0, payload.earnedStarRibbon),
    },
    starTower: {
      ...st,
      bestFloor,
      totalRuns: st.totalRuns + 1,
    },
    totals: {
      ...rpg.totals,
      towerBestFloor: Math.max(rpg.totals.towerBestFloor ?? 0, bestFloor),
    },
  };

  if (payload.floorsCleared > 0) {
    nextRpg = applyQuestEvent(nextRpg, 'monster_kill', payload.floorsCleared);
  }
  const expRes = grantExpToRpg(nextRpg, payload.earnedExp);
  nextRpg = evaluateAutoMedals(expRes.rpg, 1).rpg;

  return {
    rpg: nextRpg,
    coins: coins + Math.max(0, payload.earnedCoins),
    leveledUp: expRes.leveledUp,
    newLevel: expRes.rpg.level,
    isNewRecord,
  };
}

export function claimTowerMilestone(
  rpg: RpgState,
  coins: number,
  milestoneId: string
): { ok: boolean; reason?: string; rpg: RpgState; coins: number } {
  const def = TOWER_MILESTONES.find((m) => m.id === milestoneId);
  if (!def) return { ok: false, reason: '未找到该星塔里程碑', rpg, coins };
  const st = rpg.starTower ?? { bestFloor: 0, totalRuns: 0, claimedMilestones: [] };
  if (st.claimedMilestones.includes(milestoneId)) {
    return { ok: false, reason: '该星塔奖励已经领取过啦！', rpg, coins };
  }
  if (st.bestFloor < def.floor) {
    return { ok: false, reason: `需要先突破无尽星塔第 ${def.floor} 层哦！`, rpg, coins };
  }

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + def.rewardBiscuits,
      potentialCube: (rpg.consumables.potentialCube ?? 0) + (def.rewardPotentialCubes ?? 0),
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + def.rewardStarRibbon,
    },
    starTower: {
      ...st,
      claimedMilestones: [...st.claimedMilestones, milestoneId],
    },
  };

  nextRpg = grantExpToRpg(nextRpg, def.rewardExp).rpg;
  return { ok: true, rpg: nextRpg, coins: coins + def.rewardCoins };
}

export function applyMistPurified(rpg: RpgState, purifiedDelta = 1): RpgState {
  if (purifiedDelta <= 0) return rpg;
  const mp = rpg.mistPurification ?? { purifiedTotal: 0, claimedMilestones: [] };
  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + purifiedDelta,
    },
    mistPurification: {
      ...mp,
      purifiedTotal: mp.purifiedTotal + purifiedDelta,
    },
    totals: {
      ...rpg.totals,
      mistakesPurified: (rpg.totals.mistakesPurified ?? 0) + purifiedDelta,
    },
  };
  nextRpg = applyQuestEvent(nextRpg, 'mistake_review', purifiedDelta);
  nextRpg = evaluateAutoMedals(nextRpg, 1).rpg;
  return nextRpg;
}

export function claimPurificationMilestone(
  rpg: RpgState,
  coins: number,
  milestoneId: string
): { ok: boolean; reason?: string; rpg: RpgState; coins: number } {
  const def = PURIFICATION_MILESTONES.find((m) => m.id === milestoneId);
  if (!def) return { ok: false, reason: '未找到净化里程碑', rpg, coins };
  const mp = rpg.mistPurification ?? { purifiedTotal: 0, claimedMilestones: [] };
  if (mp.claimedMilestones.includes(milestoneId)) {
    return { ok: false, reason: '该净化奖励已领取！', rpg, coins };
  }
  if (mp.purifiedTotal < def.targetCount) {
    return { ok: false, reason: `还需再净化 ${def.targetCount - mp.purifiedTotal} 只迷雾精灵！`, rpg, coins };
  }

  const nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + def.rewardBiscuits,
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + def.rewardStarRibbon,
    },
    mistPurification: {
      ...mp,
      claimedMilestones: [...mp.claimedMilestones, milestoneId],
    },
  };
  return { ok: true, rpg: nextRpg, coins: coins + def.rewardCoins };
}

export function completePartnerStoryChapter(
  rpg: RpgState,
  coins: number,
  chapterId: string,
  choiceId: string
): {
  ok: boolean;
  reason?: string;
  rpg: RpgState;
  coins: number;
  nicknameGranted: string;
  isFirstClear: boolean;
} {
  const chapter = PARTNER_STORY_CHAPTERS.find((c) => c.id === chapterId);
  if (!chapter) {
    return { ok: false, reason: '未找到剧情章节', rpg, coins, nicknameGranted: '', isFirstClear: false };
  }
  const partnerPts = rpg.treehouse?.partnerAffinity?.[chapter.partnerId] ?? 0;
  const partnerLv = getPartnerAffinityInfo(partnerPts).level;
  if (partnerLv < chapter.reqAffinityLevel) {
    return {
      ok: false,
      reason: `需要伙伴好感达到 Lv.${chapter.reqAffinityLevel} 才能解锁该剧情章节！`,
      rpg,
      coins,
      nicknameGranted: '',
      isFirstClear: false,
    };
  }
  const choice = chapter.choices.find((ch) => ch.id === choiceId) ?? chapter.choices[0];
  const ps = rpg.partnerStories ?? {
    completedChapterIds: [],
    customNicknames: {},
    unlockedLetters: [],
  };
  const isFirstClear = !ps.completedChapterIds.includes(chapterId);

  const nextCompleted = isFirstClear
    ? [...ps.completedChapterIds, chapterId]
    : ps.completedChapterIds;
  const nextLetters = ps.unlockedLetters.includes(chapterId)
    ? ps.unlockedLetters
    : [...ps.unlockedLetters, chapterId];

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + (isFirstClear ? chapter.rewardBiscuits : 0),
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + (isFirstClear ? chapter.rewardStarRibbon : 0),
    },
    partnerStories: {
      completedChapterIds: nextCompleted,
      customNicknames: {
        ...ps.customNicknames,
        [chapter.partnerId]: choice.nicknameGranted,
      },
      unlockedLetters: nextLetters,
    },
    totals: {
      ...rpg.totals,
      storyChaptersRead: (rpg.totals.storyChaptersRead ?? 0) + (isFirstClear ? 1 : 0),
    },
  };

  if (isFirstClear) {
    nextRpg = grantExpToRpg(nextRpg, chapter.rewardExp).rpg;
  }

  return {
    ok: true,
    rpg: nextRpg,
    coins: coins + (isFirstClear ? chapter.rewardCoins : 0),
    nicknameGranted: choice.nicknameGranted,
    isFirstClear,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   3-PILLAR PURE SINGLE-PLAYER DEPTH ENGINE:
   Affix Alchemy Deckbuilder · Treehouse Café · Dynamic Island Weather
   ═══════════════════════════════════════════════════════════════════════════ */

export function getActiveWeatherId(rpg?: RpgState, todayStr = getLocalDateString()): WeatherId {
  const iw = rpg?.islandWeather;
  if (iw && iw.overrideWeatherId && iw.overrideDate === todayStr && WEATHER_BY_ID[iw.overrideWeatherId]) {
    return iw.overrideWeatherId;
  }
  return getNaturalWeatherForNow();
}

export function computeAlchemyPassiveBonus(rpg: RpgState): { atk: number; int: number } {
  const claimed = new Set(rpg.affixAlchemy?.claimedMilestones ?? []);
  let atk = 0;
  let int = 0;
  for (const m of ALCHEMY_MILESTONES) {
    if (claimed.has(m.id)) {
      atk += m.passiveAtk;
      int += m.passiveInt;
    }
  }
  return { atk, int };
}

export function applyAlchemyRunComplete(
  rpg: RpgState,
  coins: number,
  payload: {
    won: boolean;
    newlyForgedWords: string[];
    wordsForgedCount: number;
    draftedCardIds: string[];
    earnedCoins: number;
    earnedExp: number;
    earnedBiscuits: number;
    earnedStarRibbon: number;
  }
): {
  rpg: RpgState;
  coins: number;
  leveledUp: boolean;
  newLevel: number;
  newlyDiscoveredCount: number;
  newlyUnlockedCards: string[];
} {
  const prevAlc = rpg.affixAlchemy ?? {
    discoveredWords: [],
    unlockedCardIds: [...STARTER_AFFIX_CARD_IDS],
    runsCleared: 0,
    claimedMilestones: [],
  };
  const validWords = new Set(AFFIX_WORD_RECIPES.map((r) => r.word));
  const validCards = new Set(AFFIX_CARDS.map((c) => c.id));

  const nextDiscovered = new Set(prevAlc.discoveredWords);
  let newlyDiscoveredCount = 0;
  for (const w of payload.newlyForgedWords) {
    if (validWords.has(w) && !nextDiscovered.has(w)) {
      nextDiscovered.add(w);
      newlyDiscoveredCount += 1;
    }
  }

  const nextCards = new Set(prevAlc.unlockedCardIds);
  const newlyUnlockedCards: string[] = [];
  for (const cid of payload.draftedCardIds) {
    if (validCards.has(cid) && !nextCards.has(cid)) {
      nextCards.add(cid);
      newlyUnlockedCards.push(cid);
    }
  }

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + Math.max(0, Math.round(payload.earnedBiscuits)),
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + Math.max(0, Math.round(payload.earnedStarRibbon)),
    },
    affixAlchemy: {
      ...prevAlc,
      discoveredWords: Array.from(nextDiscovered),
      unlockedCardIds: Array.from(nextCards),
      runsCleared: prevAlc.runsCleared + (payload.won ? 1 : 0),
    },
    totals: {
      ...rpg.totals,
      alchemyWordsForged:
        (rpg.totals.alchemyWordsForged ?? 0) + Math.max(0, Math.round(payload.wordsForgedCount)),
    },
  };

  const expRes = grantExpToRpg(nextRpg, Math.max(0, Math.round(payload.earnedExp)));
  nextRpg = expRes.rpg;
  return {
    rpg: nextRpg,
    coins: coins + Math.max(0, Math.round(payload.earnedCoins)),
    leveledUp: expRes.leveledUp,
    newLevel: expRes.rpg.level,
    newlyDiscoveredCount,
    newlyUnlockedCards,
  };
}

export function claimAlchemyMilestone(
  rpg: RpgState,
  coins: number,
  milestoneId: string
): { ok: boolean; reason?: string; rpg: RpgState; coins: number } {
  const def = ALCHEMY_MILESTONES.find((m) => m.id === milestoneId);
  if (!def) return { ok: false, reason: '未找到词缀图鉴里程碑', rpg, coins };
  const alc = rpg.affixAlchemy ?? {
    discoveredWords: [],
    unlockedCardIds: [...STARTER_AFFIX_CARD_IDS],
    runsCleared: 0,
    claimedMilestones: [],
  };
  if (alc.claimedMilestones.includes(milestoneId)) {
    return { ok: false, reason: '该图鉴里程碑已领取！', rpg, coins };
  }
  if (alc.discoveredWords.length < def.targetWords) {
    return {
      ok: false,
      reason: `还需再炼成 ${def.targetWords - alc.discoveredWords.length} 个新构词！`,
      rpg,
      coins,
    };
  }
  const nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + def.rewardBiscuits,
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + def.rewardStarRibbon,
    },
    affixAlchemy: {
      ...alc,
      claimedMilestones: [...alc.claimedMilestones, milestoneId],
    },
  };
  return { ok: true, rpg: nextRpg, coins: coins + def.rewardCoins };
}

export function unlockCafeDish(
  rpg: RpgState,
  coins: number,
  dishId: string
): { ok: boolean; reason?: string; rpg: RpgState; coins: number } {
  const dish = CAFE_DISHES.find((d) => d.id === dishId);
  if (!dish) return { ok: false, reason: '未找到该食谱', rpg, coins };
  const cafe = rpg.treehouseCafe ?? {
    reputation: 0,
    unlockedDishIds: CAFE_DISHES.filter((d) => d.starter).map((d) => d.id),
    totalServed: 0,
    totalRevenue: 0,
    lastShiftDate: getLocalDateString(),
    shiftsToday: 0,
  };
  if (cafe.unlockedDishIds.includes(dishId)) {
    return { ok: false, reason: '这道招牌菜谱已经解锁啦！', rpg, coins };
  }
  const mats = rpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 };
  const needRibbon = dish.unlockRecipe.starRibbon ?? 0;
  const needCrystal = dish.unlockRecipe.melodyCrystal ?? 0;
  const needDew = dish.unlockRecipe.moonDew ?? 0;
  if (mats.starRibbon < needRibbon || mats.melodyCrystal < needCrystal || mats.moonDew < needDew) {
    return { ok: false, reason: '研发材料不足，去闯关、茶会或天气奇遇收集吧！', rpg, coins };
  }
  if (coins < dish.unlockCoins) {
    return { ok: false, reason: `枫币不足（需要 ${dish.unlockCoins} 枫币）`, rpg, coins };
  }
  const nextRpg: RpgState = {
    ...rpg,
    materials: {
      starRibbon: mats.starRibbon - needRibbon,
      melodyCrystal: mats.melodyCrystal - needCrystal,
      moonDew: mats.moonDew - needDew,
    },
    treehouseCafe: {
      ...cafe,
      unlockedDishIds: [...cafe.unlockedDishIds, dishId],
    },
  };
  return { ok: true, rpg: nextRpg, coins: coins - dish.unlockCoins };
}

export function applyCafeShiftComplete(
  rpg: RpgState,
  coins: number,
  payload: {
    customersServed: number;
    perfectCount: number;
    earnedCoins: number;
    earnedRep: number;
    earnedExp: number;
    earnedBiscuits: number;
    earnedStarRibbon: number;
  }
): {
  rpg: RpgState;
  coins: number;
  leveledUp: boolean;
  newLevel: number;
  cafeLvBefore: number;
  cafeLvAfter: number;
} {
  const today = getLocalDateString();
  const prevCafe = rpg.treehouseCafe ?? {
    reputation: 0,
    unlockedDishIds: CAFE_DISHES.filter((d) => d.starter).map((d) => d.id),
    totalServed: 0,
    totalRevenue: 0,
    lastShiftDate: today,
    shiftsToday: 0,
  };
  const cafeLvBefore = getCafePrestigeInfo(prevCafe.reputation).level;
  const nextRep = prevCafe.reputation + Math.max(0, Math.round(payload.earnedRep));
  const cafeLvAfter = getCafePrestigeInfo(nextRep).level;
  const revenue = Math.max(0, Math.round(payload.earnedCoins));

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + Math.max(0, Math.round(payload.earnedBiscuits)),
    },
    materials: {
      ...rpg.materials,
      starRibbon: (rpg.materials?.starRibbon ?? 0) + Math.max(0, Math.round(payload.earnedStarRibbon)),
    },
    treehouseCafe: {
      ...prevCafe,
      reputation: nextRep,
      totalServed: prevCafe.totalServed + Math.max(0, Math.round(payload.customersServed)),
      totalRevenue: prevCafe.totalRevenue + revenue,
      lastShiftDate: today,
      shiftsToday: prevCafe.lastShiftDate === today ? prevCafe.shiftsToday + 1 : 1,
    },
    totals: {
      ...rpg.totals,
      cafeCustomersServed:
        (rpg.totals.cafeCustomersServed ?? 0) + Math.max(0, Math.round(payload.customersServed)),
    },
  };

  const expRes = grantExpToRpg(nextRpg, Math.max(0, Math.round(payload.earnedExp)));
  nextRpg = expRes.rpg;
  return {
    rpg: nextRpg,
    coins: coins + revenue,
    leveledUp: expRes.leveledUp,
    newLevel: expRes.rpg.level,
    cafeLvBefore,
    cafeLvAfter,
  };
}

export function shiftIslandWeather(
  rpg: RpgState,
  coins: number,
  targetWeatherId: WeatherId
): { ok: boolean; reason?: string; rpg: RpgState; coins: number; wasFree: boolean } {
  if (!WEATHER_BY_ID[targetWeatherId]) {
    return { ok: false, reason: '未知的天象类型', rpg, coins, wasFree: false };
  }
  const today = getLocalDateString();
  const prevIw = rpg.islandWeather ?? {
    overrideWeatherId: null,
    overrideDate: '',
    lastShiftDate: '',
    shiftsToday: 0,
    claimedWonderDate: '',
    claimedWonderWeatherId: null,
    loggedWeatherIds: [],
    totalWondersDone: 0,
  };
  const currentId = getActiveWeatherId(rpg, today);
  if (currentId === targetWeatherId) {
    return { ok: false, reason: '当前浮岛正是这种天象哦！', rpg, coins, wasFree: false };
  }
  const usedToday = prevIw.lastShiftDate === today ? prevIw.shiftsToday : 0;
  const cost = usedToday === 0 ? 0 : 30;
  if (coins < cost) {
    return { ok: false, reason: `拨动天象星仪需要 ${cost} 枫币`, rpg, coins, wasFree: false };
  }
  const logged = new Set<WeatherId>(prevIw.loggedWeatherIds ?? []);
  logged.add(targetWeatherId);

  const nextRpg: RpgState = {
    ...rpg,
    islandWeather: {
      ...prevIw,
      overrideWeatherId: targetWeatherId,
      overrideDate: today,
      lastShiftDate: today,
      shiftsToday: usedToday + 1,
      loggedWeatherIds: Array.from(logged),
    },
  };
  return { ok: true, rpg: nextRpg, coins: coins - cost, wasFree: cost === 0 };
}

export function claimWeatherWonder(
  rpg: RpgState,
  coins: number,
  weatherId: WeatherId,
  optionQuality: 'best' | 'good'
): {
  ok: boolean;
  reason?: string;
  rpg: RpgState;
  coins: number;
  earnedCoins: number;
  earnedBiscuits: number;
  matKey: 'starRibbon' | 'melodyCrystal' | 'moonDew';
  matCount: number;
} {
  const def = WEATHER_BY_ID[weatherId];
  if (!def) {
    return {
      ok: false,
      reason: '未找到天象奇遇',
      rpg,
      coins,
      earnedCoins: 0,
      earnedBiscuits: 0,
      matKey: 'starRibbon',
      matCount: 0,
    };
  }
  const today = getLocalDateString();
  const prevIw = rpg.islandWeather ?? {
    overrideWeatherId: null,
    overrideDate: '',
    lastShiftDate: '',
    shiftsToday: 0,
    claimedWonderDate: '',
    claimedWonderWeatherId: null,
    loggedWeatherIds: [],
    totalWondersDone: 0,
  };
  if (prevIw.claimedWonderDate === today) {
    return {
      ok: false,
      reason: '今日的天象奇遇赠礼已经领取过啦，明天再来邂逅新天象吧！',
      rpg,
      coins,
      earnedCoins: 0,
      earnedBiscuits: 0,
      matKey: def.wonderRewardMat,
      matCount: 0,
    };
  }

  const earnedCoins = def.wonderRewardCoins + (optionQuality === 'best' ? 25 : 0);
  const earnedBiscuits = def.wonderRewardBiscuits;
  const matCount = optionQuality === 'best' ? 2 : 1;
  const logged = new Set<WeatherId>(prevIw.loggedWeatherIds ?? []);
  logged.add(weatherId);

  let nextRpg: RpgState = {
    ...rpg,
    consumables: {
      ...rpg.consumables,
      petBiscuit: (rpg.consumables.petBiscuit ?? 0) + earnedBiscuits,
    },
    materials: {
      ...rpg.materials,
      [def.wonderRewardMat]: (rpg.materials?.[def.wonderRewardMat] ?? 0) + matCount,
    },
    islandWeather: {
      ...prevIw,
      claimedWonderDate: today,
      claimedWonderWeatherId: weatherId,
      loggedWeatherIds: Array.from(logged),
      totalWondersDone: prevIw.totalWondersDone + 1,
    },
    totals: {
      ...rpg.totals,
      weatherWondersCompleted: (rpg.totals.weatherWondersCompleted ?? 0) + 1,
    },
  };
  nextRpg = grantExpToRpg(nextRpg, 85).rpg;

  return {
    ok: true,
    rpg: nextRpg,
    coins: coins + earnedCoins,
    earnedCoins,
    earnedBiscuits,
    matKey: def.wonderRewardMat,
    matCount,
  };
}

/* ── Learning Analytics, Check-In Streaks & 5-Axis Radar Engine ───────────── */

function shiftLocalDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function computeStreakFromDates(checkInDates: string[], todayStr = getLocalDateString()): number {
  const set = new Set(checkInDates);
  const yesterdayStr = shiftLocalDate(todayStr, -1);
  let cursor = set.has(todayStr) ? todayStr : set.has(yesterdayStr) ? yesterdayStr : null;
  if (!cursor) return 0;
  let streak = 0;
  while (cursor && set.has(cursor)) {
    streak += 1;
    cursor = shiftLocalDate(cursor, -1);
  }
  return streak;
}

export function recordStudyActivity(
  rpg: RpgState,
  activity: Partial<DailyStudyLogEntry>,
  todayStr = getLocalDateString()
): RpgState {
  const prev = rpg.learningAnalytics;
  const checkSet = new Set(prev.checkInDates);
  checkSet.add(todayStr);
  const nextCheckIns = Array.from(checkSet).sort().slice(-60);
  const nextStreak = computeStreakFromDates(nextCheckIns, todayStr);
  const nextBest = Math.max(prev.bestStreakDays, nextStreak);

  const existingDay = prev.weeklyLog[todayStr] ?? {
    words: 0,
    grammar: 0,
    reading: 0,
    phonics: 0,
    speaking: 0,
    reviews: 0,
  };
  const updatedDay: DailyStudyLogEntry = {
    words: existingDay.words + (activity.words ?? 0),
    grammar: existingDay.grammar + (activity.grammar ?? 0),
    reading: existingDay.reading + (activity.reading ?? 0),
    phonics: existingDay.phonics + (activity.phonics ?? 0),
    speaking: existingDay.speaking + (activity.speaking ?? 0),
    reviews: existingDay.reviews + (activity.reviews ?? 0),
  };

  const mergedLog: Record<string, DailyStudyLogEntry> = {
    ...prev.weeklyLog,
    [todayStr]: updatedDay,
  };
  const prunedKeys = Object.keys(mergedLog).sort().slice(-14);
  const prunedLog: Record<string, DailyStudyLogEntry> = {};
  for (const k of prunedKeys) {
    prunedLog[k] = mergedLog[k];
  }

  return {
    ...rpg,
    learningAnalytics: {
      ...prev,
      checkInDates: nextCheckIns,
      streakDays: nextStreak,
      bestStreakDays: nextBest,
      weeklyLog: prunedLog,
    },
  };
}

export function claimDailyCheckIn(
  rpg: RpgState,
  todayStr = getLocalDateString()
): {
  rpg: RpgState;
  rewardCoins: number;
  rewardExp: number;
  streakDays: number;
  alreadyCheckedIn: boolean;
  grantedMakeupCard: boolean;
} {
  const prev = rpg.learningAnalytics;
  if (prev.lastCheckInRewardDate === todayStr) {
    return {
      rpg,
      rewardCoins: 0,
      rewardExp: 0,
      streakDays: computeStreakFromDates(prev.checkInDates, todayStr),
      alreadyCheckedIn: true,
      grantedMakeupCard: false,
    };
  }
  const checkSet = new Set(prev.checkInDates);
  checkSet.add(todayStr);
  const nextCheckIns = Array.from(checkSet).sort().slice(-60);
  const nextStreak = computeStreakFromDates(nextCheckIns, todayStr);
  const grantedMakeupCard = nextStreak > 0 && nextStreak % 7 === 0;
  const rewardCoins = 30 + Math.min(70, nextStreak * 5);
  const rewardExp = 45 + Math.min(90, nextStreak * 8);

  let nextRpg: RpgState = {
    ...rpg,
    learningAnalytics: {
      ...prev,
      checkInDates: nextCheckIns,
      lastCheckInRewardDate: todayStr,
      streakDays: nextStreak,
      bestStreakDays: Math.max(prev.bestStreakDays, nextStreak),
      makeupCards: prev.makeupCards + (grantedMakeupCard ? 1 : 0),
    },
  };
  nextRpg = grantExpToRpg(nextRpg, rewardExp).rpg;
  return {
    rpg: nextRpg,
    rewardCoins,
    rewardExp,
    streakDays: nextStreak,
    alreadyCheckedIn: false,
    grantedMakeupCard,
  };
}

export function useMakeupCardForYesterday(
  rpg: RpgState,
  todayStr = getLocalDateString()
): { rpg: RpgState; ok: boolean; reason?: string; streakDays: number } {
  const prev = rpg.learningAnalytics;
  const liveStreak = computeStreakFromDates(prev.checkInDates, todayStr);
  const yesterdayStr = shiftLocalDate(todayStr, -1);
  if (prev.checkInDates.length === 0) {
    return {
      rpg,
      ok: false,
      reason: '先完成今天的首日打卡，日后若意外断签再用补签卡衔接连胜吧！',
      streakDays: liveStreak,
    };
  }
  if (prev.checkInDates.includes(yesterdayStr)) {
    return { rpg, ok: false, reason: '昨天已经打卡过了，无需补签。', streakDays: liveStreak };
  }
  if (prev.makeupCards <= 0) {
    return {
      rpg,
      ok: false,
      reason: '补签卡不足（每连续打卡 7 天可免费获赠 1 张补签卡）。',
      streakDays: liveStreak,
    };
  }
  const checkSet = new Set(prev.checkInDates);
  checkSet.add(yesterdayStr);
  const nextCheckIns = Array.from(checkSet).sort().slice(-60);
  const nextStreak = computeStreakFromDates(nextCheckIns, todayStr);
  return {
    ok: true,
    streakDays: nextStreak,
    rpg: {
      ...rpg,
      learningAnalytics: {
        ...prev,
        checkInDates: nextCheckIns,
        streakDays: nextStreak,
        bestStreakDays: Math.max(prev.bestStreakDays, nextStreak),
        makeupCards: prev.makeupCards - 1,
      },
    },
  };
}

export function markDailyShieldComplete(
  rpg: RpgState,
  todayStr = getLocalDateString()
): { rpg: RpgState; newlyCompleted: boolean; rewardCoins: number; rewardExp: number } {
  const prev = rpg.learningAnalytics;
  if (prev.dailyShieldDate === todayStr && prev.dailyShieldDone) {
    return { rpg, newlyCompleted: false, rewardCoins: 0, rewardExp: 0 };
  }
  const rewardCoins = 55;
  const rewardExp = 90;
  let nextRpg = recordStudyActivity(rpg, { reviews: 5 }, todayStr);
  nextRpg = {
    ...nextRpg,
    learningAnalytics: {
      ...nextRpg.learningAnalytics,
      dailyShieldDate: todayStr,
      dailyShieldDone: true,
    },
  };
  nextRpg = grantExpToRpg(nextRpg, rewardExp).rpg;
  return { rpg: nextRpg, newlyCompleted: true, rewardCoins, rewardExp };
}

export interface RadarAbilityScores {
  vocab: number;
  grammar: number;
  reading: number;
  phonics: number;
  speaking: number;
  weakestKey: 'vocab' | 'grammar' | 'reading' | 'phonics' | 'speaking';
  weakestLabel: string;
  adviceZh: string;
}

export function computeRadarScores(
  progress: PlayerProgress,
  totalUnitCount: number
): RadarAbilityScores {
  const safeUnits = Math.max(1, totalUnitCount);
  const totalStars = Object.values(progress.unitStars ?? {}).reduce((s, n) => s + (n || 0), 0);
  const grammarDone = Object.values(progress.grammarCleared ?? {}).filter(Boolean).length;
  const readingDone = Object.values(progress.readingCleared ?? {}).filter(Boolean).length;
  const phonicsDone = Object.values(progress.phonicsCleared ?? {}).filter(Boolean).length;
  const speakingPassed = progress.rpg.totals.speakingPassed ?? 0;
  const weeklySpeaking = Object.values(progress.rpg.learningAnalytics?.weeklyLog ?? {}).reduce(
    (s, entry) => s + (entry?.speaking ?? 0),
    0
  );
  const alchemyWords = progress.rpg.affixAlchemy?.discoveredWords?.length ?? 0;

  const vocab = Math.min(100, Math.round(18 + (totalStars / (safeUnits * 2)) * 65 + alchemyWords * 1.4));
  const grammar = Math.min(100, Math.round(15 + (grammarDone / Math.max(6, safeUnits * 0.45)) * 85));
  const reading = Math.min(100, Math.round(15 + (readingDone / Math.max(6, safeUnits * 0.45)) * 85));
  const phonics = Math.min(100, Math.round(15 + (phonicsDone / Math.max(6, safeUnits * 0.45)) * 85));
  const speaking = Math.min(100, Math.round(15 + Math.min(1, (speakingPassed + weeklySpeaking) / 18) * 85));

  const entries: Array<{ key: RadarAbilityScores['weakestKey']; label: string; score: number; advice: string }> = [
    { key: 'vocab', label: '词汇构词', score: vocab, advice: '建议打 1 局横版词怪狩猎或词缀魔法炼金，快速扩充词汇量。' },
    { key: 'grammar', label: '语法运用', score: grammar, advice: '建议进入任意单元预习页挑战「语法闯关」，巩固核心句型。' },
    { key: 'reading', label: '语境阅读', score: reading, advice: '建议在单元页体验「阅读冒险」或在错题本生成 AI 微故事。' },
    { key: 'phonics', label: '自然拼读', score: phonics, advice: '建议听音辨词挑战「自然拼读」，让见词能读更轻松。' },
    { key: 'speaking', label: '口语表达', score: speaking, advice: '建议去浮岛树屋开启「AI 伙伴自由英语聊」或单词跟读评测。' },
  ];
  entries.sort((a, b) => a.score - b.score);
  const weakest = entries[0];

  return {
    vocab,
    grammar,
    reading,
    phonics,
    speaking,
    weakestKey: weakest.key,
    weakestLabel: weakest.label,
    adviceZh: weakest.advice,
  };
}

/* ── Mystery Pet Egg Blind-Box Hatching Engine (Pillar 3) ─────────────────── */

export interface EggHatchOutcome {
  ok: boolean;
  reason?: string;
  progress: PlayerProgress;
  pet?: CompanionPet;
  isNewPet: boolean;
  isShiny: boolean;
  bonusCoins: number;
  bonusXp: number;
  bonusBiscuits: number;
  headline: string;
  detail: string;
}

export function hatchMysteryEgg(
  progress: PlayerProgress,
  tier: MysteryEggTier,
  allPets: CompanionPet[]
): EggHatchOutcome {
  const eggs: MysteryEggsBag = progress.rpg.mysteryEggs ?? {
    meadow: 0,
    starlight: 0,
    legendary: 0,
  };
  if ((eggs[tier] ?? 0) <= 0) {
    return {
      ok: false,
      reason: '这种魔宠蛋已经孵完啦，再去浮岛打怪收集吧！',
      progress,
      isNewPet: false,
      isShiny: false,
      bonusCoins: 0,
      bonusXp: 0,
      bonusBiscuits: 0,
      headline: '',
      detail: '',
    };
  }

  const meta = MYSTERY_EGG_META[tier];
  const nextEggs: MysteryEggsBag = {
    ...eggs,
    [tier]: Math.max(0, eggs[tier] - 1),
  };
  const lockedPets = allPets.filter((p) => !progress.unlockedPets.includes(p.id));
  const shinySet = new Set(progress.rpg.shinyPetIds ?? []);

  // Roll whether we unlock a brand new pet (high chance if locked pets exist!)
  const unlockChance = tier === 'legendary' ? 0.9 : tier === 'starlight' ? 0.65 : 0.45;
  let pickedPet: CompanionPet;
  let isNewPet = false;

  if (lockedPets.length > 0 && Math.random() < unlockChance) {
    pickedPet = lockedPets[Math.floor(Math.random() * lockedPets.length)];
    isNewPet = true;
  } else {
    const ownedPool = allPets.filter((p) => progress.unlockedPets.includes(p.id));
    pickedPet =
      ownedPool[Math.floor(Math.random() * ownedPool.length)] ??
      allPets[0];
  }

  // Roll Shiny prism form!
  const rolledShiny = Math.random() < meta.shinyChance;
  const isShiny = rolledShiny || (tier === 'legendary' && !shinySet.has(pickedPet.id));
  const newlyShiny = isShiny && !shinySet.has(pickedPet.id);
  if (newlyShiny) {
    shinySet.add(pickedPet.id);
  }

  const nextUnlockedPets = isNewPet
    ? Array.from(new Set([...progress.unlockedPets, pickedPet.id]))
    : progress.unlockedPets;

  const prevGrowth = progress.rpg.petGrowth?.[pickedPet.id] ?? { xp: 0, stage: 1, fedCount: 0 };
  const addedXp = isNewPet ? Math.round(meta.bonusXp * 0.5) : meta.bonusXp;
  const nextXp = Math.min(500, prevGrowth.xp + addedXp);
  const nextStage = getPetStageForXp(nextXp);

  const bonusCoins = meta.bonusCoins + (isShiny ? 40 : 0);
  const bonusBiscuits = meta.bonusBiscuits;

  const nextProgress: PlayerProgress = {
    ...progress,
    coins: progress.coins + bonusCoins,
    unlockedPets: nextUnlockedPets,
    activePetId: isNewPet ? pickedPet.id : progress.activePetId,
    rpg: {
      ...progress.rpg,
      mysteryEggs: nextEggs,
      shinyPetIds: Array.from(shinySet),
      totalEggsHatched: (progress.rpg.totalEggsHatched ?? 0) + 1,
      petGrowth: {
        ...(progress.rpg.petGrowth ?? {}),
        [pickedPet.id]: {
          xp: nextXp,
          stage: nextStage,
          fedCount: prevGrowth.fedCount + 1,
        },
      },
      consumables: {
        ...progress.rpg.consumables,
        petBiscuit: (progress.rpg.consumables.petBiscuit ?? 0) + bonusBiscuits,
      },
    },
  };

  let headline = '';
  let detail = '';
  if (isNewPet && newlyShiny) {
    headline = `✨ 传说级欧皇！孵出【闪光异色 · ${pickedPet.name}】！`;
    detail = `不仅解锁全新灵伴，还直接觉醒璀璨星虹闪光形态！战斗狂热金币 +15%，另赠 +${bonusCoins} 枫币与饼干 ×${bonusBiscuits}！`;
  } else if (isNewPet) {
    headline = `🎉 新萌宠破壳啦！【${pickedPet.name}】加入冒险！`;
    detail = `已自动为你切换出战，附赠 +${addedXp} 亲密经验、+${bonusCoins} 枫币与星光饼干 ×${bonusBiscuits}！`;
  } else if (newlyShiny) {
    headline = `✨ 闪光觉醒！【${pickedPet.name}】进化为闪光异色形态！`;
    detail = `浑身散发星光彩虹特效！同时获得 +${addedXp} 亲密经验、+${bonusCoins} 枫币与星光饼干 ×${bonusBiscuits}！`;
  } else {
    headline = `🥚 孵出【${pickedPet.name}】的超级成长能量！`;
    detail = `${pickedPet.name} 开心得原地转圈：亲密经验 +${addedXp}，另赠 +${bonusCoins} 枫币与星光饼干 ×${bonusBiscuits}！`;
  }

  return {
    ok: true,
    progress: nextProgress,
    pet: pickedPet,
    isNewPet,
    isShiny: newlyShiny || isShiny,
    bonusCoins,
    bonusXp: addedXp,
    bonusBiscuits,
    headline,
    detail,
  };
}

/* ── Treehouse Daily Mystery Shop Engine (Pillar 5) ───────────────────────── */

export function buyDailyMysteryShopOffer(
  progress: PlayerProgress,
  offerId: string,
  todayStr = getLocalDateString()
): { ok: boolean; reason?: string; progress: PlayerProgress; message?: string } {
  const offers = getDailyMysteryShopOffers(todayStr);
  const offer = offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, reason: '今日神秘货架已刷新，请重新挑选！', progress };
  }
  const shopState =
    progress.rpg.dailyMysteryShop?.date === todayStr
      ? progress.rpg.dailyMysteryShop
      : { date: todayStr, boughtOfferIds: [] };

  if (shopState.boughtOfferIds.includes(offer.id)) {
    return { ok: false, reason: '这件今日限定好物已经买过啦，明天再来逛！', progress };
  }
  if (offer.kind === 'cosmetic' && offer.cosmeticId && progress.rpg.unlockedCosmetics.includes(offer.cosmeticId)) {
    return { ok: false, reason: '你已经拥有这件酷炫装扮啦，可直接去穿戴！', progress };
  }
  if (progress.coins < offer.priceCoins) {
    return { ok: false, reason: `还差 ${offer.priceCoins - progress.coins} 枫币，再去打一关就够啦！`, progress };
  }

  let nextRpg: RpgState = {
    ...progress.rpg,
    dailyMysteryShop: {
      date: todayStr,
      boughtOfferIds: [...shopState.boughtOfferIds, offer.id],
    },
  };

  let message = `成功抢购「${offer.name}」！`;

  if (offer.kind === 'cosmetic' && offer.cosmeticId) {
    const def = getCosmeticById(offer.cosmeticId);
    nextRpg = {
      ...nextRpg,
      unlockedCosmetics: Array.from(new Set([...nextRpg.unlockedCosmetics, offer.cosmeticId])),
      equippedCosmetics: def
        ? { ...nextRpg.equippedCosmetics, [def.slot]: offer.cosmeticId }
        : nextRpg.equippedCosmetics,
    };
    message = `抢购成功！已自动为你穿上限定装扮「${def?.name ?? offer.name}」！`;
  } else if (offer.kind === 'egg' && offer.eggTier) {
    const curEggs = nextRpg.mysteryEggs ?? { meadow: 0, starlight: 0, legendary: 0 };
    nextRpg = {
      ...nextRpg,
      mysteryEggs: {
        ...curEggs,
        [offer.eggTier]: curEggs[offer.eggTier] + 1,
      },
    };
    message = `抢购成功！「${offer.name}」已放进孵化台，快去敲蛋开盲盒吧！`;
  } else if (offer.kind === 'biscuits' && offer.biscuitCount) {
    nextRpg = {
      ...nextRpg,
      consumables: {
        ...nextRpg.consumables,
        petBiscuit: (nextRpg.consumables.petBiscuit ?? 0) + offer.biscuitCount,
      },
    };
    message = `抢购成功！星光宠物饼干 +${offer.biscuitCount}，快去喂萌宠进化吧！`;
  } else if (offer.kind === 'bundle') {
    nextRpg = {
      ...nextRpg,
      consumables: {
        ...nextRpg.consumables,
        potentialCube: (nextRpg.consumables.potentialCube ?? 0) + (offer.cubeCount ?? 1),
        expCharm: (nextRpg.consumables.expCharm ?? 0) + (offer.expCharmCount ?? 1),
      },
    };
    message = `抢购成功！获得奇幻潜能魔方 ×${offer.cubeCount ?? 1} + 双倍经验糖果 ×${offer.expCharmCount ?? 1}！`;
  }

  return {
    ok: true,
    progress: {
      ...progress,
      coins: progress.coins - offer.priceCoins,
      rpg: nextRpg,
    },
    message,
  };
}

/* ── Round 2 Engines: Daily Lucky Wheel, Bonus Flip, Preview Supply, Stickers ─ */

export function spinDailyLuckyWheel(
  progress: PlayerProgress,
  todayStr = getLocalDateString()
): {
  ok: boolean;
  reason?: string;
  prize?: LuckyWheelPrizeDef;
  prizeIndex?: number;
  progress: PlayerProgress;
} {
  if (progress.rpg.lastLuckySpinDate === todayStr) {
    return { ok: false, reason: '今天的免费星光转盘已经转过啦，明天再来试手气吧！', progress };
  }

  const totalWeight = LUCKY_WHEEL_PRIZES.reduce((sum, p) => sum + p.weight, 0);
  let r = Math.random() * totalWeight;
  let pickedIndex = 0;
  for (let i = 0; i < LUCKY_WHEEL_PRIZES.length; i++) {
    r -= LUCKY_WHEEL_PRIZES[i].weight;
    if (r <= 0) {
      pickedIndex = i;
      break;
    }
  }
  const prize = LUCKY_WHEEL_PRIZES[pickedIndex] ?? LUCKY_WHEEL_PRIZES[0];

  let nextCoins = progress.coins;
  let nextConsumables = { ...progress.rpg.consumables };
  let nextEggs: MysteryEggsBag = {
    ...(progress.rpg.mysteryEggs ?? { meadow: 0, starlight: 0, legendary: 0 }),
  };

  switch (prize.id as LuckyWheelPrizeKind) {
    case 'coins_50':
      nextCoins += 50;
      break;
    case 'coins_120':
      nextCoins += 120;
      break;
    case 'biscuits_2':
      nextConsumables.petBiscuit = (nextConsumables.petBiscuit ?? 0) + 2;
      break;
    case 'exp_charm_1':
      nextConsumables.expCharm = (nextConsumables.expCharm ?? 0) + 1;
      break;
    case 'cube_1':
      nextConsumables.potentialCube = (nextConsumables.potentialCube ?? 0) + 1;
      break;
    case 'egg_meadow':
      nextEggs.meadow += 1;
      break;
    case 'egg_starlight':
      nextEggs.starlight += 1;
      break;
  }

  return {
    ok: true,
    prize,
    prizeIndex: pickedIndex,
    progress: {
      ...progress,
      coins: nextCoins,
      rpg: {
        ...progress.rpg,
        lastLuckySpinDate: todayStr,
        totalLuckySpins: (progress.rpg.totalLuckySpins ?? 0) + 1,
        consumables: nextConsumables,
        mysteryEggs: nextEggs,
      },
    },
  };
}

export function claimBonusFlipReward(
  progress: PlayerProgress,
  kind: BonusFlipRewardKind,
  amount: number
): PlayerProgress {
  let nextCoins = progress.coins;
  const nextConsumables = { ...progress.rpg.consumables };
  const nextEggs: MysteryEggsBag = {
    ...(progress.rpg.mysteryEggs ?? { meadow: 0, starlight: 0, legendary: 0 }),
  };

  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  if (kind === 'coins') {
    nextCoins += safeAmount;
  } else if (kind === 'biscuits') {
    nextConsumables.petBiscuit = (nextConsumables.petBiscuit ?? 0) + safeAmount;
  } else if (kind === 'exp_charm') {
    nextConsumables.expCharm = (nextConsumables.expCharm ?? 0) + safeAmount;
  } else if (kind === 'star_scroll') {
    nextConsumables.starScroll = (nextConsumables.starScroll ?? 0) + safeAmount;
  } else if (kind === 'egg_meadow') {
    nextEggs.meadow += safeAmount;
  }

  return {
    ...progress,
    coins: nextCoins,
    rpg: {
      ...progress.rpg,
      consumables: nextConsumables,
      mysteryEggs: nextEggs,
    },
  };
}

export function claimPreviewSupplyBiscuit(
  progress: PlayerProgress,
  unitId: string
): { ok: boolean; progress: PlayerProgress } {
  const claimed = progress.rpg.previewSupplyUnitIds ?? [];
  if (claimed.includes(unitId)) {
    return { ok: false, progress };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      rpg: {
        ...progress.rpg,
        previewSupplyUnitIds: [...claimed, unitId],
        consumables: {
          ...progress.rpg.consumables,
          petBiscuit: (progress.rpg.consumables.petBiscuit ?? 0) + 1,
        },
      },
    },
  };
}

export function computeUnlockedStickerIds(progress: PlayerProgress): Set<string> {
  const set = new Set<string>();
  const rpg = progress.rpg;
  const totalEggs = rpg.totalEggsHatched ?? 0;
  const maxCombo = rpg.maxComboEver ?? 0;
  const has3Star = Object.values(progress.unitStars).some((s) => s >= 3);
  const mistPurified = rpg.mistPurification?.purifiedTotal ?? 0;
  const checkInCount = Math.max(
    rpg.learningAnalytics?.bestStreakDays ?? 0,
    rpg.learningAnalytics?.streakDays ?? 0
  );
  const teaChatsCount = Math.max(
    rpg.totals.teaChatsCompleted ?? 0,
    rpg.treehouse?.teaChatsCompletedIds?.length ?? 0
  );

  if (totalEggs >= 1) set.add('first_egg');
  if ((rpg.shinyPetIds?.length ?? 0) >= 1) set.add('shiny_pal');
  if ((rpg.goldenMimicsCaught ?? 0) >= 1) set.add('mimic_catcher');
  if (maxCombo >= 5) set.add('combo_5');
  if (maxCombo >= 10) set.add('combo_10');
  if ((rpg.totalLuckySpins ?? 0) >= 1) set.add('wheel_spinner');
  if (totalEggs >= 5) set.add('egg_collector_5');
  if (has3Star) set.add('boss_breaker');
  if (teaChatsCount >= 1) set.add('treehouse_friend');
  if (mistPurified >= 3) set.add('mist_hero');
  if ((rpg.unlockedCosmetics?.length ?? 0) >= 2) set.add('fashion_star');
  if (checkInCount >= 3) set.add('daily_3');
  return set;
}

export function startPetPatrol(
  progress: PlayerProgress,
  petId: string,
  durationMin: 2 | 10 = 2,
  nowMs = Date.now()
): { ok: boolean; reason?: string; progress: PlayerProgress } {
  const prev = progress.rpg.petPatrol;
  if (prev && prev.petId && prev.startedAtMs > 0 && prev.durationMin > 0) {
    return { ok: false, reason: '已经有灵伴正在浮岛巡逻中啦，等ta带宝箱回来再出发吧！', progress };
  }
  if (!progress.unlockedPets.includes(petId)) {
    return { ok: false, reason: '请先解锁这只灵伴后再派ta去巡逻哦。', progress };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      rpg: {
        ...progress.rpg,
        petPatrol: {
          petId,
          startedAtMs: nowMs,
          durationMin,
          totalPatrols: prev?.totalPatrols ?? 0,
        },
      },
    },
  };
}

export function claimPetPatrolReward(
  progress: PlayerProgress,
  nowMs = Date.now()
): {
  ok: boolean;
  reason?: string;
  earnedCoins: number;
  earnedBiscuits: number;
  eggTier?: 'meadow' | 'starlight';
  summary?: string;
  progress: PlayerProgress;
} {
  const patrol = progress.rpg.petPatrol;
  if (!patrol || !patrol.petId || patrol.startedAtMs <= 0 || patrol.durationMin <= 0) {
    return {
      ok: false,
      reason: '目前没有正在进行的巡逻任务。',
      earnedCoins: 0,
      earnedBiscuits: 0,
      progress,
    };
  }
  const endMs = patrol.startedAtMs + patrol.durationMin * 60 * 1000;
  if (nowMs < endMs) {
    const remainSec = Math.ceil((endMs - nowMs) / 1000);
    return {
      ok: false,
      reason: `灵伴还在寻宝途中，再等 ${remainSec} 秒就带着礼物回来啦！`,
      earnedCoins: 0,
      earnedBiscuits: 0,
      progress,
    };
  }

  const isLong = patrol.durationMin >= 10;
  const earnedCoins = isLong
    ? 110 + Math.floor(Math.random() * 71)
    : 40 + Math.floor(Math.random() * 31);
  const earnedBiscuits = isLong
    ? 2 + (Math.random() < 0.5 ? 1 : 0)
    : 1 + (Math.random() < 0.45 ? 1 : 0);

  let eggTier: 'meadow' | 'starlight' | undefined;
  if (isLong) {
    eggTier = Math.random() < 0.4 ? 'starlight' : 'meadow';
  } else if (Math.random() < 0.35) {
    eggTier = 'meadow';
  }

  const prevEggs = progress.rpg.mysteryEggs ?? { meadow: 0, starlight: 0, legendary: 0 };
  const nextEggs = {
    ...prevEggs,
    ...(eggTier ? { [eggTier]: (prevEggs[eggTier] ?? 0) + 1 } : {}),
  };

  const parts = [`${earnedCoins} 枫币`, `${earnedBiscuits} 块星光饼干`];
  if (eggTier === 'starlight') parts.push('1 枚稀有星光魔蛋');
  else if (eggTier === 'meadow') parts.push('1 枚草甸魔宠蛋');

  return {
    ok: true,
    earnedCoins,
    earnedBiscuits,
    eggTier,
    summary: `巡逻大丰收！带回了 ${parts.join('、')}！`,
    progress: {
      ...progress,
      coins: progress.coins + earnedCoins,
      rpg: {
        ...progress.rpg,
        consumables: {
          ...progress.rpg.consumables,
          petBiscuit: (progress.rpg.consumables.petBiscuit ?? 0) + earnedBiscuits,
        },
        mysteryEggs: nextEggs,
        petPatrol: {
          petId: '',
          startedAtMs: 0,
          durationMin: 0,
          totalPatrols: (patrol.totalPatrols ?? 0) + 1,
        },
      },
    },
  };
}





