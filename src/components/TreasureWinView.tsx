import { useEffect, useState } from 'react';
import {
  Award,
  Coins,
  Map,
  Package,
  ScrollText,
  Shield,
  Sparkles,
  Star,
  Swords,
  Wand2,
  Zap,
} from 'lucide-react';
import type { CompanionPet, CraftMaterialKey, PetEvolutionStage, RewardSummary } from '../types';
import { getBestiarySpecies, getMedalById, RARITY_META } from '../data/rpgData';
import { CRAFT_MATERIAL_META } from '../data/partyAtelierData';
import { audioEngine } from '../utils/audio';
import { PetAvatar, TreasureChestSvg } from './PetAvatar';
import {
  ConsumableIcon,
  EquipmentIcon,
  MaterialIcon,
  SCENIC_ART,
  ScenicBackdropImage,
} from './GameItemIcon';

interface TreasureWinViewProps {
  reward: RewardSummary;
  activePet: CompanionPet;
  petStage?: PetEvolutionStage;
  onBackToMap: () => void;
  onEnterBoss?: () => void;
  onOpenCharacter?: () => void;
  onOpenAtelier?: () => void;
  onOpenQuests?: () => void;
}

export function TreasureWinView({
  reward,
  activePet,
  petStage = 1,
  onBackToMap,
  onEnterBoss,
  onOpenCharacter,
  onOpenAtelier,
  onOpenQuests,
}: TreasureWinViewProps) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (reward.leveledUp) {
      audioEngine.playLevelUp();
    } else {
      audioEngine.playVictory();
    }
    const timer = window.setTimeout(() => setOpened(true), 260);
    return () => window.clearTimeout(timer);
  }, [reward.leveledUp]);

  const loot = reward.loot;
  const droppedMaterials = (['starRibbon', 'melodyCrystal', 'moonDew'] as CraftMaterialKey[]).filter(
    (k) => (loot?.materials?.[k] ?? 0) > 0
  );
  const droppedBiscuits =
    loot?.petBiscuits ?? ((loot?.equipmentTemplates.length ?? 0) > 0 ? 1 : 0);
  const hasLoot =
    Boolean(loot) &&
    ((loot?.equipmentTemplates.length ?? 0) > 0 ||
      (loot?.hpPotions ?? 0) > 0 ||
      (loot?.mpPotions ?? 0) > 0 ||
      (loot?.starScrolls ?? 0) > 0 ||
      (loot?.expCharms ?? 0) > 0 ||
      (loot?.potentialCubes ?? 0) > 0 ||
      droppedBiscuits > 0 ||
      (loot?.monsterCards?.length ?? 0) > 0 ||
      droppedMaterials.length > 0);

  const unlockedMedals = (reward.newlyUnlockedMedals ?? [])
    .map((id) => getMedalById(id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const showEquipPrompt =
    Boolean(reward.leveledUp) ||
    (loot?.equipmentTemplates.length ?? 0) > 0 ||
    (loot?.potentialCubes ?? 0) > 0 ||
    (loot?.monsterCards?.length ?? 0) > 0;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-88px)] w-full max-w-[680px] items-center justify-center px-4 py-8">
      <div className="animate-pop-in w-full rounded-2xl border border-[#D7E2D6] bg-white p-6 text-center shadow-sm sm:p-8">
        <p className="text-xs font-semibold text-[#1F8A5B]">
          {reward.mode === 'party_quest'
            ? reward.subLabel
              ? `${reward.subLabel} · 三人组队副本凯旋`
              : '三人主题组队副本凯旋'
            : reward.mode === 'jump_quest'
            ? '忍耐跳跳乐登顶 · 云端英语宝箱已开启'
            : reward.mode === 'world_boss'
            ? '世界 Boss 远征凯旋'
            : reward.mode === 'maple_hunt'
            ? reward.subLabel
              ? `${reward.subLabel} · 横版狩猎完成`
              : '横版冒险狩猎完成'
            : reward.mode === 'boss'
            ? '五层护盾全部击破'
            : reward.mode === 'reading'
            ? '阅读闯关完成'
            : reward.mode === 'phonics'
            ? '听音闯关完成'
            : reward.mode === 'grammar'
            ? '语法闯关完成'
            : reward.mode === 'review'
            ? '错题重练完成'
            : reward.subLabel
            ? `${reward.subLabel} · 探索完成`
            : '探索关卡完成'}
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#1D2E25] sm:text-3xl">
          {reward.unitTitle}
        </h2>

        {/* LEVEL UP Ceremony Banner */}
        {reward.leveledUp && reward.newLevel && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-[#E6B85C] bg-[#FFF8E4] px-4 py-2.5 text-sm font-extrabold text-[#9A6512] tabular-nums">
            <Sparkles className="h-4 w-4 text-[#D98218]" />
            <span>
              LEVEL UP! 晋升至 Lv.{reward.newLevel} · 获得新属性点 AP 与技能点 SP！
            </span>
          </div>
        )}

        <div className="relative my-5 overflow-hidden rounded-2xl border border-[#DCE8DA] bg-gradient-to-b from-[#E9F5EB] to-[#F7FBF5] px-4 py-5">
          <ScenicBackdropImage
            src={SCENIC_ART.victoryTreasureGlade}
            alt="阳光森林宝箱庆典空地"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 55%, rgba(255, 253, 245, 0.32) 0%, rgba(255, 253, 245, 0.72) 100%)',
            }}
          />
          <div className="relative z-10 flex items-center justify-center gap-4">
            <PetAvatar pet={activePet} stage={petStage} size={82} className="animate-float-slow drop-shadow-xs" />
            <TreasureChestSvg open={opened} size={130} />
          </div>
        </div>

        {/* Stars */}
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={`h-8 w-8 transition-transform duration-300 ${
                n <= reward.starsEarned
                  ? 'scale-105 fill-[#D98218] text-[#D98218]'
                  : 'text-[#DCE4DA]'
              }`}
            />
          ))}
        </div>

        {/* Primary Reward Metrics */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-y border-[#ECF1EB] py-4 text-sm tabular-nums">
          <span className="flex items-center gap-1.5 font-bold text-[#B06C14]">
            <Coins className="h-4 w-4" />
            <span>+{reward.coinsEarned} 枫币</span>
          </span>
          {typeof reward.expEarned === 'number' && reward.expEarned > 0 && (
            <span className="flex items-center gap-1.5 font-bold text-[#1F8A5B]">
              <Zap className="h-4 w-4" />
              <span>+{reward.expEarned} EXP</span>
            </span>
          )}
          {typeof reward.maxCombo === 'number' && reward.maxCombo > 1 && (
            <span className="font-semibold text-[#4A579E]">最高连击 ×{reward.maxCombo}</span>
          )}
          <span className="text-[#586B60]">本轮失误 {reward.wrongCount} 次</span>
          {reward.newBest && (
            <span className="font-semibold text-[#1F8A5B]">
              {reward.mode === 'party_quest'
                ? '首次通关本座主题副本'
                : reward.mode === 'jump_quest'
                ? '首次征服忍耐高塔'
                : reward.mode === 'world_boss'
                ? '首破世界 Boss'
                : reward.mode === 'reading'
                ? '首次通关阅读闯关'
                : reward.mode === 'phonics'
                ? '首次通关听音闯关'
                : reward.mode === 'grammar'
                ? '首次通关语法工坊'
                : '刷新单元最高星级'}
            </span>
          )}
        </div>

        {/* Loot Drop Breakdown */}
        {hasLoot && loot && (
          <div className="mt-4 rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-4 text-left">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2E25]">
              <Package className="h-3.5 w-3.5 text-[#1F8A5B]" />
              <span>战利品收获（已自动入袋）</span>
            </div>

            {loot.equipmentTemplates.length > 0 && (
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {loot.equipmentTemplates.map((tpl, i) => {
                  const meta = RARITY_META[tpl.rarity];
                  return (
                    <div
                      key={`${tpl.templateId}_${i}`}
                      className="rarity-sheen flex items-center gap-3 rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: meta.borderColor,
                        backgroundColor: meta.softBg,
                      }}
                    >
                      <EquipmentIcon template={tpl} size={46} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-bold text-[#1D2E25]">{tpl.name}</span>
                          <span className="shrink-0 font-semibold" style={{ color: meta.textColor }}>
                            {meta.label}装备
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#586B60]">{tpl.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-[#4D5F53] tabular-nums">
              {loot.starScrolls > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#EED79E] bg-[#FFFBF0] px-2.5 py-1 font-semibold text-[#9A6010]">
                  <ConsumableIcon consumableKey="starScroll" size={24} />
                  <span>星力强化卷轴 ×{loot.starScrolls}</span>
                </span>
              )}
              {(loot.potentialCubes ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4BEEB] bg-[#FAF5FF] px-2.5 py-1 font-semibold text-[#733587]">
                  <ConsumableIcon consumableKey="potentialCube" size={24} />
                  <span>奇幻潜能魔方 ×{loot.potentialCubes}</span>
                </span>
              )}
              {loot.hpPotions > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0C2BC] bg-[#FFF6F5] px-2.5 py-1 font-semibold text-[#A3362B]">
                  <ConsumableIcon consumableKey="hpPotion" size={24} />
                  <span>红莓药水 ×{loot.hpPotions}</span>
                </span>
              )}
              {loot.mpPotions > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#BDD3F2] bg-[#F4F8FF] px-2.5 py-1 font-semibold text-[#315C9E]">
                  <ConsumableIcon consumableKey="mpPotion" size={24} />
                  <span>湛蓝药水 ×{loot.mpPotions}</span>
                </span>
              )}
              {loot.expCharms > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#B9DEC7] bg-[#F2FBF5] px-2.5 py-1 font-semibold text-[#176E46]">
                  <ConsumableIcon consumableKey="expCharm" size={24} />
                  <span>双倍经验糖 ×{loot.expCharms}</span>
                </span>
              )}
              {droppedBiscuits > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0D59E] bg-[#FFF9EC] px-2.5 py-1 font-semibold text-[#9A5B13]">
                  <ConsumableIcon consumableKey="petBiscuit" size={24} />
                  <span>星光宠物饼干 ×{droppedBiscuits}</span>
                </span>
              )}
              {(loot.monsterCards ?? []).map((card) => {
                const sp = getBestiarySpecies(card.monsterId);
                return (
                  <span
                    key={card.monsterId}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#B8D7DF] bg-[#F2FAFC] px-2.5 py-1 font-semibold text-[#256B7D]"
                  >
                    <span>「{sp ? sp.name : card.monsterId}」图鉴卡 ×{card.count}</span>
                  </span>
                );
              })}
              {droppedMaterials.map((matKey) => {
                const meta = CRAFT_MATERIAL_META[matKey];
                const cnt = loot.materials?.[matKey] ?? 0;
                return (
                  <span
                    key={matKey}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-black/8 px-2.5 py-1 font-bold"
                    style={{ backgroundColor: meta.softBg, color: meta.color }}
                  >
                    <MaterialIcon materialKey={matKey} size={24} />
                    <span>
                      {meta.name} ×{cnt}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Newly Unlocked Medals */}
        {unlockedMedals.length > 0 && (
          <div className="mt-3 rounded-xl border border-[#E6C58E] bg-[#FFFBF2] px-4 py-3 text-left">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#9A6512]">
              <Award className="h-4 w-4" />
              <span>解锁新称号勋章！</span>
            </div>
            <div className="mt-1.5 space-y-1">
              {unlockedMedals.map((m) => (
                <p key={m.id} className="text-xs text-[#1D2E25]">
                  <span className="font-bold" style={{ color: m.accentColor }}>
                    「{m.name}」
                  </span>
                  <span className="ml-1.5 text-[#586B60]">{m.bonusLabel}</span>
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onBackToMap}
            className="flex items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-5 py-2.5 text-sm font-semibold text-[#1D2E25] transition-colors hover:bg-[#F3F7F2]"
          >
            <Map className="h-4 w-4" />
            <span>
              {reward.mode === 'review'
                ? '返回错题本'
                : reward.mode === 'reading' ||
                  reward.mode === 'phonics' ||
                  reward.mode === 'grammar'
                ? '返回单元预习'
                : '返回大地图'}
            </span>
          </button>

          {(reward.claimableQuestsCount ?? 0) > 0 && onOpenQuests && (
            <button
              type="button"
              onClick={onOpenQuests}
              className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#176F48] tabular-nums"
            >
              <ScrollText className="h-4 w-4" />
              <span>领取 NPC 奖励 ({reward.claimableQuestsCount})</span>
            </button>
          )}

          {droppedMaterials.length > 0 && onOpenAtelier && (
            <button
              type="button"
              onClick={onOpenAtelier}
              className="flex items-center gap-1.5 rounded-xl bg-[#7B4FA6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#653D8C]"
            >
              <Wand2 className="h-4 w-4" />
              <span>前往星光工坊做装扮</span>
            </button>
          )}

          {showEquipPrompt && onOpenCharacter && (
            <button
              type="button"
              onClick={onOpenCharacter}
              className="flex items-center gap-1.5 rounded-xl border border-[#B9E2C7] bg-[#EDF7E8] px-5 py-2.5 text-sm font-semibold text-[#176442] transition-colors hover:bg-[#DEF2D7]"
            >
              <Swords className="h-4 w-4" />
              <span>加点与穿戴强化</span>
            </button>
          )}

          {(reward.mode === 'arena' || reward.mode === 'maple_hunt') && onEnterBoss && (
            <button
              type="button"
              onClick={onEnterBoss}
              className="flex items-center gap-1.5 rounded-xl bg-[#D98218] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#BD6E10]"
            >
              <Shield className="h-4 w-4" />
              <span>继续挑战护盾要塞</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
