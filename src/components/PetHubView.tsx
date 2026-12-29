import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, Coins, Compass, Gift, Lock, Sparkles, Star } from 'lucide-react';
import type {
  CompanionPet,
  MysteryEggsBag,
  MysteryEggTier,
  PetGrowthRecord,
  PetPatrolState,
} from '../types';
import {
  PET_BISCUIT_XP,
  PET_EVOLUTION_STAGES,
  PET_SKILLS_BY_ID,
  getPetStageForXp,
} from '../data/depthSystemsData';
import { audioEngine } from '../utils/audio';
import { ConsumableIcon } from './GameItemIcon';
import { MysteryEggHatcher, type EggHatchDisplayResult } from './MysteryEggHatcher';
import { PetAvatar } from './PetAvatar';

interface PetHubViewProps {
  pets: CompanionPet[];
  unlockedPets: string[];
  activePetId: string;
  coins: number;
  biscuits: number;
  petGrowth: Record<string, PetGrowthRecord>;
  mysteryEggs?: MysteryEggsBag;
  shinyPetIds?: string[];
  totalEggsHatched?: number;
  petPatrol?: PetPatrolState | null;
  onStartPatrol?: (petId: string, durationMin: 2 | 10) => { ok: boolean; reason?: string };
  onClaimPatrol?: () => { ok: boolean; reason?: string; summary?: string };
  onHatchEgg?: (tier: MysteryEggTier) => EggHatchDisplayResult;
  onSelectPet: (petId: string) => void;
  onUnlockPet: (pet: CompanionPet) => void;
  onFeedPet: (petId: string) => {
    ok: boolean;
    reason?: string;
    evolved?: boolean;
    stageAfter?: 1 | 2 | 3;
  };
  onBack: () => void;
}

function formatCountdown(remainMs: number): string {
  const sec = Math.max(0, Math.ceil(remainMs / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PetHubView({
  pets,
  unlockedPets,
  activePetId,
  coins,
  biscuits,
  petGrowth,
  mysteryEggs,
  shinyPetIds = [],
  totalEggsHatched = 0,
  petPatrol = null,
  onStartPatrol,
  onClaimPatrol,
  onHatchEgg,
  onSelectPet,
  onUnlockPet,
  onFeedPet,
  onBack,
}: PetHubViewProps) {
  const [feedback, setFeedback] = useState<{ petId: string; text: string; evolved?: boolean } | null>(
    null
  );
  const [patrolNotice, setPatrolNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const patrolRunning = Boolean(
    petPatrol && petPatrol.petId && petPatrol.startedAtMs > 0 && petPatrol.durationMin > 0
  );
  const patrolEndMs = patrolRunning
    ? (petPatrol?.startedAtMs ?? 0) + (petPatrol?.durationMin ?? 0) * 60 * 1000
    : 0;
  const patrolRemainMs = patrolRunning ? Math.max(0, patrolEndMs - nowMs) : 0;
  const patrolReady = patrolRunning && patrolRemainMs <= 0;
  const patrolPet = patrolRunning
    ? pets.find((p) => p.id === petPatrol?.petId) ?? pets.find((p) => p.id === activePetId) ?? pets[0]
    : pets.find((p) => p.id === activePetId) ?? pets[0];
  const patrolTotalMs = patrolRunning ? (petPatrol?.durationMin ?? 1) * 60 * 1000 : 1;
  const patrolPct = patrolRunning
    ? Math.min(100, Math.max(4, Math.round(((patrolTotalMs - patrolRemainMs) / patrolTotalMs) * 100)))
    : 0;

  useEffect(() => {
    if (!patrolRunning || patrolReady) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [patrolRunning, patrolReady]);

  const handleStartPatrol = (durationMin: 2 | 10) => {
    if (!onStartPatrol) return;
    audioEngine.playClick();
    const res = onStartPatrol(activePetId, durationMin);
    if (!res.ok) {
      setPatrolNotice(res.reason ?? '出发失败，请稍后再试');
      return;
    }
    setNowMs(Date.now());
    setPatrolNotice(
      `${patrolPet?.name ?? '灵伴'} 已背上小行囊出发去${durationMin === 2 ? '浮岛快速巡逻' : '远途星光寻宝'}啦！`
    );
  };

  const handleClaimPatrol = () => {
    if (!onClaimPatrol) return;
    const res = onClaimPatrol();
    if (!res.ok) {
      setPatrolNotice(res.reason ?? '暂时还不能领取哦');
      return;
    }
    audioEngine.playConfettiFanfare();
    setPatrolNotice(res.summary ?? '寻宝大丰收，礼物已放进背包啦！');
  };

  const handleFeed = (pet: CompanionPet) => {
    const res = onFeedPet(pet.id);
    if (!res.ok) {
      setFeedback({ petId: pet.id, text: res.reason ?? '喂食失败' });
      return;
    }
    if (res.evolved) {
      const stageName =
        PET_EVOLUTION_STAGES.find((s) => s.stage === res.stageAfter)?.name ?? '星光进化';
      setFeedback({
        petId: pet.id,
        text: `进化成功！${pet.name} 迈入「${stageName}」，解锁全新高阶宠物技能！`,
        evolved: true,
      });
    } else {
      setFeedback({
        petId: pet.id,
        text: `${pet.name} 开心地吃下了星光饼干！亲密经验 +${PET_BISCUIT_XP}`,
      });
    }
  };

  return (
    <div className="min-h-screen px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE6D9] bg-white px-4 py-2 text-sm font-bold text-[#2F4538] shadow-sm transition hover:bg-[#F5FAF3]"
            >
              <ArrowLeft className="h-4 w-4" />
              返回浮岛
            </button>
            <div>
              <h2 className="text-xl font-extrabold text-[#1E3328] sm:text-2xl">
                灵伴进化屋
              </h2>
              <p className="text-xs font-medium text-[#5D7366]">
                喂食星光宠物饼干提升亲密 · 三阶外观进化与冒险岛经典宠物技能觉醒
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-2xl border border-[#EBCFA0] bg-[#FFF8EB] px-3.5 py-2 text-sm font-extrabold text-[#9A5B13] tabular-nums">
              <ConsumableIcon consumableKey="petBiscuit" size={24} />
              星光饼干 {biscuits}
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-[#EFE2BE] bg-[#FDF7E7] px-4 py-2 text-sm font-extrabold text-[#8E6514] tabular-nums">
              <Coins className="h-4 w-4 text-[#D49B2A]" />
              {coins} 枫币
            </div>
          </div>
        </div>

        {/* Mystery Pet Egg Blind-Box Hatcher */}
        {onHatchEgg && (
          <MysteryEggHatcher
            eggs={mysteryEggs}
            totalHatched={totalEggsHatched}
            onHatchEgg={onHatchEgg}
          />
        )}

        {/* Idle Floating Island Pet Patrol & Treasure Hunt */}
        {onStartPatrol && onClaimPatrol && patrolPet && (
          <section className="mb-5 rounded-3xl border-2 border-[#CBE2D2] bg-gradient-to-br from-[#F3FBF6] to-[#FFFFFF] p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#D4E7DA] bg-white">
                  <PetAvatar
                    pet={patrolPet}
                    size={54}
                    stage={getPetStageForXp(petGrowth[patrolPet.id]?.xp ?? 0)}
                    shiny={shinyPetIds.includes(patrolPet.id)}
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-display text-base font-extrabold text-[#1E3328]">
                      <Compass className="h-4 w-4 text-[#1F8A5B]" />
                      萌宠浮岛巡逻寻宝
                    </span>
                    <span className="rounded-lg bg-[#E4F4EA] px-2 py-0.5 text-[11px] font-bold text-[#176F48] tabular-nums">
                      累计归来 {petPatrol?.totalPatrols ?? 0} 次
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#4C6255]">
                    {patrolReady
                      ? `${patrolPet.name} 背着鼓鼓囊囊的宝箱回来啦！快来拆开寻宝礼盒吧！`
                      : patrolRunning
                        ? `${patrolPet.name} 正在浮岛草甸四处搜集闪光好物，离线也会继续倒计时哦~`
                        : `派出当前搭档「${patrolPet.name}」外出巡逻，自动捡回枫币、星光饼干与神秘魔宠蛋！`}
                  </p>
                </div>
              </div>

              {!patrolRunning ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartPatrol(2)}
                    className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1F8A5B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#176F48]"
                  >
                    <Clock className="h-4 w-4" />
                    <span>2 分钟快速巡逻</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartPatrol(10)}
                    className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#7B4FA6] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#653D8C]"
                  >
                    <Gift className="h-4 w-4" />
                    <span>10 分钟远途寻宝（必得蛋）</span>
                  </button>
                </div>
              ) : patrolReady ? (
                <button
                  type="button"
                  onClick={handleClaimPatrol}
                  className="flex min-h-[44px] animate-bounce items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D98218] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#BF6E0E]"
                >
                  <Gift className="h-4 w-4" />
                  <span>打开寻宝宝箱！</span>
                </button>
              ) : (
                <div className="flex min-w-[140px] flex-col items-end">
                  <span className="font-display text-lg font-extrabold text-[#1F8A5B] tabular-nums">
                    {formatCountdown(patrolRemainMs)}
                  </span>
                  <span className="text-[11px] font-semibold text-[#5D7366]">
                    {petPatrol?.durationMin === 10 ? '远途寻宝中' : '快速巡逻中'}
                  </span>
                </div>
              )}
            </div>

            {patrolRunning && (
              <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E1EFE5]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    patrolReady ? 'bg-[#D98218]' : 'bg-[#1F8A5B]'
                  }`}
                  style={{ width: `${patrolReady ? 100 : patrolPct}%` }}
                />
              </div>
            )}

            {patrolNotice && (
              <div className="mt-3 rounded-xl border border-[#C6E4D0] bg-[#ECF8F0] px-3.5 py-2 text-xs font-bold text-[#176844]">
                {patrolNotice}
              </div>
            )}
          </section>
        )}

        {/* 3-Stage Evolution Guide Banner */}
        <div className="mb-5 rounded-3xl border border-[#E4EBD9] bg-white/95 px-5 py-3.5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4C6255]">
            <div className="flex items-center gap-2 font-extrabold text-[#1E3328]">
              <Sparkles className="h-4 w-4 text-[#C48216]" />
              三阶星光进化路线
            </div>
            <div className="flex flex-wrap items-center gap-3 font-bold">
              <span>一阶 · 幼年萌芽（0 XP）</span>
              <span className="text-[#B8C6BA]">→</span>
              <span className="text-[#3B78C4]">二阶 · 灵动成长（60 XP · 星星项圈）</span>
              <span className="text-[#B8C6BA]">→</span>
              <span className="text-[#B87614]">三阶 · 星光觉醒（160 XP · 羽翼星冠）</span>
            </div>
          </div>
        </div>

        {feedback && (
          <div
            className={`mb-5 rounded-2xl border px-4 py-3 text-sm font-bold ${
              feedback.evolved
                ? 'border-[#E8C56E] bg-[#FFF8E4] text-[#8E590C]'
                : 'border-[#CBE6D4] bg-[#EEF9F1] text-[#1F6A47]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pets.map((pet) => {
            const unlocked = unlockedPets.includes(pet.id);
            const active = activePetId === pet.id;
            const isShiny = shinyPetIds.includes(pet.id);
            const canBuy = coins >= pet.unlockCoins;
            const growth = petGrowth[pet.id] ?? { xp: 0, stage: 1, fedCount: 0 };
            const stage = getPetStageForXp(growth.xp);
            const stageMeta =
              PET_EVOLUTION_STAGES.find((s) => s.stage === stage) ?? PET_EVOLUTION_STAGES[0];
            const nextXp = stageMeta.nextXp;
            const pct =
              nextXp === null
                ? 100
                : Math.min(
                    100,
                    Math.round(((growth.xp - stageMeta.minXp) / Math.max(1, nextXp - stageMeta.minXp)) * 100)
                  );
            const skills = PET_SKILLS_BY_ID[pet.id] ?? PET_SKILLS_BY_ID.xingli;
            const maxed = stage >= 3 && growth.xp >= 200;

            return (
              <div
                key={pet.id}
                className={`flex flex-col justify-between rounded-3xl border-2 bg-white p-5 shadow-sm transition ${
                  active
                    ? 'border-[#2E7D4F] shadow-[0_12px_28px_rgba(46,125,79,0.12)]'
                    : isShiny
                    ? 'border-[#E9BA4A]'
                    : 'border-[#E6ECE2]'
                }`}
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div
                      className="flex h-20 w-20 items-center justify-center rounded-2xl"
                      style={{ backgroundColor: pet.secondaryColor }}
                    >
                      <PetAvatar pet={pet} size={72} stage={unlocked ? stage : 1} shiny={isShiny} />
                    </div>
                    <div className="flex flex-col items-end gap-1 text-right">
                      <span
                        className="text-xs font-extrabold"
                        style={{ color: stageMeta.badgeColor }}
                      >
                        {stage === 3 ? '★★★' : stage === 2 ? '★★☆' : '★☆☆'} {stageMeta.name}
                      </span>
                      {isShiny && (
                        <span className="rounded-md bg-[#FFF4CC] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B06C14]">
                          ✨ 闪光异色 · 狂热+15%金币
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-[#617669]">
                        {active ? '当前出战中' : unlocked ? '已结伴' : `${pet.unlockCoins} 枫币解锁`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <h3 className="text-lg font-extrabold text-[#1E3328]">{pet.name}</h3>
                    <span className="text-xs font-bold text-[#6A7F72]">{pet.title}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#52695C]">{pet.desc}</p>

                  {/* Growth Progress Bar */}
                  <div className="mt-3 rounded-2xl bg-[#F6F9F4] p-3">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#4A6154]">
                      <span>灵伴亲密进化度</span>
                      <span className="tabular-nums">
                        {nextXp ? `${growth.xp} / ${nextXp} XP` : `${growth.xp} XP · 已觉醒`}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E1EAE0]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: stageMeta.badgeColor,
                        }}
                      />
                    </div>
                  </div>

                  {/* 3-Stage Pet Skills */}
                  <div className="mt-3 space-y-1.5">
                    {skills.map((sk) => {
                      const activeTier = unlocked && stage >= sk.stage;
                      return (
                        <div
                          key={sk.stage}
                          className={`rounded-xl border px-2.5 py-2 text-[11px] ${
                            activeTier
                              ? 'border-[#D5E9DB] bg-[#F2FBF5] text-[#1E3E2E]'
                              : 'border-[#EAEFE8] bg-[#FAFCFA] text-[#7D8F84]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-extrabold">
                            <span className="flex items-center gap-1">
                              <Star
                                className={`h-3 w-3 ${
                                  activeTier
                                    ? 'fill-[#E0A122] text-[#E0A122]'
                                    : 'text-[#C2CEC5]'
                                }`}
                              />
                              {sk.stage}阶 · {sk.skillName}
                            </span>
                            {activeTier && (
                              <span className="text-[10px] font-bold text-[#1F8A5B]">已激活</span>
                            )}
                          </div>
                          <div className="mt-0.5 leading-snug opacity-90">{sk.desc}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  {unlocked ? (
                    <>
                      <button
                        onClick={() => handleFeed(pet)}
                        disabled={maxed || biscuits <= 0}
                        className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-3 py-2 text-xs font-extrabold transition ${
                          maxed
                            ? 'bg-[#EEF5EE] text-[#6B8273]'
                            : biscuits > 0
                            ? 'bg-[#D97B38] text-white shadow-xs hover:bg-[#C26A2B]'
                            : 'bg-[#F2F4F0] text-[#8E9E93]'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {maxed
                          ? '已达三阶星光觉醒巅峰'
                          : biscuits > 0
                          ? `喂食星光饼干 (+${PET_BISCUIT_XP} XP)`
                          : '星光饼干不足（商店/玩法获取）'}
                      </button>
                      <button
                        onClick={() => onSelectPet(pet.id)}
                        disabled={active}
                        className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl py-2 text-sm font-bold transition ${
                          active
                            ? 'bg-[#E9F5EC] text-[#2E7D4F]'
                            : 'bg-[#2E7D4F] text-white hover:bg-[#256942]'
                        }`}
                      >
                        {active ? (
                          <>
                            <Check className="h-4 w-4" />
                            当前出战伙伴
                          </>
                        ) : (
                          '设为出战伙伴'
                        )}
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => onUnlockPet(pet)}
                      disabled={!canBuy}
                      className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl py-2.5 text-sm font-bold transition ${
                        canBuy
                          ? 'bg-[#D99B26] text-white hover:bg-[#C1881C]'
                          : 'cursor-not-allowed bg-[#EEF2EC] text-[#8FA195]'
                      }`}
                    >
                      {canBuy ? (
                        <>
                          <Coins className="h-4 w-4" />
                          花费 {pet.unlockCoins} 枫币解锁
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" />
                          还差 {pet.unlockCoins - coins} 枫币
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
