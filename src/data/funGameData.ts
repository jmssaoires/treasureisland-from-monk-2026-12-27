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

/* ── Round 2 Upgrade: Daily Lucky Wheel Prizes ─────────────────────────────── */

export interface LuckyWheelPrizeDef {
  id:
    | 'coins_50'
    | 'coins_120'
    | 'biscuits_2'
    | 'cube_1'
    | 'exp_charm_1'
    | 'egg_meadow'
    | 'egg_starlight';
  label: string;
  shortLabel: string;
  color: string;
  weight: number;
  desc: string;
}

export const LUCKY_WHEEL_PRIZES: LuckyWheelPrizeDef[] = [
  {
    id: 'coins_50',
    label: '枫币小礼袋 +50',
    shortLabel: '50 枫币',
    color: '#F4C542',
    weight: 28,
    desc: '零花钱到账！去神秘商店逛一圈吧',
  },
  {
    id: 'biscuits_2',
    label: '星光宠物饼干 ×2',
    shortLabel: '饼干 ×2',
    color: '#E88B4E',
    weight: 24,
    desc: '小宠物闻到香味已经开始摇尾巴啦！',
  },
  {
    id: 'exp_charm_1',
    label: '双倍经验糖 ×1',
    shortLabel: '双倍糖',
    color: '#46B37E',
    weight: 18,
    desc: '下一场打怪直接双倍升级飞起！',
  },
  {
    id: 'egg_meadow',
    label: '草甸彩蛋 ×1',
    shortLabel: '草甸蛋',
    color: '#6AC78C',
    weight: 14,
    desc: '快去孵化台敲 3 下开盲盒吧！',
  },
  {
    id: 'coins_120',
    label: '闪亮大金币 +120',
    shortLabel: '120 金币',
    color: '#D98218',
    weight: 8,
    desc: '手气真旺！可以直接买限量装扮或魔蛋啦',
  },
  {
    id: 'cube_1',
    label: '奇幻潜能魔方 ×1',
    shortLabel: '潜能魔方',
    color: '#8B7AE8',
    weight: 5,
    desc: '给心仪装备洗出更酷的金色词条！',
  },
  {
    id: 'egg_starlight',
    label: '稀有星光魔蛋 ×1',
    shortLabel: '星光蛋',
    color: '#E85D88',
    weight: 3,
    desc: '欧皇降临！25% 超高概率孵出闪光异色萌宠！',
  },
];

/* ── Round 2 Upgrade: Floating Island Collectible Sticker Book ────────────── */

export interface FloatingStickerDef {
  id: string;
  name: string;
  category: string;
  hint: string;
  color: string;
  softBg: string;
}

export const FLOATING_STICKERS: FloatingStickerDef[] = [
  {
    id: 'first_egg',
    name: '破壳小达人',
    category: '盲盒',
    hint: '成功孵化第 1 枚神秘魔宠蛋',
    color: '#D98218',
    softBg: '#FFF6E0',
  },
  {
    id: 'shiny_pal',
    name: '星虹闪光收集者',
    category: '欧皇',
    hint: '拥有至少 1 只「闪光异色」萌宠',
    color: '#E85D88',
    softBg: '#FFF1F6',
  },
  {
    id: 'mimic_catcher',
    name: '宝箱怪神捕手',
    category: '惊喜',
    hint: '在战斗中抓获 1 只逃跑金色宝箱怪',
    color: '#C78214',
    softBg: '#FFF8DF',
  },
  {
    id: 'combo_5',
    name: '星光拖尾五连击',
    category: '战斗',
    hint: '横版打怪最高连击达到 ×5',
    color: '#1F8A5B',
    softBg: '#ECF9F1',
  },
  {
    id: 'combo_10',
    name: '无敌十连斩',
    category: '传奇',
    hint: '横版打怪最高连击达到 ×10',
    color: '#7B4FA6',
    softBg: '#F4EEFC',
  },
  {
    id: 'wheel_spinner',
    name: '转盘幸运星',
    category: '日常',
    hint: '转动第 1 次每日免费星光转盘',
    color: '#3B6FB6',
    softBg: '#EFF5FE',
  },
  {
    id: 'egg_collector_5',
    name: '蛋屋金牌主人',
    category: '盲盒',
    hint: '累计孵化 5 枚神秘魔宠蛋',
    color: '#B5650B',
    softBg: '#FFF5E5',
  },
  {
    id: 'boss_breaker',
    name: '护盾粉碎者',
    category: '勇气',
    hint: '至少攻克 1 个关卡的 3 星满分荣誉',
    color: '#C94A38',
    softBg: '#FDF0EE',
  },
  {
    id: 'treehouse_friend',
    name: '树屋暖茶掌柜',
    category: '日常',
    hint: '在树屋完成至少 1 次伙伴英语茶会',
    color: '#2E8B63',
    softBg: '#EDF8F2',
  },
  {
    id: 'mist_hero',
    name: '悬赏抓怪英雄',
    category: '逆袭',
    hint: '成功抓捕并净化至少 3 只通缉词怪',
    color: '#6F4399',
    softBg: '#F6F0FC',
  },
  {
    id: 'fashion_star',
    name: '浮岛穿搭明星',
    category: '风尚',
    hint: '解锁至少 2 件个性装扮服饰',
    color: '#C85A7C',
    softBg: '#FFF2F6',
  },
  {
    id: 'daily_3',
    name: '三日打卡小太阳',
    category: '坚持',
    hint: '累计连续打卡达到 3 天',
    color: '#D98E26',
    softBg: '#FFF9E8',
  },
];

/* ── Round 2 Upgrade: Fortress Boss Dialogue & Companion Quiz Reactions ───── */

export const BOSS_SHIELD_BREAK_TAUNTS = [
  '“哎呀！我的护盾怎么咔嚓裂开啦！”',
  '“哇啊！这拼写也太准了吧，轻点敲！”',
  '“呜呜，我的能量核心在冒烟了！”',
  '“不愧是浮岛小勇士，快挡不住啦！”',
  '“咔嚓——最后一面盾碎掉啦，宝藏归你！”',
];

export const BOSS_WRONG_TAUNTS = [
  '“嘿嘿，护盾弹一下！看小宠给你的闪烁提示再试一次~”',
  '“差点就劈中我啦！补个字母就能击破哦！”',
  '“我的盾还在转呢~ 听一遍读音再拼绝对稳！”',
];

export const BONUS_FLIP_CARD_POOL = [
  { kind: 'coins' as const, amount: 40, label: '枫币小惊喜', detail: '+40 枫币', color: '#D98218' },
  { kind: 'biscuits' as const, amount: 2, label: '香脆星光饼干', detail: '宠物饼干 ×2', color: '#D97B38' },
  { kind: 'exp_charm' as const, amount: 1, label: '双倍经验糖果', detail: '双倍糖 ×1', color: '#1F8A5B' },
  { kind: 'star_scroll' as const, amount: 1, label: '星力强化卷轴', detail: '强化卷 ×1', color: '#3B6FB6' },
  { kind: 'egg_meadow' as const, amount: 1, label: '隐藏草甸彩蛋', detail: '草甸彩蛋 ×1', color: '#7B4FA6' },
];

export const COMPANION_QUIZ_REACTIONS = {
  correct: [
    '太棒啦！线索 +1，我们离宝箱更近一步！',
    '哇哦，这都能看穿！继续冲！',
    '漂亮！这波判断给满分！',
  ],
  wrong: [
    '没关系呀~ 我把线索贴在旁边啦，下次一定抓对！',
    '差点点就中啦，笑一笑再看下一题~',
    '别急，冒险家偶尔也会踩空一块木板嘛！',
  ],
};

