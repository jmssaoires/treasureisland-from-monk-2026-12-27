import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpenText,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type { MistPurificationState, MistakeRecord } from '../types';
import { PURIFICATION_MILESTONES } from '../data/depthSystemsData';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { getDueMistakeRecords } from '../utils/storage';
import { MistakeAiStoryPanel } from './MistakeAiStoryPanel';

interface MistakeBookViewProps {
  mistakes: Record<string, MistakeRecord>;
  speechRate: number;
  mistPurification?: MistPurificationState;
  dailyShieldDone?: boolean;
  onStartReview: (records: MistakeRecord[]) => void;
  onStartDailyShield?: (dueRecords: MistakeRecord[]) => void;
  onStoryCompleteBonus?: (correctCount: number) => void;
  onPurifyCorrect: (vocabId: string) => { purifiedNow: boolean; streakAfter: number };
  onClaimPurificationMilestone: (milestoneId: string) => { ok: boolean; reason?: string };
  onClearMastered: () => void;
  onBack: () => void;
}

function MistSpriteSvg({ mastered }: { mastered: boolean }) {
  if (mastered) {
    // Glowing Golden Firefly Spirit!
    return (
      <svg width="44" height="44" viewBox="0 0 48 48" aria-label="星光萤火精灵" className="shrink-0">
        <circle cx="24" cy="24" r="20" fill="#FEF08A" opacity="0.35" />
        <ellipse cx="17" cy="20" rx="6" ry="3.5" transform="rotate(-25 17 20)" fill="#FFFBEB" stroke="#EAB308" strokeWidth="1.2" />
        <ellipse cx="31" cy="20" rx="6" ry="3.5" transform="rotate(25 31 20)" fill="#FFFBEB" stroke="#EAB308" strokeWidth="1.2" />
        <circle cx="24" cy="26" r="9" fill="#FDE047" stroke="#CA8A04" strokeWidth="1.6" />
        <circle cx="21" cy="25" r="1.5" fill="#422006" />
        <circle cx="27" cy="25" r="1.5" fill="#422006" />
        <path d="M21.5 29 Q24 31.5 26.5 29" stroke="#422006" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <circle cx="13" cy="12" r="1.8" fill="#FACC15" />
        <circle cx="36" cy="13" r="1.4" fill="#F59E0B" />
      </svg>
    );
  }
  // Mischievous Mist Sprite!
  return (
    <svg width="44" height="44" viewBox="0 0 48 48" aria-label="错题迷雾精灵" className="shrink-0 animate-float-gentle">
      <circle cx="24" cy="25" r="18" fill="#A78BFA" opacity="0.16" />
      <path
        d="M12 28 Q12 13 24 12 Q36 13 36 28 Q34 36 29 33 Q24 37 19 33 Q14 36 12 28 Z"
        fill="#8B72B8"
        stroke="#4C3673"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="19.5" cy="23" r="2.2" fill="#FEF08A" />
      <circle cx="28.5" cy="23" r="2.2" fill="#FEF08A" />
      <path d="M21 28.5 Q24 26 27 28.5" stroke="#EDE9FE" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const FALLBACK_DISTRACTORS = [
  '微笑；友善的',
  '勇敢的；无畏的',
  '探索；发现',
  '温暖的；舒适的',
  '星光；闪耀的',
  '音乐；旋律',
  '图书馆；书架',
  '礼物；惊喜',
];

export function MistakeBookView({
  mistakes,
  speechRate,
  mistPurification,
  dailyShieldDone = false,
  onStartReview,
  onStartDailyShield,
  onStoryCompleteBonus,
  onPurifyCorrect,
  onClaimPurificationMilestone,
  onClearMastered,
  onBack,
}: MistakeBookViewProps) {
  const [filter, setFilter] = useState<'due' | 'pending' | 'all' | 'mastered'>('pending');
  const [toast, setToast] = useState<string | null>(null);
  const [storyModalOpen, setStoryModalOpen] = useState(false);

  // Quick Inline Purification Quiz Modal State
  const [quizTarget, setQuizTarget] = useState<MistakeRecord | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  const list = useMemo(
    () => Object.values(mistakes).sort((a, b) => b.lastWrongAt - a.lastWrongAt),
    [mistakes]
  );

  const dueRecords = useMemo(() => getDueMistakeRecords(mistakes), [mistakes]);
  const dueIdSet = useMemo(() => new Set(dueRecords.map((r) => r.vocabId)), [dueRecords]);
  const pending = useMemo(() => list.filter((m) => !m.mastered), [list]);
  const mastered = useMemo(() => list.filter((m) => m.mastered), [list]);
  const purifiedTotal = Math.max(mistPurification?.purifiedTotal ?? 0, mastered.length);
  const claimedMilestones = mistPurification?.claimedMilestones ?? [];

  const shown =
    filter === 'due'
      ? dueRecords
      : filter === 'pending'
      ? pending
      : filter === 'mastered'
      ? mastered
      : list;

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!quizTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeaking();
        setQuizTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quizTarget]);

  const quizOptions = useMemo(() => {
    if (!quizTarget) return [];
    const pool = list
      .filter((m) => m.vocabId !== quizTarget.vocabId && m.meaning !== quizTarget.meaning)
      .map((m) => m.meaning);
    const merged = Array.from(new Set([...pool, ...FALLBACK_DISTRACTORS])).filter(
      (m) => m !== quizTarget.meaning
    );
    const picked = merged.slice(0, 3);
    const opts = [
      { label: quizTarget.meaning, isCorrect: true },
      ...picked.map((label) => ({ label, isCorrect: false })),
    ];
    // Symmetric deterministic hash so comparator is strictly transitive
    const scoreOf = (label: string) => {
      const seed = `${quizTarget.vocabId}:${quizTarget.streakCorrect}:${label}`;
      let h = 2166136261;
      for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };
    return opts
      .map((o) => ({ opt: o, key: scoreOf(o.label) }))
      .sort((a, b) => a.key - b.key)
      .map((item) => item.opt);
  }, [list, quizTarget]);

  const handleOpenQuickPurify = (rec: MistakeRecord) => {
    audioEngine.playClick();
    setQuizTarget(rec);
    setQuizFeedback(null);
    speakEnglish(rec.word, speechRate);
  };

  const handleAnswerQuickPurify = (isCorrect: boolean) => {
    if (!quizTarget) return;
    if (isCorrect) {
      const res = onPurifyCorrect(quizTarget.vocabId);
      if (res.purifiedNow) {
        audioEngine.playVictory();
        setToast(
          `净化收服成功！「${quizTarget.word}」化作一只星光萤火虫飞回树屋，获赠 +1 块星光宠物饼干！`
        );
        setQuizTarget(null);
        setQuizFeedback(null);
      } else {
        audioEngine.playStar();
        setQuizFeedback(`净化进度 ${res.streakAfter}/2！再精准答对 1 次就能收服它变成星光萤火虫！`);
        // Refresh quizTarget local streak for immediate second step
        setQuizTarget((prev) => (prev ? { ...prev, streakCorrect: res.streakAfter } : null));
      }
    } else {
      audioEngine.playWrong();
      setQuizFeedback(`差一点！记住：${quizTarget.word} = ${quizTarget.meaning}，听一次发音再试！`);
      speakEnglish(quizTarget.word, speechRate);
    }
  };

  return (
    <div className="min-h-screen px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE6D9] bg-white px-4 py-2 text-sm font-bold text-[#2F4538] shadow-xs hover:bg-[#F5FAF3]"
            >
              <ArrowLeft className="h-4 w-4" />
              返回浮岛
            </button>
            <div>
              <h2 className="text-xl font-extrabold text-[#1E3328] sm:text-2xl">
                捣蛋词怪 · 通缉悬赏榜
              </h2>
              <p className="text-xs font-medium text-[#5D7366]">
                逃跑的捣蛋词怪都藏在这里 · 抓回来复仇必得 <strong className="text-[#C47214]">2× 双倍枫币 + 宠物饼干</strong>，收服后变成树屋萤火虫！
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pending.length > 0 && (
              <button
                type="button"
                onClick={() => onStartReview(pending)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#D98218] px-4 py-2 text-sm font-extrabold text-white shadow-xs hover:bg-[#BD6E10]"
              >
                <Swords className="h-4 w-4" />
                出击抓捕全员 · 2× 赏金 ({pending.length})
              </button>
            )}
            {mastered.length > 0 && (
              <button
                type="button"
                onClick={onClearMastered}
                className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#E2E8DF] bg-white px-3.5 py-2 text-xs font-bold text-[#617669] hover:bg-[#F7FAF6]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清理已收服 ({mastered.length})
              </button>
            )}
          </div>
        </div>

        {/* Ebbinghaus Daily Shield + AI Micro-Story Dual Action Strip */}
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col justify-between rounded-3xl border border-[#C8E4D3] bg-gradient-to-br from-[#F1FAF4] to-white p-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#1F8A5B] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                    今日 3 分钟悬赏突击（2× 双倍金币）
                  </h3>
                  {dailyShieldDone && (
                    <span className="rounded-md bg-[#DFF3E6] px-1.5 py-0.5 text-[10px] font-extrabold text-[#176844]">
                      今日悬赏已领 ✓
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#546B5E]">
                  {dueRecords.length > 0
                    ? `有 ${dueRecords.length} 只捣蛋词怪快逃出记忆雷达啦！快去抓回它们领双倍赏金！`
                    : '今天的逃跑词怪全被抓光啦，太强了！'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={dueRecords.length === 0 && pending.length === 0}
              onClick={() => {
                audioEngine.playClick();
                const batch = (dueRecords.length > 0 ? dueRecords : pending).slice(0, 8);
                if (onStartDailyShield) {
                  onStartDailyShield(batch);
                } else {
                  onStartReview(batch);
                }
              }}
              className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#176F48] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>
                {dueRecords.length > 0
                  ? `立刻出发抓捕 (${Math.min(8, dueRecords.length)} 只 · 2× 赏金)`
                  : '今日悬赏已清空'}
              </span>
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[#DFD4F2] bg-gradient-to-br from-[#F9F5FF] to-white p-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7B4FA6] text-white">
                <BookOpenText className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#2D2042]">
                  AI 奇幻线索小故事 · 顺藤摸瓜抓怪
                </h3>
                <p className="mt-1 text-xs text-[#615675]">
                  把 2–5 只通缉词怪编成一篇爆笑浮岛探险故事，破解机关一口气收服它们！
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={list.length < 2}
              onClick={() => {
                audioEngine.playClick();
                setStoryModalOpen(true);
              }}
              className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#7B4FA6] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#653E8C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>
                {list.length >= 2
                  ? '召唤我的 AI 探险故事'
                  : '悬赏榜有 2 只词怪后解锁'}
              </span>
            </button>
          </div>
        </div>

        {/* Mist Sprite -> Firefly Purification Milestone Banner */}
        <div className="mb-5 rounded-3xl border border-[#DED4F2] bg-gradient-to-br from-[#F9F5FF] via-white to-[#FFFBEB] p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <MistSpriteSvg mastered />
              <div>
                <h3 className="font-display text-base font-extrabold text-[#2D2042]">
                  星光萤火虫净化收集 · 已收服 {purifiedTotal} 只
                </h3>
                <p className="text-xs text-[#5E5472]">
                  每净化 1 只迷雾精灵必得 1 块星光宠物饼干，且萤火虫会飞到你的浮岛树屋窗边闪耀！
                </p>
              </div>
            </div>
            <div className="text-right text-xs font-bold text-[#6F42A3] tabular-nums">
              待净化 {pending.length} 只 · 已收服 {purifiedTotal} 只
            </div>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            {PURIFICATION_MILESTONES.map((m) => {
              const claimed = claimedMilestones.includes(m.id);
              const reached = purifiedTotal >= m.targetCount;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 ${
                    claimed
                      ? 'border-[#DCE5DA] bg-[#F7FAF6]'
                      : reached
                      ? 'border-[#E6C068] bg-[#FFFBEB]'
                      : 'border-[#E7E2F0] bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-[#2D2042]">{m.title}</span>
                      <span className="text-[#6F42A3] tabular-nums">
                        {Math.min(purifiedTotal, m.targetCount)}/{m.targetCount}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#5F5870]">{m.rewardLabel}</p>
                  </div>
                  <div className="mt-2.5">
                    {claimed ? (
                      <span className="text-[11px] font-bold text-[#1F8A5B]">✓ 已领取</span>
                    ) : reached ? (
                      <button
                        type="button"
                        onClick={() => {
                          const res = onClaimPurificationMilestone(m.id);
                          if (res.ok) {
                            audioEngine.playVictory();
                            setToast(`成功领取「${m.title}」净化大礼：${m.rewardLabel}！`);
                          } else {
                            setToast(res.reason ?? '领取失败');
                          }
                        }}
                        className="min-h-[34px] w-full rounded-xl bg-[#7B4FA6] text-xs font-extrabold text-white hover:bg-[#653E8C]"
                      >
                        领取净化大礼
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#8B829E]">
                        再净化 {m.targetCount - purifiedTotal} 只解锁
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {toast && (
          <div className="mb-4 rounded-2xl border border-[#C6E5D0] bg-[#EEF9F1] px-4 py-3 text-xs font-bold text-[#176442]">
            {toast}
          </div>
        )}

        {/* Filter Tabs */}
        <div className="mb-5 flex flex-wrap gap-2">
          {[
            { key: 'due' as const, label: `今日高额悬赏 (${dueRecords.length})` },
            { key: 'pending' as const, label: `在逃捣蛋词怪 (${pending.length})` },
            { key: 'mastered' as const, label: `已收服萤火虫 (${mastered.length})` },
            { key: 'all' as const, label: `全部通缉档案 (${list.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold transition ${
                filter === tab.key
                  ? 'bg-[#2E7D4F] text-white'
                  : 'border border-[#DCE6D9] bg-white text-[#52695C] hover:bg-[#F5FAF3]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="rounded-3xl border border-[#E4ECE1] bg-white px-6 py-14 text-center shadow-xs">
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-[#2E7D4F]" />
            <h3 className="text-lg font-extrabold text-[#1E3328]">
              {filter === 'pending' ? '太棒啦！所有迷雾精灵都已净化成萤火虫！' : '这里暂时还没有记录'}
            </h3>
            <p className="mt-1 text-sm text-[#617669]">
              在任意浮岛冒险、世界 Boss 或无尽星塔中答错的词会自动出现在这里，随时回来收服它们哦。
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {shown.map((rec) => (
              <div
                key={rec.vocabId}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs ${
                  rec.mastered ? 'border-[#D2E8D8] bg-[#FAFEFB]' : 'border-[#E6DFF2]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <MistSpriteSvg mastered={rec.mastered} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-en text-lg font-extrabold text-[#1E3328]">
                          {rec.word}
                        </span>
                        <span className="text-xs font-semibold text-[#6F8276]">{rec.pos}</span>
                      </div>
                      {rec.phonetic && (
                        <div className="text-xs font-medium text-[#7A8F82]">{rec.phonetic}</div>
                      )}
                      <div className="mt-1 text-sm font-bold text-[#2F4538]">{rec.meaning}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglish(rec.word, speechRate)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE6D9] bg-[#F7FAF6] text-[#2E7D4F] hover:bg-[#EBF5EC]"
                    aria-label={`朗读 ${rec.word}`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                {rec.exampleEn && (
                  <p className="mt-2.5 rounded-xl bg-[#F7FAF5] px-3 py-2 text-xs leading-relaxed text-[#52695C]">
                    <span className="font-en font-semibold text-[#2E4538]">{rec.exampleEn}</span>
                    {rec.exampleZh && (
                      <span className="mt-0.5 block text-[#73877B]">{rec.exampleZh}</span>
                    )}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF4EC] pt-2.5 text-[11px] font-bold">
                  <div className="flex flex-wrap items-center gap-1.5 text-[#7B8E82] tabular-nums">
                    <span>
                      {rec.unitLabel} · 逃跑 {rec.errorCount} 次
                    </span>
                    {!rec.mastered && (
                      <span className="rounded-md bg-[#FFF4DC] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B5650B]">
                        复仇赏金 2×
                      </span>
                    )}
                    {dueIdSet.has(rec.vocabId) && (
                      <span className="rounded-md bg-[#FCEAE7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B83B28]">
                        紧急通缉
                      </span>
                    )}
                  </div>
                  {rec.mastered ? (
                    <span className="flex items-center gap-1 text-[#1F8A5B]">
                      <Sparkles className="h-3.5 w-3.5" />
                      已收服成萤火虫
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenQuickPurify(rec)}
                      className="flex min-h-[34px] items-center gap-1 rounded-xl bg-[#7B4FA6] px-3 text-xs font-extrabold text-white hover:bg-[#653E8C]"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      单挑抓捕 ({rec.streakCorrect}/2)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline Quick Purification Modal */}
      {quizTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18122B]/55 p-4 backdrop-blur-xs"
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) {
              stopSpeaking();
              setQuizTarget(null);
            }
          }}
        >
          <div className="animate-pop-in w-full max-w-md rounded-3xl border border-[#DFD4F2] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#6F42A3]">
                <Wand2 className="h-4 w-4" />
                迷雾精灵快速净化收服 · 进度 {quizTarget.streakCorrect}/2
              </div>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setQuizTarget(null);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6A7B70] hover:bg-[#F3F6F2]"
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-4 flex flex-col items-center rounded-2xl bg-[#FAF6FF] px-4 py-5 text-center">
              <MistSpriteSvg mastered={false} />
              <div className="mt-2 font-en text-2xl font-black text-[#1E3328]">
                {quizTarget.word}
              </div>
              {quizTarget.phonetic && (
                <div className="text-xs font-semibold text-[#6F6485]">{quizTarget.phonetic}</div>
              )}
              <button
                type="button"
                onClick={() => speakEnglish(quizTarget.word, speechRate)}
                className="mt-2 flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#6F42A3] shadow-2xs"
              >
                <Volume2 className="h-3.5 w-3.5" />
                听发音
              </button>
            </div>

            {quizFeedback && (
              <div className="mb-3 rounded-xl bg-[#F5F0FD] px-3 py-2 text-xs font-bold text-[#5E368E]">
                {quizFeedback}
              </div>
            )}

            <div className="grid gap-2">
              {quizOptions.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleAnswerQuickPurify(opt.isCorrect)}
                  className="min-h-[46px] rounded-2xl border-2 border-[#E3DCEB] bg-white px-4 py-2 text-left text-sm font-bold text-[#1E3328] transition hover:border-[#7B4FA6] hover:bg-[#FAF6FF]"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* AI Mistake Micro-Story Modal */}
      {storyModalOpen && (
        <MistakeAiStoryPanel
          records={pending.length >= 2 ? pending : list}
          speechRate={speechRate}
          onPurifyCorrect={onPurifyCorrect}
          onStoryComplete={(count) => {
            onStoryCompleteBonus?.(count);
            setToast(`AI 错题微故事通关（攻克 ${count} 道语境填空），已同步推进迷雾精灵净化并获得额外奖励！`);
          }}
          onClose={() => setStoryModalOpen(false)}
        />
      )}
    </div>
  );
}
