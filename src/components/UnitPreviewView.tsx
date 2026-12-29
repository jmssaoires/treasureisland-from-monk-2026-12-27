import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Ear,
  MessageCircle,
  Mic,
  Play,
  Shield,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import type {
  ContinentTheme,
  PlayerProgress,
  PronunciationEvalResult,
  UnitData,
} from '../types';
import { audioEngine, speakEnglish } from '../utils/audio';
import { buildWordWaves, getUnitCoverageSummary, getWaveKey } from '../utils/curriculum';
import { PRONUNCIATION_POWER_TABLE } from '../utils/speakingApi';
import { VoiceChantModal } from './VoiceChantModal';

type PreviewTab = 'vocab' | 'dialogue' | 'reading' | 'grammar' | 'phonics';

interface UnitPreviewViewProps {
  unit: UnitData;
  continent: ContinentTheme;
  progress: PlayerProgress;
  speechRate: number;
  isLocked?: boolean;
  starsNeeded?: number;
  onChangeSpeechRate: (rate: number) => void;
  onBack: () => void;
  onStartMapleWave: (waveIndex: number) => void;
  onStartArenaWave: (waveIndex: number) => void;
  onStartBoss: () => void;
  onStartGrammar: () => void;
  onStartReading: () => void;
  onStartPhonics: () => void;
  onSpeakingReward?: (result: PronunciationEvalResult) => void;
  hasClaimedSupply?: boolean;
  onClaimSupplyBiscuit?: () => boolean;
}

export function UnitPreviewView({
  unit,
  continent,
  progress,
  speechRate,
  isLocked = false,
  starsNeeded = 0,
  onChangeSpeechRate,
  onBack,
  onStartMapleWave,
  onStartArenaWave,
  onStartBoss,
  onStartGrammar,
  onStartReading,
  onStartPhonics,
  onSpeakingReward,
  hasClaimedSupply = false,
  onClaimSupplyBiscuit,
}: UnitPreviewViewProps) {
  const waves = useMemo(() => buildWordWaves(unit.words, 10), [unit.words]);
  const summary = useMemo(() => getUnitCoverageSummary(unit), [unit]);
  const [activeTab, setActiveTab] = useState<PreviewTab>('vocab');
  const [selectedWaveIdx, setSelectedWaveIdx] = useState(0);
  const [voiceTarget, setVoiceTarget] = useState<{
    text: string;
    phonetic?: string;
    meaningZh?: string;
    mode: 'word' | 'sentence';
  } | null>(null);
  const [speakToast, setSpeakToast] = useState<string | null>(null);
  const [flippedWordIds, setFlippedWordIds] = useState<string[]>([]);
  const [supplyClaimedLocal, setSupplyClaimedLocal] = useState(false);

  useEffect(() => {
    setSelectedWaveIdx(0);
    setVoiceTarget(null);
    setSpeakToast(null);
    setFlippedWordIds([]);
    setSupplyClaimedLocal(false);
  }, [unit.id]);

  const supplyDone = hasClaimedSupply || supplyClaimedLocal;

  const handleFlipWordCard = (wordId: string, wordText: string) => {
    audioEngine.playCardFlip();
    speakEnglish(wordText, speechRate);
    if (flippedWordIds.includes(wordId)) return;
    const next = [...flippedWordIds, wordId];
    setFlippedWordIds(next);
    if (next.length === 3 && !supplyDone && onClaimSupplyBiscuit) {
      const ok = onClaimSupplyBiscuit();
      if (ok) {
        setSupplyClaimedLocal(true);
        audioEngine.playConfettiFanfare();
        setSpeakToast('🎉 行前寻宝成功！翻开 3 张词卡，免费领到「星光宠物饼干 ×1」！');
      }
    }
  };

  const safeWaveIdx = Math.min(selectedWaveIdx, Math.max(0, waves.length - 1));
  const grammarDone = Boolean(progress.grammarCleared[unit.id]);
  const readingDone = Boolean(progress.readingCleared[unit.id]);
  const phonicsDone = Boolean(progress.phonicsCleared[unit.id]);

  const tabs: Array<{ id: PreviewTab; label: string; icon: typeof BookOpen; show: boolean }> = [
    { id: 'vocab', label: `词汇波次 (${unit.words.length})`, icon: BookOpen, show: true },
    {
      id: 'dialogue',
      label: '句型对话',
      icon: MessageCircle,
      show: true,
    },
    {
      id: 'reading',
      label: '阅读闯关',
      icon: BookOpen,
      show: summary.hasReading,
    },
    {
      id: 'grammar',
      label: '语法工坊',
      icon: Sparkles,
      show: summary.hasGrammar || summary.hasGrammarQuiz,
    },
    {
      id: 'phonics',
      label: '语音拼读',
      icon: Ear,
      show: summary.hasPhonics,
    },
  ];

  const visibleTabs = tabs.filter((t) => t.show);
  const currentTab = visibleTabs.some((t) => t.id === activeTab) ? activeTab : 'vocab';
  const currentWaveWords = waves[safeWaveIdx]?.words ?? unit.words;

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6">
      {/* Header Row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 rounded-lg border border-[#D7E2D6] bg-white px-3 py-2 text-xs font-medium text-[#1D2E25] hover:bg-[#F3F7F2] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回地图</span>
          </button>
          <div>
            <p className="text-xs text-[#586B60] tabular-nums">
              {continent.name} · {unit.gradeLabel} · {unit.code} ·{' '}
              {summary.isFull ? `完整版 ${unit.words.length} 词条` : `${unit.words.length} 个核心词`}
            </p>
            <h1 className="font-display text-2xl font-bold text-[#1D2E25]">{unit.title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#586B60]">
          <span>朗读语速</span>
          {[
            { label: '慢速', val: 0.78 },
            { label: '标准', val: 0.92 },
            { label: '稍快', val: 1.08 },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => onChangeSpeechRate(opt.val)}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                Math.abs(speechRate - opt.val) < 0.05
                  ? 'bg-[#1F8A5B] text-white'
                  : 'bg-[#E4ECE2] text-[#1D2E25] hover:bg-[#D7E2D6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Action Strip */}
      <div
        className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D7E2D6] px-5 py-4"
        style={{ backgroundColor: continent.softBg }}
      >
        <div className="text-sm text-[#1D2E25]">
          <p className="font-semibold">{unit.topicZh}</p>
          <p className="mt-0.5 text-xs text-[#4D5F53] tabular-nums">
            {isLocked
              ? `当前为预习模式（还差 ${starsNeeded} 颗星解锁闯关，也可回地图开启「自由选关」）。`
              : summary.waveCount > 1
              ? `已拆分为 ${summary.waveCount} 组短局波次，每组约 2 分钟，轻松刷完本单元全部词汇与短语。`
              : `本单元共 ${unit.words.length} 词，可先预习跟读再开始闯关。`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => onStartMapleWave(safeWaveIdx)}
            className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#C6D3C5] whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            <span>
              {waves.length > 1 ? `横版冒险 · 第 ${safeWaveIdx + 1} 组` : '2D 横版冒险'}
            </span>
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => onStartArenaWave(safeWaveIdx)}
            className="flex items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1D2E25] hover:bg-[#F3F7F2] disabled:cursor-not-allowed disabled:border-[#DCE4DA] disabled:bg-[#F3F6F2] disabled:text-[#7E8F84] whitespace-nowrap shrink-0"
          >
            <span>经典草地模式</span>
          </button>

          {summary.hasReading && (
            <button
              type="button"
              disabled={isLocked}
              onClick={onStartReading}
              className="flex items-center gap-1.5 rounded-xl border border-[#B9E2C7] bg-white px-4 py-2.5 text-xs font-semibold text-[#176442] hover:bg-[#EDF7E8] disabled:cursor-not-allowed disabled:border-[#DCE4DA] disabled:bg-[#F3F6F2] disabled:text-[#7E8F84] whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{readingDone ? '重读闯关' : '阅读闯关'}</span>
            </button>
          )}

          {summary.hasGrammarQuiz && (
            <button
              type="button"
              disabled={isLocked}
              onClick={onStartGrammar}
              className="flex items-center gap-1.5 rounded-xl border border-[#B9E2C7] bg-white px-4 py-2.5 text-xs font-semibold text-[#176442] hover:bg-[#EDF7E8] disabled:cursor-not-allowed disabled:border-[#DCE4DA] disabled:bg-[#F3F6F2] disabled:text-[#7E8F84] whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{grammarDone ? '再练语法' : '语法闯关'}</span>
            </button>
          )}

          {summary.hasPhonicsQuiz && (
            <button
              type="button"
              disabled={isLocked}
              onClick={onStartPhonics}
              className="flex items-center gap-1.5 rounded-xl border border-[#B9E2C7] bg-white px-4 py-2.5 text-xs font-semibold text-[#176442] hover:bg-[#EDF7E8] disabled:cursor-not-allowed disabled:border-[#DCE4DA] disabled:bg-[#F3F6F2] disabled:text-[#7E8F84] whitespace-nowrap shrink-0"
            >
              <Ear className="h-3.5 w-3.5" />
              <span>{phonicsDone ? '再练听音' : '听音闯关'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isLocked}
            onClick={onStartBoss}
            className="flex items-center gap-1.5 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] px-4 py-2.5 text-xs font-semibold text-[#9A6512] hover:bg-[#FAEBCC] disabled:cursor-not-allowed disabled:border-[#DCE4DA] disabled:bg-[#F3F6F2] disabled:text-[#7E8F84] whitespace-nowrap shrink-0"
          >
            <Shield className="h-3.5 w-3.5" />
            <span>护盾要塞</span>
          </button>
        </div>
      </div>

      {speakToast && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#9CD4B5] bg-[#EDF7E8] px-4 py-2.5 text-xs font-semibold text-[#176442]">
          <span>{speakToast}</span>
          <button
            type="button"
            onClick={() => setSpeakToast(null)}
            className="text-[#176442]/70 hover:text-[#176442]"
          >
            知道了
          </button>
        </div>
      )}

      {/* Knowledge Module Tabs */}
      <div
        role="tablist"
        aria-label="单元知识板块"
        className="mb-5 flex flex-wrap gap-2 border-b border-[#DCE5DA] pb-3"
      >
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1D2E25] text-white'
                  : 'border border-[#D7E2D6] bg-white text-[#586B60] hover:text-[#1D2E25]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── Tab 1: Vocabulary & Waves ── */}
      {currentTab === 'vocab' && (
        <div className="space-y-5">
          {waves.length > 1 && (
            <section className="rounded-2xl border border-[#D7E2D6] bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#1D2E25]">
                  选择波次关卡（每组 2 分钟）
                </h2>
                <span className="text-xs text-[#586B60] tabular-nums">
                  共 {summary.wordCount} 词 + {summary.phraseCount} 短语/缩略词
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {waves.map((wave) => {
                  const stars = progress.waveStars[getWaveKey(unit.id, wave.index)] ?? 0;
                  const active = wave.index === safeWaveIdx;
                  return (
                    <div
                      key={wave.index}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                        active
                          ? 'border-[#1F8A5B] bg-[#F3FAF5]'
                          : 'border-[#DCE5DA] bg-[#F9FBF8]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedWaveIdx(wave.index)}
                            className="font-display text-sm font-bold text-[#1D2E25] hover:text-[#1F8A5B]"
                          >
                            {wave.label}
                          </button>
                          <span className="flex items-center gap-0.5" aria-label={`本组 ${stars} 星`}>
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                className={`h-3 w-3 ${
                                  n <= stars
                                    ? 'fill-[#D98218] text-[#D98218]'
                                    : 'text-[#D7E2D6]'
                                }`}
                              />
                            ))}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#586B60] tabular-nums">
                          {wave.words.length} 词条 ·{' '}
                          {wave.words.slice(0, 2).map((w) => w.word).join(', ')}…
                        </p>
                      </div>

                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedWaveIdx(wave.index)}
                          className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                            active
                              ? 'border-[#1F8A5B] bg-white text-[#176442]'
                              : 'border-[#D7E2D6] bg-white text-[#586B60] hover:text-[#1D2E25]'
                          }`}
                        >
                          查看词表
                        </button>
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => onStartMapleWave(wave.index)}
                          className="rounded-lg bg-[#1F8A5B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#C6D3C5]"
                        >
                          横版开玩
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-[#D7E2D6] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#1D2E25]">
                {waves.length > 1
                  ? `${waves[safeWaveIdx].label} 词卡寻宝（${currentWaveWords.length} 词条）`
                  : `互动翻牌认词（${unit.words.length} 词）`}
              </h2>
              {onClaimSupplyBiscuit ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-extrabold tabular-nums ${
                    supplyDone
                      ? 'border-[#B9E2C7] bg-[#EDF7E8] text-[#176442]'
                      : 'border-[#E6C58E] bg-[#FFF8E4] text-[#9A5208]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {supplyDone
                      ? '✓ 已领行前补给：星光宠物饼干 ×1'
                      : `翻 3 张听音领饼干：${Math.min(3, flippedWordIds.length)} / 3`}
                  </span>
                </span>
              ) : summary.isFull ? (
                <span className="text-xs text-[#586B60]">
                  加粗词为课标重点词（依据人教版 2024 新教材）
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-[#586B60]">
              点任意一张词卡就能翻面听读音 + 看中文例句，先把难词变成你的冒险小道具！
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {currentWaveWords.map((w) => {
                const isFlipped = flippedWordIds.includes(w.id);
                return (
                  <div
                    key={w.id}
                    className={`flex min-h-[124px] flex-col justify-between rounded-2xl border-2 p-4 transition-all ${
                      isFlipped
                        ? 'border-[#1F8A5B] bg-[#F3FAF5] shadow-2xs'
                        : 'border-[#DCE5DA] bg-[#FCFDFB] hover:border-[#E6B85C] hover:bg-[#FFFBF2]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleFlipWordCard(w.id, w.word)}
                      className="flex flex-1 flex-col justify-between text-left"
                    >
                      {isFlipped ? (
                        <div>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-display text-base font-extrabold text-[#176442]">
                              {w.word}
                            </span>
                            <span className="text-[11px] font-bold text-[#1F8A5B]">已翻开 ✓</span>
                          </div>
                          <p className="mt-1 text-sm font-bold text-[#1D2E25]">{w.meaning}</p>
                          <p className="mt-1 text-xs leading-snug text-[#586B60]">
                            {w.exampleEn} — {w.exampleZh}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`font-display text-lg text-[#1D2E25] ${
                                w.core ? 'font-extrabold' : 'font-bold'
                              }`}
                            >
                              {w.word}
                            </span>
                            <span className="shrink-0 text-[11px] font-bold text-[#B86A12]">
                              点我翻面
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6B7E72]">
                            {w.pos && <span>{w.pos}</span>}
                            {w.phonetic && <span>{w.phonetic}</span>}
                            {w.note && <span className="text-[#9A6512]">({w.note})</span>}
                          </div>
                        </div>
                      )}
                    </button>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E6ECE5] pt-2.5">
                      <span className="text-[11px] font-medium text-[#6B7E72]">
                        {isFlipped ? '再点可重听读音' : '翻面揭晓中文与例句'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakEnglish(w.word, speechRate)}
                          aria-label={`朗读 ${w.word}`}
                          title="听示范发音"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D7E2D6] bg-white text-[#1F8A5B] transition-colors hover:bg-[#EDF7E8]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVoiceTarget({
                              text: w.word,
                              phonetic: w.phonetic,
                              meaningZh: w.meaning,
                              mode: w.word.trim().includes(' ') ? 'sentence' : 'word',
                            })
                          }
                          aria-label={`AI 口语评测 ${w.word}`}
                          title="AI 发音打分赢枫币"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6B85C] bg-[#FFF8E4] text-[#9A6512] transition-colors hover:bg-[#FCEEC5]"
                        >
                          <Mic className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ── Tab 2: Key Sentences & Mini-Dialogues ── */}
      {currentTab === 'dialogue' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#D7E2D6] bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#1D2E25]">核心句型跟读</h2>
            <p className="mt-1 text-xs text-[#586B60]">{unit.topicZh}</p>

            <div className="mt-4 divide-y divide-[#ECF1EB]">
              {unit.previewSentences.map((sent, idx) => (
                <div
                  key={idx}
                  className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                >
                  <div>
                    <p className="font-display text-base font-semibold text-[#1D2E25]">
                      {sent.en}
                    </p>
                    <p className="mt-1 text-sm text-[#586B60]">{sent.zh}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakEnglish(sent.en, speechRate)}
                      aria-label="朗读句子"
                      title="听示范朗读"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D7E2D6] text-[#1F8A5B] transition-colors hover:bg-[#EDF7E8]"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setVoiceTarget({
                          text: sent.en,
                          meaningZh: sent.zh,
                          mode: 'sentence',
                        })
                      }
                      aria-label="AI 句型口语评测"
                      title="AI 跟读打分"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6B85C] bg-[#FFF8E4] text-[#9A6512] transition-colors hover:bg-[#FCEEC5]"
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {unit.dialogues?.map((dlg, dIdx) => (
            <section
              key={dIdx}
              className="rounded-2xl border border-[#D7E2D6] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1D2E25]">{dlg.title}</h2>
                  <p className="mt-0.5 text-xs text-[#586B60]">{dlg.scenarioZh}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish(dlg.lines.map((l) => l.en).join(' '), speechRate)
                  }
                  className="flex items-center gap-1.5 rounded-lg border border-[#D7E2D6] px-3 py-1.5 text-xs font-medium text-[#1F8A5B] hover:bg-[#EDF7E8]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>连读整段</span>
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {dlg.lines.map((line, lIdx) => (
                  <div
                    key={lIdx}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#ECF1EB] bg-[#F8FAF7] px-4 py-3"
                  >
                    <div>
                      <span className="text-xs font-bold text-[#1F8A5B]">{line.speaker}</span>
                      <p className="mt-0.5 font-display text-sm font-semibold text-[#1D2E25] sm:text-base">
                        {line.en}
                      </p>
                      <p className="mt-0.5 text-xs text-[#586B60]">{line.zh}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakEnglish(line.en, speechRate)}
                        aria-label={`朗读 ${line.speaker} 的台词`}
                        title="听示范朗读"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D7E2D6] bg-white text-[#1F8A5B] hover:bg-[#EDF7E8]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setVoiceTarget({
                            text: line.en,
                            meaningZh: `${line.speaker}：${line.zh}`,
                            mode: 'sentence',
                          })
                        }
                        aria-label={`AI 跟读评测 ${line.speaker} 的台词`}
                        title="AI 跟读打分"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6B85C] bg-[#FFF8E4] text-[#9A6512] hover:bg-[#FCEEC5]"
                      >
                        <Mic className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ── Tab 2.5: Section B Reading & Long Dialogue Quest ── */}
      {currentTab === 'reading' && unit.reading && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#D7E2D6] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#1F8A5B]">{unit.reading.sourceNote}</p>
                <h2 className="mt-1 font-display text-lg font-bold text-[#1D2E25]">
                  {unit.reading.title}
                </h2>
                <p className="mt-1 text-xs text-[#586B60]">{unit.reading.summaryZh}</p>
              </div>
              <div className="flex items-center gap-2">
                {readingDone && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#1F8A5B]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>已通关</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish(
                      unit.reading?.paragraphs.map((p) => p.en).join(' ') ?? '',
                      speechRate
                    )
                  }
                  className="flex items-center gap-1.5 rounded-lg border border-[#D7E2D6] px-3 py-1.5 text-xs font-medium text-[#1F8A5B] hover:bg-[#EDF7E8]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>整篇朗读</span>
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {unit.reading.paragraphs.map((para, pIdx) => (
                <div
                  key={pIdx}
                  className="rounded-xl border border-[#ECF1EB] bg-[#F8FAF7] px-4 py-3.5"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1F8A5B]">
                      {para.label || `第 ${pIdx + 1} 段`}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakEnglish(para.en, speechRate)}
                      aria-label={`朗读 ${para.label || `第 ${pIdx + 1} 段`}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D7E2D6] bg-white text-[#1F8A5B] hover:bg-[#EDF7E8]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed text-[#1D2E25]">{para.en}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#586B60]">{para.zh}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B9E2C7] bg-[#EDF7E8] p-5">
            <div>
              <h3 className="font-display text-base font-bold text-[#1D2E25]">
                读完来挑战「{unit.reading.kindLabel}」理解闯关
              </h3>
              <p className="mt-0.5 text-xs text-[#425B4B] tabular-nums">
                共 {unit.reading.questions.length} 道阅读理解题，左侧可随时对照原文与听朗读。
              </p>
            </div>
            <button
              type="button"
              disabled={isLocked}
              onClick={onStartReading}
              className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#176F48] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {isLocked
                  ? `还需 ${starsNeeded} 星解锁`
                  : readingDone
                  ? '再次挑战阅读'
                  : '开始阅读闯关'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ── Tab 3: Grammar Workshop ── */}
      {currentTab === 'grammar' && (
        <div className="space-y-5">
          {unit.grammarPoints?.map((gp, idx) => (
            <section
              key={idx}
              className="rounded-2xl border border-[#D7E2D6] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1D2E25]">{gp.title}</h2>
                  <p className="mt-1 text-sm text-[#586B60]">{gp.summary}</p>
                </div>
                {grammarDone && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#1F8A5B]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>已通关</span>
                  </span>
                )}
              </div>

              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#1D2E25]">
                {gp.rules.map((r, rIdx) => (
                  <li key={rIdx}>{r}</li>
                ))}
              </ul>

              <div className="mt-5 divide-y divide-[#ECF1EB] rounded-xl border border-[#ECF1EB] bg-[#F8FAF7] px-4">
                {gp.examples.map((ex, eIdx) => (
                  <div
                    key={eIdx}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-display text-sm font-semibold text-[#1D2E25]">{ex.en}</p>
                      <p className="mt-0.5 text-xs text-[#586B60]">{ex.zh}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(ex.en, speechRate)}
                      aria-label="朗读语法例句"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D7E2D6] bg-white text-[#1F8A5B] hover:bg-[#EDF7E8]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {summary.hasGrammarQuiz && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B9E2C7] bg-[#EDF7E8] p-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#1D2E25]">
                  准备好检验本单元语法了吗？
                </h3>
                <p className="mt-0.5 text-xs text-[#425B4B] tabular-nums">
                  共 {unit.grammarQuiz?.length} 道精选题，答对即得金币奖励，错题附详细规律解析。
                </p>
              </div>
              <button
                type="button"
                disabled={isLocked}
                onClick={onStartGrammar}
                className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#176F48] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {isLocked
                    ? `还需 ${starsNeeded} 星解锁`
                    : grammarDone
                    ? '再次挑战语法'
                    : '开始语法闯关'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Tab 4: Phonics & Pronunciation ── */}
      {currentTab === 'phonics' && unit.phonics && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#D7E2D6] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#1D2E25]">
                {unit.phonics.title}
              </h2>
              <div className="flex items-center gap-3">
                {phonicsDone && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#1F8A5B]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>已通关</span>
                  </span>
                )}
                <span className="font-display text-sm font-bold text-[#1F8A5B]">
                  {unit.phonics.symbols}
                </span>
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#586B60]">{unit.phonics.tip}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {unit.phonics.examples.map((ex, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => speakEnglish(ex.word.replace(/[↘↗]/g, ''), speechRate)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-4 py-3 text-left transition-colors hover:border-[#1F8A5B] hover:bg-[#EDF7E8]"
                >
                  <div>
                    <p className="font-display text-base font-bold text-[#1D2E25]">{ex.word}</p>
                    {ex.tip && <p className="mt-0.5 text-xs text-[#586B60]">{ex.tip}</p>}
                  </div>
                  <Volume2 className="h-4 w-4 shrink-0 text-[#1F8A5B]" />
                </button>
              ))}
            </div>
          </section>

          {summary.hasPhonicsQuiz && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B9E2C7] bg-[#EDF7E8] p-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#1D2E25]">
                  听音辨音标小游戏
                </h3>
                <p className="mt-0.5 text-xs text-[#425B4B] tabular-nums">
                  共 {unit.phonicsQuiz?.length} 道听辨题，自动播报示范音，锻炼耳朵抓长短音与重音。
                </p>
              </div>
              <button
                type="button"
                disabled={isLocked}
                onClick={onStartPhonics}
                className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#176F48] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Ear className="h-4 w-4" />
                <span>
                  {isLocked
                    ? `还需 ${starsNeeded} 星解锁`
                    : phonicsDone
                    ? '再次挑战听音'
                    : '开始听音闯关'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      <VoiceChantModal
        open={Boolean(voiceTarget)}
        context="practice"
        targetText={voiceTarget?.text ?? ''}
        phonetic={voiceTarget?.phonetic}
        meaningZh={voiceTarget?.meaningZh}
        mode={voiceTarget?.mode ?? 'word'}
        speechRate={speechRate}
        onApplyResult={(res) => {
          onSpeakingReward?.(res);
          if (res.grade !== 'C') {
            const p = PRONUNCIATION_POWER_TABLE[res.grade];
            setSpeakToast(
              `AI 口语评测 ${res.grade} 级（${res.score} 分）！已获得 +${p.bonusCoins} 枫币 · +${p.bonusExp} EXP，并推进「口语吟唱」任务进度。`
            );
          }
        }}
        onClose={() => setVoiceTarget(null)}
      />
    </div>
  );
}
