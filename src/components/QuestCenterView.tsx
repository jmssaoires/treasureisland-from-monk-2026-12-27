import { useState } from 'react';
import { Award, CheckCircle2, Coins, Compass, ScrollText, Sparkles } from 'lucide-react';
import type { PlayerProgress, QuestDef } from '../types';
import { getContinentById } from '../data';
import {
  getEquipmentTemplate,
  getMedalById,
  ISLAND_NPCS,
  MAIN_QUESTS,
  MEDALS,
} from '../data/rpgData';
import {
  getQuestCurrentProgress,
  getQuestStatus,
  refreshDailyBountiesIfNeeded,
} from '../utils/rpgEngine';
import { audioEngine } from '../utils/audio';

type QuestTab = 'main' | 'daily' | 'medals';

interface QuestCenterViewProps {
  progress: PlayerProgress;
  initialTab?: QuestTab;
  onAcceptQuest: (questId: string) => void;
  onClaimMainQuest: (quest: QuestDef) => { leveledUp: boolean; newLevel: number };
  onClaimDailyBounty: (bountyId: string) => { leveledUp: boolean; newLevel: number };
  onEquipMedal: (medalId: string | null) => void;
  onGoToMap: () => void;
  onStartPartyQuest?: () => void;
  onOpenAtelier?: () => void;
  onOpenTreehouse?: () => void;
}

export function QuestCenterView({
  progress,
  initialTab = 'main',
  onAcceptQuest,
  onClaimMainQuest,
  onClaimDailyBounty,
  onEquipMedal,
  onGoToMap,
  onStartPartyQuest,
  onOpenAtelier,
  onOpenTreehouse,
}: QuestCenterViewProps) {
  const rpg = refreshDailyBountiesIfNeeded(progress.rpg);
  const [activeTab, setActiveTab] = useState<QuestTab>(initialTab);
  const [notice, setNotice] = useState<string | null>(null);

  const mainClaimableCount = MAIN_QUESTS.filter((q) => getQuestStatus(rpg, q) === 'claimable').length;
  const dailyClaimableCount = rpg.dailyBounties.filter(
    (b) => !b.claimed && b.progress >= b.targetCount
  ).length;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1D2E25] sm:text-3xl">
            驻岛 NPC 任务与勋章殿堂
          </h1>
          <p className="mt-1 text-sm text-[#586B60] tabular-nums">
            已完成主线 {rpg.completedQuestIds.length}/{MAIN_QUESTS.length} · 已解锁勋章{' '}
            {rpg.unlockedMedals.length}/{MEDALS.length} · 每日悬赏日期 {rpg.dailyDate}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToMap}
          className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#176F48] whitespace-nowrap shrink-0"
        >
          <Compass className="h-4 w-4" />
          <span>前往世界地图完成任务</span>
        </button>
      </div>

      {notice && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-[#1F8A5B] bg-[#E8F8EE] px-4 py-2.5 text-sm font-semibold text-[#176442]">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline">
            关闭
          </button>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="mb-6 flex flex-wrap gap-1.5 rounded-xl bg-[#E4ECE2] p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('main')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
            activeTab === 'main' ? 'bg-white text-[#1D2E25] shadow-xs' : 'text-[#586B60]'
          }`}
        >
          <ScrollText className="h-3.5 w-3.5" />
          <span>
            主线剧情任务{mainClaimableCount > 0 ? ` (${mainClaimableCount} 可领)` : ''}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
            activeTab === 'daily' ? 'bg-white text-[#1D2E25] shadow-xs' : 'text-[#586B60]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>
            每日悬赏委托{dailyClaimableCount > 0 ? ` (${dailyClaimableCount} 可领)` : ''}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('medals')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
            activeTab === 'medals' ? 'bg-white text-[#1D2E25] shadow-xs' : 'text-[#586B60]'
          }`}
        >
          <Award className="h-3.5 w-3.5" />
          <span>成就勋章墙 ({rpg.unlockedMedals.length}/{MEDALS.length})</span>
        </button>
      </div>

      {/* ── Tab 1: Main Story Quests ── */}
      {activeTab === 'main' && (
        <div className="space-y-4">
          {MAIN_QUESTS.map((quest) => {
            const status = getQuestStatus(rpg, quest);
            const cur = Math.min(quest.targetCount, getQuestCurrentProgress(rpg, quest));
            const pct = Math.round((cur / quest.targetCount) * 100);
            const npc = ISLAND_NPCS.find((n) => n.id === quest.npcId) ?? ISLAND_NPCS[0];
            const cont = getContinentById(quest.continentId);
            const rewardEquip = quest.rewardEquipmentTemplateId
              ? getEquipmentTemplate(quest.rewardEquipmentTemplateId)
              : null;
            const rewardMedal = getMedalById(quest.rewardMedalId);

            return (
              <article
                key={quest.id}
                className={`rounded-2xl border p-5 transition-colors ${
                  status === 'claimable'
                    ? 'border-[#D98218] bg-[#FDF9F0]'
                    : status === 'completed'
                    ? 'border-[#DCE5DA] bg-[#F8FAF7] opacity-80'
                    : 'border-[#D7E2D6] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    {/* Resident NPC Portrait Emblem */}
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-lg font-extrabold text-white"
                      style={{ backgroundColor: npc.avatarColor }}
                      aria-hidden="true"
                    >
                      {npc.name.slice(0, 1)}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#586B60]">
                        <span className="font-bold text-[#1D2E25]">{npc.name}</span>
                        <span>·</span>
                        <span>{cont.name}</span>
                        <span>·</span>
                        <span
                          className={
                            status === 'claimable'
                              ? 'font-bold text-[#D98218]'
                              : status === 'completed'
                              ? 'font-semibold text-[#1F8A5B]'
                              : ''
                          }
                        >
                          {status === 'claimable'
                            ? '? 可交付领奖'
                            : status === 'available'
                            ? '! 可接取委托'
                            : status === 'active'
                            ? '进行中'
                            : status === 'completed'
                            ? '已完成'
                            : '待解锁前置'}
                        </span>
                      </div>

                      <h2 className="mt-1 font-display text-lg font-bold text-[#1D2E25]">
                        {quest.title}
                      </h2>
                      <p className="mt-1 text-sm leading-relaxed text-[#586B60]">
                        “{quest.storyText}”
                      </p>

                      {/* Progress Bar */}
                      <div className="mt-3 max-w-md">
                        <div className="mb-1 flex items-center justify-between text-xs tabular-nums">
                          <span className="text-[#586B60]">{quest.objectiveLabel}</span>
                          <span className="font-bold text-[#1D2E25]">
                            {cur} / {quest.targetCount}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#E5ECE4]">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: status === 'claimable' ? '#D98218' : '#1F8A5B',
                            }}
                          />
                        </div>
                      </div>

                      {/* Rewards Line (zero-pill metadata) */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-[#586B60] tabular-nums">
                        <span className="font-bold text-[#1F8A5B]">+{quest.rewardExp} EXP</span>
                        <span>·</span>
                        <span className="font-bold text-[#9A6512]">+{quest.rewardCoins} 枫币</span>
                        {quest.rewardStarScrolls && (
                          <>
                            <span>·</span>
                            <span>星力卷轴 ×{quest.rewardStarScrolls}</span>
                          </>
                        )}
                        {rewardEquip && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-[#733587]">
                              装备「{rewardEquip.name}」
                            </span>
                          </>
                        )}
                        {rewardMedal && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-[#D98218]">
                              勋章「{rewardMedal.name}」
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="shrink-0">
                    {status === 'claimable' ? (
                      <button
                        type="button"
                        onClick={() => {
                          const res = onClaimMainQuest(quest);
                          if (res.leveledUp) {
                            audioEngine.playLevelUp();
                            setNotice(
                              `完成任务「${quest.title}」并升级至 Lv.${res.newLevel}！所有奖励已发放到背包。`
                            );
                          } else {
                            audioEngine.playVictory();
                            setNotice(`已领取「${quest.title}」全部任务奖励！`);
                          }
                        }}
                        className="rounded-xl bg-[#D98218] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#BD6E10] whitespace-nowrap"
                      >
                        交付领奖
                      </button>
                    ) : status === 'available' ? (
                      <button
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          onAcceptQuest(quest.id);
                          setNotice(`已接取「${quest.title}」！`);
                        }}
                        className="rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#176F48] whitespace-nowrap"
                      >
                        接取任务
                      </button>
                    ) : status === 'completed' ? (
                      <span className="flex items-center gap-1 text-xs font-semibold text-[#1F8A5B]">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>已领奖</span>
                      </span>
                    ) : status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (quest.objectiveType === 'party_quest' && onStartPartyQuest) {
                            onStartPartyQuest();
                          } else if (quest.objectiveType === 'atelier_craft' && onOpenAtelier) {
                            onOpenAtelier();
                          } else if (
                            (quest.objectiveType === 'tea_chat' ||
                              quest.objectiveType === 'treehouse_decorate') &&
                            onOpenTreehouse
                          ) {
                            onOpenTreehouse();
                          } else {
                            onGoToMap();
                          }
                        }}
                        className="rounded-xl border border-[#D7E2D6] bg-white px-4 py-2 text-xs font-semibold text-[#1D2E25] hover:bg-[#F3F7F2] whitespace-nowrap"
                      >
                        {quest.objectiveType === 'party_quest'
                          ? '去组队副本'
                          : quest.objectiveType === 'atelier_craft'
                          ? '去星光工坊'
                          : quest.objectiveType === 'tea_chat' ||
                            quest.objectiveType === 'treehouse_decorate'
                          ? '去浮岛树屋'
                          : '去完成'}
                      </button>
                    ) : (
                      <span className="text-xs text-[#7E8F84]">需先完成前置</span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── Tab 2: Daily Bounties ── */}
      {activeTab === 'daily' && (
        <div className="grid gap-4 md:grid-cols-3">
          {rpg.dailyBounties.map((b) => {
            const done = b.progress >= b.targetCount;
            const pct = Math.min(100, Math.round((b.progress / b.targetCount) * 100));
            return (
              <article
                key={b.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  done && !b.claimed
                    ? 'border-[#D98218] bg-[#FDF9F0]'
                    : 'border-[#D7E2D6] bg-white'
                }`}
              >
                <div>
                  <p className="text-xs font-medium text-[#586B60] tabular-nums">
                    每日悬赏 · {rpg.dailyDate} 自动刷新
                  </p>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#1D2E25]">{b.title}</h2>

                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[#586B60]">完成进度</span>
                      <span className="font-bold text-[#1D2E25]">
                        {b.progress} / {b.targetCount}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#E5ECE4]">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: done ? '#D98218' : '#1F8A5B',
                        }}
                      />
                    </div>
                  </div>

                  <p className="mt-4 text-xs font-medium text-[#586B60] tabular-nums">
                    奖励：<span className="font-bold text-[#1F8A5B]">+{b.rewardExp} EXP</span> ·{' '}
                    <span className="font-bold text-[#9A6512]">+{b.rewardCoins} 枫币</span> · 星力卷轴 ×
                    {b.rewardStarScrolls}
                  </p>
                </div>

                <div className="mt-5 border-t border-[#ECF1EB] pt-4">
                  {b.claimed ? (
                    <div className="flex items-center justify-center gap-1 text-xs font-semibold text-[#1F8A5B]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>今日奖励已领取</span>
                    </div>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onClaimDailyBounty(b.id);
                        if (res.leveledUp) {
                          audioEngine.playLevelUp();
                          setNotice(`领取每日悬赏并升级至 Lv.${res.newLevel}！`);
                        } else {
                          audioEngine.playVictory();
                          setNotice(`已领取「${b.title}」奖励！`);
                        }
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D98218] py-2.5 text-xs font-bold text-white hover:bg-[#BD6E10]"
                    >
                      <Coins className="h-4 w-4" />
                      <span>领取每日悬赏</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoToMap}
                      className="w-full rounded-xl border border-[#D7E2D6] py-2 text-xs font-semibold text-[#1D2E25] hover:bg-[#F3F7F2]"
                    >
                      前往浮岛挑战
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── Tab 3: Collectible Equippable Medals Wall ── */}
      {activeTab === 'medals' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MEDALS.map((m) => {
            const unlocked = rpg.unlockedMedals.includes(m.id);
            const equipped = rpg.equippedMedalId === m.id;
            return (
              <article
                key={m.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  equipped
                    ? 'border-[#1F8A5B] bg-[#F2FBF5]'
                    : unlocked
                    ? 'border-[#D7E2D6] bg-white'
                    : 'border-[#E2E8E1] bg-[#F8FAF7] opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold" style={{ color: unlocked ? m.accentColor : '#7B8E82' }}>
                      头顶称号「{m.titleText}」
                    </span>
                    <span className="text-[#586B60]">{unlocked ? '已解锁' : '未解锁'}</span>
                  </div>
                  <h2 className="mt-1.5 font-display text-lg font-bold text-[#1D2E25]">{m.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#586B60]">{m.desc}</p>
                  <p className="mt-2 text-xs font-semibold text-[#1F8A5B]">加成：{m.bonusLabel}</p>
                  <p className="mt-1 text-xs text-[#7B8E82]">解锁条件：{m.unlockHint}</p>
                </div>

                <div className="mt-4 border-t border-[#ECF1EB] pt-3">
                  {equipped ? (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        onEquipMedal(null);
                      }}
                      className="w-full rounded-lg border border-[#1F8A5B] bg-white py-2 text-xs font-semibold text-[#176442] hover:bg-[#EDF7E8]"
                    >
                      当前头顶佩戴中（点击卸下）
                    </button>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playCorrect();
                        onEquipMedal(m.id);
                        setNotice(`已在头顶佩戴勋章称号「${m.titleText}」，横版地图实时可见！`);
                      }}
                      className="w-full rounded-lg bg-[#1F8A5B] py-2 text-xs font-semibold text-white hover:bg-[#176F48]"
                    >
                      佩戴勋章称号
                    </button>
                  ) : (
                    <div className="py-2 text-center text-xs text-[#7E8F84]">继续冒险即可解锁</div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
