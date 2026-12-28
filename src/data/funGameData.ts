import type { CosmeticVisualId, MysteryEggTier, MysteryEggsBag, UnitData } from '../types';
import { COSMETIC_ITEMS } from './partyAtelierData';

/* ── Pillar 1: Adventure Chapter Packaging (De-textbookifying) ─────────────── */

const ADVENTURE_CHAPTER_PREFIXES = [
  '微风营地',
  '星光小径',
  '蘑菇集市',
  '秘境木桥',
  '彩虹山谷',
  '云朵灯塔',
  '魔法花圃',
  '月影广场',
  '水晶洞窟',
  '天空祭坛',
];

export function getAdventureStageName(unit: UnitData, indexInContinent: number): string {
  const cleanTopic = (unit.topicZh || unit.title || '').trim();
  if (cleanTopic && !/^Unit\s*\d+/i.test(cleanTopic) && !/^Starter/i.test(cleanTopic)) {
    return cleanTopic;
  }
  const prefix = ADVENTURE_CHAPTER_PREFIXES[indexInContinent % ADVENTURE_CHAPTER_PREFIXES.length];
  return `${prefix} · ${unit.title}`;
}

/* ── Pillar 4: Playful Wrong-Answer Monster Taunts (Zero Exam Dread) ───────── */

export const MONSTER_TAUNTS_ZH = [
  '略略略~ 点错啦！泡泡把你弹飞，去「悬赏榜」抓我掉双倍枫币！',
  '哈哈我不是它！本怪溜进「悬赏榜」等你来复仇拿双倍宝藏！',
  '哎呀撞到捣蛋怪了！别怕，小宠已记下它的脚印，去悬赏榜抓它翻倍赚！',
  '咕噜咕噜~ 差点就猜对啦！我躲去悬赏榜，下次打我爆双倍金币！',
];

export function pickMonsterTaunt(seed: number): string {
  return MONSTER_TAUNTS_ZH[Math.abs(seed) % MONSTER_TAUNTS_ZH.length];
}

/* ── Pillar 3: Mystery Pet Egg Tiers & Hatching Metadata ──────────────────── */

export interface MysteryEggMeta {
  tier: MysteryEggTier;
  name: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  spotColor: string;
  shinyChance: number;
  bonusXp: number;
  bonusCoins: number;
  bonusBiscuits: number;
}

export const MYSTERY_EGG_META: Record<MysteryEggTier, MysteryEggMeta> = {
  meadow: {
    tier: 'meadow',
    name: '草甸彩蛋',
    tagline: '轻敲 3 下破壳！有概率孵出新萌宠或 12% 闪光异色形态',
    primaryColor: '#7FD19A',
    secondaryColor: '#E9FAEE',
    spotColor: '#2E965F',
    shinyChance: 0.12,
    bonusXp: 35,
    bonusCoins: 30,
    bonusBiscuits: 1,
  },
  starlight: {
    tier: 'starlight',
    name: '星光魔蛋',
    tagline: '闪耀星尘的稀有蛋！25% 闪光异色概率，高几率解锁稀有萌宠',
    primaryColor: '#8B7AE8',
    secondaryColor: '#F3EEFF',
    spotColor: '#F4C542',
    shinyChance: 0.25,
    bonusXp: 65,
    bonusCoins: 60,
    bonusBiscuits: 2,
  },
  legendary: {
    tier: 'legendary',
    name: '彩虹传说蛋',
    tagline: '传说级盲盒！50% 闪光异色大爆发，必得丰厚进化大礼',
    primaryColor: '#F2A53A',
    secondaryColor: '#FFF6E2',
    spotColor: '#E85D88',
    shinyChance: 0.5,
    bonusXp: 110,
    bonusCoins: 110,
    bonusBiscuits: 3,
  },
};

export function countTotalMysteryEggs(bag?: Partial<MysteryEggsBag> | null): number {
  if (!bag) return 0;
  return Math.max(0, bag.meadow ?? 0) + Math.max(0, bag.starlight ?? 0) + Math.max(0, bag.legendary ?? 0);
}

/* ── Pillar 5: Daily Mystery Shop (Rotating Limited-Time Deals) ────────────── */

export interface DailyMysteryShopOffer {
  id: string;
  kind: 'cosmetic' | 'egg' | 'biscuits' | 'bundle';
  name: string;
  subtitle: string;
  badge: string;
  priceCoins: number;
  accentColor: string;
  cosmeticId?: CosmeticVisualId;
  eggTier?: MysteryEggTier;
  biscuitCount?: number;
  cubeCount?: number;
  expCharmCount?: number;
}

function hashDateStr(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyMysteryShopOffers(dateStr: string): DailyMysteryShopOffer[] {
  const seed = hashDateStr(dateStr || '2026-01-01');
  const cosmeticIndex = seed % COSMETIC_ITEMS.length;
  const featuredCosmetic = COSMETIC_ITEMS[cosmeticIndex] ?? COSMETIC_ITEMS[0];
  const eggTier: MysteryEggTier = seed % 5 === 0 ? 'legendary' : 'starlight';
  const eggMeta = MYSTERY_EGG_META[eggTier];

  return [
    {
      id: `daily_cos_${dateStr}_${featuredCosmetic.id}`,
      kind: 'cosmetic',
      name: `今日限定：${featuredCosmetic.name}`,
      subtitle: '限时免材料直购！立刻穿在身上，去浮岛和树屋炫耀吧',
      badge: '今日特惠装扮',
      priceCoins: Math.max(60, Math.round(featuredCosmetic.coinCost * 1.15)),
      accentColor: featuredCosmetic.primaryColor,
      cosmeticId: featuredCosmetic.id,
    },
    {
      id: `daily_egg_${dateStr}_${eggTier}`,
      kind: 'egg',
      name: `${eggMeta.name} ×1`,
      subtitle:
        eggTier === 'legendary'
          ? '超级幸运日刷新传说蛋！50% 概率开出闪光异色神宠'
          : '拿回孵化台敲 3 下开盲盒，解锁新萌宠或闪光异色',
      badge: eggTier === 'legendary' ? '超稀有刷新' : '盲盒必买',
      priceCoins: eggTier === 'legendary' ? 160 : 95,
      accentColor: eggMeta.primaryColor,
      eggTier,
    },
    {
      id: `daily_biscuit_${dateStr}`,
      kind: 'biscuits',
      name: '星光宠物饼干礼盒 ×4',
      subtitle: '给萌宠连喂 4 块大餐，快速冲刺三阶羽翼进化！',
      badge: '萌宠最爱',
      priceCoins: 60,
      accentColor: '#D97B38',
      biscuitCount: 4,
    },
    {
      id: `daily_bundle_${dateStr}`,
      kind: 'bundle',
      name: '冒险家好运礼袋',
      subtitle: '内含奇幻潜能魔方 ×1 + 双倍经验糖果 ×1，升级刷宝翻倍爽',
      badge: '每日限购',
      priceCoins: 75,
      accentColor: '#1F8A5B',
      cubeCount: 1,
      expCharmCount: 1,
    },
  ];
}

/* ── Pillar 5: Treehouse Interactive Toys (Jukebox + Magic Cauldron) ──────── */

export const TREEHOUSE_JUKEBOX_TRACKS = [
  { id: 'meadow', name: '晨风草甸小调', vibe: '轻快放松' },
  { id: 'candy-forest', name: '糖果森林圆舞曲', vibe: '元气欢脱' },
  { id: 'sakura-town', name: '樱花小镇八音盒', vibe: '温柔治愈' },
  { id: 'moonlight-ruins', name: '星夜月光摇篮曲', vibe: '梦幻静谧' },
  { id: 'cloud-citadel', name: '云端圣殿冒险曲', vibe: '热血启程' },
] as const;

export const MAGIC_CAULDRON_BREWS = [
  {
    name: '彩虹泡泡汽水',
    en: 'Rainbow Bubble Pop!',
    zh: '咕噜咕噜~ 冒出一串彩虹大泡泡，今天运气爆棚！',
    color: '#E86BA0',
  },
  {
    name: '超级弹跳果冻',
    en: 'Super Bounce Jelly!',
    zh: 'duang~ 锅里蹦出一只透明果冻，小宠物追着舔了一口！',
    color: '#46B37E',
  },
  {
    name: '星星闪光奶茶',
    en: 'Starlight Milk Tea!',
    zh: '香气飘满整座树屋，露娜和喵可都探头看过来啦！',
    color: '#D98E26',
  },
  {
    name: '会讲冷笑话的云朵糖',
    en: 'Giggling Cloud Candy!',
    zh: '云朵糖飘到天花板打了个喷嚏，撒下一片星尘亮片！',
    color: '#6D7BE8',
  },
  {
    name: '元气满满蜂蜜露',
    en: 'Sunny Honey Spark!',
    zh: '暖洋洋的蜂蜜香味，感觉下一关连击稳稳的！',
    color: '#E07A3C',
  },
] as const;
