import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpenCheck,
  CheckCircle2,
  FileEdit,
  GraduationCap,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { ZhongkaoProgressState } from '../types';
import {
  ZHONGKAO_CLOZE_PASSAGES,
  ZHONGKAO_ESSAY_PROMPTS,
  type ZhongkaoClozePassage,
} from '../data/zhongkaoData';
import { ILLUSTRATED_ASSETS } from '../data/illustratedAssets';
import { gradeZhongkaoEssay, type ZhongkaoEssayGradeResponse } from '../utils/aiApi';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { ScenicBackdropImage } from './GameItemIcon';

type CampTab = 'cloze' | 'essay';

interface ZhongkaoCampViewProps {
  zhongkao?: ZhongkaoProgressState;
  speechRate: number;
  onCompleteCloze: (payload: {
    passageId: string;
    scorePct: number;
    correctCount: number;
    totalBlanks: number;
  }) => { earnedCoins: number; earnedExp: number; isNewBest: boolean };
  onCompleteEssayGrade: (payload: {
    topicTitle: string;
    totalScore: number;
  }) => { earnedCoins: number; earnedExp: number; isNewBest: boolean };
  onBack: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function countEnglishWords(text: string): number {
  const matches = text.trim().match(/[A-Za-z0-9'-]+/g);
  return matches ? matches.length : 0;
}

function fillPassageWithAnswers(
  passage: ZhongkaoClozePassage,
  answers: Record<number, number> | null
): string {
  return passage.passageTemplate.replace(/\{\{(\d+)\}\}/g, (_, numStr) => {
    const num = Number(numStr);
    const blank = passage.blanks.find((b) => b.number === num);
    if (!blank) return '___';
    if (answers === null) {
      return blank.options[blank.answerIndex];
    }
    const chosen = answers[num];
    return typeof chosen === 'number' ? blank.options[chosen] : '___';
  });
}

export function ZhongkaoCampView({
  zhongkao,
  speechRate,
  onCompleteCloze,
  onCompleteEssayGrade,
  onBack,
}: ZhongkaoCampViewProps) {
  const [tab, setTab] = useState<CampTab>('cloze');

  // ── Tab 1: Cloze State ────────────────────────────────────────────────────
  const [selectedPassageId, setSelectedPassageId] = useState<string>(
    ZHONGKAO_CLOZE_PASSAGES[0].id
  );
  const [selectedBlankNum, setSelectedBlankNum] = useState<number>(1);
  const [clozeAnswers, setClozeAnswers] = useState<Record<number, number>>({});
  const [clozeSubmitted, setClozeSubmitted] = useState<boolean>(false);
  const [clozeReward, setClozeReward] = useState<{
    scorePct: number;
    correctCount: number;
    earnedCoins: number;
    earnedExp: number;
    isNewBest: boolean;
  } | null>(null);

  // ── Tab 2: AI Essay Grader State ──────────────────────────────────────────
  const [selectedPromptId, setSelectedPromptId] = useState<string>(ZHONGKAO_ESSAY_PROMPTS[0].id);
  const [customTopic, setCustomTopic] = useState<string>('');
  const [customRequirements, setCustomRequirements] = useState<string>('');
  const [essayText, setEssayText] = useState<string>('');
  const [grading, setGrading] = useState<boolean>(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [gradeResult, setGradeResult] = useState<ZhongkaoEssayGradeResponse | null>(null);
  const [essayReward, setEssayReward] = useState<{
    earnedCoins: number;
    earnedExp: number;
    isNewBest: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const currentPassage = useMemo(
    () =>
      ZHONGKAO_CLOZE_PASSAGES.find((p) => p.id === selectedPassageId) ??
      ZHONGKAO_CLOZE_PASSAGES[0],
    [selectedPassageId]
  );

  const activeBlank = useMemo(
    () =>
      currentPassage.blanks.find((b) => b.number === selectedBlankNum) ??
      currentPassage.blanks[0],
    [currentPassage, selectedBlankNum]
  );

  const passageSegments = useMemo(() => {
    const parts: Array<{ kind: 'text'; text: string } | { kind: 'blank'; num: number }> = [];
    const regex = /\{\{(\d+)\}\}/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(currentPassage.passageTemplate)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          kind: 'text',
          text: currentPassage.passageTemplate.slice(lastIndex, match.index),
        });
      }
      parts.push({ kind: 'blank', num: Number(match[1]) });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < currentPassage.passageTemplate.length) {
      parts.push({
        kind: 'text',
        text: currentPassage.passageTemplate.slice(lastIndex),
      });
    }
    return parts;
  }, [currentPassage]);

  const answeredCount = Object.keys(clozeAnswers).length;
  const clozeBestScores = zhongkao?.clozeBestScores ?? {};
  const clearedPassagesCount = ZHONGKAO_CLOZE_PASSAGES.filter(
    (p) => (clozeBestScores[p.id] ?? 0) >= 60
  ).length;

  const isCustomPrompt = selectedPromptId === '__custom__';
  const currentPrompt = useMemo(
    () =>
      ZHONGKAO_ESSAY_PROMPTS.find((p) => p.id === selectedPromptId) ?? ZHONGKAO_ESSAY_PROMPTS[0],
    [selectedPromptId]
  );
  const wordCount = useMemo(() => countEnglishWords(essayText), [essayText]);

  const handleSelectPassage = (passageId: string) => {
    audioEngine.playClick();
    stopSpeaking();
    setSelectedPassageId(passageId);
    setSelectedBlankNum(1);
    setClozeAnswers({});
    setClozeSubmitted(false);
    setClozeReward(null);
  };

  const handlePickClozeOption = (blankNum: number, optionIdx: number) => {
    if (clozeSubmitted) return;
    audioEngine.playClick();
    const nextAnswers = { ...clozeAnswers, [blankNum]: optionIdx };
    setClozeAnswers(nextAnswers);
    // Smoothly advance to the next unanswered blank if any
    const nextUnanswered = currentPassage.blanks.find(
      (b) => b.number > blankNum && nextAnswers[b.number] === undefined
    ) ?? currentPassage.blanks.find((b) => nextAnswers[b.number] === undefined);
    if (nextUnanswered) {
      setSelectedBlankNum(nextUnanswered.number);
    }
  };

  const handleSubmitCloze = () => {
    if (clozeSubmitted || answeredCount < currentPassage.blanks.length) return;
    let correctCount = 0;
    for (const blank of currentPassage.blanks) {
      if (clozeAnswers[blank.number] === blank.answerIndex) {
        correctCount += 1;
      }
    }
    const scorePct = Math.round((correctCount / currentPassage.blanks.length) * 100);
    setClozeSubmitted(true);
    if (scorePct >= 80) {
      audioEngine.playVictory();
    } else if (scorePct >= 60) {
      audioEngine.playStar();
    } else {
      audioEngine.playClick();
    }
    const reward = onCompleteCloze({
      passageId: currentPassage.id,
      scorePct,
      correctCount,
      totalBlanks: currentPassage.blanks.length,
    });
    setClozeReward({
      scorePct,
      correctCount,
      ...reward,
    });
  };

  const handleRetryCloze = () => {
    audioEngine.playClick();
    stopSpeaking();
    setClozeAnswers({});
    setClozeSubmitted(false);
    setClozeReward(null);
    setSelectedBlankNum(1);
  };

  const handleInsertPhrase = (phrase: string) => {
    audioEngine.playClick();
    setEssayText((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return phrase + ' ';
      const needsSpace = !trimmed.endsWith(' ') && !trimmed.endsWith('\n');
      return `${trimmed}${needsSpace ? ' ' : ''}${phrase} `;
    });
  };

  const handleGradeEssay = async () => {
    const topicTitle = isCustomPrompt
      ? customTopic.trim()
      : `${currentPrompt.titleEn}（${currentPrompt.titleZh}）`;
    const requirements = isCustomPrompt
      ? customRequirements.trim()
      : `${currentPrompt.scenarioZh}\n要点：\n${currentPrompt.bulletPointsZh
          .map((b, i) => `${i + 1}. ${b}`)
          .join('\n')}`;

    if (!topicTitle) {
      setGradeError('请先填写自定义作文题目。');
      return;
    }
    if (essayText.trim().length < 25) {
      setGradeError('请先写出至少 2–3 句完整的英文内容，再提交给 AI 阅卷老师批改。');
      return;
    }

    audioEngine.playClick();
    setGrading(true);
    setGradeError(null);
    setEssayReward(null);

    try {
      const res = await gradeZhongkaoEssay({
        topicTitle,
        requirements,
        essayText: essayText.trim(),
      });
      setGradeResult(res);
      if (res.totalScore >= 12) {
        audioEngine.playVictory();
      } else {
        audioEngine.playStar();
      }
      const reward = onCompleteEssayGrade({
        topicTitle,
        totalScore: res.totalScore,
      });
      setEssayReward(reward);
    } catch (err) {
      setGradeError(err instanceof Error ? err.message : 'AI 作文批改失败，请稍后重试。');
      audioEngine.playWrong();
    } finally {
      setGrading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1140px] px-4 pb-12 pt-5 sm:px-6">
      {/* Top Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            audioEngine.playClick();
            stopSpeaking();
            onBack();
          }}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4DEC9] bg-white px-3.5 py-2 text-xs font-bold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>返回世界地图</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#4D5F53] tabular-nums">
          <span>
            完形达标 <strong className="text-[#1F8A5B]">{clearedPassagesCount}/{ZHONGKAO_CLOZE_PASSAGES.length}</strong> 篇
          </span>
          <span aria-hidden="true">·</span>
          <span>
            AI 批改作文 <strong className="text-[#9A5B0B]">{zhongkao?.essaysGradedCount ?? 0}</strong> 篇
          </span>
          <span aria-hidden="true">·</span>
          <span>
            作文最高分 <strong className="text-[#6F42A3]">{zhongkao?.bestEssayScore ?? 0}/15</strong>
          </span>
        </div>
      </div>

      {/* Illustrated Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#D4C8B4] bg-[#2D3648] p-5 text-white shadow-sm sm:p-7">
        <ScenicBackdropImage
          src={ILLUSTRATED_ASSETS.zhongkaoBanner}
          alt="语境浮岛中考学院书院露台插画"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-85"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(22, 33, 46, 0.88) 0%, rgba(28, 42, 54, 0.72) 55%, rgba(28, 42, 54, 0.34) 100%)',
          }}
        />
        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FCE2A6]">
            <GraduationCap className="h-4 w-4 shrink-0" />
            <span>初中英语中考实战营 · 语篇完形 + AI 阅卷批改</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            把刷题变成高分通关：语篇完形 & 作文精批
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#E7EEF2] sm:text-sm">
            精选 6 篇中考真题风格语篇完形（共 60 道语境辨析题，逐空精讲）与 15 分制中考英语作文 AI 精准批改，助你冲刺一档高分。
          </p>
        </div>
      </section>

      {/* Segmented Mode Tabs */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-b border-[#DCE5DA] pb-3">
        <button
          type="button"
          onClick={() => {
            audioEngine.playClick();
            stopSpeaking();
            setTab('cloze');
          }}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
            tab === 'cloze'
              ? 'bg-[#1F8A5B] text-white shadow-2xs'
              : 'border border-[#DCE5DA] bg-white text-[#4D5F53] hover:border-[#1F8A5B] hover:text-[#1F8A5B]'
          }`}
        >
          <BookOpenCheck className="h-4 w-4" />
          <span>中考语篇完形填空（60 题）</span>
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playClick();
            stopSpeaking();
            setTab('essay');
          }}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
            tab === 'essay'
              ? 'bg-[#7B4FA6] text-white shadow-2xs'
              : 'border border-[#DCE5DA] bg-white text-[#4D5F53] hover:border-[#7B4FA6] hover:text-[#7B4FA6]'
          }`}
        >
          <FileEdit className="h-4 w-4" />
          <span>中考作文 AI 精准批改（15 分制）</span>
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: ZHONGKAO CLOZE PASSAGES                                     */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {tab === 'cloze' && (
        <div className="mt-5 space-y-5">
          {/* 6 Passage Selector Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ZHONGKAO_CLOZE_PASSAGES.map((p, idx) => {
              const active = p.id === currentPassage.id;
              const best = clozeBestScores[p.id];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPassage(p.id)}
                  className={`rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? 'border-[#1F8A5B] bg-[#F2FAF5] shadow-xs'
                      : 'border-[#DCE5DA] bg-white hover:border-[#A8C9B5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="text-[#1F8A5B]">
                      第 {idx + 1} 篇 · {p.themeTag}
                    </span>
                    <span className="text-[#586B60] tabular-nums">
                      {typeof best === 'number' ? `最高 ${best} 分` : p.difficultyLabel}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-display text-sm font-extrabold text-[#1D2E25]">
                    {p.titleZh}
                  </h2>
                  <p className="mt-0.5 truncate font-en text-xs font-medium text-[#586B60]">
                    {p.titleEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Passage Interactive Workspace */}
          <div className="grid gap-5 lg:grid-cols-[1.35fr_0.95fr]">
            {/* Left: Interactive Cloze Passage */}
            <div className="rounded-2xl border border-[#CFE0D2] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECF1EB] pb-3.5">
                <div>
                  <div className="text-xs font-bold text-[#1F8A5B]">
                    {currentPassage.themeTag} · {currentPassage.difficultyLabel} · {currentPassage.gradeRange}
                  </div>
                  <h3 className="mt-1 font-en text-lg font-extrabold text-[#1D2E25]">
                    {currentPassage.titleEn}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#586B60]">{currentPassage.summaryZh}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const textToRead = clozeSubmitted
                        ? fillPassageWithAnswers(currentPassage, null)
                        : fillPassageWithAnswers(currentPassage, clozeAnswers);
                      speakEnglish(textToRead, speechRate);
                    }}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] px-3 py-1.5 text-xs font-bold text-[#1F8A5B] hover:bg-[#EAF5EE]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{clozeSubmitted ? '听标准全文' : '试听朗读'}</span>
                  </button>
                </div>
              </div>

              {/* Inline Clickable Blanks Paragraph */}
              <div className="mt-4 font-en text-[15px] leading-[2.15] text-[#1D2E25]">
                {passageSegments.map((seg, i) => {
                  if (seg.kind === 'text') {
                    return <span key={`t-${i}`}>{seg.text}</span>;
                  }
                  const num = seg.num;
                  const blank = currentPassage.blanks.find((b) => b.number === num)!;
                  const chosenIdx = clozeAnswers[num];
                  const isActive = selectedBlankNum === num;
                  const isCorrect = clozeSubmitted && chosenIdx === blank.answerIndex;
                  const isWrong = clozeSubmitted && chosenIdx !== blank.answerIndex;

                  let btnStyle =
                    'border-[#C8D8CE] bg-[#F4F8F4] text-[#4D5F53] hover:border-[#1F8A5B]';
                  if (clozeSubmitted) {
                    btnStyle = isCorrect
                      ? 'border-[#1F8A5B] bg-[#E8F7EE] text-[#156B45]'
                      : 'border-[#D9534F] bg-[#FDF0EF] text-[#A82A24]';
                  } else if (isActive) {
                    btnStyle = 'border-[#1F8A5B] bg-[#1F8A5B] text-white shadow-2xs';
                  } else if (typeof chosenIdx === 'number') {
                    btnStyle = 'border-[#89C2A4] bg-[#EFF9F3] text-[#176844]';
                  }

                  return (
                    <button
                      key={`b-${num}`}
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setSelectedBlankNum(num);
                      }}
                      className={`mx-1 inline-flex items-baseline gap-1 rounded-lg border px-2 py-0.5 text-sm font-bold transition-colors ${btnStyle}`}
                    >
                      <span className="text-[11px] opacity-80 tabular-nums">({num})</span>
                      <span>
                        {typeof chosenIdx === 'number'
                          ? blank.options[chosenIdx]
                          : '____'}
                      </span>
                      {isWrong && (
                        <span className="ml-0.5 text-xs font-extrabold text-[#156B45]">
                          → {blank.options[blank.answerIndex]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Key Phrases Box */}
              <div className="mt-5 rounded-xl border border-[#E5EDE4] bg-[#F9FBF8] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#4D5F53]">
                  <Lightbulb className="h-3.5 w-3.5 text-[#D98218]" />
                  <span>本篇中考高频短语积累</span>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {currentPassage.keyPhrases.map((kp) => (
                    <div
                      key={kp.en}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs border border-[#EAEFEA]"
                    >
                      <span className="font-en font-bold text-[#1D2E25]">{kp.en}</span>
                      <span className="text-[#586B60]">{kp.zh}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Blank Selector, Options & Analysis */}
            <div className="flex flex-col gap-4">
              {/* Progress & Blank Number Grid */}
              <div className="rounded-2xl border border-[#CFE0D2] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-[#1D2E25] tabular-nums">
                  <span>
                    答题卡（已填 {answeredCount}/{currentPassage.blanks.length}）
                  </span>
                  <span className="text-[#586B60]">点击题号切换</span>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  {currentPassage.blanks.map((b) => {
                    const chosen = clozeAnswers[b.number];
                    const isActive = selectedBlankNum === b.number;
                    const isCorrect = clozeSubmitted && chosen === b.answerIndex;
                    const isWrong = clozeSubmitted && chosen !== b.answerIndex;

                    let cls = 'border-[#DCE5DA] bg-[#F8FAF7] text-[#586B60]';
                    if (clozeSubmitted) {
                      cls = isCorrect
                        ? 'border-[#1F8A5B] bg-[#E8F7EE] text-[#156B45]'
                        : 'border-[#D9534F] bg-[#FDF0EF] text-[#A82A24]';
                    } else if (isActive) {
                      cls = 'border-[#1F8A5B] bg-[#1F8A5B] text-white';
                    } else if (typeof chosen === 'number') {
                      cls = 'border-[#9AD0B3] bg-[#EFF9F3] text-[#176844]';
                    }

                    return (
                      <button
                        key={b.number}
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          setSelectedBlankNum(b.number);
                        }}
                        className={`flex h-9 items-center justify-center rounded-lg border text-xs font-extrabold tabular-nums transition-colors ${cls}`}
                      >
                        {b.number}
                        {typeof chosen === 'number' && !clozeSubmitted
                          ? `·${OPTION_LETTERS[chosen]}`
                          : ''}
                        {isCorrect ? '✓' : isWrong ? '✗' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Blank Option Picker */}
              <div className="rounded-2xl border border-[#CFE0D2] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-extrabold text-[#1D2E25] tabular-nums">
                    第 ({activeBlank.number}) 空 · 选择最佳答案
                  </h4>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={activeBlank.number <= 1}
                      onClick={() => setSelectedBlankNum((n) => Math.max(1, n - 1))}
                      className="rounded-lg border border-[#DCE5DA] px-2 py-1 text-xs font-bold text-[#4D5F53] disabled:opacity-40"
                    >
                      上一空
                    </button>
                    <button
                      type="button"
                      disabled={activeBlank.number >= currentPassage.blanks.length}
                      onClick={() =>
                        setSelectedBlankNum((n) => Math.min(currentPassage.blanks.length, n + 1))
                      }
                      className="rounded-lg border border-[#DCE5DA] px-2 py-1 text-xs font-bold text-[#4D5F53] disabled:opacity-40"
                    >
                      下一空
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {activeBlank.options.map((opt, optIdx) => {
                    const isPicked = clozeAnswers[activeBlank.number] === optIdx;
                    const isAnswer = activeBlank.answerIndex === optIdx;
                    let cardStyle =
                      'border-[#DCE5DA] bg-[#FAFDF9] text-[#1D2E25] hover:border-[#1F8A5B] hover:bg-[#F2FAF5]';
                    if (clozeSubmitted) {
                      if (isAnswer) {
                        cardStyle = 'border-[#1F8A5B] bg-[#E8F7EE] text-[#156B45]';
                      } else if (isPicked && !isAnswer) {
                        cardStyle = 'border-[#D9534F] bg-[#FDF0EF] text-[#A82A24]';
                      } else {
                        cardStyle = 'border-[#EAEFEA] bg-white text-[#7A8C82]';
                      }
                    } else if (isPicked) {
                      cardStyle = 'border-[#1F8A5B] bg-[#EFF9F3] text-[#176844] ring-1 ring-[#1F8A5B]';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={clozeSubmitted}
                        onClick={() => handlePickClozeOption(activeBlank.number, optIdx)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-bold transition-colors ${cardStyle}`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/90 text-xs font-extrabold ring-1 ring-black/10">
                            {OPTION_LETTERS[optIdx]}
                          </span>
                          <span className="font-en">{opt}</span>
                        </span>
                        {clozeSubmitted && isAnswer && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1F8A5B]" />
                        )}
                        {clozeSubmitted && isPicked && !isAnswer && (
                          <XCircle className="h-4 w-4 shrink-0 text-[#D9534F]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation shown after submit */}
                {clozeSubmitted && (
                  <div className="mt-3.5 rounded-xl border border-[#DFD8F2] bg-[#FAF8FE] p-3 text-xs leading-relaxed text-[#423266]">
                    <div className="font-extrabold text-[#6F42A3]">
                      解析（正确答案：{OPTION_LETTERS[activeBlank.answerIndex]}.{' '}
                      {activeBlank.options[activeBlank.answerIndex]}）
                    </div>
                    <p className="mt-1">{activeBlank.analysisZh}</p>
                  </div>
                )}

                {/* Submit / Retry Actions */}
                <div className="mt-4 flex items-center gap-2">
                  {!clozeSubmitted ? (
                    <button
                      type="button"
                      disabled={answeredCount < currentPassage.blanks.length}
                      onClick={handleSubmitCloze}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#BFD3C6]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {answeredCount < currentPassage.blanks.length
                          ? `还差 ${currentPassage.blanks.length - answeredCount} 空即可交卷`
                          : '立即交卷评分'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRetryCloze}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4DEC9] bg-white px-4 py-2.5 text-sm font-bold text-[#1D2E25] hover:bg-[#F4F8F4]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>重做本篇</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Result Summary Card */}
              {clozeReward && (
                <div className="rounded-2xl border border-[#BFE3CE] bg-[#EFF9F3] p-4 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#156B45]">
                      <Award className="h-5 w-5" />
                      <span>本篇得分：{clozeReward.scorePct} / 100</span>
                    </div>
                    {clozeReward.isNewBest && (
                      <span className="rounded-md bg-[#1F8A5B] px-2 py-0.5 text-[11px] font-bold text-white">
                        新纪录
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#2E5E46] tabular-nums">
                    答对 {clozeReward.correctCount}/{currentPassage.blanks.length} 空 · 奖励 枫币 +
                    {clozeReward.earnedCoins} · EXP +{clozeReward.earnedExp}（点击左侧任意题号可逐题看解析）
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: ZHONGKAO AI ESSAY GRADER                                    */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {tab === 'essay' && (
        <div className="mt-5 space-y-5">
          {/* Prompt Picker Row */}
          <div className="rounded-2xl border border-[#DFD8F2] bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-extrabold text-[#1D2E25]">
                选择中考高频作文题（或自由命题）
              </h2>
              <span className="text-xs text-[#586B60]">
                采用官方 15 分制评分：内容 5 分 + 语言 5 分 + 结构 5 分
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {ZHONGKAO_ESSAY_PROMPTS.map((p) => {
                const active = selectedPromptId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedPromptId(p.id);
                      setGradeResult(null);
                      setGradeError(null);
                      setEssayReward(null);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-[#7B4FA6] text-white'
                        : 'border border-[#DCE5DA] bg-[#F8FAF7] text-[#4D5F53] hover:border-[#7B4FA6]'
                    }`}
                  >
                    {p.titleZh}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setSelectedPromptId('__custom__');
                  setGradeResult(null);
                  setGradeError(null);
                  setEssayReward(null);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  isCustomPrompt
                    ? 'bg-[#D98218] text-white'
                    : 'border border-[#E6D4B8] bg-[#FFFBF2] text-[#9A5B0B] hover:border-[#D98218]'
                }`}
              >
                + 自定义题目
              </button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Left: Prompt Requirements + Essay Composer */}
            <div className="space-y-4">
              {!isCustomPrompt ? (
                <div className="rounded-2xl border border-[#DFD8F2] bg-[#FAF8FE] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#6F42A3]">
                    <span>
                      {currentPrompt.themeTag} · {currentPrompt.difficultyLabel}
                    </span>
                    <span className="tabular-nums">建议字数：{currentPrompt.wordCountGoal}</span>
                  </div>
                  <h3 className="mt-1 font-en text-base font-extrabold text-[#1D2E25]">
                    {currentPrompt.titleEn}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4D5F53]">
                    {currentPrompt.scenarioZh}
                  </p>
                  <ul className="mt-2.5 space-y-1 text-xs font-medium text-[#3C2D5C]">
                    {currentPrompt.bulletPointsZh.map((pt, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="font-extrabold text-[#7B4FA6]">{i + 1}.</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Useful Phrases Click-to-Insert */}
                  <div className="mt-3 border-t border-[#E6DFF5] pt-3">
                    <div className="text-[11px] font-bold text-[#6F42A3]">
                      高分句型弹药库（点击即可插入正文）：
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {currentPrompt.usefulPhrases.map((up) => (
                        <button
                          key={up.en}
                          type="button"
                          onClick={() => handleInsertPhrase(up.en)}
                          className="rounded-lg border border-[#D8CDF0] bg-white px-2.5 py-1 text-left text-xs transition-colors hover:border-[#7B4FA6] hover:bg-[#F3EEFC]"
                        >
                          <span className="font-en font-bold text-[#2E2147]">{up.en}</span>
                          <span className="ml-1.5 text-[11px] text-[#6E6089]">({up.zh})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-[#EEDBB5] bg-[#FFFBF2] p-4">
                  <div>
                    <label className="block text-xs font-bold text-[#7A4D12]">
                      自定义英文/中文题目
                    </label>
                    <input
                      type="text"
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      maxLength={120}
                      placeholder="例如：My Favorite Book / 记一次难忘的研学旅行"
                      className="mt-1 w-full rounded-xl border border-[#E2CCA5] bg-white px-3.5 py-2 text-sm text-[#1D2E25] focus:border-[#D98218] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#7A4D12]">
                      写作要求（选填）
                    </label>
                    <input
                      type="text"
                      value={customRequirements}
                      onChange={(e) => setCustomRequirements(e.target.value)}
                      maxLength={300}
                      placeholder="例如：80-100词，包含原因、具体事例与感悟"
                      className="mt-1 w-full rounded-xl border border-[#E2CCA5] bg-white px-3.5 py-2 text-xs text-[#1D2E25] focus:border-[#D98218] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Essay Editor */}
              <div className="rounded-2xl border border-[#CFE0D2] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="zk-essay-textarea" className="text-xs font-extrabold text-[#1D2E25]">
                    英文写作区
                  </label>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span
                      className={`font-bold ${
                        wordCount >= 75 && wordCount <= 125
                          ? 'text-[#1F8A5B]'
                          : wordCount > 0
                          ? 'text-[#D98218]'
                          : 'text-[#586B60]'
                      }`}
                    >
                      当前词数：{wordCount} 词
                    </span>
                    {essayText.trim().length > 0 && (
                      <button
                        type="button"
                        disabled={grading}
                        onClick={() => {
                          setEssayText('');
                          setGradeResult(null);
                          setGradeError(null);
                        }}
                        className="text-[11px] font-semibold text-[#7A8C82] hover:text-[#1D2E25]"
                      >
                        清空
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  id="zk-essay-textarea"
                  value={essayText}
                  onChange={(e) => setEssayText(e.target.value)}
                  maxLength={2400}
                  rows={10}
                  disabled={grading}
                  placeholder="Write your English essay here (around 80-100 words)...&#10;Tip: Try using clear paragraphs with First of all, Besides, and In conclusion!"
                  className="mt-2.5 w-full rounded-xl border border-[#CFDCD0] bg-[#FAFDF9] p-3.5 font-en text-sm leading-relaxed text-[#1D2E25] placeholder:font-sans placeholder:text-[#86978C] focus:border-[#7B4FA6] focus:outline-none"
                />

                {gradeError && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#F2C6B8] bg-[#FFF5F2] px-3 py-2 text-xs font-semibold text-[#A43A22]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{gradeError}</span>
                  </div>
                )}

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-[#586B60]">
                    AI 老师将逐句纠错、点出亮点，并附赠一篇一档中考高分范文
                  </span>
                  <button
                    type="button"
                    disabled={grading || essayText.trim().length < 25}
                    onClick={() => void handleGradeEssay()}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#7B4FA6] px-5 py-2.5 text-sm font-extrabold text-white shadow-2xs transition-colors hover:bg-[#643D8C] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {grading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>AI 阅卷老师精批中…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>提交 AI 精准批改</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: AI Grading Report */}
            <div className="rounded-2xl border border-[#CFE0D2] bg-white p-5 shadow-xs">
              {!gradeResult ? (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4EEFC] text-[#7B4FA6]">
                    <GraduationCap className="h-7 w-7" />
                  </div>
                  <h3 className="mt-3 font-display text-base font-extrabold text-[#1D2E25]">
                    等待提交你的英语短文
                  </h3>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#586B60]">
                    写好 80–110 词短文后点击左侧「提交 AI 精准批改」，立刻获取中考 15 分制评分、三维分项诊断、逐句修改建议与高分范文朗读。
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Score Header */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DFD8F2] bg-[#FAF8FE] p-4">
                    <div>
                      <div className="text-xs font-bold text-[#6F42A3]">{gradeResult.bandLabel}</div>
                      <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
                        <span className="font-display text-3xl font-black text-[#1D2E25]">
                          {gradeResult.totalScore}
                        </span>
                        <span className="text-sm font-bold text-[#586B60]">/ 15 分</span>
                        <span className="text-xs font-semibold text-[#7B4FA6]">
                          （折合 {gradeResult.percentScore} 分）
                        </span>
                      </div>
                    </div>
                    {essayReward && (
                      <div className="text-right text-xs font-bold text-[#176844] tabular-nums">
                        {essayReward.isNewBest && (
                          <div className="text-[#D98218]">★ 个人作文新高！</div>
                        )}
                        <div>枫币 +{essayReward.earnedCoins}</div>
                        <div>EXP +{essayReward.earnedExp}</div>
                      </div>
                    )}
                  </div>

                  {/* 3-Dimension Breakdown */}
                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    {[
                      { label: '内容要点', val: gradeResult.contentScore, color: '#1F8A5B' },
                      { label: '语言语法', val: gradeResult.languageScore, color: '#7B4FA6' },
                      { label: '结构衔接', val: gradeResult.structureScore, color: '#D98218' },
                    ].map((dim) => (
                      <div
                        key={dim.label}
                        className="rounded-xl border border-[#E5EDE4] bg-[#F9FBF8] px-3 py-2"
                      >
                        <div className="flex items-center justify-between text-[11px] text-[#586B60]">
                          <span>{dim.label}</span>
                          <strong className="text-[#1D2E25]">{dim.val}/5</strong>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E1EAE0]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${(dim.val / 5) * 100}%`,
                              backgroundColor: dim.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Overall Teacher Comment */}
                  <div className="rounded-xl border border-[#DCE5DA] bg-[#F7FBF8] p-3.5 text-xs leading-relaxed text-[#254036]">
                    <span className="font-extrabold text-[#1F8A5B]">阅卷老师总评：</span>
                    {gradeResult.overallCommentZh}
                  </div>

                  {/* Highlights */}
                  {gradeResult.highlights.length > 0 && (
                    <div>
                      <h4 className="text-xs font-extrabold text-[#1F8A5B]">✨ 作文闪光句型</h4>
                      <div className="mt-1.5 space-y-2">
                        {gradeResult.highlights.map((h, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-[#CBE6D6] bg-[#F2FAF5] p-3 text-xs"
                          >
                            <p className="font-en font-bold text-[#1D2E25]">“{h.sentence}”</p>
                            <p className="mt-1 text-[#2E5E46]">{h.praiseZh}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Corrections */}
                  {gradeResult.corrections.length > 0 && (
                    <div>
                      <h4 className="text-xs font-extrabold text-[#B85A18]">
                        🛠️ 逐句修改与升级建议
                      </h4>
                      <div className="mt-1.5 space-y-2">
                        {gradeResult.corrections.map((c, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-[#F0DCC3] bg-[#FFFBF5] p-3 text-xs"
                          >
                            <p className="font-en text-[#A43A22] line-through">{c.original}</p>
                            <p className="mt-0.5 font-en font-bold text-[#176844]">
                              → {c.improved}
                            </p>
                            <p className="mt-1 text-[#6C5438]">{c.reasonZh}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Model Essay with TTS */}
                  {gradeResult.modelEssayEn && (
                    <div className="rounded-xl border border-[#D4C7EA] bg-[#FAF8FE] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#6F42A3]">
                          🏆 一档中考参考范文
                        </span>
                        <button
                          type="button"
                          onClick={() => speakEnglish(gradeResult.modelEssayEn, speechRate)}
                          className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#6F42A3] ring-1 ring-[#DDD2F2] hover:bg-[#F3EEFC]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>朗读范文</span>
                        </button>
                      </div>
                      <p className="mt-2 whitespace-pre-line font-en text-xs leading-relaxed text-[#252038]">
                        {gradeResult.modelEssayEn}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
