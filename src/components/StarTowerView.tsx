import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Crown,
  Flame,
  Heart,
  Mic,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import type {
  CompanionPet,
  DerivedStats,
  PlayerProgress,
  PronunciationEvalResult,
  TowerBlessingDef,
  TowerBlessingEffectKey,
  UnitData,
  VocabEntry,
} from '../types';
import {
  getPetStageForXp,
  TOWER_BLESSINGS,
  TOWER_BOSS_GUARDIANS,
  TOWER_FIELD_GUARDIANS,
  TOWER_MILESTONES,
  type TowerGuardianVisual,
} from '../data/depthSystemsData';
import { RARITY_META } from '../data/rpgData';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { HeroPaperDoll } from './HeroPaperDoll';
import { PetAvatar } from './PetAvatar';
import { VoiceChantModal } from './VoiceChantModal';

interface StarTowerViewProps {
  progress: PlayerProgress;
  derived: DerivedStats;
  activePet: CompanionPet;
  allUnits: UnitData[];
  onRecordMistake: (word: VocabEntry, unitLabel: string) => void;
  onCompleteRun: (payload: {
    floorsCleared: number;
    earnedCoins: number;
    earnedExp: number;
    earnedBiscuits: number;
    earnedStarRibbon: number;
  }) => { leveledUp: boolean; newLevel: number; isNewRecord: boolean };
  onClaimMilestone: (milestoneId: string) => { ok: boolean; reason?: string };
  onBack: () => void;
}

type TowerPhase = 'LOBBY' | 'BATTLE' | 'BLESSING' | 'SUMMARY';
type ChallengeKind = 'listen_meaning' | 'meaning_word' | 'spell';

interface TowerQuestion {
  kind: ChallengeKind;
  word: VocabEntry;
  unitLabel: string;
  options: Array<{ label: string; isCorrect: boolean; eliminated?: boolean }>;
}

interface TowerSummaryData {
  floorsCleared: number;
  maxCombo: number;
  earnedCoins: number;
  earnedExp: number;
  earnedBiscuits: number;
  earnedStarRibbon: number;
  leveledUp: boolean;
  newLevel: number;
  isNewRecord: boolean;
  retreated: boolean;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getGuardianForFloor(floor: number): { visual: TowerGuardianVisual; isBoss: boolean } {
  const isBoss = floor % 3 === 0;
  if (isBoss) {
    const idx = Math.floor(floor / 3 - 1) % TOWER_BOSS_GUARDIANS.length;
    return { visual: TOWER_BOSS_GUARDIANS[idx], isBoss: true };
  }
  const idx = (floor - 1) % TOWER_FIELD_GUARDIANS.length;
  return { visual: TOWER_FIELD_GUARDIANS[idx], isBoss: false };
}

function TowerGuardianSvg({
  visual,
  isBoss,
  hurt,
}: {
  visual: TowerGuardianVisual;
  isBoss: boolean;
  hurt: boolean;
}) {
  return (
    <svg
      width={isBoss ? 148 : 118}
      height={isBoss ? 148 : 118}
      viewBox="0 0 120 120"
      className={`transition-transform duration-150 ${hurt ? 'scale-95 translate-x-2' : 'animate-float-gentle'}`}
      aria-label={visual.name}
    >
      <ellipse cx="60" cy="105" rx={isBoss ? 38 : 30} ry="8" fill="rgba(16,24,48,0.28)" />
      {isBoss && (
        <circle cx="60" cy="60" r="48" fill={visual.color} opacity="0.18" />
      )}
      {/* Body */}
      <path
        d="M28 84 Q24 44 60 36 Q96 44 92 84 Q88 98 60 98 Q32 98 28 84 Z"
        fill={visual.color}
        stroke={visual.accent}
        strokeWidth="3.2"
      />
      {/* Boss Crown or Horns */}
      {isBoss ? (
        <path
          d="M40 38 L46 20 L60 30 L74 20 L80 38 Z"
          fill="#F9D56E"
          stroke="#9A6512"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <circle cx="44" cy="36" r="7" fill={visual.color} stroke={visual.accent} strokeWidth="2.4" />
          <circle cx="76" cy="36" r="7" fill={visual.color} stroke={visual.accent} strokeWidth="2.4" />
        </>
      )}
      {/* Belly highlight */}
      <ellipse cx="60" cy="76" rx="22" ry="14" fill="#FFFFFF" opacity="0.28" />
      {/* Eyes */}
      <circle cx="47" cy="62" r="5" fill="#1A1D29" />
      <circle cx="73" cy="62" r="5" fill="#1A1D29" />
      <circle cx="48.5" cy="60.5" r="1.8" fill="#FFFFFF" />
      <circle cx="74.5" cy="60.5" r="1.8" fill="#FFFFFF" />
      {/* Mischievous eyebrows for Boss */}
      {isBoss && (
        <>
          <path d="M40 53 L53 57" stroke="#1A1D29" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M80 53 L67 57" stroke="#1A1D29" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      <path
        d={hurt ? 'M52 75 Q60 69 68 75' : 'M52 73 Q60 79 68 73'}
        stroke="#1A1D29"
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StarTowerView({
  progress,
  derived,
  activePet,
  allUnits,
  onRecordMistake,
  onCompleteRun,
  onClaimMilestone,
  onBack,
}: StarTowerViewProps) {
  const { rpg } = progress;
  const stState = rpg.starTower ?? { bestFloor: 0, totalRuns: 0, claimedMilestones: [] };
  const petStage = getPetStageForXp(rpg.petGrowth?.[activePet.id]?.xp ?? 0);

  const [phase, setPhase] = useState<TowerPhase>('LOBBY');
  const [gradeFilter, setGradeFilter] = useState<'all' | '7' | '8' | '9'>('all');
  const [milestoneToast, setMilestoneToast] = useState<string | null>(null);

  // Active Run State
  const [floor, setFloor] = useState(1);
  const [floorsCleared, setFloorsCleared] = useState(0);
  const [heroHp, setHeroHp] = useState(derived.maxHp);
  const [enemyHp, setEnemyHp] = useState(120);
  const [enemyMaxHp, setEnemyMaxHp] = useState(120);
  const [shields, setShields] = useState(1);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [voiceCharge, setVoiceCharge] = useState(0); // 0..100
  const [blessings, setBlessings] = useState<TowerBlessingDef[]>([]);
  const [draftChoices, setDraftChoices] = useState<TowerBlessingDef[]>([]);
  const [frostSavedThisFloor, setFrostSavedThisFloor] = useState(false);

  const [earnedCoins, setEarnedCoins] = useState(0);
  const [earnedExp, setEarnedExp] = useState(0);
  const [earnedBiscuits, setEarnedBiscuits] = useState(0);
  const [earnedStarRibbon, setEarnedStarRibbon] = useState(0);

  const [question, setQuestion] = useState<TowerQuestion | null>(null);
  const [spellInput, setSpellInput] = useState('');
  const [combatLog, setCombatLog] = useState<string>('准备好迎接无尽星光塔的挑战吧！');
  const [enemyHurt, setEnemyHurt] = useState(false);
  const [heroHurt, setHeroHurt] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [summary, setSummary] = useState<TowerSummaryData | null>(null);

  const settledRef = useRef(false);
  const hurtTimerRef = useRef<number | null>(null);
  const heroHurtTimerRef = useRef<number | null>(null);
  const ttsTimerRef = useRef<number | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (hurtTimerRef.current !== null) {
      window.clearTimeout(hurtTimerRef.current);
      hurtTimerRef.current = null;
    }
    if (heroHurtTimerRef.current !== null) {
      window.clearTimeout(heroHurtTimerRef.current);
      heroHurtTimerRef.current = null;
    }
    if (ttsTimerRef.current !== null) {
      window.clearTimeout(ttsTimerRef.current);
      ttsTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
      stopSpeaking();
    };
  }, [clearPendingTimers]);

  const wordPool = useMemo(() => {
    const items: Array<{ word: VocabEntry; unitLabel: string }> = [];
    for (const u of allUnits) {
      if (gradeFilter !== 'all' && !u.gradeId.startsWith(gradeFilter)) continue;
      for (const w of u.words) {
        items.push({ word: w, unitLabel: `${u.gradeLabel} · ${u.code}` });
      }
    }
    if (items.length >= 6) return items;
    // Fallback to all units if filter empty
    const fallback: Array<{ word: VocabEntry; unitLabel: string }> = [];
    for (const u of allUnits) {
      for (const w of u.words) {
        fallback.push({ word: w, unitLabel: `${u.gradeLabel} · ${u.code}` });
      }
    }
    return fallback;
  }, [allUnits, gradeFilter]);

  const countBlessing = useCallback(
    (key: TowerBlessingEffectKey, list = blessings) =>
      list.filter((b) => b.effectKey === key).length,
    [blessings]
  );

  const buildQuestion = useCallback(
    (targetFloor: number, currentBlessings: TowerBlessingDef[]): TowerQuestion | null => {
      if (wordPool.length === 0) return null;
      const picked = wordPool[Math.floor(Math.random() * wordPool.length)];
      const pickedWordKey = picked.word.word.trim().toLowerCase();
      const pickedMeaningKey = picked.word.meaning.trim();
      const seenWords = new Set<string>([pickedWordKey]);
      const seenMeanings = new Set<string>([pickedMeaningKey]);
      const distractors: Array<{ word: VocabEntry; unitLabel: string }> = [];
      for (const cand of shuffle(wordPool)) {
        if (cand.word.id === picked.word.id) continue;
        const wk = cand.word.word.trim().toLowerCase();
        const mk = cand.word.meaning.trim();
        if (seenWords.has(wk) || seenMeanings.has(mk)) continue;
        seenWords.add(wk);
        seenMeanings.add(mk);
        distractors.push(cand);
        if (distractors.length >= 3) break;
      }

      // Floor 1-2 favor multiple choice; higher floors mix spelling too
      const roll = Math.random();
      const canSpell =
        picked.word.word.length >= 3 &&
        picked.word.word.length <= 12 &&
        /^[a-zA-Z]+$/.test(picked.word.word);
      const kind: ChallengeKind =
        targetFloor >= 2 && canSpell && roll < 0.28
          ? 'spell'
          : roll < 0.64
          ? 'listen_meaning'
          : 'meaning_word';

      const oracleStacks = currentBlessings.filter((b) => b.effectKey === 'oracle_hint').length;

      const rawOptions = shuffle([
        {
          label: kind === 'meaning_word' ? picked.word.word : picked.word.meaning,
          isCorrect: true,
          eliminated: false,
        },
        ...distractors.map((d) => ({
          label: kind === 'meaning_word' ? d.word.word : d.word.meaning,
          isCorrect: false,
          eliminated: false,
        })),
      ]);

      if (oracleStacks > 0 && kind !== 'spell') {
        const maxEliminate = Math.min(2, oracleStacks, Math.max(0, rawOptions.length - 2));
        let eliminatedCount = 0;
        for (const opt of rawOptions) {
          if (!opt.isCorrect && eliminatedCount < maxEliminate) {
            opt.eliminated = true;
            eliminatedCount += 1;
          }
        }
      }

      if (ttsTimerRef.current !== null) {
        window.clearTimeout(ttsTimerRef.current);
        ttsTimerRef.current = null;
      }
      if (kind === 'listen_meaning') {
        ttsTimerRef.current = window.setTimeout(() => {
          ttsTimerRef.current = null;
          speakEnglish(picked.word.word, progress.audioPrefs.speechRate);
        }, 120);
      }

      return {
        kind,
        word: picked.word,
        unitLabel: picked.unitLabel,
        options: rawOptions,
      };
    },
    [progress.audioPrefs.speechRate, wordPool]
  );

  const calcEnemyHp = useCallback(
    (f: number) => {
      const isBoss = f % 3 === 0;
      const base = Math.round(derived.attackPower * (2.3 + f * 0.42));
      return isBoss ? Math.round(base * 1.55) : base;
    },
    [derived.attackPower]
  );

  const startFloor = useCallback(
    (targetFloor: number, currentBlessings: TowerBlessingDef[]) => {
      const hp = calcEnemyHp(targetFloor);
      setFloor(targetFloor);
      setEnemyHp(hp);
      setEnemyMaxHp(hp);
      setFrostSavedThisFloor(false);
      setSpellInput('');
      setQuestion(buildQuestion(targetFloor, currentBlessings));
      const g = getGuardianForFloor(targetFloor);
      setCombatLog(
        g.isBoss
          ? `第 ${targetFloor} 层 · 星塔领主「${g.visual.name}」镇守于此！`
          : `第 ${targetFloor} 层 · 「${g.visual.name}」挡住了去路！`
      );
      setPhase('BATTLE');
    },
    [buildQuestion, calcEnemyHp]
  );

  const startNewRun = () => {
    audioEngine.playClick();
    settledRef.current = false;
    setSummary(null);
    setBlessings([]);
    setDraftChoices([]);
    setFloorsCleared(0);
    setHeroHp(derived.maxHp);
    setShields(1);
    setCombo(0);
    setMaxCombo(0);
    setVoiceCharge(25);
    setEarnedCoins(0);
    setEarnedExp(0);
    setEarnedBiscuits(0);
    setEarnedStarRibbon(0);
    startFloor(1, []);
  };

  const finishRun = useCallback(
    (
      finalCleared: number,
      finalMaxCombo: number,
      coinsSum: number,
      expSum: number,
      biscuitsSum: number,
      ribbonSum: number,
      retreated: boolean
    ) => {
      if (settledRef.current) return;
      settledRef.current = true;
      clearPendingTimers();
      stopSpeaking();
      const res = onCompleteRun({
        floorsCleared: finalCleared,
        earnedCoins: coinsSum,
        earnedExp: expSum,
        earnedBiscuits: biscuitsSum,
        earnedStarRibbon: ribbonSum,
      });
      setSummary({
        floorsCleared: finalCleared,
        maxCombo: finalMaxCombo,
        earnedCoins: coinsSum,
        earnedExp: expSum,
        earnedBiscuits: biscuitsSum,
        earnedStarRibbon: ribbonSum,
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        isNewRecord: res.isNewRecord,
        retreated,
      });
      setPhase('SUMMARY');
    },
    [clearPendingTimers, onCompleteRun]
  );

  const handleFloorVictory = useCallback(
    (nextCleared: number, isBoss: boolean) => {
      audioEngine.playVictory();
      stopSpeaking();
      if (ttsTimerRef.current !== null) {
        window.clearTimeout(ttsTimerRef.current);
        ttsTimerRef.current = null;
      }
      const coinBless = countBlessing('double_coins');
      const bossSlayer = countBlessing('boss_slayer');
      const floorCoins = Math.round(
        (26 + floor * 9) * (isBoss ? 1.6 : 1) * (1 + coinBless * 0.65) * derived.coinMultiplier
      );
      const floorExp = Math.round((30 + floor * 10) * (isBoss ? 1.5 : 1) * derived.expMultiplier);
      const floorBiscuits = isBoss ? 1 + (coinBless > 0 ? 1 : 0) : floor % 3 === 2 && coinBless > 0 ? 1 : 0;
      const floorRibbon = isBoss ? 1 + (bossSlayer > 0 ? 1 : 0) : 0;

      setFloorsCleared(nextCleared);
      setEarnedCoins((c) => c + floorCoins);
      setEarnedExp((e) => e + floorExp);
      setEarnedBiscuits((b) => b + floorBiscuits);
      setEarnedStarRibbon((r) => r + floorRibbon);

      // Shield regen blessing every 2 floors
      if (countBlessing('mistake_shield') > 0 && nextCleared % 2 === 0) {
        setShields((s) => Math.min(3, s + 1));
      }

      // Draft 3 unique blessings
      const choices = shuffle(TOWER_BLESSINGS).slice(0, 3);
      setDraftChoices(choices);
      setPhase('BLESSING');
    },
    [countBlessing, derived.coinMultiplier, derived.expMultiplier, floor]
  );

  const applyDamageToEnemy = useCallback(
    (baseDmg: number, labelNote: string, nextComboVal: number) => {
      const guardian = getGuardianForFloor(floor);
      const atkStacks = countBlessing('atk_boost');
      const critStacks = countBlessing('crit_overdrive');
      const meteorStacks = countBlessing('combo_meteor');
      const bossStacks = countBlessing('boss_slayer');
      const vampStacks = countBlessing('vampiric_heal');
      const voiceStacks = countBlessing('voice_supernova');

      let dmg = Math.round(baseDmg * (1 + atkStacks * 0.28));
      if (guardian.isBoss && bossStacks > 0) {
        dmg = Math.round(dmg * (1 + bossStacks * 0.5));
      }
      const critChance = Math.min(0.95, derived.critRate + critStacks * 0.22);
      const isCrit = Math.random() < critChance;
      if (isCrit) {
        dmg = Math.round(dmg * (critStacks > 0 ? 2.0 : 1.55));
      }
      let meteorTriggered = false;
      if (meteorStacks > 0 && nextComboVal > 0 && nextComboVal % 3 === 0) {
        dmg = Math.round(dmg * (1 + 0.65 * meteorStacks));
        meteorTriggered = true;
      }

      if (vampStacks > 0) {
        const heal = 14 * vampStacks;
        setHeroHp((hp) => Math.min(derived.maxHp, hp + heal));
      }

      const chargeGain = voiceStacks > 0 ? 50 : 28;
      setVoiceCharge((v) => Math.min(100, v + chargeGain));

      setEnemyHurt(true);
      if (hurtTimerRef.current !== null) window.clearTimeout(hurtTimerRef.current);
      hurtTimerRef.current = window.setTimeout(() => setEnemyHurt(false), 260);

      const nextEnemyHp = Math.max(0, enemyHp - dmg);
      setEnemyHp(nextEnemyHp);
      setCombatLog(
        `${labelNote}${isCrit ? '【暴击】' : ''}${meteorTriggered ? '【星陨连击】' : ''}造成 ${dmg} 点伤害！`
      );

      if (nextEnemyHp <= 0) {
        handleFloorVictory(floorsCleared + 1, guardian.isBoss);
      } else {
        setSpellInput('');
        setQuestion(buildQuestion(floor, blessings));
      }
    },
    [
      blessings,
      buildQuestion,
      countBlessing,
      derived.critRate,
      derived.maxHp,
      enemyHp,
      floor,
      floorsCleared,
      handleFloorVictory,
    ]
  );

  const handleCorrectAnswer = () => {
    if (phase !== 'BATTLE' || !question) return;
    audioEngine.playStar();
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setMaxCombo((m) => Math.max(m, nextCombo));
    const comboMult = 1 + Math.min(0.8, nextCombo * 0.08);
    const dmg = Math.round(derived.attackPower * 1.12 * comboMult);
    applyDamageToEnemy(dmg, `词锋命中「${question.word.word}」`, nextCombo);
  };

  const handleWrongAnswer = (wrongWord: VocabEntry, unitLabel: string) => {
    if (phase !== 'BATTLE' || !question) return;
    audioEngine.playWrong();
    onRecordMistake(wrongWord, unitLabel);

    const frostStacks = countBlessing('frost_stasis');
    const keepCombo = frostStacks > 0 && !frostSavedThisFloor;
    if (keepCombo) {
      setFrostSavedThisFloor(true);
    } else {
      setCombo(0);
    }

    // Check Shield or Mistake Guard
    if (shields > 0) {
      setShields((s) => s - 1);
      setCombatLog(
        `月光护盾抵挡了反击！正确词义：${wrongWord.word} = ${wrongWord.meaning}${keepCombo ? '（霜珀保住连击）' : ''}`
      );
      setSpellInput('');
      setQuestion(buildQuestion(floor, blessings));
      return;
    }

    if (Math.random() < derived.mistakeGuardChance) {
      setCombatLog(
        `灵巧闪避触发免伤！正确词义：${wrongWord.word} = ${wrongWord.meaning}`
      );
      setSpellInput('');
      setQuestion(buildQuestion(floor, blessings));
      return;
    }

    const guardian = getGuardianForFloor(floor);
    const rawHit = Math.round((20 + floor * 4) * (guardian.isBoss ? 1.3 : 1));
    const hit = frostStacks > 0 ? Math.round(rawHit * 0.6) : rawHit;
    const nextHp = Math.max(0, heroHp - hit);
    setHeroHp(nextHp);
    setHeroHurt(true);
    if (heroHurtTimerRef.current !== null) window.clearTimeout(heroHurtTimerRef.current);
    heroHurtTimerRef.current = window.setTimeout(() => {
      heroHurtTimerRef.current = null;
      setHeroHurt(false);
    }, 260);
    setCombatLog(
      `受到 ${hit} 点反击！正确答案：${wrongWord.word}（${wrongWord.meaning}）`
    );

    if (nextHp <= 0) {
      finishRun(
        floorsCleared,
        maxCombo,
        earnedCoins,
        earnedExp,
        earnedBiscuits,
        earnedStarRibbon,
        false
      );
    } else {
      setSpellInput('');
      setQuestion(buildQuestion(floor, blessings));
    }
  };

  const handleSelectBlessing = (picked: TowerBlessingDef) => {
    audioEngine.playStar();
    const nextBlessings = [...blessings, picked];
    setBlessings(nextBlessings);

    // Immediate on-pick effects
    if (picked.effectKey === 'mistake_shield') {
      setShields((s) => Math.min(3, s + 1));
    }
    if (picked.effectKey === 'vampiric_heal') {
      setHeroHp((hp) => Math.min(derived.maxHp, hp + Math.round(derived.maxHp * 0.35)));
    }
    startFloor(floor + 1, nextBlessings);
  };

  const handleVoiceBurstResult = (res: PronunciationEvalResult) => {
    setVoiceModalOpen(false);
    if (phase !== 'BATTLE') return;
    if (res.grade === 'C') {
      setCombatLog('本次朗读暂未达 B 级，天籁蓄力已完整保留，随时可重听示范再次释放！');
      return;
    }
    setVoiceCharge(0);
    const superStacks = countBlessing('voice_supernova');
    const ratio =
      superStacks > 0
        ? res.grade === 'S'
          ? 0.62
          : 0.55
        : res.grade === 'S'
        ? 0.45
        : res.grade === 'A'
        ? 0.36
        : 0.25;
    const burstDmg = Math.max(derived.attackPower * 2, Math.round(enemyMaxHp * ratio));
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setMaxCombo((m) => Math.max(m, nextCombo));
    audioEngine.playVictory();
    applyDamageToEnemy(burstDmg, `AI 天籁爆发（${res.grade} 级）`, nextCombo);
  };

  const guardian = getGuardianForFloor(floor);
  const hasOracle = countBlessing('oracle_hint') > 0;
  const spellHintText = useMemo(() => {
    if (!question || question.kind !== 'spell') return '';
    const w = question.word.word;
    if (w.length <= 2) return w[0] + '_';
    if (hasOracle) {
      return `${w[0]}${' _ '.repeat(Math.max(1, w.length - 2))}${w[w.length - 1]}`;
    }
    return `${w[0]}${' _ '.repeat(w.length - 1)}`;
  }, [hasOracle, question]);

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Top Bar */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (phase === 'BATTLE' || phase === 'BLESSING') {
                  if (floorsCleared === 0) {
                    clearPendingTimers();
                    stopSpeaking();
                    setPhase('LOBBY');
                    return;
                  }
                  finishRun(
                    floorsCleared,
                    maxCombo,
                    earnedCoins,
                    earnedExp,
                    earnedBiscuits,
                    earnedStarRibbon,
                    true
                  );
                } else {
                  clearPendingTimers();
                  stopSpeaking();
                  onBack();
                }
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE6D9] bg-white px-4 py-2 text-sm font-bold text-[#2F4538] shadow-xs hover:bg-[#F5FAF3]"
            >
              <ArrowLeft className="h-4 w-4" />
              {phase === 'BATTLE' || phase === 'BLESSING'
                ? floorsCleared > 0
                  ? '见好就收 · 结算奖励'
                  : '撤回塔外'
                : '返回浮岛'}
            </button>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1E3328] sm:text-2xl">
                无尽星光爬塔
              </h1>
              <p className="text-xs font-medium text-[#5D7366]">
                肉鸽星光祝福三选一 · 每 3 层镇塔 Boss · 考验连击与全词库实力
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-extrabold tabular-nums">
            <div className="flex items-center gap-1.5 rounded-2xl border border-[#CEDBF5] bg-[#EEF4FF] px-3.5 py-2 text-[#2E5299]">
              <Trophy className="h-4 w-4 text-[#D49B2A]" />
              最高纪录：{stState.bestFloor} 层
            </div>
            <div className="hidden items-center gap-1.5 rounded-2xl border border-[#EFE2BE] bg-[#FDF7E7] px-3.5 py-2 text-[#8E6514] sm:flex">
              <Coins className="h-4 w-4 text-[#D49B2A]" />
              {progress.coins}
            </div>
          </div>
        </header>

        {/* ── PHASE 1: LOBBY ── */}
        {phase === 'LOBBY' && (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Hero Ready Card */}
            <div className="rounded-3xl border border-[#D4DFF2] bg-gradient-to-br from-[#1C2847] via-[#273761] to-[#1A2440] p-6 text-white shadow-md lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#BDD2FA]">
                <span>ENDLESS STARLIGHT TOWER</span>
                <span className="tabular-nums">累计挑战 {stState.totalRuns} 次</span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-black text-white">
                登上浮岛星穹 · 肉鸽祝福无尽攀登
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#D7E3FB]">
                每通关一层即可从 3 个星光祝福中任选 1 个叠加流派（星陨连击、月光容错盾、天籁超新星等），随时可以见好就收带走全部战利品！
              </p>

              <div className="my-5 flex items-center justify-around rounded-2xl border border-white/15 bg-white/8 px-4 py-3">
                <div className="flex items-center gap-2">
                  <HeroPaperDoll rpg={rpg} size={110} showMedal={false} />
                  <PetAvatar pet={activePet} size={58} stage={petStage} />
                </div>
                <div className="space-y-1.5 text-xs tabular-nums">
                  <div className="font-extrabold text-[#FFE28A]">
                    综合战力 {derived.combatPower}
                  </div>
                  <div className="text-[#DCE7FD]">
                    生命 {derived.maxHp} · 攻击 {derived.attackPower}
                  </div>
                  <div className="text-[#DCE7FD]">
                    暴击 {Math.round(derived.critRate * 100)}% · 免伤 {Math.round(derived.mistakeGuardChance * 100)}%
                  </div>
                  {derived.petBonus && (
                    <div className="text-[#A8F0CE]">
                      灵伴技能：{derived.petBonus.activeSkillName}
                    </div>
                  )}
                </div>
              </div>

              {/* Grade Vocabulary Range Selector */}
              <div className="mb-4">
                <div className="mb-1.5 text-xs font-bold text-[#C8D8FA]">选择挑战词库范围：</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'all' as const, label: '全初中词库' },
                    { id: '7' as const, label: '七年级' },
                    { id: '8' as const, label: '八年级' },
                    { id: '9' as const, label: '九年级' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setGradeFilter(g.id);
                      }}
                      className={`min-h-[38px] rounded-xl text-xs font-bold transition ${
                        gradeFilter === g.id
                          ? 'bg-[#F5C443] text-[#2A1D06]'
                          : 'bg-white/12 text-white hover:bg-white/20'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={startNewRun}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F5C443] px-6 text-base font-black text-[#2B1D05] shadow-md transition hover:bg-[#E7B534]"
              >
                <Swords className="h-5 w-5" />
                立即开始星光爬塔
              </button>
            </div>

            {/* Milestones Sidebar */}
            <div className="rounded-3xl border border-[#DCE5DA] bg-white p-5 shadow-xs lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold text-[#1E3328]">
                  层数里程碑悬赏
                </h3>
                <span className="text-xs font-bold text-[#3B64B0] tabular-nums">
                  最高 {stState.bestFloor} 层
                </span>
              </div>

              {milestoneToast && (
                <div className="mb-3 rounded-xl border border-[#C6E5D0] bg-[#EEF9F1] px-3 py-2 text-xs font-bold text-[#176442]">
                  {milestoneToast}
                </div>
              )}

              <div className="space-y-2.5">
                {TOWER_MILESTONES.map((m) => {
                  const claimed = stState.claimedMilestones.includes(m.id);
                  const reached = stState.bestFloor >= m.floor;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl border p-3.5 ${
                        claimed
                          ? 'border-[#DCE5DA] bg-[#F7FAF6]'
                          : reached
                          ? 'border-[#E6C068] bg-[#FFFBEB]'
                          : 'border-[#E6ECE4] bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-[#1E3328] text-xs">{m.title}</div>
                        <span className="text-[11px] font-extrabold text-[#3B64B0] tabular-nums">
                          {Math.min(stState.bestFloor, m.floor)}/{m.floor} 层
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#5D7366] tabular-nums">
                        奖励：{m.rewardCoins} 枫币 · {m.rewardExp} EXP · {m.rewardBiscuits} 宠物饼干 · {m.rewardStarRibbon} 丝带
                        {m.rewardPotentialCubes ? ` · ${m.rewardPotentialCubes} 魔方` : ''}
                      </p>
                      <div className="mt-2.5">
                        {claimed ? (
                          <div className="flex items-center gap-1 text-[11px] font-bold text-[#1F8A5B]">
                            <Check className="h-3.5 w-3.5" />
                            已领取
                          </div>
                        ) : reached ? (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onClaimMilestone(m.id);
                              if (res.ok) {
                                audioEngine.playVictory();
                                setMilestoneToast(`成功领取「${m.title}」里程碑大礼！`);
                              } else {
                                setMilestoneToast(res.reason ?? '领取失败');
                              }
                            }}
                            className="min-h-[36px] w-full rounded-xl bg-[#D98218] text-xs font-extrabold text-white hover:bg-[#BE7012]"
                          >
                            领取里程碑奖励
                          </button>
                        ) : (
                          <div className="text-[11px] font-semibold text-[#8A9B90]">
                            突破第 {m.floor} 层解锁领取
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── PHASE 2: BATTLE ── */}
        {phase === 'BATTLE' && question && (
          <div className="space-y-4">
            {/* Starry Battle Stage */}
            <div className="relative overflow-hidden rounded-3xl border border-[#3B4C7A] bg-gradient-to-b from-[#1B2544] via-[#26345E] to-[#1D2B4C] p-5 text-white shadow-md">
              {/* Top Floor & HUD Strip */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="rounded-xl bg-[#F5C443] px-3 py-1 font-black text-[#2A1D05]">
                    第 {floor} 层 {guardian.isBoss ? '· 镇塔 Boss' : ''}
                  </span>
                  <span className="flex items-center gap-1 text-[#FFD878]">
                    <Flame className="h-3.5 w-3.5" />
                    {combo} 连击
                  </span>
                  <span className="flex items-center gap-1 text-[#99D6FF]">
                    <Shield className="h-3.5 w-3.5" />
                    护盾 {shields}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[#DCE8FF]">
                  <span>本局已获 {earnedCoins} 枫币</span>
                  <span>已通关 {floorsCleared} 层</span>
                </div>
              </div>

              {/* Fighter Row */}
              <div className="grid items-center gap-4 sm:grid-cols-2">
                {/* Hero + Pet */}
                <div
                  className={`flex items-center gap-3 rounded-2xl border border-white/15 bg-white/8 p-3.5 transition-transform ${
                    heroHurt ? '-translate-x-2 border-[#F87171]' : ''
                  }`}
                >
                  <div className="flex items-end">
                    <HeroPaperDoll rpg={rpg} size={102} showMedal={false} />
                    <PetAvatar pet={activePet} size={50} stage={petStage} className="-ml-3" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="flex items-center gap-1 text-[#FECACA]">
                        <Heart className="h-3.5 w-3.5 fill-current" />
                        生命值
                      </span>
                      <span className="tabular-nums">
                        {heroHp} / {derived.maxHp}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#10B981] transition-all"
                        style={{ width: `${Math.max(0, Math.round((heroHp / derived.maxHp) * 100))}%` }}
                      />
                    </div>

                    {/* Voice Supernova Gauge */}
                    <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[#F5D0FE]">
                      <span className="flex items-center gap-1">
                        <Zap className="h-3 w-3" />
                        天籁爆发充能
                      </span>
                      <span className="tabular-nums">{voiceCharge}%</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F472B6] to-[#FBBF24] transition-all"
                        style={{ width: `${voiceCharge}%` }}
                      />
                    </div>
                    {voiceCharge >= 100 && (
                      <button
                        type="button"
                        onClick={() => setVoiceModalOpen(true)}
                        className="mt-2.5 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#EC4899] px-3 text-xs font-extrabold text-white shadow-sm hover:bg-[#DB2777]"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        释放 AI 天籁爆发（重创守卫！）
                      </button>
                    )}
                  </div>
                </div>

                {/* Tower Guardian */}
                <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/8 p-3.5">
                  <TowerGuardianSvg visual={guardian.visual} isBoss={guardian.isBoss} hurt={enemyHurt} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {guardian.isBoss && <Crown className="h-4 w-4 text-[#F9D56E]" />}
                      <span className="truncate font-display text-base font-extrabold text-white">
                        {guardian.visual.name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#C8D8FA]">{guardian.visual.quote}</p>
                    <div className="mt-2.5 flex items-center justify-between text-xs font-bold tabular-nums">
                      <span className="text-[#FDE68A]">守卫血量</span>
                      <span>
                        {enemyHp} / {enemyMaxHp}
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EF4444] transition-all"
                        style={{ width: `${Math.max(0, Math.round((enemyHp / enemyMaxHp) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Roguelike Blessings Strip + Combat Log */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs">
                <div className="font-bold text-[#FFE8A3]">{combatLog}</div>
                {blessings.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {blessings.slice(-5).map((b, idx) => (
                      <span
                        key={`${b.id}_${idx}`}
                        className="rounded-lg bg-white/15 px-2 py-0.5 font-bold text-white"
                      >
                        ✦ {b.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Interactive English Challenge Card */}
            <div className="rounded-3xl border border-[#DCE5DA] bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-[#3B64B0]">
                  {question.kind === 'listen_meaning'
                    ? '听音辨意 · 选出正确中文释义'
                    : question.kind === 'meaning_word'
                    ? '词义破击 · 选出对应英文单词'
                    : '星锋拼写 · 拼出对应英文单词'}
                </span>
                <span className="font-medium text-[#6C7F73]">{question.unitLabel}</span>
              </div>

              {/* Prompt Box */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5ECE4] bg-[#F8FBF7] px-5 py-4">
                <div>
                  {question.kind === 'listen_meaning' ? (
                    <>
                      <div className="font-en text-2xl font-black text-[#1D2E25]">
                        {question.word.word}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5E7366]">
                        {question.word.phonetic} · {question.word.pos}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-xl font-black text-[#1D2E25]">
                        {question.word.meaning}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5E7366]">
                        {question.word.pos}
                        {question.kind === 'spell' ? ` · 提示：${spellHintText}` : ''}
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speakEnglish(question.word.word, progress.audioPrefs.speechRate)}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#CDE2D4] bg-white px-3.5 text-xs font-bold text-[#1F8A5B] hover:bg-[#EEF9F1]"
                >
                  <Volume2 className="h-4 w-4" />
                  听发音
                </button>
              </div>

              {/* Options or Spelling Form */}
              {question.kind === 'spell' ? (
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const cleaned = spellInput.trim().toLowerCase();
                    if (!cleaned) return;
                    if (cleaned === question.word.word.trim().toLowerCase()) {
                      handleCorrectAnswer();
                    } else {
                      handleWrongAnswer(question.word, question.unitLabel);
                    }
                  }}
                  className="flex flex-col gap-3 sm:flex-row"
                >
                  <input
                    type="text"
                    value={spellInput}
                    onChange={(e) => setSpellInput(e.target.value)}
                    placeholder="输入英文单词拼写，回车出击..."
                    autoFocus
                    className="min-h-[48px] flex-1 rounded-2xl border-2 border-[#D2DFD4] bg-white px-4 font-en text-base font-bold text-[#1D2E25] outline-none focus:border-[#3B64B0]"
                  />
                  <button
                    type="submit"
                    className="min-h-[48px] rounded-2xl bg-[#3B64B0] px-6 text-sm font-extrabold text-white hover:bg-[#2E5299]"
                  >
                    确认拼写出击
                  </button>
                </form>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {question.options.map((opt, idx) => (
                    <button
                      key={`${opt.label}_${idx}`}
                      type="button"
                      disabled={opt.eliminated}
                      onClick={() => {
                        if (opt.isCorrect) {
                          handleCorrectAnswer();
                        } else {
                          handleWrongAnswer(question.word, question.unitLabel);
                        }
                      }}
                      className={`min-h-[52px] rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition ${
                        opt.eliminated
                          ? 'cursor-not-allowed border-[#ECEFE9] bg-[#F5F7F4] text-[#B2BEB6] line-through'
                          : 'border-[#DCE6DA] bg-white text-[#1E3328] hover:border-[#3B64B0] hover:bg-[#F2F6FF]'
                      }`}
                    >
                      <span className="mr-2 text-xs font-black text-[#7C8F82]">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span className={question.kind === 'meaning_word' ? 'font-en text-base' : ''}>
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── PHASE 3: ROGUELIKE BLESSING DRAFT ── */}
        {phase === 'BLESSING' && (
          <div className="rounded-3xl border border-[#D4DFF2] bg-gradient-to-b from-[#1E2A4A] to-[#273861] p-6 text-white shadow-lg">
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFE28A]">
                <Sparkles className="h-4 w-4" />
                第 {floor} 层突破成功 · 肉鸽星光祝福三选一
              </div>
              <h2 className="mt-1 font-display text-2xl font-black">
                选择 1 项星光祝福，迎战第 {floor + 1} 层！
              </h2>
              <p className="mt-1 text-xs text-[#CBD8F5]">
                同类祝福可以叠加增强效果，打造属于你的爬塔无敌流派！
              </p>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {draftChoices.map((b) => {
                const rarity = RARITY_META[b.rarity];
                const ownedCount = countBlessing(b.effectKey);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBlessing(b)}
                    className="group flex flex-col justify-between rounded-2xl border-2 border-white/20 bg-white p-5 text-left text-[#1E3328] shadow-md transition hover:-translate-y-1 hover:border-[#F5C443]"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span style={{ color: rarity.textColor }}>{rarity.label}祝福</span>
                        {ownedCount > 0 && (
                          <span className="text-[#3B64B0] tabular-nums">已叠加 ×{ownedCount}</span>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-black" style={{ color: b.accentColor }}>
                        {b.name}
                      </h3>
                      <div className="font-en text-[11px] font-bold text-[#7A8C80]">{b.enName}</div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#465C4E]">{b.desc}</p>
                    </div>

                    <div
                      className="mt-4 rounded-xl py-2 text-center text-xs font-extrabold text-white transition group-hover:brightness-105"
                      style={{ backgroundColor: b.accentColor }}
                    >
                      选择此祝福 → 登第 {floor + 1} 层
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={() =>
                  finishRun(
                    floorsCleared,
                    maxCombo,
                    earnedCoins,
                    earnedExp,
                    earnedBiscuits,
                    earnedStarRibbon,
                    true
                  )
                }
                className="text-xs font-bold text-[#CBD8F5] underline-offset-4 hover:text-white hover:underline"
              >
                见好就收 · 带走本局全部战利品（已通关 {floorsCleared} 层）
              </button>
            </div>
          </div>
        )}

        {/* ── PHASE 4: RUN SUMMARY ── */}
        {phase === 'SUMMARY' && summary && (
          <div className="mx-auto max-w-xl rounded-3xl border border-[#DCE5DA] bg-white p-6 text-center shadow-sm">
            <Trophy className="mx-auto h-12 w-12 text-[#D99B26]" />
            <h2 className="mt-2 font-display text-2xl font-black text-[#1E3328]">
              {summary.retreated ? '星塔凯旋结算' : '星塔挑战结束'}
            </h2>
            <p className="mt-1 text-sm font-bold text-[#3B64B0] tabular-nums">
              本次突破 {summary.floorsCleared} 层 · 最高连击 {summary.maxCombo}
              {summary.isNewRecord && ' · 刷新个人最高纪录！'}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-[#F6FAF4] p-4 text-xs font-extrabold text-[#1E3328] tabular-nums sm:grid-cols-4">
              <div>
                <div className="text-[#667B6E]">枫币</div>
                <div className="mt-0.5 text-base text-[#9A5B13]">+{summary.earnedCoins}</div>
              </div>
              <div>
                <div className="text-[#667B6E]">冒险经验</div>
                <div className="mt-0.5 text-base text-[#1F8A5B]">+{summary.earnedExp}</div>
              </div>
              <div>
                <div className="text-[#667B6E]">宠物饼干</div>
                <div className="mt-0.5 text-base text-[#D97B38]">+{summary.earnedBiscuits}</div>
              </div>
              <div>
                <div className="text-[#667B6E]">星光丝带</div>
                <div className="mt-0.5 text-base text-[#C85A7C]">+{summary.earnedStarRibbon}</div>
              </div>
            </div>

            {summary.leveledUp && (
              <div className="mt-3 rounded-xl bg-[#FFF6DC] px-4 py-2 text-xs font-extrabold text-[#9A5B13]">
                恭喜升级！当前冒险家等级 Lv.{summary.newLevel}！
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startNewRun}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#3B64B0] px-5 text-sm font-extrabold text-white hover:bg-[#2E5299]"
              >
                <RotateCcw className="h-4 w-4" />
                再攀一次星塔
              </button>
              <button
                type="button"
                onClick={() => setPhase('LOBBY')}
                className="min-h-[46px] rounded-2xl border border-[#DCE5DA] bg-white px-5 text-sm font-bold text-[#2F4538] hover:bg-[#F5FAF3]"
              >
                返回星塔大厅
              </button>
            </div>
          </div>
        )}
      </div>

      <VoiceChantModal
        open={voiceModalOpen}
        context="tower"
        mode="word"
        targetText={question?.word.word ?? 'starlight'}
        phonetic={question?.word.phonetic}
        meaningZh={question?.word.meaning}
        speechRate={progress.audioPrefs.speechRate}
        onApplyResult={handleVoiceBurstResult}
        onClose={() => setVoiceModalOpen(false)}
      />
    </div>
  );
}
