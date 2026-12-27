import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Coffee,
  Compass,
  Lock,
  Play,
  ScrollText,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  Wand2,
} from 'lucide-react';
import type {
  CompanionPet,
  ContinentTheme,
  DerivedStats,
  PlayerProgress,
  UnitData,
} from '../types';
import { CONTINENTS } from '../data';
import {
  getEquipmentTemplate,
  getNpcByContinent,
  getTier2JobFor,
  getTier3JobFor,
  getWorldBossByContinent,
  JOBS,
  MAIN_QUESTS,
} from '../data/rpgData';
import { computeTreehousePassives, getQuestStatus } from '../utils/rpgEngine';
import { COSMETIC_ITEMS } from '../data/partyAtelierData';
import { HeroPaperDoll } from './HeroPaperDoll';

interface WorldMapViewProps {
  units: UnitData[];
  progress: PlayerProgress;
  derived: DerivedStats;
  activePet: CompanionPet;
  initialContinentId?: string;
  onToggleFreeExplore: () => void;
  onEnterIslandTown: (continent: ContinentTheme) => void;
  onEnterJumpQuest: (continent: ContinentTheme) => void;
  onOpenPreview: (unit: UnitData) => void;
  onStartMapleHunt: (unit: UnitData) => void;
  onStartBoss: (unit: UnitData) => void;
  onStartWorldBoss: (continent: ContinentTheme) => void;
  onStartPartyQuest: () => void;
  onOpenAtelier: () => void;
  onOpenTreehouse: () => void;
  onOpenCharacter: () => void;
  onOpenQuests: () => void;
}

export function WorldMapView({
  units,
  progress,
  derived,
  activePet,
  initialContinentId,
  onToggleFreeExplore,
  onEnterIslandTown,
  onEnterJumpQuest,
  onOpenPreview,
  onStartMapleHunt,
  onStartBoss,
  onStartWorldBoss,
  onStartPartyQuest,
  onOpenAtelier,
  onOpenTreehouse,
  onOpenCharacter,
  onOpenQuests,
}: WorldMapViewProps) {
  const totalStars = useMemo(
    () => units.reduce((sum, u) => sum + (progress.unitStars[u.id] ?? 0), 0),
    [progress.unitStars, units]
  );
  const [selectedContinentId, setSelectedContinentId] = useState<string>(
    initialContinentId && CONTINENTS.some((c) => c.id === initialContinentId)
      ? initialContinentId
      : CONTINENTS[0].id
  );

  const selectedContinent: ContinentTheme =
    CONTINENTS.find((c) => c.id === selectedContinentId) ?? CONTINENTS[0];

  const continentUnits = useMemo(
    () => units.filter((u) => u.continentId === selectedContinent.id),
    [units, selectedContinent.id]
  );

  const isContinentUnlocked = (c: ContinentTheme) =>
    progress.freeExploreMode || totalStars >= c.requiredStars;

  const selectedUnlocked = isContinentUnlocked(selectedContinent);
  const pathPoints = CONTINENTS.map((c) => `${c.mapX * 10},${c.mapY * 4.4}`).join(' ');

  const rpg = progress.rpg;
  const currentJob = JOBS[rpg.jobId] ?? JOBS.beginner;
  const canTier1 = currentJob.tier === 0 && rpg.level >= 3;
  const canTier2 =
    currentJob.tier === 1 && rpg.level >= 8 && Boolean(getTier2JobFor(rpg.jobId));
  const canTier3 =
    currentJob.tier === 2 && rpg.level >= 15 && Boolean(getTier3JobFor(rpg.jobId));
  const canAnyAdvance = canTier1 || canTier2 || canTier3;
  const hasCharNotice = canAnyAdvance || rpg.apAvailable > 0 || rpg.spAvailable > 0;

  const npc = getNpcByContinent(selectedContinent.id);
  const continentQuests = useMemo(
    () => MAIN_QUESTS.filter((q) => q.continentId === selectedContinent.id),
    [selectedContinent.id]
  );
  const npcHasClaimable = continentQuests.some((q) => getQuestStatus(rpg, q) === 'claimable');
  const npcHasAvailable = continentQuests.some((q) => getQuestStatus(rpg, q) === 'available');
  const npcActiveCount = continentQuests.filter((q) => getQuestStatus(rpg, q) === 'active').length;

  const worldBoss = getWorldBossByContinent(selectedContinent.id);
  const bossDropTpl = getEquipmentTemplate(worldBoss.guaranteedEquipTemplateId);
  const bossClearCount = rpg.bossCleared[selectedContinent.id] ?? 0;
  const treehousePassives = useMemo(
    () => computeTreehousePassives(rpg.treehouse),
    [rpg.treehouse]
  );

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
      {/* Compact control strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1D2E25] sm:text-3xl">
            语境浮岛世界地图
          </h1>
          <p className="mt-1 text-sm text-[#586B60] tabular-nums">
            初中英语七至九年级 · 7 大主题浮岛 · {units.length} 个单元 · 当前收集 {totalStars} 颗星
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenCharacter}
            className="flex items-center gap-2.5 rounded-xl border border-[#D7E2D6] bg-white px-3 py-1.5 text-left transition-colors hover:border-[#1F8A5B] whitespace-nowrap shrink-0"
          >
            <HeroPaperDoll rpg={rpg} size={36} showMedal={false} />
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2E25] tabular-nums">
                <span>
                  Lv.{rpg.level} {currentJob.name}
                </span>
                {hasCharNotice && (
                  <span className="font-extrabold text-[#D98218]">
                    {canAnyAdvance ? '· 可转职' : '· 有点数'}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-[#586B60] tabular-nums">
                战力 {derived.combatPower} · 灵伴 {activePet.name}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 rounded-lg bg-[#E4ECE2] p-1">
            <button
              type="button"
              onClick={() => {
                if (progress.freeExploreMode) onToggleFreeExplore();
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !progress.freeExploreMode
                  ? 'bg-white text-[#1D2E25] shadow-xs'
                  : 'text-[#586B60] hover:text-[#1D2E25]'
              }`}
            >
              顺序解锁
            </button>
            <button
              type="button"
              onClick={() => {
                if (!progress.freeExploreMode) onToggleFreeExplore();
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                progress.freeExploreMode
                  ? 'bg-white text-[#1D2E25] shadow-xs'
                  : 'text-[#586B60] hover:text-[#1D2E25]'
              }`}
            >
              自由选关
            </button>
          </div>
        </div>
      </div>

      {/* Fantasy Archipelago Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-[#BCD9E2] bg-gradient-to-b from-[#CBE6EE] via-[#D8EEF2] to-[#BBDCE6] shadow-sm">
        <svg
          viewBox="0 0 1000 440"
          className="block h-[260px] w-full sm:h-[340px] lg:h-[390px]"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Decorative water ripples */}
          <path d="M40 90 Q80 82 120 90" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" fill="none" />
          <path d="M420 65 Q460 57 500 65" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" fill="none" />
          <path d="M820 355 Q870 347 920 355" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" fill="none" />
          <path d="M180 385 Q230 377 280 385" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" fill="none" />
          <path d="M610 385 Q650 377 690 385" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" fill="none" />

          {/* Dotted voyage trail */}
          <polyline
            points={pathPoints}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeDasharray="10 10"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.88"
          />

          {/* Soft floating clouds */}
          <g opacity="0.65" fill="#FFFFFF">
            <ellipse cx="115" cy="54" rx="34" ry="12" />
            <ellipse cx="132" cy="46" rx="22" ry="12" />
            <ellipse cx="660" cy="48" rx="38" ry="12" />
            <ellipse cx="682" cy="40" rx="20" ry="11" />
            <ellipse cx="910" cy="82" rx="32" ry="11" />
          </g>

          {/* Continent Islands */}
          {CONTINENTS.map((c) => {
            const cx = c.mapX * 10;
            const cy = c.mapY * 4.4;
            const unlocked = isContinentUnlocked(c);
            const active = c.id === selectedContinent.id;
            const cUnits = units.filter((u) => u.continentId === c.id);
            const cStars = cUnits.reduce((acc, u) => acc + (progress.unitStars[u.id] ?? 0), 0);
            const maxStars = cUnits.length * 3;
            const cQuests = MAIN_QUESTS.filter((q) => q.continentId === c.id);
            const hasQuestMark = cQuests.some(
              (q) => getQuestStatus(rpg, q) === 'claimable' || getQuestStatus(rpg, q) === 'available'
            );
            const isClaimable = cQuests.some((q) => getQuestStatus(rpg, q) === 'claimable');

            return (
              <g
                key={c.id}
                role="button"
                tabIndex={0}
                aria-label={`${c.name}（${c.gradeLabel}，${unlocked ? `已获 ${cStars}/${maxStars} 星` : `需 ${c.requiredStars} 星解锁`}）`}
                aria-pressed={active}
                onClick={() => setSelectedContinentId(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedContinentId(c.id);
                  }
                }}
                className="cursor-pointer outline-none transition-transform duration-200 focus-visible:opacity-90"
                style={{ transformOrigin: `${cx}px ${cy}px`, transform: active ? 'scale(1.06)' : 'scale(1)' }}
              >
                {/* Island underside */}
                <ellipse cx={cx} cy={cy + 14} rx={58} ry={24} fill={c.islandEdge} opacity={unlocked ? 0.95 : 0.45} />
                {/* Selection ring */}
                {active && (
                  <ellipse
                    cx={cx}
                    cy={cy + 4}
                    rx={66}
                    ry={33}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="4"
                  />
                )}
                {/* Island top */}
                <ellipse
                  cx={cx}
                  cy={cy + 2}
                  rx={56}
                  ry={24}
                  fill={c.islandColor}
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  opacity={unlocked ? 1 : 0.65}
                />
                {/* Tiny landmark */}
                {c.id === 'cloud-citadel' ? (
                  <path d={`M${cx - 12} ${cy - 2} L${cx} ${cy - 26} L${cx + 12} ${cy - 2} Z`} fill="#FFF6DC" stroke={c.accentColor} strokeWidth="2" />
                ) : c.id === 'ice-realm' ? (
                  <polygon points={`${cx - 14},${cy} ${cx - 2},${cy - 24} ${cx + 10},${cy}`} fill="#EAF8FC" stroke={c.accentColor} strokeWidth="2" />
                ) : c.id === 'golden-ruins' ? (
                  <rect x={cx - 11} y={cy - 18} width="22" height="16" rx="2" fill="#F8E7BE" stroke={c.accentColor} strokeWidth="2" />
                ) : (
                  <>
                    <circle cx={cx - 10} cy={cy - 10} r="10" fill={c.accentColor} opacity="0.22" />
                    <circle cx={cx} cy={cy - 15} r="11" fill="#FFFFFF" opacity="0.5" />
                  </>
                )}
                {/* MapleStory NPC ! / ? quest marker on map */}
                {hasQuestMark && (
                  <g transform={`translate(${cx + 38}, ${cy - 26})`}>
                    <circle
                      cx="0"
                      cy="0"
                      r="11"
                      fill={isClaimable ? '#1F8A5B' : '#F4C542'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill={isClaimable ? '#FFFFFF' : '#5E3B06'}
                      fontSize="13"
                      fontWeight="900"
                    >
                      {isClaimable ? '?' : '!'}
                    </text>
                  </g>
                )}
                {/* Continent label */}
                <text
                  x={cx}
                  y={cy + 10}
                  textAnchor="middle"
                  fill="#1D2E25"
                  fontSize="14"
                  fontWeight="700"
                >
                  {c.name}
                </text>
                {/* Grade & star sublabel */}
                <text
                  x={cx}
                  y={cy + 50}
                  textAnchor="middle"
                  fill="#1D2E25"
                  fontSize="11.5"
                  fontWeight="600"
                >
                  {unlocked ? `${c.gradeLabel} · ${cStars}/${maxStars}星` : `需 ${c.requiredStars} 星解锁`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Continent Unit Panel */}
      <section className="mt-6">
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E2D6] px-5 py-4"
          style={{ backgroundColor: selectedContinent.softBg }}
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#586B60]">
              <span>第 {selectedContinent.order} 大陆</span>
              <span aria-hidden="true">·</span>
              <span>{selectedContinent.gradeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{continentUnits.length} 个单元</span>
            </div>
            <h2
              className="mt-1 font-display text-xl font-bold sm:text-2xl"
              style={{ color: selectedContinent.accentColor }}
            >
              {selectedContinent.name}
            </h2>
            <p className="mt-0.5 text-sm text-[#4D5F53]">{selectedContinent.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-sm font-medium text-[#1D2E25]">
            {selectedUnlocked ? (
              <>
                <button
                  type="button"
                  onClick={() => onEnterIslandTown(selectedContinent)}
                  className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#176F48] whitespace-nowrap shrink-0"
                >
                  <Compass className="h-4 w-4" />
                  <span>进入岛屿城镇</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEnterJumpQuest(selectedContinent)}
                  className="flex items-center gap-1.5 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] px-3.5 py-2.5 text-xs font-bold text-[#9A6512] transition-colors hover:bg-[#FAEBCC] whitespace-nowrap shrink-0"
                >
                  <Trophy className="h-4 w-4" />
                  <span>忍耐跳跳乐</span>
                </button>
              </>
            ) : (
              <span className="flex items-center gap-1.5 text-sm font-medium text-[#8F6412]">
                <Lock className="h-4 w-4" />
                <span className="tabular-nums">
                  还差 {Math.max(0, selectedContinent.requiredStars - totalStars)} 颗星解锁
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Resident Island NPC + Continent World Boss Raid Strip */}
        <div className="mb-5 grid gap-4 md:grid-cols-2">
          {/* Resident NPC */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#D7E2D6] bg-white p-4">
            <div className="flex items-start gap-3.5">
              <div className="relative shrink-0">
                <svg viewBox="0 0 56 56" className="h-12 w-12">
                  <circle cx="28" cy="30" r="22" fill={npc.avatarColor} opacity="0.16" />
                  <circle cx="28" cy="34" r="14" fill="#FDE4C8" stroke="#1D2E25" strokeWidth="1.8" />
                  <path d="M12 27 Q28 10 44 27 Z" fill={npc.hatColor} stroke="#1D2E25" strokeWidth="1.8" />
                  <circle cx="23" cy="34" r="2" fill="#1D2E25" />
                  <circle cx="33" cy="34" r="2" fill="#1D2E25" />
                  <path d="M25 40 Q28 43 31 40" stroke="#1D2E25" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                </svg>
                {(npcHasClaimable || npcHasAvailable) && (
                  <span
                    className={`absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-xs font-black shadow-xs ${
                      npcHasClaimable
                        ? 'bg-[#1F8A5B] text-white'
                        : 'bg-[#F4C542] text-[#5E3B06]'
                    }`}
                  >
                    {npcHasClaimable ? '?' : '!'}
                  </span>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="font-display text-sm font-bold text-[#1D2E25]">{npc.name}</h3>
                  <span className="text-xs text-[#586B60]">{npc.role}</span>
                  {npcHasClaimable ? (
                    <span className="text-xs font-bold text-[#1F8A5B]">· 任务可领奖</span>
                  ) : npcHasAvailable ? (
                    <span className="text-xs font-bold text-[#B06C14]">· 有新委托</span>
                  ) : npcActiveCount > 0 ? (
                    <span className="text-xs text-[#586B60]">· 进行中 {npcActiveCount} 项</span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#586B60]">{npc.greeting}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenQuests}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-[#D7E2D6] bg-[#F8FAF7] px-3 py-2 text-xs font-semibold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] hover:bg-[#EDF7E8] whitespace-nowrap"
            >
              <ScrollText className="h-3.5 w-3.5 text-[#1F8A5B]" />
              <span>岛屿委托</span>
            </button>
          </div>

          {/* World Boss Raid Banner */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E6C58E] bg-[#FFFBF2] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#9A6512] tabular-nums">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  世界 Boss 远征
                </span>
                <span aria-hidden="true">·</span>
                <span>推荐 Lv.{worldBoss.recommendedLevel}</span>
                {bossClearCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#1F8A5B]">已击败 {bossClearCount} 次</span>
                  </>
                )}
              </div>
              <h3 className="mt-1 font-display text-base font-bold text-[#1D2E25]">
                {worldBoss.name}{' '}
                <span className="text-xs font-medium text-[#586B60]">（{worldBoss.title}）</span>
              </h3>
              <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                三阶段走位破防战 · 必掉装备「{bossDropTpl.name}」+ {worldBoss.rewardExp} EXP
              </p>
            </div>

            <button
              type="button"
              disabled={!selectedUnlocked}
              onClick={() => onStartWorldBoss(selectedContinent)}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#D98218] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#BD6E10] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap"
            >
              <Swords className="h-3.5 w-3.5" />
              <span>挑战 Boss</span>
            </button>
          </div>
        </div>

        {/* Party Quest (PQ) + Starlight Atelier + Cozy Treehouse Feature Strip */}
        <div className="mb-5 grid gap-4 md:grid-cols-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EBC5D1] bg-[#FFF6F9] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#B34367] tabular-nums">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  组队副本（PQ）
                </span>
                <span aria-hidden="true">·</span>
                <span>通关 {rpg.totals.partyQuestsCleared ?? 0} 次</span>
              </div>
              <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                玩具塔 · 樱花茶会 · 音乐盒
              </h3>
              <p className="mt-0.5 text-xs text-[#586B60]">
                携露娜 / 喵可 / 栗子组队听音拼句，掉落装扮与树屋原料
              </p>
            </div>
            <button
              type="button"
              onClick={onStartPartyQuest}
              className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#C85A7C] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#AD4767] whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5" />
              <span>出发</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#D4C3E8] bg-[#F8F4FC] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6F4399] tabular-nums">
                <span className="flex items-center gap-1">
                  <Wand2 className="h-3.5 w-3.5" />
                  形象与星光工坊
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {rpg.unlockedCosmetics?.length ?? 0}/{COSMETIC_ITEMS.length} 件装扮
                </span>
              </div>
              <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                选性别 · 基础形象 · 服饰穿搭
              </h3>
              <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                丝带×{rpg.materials?.starRibbon ?? 0} · 水晶×{rpg.materials?.melodyCrystal ?? 0} ·
                花露×{rpg.materials?.moonDew ?? 0}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAtelier}
              className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#7B4FA6] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#653D8C] whitespace-nowrap"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>穿搭</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5D3B3] bg-[#FFFBF2] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#A15E14] tabular-nums">
                <span className="flex items-center gap-1">
                  <Coffee className="h-3.5 w-3.5" />
                  浮岛树屋 · 暖茶小筑
                </span>
                <span aria-hidden="true">·</span>
                <span>温馨度 {treehousePassives.cozyScore}</span>
              </div>
              <h3 className="mt-1 font-display text-sm font-bold text-[#1D2E25]">
                布置树屋 · 伙伴英语下午茶
              </h3>
              <p className="mt-0.5 text-xs text-[#586B60] tabular-nums">
                常驻经验 +{treehousePassives.expPct}% · 枫币 +{treehousePassives.coinPct}% ·
                邀伙伴喝茶领专属家具
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTreehouse}
              className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#C97B24] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#AE6618] whitespace-nowrap"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>进树屋</span>
            </button>
          </div>
        </div>

        {/* Unit Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {continentUnits.map((unit) => {
            const stars = progress.unitStars[unit.id] ?? 0;
            const arenaDone = Boolean(progress.arenaCleared[unit.id]);
            return (
              <article
                key={unit.id}
                className="flex flex-col justify-between rounded-xl border border-[#D7E2D6] bg-white p-5 transition-colors hover:border-[#A8BDA6]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#586B60]">
                    <span className="font-medium">
                      {unit.code} · {unit.words.length} 词
                      {unit.fullCoverage ? ' · 完整版' : ''}
                      {unit.source === 'github' ? ' · 仓库同步' : ''}
                    </span>
                    <span className="flex items-center gap-0.5" aria-label={`已获得 ${stars} 颗星`}>
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${
                            n <= stars
                              ? 'fill-[#D98218] text-[#D98218]'
                              : 'text-[#D7E2D6]'
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#1D2E25]">
                    {unit.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#586B60]">{unit.topicZh}</p>
                  {unit.fullCoverage && (
                    <p className="mt-1.5 text-xs text-[#4D5F53]">
                      含词汇 · 对话 · 阅读 · 语法 · 拼读
                      {(() => {
                        const cleared: string[] = [];
                        if (progress.readingCleared[unit.id]) cleared.push('阅读');
                        if (progress.grammarCleared[unit.id]) cleared.push('语法');
                        if (progress.phonicsCleared[unit.id]) cleared.push('听音');
                        return cleared.length > 0 ? `（${cleared.join('/')}已通）` : '';
                      })()}
                    </p>
                  )}
                  {arenaDone && (
                    <p className="mt-1.5 text-xs font-medium text-[#1F8A5B]">
                      已完成探索 · 可继续刷级掉宝或攻克要塞
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECF1EB] pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenPreview(unit)}
                    className="flex items-center gap-1 rounded-lg border border-[#D7E2D6] bg-white px-3 py-2 text-xs font-medium text-[#1D2E25] transition-colors hover:bg-[#F3F7F2] whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>预习</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedUnlocked}
                    onClick={() => onStartMapleHunt(unit)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#1F8A5B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>横版冒险</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedUnlocked}
                    onClick={() => onStartBoss(unit)}
                    className="flex items-center gap-1 rounded-lg border border-[#E6C58E] bg-[#FDF6E7] px-3 py-2 text-xs font-semibold text-[#9A6512] transition-colors hover:bg-[#FAEBCC] disabled:cursor-not-allowed disabled:border-[#DCE4DA] disabled:bg-[#F2F5F1] disabled:text-[#8C9A90] whitespace-nowrap shrink-0"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>要塞</span>
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
