import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Languages,
  Loader2,
  MessageCircleHeart,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { PartnerId, WeatherId } from '../types';
import { PARTY_COMPANIONS } from '../data/partyAtelierData';
import { WEATHER_BY_ID } from '../data/deepExpansionData';
import { PARTNER_PORTRAIT_URLS } from '../data/illustratedAssets';
import {
  sendAiPartnerChat,
  sendAiPartnerVoiceChat,
  type AiPartnerChatResponse,
  type AiPartnerChatTurn,
  type AiPartnerVoiceChatResponse,
} from '../utils/aiApi';
import { blobToBase64, pickSupportedAudioMime } from '../utils/speakingApi';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';

interface ChatMessageItem {
  id: string;
  role: 'user' | 'partner';
  text: string;
  isVoice?: boolean;
  pronunciationScore?: number;
  replyZh?: string;
  coachTipZh?: string;
  upgradedEn?: string;
  praiseTag?: string;
  score?: number;
}

interface TreehouseAiChatPanelProps {
  selectedPartnerId: PartnerId;
  onSelectPartner: (id: PartnerId) => void;
  activeWeatherId: WeatherId;
  speechRate: number;
  customNickname?: string;
  onPartnerReply?: (enText: string, moodTag: string) => void;
  onAiChatReward?: (partnerId: PartnerId, score: number, isVoice?: boolean) => void;
}

const CHAT_TOPICS = [
  {
    id: 'weather',
    label: '今日浮岛天气',
    promptTopic: 'Floating island weather & cozy treehouse afternoon',
    starters: [
      'The weather on our island feels so cozy today!',
      'What do you like to do on a day like this?',
      'Let us drink some warm tea by the window.',
    ],
  },
  {
    id: 'food',
    label: '树屋美食与甜点',
    promptTopic: 'Favorite snacks, desserts, and drinks in the treehouse cafe',
    starters: [
      'I really like sweet cakes and warm milk tea!',
      'Can you recommend a special snack for me?',
      'What is your favorite food after an adventure?',
    ],
  },
  {
    id: 'school',
    label: '初中校园趣事',
    promptTopic: 'Junior high school life, favorite subjects, and friends',
    starters: [
      'My favorite subject at school is English because it is fun.',
      'I had a very interesting day with my classmates today!',
      'How do you remember new English words easily?',
    ],
  },
  {
    id: 'adventure',
    label: '下一站浮岛冒险',
    promptTopic: 'Planning the next floating island adventure and exploring new places',
    starters: [
      'I want to explore the Starlight Tower next!',
      'Which floating island do you like best?',
      'Let us go on a new adventure together tomorrow!',
    ],
  },
];

const PARTNER_OPENINGS: Record<PartnerId, { en: string; zh: string }> = {
  luna: {
    en: 'Welcome back to our cozy treehouse! Type or tap the microphone to chat with me in English!',
    zh: '欢迎回到温暖的树屋！打字或直接点击麦克风开口说英语，跟我聊聊今天的趣事吧！',
  },
  moko: {
    en: 'Hey friend! I just baked fresh honey cookies! Tap the mic or type to tell me a fun story in English!',
    zh: '嘿小伙伴！我刚烤好蜂蜜曲奇！点击麦克风语音直聊或打字，跟我分享一件好玩的事吧！',
  },
  kuri: {
    en: 'What a refreshing breeze up here! Try speaking or typing a short English sentence about your day.',
    zh: '树屋这阵微风真舒服呀！试试按麦克风开口或打字，用英语告诉我你今天过得怎么样吧。',
  },
};

function PartnerPortrait({
  partnerId,
  name,
  fallbackColor,
  sizeClass = 'h-10 w-10',
}: {
  partnerId: PartnerId;
  name: string;
  fallbackColor: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold text-white shadow-2xs ${sizeClass}`}
        style={{ backgroundColor: fallbackColor }}
      >
        {name.slice(0, 1)}
      </div>
    );
  }
  return (
    <img
      src={PARTNER_PORTRAIT_URLS[partnerId]}
      alt={`${name} 伙伴立绘`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-xl border border-white/80 object-cover shadow-2xs ${sizeClass}`}
    />
  );
}

export function TreehouseAiChatPanel({
  selectedPartnerId,
  onSelectPartner,
  activeWeatherId,
  speechRate,
  customNickname,
  onPartnerReply,
  onAiChatReward,
}: TreehouseAiChatPanelProps) {
  const [topicId, setTopicId] = useState<string>(CHAT_TOPICS[0].id);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showZh, setShowZh] = useState(true);
  const [rewardToast, setRewardToast] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  // Voice recording hardware refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordStartRef = useRef<number>(0);
  const recordTimerRef = useRef<number | null>(null);
  const recordMaxTimeoutRef = useRef<number | null>(null);
  const mimeTypeRef = useRef<string>('audio/webm');
  const voiceAbortedRef = useRef<boolean>(false);

  const cleanupRecording = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recordMaxTimeoutRef.current !== null) {
      window.clearTimeout(recordMaxTimeoutRef.current);
      recordMaxTimeoutRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setRecording(false);
    setRecordSec(0);
  }, []);

  const abortRecording = useCallback(() => {
    voiceAbortedRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    cleanupRecording();
  }, [cleanupRecording]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
      abortRecording();
      stopSpeaking();
    };
  }, [abortRecording]);

  const partner =
    PARTY_COMPANIONS.find((p) => p.id === selectedPartnerId) ?? PARTY_COMPANIONS[0];
  const currentTopic = CHAT_TOPICS.find((t) => t.id === topicId) ?? CHAT_TOPICS[0];
  const weatherDef = WEATHER_BY_ID[activeWeatherId] ?? WEATHER_BY_ID.sunny_meadow;

  // Initialize greeting whenever partner changes and invalidate in-flight requests / recording
  useEffect(() => {
    requestSeqRef.current += 1;
    abortRecording();
    setSending(false);
    const opening = PARTNER_OPENINGS[selectedPartnerId];
    setMessages([
      {
        id: `open-${selectedPartnerId}`,
        role: 'partner',
        text: opening.en,
        replyZh: opening.zh,
      },
    ]);
    setErrorMsg(null);
    setRewardToast(null);
    return () => {
      stopSpeaking();
    };
  }, [selectedPartnerId, abortRecording]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, recording]);

  const buildTopicPrompt = () =>
    `${currentTopic.promptTopic}${
      customNickname ? ` (Call the player "${customNickname}" affectionately if natural)` : ''
    }`;

  const handleSend = async (customText?: string) => {
    const text = (customText ?? inputText).trim();
    if (!text || sending || recording) return;

    const seq = ++requestSeqRef.current;
    const activePartnerId = selectedPartnerId;
    audioEngine.playClick();
    setErrorMsg(null);
    setRewardToast(null);

    const priorHistory: AiPartnerChatTurn[] = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));
    const userMsg: ChatMessageItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInputText('');
    setSending(true);

    try {
      const res: AiPartnerChatResponse = await sendAiPartnerChat({
        partnerId: activePartnerId,
        topic: buildTopicPrompt(),
        weatherNameZh: weatherDef.nameZh,
        history: priorHistory,
        userMessage: text,
      });

      if (!mountedRef.current || seq !== requestSeqRef.current) return;

      const partnerMsg: ChatMessageItem = {
        id: `p-${Date.now()}`,
        role: 'partner',
        text: res.replyEn,
        replyZh: res.replyZh,
        coachTipZh: res.coachTipZh,
        upgradedEn: res.upgradedEn,
        praiseTag: res.praiseTag,
        score: res.score,
      };
      setMessages((prev) => [...prev, partnerMsg]);
      audioEngine.playStar();
      speakEnglish(res.replyEn, speechRate);
      onPartnerReply?.(res.replyEn, res.praiseTag || '开心回应');
      onAiChatReward?.(activePartnerId, res.score, false);
      setRewardToast(
        `${partner.name} 超喜欢你的表达（${res.praiseTag} · ${res.score}分）！好感 +${
          res.score >= 88 ? 14 : res.score >= 75 ? 10 : 8
        } · 枫币 +15 · EXP +25`
      );
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      const msg = err instanceof Error ? err.message : 'AI 伙伴暂时走神了，请稍后再试。';
      setErrorMsg(msg);
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      if (!customText) setInputText(text);
      audioEngine.playWrong();
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setSending(false);
      }
    }
  };

  const stopVoiceAndSend = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state === 'recording') {
      try {
        mr.stop();
      } catch {
        cleanupRecording();
      }
    }
  }, [cleanupRecording]);

  const startVoiceRecording = async () => {
    if (sending || recording) return;
    stopSpeaking();
    voiceAbortedRef.current = false;
    setErrorMsg(null);
    setRewardToast(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('当前浏览器暂不支持麦克风录音，请使用新版 Chrome / Edge / Safari 或直接打字聊天。');
      return;
    }

    const activePartnerId = selectedPartnerId;
    const priorHistory: AiPartnerChatTurn[] = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));
    const topicPrompt = buildTopicPrompt();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (voiceAbortedRef.current || !mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const mime = pickSupportedAudioMime();
      mimeTypeRef.current = mime;
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const elapsedMs = Date.now() - recordStartRef.current;
        const rawChunks = chunksRef.current;
        const usedMime = recorder.mimeType || mimeTypeRef.current || 'audio/webm';
        cleanupRecording();
        if (voiceAbortedRef.current || !mountedRef.current) return;

        if (elapsedMs < 400 || rawChunks.length === 0) {
          setErrorMsg('说话时间太短啦，点击麦克风后清晰说出一句英文再点停止。');
          return;
        }
        const blob = new Blob(rawChunks, { type: usedMime });
        if (blob.size < 350) {
          setErrorMsg('没有采集到清晰人声，请检查麦克风后重试。');
          return;
        }

        const seq = ++requestSeqRef.current;
        setSending(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          if (!mountedRef.current || seq !== requestSeqRef.current) return;

          const res: AiPartnerVoiceChatResponse = await sendAiPartnerVoiceChat({
            partnerId: activePartnerId,
            topic: topicPrompt,
            weatherNameZh: weatherDef.nameZh,
            history: priorHistory,
            audioBase64,
            mimeType: usedMime,
          });
          if (!mountedRef.current || seq !== requestSeqRef.current) return;

          const userVoiceMsg: ChatMessageItem = {
            id: `uv-${Date.now()}`,
            role: 'user',
            text: res.transcriptEn,
            isVoice: true,
            pronunciationScore: res.pronunciationScore,
          };
          const partnerMsg: ChatMessageItem = {
            id: `pv-${Date.now() + 1}`,
            role: 'partner',
            text: res.replyEn,
            replyZh: res.replyZh,
            coachTipZh: res.coachTipZh,
            upgradedEn: res.upgradedEn,
            praiseTag: res.praiseTag,
            score: res.score,
          };
          setMessages((prev) => [...prev, userVoiceMsg, partnerMsg]);
          audioEngine.playLevelUp();
          speakEnglish(res.replyEn, speechRate);
          onPartnerReply?.(res.replyEn, res.praiseTag || '语音直聊');
          onAiChatReward?.(activePartnerId, res.score, true);
          const affinityAdd = (res.score >= 88 ? 14 : res.score >= 75 ? 10 : 8) + 4;
          setRewardToast(
            `语音直聊成功！发音 ${res.pronunciationScore} 分 · ${res.praiseTag}！好感 +${affinityAdd} · 枫币 +22 · EXP +35`
          );
        } catch (err) {
          if (!mountedRef.current || seq !== requestSeqRef.current) return;
          setErrorMsg(err instanceof Error ? err.message : '语音直聊失败，请稍后重试。');
          audioEngine.playWrong();
        } finally {
          if (mountedRef.current && seq === requestSeqRef.current) {
            setSending(false);
          }
        }
      };

      recordStartRef.current = Date.now();
      setRecordSec(0);
      setRecording(true);
      audioEngine.playClick();
      recorder.start();

      recordTimerRef.current = window.setInterval(() => {
        const sec = (Date.now() - recordStartRef.current) / 1000;
        setRecordSec(Number(sec.toFixed(1)));
      }, 100);

      recordMaxTimeoutRef.current = window.setTimeout(() => {
        stopVoiceAndSend();
      }, 12_000);
    } catch (err) {
      cleanupRecording();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg('麦克风权限未开启，请在浏览器地址栏允许麦克风访问后再试。');
      } else if (name === 'NotFoundError') {
        setErrorMsg('未检测到可用的麦克风设备，可先打字和伙伴聊天。');
      } else {
        setErrorMsg('无法启动麦克风，请检查系统录音权限后重试。');
      }
    }
  };

  const handleResetChat = () => {
    requestSeqRef.current += 1;
    abortRecording();
    setSending(false);
    audioEngine.playClick();
    stopSpeaking();
    const opening = PARTNER_OPENINGS[selectedPartnerId];
    setMessages([
      {
        id: `open-${selectedPartnerId}-${Date.now()}`,
        role: 'partner',
        text: opening.en,
        replyZh: opening.zh,
      },
    ]);
    setErrorMsg(null);
    setRewardToast(null);
  };

  return (
    <div className="mt-5 space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-[#CFE0D2] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <PartnerPortrait
              partnerId={selectedPartnerId}
              name={partner.name}
              fallbackColor={partner.primaryColor}
              sizeClass="h-12 w-12"
            />
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#1D2E25]">
                <MessageCircleHeart className="h-4 w-4 text-[#1F8A5B]" />
                <span>AI 语音 / 文字自由陪练 · 与 {partner.name} 聊天</span>
              </div>
              <p className="mt-0.5 text-xs text-[#586B60]">
                支持「麦克风语音直聊」与「打字聊天」，{partner.name} 会结合「{weatherDef.nameZh}」自然接话并点评发音与表达！
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowZh((v) => !v)}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4DEC9] bg-[#F8FAF7] px-2.5 py-1.5 text-xs font-semibold text-[#4D5F53] hover:text-[#1D2E25]"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{showZh ? '隐藏译文' : '显示译文'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetChat}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4DEC9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#586B60] hover:text-[#1D2E25]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>新对话</span>
            </button>
          </div>
        </div>

        {/* Partner Switcher + Topic Selector */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECF2EB] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#6A7B70]">陪练伙伴：</span>
            {PARTY_COMPANIONS.map((p) => {
              const pId = p.id as PartnerId;
              const active = pId === selectedPartnerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    onSelectPartner(pId);
                  }}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#1F8A5B] text-white'
                      : 'border border-[#DCE5DA] bg-[#F8FAF7] text-[#4D5F53] hover:border-[#1F8A5B]'
                  }`}
                >
                  <PartnerPortrait
                    partnerId={pId}
                    name={p.name}
                    fallbackColor={p.primaryColor}
                    sizeClass="h-5 w-5 rounded-md"
                  />
                  <span>
                    {p.name} ({p.enName})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#6A7B70]">聊天气氛：</span>
            {CHAT_TOPICS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setTopicId(t.id);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  topicId === t.id
                    ? 'bg-[#FFF5E2] text-[#9A5B0B] ring-1 ring-[#E8C587]'
                    : 'bg-[#F5F8F4] text-[#586B60] hover:bg-[#ECF3EB]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reward Banner */}
      {rewardToast && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BFE3CE] bg-[#EFF9F3] px-3.5 py-2 text-xs font-bold text-[#176844]">
          <Sparkles className="h-4 w-4 shrink-0 text-[#1F8A5B]" />
          <span>{rewardToast}</span>
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#F2C6B8] bg-[#FFF5F2] px-3.5 py-2.5 text-xs font-semibold text-[#A43A22]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Transcript Container */}
      <div
        ref={scrollRef}
        className="max-h-[380px] space-y-3 overflow-y-auto rounded-2xl border border-[#DCE5DA] bg-[#F9FBF8] p-4"
      >
        {messages.map((m) => {
          if (m.role === 'user') {
            return (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#1F8A5B] px-4 py-2.5 text-sm font-medium text-white shadow-2xs">
                  {m.isVoice && (
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#D2F5E3] tabular-nums">
                      <Mic className="h-3 w-3 shrink-0" />
                      <span>语音直聊</span>
                      {typeof m.pronunciationScore === 'number' && (
                        <span>· 发音 {m.pronunciationScore} 分</span>
                      )}
                    </div>
                  )}
                  <p className="font-en leading-relaxed">{m.text}</p>
                </div>
              </div>
            );
          }
          return (
            <div key={m.id} className="flex items-start gap-2.5">
              <PartnerPortrait
                partnerId={selectedPartnerId}
                name={partner.name}
                fallbackColor={partner.primaryColor}
                sizeClass="mt-0.5 h-9 w-9"
              />
              <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-[#DCE5DA] bg-white px-4 py-3 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#1F8A5B]">
                      <span>
                        {partner.name} · {partner.enName}
                      </span>
                      {m.praiseTag && (
                        <span className="rounded-md bg-[#FFF5E2] px-1.5 py-0.5 text-[10px] text-[#9A5B0B] tabular-nums">
                          {m.praiseTag}
                          {typeof m.score === 'number' ? ` · ${m.score}分` : ''}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-en text-sm font-semibold leading-relaxed text-[#1D2E25]">
                      {m.text}
                    </p>
                    {showZh && m.replyZh && (
                      <p className="mt-1 text-xs leading-relaxed text-[#5C7064]">{m.replyZh}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglish(m.text, speechRate)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE5DA] bg-[#F7FAF6] text-[#1F8A5B] hover:bg-[#EAF5EE]"
                    aria-label="朗读伙伴回复"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Gentle Coaching & Natural Upgrade Box */}
                {(m.coachTipZh || m.upgradedEn) && (
                  <div className="mt-2.5 rounded-xl border border-[#E7E3F4] bg-[#FAF8FF] px-3 py-2 text-xs">
                    {m.coachTipZh && (
                      <p className="font-semibold text-[#533A7E]">
                        💡 贴心小提示：{m.coachTipZh}
                      </p>
                    )}
                    {m.upgradedEn && (
                      <div className="mt-1 flex items-center justify-between gap-2 text-[#2E4538]">
                        <span className="font-en font-bold">✨ 更地道表达：{m.upgradedEn}</span>
                        <button
                          type="button"
                          onClick={() => speakEnglish(m.upgradedEn!, speechRate)}
                          className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#6F42A3] ring-1 ring-[#DDD2F2] hover:bg-[#F3EEFC]"
                        >
                          听一听
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs font-bold text-[#586B60]">
            <Loader2 className="h-4 w-4 animate-spin text-[#1F8A5B]" />
            <span>{partner.name} 正在聆听并组织温暖的英语回复…</span>
          </div>
        )}
      </div>

      {/* Starter Chips + Voice & Text Composer */}
      <div className="rounded-2xl border border-[#DCE5DA] bg-white p-4 shadow-xs">
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[#6A7B70]">灵感开场白（点击即发）：</span>
          {currentTopic.starters.map((s) => (
            <button
              key={s}
              type="button"
              disabled={sending || recording}
              onClick={() => void handleSend(s)}
              className="rounded-lg border border-[#DCE5DA] bg-[#F7FAF6] px-2.5 py-1 text-left font-en text-xs font-semibold text-[#2E4538] transition hover:border-[#1F8A5B] hover:bg-[#EEF8F2] disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>

        {recording ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAB5AC] bg-[#FFF5F3] px-4 py-2.5">
            <div className="flex items-center gap-2.5 text-xs font-extrabold text-[#B83220] tabular-nums">
              <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[#C94A38]" />
              <span>正在录音（英语语音直聊）… {recordSec.toFixed(1)}s / 12.0s</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={abortRecording}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D7E2D6] bg-white px-3 py-1.5 text-xs font-bold text-[#586B60] hover:text-[#1D2E25]"
              >
                <X className="h-3.5 w-3.5" />
                <span>取消</span>
              </button>
              <button
                type="button"
                onClick={stopVoiceAndSend}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#C94A38] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#AA3B2B]"
              >
                <Square className="h-3 w-3 fill-white" />
                <span>说完并发送</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              disabled={sending}
              onClick={() => void startVoiceRecording()}
              title="点击开始语音直聊（直接用英语和伙伴说话，额外 +4 好感与奖励）"
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#C6DFD2] bg-[#EFF9F3] px-3.5 py-2 text-xs font-extrabold text-[#176844] transition-colors hover:border-[#1F8A5B] hover:bg-[#E1F3E8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mic className="h-4 w-4 shrink-0 text-[#1F8A5B]" />
              <span>语音直聊</span>
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              maxLength={280}
              disabled={sending}
              placeholder="点击左侧「语音直聊」开口说英语，或在此直接输入英文句子…"
              className="min-h-[44px] flex-1 rounded-xl border border-[#CFDCD0] bg-[#FAFDF9] px-3.5 py-2 font-en text-sm text-[#1D2E25] placeholder:font-sans placeholder:text-[#86978C] focus:border-[#1F8A5B] focus:outline-none"
            />

            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1F8A5B] px-4 py-2 text-sm font-extrabold text-white transition hover:bg-[#176F48] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>发送</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
