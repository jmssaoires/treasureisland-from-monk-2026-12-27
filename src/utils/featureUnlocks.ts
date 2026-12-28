/**
 * Progressive feature unlocking rules for《语境浮岛》.
 * Keeps Level 1 newcomers focused on core adventure, mistakes, treehouse, and reports,
 * while progressively unveiling deeper RPG & exam modes as players level up
 * (or unlocking everything immediately when `freeExploreMode` is enabled).
 */

export type FeatureKey =
  | 'character_hub'
  | 'pet_hub'
  | 'quest_center'
  | 'affix_alchemy'
  | 'party_quest'
  | 'zhongkao_camp'
  | 'fashion_show'
  | 'star_tower'
  | 'island_plaza';

export interface FeatureUnlockMeta {
  key: FeatureKey;
  label: string;
  shortDesc: string;
  requiredLevel: number;
  /** Optional alternate unlock via total unit stars */
  altRequiredStars?: number;
}

export const PROGRESSIVE_FEATURES: FeatureUnlockMeta[] = [
  {
    key: 'character_hub',
    label: '角色与装扮',
    shortDesc: '装备星之力、转职与外貌衣橱',
    requiredLevel: 2,
    altRequiredStars: 1,
  },
  {
    key: 'pet_hub',
    label: '伙伴图鉴',
    shortDesc: '浮岛灵宠进化与随行加成',
    requiredLevel: 2,
    altRequiredStars: 1,
  },
  {
    key: 'quest_center',
    label: '任务中心',
    shortDesc: '主线任务与每日悬赏领枫币',
    requiredLevel: 2,
    altRequiredStars: 1,
  },
  {
    key: 'affix_alchemy',
    label: '构词炼金坊',
    shortDesc: '词根词缀合成卡牌背单词',
    requiredLevel: 3,
    altRequiredStars: 3,
  },
  {
    key: 'party_quest',
    label: '组队副本 PQ',
    shortDesc: '与树屋伙伴合作闯关拿工坊材料',
    requiredLevel: 3,
    altRequiredStars: 4,
  },
  {
    key: 'zhongkao_camp',
    label: '中考实战营',
    shortDesc: '60 道完形填空 + AI 英语作文批改',
    requiredLevel: 4,
    altRequiredStars: 6,
  },
  {
    key: 'fashion_show',
    label: '浮岛穿搭秀',
    shortDesc: '英文 OOTD 主题走秀拿丝带',
    requiredLevel: 4,
    altRequiredStars: 6,
  },
  {
    key: 'star_tower',
    label: '无尽星塔',
    shortDesc: '无尽爬塔冲刺与连击排行',
    requiredLevel: 5,
    altRequiredStars: 9,
  },
  {
    key: 'island_plaza',
    label: '浮岛广场',
    shortDesc: '云端名人堂、穿搭点赞与好友串门',
    requiredLevel: 5,
    altRequiredStars: 9,
  },
];

export interface FeatureUnlockResult {
  unlocked: Record<FeatureKey, boolean>;
  lockedList: FeatureUnlockMeta[];
  nextUnlock: FeatureUnlockMeta | null;
  allUnlocked: boolean;
}

export function getFeatureUnlockState(
  level: number,
  totalStars: number,
  freeExploreMode: boolean
): FeatureUnlockResult {
  const safeLv = Math.max(1, Math.floor(level || 1));
  const safeStars = Math.max(0, Math.floor(totalStars || 0));

  const unlocked = {} as Record<FeatureKey, boolean>;
  const lockedList: FeatureUnlockMeta[] = [];

  for (const meta of PROGRESSIVE_FEATURES) {
    const isOpen =
      freeExploreMode ||
      safeLv >= meta.requiredLevel ||
      (typeof meta.altRequiredStars === 'number' && safeStars >= meta.altRequiredStars);
    unlocked[meta.key] = isOpen;
    if (!isOpen) {
      lockedList.push(meta);
    }
  }

  return {
    unlocked,
    lockedList,
    nextUnlock: lockedList[0] ?? null,
    allUnlocked: lockedList.length === 0,
  };
}
