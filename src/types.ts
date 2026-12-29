export type GameScreen =
  | 'TITLE'
  | 'WORLD_MAP'
  | 'ISLAND_TOWN'
  | 'JUMP_QUEST'
  | 'UNIT_PREVIEW'
  | 'MAPLE_HUNT'
  | 'ARENA'
  | 'WORLD_BOSS'
  | 'PARTY_QUEST'
  | 'SHIELD_BOSS'
  | 'GRAMMAR_QUIZ'
  | 'READING_QUEST'
  | 'PHONICS_QUIZ'
  | 'TREASURE_WIN'
  | 'CHARACTER_HUB'
  | 'QUEST_CENTER'
  | 'TREEHOUSE'
  | 'FASHION_SHOW'
  | 'STAR_TOWER'
  | 'AFFIX_ALCHEMY'
  | 'ISLAND_PLAZA'
  | 'LEARNING_REPORT'
  | 'PET_HUB'
  | 'ZHONGKAO_CAMP'
  | 'MISTAKE_BOOK';

export type GradeId = '7A' | '7B' | '8A' | '8B' | '9A';

export type BonusType = 'EXTRA_COINS' | 'EXTRA_HEART' | 'EXTRA_HINT';

export interface VocabEntry {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  exampleEn: string;
  exampleZh: string;
  unitId: string;
  gradeId: GradeId;
  core?: boolean;
  kind?: 'word' | 'phrase' | 'abbr';
  note?: string;
}

export interface PreviewSentence {
  en: string;
  zh: string;
  note?: string;
}

export interface PhonicsPoint {
  symbols: string;
  title: string;
  tip: string;
  examples: Array<{ word: string; tip?: string }>;
}

export interface GrammarPoint {
  title: string;
  summary: string;
  rules: string[];
  examples: Array<{ en: string; zh: string }>;
}

export interface GrammarQuestion {
  id: string;
  prompt: string;
  contextZh?: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface MiniDialogue {
  title: string;
  scenarioZh: string;
  lines: Array<{ speaker: string; en: string; zh: string }>;
}

export interface PhonicsQuestion {
  id: string;
  promptZh: string;
  targetAudio: string;
  displayHint?: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface ReadingQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface ReadingPassage {
  title: string;
  kindLabel: string;
  sourceNote: string;
  summaryZh: string;
  paragraphs: Array<{ label?: string; en: string; zh: string }>;
  questions: ReadingQuestion[];
}

export interface UnitData {
  id: string;
  continentId: string;
  gradeId: GradeId;
  gradeLabel: string;
  code: string;
  title: string;
  topicZh: string;
  words: VocabEntry[];
  previewSentences: PreviewSentence[];
  phonics?: PhonicsPoint;
  phonicsQuiz?: PhonicsQuestion[];
  grammarPoints?: GrammarPoint[];
  grammarQuiz?: GrammarQuestion[];
  dialogues?: MiniDialogue[];
  reading?: ReadingPassage;
  fullCoverage?: boolean;
  source: 'builtin' | 'github';
}

export interface ContinentTheme {
  id: string;
  order: number;
  name: string;
  gradeLabel: string;
  subtitle: string;
  requiredStars: number;
  mapX: number;
  mapY: number;
  islandColor: string;
  islandEdge: string;
  accentColor: string;
  softBg: string;
  badgeText: string;
  arenaGrass: string;
  arenaGrassAlt: string;
  arenaPath: string;
}

export interface CompanionPet {
  id: string;
  name: string;
  title: string;
  desc: string;
  bonusType: BonusType;
  bonusLabel: string;
  unlockCoins: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  species: 'squirrel' | 'sprout' | 'cypress' | 'bell' | 'fox' | 'dragon';
}

export interface MistakeRecord {
  vocabId: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  exampleEn: string;
  exampleZh: string;
  unitId: string;
  unitLabel: string;
  gradeId: GradeId;
  errorCount: number;
  streakCorrect: number;
  lastWrongAt: number;
  mastered: boolean;
  /** Ebbinghaus / SM-2 memory stage (0..5 -> intervals [0, 1, 2, 4, 7, 15] days) */
  memoryStage?: number;
  /** Timestamp (ms) when this word is next due for Ebbinghaus review */
  nextReviewAt?: number;
  /** Last reviewed timestamp (ms) */
  lastReviewedAt?: number;
}

export interface AudioPrefs {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  speechRate: number;
}

/* ── MapleStory RPG Depth Types ───────────────────────────────────────────── */

export type JobBranch = 'beginner' | 'warrior' | 'mage' | 'archer' | 'thief';

export type JobId =
  | 'beginner'
  | 'swordman'
  | 'magician'
  | 'archer'
  | 'thief'
  | 'paladin'
  | 'archmage'
  | 'windrunner'
  | 'nightlord'
  | 'holy_crusader'
  | 'star_sovereign'
  | 'tempest_ranger'
  | 'phantom_assassin';

export type StatKey = 'str' | 'int' | 'dex' | 'luk';

export interface BaseStats {
  str: number;
  int: number;
  dex: number;
  luk: number;
}

export type PotentialStatKey =
  | 'atkPct'
  | 'hpPct'
  | 'critPct'
  | 'expPct'
  | 'coinPct'
  | 'allStat'
  | 'mistakeGuard';

export interface EquipmentPotentialLine {
  stat: PotentialStatKey;
  value: number;
  tier: 'rare' | 'epic' | 'legendary';
  label: string;
}

export type EquipmentSetId =
  | 'novice_meadow'
  | 'crimson_warrior'
  | 'astral_mage'
  | 'gale_ranger'
  | 'shadow_legend';

export interface EquipmentSetBonusSpec {
  count: 2 | 4;
  label: string;
  bonusStats?: Partial<BaseStats>;
  bonusAtk?: number;
  bonusHp?: number;
  bonusExpPct?: number;
  bonusCoinPct?: number;
  bonusCritPct?: number;
  mistakeGuardPct?: number;
}

export interface EquipmentSetDef {
  id: EquipmentSetId;
  name: string;
  accentColor: string;
  desc: string;
  bonuses: EquipmentSetBonusSpec[];
}

export interface ActiveSetBonus {
  setId: EquipmentSetId;
  name: string;
  equippedCount: number;
  accentColor: string;
  activeBonuses: EquipmentSetBonusSpec[];
}

export interface BestiaryBonusSummary {
  str: number;
  int: number;
  dex: number;
  luk: number;
  atk: number;
  hp: number;
  expPct: number;
  coinPct: number;
  dropPct: number;
}

export interface DerivedStats {
  str: number;
  int: number;
  dex: number;
  luk: number;
  maxHp: number;
  maxMp: number;
  attackPower: number;
  critRate: number; // 0..0.72
  moveSpeed: number; // 4.2..6.4
  jumpPower: number; // 11.4..13.4
  expMultiplier: number;
  coinMultiplier: number;
  dropRateBonus: number;
  starForceLuckBonus: number;
  mistakeGuardChance: number; // 0..0.45
  combatPower: number;
  totalStars: number;
  activeSets: ActiveSetBonus[];
  bestiaryBonus: BestiaryBonusSummary;
  starChartBonus?: StarChartBonusSummary;
  petBonus?: PetEvolutionBonusSummary;
}

export interface ClassMobilityDef {
  id: string;
  branch: JobBranch;
  name: string;
  hotkey: 'Shift';
  cooldownSec: number;
  desc: string;
  color: string;
}

export interface SkillDef {
  id: string;
  name: string;
  branch: JobBranch;
  slot: 'active1' | 'active2' | 'passive';
  hotkey?: 'K' | 'L';
  mpCost: number;
  cooldownSec: number;
  maxLevel: number;
  requiredTier: 0 | 1 | 2 | 3;
  shortDesc: string;
  effectFormula: string;
  color: string;
}

export interface JobDef {
  id: JobId;
  name: string;
  title: string;
  branch: JobBranch;
  tier: 0 | 1 | 2 | 3;
  requiredLevel: number;
  parentJobId?: JobId;
  primaryStat: StatKey;
  desc: string;
  weaponLabel: string;
  accentColor: string;
  softBg: string;
  skillIds: string[];
}

export type EquipSlot = 'weapon' | 'hat' | 'cape' | 'outfit';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type WeaponVisual =
  | 'wooden_sword'
  | 'maple_blade'
  | 'holy_greatsword'
  | 'oak_staff'
  | 'star_wand'
  | 'celestial_staff'
  | 'short_bow'
  | 'wind_bow'
  | 'phoenix_bow'
  | 'iron_dagger'
  | 'maple_claws'
  | 'shadow_fang';

export type HatVisual =
  | 'leaf_cap'
  | 'mushroom_hat'
  | 'wizard_hat'
  | 'ranger_feather'
  | 'bamboo_hat'
  | 'crown_circlet';

export type CapeVisual = 'cloth_cape' | 'maple_cape' | 'star_mantle' | 'dragon_wings';

export type OutfitVisual = 'novice_tunic' | 'knight_armor' | 'sage_robe' | 'ranger_vest' | 'shadow_garb';

export interface EquipmentTemplate {
  templateId: string;
  name: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  reqLevel: number;
  setId?: EquipmentSetId;
  branchHint?: JobBranch;
  baseStats: Partial<BaseStats>;
  bonusHp?: number;
  bonusAtk?: number;
  primaryColor: string;
  accentColor: string;
  visual: WeaponVisual | HatVisual | CapeVisual | OutfitVisual;
  desc: string;
  shopPrice?: number;
  bossContinentId?: string;
}

export interface OwnedEquipment {
  uid: string;
  templateId: string;
  stars: number; // 0..10
  pityCount: number; // consecutive failures at >=5 stars
  obtainedAt: number;
  potentials?: EquipmentPotentialLine[];
}

export type ConsumableKey =
  | 'hpPotion'
  | 'mpPotion'
  | 'expCharm'
  | 'starScroll'
  | 'shieldScroll'
  | 'resetScroll'
  | 'potentialCube'
  | 'petBiscuit';

export interface ConsumableBag {
  hpPotion: number;
  mpPotion: number;
  expCharm: number;
  starScroll: number;
  shieldScroll: number;
  resetScroll: number;
  potentialCube: number;
  petBiscuit: number;
}

export interface ShopItemDef {
  id: string;
  kind: 'consumable' | 'equipment';
  consumableKey?: ConsumableKey;
  equipmentTemplateId?: string;
  name: string;
  desc: string;
  price: number;
  accentColor: string;
}

export interface IslandNpcDef {
  id: string;
  continentId: string;
  name: string;
  role: string;
  greeting: string;
  avatarColor: string;
  accentColor: string;
  hatColor: string;
}

export type QuestObjectiveType =
  | 'monster_kill'
  | 'boss_clear'
  | 'unit_clear'
  | 'mistake_review'
  | 'star_force'
  | 'job_advance'
  | 'combo_reach'
  | 'equip_item'
  | 'jump_quest'
  | 'cube_reroll'
  | 'speaking_pass'
  | 'party_quest'
  | 'atelier_craft'
  | 'tea_chat'
  | 'treehouse_decorate';

export interface QuestDef {
  id: string;
  order: number;
  continentId: string;
  npcId: string;
  title: string;
  storyText: string;
  objectiveType: QuestObjectiveType;
  targetCount: number;
  objectiveLabel: string;
  rewardExp: number;
  rewardCoins: number;
  rewardStarScrolls?: number;
  rewardEquipmentTemplateId?: string;
  rewardMedalId?: string;
  prereqQuestId?: string;
}

export interface DailyBounty {
  id: string;
  title: string;
  objectiveType: QuestObjectiveType;
  targetCount: number;
  progress: number;
  rewardExp: number;
  rewardCoins: number;
  rewardStarScrolls: number;
  claimed: boolean;
}

export interface MedalDef {
  id: string;
  name: string;
  titleText: string;
  desc: string;
  unlockHint: string;
  bonusLabel: string;
  bonusStats: Partial<BaseStats>;
  bonusExpPct?: number;
  bonusCoinPct?: number;
  accentColor: string;
}

export interface WorldBossDef {
  id: string;
  continentId: string;
  name: string;
  title: string;
  recommendedLevel: number;
  maxHp: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  species: 'spore_king' | 'honey_queen' | 'sakura_kitsune' | 'sand_pharaoh' | 'tidal_spirit' | 'frost_wyrm' | 'star_dragon';
  attackNames: [string, string, string];
  rewardExp: number;
  rewardCoins: number;
  guaranteedEquipTemplateId: string;
  medalId?: string;
  introQuote: string;
}

export interface BestiaryTierBonus {
  cards: number;
  label: string;
  stat?: StatKey;
  statVal?: number;
  atk?: number;
  hp?: number;
  expPct?: number;
  coinPct?: number;
  dropPct?: number;
}

export interface BestiarySpeciesDef {
  id: string;
  name: string;
  kind: 'field' | 'elite' | 'boss';
  continentHint: string;
  desc: string;
  primaryColor: string;
  accentColor: string;
  visual: 'slime' | 'mushroom' | 'piglet' | 'golem' | 'elite_slime' | 'mimic_chest' | WorldBossDef['species'];
  tiers: BestiaryTierBonus[];
}

export interface BestiaryEntry {
  kills: number;
  cards: number;
}

export interface RpgStatsTotals {
  monstersDefeated: number;
  bossesDefeated: number;
  maxCombo: number;
  starForcesDone: number;
  mistakesReviewed: number;
  questsCompleted: number;
  jumpQuestsCleared: number;
  cubesUsed: number;
  speakingPassed: number;
  speakingPerfectCount: number;
  partyQuestsCleared: number;
  cosmeticsCrafted: number;
  teaChatsCompleted: number;
  furnitureCrafted: number;
  fashionShowsDone?: number;
  towerBestFloor?: number;
  petsEvolved?: number;
  mistakesPurified?: number;
  storyChaptersRead?: number;
  alchemyWordsForged?: number;
  cafeCustomersServed?: number;
  weatherWondersCompleted?: number;
}

export type PronunciationGrade = 'S' | 'A' | 'B' | 'C';

export interface PronunciationEvalResult {
  score: number;
  accuracy: number;
  fluency: number;
  completeness: number;
  grade: PronunciationGrade;
  heardText: string;
  feedbackZh: string;
  mispronouncedWords: string[];
}

export type CraftMaterialKey = 'starRibbon' | 'melodyCrystal' | 'moonDew';

export interface CraftMaterialsBag {
  starRibbon: number;
  melodyCrystal: number;
  moonDew: number;
}

export type CosmeticSlot = 'hairpiece' | 'wing' | 'aura';

export type CosmeticVisualId =
  | 'cos_ribbon_bow'
  | 'cos_cat_ears'
  | 'cos_flower_crown'
  | 'cos_butterfly_wings'
  | 'cos_angel_wings'
  | 'cos_star_cloak'
  | 'cos_music_notes'
  | 'cos_sakura_petals';

export interface CosmeticDef {
  id: CosmeticVisualId;
  name: string;
  slot: CosmeticSlot;
  rarity: ItemRarity;
  primaryColor: string;
  accentColor: string;
  desc: string;
  coinCost: number;
  recipe: Partial<CraftMaterialsBag>;
  bonusLabel: string;
}

export interface CosmeticLoadout {
  hairpiece: CosmeticVisualId | null;
  wing: CosmeticVisualId | null;
  aura: CosmeticVisualId | null;
}

export interface PartyCompanionDef {
  id: 'luna' | 'moko' | 'kuri';
  name: string;
  enName: string;
  roleTitle: string;
  personality: string;
  passiveLabel: string;
  primaryColor: string;
  accentColor: string;
  hairColor: string;
  greetingZh: string;
  cheerLines: string[];
  hintLines: string[];
  ultimateName: string;
}

export interface PartyQuestSentenceTask {
  en: string;
  zh: string;
  hintZh: string;
}

export interface PartyQuestDef {
  id: string;
  title: string;
  subtitle: string;
  gradeHint: string;
  recommendedLevel: number;
  themeColor: string;
  softBg: string;
  borderColor: string;
  storyIntro: string;
  bossName: string;
  bossTitle: string;
  bossVisual: 'clockwork_bear' | 'mist_grimoire' | 'crescent_doll';
  bossMaxHp: number;
  stage2Sentences: PartyQuestSentenceTask[];
  stage3VoiceSpell: {
    en: string;
    zh: string;
    phonetic?: string;
    spellTitle: string;
  };
  rewardCoins: number;
  rewardExp: number;
  rewardMaterials: CraftMaterialsBag;
  sourceContinentIds: string[];
}

export interface WordForgeChallenge {
  id: string;
  kindLabel: string;
  promptZh: string;
  baseWord: string;
  answer: string;
  phonetic: string;
  meaningZh: string;
  hintZh: string;
}

export type PartnerId = 'luna' | 'moko' | 'kuri';

export type TreehouseThemeId =
  | 'theme_meadow_wood'
  | 'theme_sakura_loft'
  | 'theme_starlight_dome'
  | 'theme_candy_bakery';

export type TreehouseSlot =
  | 'window_decor'
  | 'bookshelf'
  | 'tea_table'
  | 'rug'
  | 'music_box'
  | 'trophy_shelf';

export type TreehouseFurnitureId =
  | 'furn_win_ivy'
  | 'furn_win_chime'
  | 'furn_shelf_oak'
  | 'furn_shelf_star'
  | 'furn_tea_honey'
  | 'furn_tea_sakura'
  | 'furn_rug_clover'
  | 'furn_rug_cloud'
  | 'furn_music_gramophone'
  | 'furn_music_crystal'
  | 'furn_trophy_wood'
  | 'furn_trophy_royal'
  | 'furn_gift_luna_vase'
  | 'furn_gift_moko_cushion'
  | 'furn_gift_kuri_harp';

export interface TreehouseThemeDef {
  id: TreehouseThemeId;
  name: string;
  desc: string;
  cozyBonus: number;
  coinCost: number;
  recipe: Partial<CraftMaterialsBag>;
  wallTop: string;
  wallBottom: string;
  floorColor: string;
  floorPlank: string;
  beamColor: string;
  skyTop: string;
  skyBottom: string;
  accentColor: string;
}

export interface TreehouseFurnitureDef {
  id: TreehouseFurnitureId;
  name: string;
  slot: TreehouseSlot;
  rarity: ItemRarity;
  cozyPoints: number;
  desc: string;
  coinCost: number;
  recipe: Partial<CraftMaterialsBag>;
  primaryColor: string;
  accentColor: string;
  giftFromPartner?: PartnerId;
  giftReqLevel?: number;
}

export interface TeaChatOption {
  en: string;
  zh: string;
  quality: 'best' | 'good' | 'ok';
  affinityGain: number;
  replyEn: string;
  replyZh: string;
  tipZh: string;
}

export interface TeaChatTurn {
  partnerEn: string;
  partnerZh: string;
  moodLabel: string;
  options: [TeaChatOption, TeaChatOption, TeaChatOption];
}

export interface TeaChatScenario {
  id: string;
  partnerId: PartnerId;
  title: string;
  topicEn: string;
  gradeHint: string;
  reqAffinityLv: number;
  teaDrinkName: string;
  summaryZh: string;
  turns: [TeaChatTurn, TeaChatTurn, TeaChatTurn];
  speakBonusLine: {
    en: string;
    zh: string;
    phonetic: string;
  };
  diaryQuoteEn: string;
  diaryQuoteZh: string;
  rewardCoins: number;
  rewardExp: number;
}

export interface TreehouseState {
  themeId: TreehouseThemeId;
  unlockedThemes: TreehouseThemeId[];
  unlockedFurniture: TreehouseFurnitureId[];
  placedFurniture: Record<TreehouseSlot, TreehouseFurnitureId | null>;
  displayedBestiaryIds: string[];
  partnerAffinity: Record<PartnerId, number>;
  claimedAffinityRewards: string[];
  teaChatsCompletedIds: string[];
  dailyTeaDate: string;
  dailyTeaCount: number;
}

export type AvatarGender = 'female' | 'male';

export type AvatarBaseStyleId =
  | 'female_cute'
  | 'female_glam'
  | 'female_androgynous'
  | 'male_sunny'
  | 'male_cool'
  | 'male_neutral';

export type OutfitLookMode = 'base_style' | 'equipment';

export interface AvatarBaseStyleDef {
  id: AvatarBaseStyleId;
  gender: AvatarGender;
  name: string;
  tagline: string;
  desc: string;
  recommendedHairColor: string;
  signaturePrimaryColor: string;
  signatureAccentColor: string;
  eyeColor: string;
  lipColor: string;
  blushOpacity: number;
}

export type PetEvolutionStage = 1 | 2 | 3;

export interface PetGrowthRecord {
  xp: number;
  stage: PetEvolutionStage;
  fedCount: number;
}

export interface PetEvolutionBonusSummary {
  petId: string;
  stage: PetEvolutionStage;
  stageName: string;
  activeSkillName: string;
  atk: number;
  hp: number;
  critPct: number;
  expPct: number;
  coinPct: number;
  dropPct: number;
  mistakeGuardPct: number;
}

export type StarChartArchetype = 'crit' | 'guard' | 'fortune' | 'fury' | 'scholar';

export interface StarChartBonusSummary {
  equippedIds: string[];
  atk: number;
  hp: number;
  critPct: number;
  expPct: number;
  coinPct: number;
  dropPct: number;
  mistakeGuardPct: number;
  resonanceId: string | null;
  resonanceName: string | null;
  resonanceDesc: string | null;
}

export interface FashionShowEntry {
  id: string;
  themeId: string;
  themeTitle: string;
  grade: 'S' | 'A' | 'B';
  score: number;
  ootdSentenceEn: string;
  ootdSentenceZh: string;
  usedVoice: boolean;
  avatarGender: AvatarGender;
  avatarBaseStyle: AvatarBaseStyleId;
  hairColor: string;
  equippedCosmetics: CosmeticLoadout;
  outfitLookMode: OutfitLookMode;
  createdAt: number;
}

export interface FashionShowState {
  bestScores: Record<string, number>;
  completedThemeIds: string[];
  lookbook: FashionShowEntry[];
  totalShows: number;
}

export type TowerBlessingEffectKey =
  | 'combo_meteor'
  | 'mistake_shield'
  | 'vampiric_heal'
  | 'crit_overdrive'
  | 'double_coins'
  | 'oracle_hint'
  | 'voice_supernova'
  | 'frost_stasis'
  | 'atk_boost'
  | 'boss_slayer';

export interface TowerBlessingDef {
  id: string;
  name: string;
  enName: string;
  rarity: ItemRarity;
  desc: string;
  shortTag: string;
  accentColor: string;
  effectKey: TowerBlessingEffectKey;
}

export interface TowerMilestoneDef {
  id: string;
  floor: number;
  title: string;
  rewardCoins: number;
  rewardExp: number;
  rewardBiscuits: number;
  rewardStarRibbon: number;
  rewardPotentialCubes?: number;
}

export interface StarTowerState {
  bestFloor: number;
  totalRuns: number;
  claimedMilestones: string[];
}

export interface PartnerStoryState {
  completedChapterIds: string[];
  customNicknames: Partial<Record<PartnerId, string>>;
  unlockedLetters: string[];
}

export interface MistPurificationState {
  purifiedTotal: number;
  claimedMilestones: string[];
}

/* ── Affix Alchemy Deckbuilder Types ──────────────────────────────────────── */

export type AffixCardRole = 'prefix' | 'root' | 'suffix';

export interface AffixCardDef {
  id: string;
  role: AffixCardRole;
  text: string;
  meaningZh: string;
  rarity: ItemRarity;
  starter: boolean;
  accentColor: string;
}

export type AlchemyEffectKind = 'strike' | 'shield' | 'heal' | 'weaken' | 'draw' | 'legendary';

export interface AffixWordRecipe {
  word: string;
  prefixId: string | null;
  rootId: string;
  suffixId: string | null;
  phonetic: string;
  pos: string;
  meaningZh: string;
  breakdownZh: string;
  exampleEn: string;
  exampleZh: string;
  effectKind: AlchemyEffectKind;
  effectName: string;
  effectDesc: string;
  damage: number;
  shield: number;
  heal: number;
  drawCards: number;
  weakenEnemy: boolean;
  isLegendary?: boolean;
}

export interface AlchemyMilestoneDef {
  id: string;
  targetWords: number;
  title: string;
  rewardCoins: number;
  rewardBiscuits: number;
  rewardStarRibbon: number;
  passiveAtk: number;
  passiveInt: number;
}

export interface AffixAlchemyState {
  discoveredWords: string[];
  unlockedCardIds: string[];
  runsCleared: number;
  claimedMilestones: string[];
}

/* ── Treehouse Café Management Types ──────────────────────────────────────── */

export type CafeFlavorTag = 'warm' | 'sweet' | 'floral' | 'fruity' | 'creamy' | 'crispy';

export interface CafeDishDef {
  id: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  flavorTags: CafeFlavorTag[];
  basePrice: number;
  unlockCoins: number;
  unlockRecipe: Partial<CraftMaterialsBag>;
  accentColor: string;
  starter?: boolean;
}

export interface CafeServiceReplyOption {
  en: string;
  zh: string;
  quality: 'best' | 'good' | 'ok';
  tipBonus: number;
  repBonus: number;
  customerReactionEn: string;
  customerReactionZh: string;
  tipZh: string;
}

export interface CafeCustomerDef {
  id: string;
  name: string;
  role: string;
  avatarColor: string;
  accentColor: string;
  weatherExclusive?: WeatherId;
  orderEn: string;
  orderZh: string;
  preferredDishIds: string[];
  preferredFlavors: CafeFlavorTag[];
  replies: CafeServiceReplyOption[];
}

export interface TreehouseCafeState {
  reputation: number;
  unlockedDishIds: string[];
  totalServed: number;
  totalRevenue: number;
  lastShiftDate: string;
  shiftsToday: number;
}

/* ── Dynamic Island Weather & Sky Events Types ────────────────────────────── */

export type WeatherId =
  | 'sunny_meadow'
  | 'sakura_rain'
  | 'starfall_night'
  | 'misty_dawn'
  | 'rainbow_shower';

export interface WeatherWonderOption {
  en: string;
  zh: string;
  quality: 'best' | 'good';
  responseEn: string;
  responseZh: string;
  grammarTipZh: string;
}

export interface WeatherDef {
  id: WeatherId;
  nameZh: string;
  nameEn: string;
  taglineZh: string;
  buffLabel: string;
  expPct: number;
  coinPct: number;
  dropPct: number;
  affinityPct: number;
  cafeBoostFlavor: CafeFlavorTag;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  accentColor: string;
  isNight?: boolean;
  wonderTitle: string;
  wonderNpcName: string;
  wonderPromptEn: string;
  wonderPromptZh: string;
  wonderOptions: WeatherWonderOption[];
  wonderRewardCoins: number;
  wonderRewardBiscuits: number;
  wonderRewardMat: CraftMaterialKey;
}

export interface IslandWeatherState {
  overrideWeatherId: WeatherId | null;
  overrideDate: string;
  lastShiftDate: string;
  shiftsToday: number;
  claimedWonderDate: string;
  claimedWonderWeatherId: WeatherId | null;
  loggedWeatherIds: WeatherId[];
  totalWondersDone: number;
}

export interface DailyStudyLogEntry {
  words: number;
  grammar: number;
  reading: number;
  phonics: number;
  speaking: number;
  reviews: number;
}

export interface LearningAnalyticsState {
  checkInDates: string[];
  lastCheckInRewardDate?: string;
  streakDays: number;
  bestStreakDays: number;
  makeupCards: number;
  dailyShieldDate: string;
  dailyShieldDone: boolean;
  weeklyLog: Record<string, DailyStudyLogEntry>;
  plazaLikesGivenDate: string;
  plazaLikesGivenToday: number;
}

export interface ZhongkaoProgressState {
  clozeBestScores: Record<string, number>; // passageId -> 0..100
  clozeCompletedCount: number;
  essaysGradedCount: number;
  bestEssayScore: number; // 0..15 Zhongkao official scale
  lastEssayTopic?: string;
}

export type MysteryEggTier = 'meadow' | 'starlight' | 'legendary';

export interface MysteryEggsBag {
  meadow: number;
  starlight: number;
  legendary: number;
}

export interface DailyMysteryShopState {
  date: string;
  boughtOfferIds: string[];
}

export type LuckyWheelPrizeKind =
  | 'coins_50'
  | 'coins_120'
  | 'biscuits_2'
  | 'cube_1'
  | 'exp_charm_1'
  | 'egg_meadow'
  | 'egg_starlight';

export type BonusFlipRewardKind = 'coins' | 'biscuits' | 'exp_charm' | 'star_scroll' | 'egg_meadow';

export interface PetPatrolState {
  petId: string; // empty string when idle
  startedAtMs: number;
  durationMin: number;
  totalPatrols: number;
}

export interface RpgState {
  level: number;
  exp: number;
  jobId: JobId;
  apAvailable: number;
  spAvailable: number;
  baseStats: BaseStats;
  skillLevels: Record<string, number>;
  equipped: Record<EquipSlot, string | null>; // maps slot -> OwnedEquipment.uid
  inventory: OwnedEquipment[];
  consumables: ConsumableBag;
  materials: CraftMaterialsBag;
  unlockedCosmetics: CosmeticVisualId[];
  equippedCosmetics: CosmeticLoadout;
  hairColor: string;
  avatarGender: AvatarGender;
  avatarBaseStyle: AvatarBaseStyleId;
  outfitLookMode: OutfitLookMode;
  hideBattleHat: boolean;
  pqCleared: Record<string, number>;
  treehouse: TreehouseState;
  petGrowth: Record<string, PetGrowthRecord>;
  starChartSlots: [string | null, string | null, string | null];
  fashionShow: FashionShowState;
  starTower: StarTowerState;
  partnerStories: PartnerStoryState;
  mistPurification: MistPurificationState;
  affixAlchemy: AffixAlchemyState;
  treehouseCafe: TreehouseCafeState;
  islandWeather: IslandWeatherState;
  learningAnalytics: LearningAnalyticsState;
  zhongkao?: ZhongkaoProgressState;
  mysteryEggs?: MysteryEggsBag;
  shinyPetIds?: string[];
  totalEggsHatched?: number;
  dailyMysteryShop?: DailyMysteryShopState;
  lastLuckySpinDate?: string;
  totalLuckySpins?: number;
  goldenMimicsCaught?: number;
  maxComboEver?: number;
  previewSupplyUnitIds?: string[];
  petPatrol?: PetPatrolState | null;
  onboardingDone?: boolean;
  activeQuestIds: string[];
  questProgress: Record<string, number>;
  completedQuestIds: string[];
  dailyDate: string;
  dailyBounties: DailyBounty[];
  unlockedMedals: string[];
  equippedMedalId: string | null;
  bossCleared: Record<string, number>; // continentId -> clear count
  bestiary: Record<string, BestiaryEntry>;
  totals: RpgStatsTotals;
}

export interface PlayerProgress {
  coins: number;
  unitStars: Record<string, number>;
  waveStars: Record<string, number>;
  grammarCleared: Record<string, boolean>;
  readingCleared: Record<string, boolean>;
  phonicsCleared: Record<string, boolean>;
  arenaCleared: Record<string, boolean>;
  unlockedPets: string[];
  activePetId: string;
  freeExploreMode: boolean;
  audioPrefs: AudioPrefs;
  mistakes: Record<string, MistakeRecord>;
  customUnits: UnitData[];
  lastRepoUrl: string;
  syncedRepoLabel: string;
  rpg: RpgState;
}

export interface LootDropSummary {
  equipmentTemplates: EquipmentTemplate[];
  hpPotions: number;
  mpPotions: number;
  starScrolls: number;
  expCharms: number;
  potentialCubes?: number;
  petBiscuits?: number;
  monsterCards?: Array<{ monsterId: string; count: number }>;
  materials?: Partial<CraftMaterialsBag>;
  mysteryEggs?: Partial<MysteryEggsBag>;
}

export interface RewardSummary {
  unitId: string;
  unitTitle: string;
  subLabel?: string;
  starsEarned: number;
  coinsEarned: number;
  wrongCount: number;
  mode:
    | 'arena'
    | 'maple_hunt'
    | 'world_boss'
    | 'jump_quest'
    | 'party_quest'
    | 'boss'
    | 'review'
    | 'grammar'
    | 'reading'
    | 'phonics';
  newBest: boolean;
  expEarned?: number;
  leveledUp?: boolean;
  newLevel?: number;
  maxCombo?: number;
  revengeDoubleCoins?: number;
  feverCoinsEarned?: number;
  loot?: LootDropSummary;
  newlyUnlockedMedals?: string[];
  claimableQuestsCount?: number;
}

export interface GitHubFileItem {
  path: string;
  name: string;
  size: number;
  kind: 'data' | 'pdf' | 'markdown';
  rawUrl: string;
  htmlUrl: string;
}
