import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  HelpCircle,
  KeyRound,
  Mic,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Users,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  CraftMaterialsBag,
  DerivedStats,
  PartyCompanionDef,
  PartyQuestDef,
  PronunciationEvalResult,
  PronunciationGrade,
  RpgState,
  UnitData,
  VocabEntry,
} from '../types';
import {
  CRAFT_MATERIAL_META,
  PARTY_COMPANIONS,
  PARTY_QUESTS,
} from '../data/partyAtelierData';
import { audioEngine, speakEnglish } from '../utils/audio';
import { HeroPaperDoll } from './HeroPaperDoll';
import { VoiceChantModal } from './VoiceChantModal';

export interface PartyQuestCompletePayload {
  pqId: string;
  pqTitle: string;
  bossName: string;
  starsEarned: number;
  coinsEarned: number;
  expEarned: number;
  wrongCount: number;
  materials: CraftMaterialsBag;
  companionNames: string[];
  voiceGrade?: PronunciationGrade | null;
}

interface PartyQuestViewProps {
  rpg: RpgState;
  derived: DerivedStats;
  allUnits: UnitData[];
  speechRate: number;
  onWrong: (entry: VocabEntry) => void;
  onPronunciationEval: (result: PronunciationEvalResult) => void;
  onComplete: (payload: PartyQuestCompletePayload) => void;
  onBack: () => void;
}

type PqPhase =
  | 'LOBBY'
  | 'STAGE_1_LISTEN'
  | 'STAGE_2_BRIDGE'
  | 'STAGE_3_VOICE'
  | 'STAGE_4_BOSS';

interface WordTile {
  id: string;
  text: string;
}

interface BossQuestion {
  target: VocabEntry;
  mode: 'en-to-zh' | 'zh-to-en';
  options: Array<{ id: string; label: string; isCorrect: boolean }>;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function cleanMeaningTokens(meaning: string): Set<string> {
  return new Set(
    meaning
      .replace(/[a-zA-Z0-9.()（）[\]【】《》“”"':：;；,，、/\-\s]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

function hasMeaningOverlap(a: VocabEntry, b: VocabEntry): boolean {
  if (a.word.toLowerCase() === b.word.toLowerCase()) return true;
  if (a.meaning.trim() === b.meaning.trim()) return true;
  const setA = cleanMeaningTokens(a.meaning);
  const setB = cleanMeaningTokens(b.meaning);
  for (const tok of setA) {
    if (setB.has(tok)) return true;
  }
  return false;
}

function pickDistractors(target: VocabEntry, pool: VocabEntry[], count: number): VocabEntry[] {
  const candidates = shuffleArray(pool.filter((w) => !hasMeaningOverlap(target, w)));
  const chosen: VocabEntry[] = [];
  for (const cand of candidates) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => !hasMeaningOverlap(c, cand))) {
      chosen.push(cand);
    }
  }
  if (chosen.length < count) {
    for (const fallback of shuffleArray(pool)) {
      if (chosen.length >= count) break;
      if (
        fallback.id !== target.id &&
        !chosen.some((c) => c.id === fallback.id)
      ) {
        chosen.push(fallback);
      }
    }
  }
  return chosen;
}

function extractSpellKeywords(sentence: string): string[] {
  const raw = sentence
    .replace(/[^a-zA-Z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const unique: string[] = [];
  for (const w of raw) {
    const lower = w.toLowerCase();
    if (!unique.includes(lower)) unique.push(lower);
  }
  if (unique.length >= 2) return [unique[0], unique[unique.length - 1]];
  return unique.length === 1 ? [unique[0]] : ['starlight'];
}

export function CompanionPortrait({
  companion,
  size = 64,
  active = false,
}: {
  companion: PartyCompanionDef;
  size?: number;
  active?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className="shrink-0 overflow-visible"
      aria-label={`${companion.name} ${companion.roleTitle}`}
    >
      <circle
        cx="40"
        cy="42"
        r="34"
        fill={active ? '#FFFDF8' : '#F6FAF6'}
        stroke={active ? companion.primaryColor : '#D7E2D6'}
        strokeWidth={active ? '2.5' : '1.8'}
      />

      {/* Hair Back */}
      <ellipse cx="40" cy="44" rx="22" ry="23" fill={companion.hairColor} />

      {/* Body / Cloak */}
      <path
        d="M21 67 C24 53, 56 53, 59 67 Q40 74 21 67 Z"
        fill={companion.primaryColor}
      />
      <path
        d="M32 56 L40 65 L48 56"
        fill="none"
        stroke={companion.accentColor}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Face */}
      <circle cx="40" cy="41" r="16" fill="#FFE6D1" />
      {/* Hair Bangs */}
      <path
        d="M23 39 C25 24, 55 24, 57 39 C51 32, 46 31, 40 33 C34 31, 29 32, 23 39 Z"
        fill={companion.hairColor}
      />
      {/* Eyes & Blush */}
      <circle cx="34" cy="42" r="2.2" fill="#2A2422" />
      <circle cx="46" cy="42" r="2.2" fill="#2A2422" />
      <circle cx="33.3" cy="41.2" r="0.7" fill="#FFFFFF" />
      <circle cx="45.3" cy="41.2" r="0.7" fill="#FFFFFF" />
      <ellipse cx="30" cy="45.5" rx="2.8" ry="1.4" fill="#F29BB0" opacity="0.65" />
      <ellipse cx="50" cy="45.5" rx="2.8" ry="1.4" fill="#F29BB0" opacity="0.65" />
      <path
        d="M37 47 Q40 50 43 47"
        fill="none"
        stroke="#8C5142"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Companion Signature Accessory */}
      {companion.id === 'luna' && (
        <g>
          {/* Flower Cleric Wreath & Star Clip */}
          <path
            d="M24 29 Q40 20 56 29"
            fill="none"
            stroke="#56A868"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="31" cy="25" r="3.4" fill="#F29BB0" />
          <circle cx="40" cy="23" r="3.8" fill="#FFFDF8" stroke="#F4C542" strokeWidth="1.2" />
          <circle cx="49" cy="25" r="3.4" fill="#F29BB0" />
          <circle cx="31" cy="25" r="1.2" fill="#F4C542" />
          <circle cx="49" cy="25" r="1.2" fill="#F4C542" />
        </g>
      )}
      {companion.id === 'moko' && (
        <g>
          {/* Cat Ears & Gold Bell */}
          <polygon points="24,30 28,14 37,25" fill="#483D6B" />
          <polygon points="27,27 29.5,18.5 34.5,25" fill="#F29BB0" />
          <polygon points="56,30 52,14 43,25" fill="#483D6B" />
          <polygon points="53,27 50.5,18.5 45.5,25" fill="#F29BB0" />
          <circle cx="40" cy="60" r="3.2" fill="#F4C542" stroke="#A66D12" strokeWidth="1" />
        </g>
      )}
      {companion.id === 'kuri' && (
        <g>
          {/* Bard Beret & Emerald Feather */}
          <ellipse cx="42" cy="24" rx="16" ry="7" fill="#C87B28" />
          <path
            d="M52 22 C58 14, 65 13, 66 18 C61 20, 57 23, 52 24 Z"
            fill="#66B58B"
          />
          <circle cx="42" cy="17.5" r="2.2" fill="#FFF5DF" />
        </g>
      )}
    </svg>
  );
}

function PartyBossArt({
  visual,
  hurt,
}: {
  visual: PartyQuestDef['bossVisual'];
  hurt: boolean;
}) {
  return (
    <div className={`transition-transform duration-200 ${hurt ? 'scale-95 translate-x-1' : ''}`}>
      <svg width="136" height="136" viewBox="0 0 140 140" className="overflow-visible">
        {/* Soft aura shadow */}
        <ellipse cx="70" cy="124" rx="42" ry="8" fill="#1D2E25" opacity="0.12" />

        {visual === 'clockwork_bear' && (
          <g>
            {/* Wind-up key on back */}
            <rect x="98" y="60" width="16" height="6" rx="3" fill="#E6B85C" stroke="#8C5B16" strokeWidth="1.5" />
            <circle cx="118" cy="56" r="8" fill="none" stroke="#E6B85C" strokeWidth="4" />
            <circle cx="118" cy="70" r="8" fill="none" stroke="#E6B85C" strokeWidth="4" />
            {/* Ears */}
            <circle cx="44" cy="36" r="13" fill="#B57B4C" stroke="#6E4423" strokeWidth="2" />
            <circle cx="44" cy="36" r="6" fill="#F2C8A2" />
            <circle cx="96" cy="36" r="13" fill="#B57B4C" stroke="#6E4423" strokeWidth="2" />
            <circle cx="96" cy="36" r="6" fill="#F2C8A2" />
            {/* Body */}
            <ellipse cx="70" cy="92" rx="33" ry="30" fill="#B57B4C" stroke="#6E4423" strokeWidth="2" />
            <ellipse cx="70" cy="94" rx="20" ry="18" fill="#F7DFC4" />
            {/* Head */}
            <circle cx="70" cy="56" r="27" fill="#C78A58" stroke="#6E4423" strokeWidth="2" />
            <ellipse cx="70" cy="63" rx="12" ry="9" fill="#F7DFC4" />
            {/* Crown */}
            <polygon points="56,31 61,16 70,25 79,16 84,31" fill="#F4C542" stroke="#9B6A12" strokeWidth="1.6" />
            {/* Eyes & Nose */}
            <circle cx="59" cy="52" r="3.4" fill="#2A2422" />
            <circle cx="81" cy="52" r="3.4" fill="#2A2422" />
            <circle cx="58" cy="50.8" r="1.1" fill="#FFF" />
            <circle cx="80" cy="50.8" r="1.1" fill="#FFF" />
            <ellipse cx="70" cy="60" rx="4.2" ry="3" fill="#4A2E1B" />
            {/* Bow-tie */}
            <polygon points="70,79 56,72 56,86" fill="#E0627F" />
            <polygon points="70,79 84,72 84,86" fill="#E0627F" />
            <circle cx="70" cy="79" r="3.5" fill="#F4C542" />
          </g>
        )}

        {visual === 'mist_grimoire' && (
          <g>
            {/* Floating sakura sparkles */}
            <circle cx="24" cy="40" r="5" fill="#F29BB0" opacity="0.8" />
            <circle cx="116" cy="36" r="4" fill="#8CC5F2" opacity="0.85" />
            <circle cx="112" cy="94" r="5" fill="#F4C542" opacity="0.75" />
            {/* Open Grimoire Wings */}
            <path
              d="M70 42 C48 26, 20 34, 16 62 C26 92, 50 96, 70 86 Z"
              fill="#3B6FB6"
              stroke="#204578"
              strokeWidth="2"
            />
            <path
              d="M70 42 C92 26, 120 34, 124 62 C114 92, 90 96, 70 86 Z"
              fill="#3B6FB6"
              stroke="#204578"
              strokeWidth="2"
            />
            {/* Cream Pages */}
            <path d="M68 46 C50 34, 28 40, 24 62 C33 84, 52 88, 68 80 Z" fill="#FFFDF7" />
            <path d="M72 46 C90 34, 112 40, 116 62 C107 84, 88 88, 72 80 Z" fill="#FFFDF7" />
            {/* Cute Spirit Core */}
            <circle cx="70" cy="64" r="19" fill="#E8F1FD" stroke="#3B6FB6" strokeWidth="2.2" />
            <circle cx="63" cy="62" r="3" fill="#204578" />
            <circle cx="77" cy="62" r="3" fill="#204578" />
            <path d="M65 71 Q70 75 75 71" fill="none" stroke="#3B6FB6" strokeWidth="2" strokeLinecap="round" />
            {/* Bookmark Ribbon */}
            <path d="M70 84 L64 114 L70 108 L76 114 Z" fill="#E0627F" />
          </g>
        )}

        {visual === 'crescent_doll' && (
          <g>
            {/* Crescent Moon Halo */}
            <path
              d="M94 24 A44 44 0 1 0 94 110 A33 33 0 1 1 94 24 Z"
              fill="#F6D56A"
              stroke="#C29224"
              strokeWidth="1.6"
            />
            {/* Starry Dress */}
            <path
              d="M44 116 L58 68 L82 68 L96 116 Z"
              fill="#6F4C9E"
              stroke="#462C6B"
              strokeWidth="2"
            />
            <circle cx="66" cy="96" r="2.2" fill="#F6D56A" />
            <circle cx="78" cy="104" r="2" fill="#F29BB0" />
            <circle cx="58" cy="106" r="1.8" fill="#FFF" />
            {/* Head & Silver-Lavender Hair */}
            <circle cx="70" cy="48" r="22" fill="#4E3875" />
            <circle cx="70" cy="50" r="16" fill="#FFEDE0" />
            <path d="M54 47 C58 34, 82 34, 86 47 C78 41, 62 41, 54 47 Z" fill="#4E3875" />
            {/* Eyes */}
            <circle cx="64" cy="51" r="2.6" fill="#3B2A59" />
            <circle cx="76" cy="51" r="2.6" fill="#3B2A59" />
            <circle cx="63.2" cy="50" r="0.9" fill="#FFF" />
            <circle cx="75.2" cy="50" r="0.9" fill="#FFF" />
            <path d="M67 57 Q70 60 73 57" fill="none" stroke="#8C5142" strokeWidth="1.6" strokeLinecap="round" />
            {/* Music Note Accent */}
            <circle cx="108" cy="46" r="4" fill="#7B4FA6" />
            <path d="M112 46 L112 31 L120 29" fill="none" stroke="#7B4FA6" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function PartyQuestView({
  rpg,
  derived,
  allUnits,
  speechRate,
  onWrong,
  onPronunciationEval,
  onComplete,
  onBack,
}: PartyQuestViewProps) {

  const [phase, setPhase] = useState<PqPhase>('LOBBY');
  const [selectedPqId, setSelectedPqId] = useState<string>(PARTY_QUESTS[0].id);
  const [selectedCompIds, setSelectedCompIds] = useState<Array<PartyCompanionDef['id']>>([
    'luna',
    'moko',
  ]);

  const selectedPq = useMemo(
    () => PARTY_QUESTS.find((q) => q.id === selectedPqId) ?? PARTY_QUESTS[0],
    [selectedPqId]
  );

  const companions = useMemo(
    () =>
      selectedCompIds
        .map((id) => PARTY_COMPANIONS.find((c) => c.id === id))
        .filter((c): c is PartyCompanionDef => Boolean(c)),
    [selectedCompIds]
  );

  const hasLuna = selectedCompIds.includes('luna');
  const hasMoko = selectedCompIds.includes('moko');
  const hasKuri = selectedCompIds.includes('kuri');

  // Shared Party Run State
  const maxPartyHp = Math.max(120, Math.round(derived.maxHp * 0.95) + (hasLuna ? 30 : 0));
  const [partyHp, setPartyHp] = useState<number>(maxPartyHp);
  const [synergy, setSynergy] = useState<number>(15);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [dialogue, setDialogue] = useState<{ speakerId: PartyCompanionDef['id']; text: string }>({
    speakerId: 'luna',
    text: PARTY_COMPANIONS[0].greetingZh,
  });

  // Stage 1 State (Listen & Collect 3 Enchanted Pass Cards)
  const [stage1Targets, setStage1Targets] = useState<VocabEntry[]>([]);
  const [stage1Index, setStage1Index] = useState<number>(0);
  const [stage1Options, setStage1Options] = useState<VocabEntry[]>([]);
  const [stage1HintOpen, setStage1HintOpen] = useState<boolean>(false);
  const [stage1Feedback, setStage1Feedback] = useState<{
    chosenId: string;
    correct: boolean;
  } | null>(null);

  // Stage 2 State (Sentence Bridge Tiles)
  const [stage2Index, setStage2Index] = useState<number>(0);
  const [stage2Pool, setStage2Pool] = useState<WordTile[]>([]);
  const [stage2Placed, setStage2Placed] = useState<WordTile[]>([]);
  const [stage2HintVisible, setStage2HintVisible] = useState<boolean>(false);
  const [stage2Status, setStage2Status] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Stage 3 State (AI Voice Gate + Graceful Fallback)
  const [voiceOpen, setVoiceOpen] = useState<boolean>(false);
  const [voiceGrade, setVoiceGrade] = useState<PronunciationGrade | null>(null);
  const [voiceBuff, setVoiceBuff] = useState<number>(1);
  const [bonusStarRibbon, setBonusStarRibbon] = useState<boolean>(false);
  const [gateBroken, setGateBroken] = useState<boolean>(false);
  const [fallbackSpellMode, setFallbackSpellMode] = useState<boolean>(false);
  const [fallbackInputs, setFallbackInputs] = useState<string[]>([]);
  const [fallbackError, setFallbackError] = useState<string | null>(null);

  // Stage 4 State (Co-op Boss Fight)
  const [bossHp, setBossHp] = useState<number>(selectedPq.bossMaxHp);
  const [bossHurt, setBossHurt] = useState<boolean>(false);
  const [bossQuestion, setBossQuestion] = useState<BossQuestion | null>(null);
  const [bossLog, setBossLog] = useState<string>('三人小队站稳阵型！答对词义即可联动伙伴发动协力连击！');
  const [bossLocked, setBossLocked] = useState<boolean>(false);
  const [bossDefeated, setBossDefeated] = useState<boolean>(false);
  const [ultOverlay, setUltOverlay] = useState<{
    ultDmg: number;
    bonusCoins: number;
    ultNames: string;
  } | null>(null);
  const ultBonusCoinsRef = useRef(0);

  const timerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);

  const cancelPendingTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const scheduleAction = useCallback((fn: () => void, delayMs: number) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      fn();
    }, delayMs);
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingTimers();
    };
  }, [cancelPendingTimers]);

  // Build vocabulary pool matching selected PQ's continents (fallback to all units)
  const globalWordPool = useMemo(() => allUnits.flatMap((u) => u.words), [allUnits]);
  const pqWordPool = useMemo(() => {
    const matched = allUnits
      .filter((u) => selectedPq.sourceContinentIds.includes(u.continentId))
      .flatMap((u) => u.words);
    if (matched.length >= 10) return matched;
    return globalWordPool;
  }, [allUnits, globalWordPool, selectedPq]);

  const speakCompanionLine = useCallback(
    (kind: 'cheer' | 'hint' | 'custom', customText?: string, forceId?: PartyCompanionDef['id']) => {
      const list = companions.length > 0 ? companions : [PARTY_COMPANIONS[0]];
      const speaker =
        (forceId ? list.find((c) => c.id === forceId) : undefined) ??
        list[Math.floor(Math.random() * list.length)];
      if (kind === 'custom' && customText) {
        setDialogue({ speakerId: speaker.id, text: customText });
        return;
      }
      const arr = kind === 'cheer' ? speaker.cheerLines : speaker.hintLines;
      const line = arr[Math.floor(Math.random() * arr.length)] ?? speaker.greetingZh;
      setDialogue({ speakerId: speaker.id, text: line });
    },
    [companions]
  );

  const setupStage1Round = useCallback(
    (targets: VocabEntry[], idx: number, pool: VocabEntry[]) => {
      const target = targets[idx];
      if (!target) return;
      const distractorSource = pool.length >= 4 ? pool : globalWordPool;
      const distractors = pickDistractors(target, distractorSource, 3);
      setStage1Index(idx);
      setStage1Options(shuffleArray([target, ...distractors]));
      setStage1HintOpen(false);
      setStage1Feedback(null);
      if (speechTimerRef.current !== null) {
        window.clearTimeout(speechTimerRef.current);
      }
      speechTimerRef.current = window.setTimeout(() => {
        speechTimerRef.current = null;
        speakEnglish(target.word, speechRate);
      }, 160);
    },
    [globalWordPool, speechRate]
  );

  const setupStage2Sentence = useCallback((pq: PartyQuestDef, idx: number) => {
    const task = pq.stage2Sentences[idx];
    if (!task) return;
    const rawTiles: WordTile[] = task.en
      .trim()
      .split(/\s+/)
      .map((text, i) => ({ id: `${idx}-${i}-${text}`, text }));
    // Ensure shuffled order differs from original when >= 2 words
    let shuffled = shuffleArray(rawTiles);
    if (
      rawTiles.length > 1 &&
      shuffled.every((t, i) => t.text === rawTiles[i].text)
    ) {
      shuffled = [...rawTiles.slice(1), rawTiles[0]];
    }
    setStage2Index(idx);
    setStage2Pool(shuffled);
    setStage2Placed([]);
    setStage2HintVisible(false);
    setStage2Status('idle');
  }, []);

  const buildNextBossQuestion = useCallback(
    (pool: VocabEntry[], prevId?: string): BossQuestion | null => {
      if (pool.length === 0) return null;
      const candidates = pool.filter((w) => w.id !== prevId);
      const target =
        candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
      const distractorSource = pool.length >= 4 ? pool : globalWordPool;
      const distractors = pickDistractors(target, distractorSource, 3);
      const mode: 'en-to-zh' | 'zh-to-en' = Math.random() < 0.62 ? 'en-to-zh' : 'zh-to-en';
      const options = shuffleArray(
        [target, ...distractors].map((item) => ({
          id: item.id,
          label: mode === 'en-to-zh' ? item.meaning : item.word,
          isCorrect: item.id === target.id,
        }))
      );
      return { target, mode, options };
    },
    [globalWordPool]
  );

  const startPartyQuest = () => {
    cancelPendingTimers();
    const startHp = Math.max(120, Math.round(derived.maxHp * 0.95) + (hasLuna ? 30 : 0));
    setPartyHp(startHp);
    setSynergy(15);
    setWrongCount(0);
    setVoiceGrade(null);
    setVoiceBuff(1);
    setBonusStarRibbon(false);
    setGateBroken(false);
    setFallbackSpellMode(false);
    setFallbackError(null);
    setBossHp(selectedPq.bossMaxHp);
    setBossDefeated(false);
    setBossLocked(false);
    setUltOverlay(null);
    ultBonusCoinsRef.current = 0;

    const targets = shuffleArray(pqWordPool).slice(0, 3);
    setStage1Targets(targets);
    setPhase('STAGE_1_LISTEN');
    const lead = companions[0] ?? PARTY_COMPANIONS[0];
    setDialogue({
      speakerId: lead.id,
      text: `${lead.greetingZh} 先听清 3 张通行证的英文读音，把它们找出来吧！`,
    });
    setupStage1Round(targets, 0, pqWordPool);
    audioEngine.playPortal();
  };

  const toggleCompanion = (id: PartyCompanionDef['id']) => {
    setSelectedCompIds((prev) => {
      if (prev.includes(id)) {
        // Keep at least 2 companions by swapping with the unselected third one if user tries to unselect
        const other = PARTY_COMPANIONS.find((c) => !prev.includes(c.id));
        return other ? [prev.find((x) => x !== id)!, other.id] : prev;
      }
      return [prev[1] ?? prev[0], id];
    });
  };

  /* ── Stage 1 Handler ───────────────────────────────────────────────────── */
  const handleStage1Pick = (chosen: VocabEntry) => {
    if (stage1Feedback) return;
    const target = stage1Targets[stage1Index];
    if (!target) return;
    const isCorrect = chosen.id === target.id;
    setStage1Feedback({ chosenId: chosen.id, correct: isCorrect });

    if (isCorrect) {
      audioEngine.playCorrect();
      setSynergy((s) => Math.min(100, s + (hasMoko ? 22 : 18)));
      speakCompanionLine('cheer');
      scheduleAction(() => {
        if (stage1Index + 1 < stage1Targets.length) {
          setupStage1Round(stage1Targets, stage1Index + 1, pqWordPool);
        } else {
          // Move to Stage 2
          if (hasLuna) {
            setPartyHp((hp) => Math.min(maxPartyHp, hp + 16));
          }
          setPhase('STAGE_2_BRIDGE');
          setupStage2Sentence(selectedPq, 0);
          speakCompanionLine(
            'custom',
            '3 张通行证全收集啦！接下来踏上机关石板，把英文句子拼完整就能点亮星光桥！'
          );
        }
      }, 720);
    } else {
      audioEngine.playWrong();
      onWrong(target);
      setWrongCount((w) => w + 1);
      const dmg = hasLuna ? 6 : 12;
      setPartyHp((hp) => Math.max(12, hp - dmg));
      speakCompanionLine('hint', undefined, hasLuna ? 'luna' : undefined);
      scheduleAction(() => {
        setStage1Feedback(null);
      }, 780);
    }
  };

  /* ── Stage 2 Handlers ──────────────────────────────────────────────────── */
  const currentStage2Task = selectedPq.stage2Sentences[stage2Index];

  const handleTileTap = (tile: WordTile) => {
    if (stage2Status === 'correct') return;
    setStage2Status('idle');
    setStage2Pool((prev) => prev.filter((t) => t.id !== tile.id));
    setStage2Placed((prev) => [...prev, tile]);
  };

  const handlePlacedRemove = (tile: WordTile) => {
    if (stage2Status === 'correct') return;
    setStage2Status('idle');
    setStage2Placed((prev) => prev.filter((t) => t.id !== tile.id));
    setStage2Pool((prev) => [...prev, tile]);
  };

  const handleStage2Reset = () => {
    if (!currentStage2Task || stage2Status === 'correct') return;
    setStage2Pool(shuffleArray([...stage2Pool, ...stage2Placed]));
    setStage2Placed([]);
    setStage2Status('idle');
  };

  const handleStage2Hint = () => {
    if (!currentStage2Task || stage2Status === 'correct') return;
    setStage2HintVisible(true);
    const expectedWords = currentStage2Task.en.trim().split(/\s+/);
    // Find first mismatch index or next unfilled slot
    let firstMismatch = stage2Placed.findIndex((t, i) => t.text !== expectedWords[i]);
    if (firstMismatch === -1) firstMismatch = stage2Placed.length;
    if (firstMismatch < expectedWords.length) {
      const neededWord = expectedWords[firstMismatch];
      // Return mismatched suffix to pool first
      const kept = stage2Placed.slice(0, firstMismatch);
      const returned = stage2Placed.slice(firstMismatch);
      const mergedPool = [...stage2Pool, ...returned];
      const matchIdx = mergedPool.findIndex((t) => t.text === neededWord);
      if (matchIdx !== -1) {
        const picked = mergedPool[matchIdx];
        const nextPool = mergedPool.filter((_, i) => i !== matchIdx);
        setStage2Placed([...kept, picked]);
        setStage2Pool(nextPool);
      }
      speakCompanionLine('custom', `小提示：${currentStage2Task.hintZh}`);
    } else {
      speakCompanionLine('custom', '所有石板都摆对啦！快点击「点亮星光桥！」吧～');
    }
  };

  const handleStage2Verify = () => {
    if (!currentStage2Task || stage2Status === 'correct') return;
    const built = stage2Placed.map((t) => t.text).join(' ').trim();
    if (built === currentStage2Task.en.trim()) {
      setStage2Status('correct');
      audioEngine.playCorrect();
      speakEnglish(currentStage2Task.en, speechRate);
      setSynergy((s) => Math.min(100, s + (hasMoko ? 24 : 20)));
      if (hasLuna) {
        setPartyHp((hp) => Math.min(maxPartyHp, hp + 10));
      }
      speakCompanionLine('cheer');
      scheduleAction(() => {
        if (stage2Index + 1 < selectedPq.stage2Sentences.length) {
          setupStage2Sentence(selectedPq, stage2Index + 1);
        } else {
          // Move to Stage 3 Voice Gate
          const keywords = extractSpellKeywords(selectedPq.stage3VoiceSpell.en);
          setFallbackInputs(keywords.map(() => ''));
          setPhase('STAGE_3_VOICE');
          speakCompanionLine(
            'custom',
            '星光桥全部点亮啦！前方是真言密语门，开口念出魔法咒语就能打破封印并获得 Boss 战增伤！'
          );
        }
      }, 950);
    } else {
      setStage2Status('wrong');
      audioEngine.playWrong();
      setWrongCount((w) => w + 1);
      setPartyHp((hp) => Math.max(12, hp - (hasLuna ? 5 : 9)));
      setStage2HintVisible(true);
      speakCompanionLine('custom', `顺序还差一点点！${currentStage2Task.hintZh}`);
    }
  };

  /* ── Stage 3 Handlers ──────────────────────────────────────────────────── */
  const spellKeywords = useMemo(
    () => extractSpellKeywords(selectedPq.stage3VoiceSpell.en),
    [selectedPq]
  );

  const enterStage4Boss = useCallback(() => {
    setPhase('STAGE_4_BOSS');
    setBossHp(selectedPq.bossMaxHp);
    setBossDefeated(false);
    setBossLocked(false);
    const q = buildNextBossQuestion(pqWordPool);
    setBossQuestion(q);
    setBossLog(
      `「${selectedPq.bossName}」现身！当前真言增伤 ×${voiceBuff.toFixed(2)}，答对词义触发三人连击！`
    );
    speakCompanionLine(
      'custom',
      `${selectedPq.bossName}出现啦！别怕，我们三人一起协力进攻，攒满星光合体槽就能放大招！`
    );
  }, [buildNextBossQuestion, pqWordPool, selectedPq, speakCompanionLine, voiceBuff]);

  const handleVoiceGateResult = (res: PronunciationEvalResult) => {
    if (gateBroken) return;
    onPronunciationEval(res);
    setVoiceGrade((prev) => (res.grade !== 'C' || prev === null ? res.grade : prev));
    if (res.grade === 'S') {
      setVoiceBuff(hasKuri ? 1.52 : 1.4);
      setBonusStarRibbon(true);
      setSynergy((s) => Math.min(100, s + 35));
      setPartyHp(maxPartyHp);
      setGateBroken(true);
      speakCompanionLine(
        'custom',
        'S 级天籁破印！！真言大门直接碎裂，全队满血 + Boss 战超高增伤 + 额外掉落 1 条星尘丝带！'
      );
    } else if (res.grade === 'A') {
      setVoiceBuff(hasKuri ? 1.35 : 1.25);
      setSynergy((s) => Math.min(100, s + 25));
      setPartyHp((hp) => Math.min(maxPartyHp, hp + 20));
      setGateBroken(true);
      speakCompanionLine(
        'custom',
        'A 级清晰吟唱！密语门顺利打开，Boss 战获得星光增伤 Buff！'
      );
    } else if (res.grade === 'B') {
      setVoiceBuff(hasKuri ? 1.2 : 1.12);
      setSynergy((s) => Math.min(100, s + 16));
      setGateBroken(true);
      speakCompanionLine('custom', 'B 级成功共鸣！密语门打开了，准备迎战最终 Boss！');
    } else {
      speakCompanionLine(
        'custom',
        '差一点点就共鸣成功啦！先听一遍原声示范，再试一次（或者改用下方听音拼词破印）！'
      );
    }
  };

  const handleFallbackSpellSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = spellKeywords.every(
      (kw, i) =>
        (fallbackInputs[i] ?? '').trim().replace(/[^a-zA-Z]/g, '').toLowerCase() === kw
    );
    if (ok) {
      audioEngine.playCorrect();
      setFallbackError(null);
      setVoiceBuff(1.12);
      setSynergy((s) => Math.min(100, s + 15));
      setGateBroken(true);
      speakEnglish(selectedPq.stage3VoiceSpell.en, speechRate);
      speakCompanionLine('custom', '拼词破印成功！水晶门应声开启，我们冲进 Boss 房间吧！');
    } else {
      audioEngine.playWrong();
      setFallbackError(
        `请检查拼写（提示：${spellKeywords
          .map((k) => `${k[0]}${'_'.repeat(Math.max(1, k.length - 2))}${k[k.length - 1]}`)
          .join(' / ')}）`
      );
    }
  };

  /* ── Stage 4 Boss Handlers ─────────────────────────────────────────────── */
  const finishPartyVictory = useCallback(
    (finalWrongCount: number) => {
      setBossDefeated(true);
      audioEngine.playLevelUp();
      const starsEarned = finalWrongCount <= 2 ? 3 : finalWrongCount <= 5 ? 2 : 1;
      const mats: CraftMaterialsBag = {
        starRibbon:
          selectedPq.rewardMaterials.starRibbon +
          (bonusStarRibbon ? 1 : 0) +
          (starsEarned === 3 && selectedPq.id === 'pq_toy_castle' ? 1 : 0),
        melodyCrystal:
          selectedPq.rewardMaterials.melodyCrystal +
          (starsEarned === 3 && selectedPq.id === 'pq_sakura_academy' ? 1 : 0),
        moonDew:
          selectedPq.rewardMaterials.moonDew +
          (starsEarned === 3 && selectedPq.id === 'pq_moonlight_box' ? 1 : 0),
      };
      const coinsEarned = Math.round(
        (selectedPq.rewardCoins + (starsEarned === 3 ? 40 : 0) + ultBonusCoinsRef.current) *
          derived.coinMultiplier
      );
      const expEarned = Math.round(selectedPq.rewardExp * derived.expMultiplier);

      scheduleAction(() => {
        onComplete({
          pqId: selectedPq.id,
          pqTitle: selectedPq.title,
          bossName: selectedPq.bossName,
          starsEarned,
          coinsEarned,
          expEarned,
          wrongCount: finalWrongCount,
          materials: mats,
          companionNames: companions.map((c) => c.name),
          voiceGrade,
        });
      }, 900);
    },
    [
      bonusStarRibbon,
      companions,
      derived.coinMultiplier,
      derived.expMultiplier,
      onComplete,
      scheduleAction,
      selectedPq,
      voiceGrade,
    ]
  );

  const computeHeroStrike = useCallback(() => {
    const base = Math.max(58, Math.round(derived.attackPower * 1.15 + 32));
    const mokoMult = hasMoko ? 1.28 : 1;
    const kuriMult = hasKuri ? 1.2 : 1;
    return Math.round(base * voiceBuff * mokoMult * kuriMult);
  }, [derived.attackPower, hasKuri, hasMoko, voiceBuff]);

  const handleBossAnswer = (isCorrect: boolean) => {
    if (bossLocked || bossDefeated || partyHp <= 0 || !bossQuestion) return;
    setBossLocked(true);

    if (isCorrect) {
      audioEngine.playCorrect();
      const dmg = computeHeroStrike();
      const nextBossHp = Math.max(0, bossHp - dmg);
      setBossHp(nextBossHp);
      setBossHurt(true);
      setSynergy((s) => Math.min(100, s + (hasMoko ? 34 : 28)));
      if (hasLuna) {
        setPartyHp((hp) => Math.min(maxPartyHp, hp + 14));
      }
      const partnerNote = [
        hasMoko ? '喵可追加星尘连击' : '',
        hasKuri ? '栗子射出破甲音箭' : '',
        hasLuna ? '露娜回复 +14 生命' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      setBossLog(`命中弱点！三人联手造成 ${dmg} 点伤害（${partnerNote}）`);
      speakCompanionLine('cheer');

      scheduleAction(() => {
        setBossHurt(false);
        if (nextBossHp <= 0) {
          finishPartyVictory(wrongCount);
        } else {
          setBossQuestion(buildNextBossQuestion(pqWordPool, bossQuestion.target.id));
          setBossLocked(false);
        }
      }, 650);
    } else {
      audioEngine.playWrong();
      onWrong(bossQuestion.target);
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);
      const bossDmg = hasLuna ? 13 : 20;
      const nextPartyHp = Math.max(0, partyHp - bossDmg);
      setPartyHp(nextPartyHp);
      setBossLog(
        `答错了！正确答案是「${bossQuestion.target.word} · ${bossQuestion.target.meaning}」，${selectedPq.bossName}反击 -${bossDmg} HP`
      );
      speakCompanionLine('hint', undefined, hasLuna ? 'luna' : undefined);

      if (nextPartyHp > 0) {
        scheduleAction(() => {
          setBossQuestion(buildNextBossQuestion(pqWordPool, bossQuestion.target.id));
          setBossLocked(false);
        }, 880);
      }
    }
  };

  const handleSynergyUltimate = () => {
    if (synergy < 100 || bossLocked || bossDefeated || partyHp <= 0) return;
    setBossLocked(true);
    audioEngine.playConfettiFanfare();
    const ultDmg = Math.round(computeHeroStrike() * 2.5);
    const nextBossHp = Math.max(0, bossHp - ultDmg);
    setSynergy(0);
    setBossHp(nextBossHp);
    setBossHurt(true);
    if (hasLuna) {
      setPartyHp((hp) => Math.min(maxPartyHp, hp + 28));
    }
    const bonusCoins = 30;
    ultBonusCoinsRef.current += bonusCoins;
    const ultNames = companions.map((c) => c.ultimateName).join(' × ');
    setUltOverlay({ ultDmg, bonusCoins, ultNames });
    setBossLog(
      `三人星光合体技「${ultNames}」爆发！轰出 ${ultDmg} 点超高伤害 · 额外 +${bonusCoins} 枫币！`
    );
    speakCompanionLine('custom', `合体技命中啦！${selectedPq.bossName}被星光震退了！`);

    scheduleAction(() => {
      setBossHurt(false);
      setUltOverlay(null);
      if (nextBossHp <= 0) {
        finishPartyVictory(wrongCount);
      } else {
        setBossQuestion(buildNextBossQuestion(pqWordPool, bossQuestion?.target.id));
        setBossLocked(false);
      }
    }, 1550);
  };

  const handleRetryBossStage = () => {
    cancelPendingTimers();
    setPartyHp(maxPartyHp);
    setBossHp(selectedPq.bossMaxHp);
    setSynergy(45);
    setBossDefeated(false);
    setBossLocked(false);
    setUltOverlay(null);
    ultBonusCoinsRef.current = 0;
    setBossQuestion(buildNextBossQuestion(pqWordPool));
    setBossLog('露娜的治愈星阵生效，小队状态恢复如初！再挑战一次 Boss 吧！');
  };

  const activeSpeaker =
    PARTY_COMPANIONS.find((c) => c.id === dialogue.speakerId) ?? companions[0] ?? PARTY_COMPANIONS[0];

  /* ── Render: LOBBY ─────────────────────────────────────────────────────── */
  if (phase === 'LOBBY') {
    return (
      <div className="mx-auto max-w-[1060px] px-4 py-6 sm:px-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-sm font-semibold text-[#1D2E25] transition-colors hover:bg-[#F3F7F2]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>返回</span>
            </button>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1D2E25] sm:text-2xl">
                主题组队副本 · 三人协力 PQ
              </h1>
              <p className="text-xs text-[#586B60]">
                挑选 1 座童话秘境 + 2 位 AI 冒险伙伴，依次闯过听音寻卡、机关拼句、AI 真言破印与 Boss 终战，赢取工坊限定装扮原料
              </p>
            </div>
          </div>
        </div>

        {/* 1. Choose 1 of 3 Party Quests */}
        <section className="mt-6">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
              第一步 · 选择童话主题副本
            </h2>
            <span className="text-xs text-[#586B60] tabular-nums">
              已通关组队副本：{rpg.totals.partyQuestsCleared} 次
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PARTY_QUESTS.map((pq) => {
              const isSelected = pq.id === selectedPq.id;
              const clears = rpg.pqCleared[pq.id] ?? 0;
              return (
                <button
                  key={pq.id}
                  type="button"
                  onClick={() => setSelectedPqId(pq.id)}
                  className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'bg-white shadow-md ring-2'
                      : 'border-[#DCE5DA] bg-white/85 hover:border-[#B6CBB9]'
                  }`}
                  style={{
                    borderColor: isSelected ? pq.themeColor : undefined,
                    boxShadow: isSelected ? `0 8px 24px -10px ${pq.themeColor}55` : undefined,
                    ['--tw-ring-color' as string]: isSelected ? `${pq.themeColor}40` : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-extrabold"
                      style={{ color: pq.themeColor }}
                    >
                      {pq.gradeHint}
                    </span>
                    <span className="text-[11px] font-semibold text-[#586B60] tabular-nums">
                      {clears > 0 ? `已通关 ${clears} 次` : `推荐 Lv.${pq.recommendedLevel}`}
                    </span>
                  </div>

                  <h3 className="mt-1.5 font-display text-base font-extrabold text-[#1D2E25]">
                    {pq.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#586B60]">
                    {pq.storyIntro}
                  </p>

                  <div className="mt-3 border-t border-[#ECF1EB] pt-2.5 text-xs">
                    <div className="font-semibold text-[#1D2E25]">
                      守关 Boss：{pq.bossName}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tabular-nums">
                      {(['starRibbon', 'melodyCrystal', 'moonDew'] as const)
                        .filter((k) => pq.rewardMaterials[k] > 0)
                        .map((k) => (
                          <span key={k} style={{ color: CRAFT_MATERIAL_META[k].color }}>
                            {CRAFT_MATERIAL_META[k].name} ×{pq.rewardMaterials[k]}
                          </span>
                        ))}
                      <span className="text-[#B86A0E]">+{pq.rewardCoins} 枫币</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Choose 2 AI Companions */}
        <section className="mt-6">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
              第二步 · 挑选 2 位同行 AI 冒险伙伴
            </h2>
            <span className="text-xs font-semibold text-[#1F8A5B]">
              已选：{companions.map((c) => c.name).join(' & ')}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {PARTY_COMPANIONS.map((comp) => {
              const active = selectedCompIds.includes(comp.id);
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => toggleCompanion(comp.id)}
                  className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? 'border-[#1F8A5B] bg-[#F5FBF7] shadow-xs'
                      : 'border-[#DCE5DA] bg-white hover:border-[#B8CBB9]'
                  }`}
                >
                  <CompanionPortrait companion={comp} size={64} active={active} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-display text-sm font-extrabold text-[#1D2E25]">
                        {comp.name}{' '}
                        <span className="font-normal text-[#586B60]">{comp.enName}</span>
                      </div>
                      {active && (
                        <span className="flex items-center gap-0.5 text-xs font-bold text-[#1F8A5B]">
                          <Check className="h-3.5 w-3.5" />
                          出战
                        </span>
                      )}
                    </div>
                    <div
                      className="text-xs font-bold"
                      style={{ color: comp.primaryColor }}
                    >
                      {comp.roleTitle}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#586B60]">
                      {comp.personality}
                    </p>
                    <p className="mt-1.5 text-[11px] font-semibold text-[#1D2E25]">
                      协力特技：{comp.passiveLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Party Launch Footer */}
        <section
          className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border p-5 sm:flex-row"
          style={{
            backgroundColor: selectedPq.softBg,
            borderColor: selectedPq.borderColor,
          }}
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center -space-x-2">
              <div className="rounded-full border-2 border-white bg-white p-1 shadow-xs">
                <HeroPaperDoll rpg={rpg} size={62} showMedal={false} />
              </div>
              {companions.map((c) => (
                <div
                  key={c.id}
                  className="rounded-full border-2 border-white bg-white shadow-xs"
                >
                  <CompanionPortrait companion={c} size={58} active />
                </div>
              ))}
            </div>
            <div>
              <div className="font-display text-base font-extrabold text-[#1D2E25]">
                准备进入「{selectedPq.title}」
              </div>
              <p className="mt-0.5 text-xs text-[#4D5F53]">
                四道关卡：听音寻卡 → 机关拼句 → AI 真言密语门 → 三人协力 Boss 战
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={startPartyQuest}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] sm:w-auto"
            style={{ backgroundColor: selectedPq.themeColor }}
          >
            <Users className="h-4 w-4" />
            <span>组成三人小队出发！</span>
          </button>
        </section>
      </div>
    );
  }

  /* ── Shared Gameplay HUD (Stages 1–4) ──────────────────────────────────── */
  const stageSteps: Array<{ key: PqPhase; num: number; label: string }> = [
    { key: 'STAGE_1_LISTEN', num: 1, label: '听音寻卡' },
    { key: 'STAGE_2_BRIDGE', num: 2, label: '机关拼句' },
    { key: 'STAGE_3_VOICE', num: 3, label: '真言破印' },
    { key: 'STAGE_4_BOSS', num: 4, label: '协力 Boss' },
  ];
  const currentStageNum = stageSteps.find((s) => s.key === phase)?.num ?? 1;

  return (
    <div className="mx-auto max-w-[980px] px-4 py-5 sm:px-6">
      {/* Top Bar: Back + PQ Title + 4-Step Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              cancelPendingTimers();
              setPhase('LOBBY');
            }}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D2E25] hover:bg-[#F3F7F2]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>返回编队</span>
          </button>
          <div>
            <h1 className="font-display text-base font-extrabold text-[#1D2E25] sm:text-lg">
              {selectedPq.title}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#586B60]">
              {stageSteps.map((st, idx) => (
                <span key={st.key} className="inline-flex items-center gap-1">
                  <span
                    className={
                      st.num === currentStageNum
                        ? 'font-extrabold text-[#1D2E25]'
                        : st.num < currentStageNum
                        ? 'text-[#1F8A5B]'
                        : 'text-[#8A9A8E]'
                    }
                  >
                    {st.num}. {st.label}
                  </span>
                  {idx < stageSteps.length - 1 && <span aria-hidden="true">·</span>}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Party HP & Synergy Bars */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#DCE5DA] bg-white px-4 py-2 text-xs tabular-nums">
          <div className="min-w-[120px]">
            <div className="flex items-center justify-between font-bold text-[#1D2E25]">
              <span className="flex items-center gap-1 text-[#C94A38]">
                <Heart className="h-3.5 w-3.5 fill-[#C94A38]" />
                小队生命
              </span>
              <span>
                {partyHp}/{maxPartyHp}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#F2E2E0]">
              <div
                className="h-full rounded-full bg-[#D95B4A] transition-all duration-300"
                style={{ width: `${Math.max(0, Math.round((partyHp / maxPartyHp) * 100))}%` }}
              />
            </div>
          </div>

          <div className="min-w-[120px]">
            <div className="flex items-center justify-between font-bold text-[#1D2E25]">
              <span className="flex items-center gap-1 text-[#7B4FA6]">
                <Sparkles className="h-3.5 w-3.5" />
                星光合体槽
              </span>
              <span>{synergy}%</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#EAE2F5]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${synergy}%`,
                  backgroundColor: synergy >= 100 ? '#D98218' : '#7B4FA6',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live AI Companion Dialogue Strip */}
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#DCE5DA] bg-white px-4 py-3">
        <CompanionPortrait companion={activeSpeaker} size={52} active />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs">
            <span
              className="font-extrabold"
              style={{ color: activeSpeaker.primaryColor }}
            >
              {activeSpeaker.name} · {activeSpeaker.roleTitle}
            </span>
            {voiceBuff > 1 && (
              <span className="font-bold text-[#D98218] tabular-nums">
                · 真言增伤 ×{voiceBuff.toFixed(2)}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm font-medium text-[#1D2E25]">{dialogue.text}</p>
        </div>
      </div>

      {/* ── STAGE 1: LISTEN & COLLECT 3 PASS CARDS ────────────────────────── */}
      {phase === 'STAGE_1_LISTEN' && stage1Targets[stage1Index] && (
        <section className="mt-5 rounded-2xl border border-[#DCE5DA] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold" style={{ color: selectedPq.themeColor }}>
                第一关 · 听音寻卡（收集通行证）
              </p>
              <h2 className="mt-1 font-display text-lg font-extrabold text-[#1D2E25]">
                听清英文读音，点击对应的魔法通行证
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#1F8A5B] tabular-nums">
              <KeyRound className="h-4 w-4" />
              <span>
                已收集 {stage1Index} / {stage1Targets.length} 张
              </span>
            </div>
          </div>

          <div
            className="mt-5 flex flex-col items-center rounded-2xl border px-4 py-6 text-center"
            style={{ backgroundColor: selectedPq.softBg, borderColor: selectedPq.borderColor }}
          >
            <button
              type="button"
              onClick={() => speakEnglish(stage1Targets[stage1Index].word, speechRate)}
              className="flex min-h-[52px] items-center gap-2.5 rounded-xl px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-transform hover:scale-[1.03] active:scale-[0.98]"
              style={{ backgroundColor: selectedPq.themeColor }}
            >
              <Volume2 className="h-5 w-5" />
              <span>播放英文通行证读音</span>
            </button>

            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setStage1HintOpen((v) => !v)}
                className="flex items-center gap-1 text-xs font-semibold text-[#4D5F53] underline-offset-2 hover:underline"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{stage1HintOpen ? '收起提示' : '请伙伴提示中文与音标'}</span>
              </button>
            </div>

            {stage1HintOpen && (
              <p className="mt-2 text-xs font-semibold text-[#1D2E25]">
                中文提示：{stage1Targets[stage1Index].meaning}
                {stage1Targets[stage1Index].phonetic
                  ? ` · ${stage1Targets[stage1Index].phonetic}`
                  : ''}
              </p>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {stage1Options.map((opt) => {
              const isPicked = stage1Feedback?.chosenId === opt.id;
              const isRight = isPicked && stage1Feedback?.correct;
              const isWrong = isPicked && !stage1Feedback?.correct;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleStage1Pick(opt)}
                  className={`flex min-h-[64px] flex-col items-start justify-center rounded-xl border px-4 py-3 text-left transition-all ${
                    isRight
                      ? 'border-[#1F8A5B] bg-[#E8F6EE] text-[#145C3C]'
                      : isWrong
                      ? 'border-[#C94A38] bg-[#FCEAE7] text-[#9A2F20]'
                      : 'border-[#DCE5DA] bg-[#FAFDF9] text-[#1D2E25] hover:border-[#1F8A5B] hover:bg-white'
                  }`}
                >
                  <span className="font-display text-lg font-extrabold">{opt.word}</span>
                  <span className="mt-0.5 text-xs text-[#586B60]">{opt.meaning}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ── STAGE 2: GRAMMAR SENTENCE BRIDGE ──────────────────────────────── */}
      {phase === 'STAGE_2_BRIDGE' && currentStage2Task && (
        <section className="mt-5 rounded-2xl border border-[#DCE5DA] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold" style={{ color: selectedPq.themeColor }}>
                第二关 · 语法机关拼板（点亮星光桥）
              </p>
              <h2 className="mt-1 font-display text-lg font-extrabold text-[#1D2E25]">
                按正确语序点击单词石板，拼出完整英文句子
              </h2>
            </div>
            <span className="text-xs font-bold text-[#1F8A5B] tabular-nums">
              机关进度：{stage2Index + 1} / {selectedPq.stage2Sentences.length}
            </span>
          </div>

          <div
            className="mt-4 rounded-xl border px-4 py-3.5"
            style={{ backgroundColor: selectedPq.softBg, borderColor: selectedPq.borderColor }}
          >
            <div className="text-xs font-semibold text-[#586B60]">目标中文含义</div>
            <div className="mt-1 font-display text-lg font-extrabold text-[#1D2E25]">
              “{currentStage2Task.zh}”
            </div>
            {stage2HintVisible && (
              <p className="mt-1.5 text-xs font-semibold text-[#1F8A5B]">
                伙伴语法提示：{currentStage2Task.hintZh}
              </p>
            )}
          </div>

          {/* Placed Bridge Slots */}
          <div
            className={`mt-4 min-h-[76px] rounded-xl border-2 border-dashed p-3 transition-colors ${
              stage2Status === 'correct'
                ? 'border-[#1F8A5B] bg-[#EBF7F0]'
                : stage2Status === 'wrong'
                ? 'border-[#C94A38] bg-[#FCEAE7]'
                : 'border-[#C7D7C8] bg-[#F8FAF7]'
            }`}
          >
            {stage2Placed.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#738579]">
                点击下方单词石板，把它们依次摆放到星光桥上（点击已放置的词可撤回）
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {stage2Placed.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => handlePlacedRemove(tile)}
                    className="min-h-[44px] rounded-xl border border-[#1F8A5B] bg-white px-4 py-2 font-display text-sm font-extrabold text-[#1D2E25] shadow-xs hover:bg-[#F3F7F2]"
                  >
                    {tile.text}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Available Shuffled Tiles */}
          <div className="mt-4 flex flex-wrap gap-2.5">
            {stage2Pool.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => handleTileTap(tile)}
                className="min-h-[44px] rounded-xl border border-[#D4DFD3] bg-[#FAFDF9] px-4 py-2 font-display text-sm font-bold text-[#1D2E25] transition-all hover:-translate-y-0.5 hover:border-[#1F8A5B] hover:bg-white"
              >
                {tile.text}
              </button>
            ))}
          </div>

          {/* Stage 2 Actions */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#ECF1EB] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStage2Reset}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D2E25] hover:bg-[#F3F7F2]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重摆石板</span>
              </button>
              <button
                type="button"
                onClick={handleStage2Hint}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F8A5B] hover:bg-[#F3F7F2]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>请伙伴帮放下一词</span>
              </button>
            </div>

            <button
              type="button"
              disabled={stage2Pool.length > 0 || stage2Status === 'correct'}
              onClick={handleStage2Verify}
              className="min-h-[44px] rounded-xl bg-[#1F8A5B] px-6 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#176F48] disabled:cursor-not-allowed disabled:opacity-45"
            >
              点亮星光桥！
            </button>
          </div>
        </section>
      )}

      {/* ── STAGE 3: AI VOICE GATE ────────────────────────────────────────── */}
      {phase === 'STAGE_3_VOICE' && (
        <section className="mt-5 rounded-2xl border border-[#DCE5DA] bg-white p-5 sm:p-6">
          <p className="text-xs font-bold" style={{ color: selectedPq.themeColor }}>
            第三关 · AI 真言密语门（开口破印 + Boss 战强力增伤）
          </p>
          <h2 className="mt-1 font-display text-lg font-extrabold text-[#1D2E25]">
            {selectedPq.stage3VoiceSpell.spellTitle}
          </h2>

          <div
            className="mt-4 rounded-2xl border px-5 py-6 text-center"
            style={{ backgroundColor: selectedPq.softBg, borderColor: selectedPq.borderColor }}
          >
            <div className="font-display text-2xl font-extrabold text-[#1D2E25] sm:text-3xl">
              {selectedPq.stage3VoiceSpell.en}
            </div>
            {selectedPq.stage3VoiceSpell.phonetic && (
              <div className="mt-1.5 font-mono text-xs text-[#4A579E]">
                {selectedPq.stage3VoiceSpell.phonetic}
              </div>
            )}
            <div className="mt-1 text-sm font-medium text-[#4D5F53]">
              {selectedPq.stage3VoiceSpell.zh}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => speakEnglish(selectedPq.stage3VoiceSpell.en, speechRate)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-4 py-2 text-xs font-bold text-[#1D2E25] hover:border-[#1F8A5B]"
              >
                <Volume2 className="h-4 w-4 text-[#1F8A5B]" />
                <span>听原声示范</span>
              </button>

              {!gateBroken ? (
                <button
                  type="button"
                  onClick={() => setVoiceOpen(true)}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-extrabold text-white shadow-sm transition-transform hover:scale-[1.02]"
                  style={{ backgroundColor: selectedPq.themeColor }}
                >
                  <Mic className="h-4 w-4" />
                  <span>开启 AI 真言麦克风</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={enterStage4Boss}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1F8A5B] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#176F48]"
                >
                  <Swords className="h-4 w-4" />
                  <span>穿过星光门，迎战 {selectedPq.bossName}！</span>
                </button>
              )}
            </div>

            {voiceGrade && (
              <p className="mt-3 text-xs font-bold text-[#1F8A5B]">
                当前 AI 评测：{voiceGrade} 级 · Boss 战协力伤害 ×{voiceBuff.toFixed(2)}
                {bonusStarRibbon ? ' · 额外奖励 +1 星尘丝带！' : ''}
              </p>
            )}
          </div>

          {/* Graceful No-Mic Fallback */}
          {!gateBroken && (
            <div className="mt-4 border-t border-[#ECF1EB] pt-3.5">
              <button
                type="button"
                onClick={() => setFallbackSpellMode((v) => !v)}
                className="text-xs font-semibold text-[#586B60] underline-offset-2 hover:text-[#1D2E25] hover:underline"
              >
                {fallbackSpellMode
                  ? '收起拼词破印面板'
                  : '当前设备没有麦克风？改用听音拼词破印'}
              </button>

              {fallbackSpellMode && (
                <form
                  onSubmit={handleFallbackSpellSubmit}
                  className="mt-3 rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-4"
                >
                  <p className="text-xs font-semibold text-[#1D2E25]">
                    请输入上方咒语中的 {spellKeywords.length} 个核心关键词来激活法阵：
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    {spellKeywords.map((kw, idx) => (
                      <input
                        key={kw}
                        type="text"
                        value={fallbackInputs[idx] ?? ''}
                        onChange={(e) => {
                          const next = [...fallbackInputs];
                          next[idx] = e.target.value;
                          setFallbackInputs(next);
                        }}
                        placeholder={`关键词 ${idx + 1}（${kw[0]}…${kw[kw.length - 1]}）`}
                        className="min-h-[44px] w-44 rounded-xl border border-[#CBD8CB] bg-white px-3 text-sm font-semibold text-[#1D2E25] focus:border-[#1F8A5B] focus:outline-none"
                      />
                    ))}
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-xl bg-[#1F8A5B] px-5 text-xs font-bold text-white hover:bg-[#176F48]"
                    >
                      激活拼词破印
                    </button>
                  </div>
                  {fallbackError && (
                    <p className="mt-2 text-xs font-semibold text-[#C94A38]">{fallbackError}</p>
                  )}
                </form>
              )}
            </div>
          )}

          <VoiceChantModal
            open={voiceOpen}
            context="party"
            targetText={selectedPq.stage3VoiceSpell.en}
            phonetic={selectedPq.stage3VoiceSpell.phonetic}
            meaningZh={selectedPq.stage3VoiceSpell.zh}
            mode="sentence"
            speechRate={speechRate}
            onApplyResult={handleVoiceGateResult}
            onClose={() => setVoiceOpen(false)}
          />
        </section>
      )}

      {/* ── STAGE 4: CO-OP BOSS BATTLE ────────────────────────────────────── */}
      {phase === 'STAGE_4_BOSS' && (
        <section className="mt-5 space-y-4">
          {/* Battle Stage Visual */}
          <div
            className="rounded-2xl border p-5"
            style={{ backgroundColor: selectedPq.softBg, borderColor: selectedPq.borderColor }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold" style={{ color: selectedPq.themeColor }}>
                  第四关 · 三人协力 Boss 终战
                </p>
                <h2 className="font-display text-lg font-extrabold text-[#1D2E25]">
                  {selectedPq.bossName}{' '}
                  <span className="text-xs font-semibold text-[#586B60]">
                    · {selectedPq.bossTitle}
                  </span>
                </h2>
              </div>

              {/* Boss HP Bar */}
              <div className="min-w-[200px] flex-1 max-w-[300px]">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#1D2E25] tabular-nums">
                  <span>Boss 体力</span>
                  <span>
                    {bossHp} / {selectedPq.bossMaxHp}
                  </span>
                </div>
                <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[#E2C6CF]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.round((bossHp / selectedPq.bossMaxHp) * 100))}%`,
                      backgroundColor: selectedPq.themeColor,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Heroes vs Boss Formation */}
            <div className="mt-5 flex flex-col items-center justify-between gap-6 sm:flex-row sm:px-6">
              <div className="flex items-end gap-2">
                <HeroPaperDoll rpg={rpg} size={116} showMedal={false} />
                <div className="flex flex-col gap-1.5">
                  {companions.map((c) => (
                    <CompanionPortrait key={c.id} companion={c} size={56} active />
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-center">
                <PartyBossArt visual={selectedPq.bossVisual} hurt={bossHurt} />
                {bossDefeated && (
                  <span className="mt-1 font-display text-sm font-extrabold text-[#1F8A5B]">
                    星光净化成功！正在结算战利品…
                  </span>
                )}
              </div>
            </div>

            {/* Battle Log + Synergy Ultimate */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/80 bg-white/85 px-4 py-2.5 text-xs">
              <span className="font-semibold text-[#1D2E25]">{bossLog}</span>
              <button
                type="button"
                disabled={synergy < 100 || bossLocked || bossDefeated || partyHp <= 0}
                onClick={handleSynergyUltimate}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-all ${
                  synergy >= 100 && !bossDefeated
                    ? 'bg-[#D98218] text-white shadow-sm hover:bg-[#B86A0E]'
                    : 'bg-[#ECEAEF] text-[#7D7688] cursor-not-allowed'
                }`}
              >
                <Wand2 className="h-4 w-4" />
                <span>
                  {synergy >= 100 ? '释放三人星光合体技！' : `合体槽 ${synergy}%`}
                </span>
              </button>
            </div>
          </div>

          {/* Defeat Recovery Card */}
          {partyHp <= 0 && !bossDefeated ? (
            <div className="rounded-2xl border border-[#E8B3AB] bg-white p-6 text-center">
              <Shield className="mx-auto h-9 w-9 text-[#D98218]" />
              <h3 className="mt-2 font-display text-lg font-extrabold text-[#1D2E25]">
                小队体力耗尽啦，休息一下再上！
              </h3>
              <p className="mt-1 text-xs text-[#586B60]">
                前面三道机关的成果都完整保留着，点击下方按钮即可满血重战 {selectedPq.bossName}。
              </p>
              <button
                type="button"
                onClick={handleRetryBossStage}
                className="mt-4 min-h-[44px] rounded-xl bg-[#1F8A5B] px-6 py-2.5 text-sm font-extrabold text-white hover:bg-[#176F48]"
              >
                露娜治愈满血 · 再战 Boss
              </button>
            </div>
          ) : (
            /* Rapid Co-op Question Card */
            bossQuestion &&
            !bossDefeated && (
              <div className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[#586B60]">
                      {bossQuestion.mode === 'en-to-zh'
                        ? '选出该英文词条对应的中文释义，发动三人连击：'
                        : '选出该中文释义对应的英文单词，发动三人连击：'}
                    </span>
                    <div className="mt-1 flex items-center gap-2.5">
                      <span className="font-display text-2xl font-extrabold text-[#1D2E25]">
                        {bossQuestion.mode === 'en-to-zh'
                          ? bossQuestion.target.word
                          : bossQuestion.target.meaning}
                      </span>
                      {bossQuestion.mode === 'en-to-zh' && (
                        <button
                          type="button"
                          onClick={() => speakEnglish(bossQuestion.target.word, speechRate)}
                          aria-label="播放单词读音"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D7E2D6] text-[#1F8A5B] hover:bg-[#F3F7F2]"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#586B60] tabular-nums">
                    预计连击伤害：{computeHeroStrike()}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {bossQuestion.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={bossLocked}
                      onClick={() => handleBossAnswer(opt.isCorrect)}
                      className="flex min-h-[56px] items-center justify-between rounded-xl border border-[#DCE5DA] bg-[#FAFDF9] px-4 py-3 text-left text-sm font-bold text-[#1D2E25] transition-all hover:border-[#1F8A5B] hover:bg-white disabled:opacity-60"
                    >
                      <span>{opt.label}</span>
                      <Swords className="h-4 w-4 shrink-0 text-[#92A699]" />
                    </button>
                  ))}
                </div>
              </div>
            )
          )}
        </section>
      )}

      {/* Trio Synergy Ultimate Cutscene Overlay */}
      {ultOverlay && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#2B1B54]/85 via-[#4A2575]/85 to-[#1F4A59]/85 p-4 backdrop-blur-xs"
          role="status"
          aria-live="assertive"
        >
          <div className="w-full max-w-2xl rounded-3xl border-2 border-[#FFD966] bg-[#1E143B]/95 p-6 text-center shadow-2xl">
            <div className="text-xs font-extrabold tracking-widest text-[#FFE082]">
              三人星光合体大招演出
            </div>
            <div className="mt-4 flex items-center justify-center gap-4 sm:gap-6">
              {companions.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col items-center rounded-2xl border border-[#FFE082]/40 bg-white/10 px-3 py-2.5"
                >
                  <CompanionPortrait companion={c} size={76} />
                  <span className="mt-1 font-display text-xs font-extrabold text-white">
                    {c.name}
                  </span>
                  <span className="text-[10px] font-semibold text-[#FFE082]">
                    {c.ultimateName}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 font-display text-lg font-extrabold text-[#FFF7D6]">
              {ultOverlay.ultNames}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3 tabular-nums">
              <span className="rounded-xl bg-[#D98218] px-4 py-1.5 font-display text-xl font-extrabold text-white shadow">
                -{ultOverlay.ultDmg} 暴击伤害！
              </span>
              <span className="rounded-xl bg-[#1F8A5B] px-3.5 py-1.5 text-sm font-extrabold text-white shadow">
                额外 +{ultOverlay.bonusCoins} 枫币
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
