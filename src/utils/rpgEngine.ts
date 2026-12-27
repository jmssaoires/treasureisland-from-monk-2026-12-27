import type {
  ActiveSetBonus,
  BaseStats,
  BestiaryBonusSummary,
  CompanionPet,
  CosmeticVisualId,
  CraftMaterialsBag,
  DerivedStats,
  EquipSlot,
  EquipmentPotentialLine,
  EquipmentSetId,
  EquipmentTemplate,
  ItemRarity,
  JobId,
  LootDropSummary,
  OwnedEquipment,
  PartnerId,
  PotentialStatKey,
  QuestDef,
  QuestObjectiveType,
  RpgState,
  StatKey,
  TreehouseFurnitureId,
  TreehouseSlot,
  TreehouseState,
  TreehouseThemeId,
} from '../types';
import { getCosmeticById } from '../data/partyAtelierData';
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

export function createOwnedEquipment(templateId: string, stars = 0): OwnedEquipment {
  const tpl = getEquipmentTemplate(templateId);
  return {
    uid: `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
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

  // Bestiary card collection passives
  const bestiaryBonus = computeBestiaryBonuses(rpg);
  str += bestiaryBonus.str;
  int += bestiaryBonus.int;
  dex += bestiaryBonus.dex;
  luk += bestiaryBonus.luk;
  equipAtk += bestiaryBonus.atk;
  equipHp += bestiaryBonus.hp;
  expPct += bestiaryBonus.expPct;
  coinPct += bestiaryBonus.coinPct;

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

  // Pet passives
  const petHpBonus = activePet.bonusType === 'EXTRA_HEART' ? 28 : 0;
  const petCoinBonus =
    activePet.bonusType === 'EXTRA_COINS' ? (activePet.id === 'yueling' ? 35 : 20) : 0;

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
    0.72,
    0.1 + dex * 0.008 + luk * 0.006 + galeLv * 0.04 + (potCritPct + setCritPct) / 100
  );
  const moveSpeed = Math.min(6.4, 4.35 + dex * 0.032 + galeLv * 0.12 + (job.tier === 3 ? 0.25 : 0));
  const jumpPower = Math.min(13.4, 11.4 + dex * 0.025 + galeLv * 0.14 + (job.tier === 3 ? 0.2 : 0));
  const expMultiplier = Number((1 + (expPct + int * 0.8) / 100).toFixed(2));
  const coinMultiplier = Number((1 + (coinPct + petCoinBonus + luk * 1.1) / 100).toFixed(2));
  const dropRateBonus = Math.min(0.75, luk * 0.012 + luckyLv * 0.06 + bestiaryBonus.dropPct / 100);
  const starForceLuckBonus = Math.min(0.24, luk * 0.004 + luckyLv * 0.02);
  const mistakeGuardChance = Math.min(0.45, mistakeGuardPct / 100);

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
  };
}

/* ── EXP & Level-Up Handler ───────────────────────────────────────────────── */

export function grantExpToRpg(
  rpg: RpgState,
  rawExp: number
): { rpg: RpgState; leveledUp: boolean; levelsGained: number } {
  let level = rpg.level;
  let exp = rpg.exp + Math.max(0, Math.round(rawExp));
  let apAvailable = rpg.apAvailable;
  let spAvailable = rpg.spAvailable;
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
  if (!target) return rpg;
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
  if (!skill || rpg.spAvailable <= 0) return rpg;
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

  return {
    ...rpg,
    inventory: [...rpg.inventory, ...newItems],
    bestiary: nextBestiary,
    materials: {
      starRibbon: prevMats.starRibbon + (addedMats.starRibbon ?? 0),
      melodyCrystal: prevMats.melodyCrystal + (addedMats.melodyCrystal ?? 0),
      moonDew: prevMats.moonDew + (addedMats.moonDew ?? 0),
    },
    consumables: {
      ...rpg.consumables,
      hpPotion: rpg.consumables.hpPotion + loot.hpPotions,
      mpPotion: rpg.consumables.mpPotion + loot.mpPotions,
      starScroll: rpg.consumables.starScroll + loot.starScrolls,
      expCharm: rpg.consumables.expCharm + loot.expCharms,
      potentialCube: rpg.consumables.potentialCube + (loot.potentialCubes ?? 0),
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
  const safeBaseAff = Math.max(0, Math.round(payload.baseAffinityGain));
  const safeVoiceAff = Math.max(0, Math.round(payload.voiceBonusAffinity));
  const totalAffinityGain = Math.round((safeBaseAff + safeVoiceAff) * dailyMult);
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
