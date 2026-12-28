import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  RotateCcw,
  Shield,
  Sparkles,
  Square,
  Swords,
  Volume2,
  X,
} from 'lucide-react';
import type { PronunciationEvalResult } from '../types';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import {
  blobToBase64,
  evaluatePronunciationWithAI,
  pickSupportedAudioMime,
  PRONUNCIATION_POWER_TABLE,
} from '../utils/speakingApi';

export type VoiceChantContext =
  | 'hunt'
  | 'boss'
  | 'party'
  | 'practice'
  | 'tea'
  | 'fashion'
  | 'tower';

interface VoiceChantModalProps {
  open: boolean;
  context: VoiceChantContext;
  targetText: string;
  phonetic?: string;
  meaningZh?: string;
  mode: 'word' | 'sentence';
  speechRate?: number;
  onApplyResult: (result: PronunciationEvalResult) => void;
  onClose: () => void;
}

type ModalPhase = 'idle' | 'recording' | 'evaluating' | 'result';

export function VoiceChantModal({
  open,
  context,
  targetText,
  phonetic,
  meaningZh,
  mode,
  speechRate = 0.92,
  onApplyResult,
  onClose,
}: VoiceChantModalProps) {
  const [phase, setPhase] = useState<ModalPhase>('idle');
  const [micLevel, setMicLevel] = useState<number>(0);
  const [recordSec, setRecordSec] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationEvalResult | null>(null);
  const [applied, setApplied] = useState<boolean>(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const maxTimeoutRef = useRef<number | null>(null);
  const mimeTypeRef = useRef<string>('audio/webm');
  const abortedRef = useRef<boolean>(false);

  const cleanupRecordingHardware = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (maxTimeoutRef.current !== null) {
      window.clearTimeout(maxTimeoutRef.current);
      maxTimeoutRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  useEffect(() => {
    if (!open) {
      abortedRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupRecordingHardware();
      setPhase('idle');
      setErrorMsg(null);
      setResult(null);
      setApplied(false);
      setRecordSec(0);
    } else {
      abortedRef.current = false;
    }
  }, [open, cleanupRecordingHardware]);

  useEffect(() => {
    return () => {
      abortedRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupRecordingHardware();
      stopSpeaking();
    };
  }, [cleanupRecordingHardware]);

  const cancelAndClose = useCallback(() => {
    abortedRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    cleanupRecordingHardware();
    stopSpeaking();
    onClose();
  }, [cleanupRecordingHardware, onClose]);

  const stopRecordingAndEvaluate = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state === 'recording') {
      try {
        mr.stop();
      } catch {
        cleanupRecordingHardware();
        setPhase('idle');
      }
    }
  }, [cleanupRecordingHardware]);

  const startRecording = useCallback(async () => {
    stopSpeaking();
    abortedRef.current = false;
    setErrorMsg(null);
    setResult(null);
    setApplied(false);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('当前浏览器暂不支持麦克风录音，请使用新版 Chrome / Edge / Safari 浏览器。');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (abortedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const mime = pickSupportedAudioMime();
      mimeTypeRef.current = mime;
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      // Live microphone volume visualizer via Web Audio AnalyserNode
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          const tickLevel = () => {
            analyser.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / buf.length);
            setMicLevel(Math.min(100, Math.round(rms * 340)));
            rafRef.current = requestAnimationFrame(tickLevel);
          };
          tickLevel();
        }
      } catch {
        // Visualizer is optional; recording still proceeds
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const elapsedMs = Date.now() - recordStartRef.current;
        const rawChunks = chunksRef.current;
        const usedMime = recorder.mimeType || mimeTypeRef.current || 'audio/webm';
        cleanupRecordingHardware();
        if (abortedRef.current) return;

        if (elapsedMs < 350 || rawChunks.length === 0) {
          setPhase('idle');
          setErrorMsg('录音时间太短，请点击开始后完整大声读出英文再点击停止。');
          return;
        }

        const blob = new Blob(rawChunks, { type: usedMime });
        if (blob.size < 300) {
          setPhase('idle');
          setErrorMsg('没有采集到有效声音，请检查麦克风是否静音后重试。');
          return;
        }

        setPhase('evaluating');
        try {
          const audioBase64 = await blobToBase64(blob);
          if (abortedRef.current) return;
          const evalRes = await evaluatePronunciationWithAI({
            audioBase64,
            mimeType: usedMime,
            targetText,
            mode,
            meaningZh,
          });
          if (abortedRef.current) return;
          setResult(evalRes);
          setPhase('result');
          if (evalRes.grade === 'S') {
            audioEngine.playLevelUp();
          } else if (evalRes.grade === 'A' || evalRes.grade === 'B') {
            audioEngine.playCorrect();
          } else {
            audioEngine.playWrong();
          }
          // In practice mode, immediately award RPG rewards once on A/S/B so user doesn't miss them
          if (context === 'practice') {
            onApplyResult(evalRes);
            setApplied(true);
          }
        } catch (err) {
          if (abortedRef.current) return;
          setPhase('idle');
          setErrorMsg(err instanceof Error ? err.message : 'AI 发音评测失败，请稍后重试。');
        }
      };

      recordStartRef.current = Date.now();
      setRecordSec(0);
      setPhase('recording');
      recorder.start();

      timerRef.current = window.setInterval(() => {
        const sec = (Date.now() - recordStartRef.current) / 1000;
        setRecordSec(Number(sec.toFixed(1)));
      }, 100);

      const maxDurationMs = mode === 'sentence' ? 11_000 : 6_500;
      maxTimeoutRef.current = window.setTimeout(() => {
        stopRecordingAndEvaluate();
      }, maxDurationMs);
    } catch (err) {
      cleanupRecordingHardware();
      setPhase('idle');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg('麦克风权限未开启，请在浏览器地址栏允许麦克风访问后再试。');
      } else if (name === 'NotFoundError') {
        setErrorMsg('未检测到可用的麦克风设备，请连接耳机或麦克风后重试。');
      } else {
        setErrorMsg('无法启动麦克风录音，请检查系统录音权限后重试。');
      }
    }
  }, [cleanupRecordingHardware, context, meaningZh, mode, onApplyResult, stopRecordingAndEvaluate, targetText]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        cancelAndClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cancelAndClose, open]);

  if (!open) return null;

  const power = result ? PRONUNCIATION_POWER_TABLE[result.grade] : null;
  const isLongSentence = mode === 'sentence' || targetText.length > 22;
  const titleText =
    context === 'fashion'
      ? 'AI 穿搭秀英语 T 台宣言'
      : context === 'tower'
      ? 'AI 无尽星塔天籁爆发'
      : context === 'tea'
      ? 'AI 树屋暖茶口语心意'
      : context === 'party'
      ? 'AI 真言密语门吟唱'
      : context === 'boss'
      ? 'AI 真言破盾吟唱'
      : context === 'hunt'
      ? 'AI 声纹魔法吟唱'
      : 'AI 英语口语声纹评测';
  const subtitleText =
    context === 'fashion'
      ? '自信读出你的英文 OOTD 穿搭介绍，评委将根据流利度赠送最高 +12 舞台加分！'
      : context === 'tower'
      ? '大声读出星塔真言释放天籁必杀，瞬间重创本层星塔守卫！'
      : context === 'tea'
      ? '用自然温暖的语气读出这句英语，A/S 级可得额外好感与星尘丝带'
      : context === 'party'
      ? '大声念出真言开启水晶门，评级越高全队增益越强'
      : context === 'boss'
      ? '开口准确读出 Boss 弱点词，评级越高破防与护盾越强'
      : context === 'hunt'
      ? '大声读出当前目标单词，S 级触发 3.0× 天籁秒杀与护盾'
      : '大声朗读英文，由 AI 评估发音准确度与流畅度，达标即领奖励';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#122018]/55 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={titleText}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget && phase !== 'recording' && phase !== 'evaluating') {
          onClose();
        }
      }}
    >
      <div className="animate-pop-in relative flex max-h-[82dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-2xl border border-[#C6DFD2] bg-white shadow-xl">
        {/* Top Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5EDE4] bg-[#F4F9F5] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F8A5B]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{titleText}</span>
            </div>
            {phase !== 'result' && (
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#4D5F53]">
                {subtitleText}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={cancelAndClose}
            aria-label="关闭口语吟唱"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D7E2D6] bg-white text-[#586B60] hover:text-[#1D2E25]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5">
          {/* Target Prompt Card — collapses into a compact strip once Result is shown */}
          {phase === 'result' ? (
            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-display text-sm font-bold leading-snug text-[#1D2E25]">
                  {targetText}
                </p>
                {meaningZh && (
                  <p className="mt-0.5 truncate text-[11px] text-[#586B60]">{meaningZh}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => speakEnglish(targetText, speechRate)}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-[#D7E2D6] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>重听</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] px-3.5 py-3 text-center">
              <p className="text-[11px] font-semibold text-[#586B60]">
                {mode === 'sentence' ? '请大声朗读以下英语句子' : '请大声读出以下目标单词'}
              </p>
              <p
                className={`mt-1 font-display font-extrabold tracking-tight text-[#1D2E25] ${
                  isLongSentence
                    ? 'text-base leading-snug sm:text-lg'
                    : 'text-2xl sm:text-[26px]'
                }`}
              >
                {targetText}
              </p>
              {(phonetic || meaningZh) && (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs text-[#586B60]">
                  {phonetic && <span className="font-mono text-[#4A579E]">{phonetic}</span>}
                  {phonetic && meaningZh && <span aria-hidden="true">·</span>}
                  {meaningZh && <span>{meaningZh}</span>}
                </div>
              )}
              <div className="mt-2.5 flex justify-center">
                <button
                  type="button"
                  disabled={phase === 'recording' || phase === 'evaluating'}
                  onClick={() => speakEnglish(targetText, speechRate)}
                  className="flex items-center gap-1.5 rounded-lg border border-[#D7E2D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] hover:text-[#1F8A5B] disabled:opacity-50"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>听原声示范</span>
                </button>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E8A59C] bg-[#FCEAE7] px-3 py-2 text-xs font-medium text-[#9A2F20]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Recording / Idle / Evaluating Controls */}
          {phase !== 'result' && (
            <div className="mt-4 flex flex-col items-center">
              {phase === 'idle' && (
                <>
                  <button
                    type="button"
                    onClick={startRecording}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1F8A5B] text-white shadow-md transition-transform hover:scale-105 hover:bg-[#176F48] active:scale-95"
                    aria-label="开始录音"
                  >
                    <Mic className="h-6 w-6" />
                  </button>
                  <p className="mt-2 text-xs font-semibold text-[#1D2E25]">
                    点击麦克风开始朗读（读完再次点击结束）
                  </p>
                  <p className="mt-1 text-center text-[11px] leading-snug text-[#586B60] tabular-nums">
                    {context === 'tea'
                      ? 'S 级(90+)：+18 好感+丝带 · A 级(75+)：+12 好感+丝带 · B 级(55+)：+6 好感'
                      : context === 'party'
                      ? 'S 级(90+)：全队满血+增伤×1.40+丝带 · A 级(75+)：增伤×1.25 · B 级(55+)：顺利破印'
                      : 'S 级(90+)：3.0× 秒杀+护盾 · A 级(75+)：2.0× 暴击 · B 级(55+)：1.25× 音波'}
                  </p>
                </>
              )}

              {phase === 'recording' && (
                <>
                  <button
                    type="button"
                    onClick={stopRecordingAndEvaluate}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-[#C94A38] text-white shadow-md transition-transform hover:scale-105 active:scale-95"
                    aria-label="停止录音并评测"
                  >
                    <Square className="h-5 w-5 fill-white" />
                  </button>
                  <p className="mt-2 text-xs font-bold text-[#C94A38] tabular-nums">
                    正在聆听声纹… {recordSec.toFixed(1)}s（读完点红色方块提交）
                  </p>
                  {/* Live Sound Level Meter */}
                  <div className="mt-2.5 w-full max-w-[260px]">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8EFE7]">
                      <div
                        className="h-full rounded-full bg-[#1F8A5B] transition-all duration-75"
                        style={{ width: `${Math.max(8, micLevel)}%` }}
                      />
                    </div>
                  </div>
                </>
              )}

              {phase === 'evaluating' && (
                <div className="flex flex-col items-center py-3">
                  <Loader2 className="h-9 w-9 animate-spin text-[#1F8A5B]" />
                  <p className="mt-2.5 text-sm font-bold text-[#1D2E25]">
                    AI 语音导师正在精细分析你的发音…
                  </p>
                  <p className="mt-0.5 text-xs text-[#586B60]">
                    正在评估音素准确度、节奏流畅度与声纹威力等级
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Result Evaluation Card */}
          {phase === 'result' && result && power && (
            <div className="mt-3 space-y-2.5">
              {/* Grade & Total Score */}
              <div
                className="flex items-center gap-3 rounded-xl border px-3.5 py-2.5"
                style={{
                  borderColor: power.borderColor,
                  backgroundColor: power.softBg,
                }}
              >
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-2xl font-black text-white shadow-xs"
                  style={{ backgroundColor: power.color }}
                >
                  {result.grade}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span
                      className="font-display text-base font-extrabold"
                      style={{ color: power.color }}
                    >
                      {power.spellName}
                    </span>
                    <span className="text-xs font-extrabold text-[#1D2E25] tabular-nums">
                      {result.score} / 100
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-[#4D5F53]">
                    {result.feedbackZh}
                  </p>
                </div>
              </div>

              {/* 3-Dimension Score Bars */}
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                {[
                  { label: '准确度', val: result.accuracy },
                  { label: '流畅度', val: result.fluency },
                  { label: '完整度', val: result.completeness },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg border border-[#E2EAE1] bg-[#F8FAF7] px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#586B60]">
                      <span>{m.label}</span>
                      <span className="font-bold text-[#1D2E25]">{m.val}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#DCE5DA]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${m.val}%`,
                          backgroundColor:
                            m.val >= 85 ? '#1F8A5B' : m.val >= 65 ? '#D98218' : '#C94A38',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Heard Text + Tricky Words + Effect */}
              <div className="rounded-lg border border-[#E5EDE4] bg-white px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[#586B60]">
                  <span className="line-clamp-2">
                    AI 听到：
                    <strong className="ml-1 font-semibold text-[#1D2E25]">
                      {result.heardText ? `“${result.heardText}”` : '（未检测到清晰语音）'}
                    </strong>
                  </span>
                  {result.mispronouncedWords.length > 0 && (
                    <span className="font-semibold text-[#C94A38]">
                      需留意：{result.mispronouncedWords.join(' / ')}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 border-t border-[#ECF1EB] pt-1.5 font-semibold text-[#1D2E25]">
                  {context === 'boss' ? (
                    <Shield className="h-3.5 w-3.5 shrink-0 text-[#D98218]" />
                  ) : (
                    <Swords className="h-3.5 w-3.5 shrink-0 text-[#1F8A5B]" />
                  )}
                  <span className="leading-snug">
                    {context === 'tea'
                      ? result.grade === 'S'
                        ? 'S 级流利自然！好感额外 +18 · 星尘丝带 ×1'
                        : result.grade === 'A'
                        ? 'A 级温柔清晰！好感额外 +12 · 星尘丝带 ×1'
                        : result.grade === 'B'
                        ? 'B 级真诚表达！好感额外 +6'
                        : '没关系呀～再听一次示范跟读，或者直接返回继续茶会'
                      : context === 'practice'
                      ? result.grade === 'C'
                        ? '再听示范重读一次，达 B/A/S 级即可领枫币与 EXP'
                        : `达标奖励：+${power.bonusCoins} 枫币 · +${power.bonusExp} EXP`
                      : context === 'party'
                      ? result.grade === 'S'
                        ? 'S 级天籁破印！全队回满 + Boss 增伤 ×1.40 + 丝带 ×1'
                        : result.grade === 'A'
                        ? 'A 级清晰破印！全队回血 + Boss 增伤 ×1.25'
                        : result.grade === 'B'
                        ? 'B 级成功共鸣！水晶门开启 + Boss 增伤 ×1.12'
                        : '差一点就共鸣成功啦！先听示范再读一遍，不扣血哦'
                      : `战场效果：${power.summary}`}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions for Result Phase */}
        {phase === 'result' && result && power && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#ECF1EB] bg-[#FAFDF9] px-4 py-2.5">
            <button
              type="button"
              onClick={startRecording}
              className="flex items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D2E25] hover:bg-[#F3F7F2]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{result.grade === 'C' ? '重新朗读' : '再读冲 S 级'}</span>
            </button>

            {context !== 'practice' ? (
              <button
                type="button"
                onClick={() => {
                  if (!applied) {
                    onApplyResult(result);
                    setApplied(true);
                  }
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors"
                style={{ backgroundColor: result.grade === 'C' ? '#586B60' : power.color }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {result.grade === 'C'
                    ? '返回'
                    : context === 'tea'
                    ? '送出口语心意'
                    : context === 'party'
                    ? '应用破印效果'
                    : `释放「${power.spellName}」`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#1F8A5B] px-4 py-2 text-xs font-bold text-white hover:bg-[#176F48]"
              >
                完成评测
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
