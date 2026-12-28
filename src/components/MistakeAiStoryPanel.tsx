import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenText,
  CheckCircle2,
  Languages,
  Loader2,
  Sparkles,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type { MistakeRecord } from '../types';
import { generateAiMistakeStory, type AiMistakeStoryResponse } from '../utils/aiApi';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';

interface MistakeAiStoryPanelProps {
  records: MistakeRecord[];
  speechRate: number;
  onPurifyCorrect: (vocabId: string) => { purifiedNow: boolean; streakAfter: number };
  onStoryComplete?: (correctCount: number) => void;
  onClose: () => void;
}

function renderHighlightedParagraph(text: string, targetWords: string[]) {
  if (!targetWords.length) return text;
  const escaped = targetWords
    .map((w) => w.trim())
    .filter(Boolean)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) return text;
  const regex = new RegExp(`(\\b(?:${escaped.join('|')})\\b)`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const isMatch = targetWords.some((w) => w.toLowerCase() === part.toLowerCase());
    if (isMatch) {
      return (
        <mark
          key={`${part}-${idx}`}
          className="rounded-md bg-[#FEF08A]/70 px-1 py-0.5 font-extrabold text-[#1E3328]"
        >
          {part}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function MistakeAiStoryPanel({
  records,
  speechRate,
  onPurifyCorrect,
  onStoryComplete,
  onClose,
}: MistakeAiStoryPanelProps) {
  // Default select up to 4 priority words
  const initialSelected = useMemo(
    () => records.slice(0, Math.min(4, records.length)).map((r) => r.vocabId),
    [records]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelected);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [story, setStory] = useState<AiMistakeStoryResponse | null>(null);
  const [showZh, setShowZh] = useState(true);
  const [solvedMap, setSolvedMap] = useState<Record<string, boolean>>({});
  const [wrongMsgMap, setWrongMsgMap] = useState<Record<string, string>>({});
  const [purifiedNotes, setPurifiedNotes] = useState<string[]>([]);
  const [completedAwarded, setCompletedAwarded] = useState(false);
  const [storyRecords, setStoryRecords] = useState<MistakeRecord[]>([]);
  const genSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeaking();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      mountedRef.current = false;
      genSeqRef.current += 1;
      window.removeEventListener('keydown', onKeyDown);
      stopSpeaking();
    };
  }, [onClose]);

  const selectedRecords = useMemo(
    () => records.filter((r) => selectedIds.includes(r.vocabId)),
    [records, selectedIds]
  );

  const toggleSelect = (vocabId: string) => {
    audioEngine.playClick();
    setSelectedIds((prev) => {
      const validPrev = prev.filter((id) => records.some((r) => r.vocabId === id));
      if (validPrev.includes(vocabId)) {
        return validPrev.filter((id) => id !== vocabId);
      }
      if (validPrev.length >= 5) return validPrev;
      return [...validPrev, vocabId];
    });
  };

  const handleGenerate = async () => {
    if (selectedRecords.length < 2 || loading) return;
    const seq = ++genSeqRef.current;
    const snapshot = [...selectedRecords];
    audioEngine.playClick();
    setLoading(true);
    setErrorMsg(null);
    setStory(null);
    setStoryRecords(snapshot);
    setSolvedMap({});
    setWrongMsgMap({});
    setPurifiedNotes([]);
    setCompletedAwarded(false);

    try {
      const res = await generateAiMistakeStory(
        snapshot.map((r) => ({
          word: r.word,
          meaning: r.meaning,
          pos: r.pos,
        }))
      );
      if (!mountedRef.current || seq !== genSeqRef.current) return;
      setStory(res);
      audioEngine.playStar();
    } catch (err) {
      if (!mountedRef.current || seq !== genSeqRef.current) return;
      const msg = err instanceof Error ? err.message : 'AI 编织微故事失败，请稍后再试。';
      setErrorMsg(msg);
      audioEngine.playWrong();
    } finally {
      if (mountedRef.current && seq === genSeqRef.current) {
        setLoading(false);
      }
    }
  };

  const handleSpeakStory = () => {
    if (!story) return;
    const fullText = [story.titleEn, ...story.paragraphs.map((p) => p.en)].join('. ');
    speakEnglish(fullText, speechRate);
  };

  const handlePickOption = (blankId: string, option: string, answerWord: string, hintZh: string) => {
    if (solvedMap[blankId]) return;
    const isCorrect = option.trim().toLowerCase() === answerWord.trim().toLowerCase();
    if (isCorrect) {
      const nextSolved = { ...solvedMap, [blankId]: true };
      setSolvedMap(nextSolved);
      setWrongMsgMap((prev) => {
        const copy = { ...prev };
        delete copy[blankId];
        return copy;
      });

      // Match against the snapshotted story records (so purifying blank #1 doesn't drop remaining records)
      const ansLower = answerWord.trim().toLowerCase();
      const searchPool = storyRecords.length > 0 ? storyRecords : selectedRecords;
      const matched =
        searchPool.find((r) => r.word.trim().toLowerCase() === ansLower) ??
        searchPool.find((r) => {
          const w = r.word.trim().toLowerCase();
          return w.length >= 3 && (ansLower.startsWith(w) || w.startsWith(ansLower));
        });
      if (matched) {
        const res = onPurifyCorrect(matched.vocabId);
        if (res.purifiedNow) {
          setPurifiedNotes((prev) => [
            ...prev,
            `「${matched.word}」已完成净化，化作星光萤火虫飞回树屋！`,
          ]);
        }
      }

      const totalBlanks = story?.blanks.length ?? 0;
      const solvedCount = Object.values(nextSolved).filter(Boolean).length;
      if (totalBlanks > 0 && solvedCount >= totalBlanks && !completedAwarded) {
        setCompletedAwarded(true);
        audioEngine.playVictory();
        onStoryComplete?.(solvedCount);
      } else {
        audioEngine.playStar();
      }
    } else {
      audioEngine.playWrong();
      setWrongMsgMap((prev) => ({
        ...prev,
        [blankId]: `差一点！提示：${hintZh}`,
      }));
    }
  };

  const allBlanksSolved =
    Boolean(story) &&
    (story?.blanks.length ?? 0) > 0 &&
    Object.values(solvedMap).filter(Boolean).length >= (story?.blanks.length ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18122B]/55 p-4 backdrop-blur-xs"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) {
          stopSpeaking();
          onClose();
        }
      }}
    >
      <div className="animate-pop-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#DFD4F2] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EFEAF8] bg-gradient-to-r from-[#FAF6FF] to-[#FFFDF4] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#7B4FA6] text-white">
              <BookOpenText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#2D2042]">
                AI 专属错题微故事 · 语境净化工坊
              </h3>
              <p className="text-xs text-[#645978]">
                挑选 2–5 个薄弱词，即时编织成一篇浮岛奇遇短文，做完语境填空还能同步净化迷雾精灵！
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#6A7B70] hover:bg-white"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Word Selector */}
          <div className="rounded-2xl border border-[#EAE4F4] bg-[#FAF8FE] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#3E2B5C]">
                1. 选择要编入微故事的错题词（已选 {selectedRecords.length}/5，至少选 2 个）
              </span>
              <button
                type="button"
                disabled={selectedRecords.length < 2 || loading}
                onClick={() => void handleGenerate()}
                className="flex items-center gap-1.5 rounded-xl bg-[#7B4FA6] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#653E8C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>正在编织浮岛故事…</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>{story ? '重新编织一篇' : '生成专属微故事'}</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {records.slice(0, 14).map((rec) => {
                const selected = selectedIds.includes(rec.vocabId);
                return (
                  <button
                    key={rec.vocabId}
                    type="button"
                    onClick={() => toggleSelect(rec.vocabId)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      selected
                        ? 'border-[#7B4FA6] bg-[#7B4FA6] text-white'
                        : 'border-[#DDD6EA] bg-white text-[#3F3554] hover:border-[#9E78C7]'
                    }`}
                  >
                    <span className="font-en">{rec.word}</span>
                    <span className="ml-1.5 opacity-80">{rec.meaning.slice(0, 8)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-[#F2C6B8] bg-[#FFF5F2] px-4 py-3 text-xs font-semibold text-[#A43A22]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Story Reader */}
          {story && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#D8E6DC] bg-[#FBFDFB] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EBF2EC] pb-3">
                  <div>
                    <h4 className="font-en text-lg font-black text-[#1E3328]">{story.titleEn}</h4>
                    {showZh && (
                      <p className="text-xs font-bold text-[#5E7366]">{story.titleZh}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowZh((v) => !v)}
                      className="flex items-center gap-1 rounded-lg border border-[#D4E0D6] bg-white px-2.5 py-1.5 text-xs font-bold text-[#4D5F53]"
                    >
                      <Languages className="h-3.5 w-3.5" />
                      <span>{showZh ? '隐藏中文' : '显示中文'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSpeakStory}
                      className="flex items-center gap-1 rounded-lg bg-[#1F8A5B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#176F48]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>朗读全文</span>
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  {story.paragraphs.map((p, idx) => (
                    <div key={idx} className="space-y-1">
                      <p className="font-en text-sm leading-relaxed text-[#1E3328]">
                        {renderHighlightedParagraph(p.en, story.targetWords)}
                      </p>
                      {showZh && (
                        <p className="text-xs leading-relaxed text-[#64786C]">{p.zh}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Context Cloze Blanks */}
              {story.blanks.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-[#2D2042]">
                      2. 语境填空挑战（每答对 1 题同步推进该词净化！）
                    </h4>
                    <span className="text-xs font-bold text-[#6F42A3] tabular-nums">
                      已攻克 {Object.values(solvedMap).filter(Boolean).length}/{story.blanks.length}
                    </span>
                  </div>

                  {story.blanks.map((b, idx) => {
                    const solved = Boolean(solvedMap[b.id]);
                    return (
                      <div
                        key={b.id}
                        className={`rounded-2xl border p-3.5 ${
                          solved
                            ? 'border-[#BCE3CB] bg-[#F2FBF5]'
                            : 'border-[#E4DDF0] bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-en text-sm font-bold text-[#1E3328]">
                            {idx + 1}. {b.sentenceWithBlank}
                          </p>
                          {solved && (
                            <span className="flex shrink-0 items-center gap-1 text-xs font-extrabold text-[#1F8A5B]">
                              <CheckCircle2 className="h-4 w-4" />
                              {b.answerWord}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-[#6B6180]">语境提示：{b.hintZh}</p>

                        {wrongMsgMap[b.id] && (
                          <p className="mt-1.5 text-xs font-bold text-[#B34326]">
                            {wrongMsgMap[b.id]}
                          </p>
                        )}

                        {!solved && (
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {b.options.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  handlePickOption(b.id, opt, b.answerWord, b.hintZh)
                                }
                                className="min-h-[38px] rounded-xl border border-[#DCD4EA] bg-[#FAF8FE] px-3.5 py-1.5 font-en text-xs font-extrabold text-[#2D2042] transition hover:border-[#7B4FA6] hover:bg-[#F1EAFA]"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Completion Celebration */}
              {(allBlanksSolved || purifiedNotes.length > 0) && (
                <div className="rounded-2xl border border-[#BFE3CE] bg-[#EFF9F3] p-4 text-xs text-[#176844]">
                  {allBlanksSolved && (
                    <div className="flex items-center gap-2 font-extrabold">
                      <Sparkles className="h-4 w-4 text-[#1F8A5B]" />
                      <span>
                        太棒啦！微故事语境填空全部通关，额外获得 +30 枫币与 +40 EXP！
                      </span>
                    </div>
                  )}
                  {purifiedNotes.map((note, i) => (
                    <p key={i} className="mt-1 font-semibold">
                      ✨ {note}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
