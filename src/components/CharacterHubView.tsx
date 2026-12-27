import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  Check,
  Coins,
  Dices,
  Hammer,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Wind,
} from 'lucide-react';
import type {
  AvatarBaseStyleId,
  AvatarGender,
  BestiarySpeciesDef,
  CompanionPet,
  CosmeticSlot,
  CosmeticVisualId,
  DerivedStats,
  EquipSlot,
  EquipmentPotentialLine,
  JobId,
  OutfitLookMode,
  OwnedEquipment,
  PlayerProgress,
  ShopItemDef,
  StatKey,
} from '../types';
import { COMPANION_PETS } from '../data';
import { AVATAR_GENDER_META, getAvatarBaseStyleById } from '../data/partyAtelierData';
import {
  BESTIARY_SPECIES,
  CLASS_MOBILITY,
  EQUIPMENT_SETS,
  getEquipmentTemplate,
  getTier2JobFor,
  getTier3JobFor,
  JOBS,
  RARITY_META,
  SHOP_ITEMS,
  SKILLS,
  TIER1_JOB_IDS,
} from '../data/rpgData';
import {
  computeTreehousePassives,
  expRequiredForLevel,
  getEquipmentEffectiveStats,
  getStarForceMeta,
  MAX_STARS,
} from '../utils/rpgEngine';
import { audioEngine } from '../utils/audio';
import { HeroPaperDoll } from './HeroPaperDoll';
import { PetAvatar } from './PetAvatar';
import { StarlightAtelierPanel, type AtelierPreviewMap } from './StarlightAtelierPanel';

export type CharacterHubTab = 'stats' | 'equip' | 'atelier' | 'bestiary' | 'shop' | 'pets';

interface CharacterHubViewProps {
  progress: PlayerProgress;
  derived: DerivedStats;
  activePet: CompanionPet;
  initialTab?: CharacterHubTab;
  onAllocateStat: (stat: StatKey, amount?: number) => void;
  onAutoAllocateStats: () => void;
  onResetStats: () => void;
  onAdvanceJob: (jobId: JobId) => void;
  onUpgradeSkill: (skillId: string) => void;
  onEquipItem: (uid: string) => void;
  onDisassembleItem: (uid: string) => void;
  onStarForce: (uid: string) => { ok: boolean; succeeded: boolean; reason?: string; newStars: number };
  onRerollPotential: (uid: string) => {
    ok: boolean;
    reason?: string;
    newPotentials?: EquipmentPotentialLine[];
  };
  onBuyShopItem: (item: ShopItemDef) => { ok: boolean; msg: string };
  onSelectPet: (petId: string) => void;
  onUnlockPet: (pet: CompanionPet) => void;
  onCraftCosmetic: (
    cosmeticId: CosmeticVisualId,
    perfectForge: boolean
  ) => { ok: boolean; message: string; bonusCoins?: number };
  onEquipCosmetic: (slot: CosmeticSlot, cosmeticId: CosmeticVisualId | null) => void;
  onChangeHairColor: (hex: string) => void;
  onSelectAvatarStyle: (
    gender: AvatarGender,
    styleId: AvatarBaseStyleId,
    syncRecommendedHair?: boolean
  ) => void;
  onChangeOutfitLookMode: (mode: OutfitLookMode) => void;
  onToggleHideBattleHat: (hide: boolean) => void;
  onOpenPartyQuest: () => void;
}

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: '武器',
  hat: '帽子',
  outfit: '外衣',
  cape: '披风',
};

const POTENTIAL_TIER_META: Record<
  EquipmentPotentialLine['tier'],
  { label: string; color: string }
> = {
  rare: { label: '稀有', color: '#256B7D' },
  epic: { label: '史诗', color: '#733587' },
  legendary: { label: '传说', color: '#B87614' },
};

const STAT_META: Array<{ key: StatKey; name: string; effect: string; color: string }> = [
  { key: 'str', name: '力量 STR', effect: '提升攻击力、最大生命与 Boss 破防', color: '#C94A38' },
  { key: 'int', name: '智力 INT', effect: '提升最大 MP、回蓝速度与 EXP 加成', color: '#4A579E' },
  { key: 'dex', name: '敏捷 DEX', effect: '提升移速、跳跃高度与暴击率', color: '#1F8A5B' },
  { key: 'luk', name: '运气 LUK', effect: '提升掉宝率、枫币倍率与星力幸运', color: '#9A6512' },
];

function BestiaryMonsterEmblem({ species, unlocked }: { species: BestiarySpeciesDef; unlocked: boolean }) {
  const fill = unlocked ? species.primaryColor : '#B8C4BA';
  const accent = unlocked ? species.accentColor : '#7B8A7E';
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <circle cx="32" cy="34" r="24" fill={fill} opacity={unlocked ? 0.16 : 0.22} />
      {species.visual === 'mushroom' || species.visual === 'spore_king' ? (
        <>
          <ellipse cx="32" cy="43" rx="13" ry="10" fill="#FBF0D9" stroke={accent} strokeWidth="2" />
          <path d="M12 36 Q32 8 52 36 Z" fill={fill} stroke={accent} strokeWidth="2" />
          <circle cx="25" cy="25" r="3.5" fill="#FFFDF6" opacity="0.9" />
          <circle cx="39" cy="23" r="3" fill="#FFFDF6" opacity="0.9" />
          <circle cx="27" cy="43" r="2" fill="#1D2E25" />
          <circle cx="37" cy="43" r="2" fill="#1D2E25" />
        </>
      ) : species.visual === 'mimic_chest' ? (
        <>
          <rect x="14" y="26" width="36" height="24" rx="4" fill={fill} stroke={accent} strokeWidth="2.2" />
          <path d="M14 35 H50" stroke={accent} strokeWidth="2.2" />
          <rect x="28" y="31" width="8" height="9" rx="2" fill="#F8DC78" stroke={accent} strokeWidth="1.8" />
          <circle cx="23" cy="22" r="3" fill="#F8DC78" />
          <circle cx="41" cy="22" r="3" fill="#F8DC78" />
        </>
      ) : species.visual === 'star_dragon' || species.visual === 'frost_wyrm' ? (
        <>
          <path d="M10 38 L22 22 L32 30 L42 22 L54 38 L44 46 L20 46 Z" fill={fill} stroke={accent} strokeWidth="2" />
          <path d="M22 24 L18 14 L27 20" fill="#FFF4C8" stroke={accent} strokeWidth="1.6" />
          <path d="M42 24 L46 14 L37 20" fill="#FFF4C8" stroke={accent} strokeWidth="1.6" />
          <circle cx="26" cy="36" r="2.2" fill="#FFFDF6" />
          <circle cx="38" cy="36" r="2.2" fill="#FFFDF6" />
        </>
      ) : (
        <>
          <ellipse cx="32" cy="38" rx="19" ry="15" fill={fill} stroke={accent} strokeWidth="2.2" />
          {species.visual === 'elite_slime' && (
            <path d="M21 24 L25 14 L32 21 L39 14 L43 24 Z" fill="#F8D85A" stroke="#8F5A0B" strokeWidth="1.8" />
          )}
          <circle cx="25" cy="36" r="2.5" fill="#1D2E25" />
          <circle cx="39" cy="36" r="2.5" fill="#1D2E25" />
          <path d="M28 43 Q32 46 36 43" stroke="#1D2E25" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function CharacterHubView({
  progress,
  derived,
  activePet,
  initialTab = 'stats',
  onAllocateStat,
  onAutoAllocateStats,
  onResetStats,
  onAdvanceJob,
  onUpgradeSkill,
  onEquipItem,
  onDisassembleItem,
  onStarForce,
  onRerollPotential,
  onBuyShopItem,
  onSelectPet,
  onUnlockPet,
  onCraftCosmetic,
  onEquipCosmetic,
  onChangeHairColor,
  onSelectAvatarStyle,
  onChangeOutfitLookMode,
  onToggleHideBattleHat,
  onOpenPartyQuest,
}: CharacterHubViewProps) {
  const { rpg } = progress;
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  const tier2JobId = getTier2JobFor(rpg.jobId);
  const tier3JobId = getTier3JobFor(rpg.jobId);
  const mobilityDef = CLASS_MOBILITY[job.branch] ?? CLASS_MOBILITY.beginner;
  const expNeed = expRequiredForLevel(rpg.level);
  const isMaxLevel = rpg.level >= 50;
  const expPct = isMaxLevel ? 100 : Math.min(100, Math.round((rpg.exp / expNeed) * 100));
  const spentAp =
    Math.max(0, rpg.baseStats.str - 5) +
    Math.max(0, rpg.baseStats.int - 5) +
    Math.max(0, rpg.baseStats.dex - 5) +
    Math.max(0, rpg.baseStats.luk - 5);

  const [activeTab, setActiveTab] = useState<CharacterHubTab>(initialTab);
  const [atelierPreview, setAtelierPreview] = useState<AtelierPreviewMap>({});
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  useEffect(() => {
    if (activeTab !== 'atelier') {
      setAtelierPreview({});
    }
  }, [activeTab]);
  const [slotFilter, setSlotFilter] = useState<EquipSlot | 'all'>('all');
  const [bestiaryFilter, setBestiaryFilter] = useState<'all' | 'field' | 'elite' | 'boss'>('all');
  const [selectedForgeUid, setSelectedForgeUid] = useState<string>(
    rpg.equipped.weapon ?? rpg.inventory[0]?.uid ?? ''
  );
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
  };

  const equippedUidSet = useMemo(
    () => new Set(Object.values(rpg.equipped).filter((u): u is string => Boolean(u))),
    [rpg.equipped]
  );

  const forgeItem: OwnedEquipment | undefined = useMemo(
    () =>
      rpg.inventory.find((i) => i.uid === selectedForgeUid) ??
      rpg.inventory.find((i) => i.uid === rpg.equipped.weapon) ??
      rpg.inventory[0],
    [rpg.equipped.weapon, rpg.inventory, selectedForgeUid]
  );

  const filteredBag = useMemo(() => {
    return rpg.inventory
      .filter((item) => {
        if (slotFilter === 'all') return true;
        return getEquipmentTemplate(item.templateId).slot === slotFilter;
      })
      .sort((a, b) => {
        const aEq = equippedUidSet.has(a.uid) ? 1 : 0;
        const bEq = equippedUidSet.has(b.uid) ? 1 : 0;
        if (aEq !== bEq) return bEq - aEq;
        return b.stars - a.stars;
      });
  }, [equippedUidSet, rpg.inventory, slotFilter]);

  const filteredBestiary = useMemo(() => {
    if (bestiaryFilter === 'all') return BESTIARY_SPECIES;
    return BESTIARY_SPECIES.filter((s) => s.kind === bestiaryFilter);
  }, [bestiaryFilter]);

  const bestiaryTotals = useMemo(() => {
    let collectedCards = 0;
    let unlockedTiers = 0;
    const book = rpg.bestiary ?? {};
    for (const sp of BESTIARY_SPECIES) {
      const cards = book[sp.id]?.cards ?? 0;
      collectedCards += cards;
      for (const t of sp.tiers) {
        if (cards >= t.cards) unlockedTiers += 1;
      }
    }
    return { collectedCards, unlockedTiers };
  }, [rpg.bestiary]);

  const triggeredSets = useMemo(
    () => derived.activeSets.filter((s) => s.activeBonuses.length > 0),
    [derived.activeSets]
  );

  const canAdvanceTier1 = job.tier === 0 && rpg.level >= 3;
  const canAdvanceTier2 = job.tier === 1 && tier2JobId !== null && rpg.level >= 8;
  const canAdvanceTier3 = job.tier === 2 && tier3JobId !== null && rpg.level >= 15;
  const canAnyAdvance = canAdvanceTier1 || canAdvanceTier2 || canAdvanceTier3;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
      {/* Page Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1D2E25] sm:text-3xl">
            角色、装备与怪物图鉴
          </h1>
          <p className="mt-1 text-sm text-[#586B60] tabular-nums">
            Lv.{rpg.level} {job.name} · 综合战力 {derived.combatPower} · 全身星力 ★{derived.totalStars} · 图鉴 {bestiaryTotals.collectedCards} 张
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm font-semibold tabular-nums">
          <span className="flex items-center gap-1.5 text-[#9A6512]">
            <Coins className="h-4 w-4" />
            <span>{progress.coins} 枫币</span>
          </span>
          <span className="text-[#586B60]">·</span>
          <span className="text-[#1F8A5B]">星力卷 ×{rpg.consumables.starScroll}</span>
          <span className="text-[#586B60]">·</span>
          <span className="text-[#733587]">潜能魔方 ×{rpg.consumables.potentialCube}</span>
          <span className="text-[#586B60]">·</span>
          <span className="text-[#4A579E]">
            AP {rpg.apAvailable} / SP {rpg.spAvailable}
          </span>
        </div>
      </div>

      {toast && (
        <div
          className={`mb-5 flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold ${
            toast.type === 'ok'
              ? 'border border-[#1F8A5B] bg-[#E8F8EE] text-[#176442]'
              : 'border border-[#C94A38] bg-[#FCEAE7] text-[#9A2F20]'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs underline opacity-80 hover:opacity-100"
          >
            关闭
          </button>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[330px_1fr]">
        {/* Left Live Paper-Doll Showcase */}
        <aside className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
          <div className="flex flex-col items-center text-center">
            <div className="flex w-full items-center justify-between text-xs font-medium text-[#586B60] tabular-nums">
              <span style={{ color: job.accentColor }} className="font-bold">
                {job.title}
              </span>
              <span>战力 {derived.combatPower}</span>
            </div>

            <div className="my-3 flex items-end justify-center gap-2">
              <HeroPaperDoll
                rpg={rpg}
                size={154}
                previewOverride={
                  activeTab === 'atelier' && Object.keys(atelierPreview).length > 0
                    ? atelierPreview
                    : undefined
                }
              />
              <PetAvatar pet={activePet} size={54} className="animate-float-slow mb-2" />
            </div>

            <h2 className="font-display text-xl font-bold text-[#1D2E25]">
              Lv.{rpg.level} {job.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#586B60]">
              {AVATAR_GENDER_META[rpg.avatarGender ?? 'female'].label} ·{' '}
              {getAvatarBaseStyleById(rpg.avatarBaseStyle).name} · {activePet.name} 随行
            </p>
            {activeTab !== 'atelier' && (
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setActiveTab('atelier');
                }}
                className="mt-2 text-xs font-bold text-[#C85A7C] hover:underline"
              >
                切换性别 / 基础形象与穿搭 →
              </button>
            )}

            {/* EXP Progress Bar */}
            <div className="mt-4 w-full">
              <div className="mb-1 flex items-center justify-between text-xs text-[#586B60] tabular-nums">
                <span>经验值 EXP</span>
                <span>
                  {isMaxLevel ? 'MAX (Lv.50)' : `${rpg.exp} / ${expNeed} (${expPct}%)`}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#E8EFE7]">
                <div
                  className="h-full bg-[#D98218] transition-all duration-300"
                  style={{ width: `${expPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 4 Equipped Slots Summary */}
          <div className="mt-5 border-t border-[#ECF1EB] pt-4">
            <p className="mb-2.5 text-xs font-semibold text-[#586B60]">当前穿戴（纸娃娃实时同步）</p>
            <div className="grid grid-cols-2 gap-2">
              {(['weapon', 'hat', 'outfit', 'cape'] as EquipSlot[]).map((slot) => {
                const uid = rpg.equipped[slot];
                const owned = rpg.inventory.find((i) => i.uid === uid);
                const tpl = owned ? getEquipmentTemplate(owned.templateId) : null;
                const rarity = tpl ? RARITY_META[tpl.rarity] : null;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      if (owned) setSelectedForgeUid(owned.uid);
                      setActiveTab('equip');
                    }}
                    className="rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] px-3 py-2 text-left transition-colors hover:border-[#1F8A5B]"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#586B60] tabular-nums">
                      <span>{SLOT_LABELS[slot]}</span>
                      {owned && owned.stars > 0 && (
                        <span className="font-bold text-[#D98218]">★{owned.stars}</span>
                      )}
                    </div>
                    <p
                      className="mt-0.5 truncate text-xs font-bold"
                      style={{ color: rarity?.textColor ?? '#7B8E82' }}
                    >
                      {tpl ? tpl.name : '未穿戴'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Derived Combat & Learning Multipliers */}
          <div className="mt-5 border-t border-[#ECF1EB] pt-4">
            <p className="mb-2 text-xs font-semibold text-[#586B60]">综合面板加成</p>
            <dl className="grid grid-cols-2 gap-y-2 text-xs tabular-nums">
              <dt className="text-[#586B60]">最大生命</dt>
              <dd className="text-right font-bold text-[#1D2E25]">{derived.maxHp} HP</dd>
              <dt className="text-[#586B60]">最大魔力</dt>
              <dd className="text-right font-bold text-[#1D2E25]">{derived.maxMp} MP</dd>
              <dt className="text-[#586B60]">基础攻击</dt>
              <dd className="text-right font-bold text-[#1D2E25]">{derived.attackPower}</dd>
              <dt className="text-[#586B60]">暴击概率</dt>
              <dd className="text-right font-bold text-[#1D2E25]">
                {Math.round(derived.critRate * 100)}%
              </dd>
              <dt className="text-[#586B60]">经验倍率</dt>
              <dd className="text-right font-bold text-[#1F8A5B]">
                ×{derived.expMultiplier.toFixed(2)}
              </dd>
              <dt className="text-[#586B60]">枫币倍率</dt>
              <dd className="text-right font-bold text-[#9A6512]">
                ×{derived.coinMultiplier.toFixed(2)}
              </dd>
              {derived.mistakeGuardChance > 0 && (
                <>
                  <dt className="text-[#586B60]">答错免伤</dt>
                  <dd className="text-right font-bold text-[#733587]">
                    {Math.round(derived.mistakeGuardChance * 100)}%
                  </dd>
                </>
              )}
              {triggeredSets.length > 0 && (
                <>
                  <dt className="text-[#586B60]">激活套装</dt>
                  <dd className="text-right font-bold text-[#1F8A5B]">
                    {triggeredSets.map((s) => `${s.name}(${s.equippedCount}件)`).join(' · ')}
                  </dd>
                </>
              )}
              {(() => {
                const thp = computeTreehousePassives(rpg.treehouse);
                if (thp.cozyScore <= 0) return null;
                return (
                  <>
                    <dt className="text-[#586B60]">树屋温馨加成</dt>
                    <dd className="text-right font-bold text-[#C97B24]">
                      温馨{thp.cozyScore} · EXP+{thp.expPct}% · 币+{thp.coinPct}%
                      {thp.allStat > 0 ? ` · 全+${thp.allStat}` : ''}
                    </dd>
                  </>
                );
              })()}
            </dl>
          </div>
        </aside>

        {/* Right Tabbed Workspace */}
        <section>
          {/* Segmented Navigation Bar */}
          <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl bg-[#E4ECE2] p-1.5">
            {[
              {
                id: 'stats' as const,
                label:
                  canAnyAdvance
                    ? '属性与转职（可转职!）'
                    : rpg.apAvailable > 0 || rpg.spAvailable > 0
                    ? `属性与转职 (${rpg.apAvailable + rpg.spAvailable})`
                    : '属性与转职',
                icon: Swords,
              },
              { id: 'equip' as const, label: `装备与洗练 (${rpg.inventory.length})`, icon: Hammer },
              {
                id: 'atelier' as const,
                label: '形象与穿搭',
                icon: Sparkles,
              },
              {
                id: 'bestiary' as const,
                label: `怪物图鉴 (${bestiaryTotals.collectedCards})`,
                icon: BookMarked,
              },
              { id: 'shop' as const, label: '冒险商店', icon: ShoppingBag },
              { id: 'pets' as const, label: `灵伴 (${progress.unlockedPets.length}/6)`, icon: Award },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setActiveTab(id);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === id
                    ? 'bg-white text-[#1D2E25] shadow-xs'
                    : 'text-[#586B60] hover:text-[#1D2E25]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* ── Tab 1: Stats, Job Advancement & Skill Tree ── */}
          {activeTab === 'stats' && (
            <div className="space-y-5">
              {/* Job Advancement Banner */}
              <div className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#586B60]">
                      职业转职路线 · Lv.3 一转四大职业 · Lv.8 二转高阶 · Lv.15 三转巅峰觉醒
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold text-[#1D2E25]">
                      当前职业：{job.name}（{job.title}）
                    </h2>
                  </div>
                  {job.tier === 0 && rpg.level < 3 && (
                    <span className="text-xs font-semibold text-[#9A6512] tabular-nums">
                      距离一转还差 {3 - rpg.level} 级
                    </span>
                  )}
                  {job.tier === 1 && rpg.level < 8 && (
                    <span className="text-xs font-semibold text-[#9A6512] tabular-nums">
                      距离二转觉醒还差 {8 - rpg.level} 级
                    </span>
                  )}
                  {job.tier === 2 && tier3JobId && rpg.level < 15 && (
                    <span className="text-xs font-semibold text-[#733587] tabular-nums">
                      距离三转巅峰觉醒还差 {15 - rpg.level} 级
                    </span>
                  )}
                  {job.tier === 3 && (
                    <span className="text-xs font-bold text-[#9A6512]">
                      已达成三转巅峰觉醒
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-[#586B60]">{job.desc}</p>

                {/* Tier 1 Choice Grid (when Beginner) */}
                {job.tier === 0 && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {TIER1_JOB_IDS.map((jid) => {
                      const cand = JOBS[jid];
                      return (
                        <div
                          key={jid}
                          className="flex flex-col justify-between rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <h3
                                className="font-display text-base font-bold"
                                style={{ color: cand.accentColor }}
                              >
                                {cand.name}
                              </h3>
                              <span className="text-xs text-[#586B60]">
                                主属性 {cand.primaryStat.toUpperCase()}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#586B60]">
                              {cand.desc}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!canAdvanceTier1}
                            onClick={() => {
                              audioEngine.playLevelUp();
                              onAdvanceJob(jid);
                              showToast('ok', `恭喜完成一转，觉醒成为「${cand.name}」！获得 2 点 SP`);
                            }}
                            className="mt-3 w-full rounded-lg bg-[#1F8A5B] py-2 text-xs font-semibold text-white transition-colors hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#C6D3C5]"
                          >
                            {canAdvanceTier1 ? `转职成为 ${cand.name}` : '需达到 Lv.3 解锁'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Tier 2 Awakening Card */}
                {job.tier === 1 && tier2JobId && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] p-4">
                    <div>
                      <p className="text-xs font-semibold text-[#9A6512]">二转高阶觉醒目标</p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#1D2E25]">
                        {JOBS[tier2JobId].name} · {JOBS[tier2JobId].title}
                      </h3>
                      <p className="mt-1 text-xs text-[#586B60]">{JOBS[tier2JobId].desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAdvanceTier2}
                      onClick={() => {
                        audioEngine.playLevelUp();
                        onAdvanceJob(tier2JobId);
                        showToast('ok', `荣耀二转达成！你已晋升为「${JOBS[tier2JobId].name}」！`);
                      }}
                      className="rounded-xl bg-[#D98218] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#BD6E10] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                    >
                      {canAdvanceTier2 ? '立即二转觉醒' : '需达到 Lv.8'}
                    </button>
                  </div>
                )}

                {/* Tier 3 Pinnacle Awakening Card */}
                {job.tier === 2 && tier3JobId && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#CFA8DF] bg-[#F6EEF9] p-4">
                    <div>
                      <p className="text-xs font-semibold text-[#733587]">三转巅峰觉醒目标（Lv.15）</p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#1D2E25]">
                        {JOBS[tier3JobId].name} · {JOBS[tier3JobId].title}
                      </h3>
                      <p className="mt-1 text-xs text-[#586B60]">{JOBS[tier3JobId].desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAdvanceTier3}
                      onClick={() => {
                        audioEngine.playLevelUp();
                        onAdvanceJob(tier3JobId);
                        showToast(
                          'ok',
                          `三转巅峰觉醒完成！你已晋升为「${JOBS[tier3JobId].name}」，获得 3 点 SP 与大量全属性增幅！`
                        );
                      }}
                      className="rounded-xl bg-[#733587] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#5B266D] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                    >
                      {canAdvanceTier3 ? '立即三转觉醒' : '需达到 Lv.15'}
                    </button>
                  </div>
                )}
              </div>

              {/* 4-Stat AP Allocation */}
              <div className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#1D2E25]">
                      经典四维属性加点（可用 AP：{rpg.apAvailable}）
                    </h2>
                    <p className="mt-0.5 text-xs text-[#586B60]">
                      每升 1 级获得 5 点 AP，属性点将直接强化横版战斗手感、掉宝与学习收益。
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={rpg.apAvailable <= 0}
                      onClick={() => {
                        audioEngine.playCorrect();
                        onAutoAllocateStats();
                        showToast('ok', `已按「${job.name}」推荐方案自动分配全部 AP！`);
                      }}
                      className="rounded-lg bg-[#1F8A5B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#176F48] disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                    >
                      一键推荐加点
                    </button>
                    <button
                      type="button"
                      disabled={rpg.consumables.resetScroll <= 0 || spentAp === 0}
                      onClick={() => {
                        if (spentAp === 0) {
                          showToast('err', '当前暂无已分配的 AP，无需使用洗点卷轴。');
                          return;
                        }
                        audioEngine.playClick();
                        onResetStats();
                        showToast('ok', `已使用星光洗点卷轴，返还 ${spentAp} 点 AP！`);
                      }}
                      className="flex items-center gap-1 rounded-lg border border-[#D7E2D6] bg-white px-3 py-2 text-xs font-medium text-[#1D2E25] hover:bg-[#F3F7F2] disabled:opacity-45 whitespace-nowrap shrink-0 tabular-nums"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>洗点（剩 {rpg.consumables.resetScroll}）</span>
                    </button>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-[#ECF1EB]">
                  {STAT_META.map((st) => {
                    const baseVal = rpg.baseStats[st.key];
                    const totalVal = derived[st.key];
                    const bonusVal = totalVal - baseVal;
                    const isPrimary = job.primaryStat === st.key;
                    return (
                      <div
                        key={st.key}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold" style={{ color: st.color }}>
                              {st.name}
                            </span>
                            {isPrimary && (
                              <span className="text-xs font-semibold text-[#1F8A5B]">· 职业主属性</span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[#586B60]">{st.effect}</p>
                        </div>

                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="text-sm font-bold text-[#1D2E25]">
                            {totalVal}
                            {bonusVal > 0 && (
                              <span className="ml-1 text-xs font-medium text-[#1F8A5B]">
                                ({baseVal}+{bonusVal})
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            disabled={rpg.apAvailable < 1}
                            onClick={() => {
                              audioEngine.playClick();
                              onAllocateStat(st.key, 1);
                            }}
                            className="flex h-9 items-center gap-0.5 rounded-lg border border-[#D7E2D6] bg-[#F8FAF7] px-3 text-xs font-bold text-[#1D2E25] hover:border-[#1F8A5B] hover:bg-[#EDF7E8] disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>1</span>
                          </button>
                          {rpg.apAvailable >= 5 && (
                            <button
                              type="button"
                              onClick={() => {
                                audioEngine.playClick();
                                onAllocateStat(st.key, 5);
                              }}
                              className="flex h-9 items-center rounded-lg border border-[#D7E2D6] bg-[#F8FAF7] px-2.5 text-xs font-bold text-[#1F8A5B] hover:border-[#1F8A5B]"
                            >
                              +5
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SP Skill Tree + Class Mobility */}
              <div className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#1D2E25]">
                    职业技能树与专属位移（可用 SP：{rpg.spAvailable}）
                  </h2>
                  <span className="text-xs text-[#586B60]">
                    战斗中按 K / L 施放主动技 · Shift / U 施放位移技
                  </span>
                </div>

                {/* Class Mobility Signature Skill Strip */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE5DA] bg-[#F5F9F5] px-4 py-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Wind className="h-4 w-4" style={{ color: mobilityDef.color }} />
                      <span
                        className="font-display text-sm font-bold"
                        style={{ color: mobilityDef.color }}
                      >
                        专属位移 · {mobilityDef.name}
                      </span>
                      <span className="text-[#586B60] tabular-nums">
                        [{mobilityDef.hotkey} / U] · 冷却 {mobilityDef.cooldownSec} 秒 · 城镇/野外/Boss/跳跳乐通用
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4D5F53]">{mobilityDef.desc}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#1F8A5B]">职业自带</span>
                </div>

                <div className="mt-4 divide-y divide-[#ECF1EB]">
                  {job.skillIds.map((sid) => {
                    const sk = SKILLS[sid];
                    if (!sk) return null;
                    const lv = rpg.skillLevels[sid] ?? 1;
                    const isMax = lv >= sk.maxLevel;
                    return (
                      <div
                        key={sid}
                        className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                      >
                        <div className="max-w-lg">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className="font-display text-base font-bold"
                              style={{ color: sk.color }}
                            >
                              {sk.name}
                            </span>
                            <span className="text-[#586B60] tabular-nums">
                              Lv.{lv}/{sk.maxLevel} ·{' '}
                              {sk.hotkey ? `主动技 [${sk.hotkey}] · 耗蓝 ${sk.mpCost}` : '常驻被动'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#586B60]">{sk.shortDesc}</p>
                          <p className="mt-0.5 text-xs font-medium text-[#1F8A5B]">{sk.effectFormula}</p>
                        </div>

                        <button
                          type="button"
                          disabled={isMax || rpg.spAvailable <= 0}
                          onClick={() => {
                            audioEngine.playCorrect();
                            onUpgradeSkill(sid);
                            showToast('ok', `「${sk.name}」已提升至 Lv.${lv + 1}！`);
                          }}
                          className="rounded-xl bg-[#1F8A5B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                        >
                          {isMax ? '已满级' : '升级 (-1 SP)'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── Tab 2: Equipment Bag, Set Synergies, Star Force & Miracle Cube ── */}
          {activeTab === 'equip' && (
            <div className="space-y-5">
              {/* Equipment Set Synergies Banner */}
              <div className="rounded-2xl border border-[#D7E2D6] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#1F8A5B]" />
                    <h2 className="font-display text-base font-bold text-[#1D2E25]">
                      装备套装羁绊（穿戴同系列 2 件 / 4 件自动激活）
                    </h2>
                  </div>
                  <span className="text-xs text-[#586B60] tabular-nums">
                    当前激活 {triggeredSets.length} 套羁绊
                  </span>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {Object.values(EQUIPMENT_SETS).map((setDef) => {
                    const active = derived.activeSets.find((a) => a.setId === setDef.id);
                    const count = active?.equippedCount ?? 0;
                    const twoActive = count >= 2;
                    const fourActive = count >= 4;
                    return (
                      <div
                        key={setDef.id}
                        className={`rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                          twoActive
                            ? 'border-[#1F8A5B] bg-[#F2FBF5]'
                            : 'border-[#E2EAE1] bg-[#F8FAF7]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-display text-sm font-bold"
                            style={{ color: setDef.accentColor }}
                          >
                            {setDef.name}
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              twoActive ? 'text-[#1F8A5B]' : 'text-[#586B60]'
                            }`}
                          >
                            {count}/4 件
                          </span>
                        </div>
                        <div className="mt-1.5 space-y-1 text-[11px] leading-snug">
                          <p className={twoActive ? 'font-semibold text-[#176442]' : 'text-[#6A7C71]'}>
                            [2件] {setDef.bonuses[0]?.label}
                          </p>
                          <p className={fourActive ? 'font-semibold text-[#176442]' : 'text-[#6A7C71]'}>
                            [4件] {setDef.bonuses[1]?.label}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Star Force + Miracle Cube Forge Panel */}
              {forgeItem && (() => {
                const tpl = getEquipmentTemplate(forgeItem.templateId);
                const rarity = RARITY_META[tpl.rarity];
                const setDef = tpl.setId ? EQUIPMENT_SETS[tpl.setId] : null;
                const eff = getEquipmentEffectiveStats(forgeItem);
                const meta = getStarForceMeta(forgeItem, derived.starForceLuckBonus);
                const isMax = forgeItem.stars >= MAX_STARS;
                const canCube = rpg.consumables.potentialCube > 0 && progress.coins >= 25;
                return (
                  <div className="rounded-2xl border border-[#E6C58E] bg-[#FDF6E7] p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-[#9A6512]">
                          星力强化与潜能工坊 · ★1–★5 必成 · ★6–★10 绝不碎装且带保底
                        </p>
                        <h2 className="mt-1 font-display text-xl font-bold text-[#1D2E25]">
                          {tpl.name}{' '}
                          <span className="text-base text-[#D98218] tabular-nums">
                            ★{forgeItem.stars}
                          </span>
                        </h2>
                        <p className="mt-1 text-xs text-[#586B60] tabular-nums">
                          {rarity.label} · {SLOT_LABELS[tpl.slot]}
                          {setDef ? ` · ${setDef.name}` : ''} · 攻 +{eff.bonusAtk} / 血 +{eff.bonusHp} / STR+{eff.stats.str} INT+{eff.stats.int} DEX+{eff.stats.dex} LUK+{eff.stats.luk}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isMax}
                        onClick={() => {
                          const res = onStarForce(forgeItem.uid);
                          if (!res.ok) {
                            audioEngine.playWrong();
                            showToast('err', res.reason ?? '无法强化');
                          } else if (res.succeeded) {
                            audioEngine.playStarForce(true);
                            showToast('ok', `星力共鸣成功！「${tpl.name}」晋升至 ★${res.newStars}！`);
                          } else {
                            audioEngine.playStarForce(false);
                            showToast(
                              'err',
                              `星辉轻微波动未升星（装备无损！保底进度 +1，满 2 次后下次必成）`
                            );
                          }
                        }}
                        className="flex items-center gap-1.5 rounded-xl bg-[#D98218] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#BD6E10] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>{isMax ? '已达满星 ★10' : `强化至 ★${meta.nextStar}`}</span>
                      </button>
                    </div>

                    {/* 10 Star Strip */}
                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
                      {Array.from({ length: MAX_STARS }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`h-5 w-5 ${
                            idx < forgeItem.stars
                              ? 'fill-[#D98218] text-[#D98218]'
                              : 'text-[#DFCBA2]'
                          }`}
                        />
                      ))}
                    </div>

                    {!isMax && (
                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-[#7E5A1E] tabular-nums">
                        <span>消耗：{meta.coinCost} 枫币 + {meta.scrollCost} 张星力卷轴</span>
                        <span>·</span>
                        <span>
                          成功率：{Math.round(meta.successRate * 100)}%
                          {meta.guaranteedByPity ? '（幸运保底必成!）' : ''}
                        </span>
                        {forgeItem.stars >= 5 && !meta.guaranteedByPity && (
                          <>
                            <span>·</span>
                            <span>当前保底计数：{forgeItem.pityCount}/2</span>
                          </>
                        )}
                      </div>
                    )}

                    {/* Miracle Cube Potential Lines Sub-panel */}
                    <div className="mt-5 border-t border-[#E8D5AE] pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#733587]">
                            <Dices className="h-4 w-4" />
                            <span>随机潜能词条 · 奇幻潜能魔方洗练</span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                            消耗：1 个奇幻潜能魔方（持有 {rpg.consumables.potentialCube}） + 25 枫币 · 装备品质越高潜能条数越多（1–3 条）
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={!canCube}
                          onClick={() => {
                            const res = onRerollPotential(forgeItem.uid);
                            if (!res.ok) {
                              audioEngine.playWrong();
                              showToast('err', res.reason ?? '洗练失败');
                            } else {
                              audioEngine.playCubeRoll();
                              const summary = (res.newPotentials ?? []).map((p) => p.label).join(' · ');
                              showToast('ok', `魔方洗练成功！获得新潜能：${summary}`);
                            }
                          }}
                          className="flex items-center gap-1.5 rounded-xl bg-[#733587] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#5B266D] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                        >
                          <Dices className="h-3.5 w-3.5" />
                          <span>使用潜能魔方洗练</span>
                        </button>
                      </div>

                      <div className="mt-3 grid gap-2 sm:grid-cols-3">
                        {(forgeItem.potentials ?? []).map((line, idx) => {
                          const pMeta = POTENTIAL_TIER_META[line.tier];
                          return (
                            <div
                              key={`${line.stat}_${idx}`}
                              className="flex items-center justify-between rounded-lg border border-[#E6D9C0] bg-white/90 px-3 py-2 text-xs tabular-nums"
                            >
                              <span className="font-bold text-[#1D2E25]">{line.label}</span>
                              <span className="font-semibold" style={{ color: pMeta.color }}>
                                {pMeta.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Bag Filter & Equipment Grid */}
              <div className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold text-[#1D2E25]">装备背包</h2>
                  <div className="flex items-center gap-1 rounded-lg bg-[#E4ECE2] p-1">
                    {(['all', 'weapon', 'hat', 'outfit', 'cape'] as const).map((sf) => (
                      <button
                        key={sf}
                        type="button"
                        onClick={() => setSlotFilter(sf)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                          slotFilter === sf
                            ? 'bg-white text-[#1D2E25] shadow-xs'
                            : 'text-[#586B60] hover:text-[#1D2E25]'
                        }`}
                      >
                        {sf === 'all' ? '全部' : SLOT_LABELS[sf]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredBag.map((item) => {
                    const tpl = getEquipmentTemplate(item.templateId);
                    const rarity = RARITY_META[tpl.rarity];
                    const setDef = tpl.setId ? EQUIPMENT_SETS[tpl.setId] : null;
                    const isEquipped = equippedUidSet.has(item.uid);
                    const isSelected = forgeItem?.uid === item.uid;
                    const eff = getEquipmentEffectiveStats(item);
                    return (
                      <article
                        key={item.uid}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                          isSelected
                            ? 'border-[#D98218] bg-[#FDF9F0]'
                            : isEquipped
                            ? 'border-[#1F8A5B] bg-[#F2FBF5]'
                            : 'border-[#DCE5DA] bg-white hover:border-[#A8BDA6]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                            <span style={{ color: rarity.textColor }} className="font-semibold">
                              {rarity.label} · {SLOT_LABELS[tpl.slot]}
                              {setDef ? ` · ${setDef.name}` : ''}
                            </span>
                            <span className="font-bold text-[#D98218]">
                              {item.stars > 0 ? `★${item.stars}` : '未强化'}
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-base font-bold text-[#1D2E25]">
                            {tpl.name}
                            {isEquipped && (
                              <span className="ml-2 text-xs font-semibold text-[#1F8A5B]">已穿戴</span>
                            )}
                          </h3>
                          <p className="mt-1 text-xs text-[#586B60]">{tpl.desc}</p>
                          <p className="mt-1.5 text-xs font-medium text-[#1D2E25] tabular-nums">
                            {eff.bonusAtk > 0 ? `攻 +${eff.bonusAtk} ` : ''}
                            {eff.bonusHp > 0 ? `血 +${eff.bonusHp} ` : ''}
                            {eff.stats.str > 0 ? `STR+${eff.stats.str} ` : ''}
                            {eff.stats.int > 0 ? `INT+${eff.stats.int} ` : ''}
                            {eff.stats.dex > 0 ? `DEX+${eff.stats.dex} ` : ''}
                            {eff.stats.luk > 0 ? `LUK+${eff.stats.luk}` : ''}
                          </p>
                          {item.potentials && item.potentials.length > 0 && (
                            <div className="mt-2 space-y-0.5 border-t border-[#ECF1EB] pt-1.5 text-[11px] tabular-nums">
                              {item.potentials.map((p, idx) => (
                                <p key={`${p.stat}_${idx}`} style={{ color: POTENTIAL_TIER_META[p.tier].color }} className="font-semibold">
                                  潜能：{p.label}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-3 flex items-center gap-2 border-t border-[#ECF1EB] pt-3">
                          {!isEquipped && (
                            <button
                              type="button"
                              onClick={() => {
                                audioEngine.playClick();
                                onEquipItem(item.uid);
                                showToast('ok', `已穿戴「${tpl.name}」，纸娃娃外观已更新！`);
                              }}
                              className="flex-1 rounded-lg bg-[#1F8A5B] py-1.5 text-xs font-semibold text-white hover:bg-[#176F48]"
                            >
                              穿戴
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              audioEngine.playClick();
                              setSelectedForgeUid(item.uid);
                            }}
                            className="flex-1 rounded-lg border border-[#E6C58E] bg-[#FDF6E7] py-1.5 text-xs font-semibold text-[#9A6512] hover:bg-[#FAEBCC]"
                          >
                            强化 / 洗潜能
                          </button>
                          {!isEquipped && (
                            <button
                              type="button"
                              aria-label="分解装备"
                              onClick={() => {
                                const bonusCoins = rarity.disassembleCoins + item.stars * 12;
                                const bonusScrolls =
                                  rarity.disassembleScrolls + Math.floor(item.stars / 2);
                                audioEngine.playCoin();
                                onDisassembleItem(item.uid);
                                showToast(
                                  'ok',
                                  `已分解「${tpl.name}」，获得 ${bonusCoins} 枫币${
                                    bonusScrolls > 0 ? ` + ${bonusScrolls} 张星力卷轴` : ''
                                  }`
                                );
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE5DA] text-[#586B60] hover:border-[#C94A38] hover:text-[#C94A38]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── Tab 3: Monster Bestiary & Card Collection ── */}
          {activeTab === 'bestiary' && (
            <div className="space-y-5">
              {/* Account-Wide Bestiary Passive Summary */}
              <div className="rounded-2xl border border-[#C6DFD2] bg-[#F2FBF5] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#1D2E25]">
                      冒险怪物图鉴 · 永久账号加成
                    </h2>
                    <p className="mt-0.5 text-xs text-[#4D5F53]">
                      击败野外词怪、黄金精英、词库宝箱怪与 7 大世界 Boss 均有几率掉落怪物图鉴卡，集齐 1 / 3 / 5 张永久激活属性！
                    </p>
                  </div>
                  <div className="text-right text-xs font-bold text-[#1F8A5B] tabular-nums">
                    已收集 {bestiaryTotals.collectedCards} 张卡片 · 激活 {bestiaryTotals.unlockedTiers} 项永久被动
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[#D3E8DC] pt-3 text-xs font-semibold text-[#1D2E25] tabular-nums">
                  <span>攻击 +{derived.bestiaryBonus.atk}</span>
                  <span>生命 +{derived.bestiaryBonus.hp}</span>
                  <span>STR +{derived.bestiaryBonus.str}</span>
                  <span>INT +{derived.bestiaryBonus.int}</span>
                  <span>DEX +{derived.bestiaryBonus.dex}</span>
                  <span>LUK +{derived.bestiaryBonus.luk}</span>
                  <span className="text-[#1F8A5B]">EXP +{derived.bestiaryBonus.expPct}%</span>
                  <span className="text-[#9A6512]">枫币 +{derived.bestiaryBonus.coinPct}%</span>
                  <span className="text-[#733587]">掉宝 +{derived.bestiaryBonus.dropPct}%</span>
                </div>
              </div>

              {/* Filter + Species Cards Grid */}
              <div className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-[#1D2E25]">
                    图鉴名录（共 {BESTIARY_SPECIES.length} 种）
                  </h3>
                  <div className="flex items-center gap-1 rounded-lg bg-[#E4ECE2] p-1">
                    {[
                      { id: 'all' as const, label: '全部' },
                      { id: 'field' as const, label: '野外词怪' },
                      { id: 'elite' as const, label: '精英宝箱' },
                      { id: 'boss' as const, label: '世界 Boss' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setBestiaryFilter(f.id)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                          bestiaryFilter === f.id
                            ? 'bg-white text-[#1D2E25] shadow-xs'
                            : 'text-[#586B60] hover:text-[#1D2E25]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  {filteredBestiary.map((sp) => {
                    const entry = rpg.bestiary[sp.id] ?? { kills: 0, cards: 0 };
                    const cards = entry.cards;
                    const unlocked = cards > 0 || entry.kills > 0;
                    const kindLabel =
                      sp.kind === 'boss'
                        ? '世界 Boss'
                        : sp.kind === 'elite'
                        ? '稀有精英'
                        : '野外词怪';
                    return (
                      <article
                        key={sp.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          cards >= 5
                            ? 'border-[#D98218] bg-[#FDF9F0]'
                            : cards > 0
                            ? 'border-[#1F8A5B] bg-[#F8FCF9]'
                            : 'border-[#DCE5DA] bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <BestiaryMonsterEmblem species={sp} unlocked={unlocked} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                              <span
                                className="font-semibold"
                                style={{ color: unlocked ? sp.accentColor : '#6A7C71' }}
                              >
                                {kindLabel} · {sp.continentHint}
                              </span>
                              <span className="font-bold text-[#1D2E25]">
                                卡片 {Math.min(5, cards)}/5
                              </span>
                            </div>
                            <h4 className="mt-0.5 font-display text-base font-bold text-[#1D2E25]">
                              {sp.name}
                            </h4>
                            <p className="mt-0.5 text-xs leading-relaxed text-[#586B60]">{sp.desc}</p>
                            {entry.kills > 0 && (
                              <p className="mt-1 text-[11px] text-[#586B60] tabular-nums">
                                累计击败：{entry.kills} 次 · 累计集卡：{cards} 张
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[#ECF1EB] pt-2.5 text-[11px] tabular-nums">
                          {sp.tiers.map((tier) => {
                            const reached = cards >= tier.cards;
                            return (
                              <div
                                key={tier.cards}
                                className={`rounded-lg border px-2 py-1.5 text-center ${
                                  reached
                                    ? 'border-[#1F8A5B] bg-[#E8F8EE] font-semibold text-[#176442]'
                                    : 'border-[#E2EAE1] bg-[#F8FAF7] text-[#6A7C71]'
                                }`}
                              >
                                <div>{tier.cards}张</div>
                                <div className="mt-0.5 truncate">{tier.label}</div>
                              </div>
                            );
                          })}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── Tab 4: Adventure Shop ── */}
          {activeTab === 'shop' && (
            <div className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1D2E25]">浮岛冒险补给商店</h2>
                  <p className="mt-0.5 text-xs text-[#586B60]">
                    补给药水、星力卷轴、潜能魔方与经典套装装备均可使用闯关赚取的枫币直接兑换。
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#9A6512] tabular-nums">
                  红药 ×{rpg.consumables.hpPotion} · 蓝药 ×{rpg.consumables.mpPotion} · 护盾 ×
                  {rpg.consumables.shieldScroll} · 魔方 ×{rpg.consumables.potentialCube} · 双倍糖 ×
                  {rpg.consumables.expCharm}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {SHOP_ITEMS.map((item) => {
                  const canAfford = progress.coins >= item.price;
                  const ownedCount =
                    item.kind === 'consumable' && item.consumableKey
                      ? rpg.consumables[item.consumableKey]
                      : null;
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold" style={{ color: item.accentColor }}>
                            {item.kind === 'consumable' ? '消耗品补给' : '精品装备'}
                          </span>
                          {ownedCount !== null && (
                            <span className="text-[#586B60] tabular-nums">背包持有 ×{ownedCount}</span>
                          )}
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-[#1D2E25]">
                          {item.name}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#586B60]">{item.desc}</p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#E6ECE5] pt-3 tabular-nums">
                        <span className="flex items-center gap-1 text-sm font-bold text-[#9A6512]">
                          <Coins className="h-4 w-4" />
                          <span>{item.price}</span>
                        </span>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            const res = onBuyShopItem(item);
                            if (res.ok) {
                              audioEngine.playCoin();
                              showToast('ok', res.msg);
                            } else {
                              audioEngine.playWrong();
                              showToast('err', res.msg);
                            }
                          }}
                          className="rounded-lg bg-[#1F8A5B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#C6D3C5]"
                        >
                          {canAfford ? '兑换' : '枫币不足'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Tab 4: Companion Pets (Auto-Loot + Passive Buffs) ── */}
          {activeTab === 'pets' && (
            <div className="rounded-2xl border border-[#D7E2D6] bg-white p-6">
              <div className="mb-4">
                <h2 className="font-display text-lg font-bold text-[#1D2E25]">
                  浮岛灵伴伙伴（出战自动帮你拾取满地掉宝！）
                </h2>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  所有灵伴均自带横版地图自动拾取技能，并提供不同的生命、枫币或护盾提示加成。
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {COMPANION_PETS.map((pet) => {
                  const unlocked = progress.unlockedPets.includes(pet.id);
                  const active = progress.activePetId === pet.id;
                  const canAfford = progress.coins >= pet.unlockCoins;
                  return (
                    <article
                      key={pet.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 ${
                        active
                          ? 'border-[#1F8A5B] bg-[#F2FBF5]'
                          : 'border-[#DCE5DA] bg-white'
                      }`}
                    >
                      <div className="flex flex-col items-center text-center">
                        <div
                          className="flex h-22 w-22 items-center justify-center rounded-full"
                          style={{ backgroundColor: pet.secondaryColor }}
                        >
                          <PetAvatar pet={pet} size={74} />
                        </div>
                        <p className="mt-3 text-xs text-[#586B60]">
                          {pet.title} · {pet.bonusLabel}
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#1D2E25]">
                          {pet.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#586B60]">{pet.desc}</p>
                      </div>

                      <div className="mt-4 border-t border-[#ECF1EB] pt-3">
                        {active ? (
                          <div className="flex items-center justify-center gap-1 rounded-lg bg-[#D6F5E3] py-2 text-xs font-bold text-[#176442]">
                            <Check className="h-3.5 w-3.5" />
                            <span>当前出战中</span>
                          </div>
                        ) : unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              audioEngine.playClick();
                              onSelectPet(pet.id);
                              showToast('ok', `已切换「${pet.name}」随行出战！`);
                            }}
                            className="w-full rounded-lg bg-[#1F8A5B] py-2 text-xs font-semibold text-white hover:bg-[#176F48]"
                          >
                            切换出战
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              audioEngine.playVictory();
                              onUnlockPet(pet);
                              showToast('ok', `成功解锁新灵伴「${pet.name}」！`);
                            }}
                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-[#E6C58E] bg-[#FDF6E7] py-2 text-xs font-semibold text-[#9A6512] disabled:opacity-50 tabular-nums"
                          >
                            {canAfford ? <Coins className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                            <span>{pet.unlockCoins} 枫币解锁</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Tab: Character Style Creator, Wardrobe & Starlight Atelier ── */}
          {activeTab === 'atelier' && (
            <StarlightAtelierPanel
              rpg={rpg}
              coins={progress.coins}
              speechRate={progress.audioPrefs.speechRate}
              previewOverride={atelierPreview}
              onPreviewChange={setAtelierPreview}
              onSelectAvatarStyle={onSelectAvatarStyle}
              onChangeOutfitLookMode={onChangeOutfitLookMode}
              onToggleHideBattleHat={onToggleHideBattleHat}
              onEquipItem={onEquipItem}
              onCraftCosmetic={onCraftCosmetic}
              onEquipCosmetic={onEquipCosmetic}
              onChangeHairColor={onChangeHairColor}
              onOpenPartyQuest={onOpenPartyQuest}
            />
          )}
        </section>
      </div>
    </div>
  );
}
