import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  Flame,
  Lock,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import type { PlayerProgress, UnitData } from '../types';
import { getLocalDateString } from '../data/rpgData';
import { getDueMistakeRecords } from '../utils/storage';
import {
  computeRadarScores,
  computeStreakFromDates,
  computeUnlockedStickerIds,
} from '../utils/rpgEngine';
import { FLOATING_STICKERS } from '../data/funGameData';

interface LearningReportViewProps {
  progress: PlayerProgress;
  allUnits: UnitData[];
  onClaimCheckIn: () => {
    alreadyCheckedIn: boolean;
    rewardCoins: number;
    rewardExp: number;
    streakDays: number;
    grantedMakeupCard: boolean;
  };
  onUseMakeupCard: () => { ok: boolean; reason?: string; streakDays: number };
  onStartDailyShield: () => void;
  onJumpWeakArea: (area: 'vocab' | 'grammar' | 'reading' | 'phonics' | 'speaking') => void;
  onOpenAdventurerCard?: () => void;
  onBack: () => void;
}

function getLastNDates(n: number, todayStr: string): string[] {
  const [y, m, d] = todayStr.split('-').map(Number);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(y, (m || 1) - 1, (d || 1) - i);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    out.push(`${yy}-${mm}-${dd}`);
  }
  return out;
}

function AbilityRadarSvg({
  scores,
}: {
  scores: Array<{ label: string; value: number }>;
}) {
  const cx = 165;
  const cy = 126;
  const maxR = 78;
  const count = scores.length;

  const pointAt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const dataPolygon = scores
    .map((s, i) => {
      const p = pointAt(i, Math.max(0.12, Math.min(1, s.value / 100)));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 330 252" className="mx-auto w-full max-w-[330px]" role="img" aria-label="英语五维能力雷达图">
      {[0.25, 0.5, 0.75, 1].map((ring) => {
        const pts = scores
          .map((_, i) => {
            const p = pointAt(i, ring);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill={ring === 1 ? '#F6FBF7' : 'none'}
            stroke="#D4E2D7"
            strokeWidth="1"
          />
        );
      })}

      {scores.map((_, i) => {
        const p = pointAt(i, 1);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={p.x}
            y2={p.y}
            stroke="#DCE7DE"
            strokeWidth="1"
          />
        );
      })}

      <polygon
        points={dataPolygon}
        fill="rgba(31, 138, 91, 0.24)"
        stroke="#1F8A5B"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {scores.map((s, i) => {
        const p = pointAt(i, Math.max(0.12, Math.min(1, s.value / 100)));
        const lp = pointAt(i, 1.24);
        return (
          <g key={s.label}>
            <circle cx={p.x} cy={p.y} r="3.6" fill="#1F8A5B" stroke="#FFFFFF" strokeWidth="1.5" />
            <text
              x={lp.x}
              y={lp.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[#1D2E25] text-[11px] font-bold"
            >
              {s.label} {s.value}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function LearningReportView({
  progress,
  allUnits,
  onClaimCheckIn,
  onUseMakeupCard,
  onStartDailyShield,
  onJumpWeakArea,
  onOpenAdventurerCard,
  onBack,
}: LearningReportViewProps) {
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const todayStr = getLocalDateString();
  const analytics = progress.rpg.learningAnalytics ?? {
    checkInDates: [],
    lastCheckInRewardDate: '',
    streakDays: 0,
    bestStreakDays: 0,
    makeupCards: 1,
    dailyShieldDate: '',
    dailyShieldDone: false,
    weeklyLog: {},
    plazaLikesGivenDate: '',
    plazaLikesGivenToday: 0,
  };
  const checkInSet = useMemo(() => new Set(analytics.checkInDates), [analytics.checkInDates]);
  const checkedToday = analytics.lastCheckInRewardDate === todayStr;
  const currentStreak = computeStreakFromDates(analytics.checkInDates, todayStr);
  const dueMistakes = useMemo(() => getDueMistakeRecords(progress.mistakes), [progress.mistakes]);
  const shieldDoneToday = analytics.dailyShieldDate === todayStr && analytics.dailyShieldDone;

  const radar = useMemo(
    () => computeRadarScores(progress, allUnits.length),
    [allUnits.length, progress]
  );

  const last28Days = useMemo(() => getLastNDates(28, todayStr), [todayStr]);
  const yesterdayStr = last28Days[last28Days.length - 2];
  const missedYesterday =
    analytics.checkInDates.length > 0 && !checkInSet.has(yesterdayStr) && analytics.makeupCards > 0;

  const last7Days = useMemo(() => {
    const dates = getLastNDates(7, todayStr);
    return dates.map((d) => {
      const log = analytics.weeklyLog[d];
      const total =
        (log?.words ?? 0) +
        (log?.reviews ?? 0) +
        (log?.grammar ?? 0) * 3 +
        (log?.reading ?? 0) * 4 +
        (log?.phonics ?? 0) * 3 +
        (log?.speaking ?? 0) * 3;
      return {
        date: d,
        shortLabel: d.slice(5),
        total,
        words: (log?.words ?? 0) + (log?.reviews ?? 0),
      };
    });
  }, [analytics.weeklyLog, todayStr]);

  const maxBar = Math.max(12, ...last7Days.map((d) => d.total));
  const weeklyActionsSum = last7Days.reduce((s, d) => s + d.total, 0);
  const unlockedStickerIds = useMemo(
    () => computeUnlockedStickerIds(progress),
    [progress]
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D2E25] hover:border-[#1F8A5B]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>返回地图</span>
          </button>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1D2E25]">
              冒险家手账 · 闪亮贴纸册
            </h1>
            <p className="text-xs text-[#586B60]">
              记录你的连续打卡、浮岛闪亮贴纸收藏与五维英语成长曲线
            </p>
          </div>
        </div>
        {onOpenAdventurerCard && (
          <button
            type="button"
            onClick={onOpenAdventurerCard}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#7B4FA6] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#653D8C]"
          >
            <Sparkles className="h-4 w-4" />
            <span>晒冒险家名片</span>
          </button>
        )}
      </div>

      {feedbackBanner && (
        <div className="mt-4 rounded-xl border border-[#BFE3CE] bg-[#EFF9F3] px-4 py-2.5 text-xs font-semibold text-[#176844]">
          {feedbackBanner}
        </div>
      )}

      {/* Row 1: Daily Anti-Forgetting Shield + Daily Check-In Streak */}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {/* Daily 3-Min Ebbinghaus Shield */}
        <section className="rounded-2xl border border-[#CFE0D2] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF5EE] text-[#1F8A5B]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                  今日 3 分钟防遗忘护盾
                </h2>
                <p className="text-xs text-[#586B60]">
                  按艾宾浩斯遗忘曲线（1/2/4/7/15 天间隔）精准挑出最易忘单词
                </p>
              </div>
            </div>
            {shieldDoneToday && (
              <span className="flex items-center gap-1 rounded-lg bg-[#EFF9F3] px-2.5 py-1 text-xs font-bold text-[#176844]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>今日已激活</span>
              </span>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-[#E5EDE4] bg-[#F8FAF7] p-3.5 text-xs text-[#3C5044] tabular-nums">
            {dueMistakes.length > 0 ? (
              <>
                当前待巩固艾宾浩斯词条：<strong className="text-[#B86A12]">{dueMistakes.length} 个</strong>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dueMistakes.slice(0, 6).map((m) => (
                    <span
                      key={m.vocabId}
                      className="rounded-md border border-[#DCE5DA] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1D2E25]"
                    >
                      {m.word} · Lv.{m.memoryStage ?? 0}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <span>
                太棒了！当前没有到期的遗忘单词，去开启新单元探险或打 1 局词缀魔法炼金吧！
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onStartDailyShield}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1F8A5B] py-2.5 text-xs font-bold text-white hover:bg-[#176F48]"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {dueMistakes.length > 0
                ? `立即启动防遗忘护盾（${Math.min(8, dueMistakes.length)} 词）`
                : '前往迷雾错题本查看记忆曲线'}
            </span>
          </button>
        </section>

        {/* Check-In Streak & Makeup Card */}
        <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4E2] text-[#D98218]">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1D2E25] tabular-nums">
                  连续打卡 {currentStreak} 天（最高 {Math.max(currentStreak, analytics.bestStreakDays)} 天）
                </h2>
                <p className="text-xs text-[#586B60] tabular-nums">
                  补签卡余额：{analytics.makeupCards} 张 · 每连签 7 天自动再送 1 张
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {missedYesterday && (
                <button
                  type="button"
                  onClick={() => {
                    const res = onUseMakeupCard();
                    setFeedbackBanner(
                      res.ok
                        ? `补签成功！已找回昨天的冒险记录，当前连续打卡 ${res.streakDays} 天！`
                        : res.reason ?? '补签失败'
                    );
                  }}
                  className="flex items-center gap-1 rounded-xl border border-[#E6C58E] bg-[#FFFBF2] px-3 py-2 text-xs font-bold text-[#9A5212] hover:bg-[#FAEBCC]"
                >
                  <Ticket className="h-3.5 w-3.5" />
                  <span>补签昨天</span>
                </button>
              )}
              <button
                type="button"
                disabled={checkedToday}
                onClick={() => {
                  const res = onClaimCheckIn();
                  if (!res.alreadyCheckedIn) {
                    setFeedbackBanner(
                      `今日打卡成功！获得 +${res.rewardCoins} 枫币、+${res.rewardExp} EXP${
                        res.grantedMakeupCard ? '，并额外获赠 1 张补签卡！' : '！'
                      }`
                    );
                  }
                }}
                className="flex items-center gap-1 rounded-xl bg-[#1F8A5B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#176F48] disabled:bg-[#9DC5B1]"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                <span>{checkedToday ? '今日已打卡' : '立即打卡领奖'}</span>
              </button>
            </div>
          </div>

          {/* 28-Day Heatmap Grid */}
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#586B60]">
              <span>近 28 天冒险出勤日历</span>
              <span>已出勤 {last28Days.filter((d) => checkInSet.has(d)).length} / 28 天</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {last28Days.map((d) => {
                const done = checkInSet.has(d);
                const isToday = d === todayStr;
                return (
                  <div
                    key={d}
                    title={`${d}${done ? '（已学习）' : '（未打卡）'}`}
                    className={`flex h-8 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums ${
                      done
                        ? 'bg-[#1F8A5B] text-white'
                        : isToday
                        ? 'border-2 border-dashed border-[#1F8A5B] bg-[#F3FAF5] text-[#1F8A5B]'
                        : 'bg-[#F0F4F0] text-[#7D8F84]'
                    }`}
                  >
                    {d.slice(8)}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: 5-Axis Radar Chart + 7-Day Activity Bar Chart */}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {/* 5-Axis Ability Radar */}
        <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                英语五维能力雷达图
              </h2>
              <p className="text-xs text-[#586B60]">
                综合统计你的词汇构词、语法、阅读、自然拼读与口语表现
              </p>
            </div>
          </div>

          <div className="mt-3">
            <AbilityRadarSvg
              scores={[
                { label: '词汇', value: radar.vocab },
                { label: '语法', value: radar.grammar },
                { label: '阅读', value: radar.reading },
                { label: '拼读', value: radar.phonics },
                { label: '口语', value: radar.speaking },
              ]}
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE8DD] bg-[#F5FAF6] px-3.5 py-2.5 text-xs">
            <div className="min-w-0 flex-1 text-[#355148]">
              <strong className="text-[#176844]">当前最易提分项 · {radar.weakestLabel}：</strong>
              <span>{radar.adviceZh}</span>
            </div>
            <button
              type="button"
              onClick={() => onJumpWeakArea(radar.weakestKey)}
              className="shrink-0 whitespace-nowrap rounded-lg bg-[#1F8A5B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#176F48]"
            >
              去强化 →
            </button>
          </div>
        </section>

        {/* Weekly Activity Bar Chart */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#DCE5DA] bg-white p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#1F8A5B]" />
                <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                  近 7 天学习活跃度周报
                </h2>
              </div>
              <span className="text-xs font-bold text-[#1F8A5B] tabular-nums">
                本周累计活跃分：{weeklyActionsSum}
              </span>
            </div>

            <div className="mt-6 flex h-44 items-end justify-between gap-2 border-b border-[#E5EDE4] pb-2">
              {last7Days.map((day) => {
                const heightPct = day.total > 0 ? Math.max(12, Math.round((day.total / maxBar) * 100)) : 5;
                return (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#4D5F53] tabular-nums">
                      {day.total > 0 ? day.total : ''}
                    </span>
                    <div className="flex h-32 w-full items-end justify-center">
                      <div
                        className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                          day.total > 0 ? 'bg-[#1F8A5B]' : 'bg-[#E6EFE8]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-[#586B60] tabular-nums">{day.shortLabel}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center text-xs tabular-nums">
            <div className="rounded-xl bg-[#F8FAF7] p-2.5">
              <div className="text-[11px] text-[#586B60]">已获星星</div>
              <div className="mt-0.5 font-display text-base font-extrabold text-[#1D2E25]">
                {Object.values(progress.unitStars).reduce((s, n) => s + n, 0)}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAF7] p-2.5">
              <div className="text-[11px] text-[#586B60]">净化错题</div>
              <div className="mt-0.5 font-display text-base font-extrabold text-[#1F8A5B]">
                {progress.rpg.mistPurification?.purifiedTotal ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAF7] p-2.5">
              <div className="text-[11px] text-[#586B60]">构词词典</div>
              <div className="mt-0.5 font-display text-base font-extrabold text-[#7B4FA6]">
                {progress.rpg.affixAlchemy?.discoveredWords?.length ?? 0}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Row 3: Floating Island Collectible Sticker Book (12 Shiny Stickers) */}
      <section className="mt-5 rounded-2xl border border-[#E8D7B0] bg-[#FFFDF8] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2CC] text-[#D98218]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                浮岛闪亮贴纸册
              </h2>
              <p className="text-xs text-[#6B624F]">
                在打怪连击、抓宝箱怪、敲魔蛋与转盘中点亮限定荣誉贴纸！
              </p>
            </div>
          </div>
          <span className="rounded-xl border border-[#E6C58E] bg-[#FFF7DF] px-3 py-1.5 text-xs font-extrabold text-[#9A5208] tabular-nums">
            已集齐 {unlockedStickerIds.size} / {FLOATING_STICKERS.length} 枚
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {FLOATING_STICKERS.map((sticker) => {
            const unlocked = unlockedStickerIds.has(sticker.id);
            return (
              <div
                key={sticker.id}
                className={`item-card-lift flex flex-col justify-between rounded-2xl border-2 p-3.5 transition-all ${
                  unlocked
                    ? 'rarity-sheen shadow-2xs'
                    : 'border-dashed border-[#DCE2DA] bg-[#F6F8F5] opacity-80'
                }`}
                style={
                  unlocked
                    ? {
                        borderColor: sticker.color,
                        backgroundColor: sticker.softBg,
                      }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
                    style={{ backgroundColor: unlocked ? sticker.color : '#C5CEC5' }}
                  >
                    {unlocked ? (
                      <Sparkles className="h-5 w-5" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: unlocked ? sticker.color : '#7A897F' }}
                  >
                    {unlocked ? `已点亮 · ${sticker.category}` : sticker.category}
                  </span>
                </div>
                <div className="mt-3">
                  <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                    {sticker.name}
                  </h3>
                  <p className="mt-1 text-[11px] leading-snug text-[#586B60]">
                    {sticker.hint}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
