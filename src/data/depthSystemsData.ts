import type {
  AvatarBaseStyleId,
  CosmeticVisualId,
  PartnerId,
  PetEvolutionStage,
  StarChartArchetype,
  TowerBlessingDef,
  TowerMilestoneDef,
} from '../types';

/* ═══════════════════════════════════════════════════════════════════════════
   1. 浮岛主题穿搭秀（OOTD Fashion Stage + English Expression）
   ═══════════════════════════════════════════════════════════════════════════ */

export interface FashionOotdChip {
  id: string;
  en: string;
  zh: string;
  tag: 'sweet' | 'cool' | 'fantasy' | 'campus' | 'royal' | 'cozy';
}

export interface FashionThemeDef {
  id: string;
  titleZh: string;
  titleEn: string;
  subtitle: string;
  stageGradient: string;
  accentColor: string;
  preferredBaseStyles: AvatarBaseStyleId[];
  preferredCosmetics: CosmeticVisualId[];
  preferredHairColors: string[];
  preferredTags: Array<FashionOotdChip['tag']>;
  sampleSentenceEn: string;
  sampleSentenceZh: string;
  judgeTips: Record<PartnerId, string>;
  rewardCoins: number;
  rewardExp: number;
  rewardBiscuits: number;
  rewardStarRibbon: number;
}

export const FASHION_OOTD_OPENERS: FashionOotdChip[] = [
  { id: 'op_sweet', en: 'Today I am wearing a sweet and bright look', zh: '今天我穿了一套甜美又明快的造型', tag: 'sweet' },
  { id: 'op_cool', en: 'I chose a cool and confident outfit today', zh: '今天我选了一套酷飒自信的穿搭', tag: 'cool' },
  { id: 'op_fantasy', en: 'My starlight style feels magical and dreamy', zh: '我的星光穿搭梦幻又充满魔法感', tag: 'fantasy' },
  { id: 'op_campus', en: 'Here is my neat campus explorer outfit', zh: '这是我利落清爽的学院探索穿搭', tag: 'campus' },
  { id: 'op_royal', en: 'I dressed up in a sparkling royal gown style', zh: '我换上了闪耀优雅的星穹礼服风格', tag: 'royal' },
  { id: 'op_cozy', en: 'This warm cozy outfit is perfect for afternoon tea', zh: '这套暖融融的穿搭最适合下午茶啦', tag: 'cozy' },
];

export const FASHION_OOTD_DETAILS: FashionOotdChip[] = [
  { id: 'dt_sweet', en: 'with soft pastel ribbons and lovely details', zh: '搭配柔和马卡龙丝带和可爱细节', tag: 'sweet' },
  { id: 'dt_cool', en: 'with sleek lines and a bold silhouette', zh: '利落的剪裁加上飒气十足的轮廓', tag: 'cool' },
  { id: 'dt_fantasy', en: 'with glowing wings and floating star dust', zh: '点缀闪耀羽翼和飘浮的星屑光晕', tag: 'fantasy' },
  { id: 'dt_campus', en: 'with a crisp jacket and adventure spirit', zh: '清爽外套满载青春冒险活力', tag: 'campus' },
  { id: 'dt_royal', en: 'with golden accents and a gleaming tiara', zh: '金色饰边搭配闪亮星冠', tag: 'royal' },
  { id: 'dt_cozy', en: 'with autumn maple colors and gentle warmth', zh: '温柔的枫叶暖色自带治愈氛围', tag: 'cozy' },
];

export const FASHION_OOTD_CLOSINGS: FashionOotdChip[] = [
  { id: 'cl_sweet', en: 'for a happy dessert party on the island!', zh: '去参加浮岛的甜蜜甜点派对！', tag: 'sweet' },
  { id: 'cl_cool', en: 'to shine on the starlight runway!', zh: '在星光T台上闪耀全场！', tag: 'cool' },
  { id: 'cl_fantasy', en: 'under the silver moonlight tonight!', zh: '在今晚的银色月光下漫步！', tag: 'fantasy' },
  { id: 'cl_campus', en: 'to explore every floating island with friends!', zh: '和伙伴一起探索每一座浮岛！', tag: 'campus' },
  { id: 'cl_royal', en: 'at the grand Cloud Kingdom ball!', zh: '出席盛大的云端王国舞会！', tag: 'royal' },
  { id: 'cl_cozy', en: 'for a relaxing tea chat in our treehouse!', zh: '在树屋里享受惬意的英语茶会！', tag: 'cozy' },
];

export const FASHION_THEMES: FashionThemeDef[] = [
  {
    id: 'theme_starlight_tea',
    titleZh: '星光树屋下午茶',
    titleEn: 'Starlight Tea Party',
    subtitle: '甜美温馨的午后茶会穿搭，柔和发色与可爱头饰最加分！',
    stageGradient: 'linear-gradient(145deg, #FFF7EB 0%, #FFE7D6 50%, #F9D9E4 100%)',
    accentColor: '#C85A7C',
    preferredBaseStyles: ['female_cute', 'male_sunny'],
    preferredCosmetics: ['cos_ribbon_bow', 'cos_cat_ears', 'cos_sakura_petals', 'cos_butterfly_wings'],
    preferredHairColors: ['#A64D68', '#5C3D2E', '#C68B3C'],
    preferredTags: ['sweet', 'cozy'],
    sampleSentenceEn: 'This warm cozy outfit is perfect for afternoon tea with soft pastel ribbons and lovely details for a relaxing tea chat in our treehouse!',
    sampleSentenceZh: '这套暖融融的穿搭最适合下午茶啦，搭配柔和丝带和可爱细节，在树屋里享受惬意的英语茶会！',
    judgeTips: {
      luna: '温柔甜美的配色和优雅头饰会让你像童话茶会主角一样闪亮！',
      moko: '加上蝴蝶结或猫耳发箍，连松饼都会变得更香甜喵！',
      kuri: '在 OOTD 英语介绍里用上 cozy 或 sweet 会让评委眼前一亮！',
    },
    rewardCoins: 110,
    rewardExp: 120,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
  {
    id: 'theme_cool_campus',
    titleZh: '飒气浮岛冒险学院',
    titleEn: 'Cool Campus Explorer',
    subtitle: '元气利落又不失酷感的学院风，中性风/少年感与星光披风超搭！',
    stageGradient: 'linear-gradient(145deg, #EEF6FF 0%, #DBEAFE 52%, #E0E7FF 100%)',
    accentColor: '#3B64B0',
    preferredBaseStyles: ['female_androgynous', 'male_cool', 'male_sunny', 'male_neutral'],
    preferredCosmetics: ['cos_star_cloak', 'cos_music_notes', 'cos_angel_wings'],
    preferredHairColors: ['#23282D', '#2B3A5E', '#5C3D2E'],
    preferredTags: ['campus', 'cool'],
    sampleSentenceEn: 'Here is my neat campus explorer outfit with a crisp jacket and adventure spirit to explore every floating island with friends!',
    sampleSentenceZh: '这是我利落清爽的学院探索穿搭，清爽外套满载青春冒险活力，和伙伴一起探索每一座浮岛！',
    judgeTips: {
      luna: '利落的线条与学院感配色能展现出勇敢独立的冒险气质。',
      moko: '帅气又方便奔跑的穿搭最适合冲关夺宝啦！',
      kuri: '试着组合 campus 和 cool 风格的英文句子来介绍你的造型吧！',
    },
    rewardCoins: 115,
    rewardExp: 125,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
  {
    id: 'theme_moonlight_fairy',
    titleZh: '汐月森系仙灵之夜',
    titleEn: 'Moonlight Fairy Night',
    subtitle: '梦幻神秘的月光精灵主题，星夜蓝黑或森绿发色、羽翼与光环点亮全场！',
    stageGradient: 'linear-gradient(145deg, #F3EEFF 0%, #E4DAFA 52%, #D7E8FA 100%)',
    accentColor: '#7B4FA6',
    preferredBaseStyles: ['female_glam', 'female_cute', 'male_neutral'],
    preferredCosmetics: ['cos_flower_crown', 'cos_butterfly_wings', 'cos_angel_wings', 'cos_sakura_petals'],
    preferredHairColors: ['#2B3A5E', '#2F6649', '#A64D68'],
    preferredTags: ['fantasy', 'royal'],
    sampleSentenceEn: 'My starlight style feels magical and dreamy with glowing wings and floating star dust under the silver moonlight tonight!',
    sampleSentenceZh: '我的星光穿搭梦幻又充满魔法感，点缀闪耀羽翼和飘浮星屑，在今晚的银色月光下漫步！',
    judgeTips: {
      luna: '月光羽翼、花环与星夜蓝黑/森绿发色是今晚最梦幻的魔法组合！',
      moko: '闪闪发光的樱瓣光环转圈时超级惊艳！',
      kuri: '用 magical、dreamy 和 moonlight 这些词会让你的英语走秀词更有画面感！',
    },
    rewardCoins: 125,
    rewardExp: 135,
    rewardBiscuits: 2,
    rewardStarRibbon: 3,
  },
  {
    id: 'theme_cloud_ball',
    titleZh: '穹光云端盛典舞会',
    titleEn: 'Cloud Kingdom Gala',
    subtitle: '高贵优雅的云端王国晚宴，礼服质感、明艳优雅风与天使羽翼必胜！',
    stageGradient: 'linear-gradient(145deg, #FFFCEB 0%, #FCECC4 52%, #F6D8E8 100%)',
    accentColor: '#B87614',
    preferredBaseStyles: ['female_glam', 'male_cool', 'female_cute'],
    preferredCosmetics: ['cos_flower_crown', 'cos_angel_wings', 'cos_star_cloak', 'cos_music_notes'],
    preferredHairColors: ['#C68B3C', '#A64D68', '#2B3A5E'],
    preferredTags: ['royal', 'cool'],
    sampleSentenceEn: 'I dressed up in a sparkling royal gown style with golden accents and a gleaming tiara at the grand Cloud Kingdom ball!',
    sampleSentenceZh: '我换上了闪耀优雅的星穹礼服风格，金色饰边搭配闪亮星冠，出席盛大的云端王国舞会！',
    judgeTips: {
      luna: '明艳优雅风或酷飒少年风配圣洁羽翼，简直就是舞会焦点！',
      moko: '大胆秀出你的限定羽翼和星光披风，气场直接拉满！',
      kuri: '用英语自信说出你的晚宴灵感，AI 语音走秀还能拿额外高分！',
    },
    rewardCoins: 135,
    rewardExp: 145,
    rewardBiscuits: 3,
    rewardStarRibbon: 3,
  },
  {
    id: 'theme_street_star',
    titleZh: '星光街头潮流秀',
    titleEn: 'Starlight Street Trend',
    subtitle: '个性出众的潮流舞台秀，酷飒造型与大胆发色瞬间吸睛！',
    stageGradient: 'linear-gradient(145deg, #FFF0F3 0%, #FDE2E8 48%, #E2E8F8 100%)',
    accentColor: '#B83D5B',
    preferredBaseStyles: ['female_androgynous', 'female_glam', 'male_cool'],
    preferredCosmetics: ['cos_cat_ears', 'cos_star_cloak', 'cos_music_notes'],
    preferredHairColors: ['#23282D', '#A64D68', '#2B3A5E'],
    preferredTags: ['cool', 'campus'],
    sampleSentenceEn: 'I chose a cool and confident outfit today with sleek lines and a bold silhouette to shine on the starlight runway!',
    sampleSentenceZh: '今天我选了一套酷飒自信的穿搭，利落的剪裁加上飒气十足的轮廓，在星光T台上闪耀全场！',
    judgeTips: {
      luna: '鲜明撞色与利落剪裁能在聚光灯下自带主角气场！',
      moko: '俏皮猫耳或音符光环加上自信微笑，全场都在为你欢呼！',
      kuri: '用 confident、sleek、bold 等形容词介绍你的潮流灵感吧！',
    },
    rewardCoins: 120,
    rewardExp: 130,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
  {
    id: 'theme_sweet_bakery',
    titleZh: '蜜琥甜品屋约会',
    titleEn: 'Honey Bakery Date',
    subtitle: '软萌可爱的草莓奶油风，轻松愉快的浮岛周末甜品约会！',
    stageGradient: 'linear-gradient(145deg, #FFF9F0 0%, #FDE8C8 50%, #FCDCE4 100%)',
    accentColor: '#D47B2A',
    preferredBaseStyles: ['female_cute', 'male_sunny', 'male_neutral'],
    preferredCosmetics: ['cos_ribbon_bow', 'cos_cat_ears', 'cos_sakura_petals'],
    preferredHairColors: ['#A64D68', '#C68B3C', '#5C3D2E'],
    preferredTags: ['sweet', 'cozy'],
    sampleSentenceEn: 'Today I am wearing a sweet and bright look with soft pastel ribbons and lovely details for a happy dessert party on the island!',
    sampleSentenceZh: '今天我穿了一套甜美又明快的造型，搭配柔和丝带和可爱细节，去参加浮岛的甜蜜甜点派对！',
    judgeTips: {
      luna: '奶油蜜桃色调和樱花缎带蝴蝶结超级契合甜品屋主题！',
      moko: '这套搭配看起来就像刚出炉的草莓奶油舒芙蕾一样甜！',
      kuri: '搭配一句自然流利的英语介绍，轻松拿下 S 级手账封面！',
    },
    rewardCoins: 110,
    rewardExp: 120,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
];

/* ═══════════════════════════════════════════════════════════════════════════
   2. 无尽星光爬塔 + 肉鸽祝福（Endless Star Tower）
   ═══════════════════════════════════════════════════════════════════════════ */

export const TOWER_BLESSINGS: TowerBlessingDef[] = [
  {
    id: 'bless_combo_meteor',
    name: '星陨连击',
    enName: 'Meteor Streak',
    rarity: 'epic',
    desc: '每达成 3 连击额外召唤星光陨石，对塔层守卫造成 +65% 额外爆发伤害！',
    shortTag: '3连击触发陨石',
    accentColor: '#D96B27',
    effectKey: 'combo_meteor',
  },
  {
    id: 'bless_mistake_shield',
    name: '月光容错盾',
    enName: 'Lunar Shield',
    rarity: 'rare',
    desc: '立即获得 1 层月光护盾，且此后每闯过 2 层自动补满 1 层免伤护盾。',
    shortTag: '免伤护盾再生',
    accentColor: '#3B64B0',
    effectKey: 'mistake_shield',
  },
  {
    id: 'bless_vampiric_sip',
    name: '治愈甘露',
    enName: 'Healing Dew',
    rarity: 'common',
    desc: '每次精准答对回复 14 点 HP，且立即回复 35% 最大生命值！',
    shortTag: '答对回血+35%瞬回',
    accentColor: '#1F8A5B',
    effectKey: 'vampiric_heal',
  },
  {
    id: 'bless_crit_overdrive',
    name: '暴击超载',
    enName: 'Crit Overdrive',
    rarity: 'rare',
    desc: '暴击率直接 +22%，触发暴击时伤害倍率提升至 2.0 倍！',
    shortTag: '暴击率+22% · 2x爆伤',
    accentColor: '#C84B31',
    effectKey: 'crit_overdrive',
  },
  {
    id: 'bless_golden_coins',
    name: '黄金枫叶雨',
    enName: 'Golden Maple Rain',
    rarity: 'common',
    desc: '本局爬塔所有枫币收益 +65%，且每过 3 层额外掉落 1 块宠物饼干！',
    shortTag: '枫币+65% · 掉饼干',
    accentColor: '#C48216',
    effectKey: 'double_coins',
  },
  {
    id: 'bless_first_letter',
    name: '灵眸词锋',
    enName: 'Oracle Hint',
    rarity: 'rare',
    desc: '拼写挑战自动点亮 2 个首尾字母，选择题自动排除 1 个干扰错误项！',
    shortTag: '自动排错 · 首尾提示',
    accentColor: '#7B4FA6',
    effectKey: 'oracle_hint',
  },
  {
    id: 'bless_voice_supernova',
    name: '天籁超新星',
    enName: 'Voice Supernova',
    rarity: 'legendary',
    desc: '声纹吟唱必杀充能速度翻倍，释放口语大招时直接秒破 55% Boss 血量！',
    shortTag: '口语大招秒破55%',
    accentColor: '#C85A7C',
    effectKey: 'voice_supernova',
  },
  {
    id: 'bless_ice_freeze',
    name: '霜珀凝时',
    enName: 'Frost Stasis',
    rarity: 'rare',
    desc: '敌方反击伤害降低 40%，答错时不会打断当前连击数（每层生效 1 次）！',
    shortTag: '减伤40% · 保连击',
    accentColor: '#25768C',
    effectKey: 'frost_stasis',
  },
  {
    id: 'bless_blade_fury',
    name: '星辰利刃',
    enName: 'Astral Edge',
    rarity: 'common',
    desc: '全额攻击力 +28%，让每一击词锋都势不可挡！',
    shortTag: '攻击力 +28%',
    accentColor: '#B8453B',
    effectKey: 'atk_boost',
  },
  {
    id: 'bless_boss_slayer',
    name: '屠龙誓约',
    enName: 'Guardian Slayer',
    rarity: 'epic',
    desc: '对每 3 层出现的星塔领主 Boss 造成 +50% 额外伤害，击败额外送星光丝带！',
    shortTag: 'Boss增伤+50%',
    accentColor: '#9E3261',
    effectKey: 'boss_slayer',
  },
];

export const TOWER_MILESTONES: TowerMilestoneDef[] = [
  {
    id: 'tower_m3',
    floor: 3,
    title: '初登星阶 · 突破 3 层',
    rewardCoins: 120,
    rewardExp: 120,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
  {
    id: 'tower_m6',
    floor: 6,
    title: '星云行者 · 突破 6 层',
    rewardCoins: 200,
    rewardExp: 200,
    rewardBiscuits: 3,
    rewardStarRibbon: 3,
    rewardPotentialCubes: 1,
  },
  {
    id: 'tower_m10',
    floor: 10,
    title: '穹顶征服者 · 突破 10 层',
    rewardCoins: 350,
    rewardExp: 320,
    rewardBiscuits: 4,
    rewardStarRibbon: 4,
    rewardPotentialCubes: 2,
  },
  {
    id: 'tower_m15',
    floor: 15,
    title: '无尽星光传说 · 突破 15 层',
    rewardCoins: 520,
    rewardExp: 480,
    rewardBiscuits: 6,
    rewardStarRibbon: 6,
    rewardPotentialCubes: 3,
  },
];

export interface TowerGuardianVisual {
  name: string;
  species: 'slime' | 'mushroom' | 'piglet' | 'golem' | 'elite_slime' | 'spore_king' | 'honey_queen' | 'sakura_kitsune' | 'frost_wyrm' | 'star_dragon';
  color: string;
  accent: string;
  quote: string;
}

export const TOWER_FIELD_GUARDIANS: TowerGuardianVisual[] = [
  { name: '星尘水灵哨兵', species: 'slime', color: '#43B57B', accent: '#1E6E46', quote: '猜中我的英文词义才放你上楼！' },
  { name: '月光蘑菇守卫', species: 'mushroom', color: '#E07A3C', accent: '#8C3B14', quote: '小心别被我的孢子迷惑哦！' },
  { name: '缎带星猪骑士', species: 'piglet', color: '#E892A2', accent: '#9E3E54', quote: '哼哼，试试拼出正确的单词吧！' },
  { name: '星碑石像守塔人', species: 'golem', color: '#7B8AA8', accent: '#3B486B', quote: '唯有真才实学才能敲开星碑！' },
  { name: '黄金词灵精英', species: 'elite_slime', color: '#E5A82E', accent: '#8F5A0B', quote: '击败我将掉落丰厚的星塔金币！' },
];

export const TOWER_BOSS_GUARDIANS: TowerGuardianVisual[] = [
  { name: '星塔孢子领主', species: 'spore_king', color: '#E07A3C', accent: '#8C3B14', quote: '第 3 层镇塔 Boss 驾到！接招吧！' },
  { name: '云巅女王蜂后', species: 'honey_queen', color: '#E5A82E', accent: '#6E460C', quote: '用连击和口语吟唱打破我的蜂巢护盾！' },
  { name: '幻月九尾妖狐', species: 'sakura_kitsune', color: '#D66D8A', accent: '#7D2842', quote: '月影重重，你能听辨出真正的词汇吗？' },
  { name: '极光冰晶古龙', species: 'frost_wyrm', color: '#3C9EBA', accent: '#195466', quote: '极寒星塔的试炼才刚刚开始！' },
  { name: '无尽星界圣龙', species: 'star_dragon', color: '#D99B26', accent: '#784E0B', quote: '能攀登至此的语境英雄，展示你的全力吧！' },
];

/* ═══════════════════════════════════════════════════════════════════════════
   3. 宠物三阶进化 + 冒险岛经典宠物技能
   ═══════════════════════════════════════════════════════════════════════════ */

export interface PetEvolutionStageMeta {
  stage: PetEvolutionStage;
  name: string;
  minXp: number;
  nextXp: number | null;
  badgeColor: string;
}

export const PET_EVOLUTION_STAGES: PetEvolutionStageMeta[] = [
  { stage: 1, name: '幼年萌芽', minXp: 0, nextXp: 60, badgeColor: '#48A868' },
  { stage: 2, name: '灵动成长', minXp: 60, nextXp: 160, badgeColor: '#3B78C4' },
  { stage: 3, name: '星光觉醒', minXp: 160, nextXp: null, badgeColor: '#C48216' },
];

export interface PetSkillTier {
  stage: PetEvolutionStage;
  skillName: string;
  desc: string;
  atk?: number;
  hp?: number;
  critPct?: number;
  expPct?: number;
  coinPct?: number;
  dropPct?: number;
  mistakeGuardPct?: number;
}

export const PET_SKILLS_BY_ID: Record<string, PetSkillTier[]> = {
  xingli: [
    { stage: 1, skillName: '自动拾取 · 榛果嗅觉', desc: '自动吸附周边枫币与药水，枫币掉落 +8%。', coinPct: 8 },
    { stage: 2, skillName: '金果磁铁光环', desc: '枫币掉落 +18%，掉宝率 +6%，攻击力 +10。', coinPct: 18, dropPct: 6, atk: 10 },
    { stage: 3, skillName: '星光榛果风暴', desc: '星光觉醒！枫币 +30%，掉宝率 +12%，攻击力 +20，暴击 +6%。', coinPct: 30, dropPct: 12, atk: 20, critPct: 6 },
  ],
  yaya: [
    { stage: 1, skillName: '自动拾取 · 晨露守护', desc: '嫩叶微光守护，战斗 MaxHP +22。', hp: 22 },
    { stage: 2, skillName: '草叶愈合光', desc: '答错免伤几率 +6%，MaxHP +44，EXP +6%。', hp: 44, mistakeGuardPct: 6, expPct: 6 },
    { stage: 3, skillName: '森灵圣叶祝福', desc: '星光觉醒！MaxHP +75，答错免伤 +12%，EXP +14%。', hp: 75, mistakeGuardPct: 12, expPct: 14 },
  ],
  qingbai: [
    { stage: 1, skillName: '自动拾取 · 青涧灵眸', desc: '答题灵感加成，攻击力 +8，EXP +6%。', atk: 8, expPct: 6 },
    { stage: 2, skillName: '林风词锋指引', desc: '攻击力 +18，EXP +12%，暴击率 +5%。', atk: 18, expPct: 12, critPct: 5 },
    { stage: 3, skillName: '翠羽圣鹿共鸣', desc: '星光觉醒！攻击力 +30，EXP +20%，暴击率 +10%。', atk: 30, expPct: 20, critPct: 10 },
  ],
  yueling: [
    { stage: 1, skillName: '自动拾取 · 汐音星铃', desc: '银铃共鸣招财，枫币 +12%，掉宝率 +5%。', coinPct: 12, dropPct: 5 },
    { stage: 2, skillName: '月华铃音阵', desc: '攻击 +16，枫币 +22%，掉宝 +8%，EXP +8%。', atk: 16, coinPct: 22, dropPct: 8, expPct: 8 },
    { stage: 3, skillName: '汐月天籁兔觉醒', desc: '星光觉醒！攻击 +28，暴击 +9%，枫币 +34%，掉宝 +14%。', atk: 28, critPct: 9, coinPct: 34, dropPct: 14 },
  ],
  shanhu: [
    { stage: 1, skillName: '自动拾取 · 赤沙灵步', desc: '敏捷闪避护体，MaxHP +26，暴击 +3%。', hp: 26, critPct: 3 },
    { stage: 2, skillName: '琥珀狐火盾', desc: 'MaxHP +50，攻击 +16，答错免伤 +7%。', hp: 50, atk: 16, mistakeGuardPct: 7 },
    { stage: 3, skillName: '炽阳九尾觉醒', desc: '星光觉醒！MaxHP +80，攻击 +30，暴击 +10%，答错免伤 +12%。', hp: 80, atk: 30, critPct: 10, mistakeGuardPct: 12 },
  ],
  yunlong: [
    { stage: 1, skillName: '自动拾取 · 穹光龙鳞', desc: '稀世幼龙庇护，攻击 +12，EXP +8%，枫币 +10%。', atk: 12, expPct: 8, coinPct: 10 },
    { stage: 2, skillName: '星穹龙息共鸣', desc: '攻击 +26，MaxHP +40，暴击 +8%，EXP +14%，枫币 +18%。', atk: 26, hp: 40, critPct: 8, expPct: 14, coinPct: 18 },
    { stage: 3, skillName: '苍穹星龙终极觉醒', desc: '传说觉醒！攻击 +42，MaxHP +70，暴击 +13%，EXP +22%，枫币 +28%。', atk: 42, hp: 70, critPct: 13, expPct: 22, coinPct: 28 },
  ],
};

export const PET_BISCUIT_XP = 25;

/* ═══════════════════════════════════════════════════════════════════════════
   4. 词怪卡星盘镶嵌（3-Slot Star Chart & Build Resonance）
   ═══════════════════════════════════════════════════════════════════════════ */

export interface StarChartCardEffect {
  speciesId: string;
  archetype: StarChartArchetype;
  archetypeLabel: string;
  accentColor: string;
  baseLabel: string;
  atk?: number;
  hp?: number;
  critPct?: number;
  expPct?: number;
  coinPct?: number;
  dropPct?: number;
  mistakeGuardPct?: number;
}

export const STAR_CHART_EFFECTS: Record<string, StarChartCardEffect> = {
  slime: { speciesId: 'slime', archetype: 'guard', archetypeLabel: '稳健护盾流', accentColor: '#2E8B67', baseLabel: 'MaxHP +28 · 免伤 +4%', hp: 28, mistakeGuardPct: 4 },
  mushroom: { speciesId: 'mushroom', archetype: 'fury', archetypeLabel: '狂怒强攻流', accentColor: '#D9643A', baseLabel: '攻击力 +12 · 暴击 +3%', atk: 12, critPct: 3 },
  piglet: { speciesId: 'piglet', archetype: 'fortune', archetypeLabel: '招财掉宝流', accentColor: '#D46884', baseLabel: '枫币 +10% · 掉宝 +5%', coinPct: 10, dropPct: 5 },
  golem: { speciesId: 'golem', archetype: 'guard', archetypeLabel: '稳健护盾流', accentColor: '#4A5F9E', baseLabel: 'MaxHP +42 · 免伤 +5%', hp: 42, mistakeGuardPct: 5 },
  elite_slime: { speciesId: 'elite_slime', archetype: 'fortune', archetypeLabel: '招财掉宝流', accentColor: '#C48216', baseLabel: '攻击 +14 · 掉宝 +8%', atk: 14, dropPct: 8 },
  mimic_chest: { speciesId: 'mimic_chest', archetype: 'fortune', archetypeLabel: '招财掉宝流', accentColor: '#B86B22', baseLabel: '枫币 +16% · 掉宝 +8%', coinPct: 16, dropPct: 8 },
  boss_meadow: { speciesId: 'boss_meadow', archetype: 'fury', archetypeLabel: '狂怒强攻流', accentColor: '#C95A2E', baseLabel: '攻击力 +18 · MaxHP +25', atk: 18, hp: 25 },
  boss_candy: { speciesId: 'boss_candy', archetype: 'crit', archetypeLabel: '星锋暴击流', accentColor: '#C98A1A', baseLabel: '暴击率 +7% · 攻击 +14', critPct: 7, atk: 14 },
  boss_sakura: { speciesId: 'boss_sakura', archetype: 'crit', archetypeLabel: '星锋暴击流', accentColor: '#C85A7C', baseLabel: '暴击率 +8% · 枫币 +10%', critPct: 8, coinPct: 10 },
  boss_golden: { speciesId: 'boss_golden', archetype: 'guard', archetypeLabel: '稳健护盾流', accentColor: '#B87C22', baseLabel: 'MaxHP +55 · 免伤 +7%', hp: 55, mistakeGuardPct: 7 },
  boss_moonlight: { speciesId: 'boss_moonlight', archetype: 'scholar', archetypeLabel: '博学冲级流', accentColor: '#4E62B0', baseLabel: 'EXP +14% · 攻击 +15', expPct: 14, atk: 15 },
  boss_ice: { speciesId: 'boss_ice', archetype: 'crit', archetypeLabel: '星锋暴击流', accentColor: '#25768C', baseLabel: '暴击率 +9% · 攻击 +20', critPct: 9, atk: 20 },
  boss_cloud: { speciesId: 'boss_cloud', archetype: 'scholar', archetypeLabel: '博学冲级流', accentColor: '#B87614', baseLabel: '攻击 +26 · EXP +16% · 暴击 +6%', atk: 26, expPct: 16, critPct: 6 },
};

export interface StarChartResonanceDef {
  id: string;
  name: string;
  desc: string;
  accentColor: string;
  atk?: number;
  hp?: number;
  critPct?: number;
  expPct?: number;
  coinPct?: number;
  mistakeGuardPct?: number;
}

export const STAR_CHART_RESONANCES: Record<string, StarChartResonanceDef> = {
  triple_crit: {
    id: 'triple_crit',
    name: '星锋共鸣 · 极速暴击流',
    desc: '2 张及以上暴击系词怪卡共鸣：暴击率额外 +8%，攻击力 +16！',
    accentColor: '#C85A7C',
    critPct: 8,
    atk: 16,
  },
  triple_guard: {
    id: 'triple_guard',
    name: '磐石共鸣 · 安心护盾流',
    desc: '2 张及以上护盾系词怪卡共鸣：MaxHP 额外 +65，答错免伤 +8%！',
    accentColor: '#2E8B67',
    hp: 65,
    mistakeGuardPct: 8,
  },
  triple_fortune: {
    id: 'triple_fortune',
    name: '宝藏共鸣 · 枫币满载流',
    desc: '2 张及以上招财系词怪卡共鸣：枫币收益 +18%，EXP +10%！',
    accentColor: '#C48216',
    coinPct: 18,
    expPct: 10,
  },
  triple_fury: {
    id: 'triple_fury',
    name: '烈焰共鸣 · 强攻破阵流',
    desc: '2 张及以上强攻系词怪卡共鸣：攻击力额外 +24，暴击 +5%！',
    accentColor: '#C94A38',
    atk: 24,
    critPct: 5,
  },
  triple_scholar: {
    id: 'triple_scholar',
    name: '星典共鸣 · 博学飞升流',
    desc: '2 张及以上博学系词怪卡共鸣：EXP 额外 +18%，攻击 +16！',
    accentColor: '#4A579E',
    expPct: 18,
    atk: 16,
  },
  rainbow_trio: {
    id: 'rainbow_trio',
    name: '三星璀璨 · 全能平衡共鸣',
    desc: '3 个卡槽全部镶嵌：全能激活！攻击 +14 · MaxHP +35 · EXP +8% · 枫币 +8%！',
    accentColor: '#7B4FA6',
    atk: 14,
    hp: 35,
    expPct: 8,
    coinPct: 8,
  },
};

/* ═══════════════════════════════════════════════════════════════════════════
   5A. 错题「迷雾精灵」净化收服里程碑
   ═══════════════════════════════════════════════════════════════════════════ */

export interface PurificationMilestoneDef {
  id: string;
  targetCount: number;
  title: string;
  desc: string;
  rewardCoins: number;
  rewardBiscuits: number;
  rewardStarRibbon: number;
  rewardLabel: string;
}

export const PURIFICATION_MILESTONES: PurificationMilestoneDef[] = [
  {
    id: 'purify_3',
    targetCount: 3,
    title: '初见萤火',
    desc: '成功净化 3 只错题迷雾精灵，树屋窗畔亮起首批星光萤火虫！',
    rewardCoins: 80,
    rewardBiscuits: 2,
    rewardStarRibbon: 1,
    rewardLabel: '80 枫币 · 2 宠物饼干 · 1 星光丝带',
  },
  {
    id: 'purify_8',
    targetCount: 8,
    title: '微光捕手',
    desc: '累计净化 8 只迷雾精灵，树屋萦绕柔和萤火流光！',
    rewardCoins: 160,
    rewardBiscuits: 3,
    rewardStarRibbon: 2,
    rewardLabel: '160 枫币 · 3 宠物饼干 · 2 星光丝带',
  },
  {
    id: 'purify_15',
    targetCount: 15,
    title: '迷雾清道夫',
    desc: '累计净化 15 只迷雾精灵，解锁专属勋章「迷雾净化使」！',
    rewardCoins: 280,
    rewardBiscuits: 5,
    rewardStarRibbon: 3,
    rewardLabel: '280 枫币 · 5 宠物饼干 · 3 星光丝带',
  },
];

/* ═══════════════════════════════════════════════════════════════════════════
   5B. 伙伴迷你剧情小剧场（Partner Visual-Novel Chapters & Letters）
   ═══════════════════════════════════════════════════════════════════════════ */

export interface StoryDialogueLine {
  speaker: 'partner' | 'player' | 'narrator';
  en: string;
  zh: string;
}

export interface StoryBranchChoice {
  id: string;
  labelEn: string;
  labelZh: string;
  nicknameGranted: string;
  partnerReplyEn: string;
  partnerReplyZh: string;
}

export interface PartnerStoryChapterDef {
  id: string;
  partnerId: PartnerId;
  chapterNum: 1 | 2 | 3;
  reqAffinityLevel: number;
  title: string;
  subtitle: string;
  lines: StoryDialogueLine[];
  choices: StoryBranchChoice[];
  letterTitle: string;
  letterBodyEn: string;
  letterBodyZh: string;
  rewardCoins: number;
  rewardExp: number;
  rewardBiscuits: number;
  rewardStarRibbon: number;
}

export const PARTNER_STORY_CHAPTERS: PartnerStoryChapterDef[] = [
  /* ── 露娜 Luna (3 Chapters) ── */
  {
    id: 'story_luna_1',
    partnerId: 'luna',
    chapterNum: 1,
    reqAffinityLevel: 1,
    title: '第一章：星空手账里的秘密书签',
    subtitle: '露娜向你展示她从七座浮岛收集来的星语诗签。',
    lines: [
      { speaker: 'narrator', en: 'Warm lantern light fills the treehouse as Luna opens a velvet notebook.', zh: '温暖的提灯光洒满树屋，露娜轻轻翻开一本丝绒封面的星空手账。' },
      { speaker: 'partner', en: 'Welcome! I saved a pressed starflower bookmark just for you.', zh: '欢迎回来！我特意为你留了一枚星花压花书签哦。' },
      { speaker: 'partner', en: 'Every English word you master makes the floating islands glow a little brighter.', zh: '你每掌握一个英语单词，浮岛上的星灯就会变得更明亮一分呢。' },
      { speaker: 'partner', en: 'By the way, what special name should I call you in my diary?', zh: '对了，在我的星空手账里，我应该怎么亲切地称呼你呢？' },
    ],
    choices: [
      {
        id: 'luna_1_a',
        labelEn: 'Call me "Star Captain"!',
        labelZh: '叫我「星光船长」吧！',
        nicknameGranted: '星光船长',
        partnerReplyEn: 'Star Captain! That sounds brave and bright—I will write it in gold ink!',
        partnerReplyZh: '星光船长！听起来勇敢又闪耀——我要用金色墨水记下来！',
      },
      {
        id: 'luna_1_b',
        labelEn: 'Call me "Dream Weaver"!',
        labelZh: '叫我「织梦旅人」吧！',
        nicknameGranted: '织梦旅人',
        partnerReplyEn: 'Dream Weaver! How poetic—our treehouse stories will be unforgettable.',
        partnerReplyZh: '织梦旅人！好有诗意呀——我们的树屋回忆一定会格外难忘。',
      },
    ],
    letterTitle: '露娜的星花书签信',
    letterBodyEn: 'Dear friend, thank you for sharing quiet afternoon tea and sparkling English words with me. May your adventure always stay gentle and brave. — Luna',
    letterBodyZh: '亲爱的伙伴：谢谢你与我共度温暖的下午茶，也谢谢你点亮了一个又一个英语星词。愿你的每一次浮岛冒险都温柔而勇敢。—— 露娜',
    rewardCoins: 90,
    rewardExp: 100,
    rewardBiscuits: 2,
    rewardStarRibbon: 1,
  },
  {
    id: 'story_luna_2',
    partnerId: 'luna',
    chapterNum: 2,
    reqAffinityLevel: 2,
    title: '第二章：雨夜树屋的英文朗读会',
    subtitle: '淅沥小雨敲打窗台，露娜邀请你一起排练英语朗读。',
    lines: [
      { speaker: 'narrator', en: 'Silver raindrops tap gently against the treehouse window.', zh: '细密的银色雨珠轻轻敲打着树屋木窗。' },
      { speaker: 'partner', en: 'Listen to the rain! It is the best background music for reading aloud.', zh: '听，下雨的声音！这可是英语朗读最棒的背景音乐啦。' },
      { speaker: 'partner', en: 'When I felt shy speaking English before, reading softly by the window helped me so much.', zh: '以前我开口说英语也会害羞，后来在窗边轻声朗读帮了我大忙呢。' },
      { speaker: 'partner', en: 'Shall we read our favorite island poem together tonight?', zh: '今晚我们要不要一起朗读一首最喜欢的浮岛小诗？' },
    ],
    choices: [
      {
        id: 'luna_2_a',
        labelEn: 'Yes! Let us read with clear, confident voices!',
        labelZh: '好呀！我们要自信响亮地读出来！',
        nicknameGranted: '月光朗读者',
        partnerReplyEn: 'Your voice is so warm and steady! The whole meadow can hear our courage.',
        partnerReplyZh: '你的声音又温暖又坚定！整个轻风牧屿都能听见我们的勇气呢。',
      },
      {
        id: 'luna_2_b',
        labelEn: 'Let us sip honey tea first, then read softly.',
        labelZh: '先喝一口蜂蜜花茶，再温柔地朗读吧。',
        nicknameGranted: '暖茶诗友',
        partnerReplyEn: 'Haha, you always know how to make learning feel like a cozy holiday!',
        partnerReplyZh: '哈哈，你总能把学习变成一场温暖惬意的小假期呢！',
      },
    ],
    letterTitle: '雨夜窗畔的声纹明信片',
    letterBodyEn: 'Every time you speak English bravely, it feels like opening a sunny window after the rain. I am always proud to cheer for you! — Luna',
    letterBodyZh: '每次听见你勇敢地说出英语，就像雨后推开一扇洒满阳光的窗。我永远在树屋里为你鼓掌加油！—— 露娜',
    rewardCoins: 120,
    rewardExp: 130,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
  {
    id: 'story_luna_3',
    partnerId: 'luna',
    chapterNum: 3,
    reqAffinityLevel: 3,
    title: '第三章：穹光流星雨之约',
    subtitle: '露娜准备了两把观星望远镜，邀你在屋顶许下浮岛愿望。',
    lines: [
      { speaker: 'narrator', en: 'A ribbon of golden meteors drifts across the floating archipelago.', zh: '一条金色流星带缓缓划过七大浮岛的夜空。' },
      { speaker: 'partner', en: 'Look up! The Cloud Citadel meteor shower only appears for true partners.', zh: '快抬头看！穹光流星雨只会为真正默契的伙伴降临哦。' },
      { speaker: 'partner', en: 'Thank you for walking with me from Whisper Meadow all the way to the stars.', zh: '谢谢你陪我从轻风牧屿一路走到星海之巅。' },
    ],
    choices: [
      {
        id: 'luna_3_a',
        labelEn: 'To endless adventures and shining English!',
        labelZh: '愿我们的冒险与英语一同闪耀！',
        nicknameGranted: '星穹挚友',
        partnerReplyEn: 'Deal! No matter how high the tower is, I will always fly beside you!',
        partnerReplyZh: '拉钩约定！无论星光塔有多高，我都会一直陪在你身旁飞翔！',
      },
      {
        id: 'luna_3_b',
        labelEn: 'To warm treehouse tea parties forever!',
        labelZh: '愿树屋的下午茶永远温暖相伴！',
        nicknameGranted: '永恒星伴',
        partnerReplyEn: 'The teapot will always stay warm whenever you come back home!',
        partnerReplyZh: '无论你何时冒险归来，树屋的茶壶都会为你一直温热着！',
      },
    ],
    letterTitle: '流星之夜的星光誓约信',
    letterBodyEn: 'Among all the floating islands, our friendship is the rarest treasure I have ever discovered. Let us keep dreaming in English together! — Forever your partner, Luna',
    letterBodyZh: '在七大浮岛的所有宝藏里，与你的友谊是我遇见最珍贵的奇迹。让我们继续一起在英语世界里闪闪发光吧！—— 永远的伙伴 露娜',
    rewardCoins: 160,
    rewardExp: 180,
    rewardBiscuits: 3,
    rewardStarRibbon: 3,
  },

  /* ── 喵可 Moko (3 Chapters) ── */
  {
    id: 'story_moko_1',
    partnerId: 'moko',
    chapterNum: 1,
    reqAffinityLevel: 1,
    title: '第一章：失踪的蜂蜜松饼秘方',
    subtitle: '喵可把烘焙笔记写成了英文谜题，快帮她解密！',
    lines: [
      { speaker: 'narrator', en: 'Sweet butter aroma drifts from the treehouse kitchen as Moko waves a whisk.', zh: '树屋小厨房飘出香甜黄油味，喵可正挥着打蛋器转圈圈。' },
      { speaker: 'partner', en: 'Meow! I wrote my secret pancake recipe in English, and now I need my best taste-tester!', zh: '喵呜！我把独家松饼秘方写成了英文，现在急需最厉害的首席品鉴官！' },
      { speaker: 'partner', en: 'First, pick your official title in Moko Bakery Club!', zh: '首先，请挑选你在「喵可甜品俱乐部」的专属封号吧！' },
    ],
    choices: [
      {
        id: 'moko_1_a',
        labelEn: 'Make me the "Sweet Chef"!',
        labelZh: '封我为「甜品大主厨」吧！',
        nicknameGranted: '甜品大主厨',
        partnerReplyEn: 'Aye-aye, Sweet Chef! Extra honey and double strawberries coming right up!',
        partnerReplyZh: '遵命，甜品大主厨！双倍蜂蜜和草莓立刻端上来喵！',
      },
      {
        id: 'moko_1_b',
        labelEn: 'Make me the "Lucky Treasure Hunter"!',
        labelZh: '封我为「招财探险家」吧！',
        nicknameGranted: '招财探险家',
        partnerReplyEn: 'Ooh! Lucky Treasure Hunter! With you around, we will find golden pancakes AND coins!',
        partnerReplyZh: '哇！招财探险家！有你在，黄金松饼和闪亮枫币都会滚滚来喵！',
      },
    ],
    letterTitle: '喵可的蜂蜜爪印便签',
    letterBodyEn: 'Hi bestie! I baked three star-shaped biscuits for your pet and saved the fluffiest pancake for you. Keep shining! — Moko',
    letterBodyZh: '嗨最棒的搭档！我烤了三块星星形状的宠物饼干，还把最松软的那块松饼留给了你。继续闪闪发光喵！—— 喵可',
    rewardCoins: 90,
    rewardExp: 100,
    rewardBiscuits: 2,
    rewardStarRibbon: 1,
  },
  {
    id: 'story_moko_2',
    partnerId: 'moko',
    chapterNum: 2,
    reqAffinityLevel: 2,
    title: '第二章：时尚秀后台的小小裁缝',
    subtitle: '喵可偷偷缝制了一条闪亮缎带，准备帮你拿下穿搭秀冠军。',
    lines: [
      { speaker: 'narrator', en: 'Colorful ribbons and star buttons cover the tea table.', zh: '五彩缎带和星星纽扣铺满了小茶桌。' },
      { speaker: 'partner', en: 'Ta-da! I heard you are joining the Island Fashion Show!', zh: '哒哒！我听说你要参加浮岛主题穿搭秀啦！' },
      { speaker: 'partner', en: 'Confidence is the prettiest accessory in any language—let us practice a runway smile!', zh: '不管在什么语言里，自信都是最漂亮的配饰——我们来练习一个 T 台微笑吧！' },
    ],
    choices: [
      {
        id: 'moko_2_a',
        labelEn: 'We will own the runway together!',
        labelZh: '我们一起闪耀整个 T 台！',
        nicknameGranted: '浮岛超模搭档',
        partnerReplyEn: 'Yes!! Everyone will shout "Amazing style!" when you walk out!',
        partnerReplyZh: '没错！！你一登场，全场都会欢呼「Amazing style!」喵！',
      },
      {
        id: 'moko_2_b',
        labelEn: 'Thank you for always cheering for me!',
        labelZh: '谢谢你一直这么热情地给我加油！',
        nicknameGranted: '喵可头号挚友',
        partnerReplyEn: 'Hehe, cheering for my number-one friend is my favorite superpower!',
        partnerReplyZh: '嘿嘿，给头号挚友加油可是我最拿手的超能力喵！',
      },
    ],
    letterTitle: '喵可的星光缎带手写信',
    letterBodyEn: 'Whenever a word feels tricky, remember you already have courage, style, and Moko cheering right behind you! — Moko',
    letterBodyZh: '每次遇到有点难的单词时，记得你不仅有勇气和好品味，身后还有永远为你摇旗呐喊的喵可哦！—— 喵可',
    rewardCoins: 120,
    rewardExp: 130,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
  {
    id: 'story_moko_3',
    partnerId: 'moko',
    chapterNum: 3,
    reqAffinityLevel: 3,
    title: '第三章：云端野餐篮的终极彩蛋',
    subtitle: '喵可把七大浮岛的限定特产装进了云端野餐篮。',
    lines: [
      { speaker: 'narrator', en: 'A golden picnic basket sits on the balcony overlooking the sunlit clouds.', zh: '一只金色野餐篮摆在树屋阳台上，窗外是暖阳映照的云海。' },
      { speaker: 'partner', en: 'I packed honey scones from Candy Forest and sakura jelly from Sakura Town!', zh: '我装进了蜜琥林境的蜂蜜司康，还有桃雾小镇的樱花果冻哦！' },
      { speaker: 'partner', en: 'Being adventure partners with you is the happiest chapter of my life, meow!', zh: '能和你一起当冒险搭档，是我最开心的一段时光喵！' },
    ],
    choices: [
      {
        id: 'moko_3_a',
        labelEn: 'Best partners across all seven islands!',
        labelZh: '我们是七大浮岛最强黄金搭档！',
        nicknameGranted: '七岛黄金搭档',
        partnerReplyEn: 'High five!! Next stop: top of the Endless Star Tower!',
        partnerReplyZh: '击掌！！下一站：一起冲上无尽星光塔最高层喵！',
      },
      {
        id: 'moko_3_b',
        labelEn: 'Let us open our own island cafe someday!',
        labelZh: '以后一起开一家浮岛英语甜品屋吧！',
        nicknameGranted: '浮岛甜品店主',
        partnerReplyEn: 'Ooh! Free cookies for every adventurer who speaks a sentence in English!',
        partnerReplyZh: '好耶！只要冒险家说出一句英语，就送一块星星曲奇喵！',
      },
    ],
    letterTitle: '云端野餐纪念金卡信',
    letterBodyEn: 'To my favorite teammate: thank you for all the laughter, victories, and sweet tea chats. Our adventure will never run out of magic! — Moko',
    letterBodyZh: '致我最喜欢的队友：谢谢这一路的欢笑、胜利与甜蜜茶会。只要我们并肩同行，浮岛的魔法就永远不会结束！—— 喵可',
    rewardCoins: 160,
    rewardExp: 180,
    rewardBiscuits: 3,
    rewardStarRibbon: 3,
  },

  /* ── 栗子 Kuri (3 Chapters) ── */
  {
    id: 'story_kuri_1',
    partnerId: 'kuri',
    chapterNum: 1,
    reqAffinityLevel: 1,
    title: '第一章：橡果图书馆的古老地图',
    subtitle: '栗子发现了一张标着隐藏词宝的古老航海图。',
    lines: [
      { speaker: 'narrator', en: 'Kuri adjusts his tiny spectacles and unrolls a parchment map on the desk.', zh: '栗子扶了扶圆圆的小眼镜，在书桌上缓缓摊开一张羊皮古地图。' },
      { speaker: 'partner', en: 'Aha! Look at these English clues—they mark hidden wisdom across the islands.', zh: '啊哈！你看这些英文线索——它们标记着浮岛各处隐藏的智慧宝藏。' },
      { speaker: 'partner', en: 'Before we start our expedition, how shall I address you in our guild log?', zh: '出发前，我在公会探险日志里该怎么称呼你呀？' },
    ],
    choices: [
      {
        id: 'kuri_1_a',
        labelEn: 'Call me "Chief Explorer"!',
        labelZh: '叫我「首席探险家」吧！',
        nicknameGranted: '首席探险家',
        partnerReplyEn: 'Chief Explorer! Noted neatly in my leather journal—ready to chart the skies!',
        partnerReplyZh: '首席探险家！已工整记入皮面日志——随时准备测绘云海！',
      },
      {
        id: 'kuri_1_b',
        labelEn: 'Call me "Word Knight"!',
        labelZh: '叫我「星词骑士」吧！',
        nicknameGranted: '星词骑士',
        partnerReplyEn: 'Word Knight! Brave, sharp, and wise—no mistake sprite can stand in your way!',
        partnerReplyZh: '星词骑士！勇敢、敏锐又聪慧——任何迷雾错题精灵都挡不住你！',
      },
    ],
    letterTitle: '栗子的橡果探险日志',
    letterBodyEn: 'Dear explorer, every mistake you purify turns into real strength. I am honored to study and travel alongside you! — Kuri',
    letterBodyZh: '亲爱的探险家：你每一次亲手净化的错题，都会化作真正的实力。很荣幸能与你并肩学习与旅行！—— 栗子',
    rewardCoins: 90,
    rewardExp: 100,
    rewardBiscuits: 2,
    rewardStarRibbon: 1,
  },
  {
    id: 'story_kuri_2',
    partnerId: 'kuri',
    chapterNum: 2,
    reqAffinityLevel: 2,
    title: '第二章：星盘石板与词怪秘密',
    subtitle: '栗子研究了怪物图鉴，揭开了词怪星盘共鸣的原理。',
    lines: [
      { speaker: 'narrator', en: 'Three monster cards float gently above Kuri’s wooden compass.', zh: '三张闪亮的词怪卡片正悬浮在栗子的木质罗盘上方。' },
      { speaker: 'partner', en: 'Fascinating! When you socket three cards into the Star Chart, their magic resonates!', zh: '太神奇了！当你把三张词怪卡镶嵌进星盘时，它们的魔力就会产生共鸣！' },
      { speaker: 'partner', en: 'Smart preparation always beats rushing—just like reviewing words before a Boss fight.', zh: '巧妙的策略准备总比盲目冲锋更有效——就像打 Boss 前先温习重点词汇一样。' },
    ],
    choices: [
      {
        id: 'kuri_2_a',
        labelEn: 'Strategy + English = unstoppable!',
        labelZh: '策略搭配 + 英语实力 = 所向披靡！',
        nicknameGranted: '星盘智将',
        partnerReplyEn: 'Brilliant equation! You truly have the mind of a grand tactician!',
        partnerReplyZh: '绝妙的公式！你真有大策略家的风范呢！',
      },
      {
        id: 'kuri_2_b',
        labelEn: 'I love discovering every detail with you!',
        labelZh: '和你一起发现每个小秘密真有趣！',
        nicknameGranted: '橡果知己',
        partnerReplyEn: 'Me too! Sharing discoveries with a true friend doubles the joy!',
        partnerReplyZh: '我也是！能和知己一起分享发现的快乐，幸福感直接翻倍！',
      },
    ],
    letterTitle: '栗子的星盘手绘笔记',
    letterBodyEn: 'Your curiosity is the brightest lantern in the Archipelago. Keep asking "why" and exploring new sentences! — Kuri',
    letterBodyZh: '你的好奇心是语境浮岛上最明亮的提灯。请一直保持探索的热情，去发现更多精彩的英语句子吧！—— 栗子',
    rewardCoins: 120,
    rewardExp: 130,
    rewardBiscuits: 2,
    rewardStarRibbon: 2,
  },
  {
    id: 'story_kuri_3',
    partnerId: 'kuri',
    chapterNum: 3,
    reqAffinityLevel: 3,
    title: '第三章：写给未来自己的时间胶囊',
    subtitle: '栗子提议把你们的英语成长寄语封存进橡果时间胶囊。',
    lines: [
      { speaker: 'narrator', en: 'Kuri holds a tiny golden acorn locket beneath the warm ceiling lamp.', zh: '栗子在温暖的树屋吊灯下，捧起一枚小巧的金色橡果胶囊。' },
      { speaker: 'partner', en: 'Look how far you have come—from your very first greeting word to fearless English adventures!', zh: '看看你已经走了多远——从第一个问候单词，成长到如今无所畏惧的英语大冒险家！' },
      { speaker: 'partner', en: 'What message should we seal inside our time capsule today?', zh: '今天我们该在时间胶囊里封存一句怎样的寄语呢？' },
    ],
    choices: [
      {
        id: 'kuri_3_a',
        labelEn: 'Stay curious, stay brave, keep growing!',
        labelZh: '保持好奇，保持勇敢，一直成长！',
        nicknameGranted: '永恒领航员',
        partnerReplyEn: 'Sealed with golden wax! Future you will smile so brightly reading this.',
        partnerReplyZh: '用金色火漆封存好啦！未来的你读到这句话一定会笑得特别灿烂。',
      },
      {
        id: 'kuri_3_b',
        labelEn: 'Thank you, floating islands, for every memory!',
        labelZh: '谢谢语境浮岛带来的每一份闪亮回忆！',
        nicknameGranted: '浮岛守护星',
        partnerReplyEn: 'And the floating islands will always remember your footsteps and voice!',
        partnerReplyZh: '语境浮岛也一定会永远铭记你的足迹和清澈的朗读声！',
      },
    ],
    letterTitle: '金色橡果时间胶囊回信',
    letterBodyEn: 'No matter which new chapter awaits you in life and English, remember that you have already proven how brilliant you can be. — Your lifelong friend, Kuri',
    letterBodyZh: '无论未来在生活与英语学习中迎来怎样的全新篇章，请永远记得——你早已证明了自己有多么闪耀出色。—— 永远的朋友 栗子',
    rewardCoins: 160,
    rewardExp: 180,
    rewardBiscuits: 3,
    rewardStarRibbon: 3,
  },
];

export function getFashionThemeById(id: string): FashionThemeDef {
  return FASHION_THEMES.find((t) => t.id === id) ?? FASHION_THEMES[0];
}

export function getPetStageForXp(xp: number): PetEvolutionStage {
  if (xp >= 160) return 3;
  if (xp >= 60) return 2;
  return 1;
}
