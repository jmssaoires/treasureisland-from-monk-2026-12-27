import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  FlaskConical,
  Heart,
  Mic,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  CompanionPet,
  ConsumableKey,
  ContinentTheme,
  DerivedStats,
  LootDropSummary,
  PronunciationEvalResult,
  RpgState,
  VocabEntry,
} from '../types';
import { CLASS_MOBILITY, JOBS, SKILLS } from '../data/rpgData';
import { expRequiredForLevel, rollHuntLoot } from '../utils/rpgEngine';
import { audioEngine, speakEnglish } from '../utils/audio';
import { isMeaningConflicting } from '../utils/repoParser';
import { PRONUNCIATION_POWER_TABLE } from '../utils/speakingApi';
import { pickMonsterTaunt } from '../data/funGameData';
import { drawHeroOnCanvas, resolveHeroAppearance } from './HeroPaperDoll';
import { VoiceChantModal } from './VoiceChantModal';

interface MapleHuntViewProps {
  unitTitle: string;
  unitCode: string;
  continent: ContinentTheme;
  words: VocabEntry[];
  allPool: VocabEntry[];
  activePet: CompanionPet;
  rpg: RpgState;
  derived: DerivedStats;
  speechRate: number;
  mode: 'maple_hunt' | 'review';
  starterWarmup?: boolean;
  paused?: boolean;
  onUseConsumable: (key: ConsumableKey) => void;
  onWrong: (word: VocabEntry) => void;
  onReviewCorrect?: (word: VocabEntry) => void;
  onPronunciationResult?: (result: PronunciationEvalResult) => void;
  onComplete: (result: {
    starsEarned: number;
    coinsEarned: number;
    expEarned: number;
    wrongCount: number;
    correctKills: number;
    maxCombo: number;
    feverCoinsEarned?: number;
    goldenMimicsCaught?: number;
    loot: LootDropSummary;
    usedExpCharm: boolean;
    mode: 'maple_hunt' | 'review';
  }) => void;
  onExit: () => void;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  isGround?: boolean;
}

interface Rope {
  x: number;
  topY: number;
  bottomY: number;
}

interface WordMonster {
  id: number;
  word: VocabEntry;
  isTarget: boolean;
  x: number;
  y: number;
  vx: number;
  minX: number;
  maxX: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  dead: boolean;
  species: 'slime' | 'mushroom' | 'piglet' | 'golem' | 'elite_slime' | 'mimic_chest';
  isElite?: boolean;
  color: string;
  bobOffset: number;
}

interface EnemySpore {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetMonsterId?: number;
  damage: number;
  isCrit: boolean;
  color: string;
  radius: number;
  kind: 'slash' | 'orb' | 'arrow' | 'star' | 'meteor';
  life: number;
  bonusCoins?: boolean;
}

interface DamageNumber {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  isCrit: boolean;
  life: number;
}

interface BouncingLoot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'coin' | 'hp' | 'mp' | 'scroll' | 'cube';
  value: number;
  collected: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  r: number;
}

interface FeverSlime {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  value: number;
  kind: 'mini_chest' | 'coin_slime';
  hue: string;
}

const LOGICAL_W = 920;
const LOGICAL_H = 500;
const GROUND_Y = 446;

const PLATFORMS: Platform[] = [
  { x: 0, y: GROUND_Y, w: LOGICAL_W, isGround: true },
  { x: 58, y: 332, w: 300 },
  { x: 562, y: 332, w: 300 },
  { x: 250, y: 214, w: 420 },
];

const ROPES: Rope[] = [
  { x: 292, topY: 214, bottomY: GROUND_Y },
  { x: 628, topY: 214, bottomY: GROUND_Y },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getEntryShape(entry: VocabEntry): 'phrase' | 'abbr' | 'word' {
  if (entry.kind === 'phrase' || entry.word.trim().includes(' ')) return 'phrase';
  if (entry.kind === 'abbr' || /^[A-Z]{2,}$/.test(entry.word.trim())) return 'abbr';
  return 'word';
}

function buildOptions(target: VocabEntry, pool: VocabEntry[]): VocabEntry[] {
  const targetShape = getEntryShape(target);
  const nonConflicting = pool.filter((w) => !isMeaningConflicting(w, target));
  const sameShape = shuffle(nonConflicting.filter((w) => getEntryShape(w) === targetShape));
  const otherShape = shuffle(nonConflicting.filter((w) => getEntryShape(w) !== targetShape));
  const chosen: VocabEntry[] = [target];
  for (const cand of [...sameShape, ...otherShape]) {
    if (chosen.length >= 4) break;
    if (!chosen.some((x) => isMeaningConflicting(x, cand))) chosen.push(cand);
  }
  if (chosen.length < 4) {
    for (const cand of shuffle(pool)) {
      if (chosen.length >= 4) break;
      if (!chosen.some((x) => x.word.toLowerCase() === cand.word.toLowerCase())) chosen.push(cand);
    }
  }
  return shuffle(chosen);
}

function spawnWordMonsters(
  target: VocabEntry,
  options: VocabEntry[],
  continentOrder: number,
  heroAtk: number,
  waveIndex: number,
  isBeginnerSimple = false
): WordMonster[] {
  const slots = [
    { x: 170, y: 332, minX: 90, maxX: 325 },
    { x: 740, y: 332, minX: 595, maxX: 830 },
    { x: 460, y: 214, minX: 290, maxX: 630 },
    { x: 700, y: GROUND_Y, minX: 110, maxX: 820 },
  ];
  const palette = [
    { species: 'slime' as const, color: '#64BA7A' },
    { species: 'mushroom' as const, color: '#E07A3C' },
    { species: 'piglet' as const, color: '#E594A5' },
    { species: 'golem' as const, color: '#7D8CC4' },
  ];
  // Every 4th wave spawns a Golden Elite or Mimic Chest target (disabled during Lv.1 starter warmup)
  const isEliteWave = !isBeginnerSimple && waveIndex > 0 && waveIndex % 4 === 3;
  const eliteKind: 'elite_slime' | 'mimic_chest' =
    (waveIndex + continentOrder) % 2 === 0 ? 'elite_slime' : 'mimic_chest';
  // Lv.1 / starter warmup: 1 crisp tap defeats the right monster for instant joyful feedback!
  const baseHp = isBeginnerSimple
    ? Math.max(18, Math.round(heroAtk * 0.92))
    : Math.max(40, Math.round(heroAtk * 1.15));

  return options.map((word, idx) => {
    const s = slots[idx % slots.length];
    const p = palette[(idx + continentOrder) % palette.length];
    const dir = idx % 2 === 0 ? 1 : -1;
    const isTarget = word.word.toLowerCase() === target.word.toLowerCase();
    const elite = isEliteWave && isTarget;
    const hp = elite ? Math.round(baseHp * 1.45) : baseHp;
    const patrolSpeed = isBeginnerSimple ? 0.58 + (idx % 2) * 0.14 : 0.75 + (idx % 3) * 0.2 + (elite ? 0.2 : 0);
    return {
      id: idx + 1,
      word,
      isTarget,
      x: s.x,
      y: s.y,
      vx: dir * patrolSpeed,
      minX: s.minX,
      maxX: s.maxX,
      hp,
      maxHp: hp,
      hitFlash: 0,
      dead: false,
      species: elite ? eliteKind : p.species,
      isElite: elite,
      color: elite ? (eliteKind === 'elite_slime' ? '#E5A82E' : '#C97B2E') : p.color,
      bobOffset: idx * 1.4,
    };
  });
}

export function MapleHuntView({
  unitTitle,
  unitCode,
  continent,
  words,
  allPool,
  activePet,
  rpg,
  derived,
  speechRate,
  mode,
  starterWarmup = false,
  paused = false,
  onUseConsumable,
  onWrong,
  onReviewCorrect,
  onPronunciationResult,
  onComplete,
  onExit,
}: MapleHuntViewProps) {
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  const mobility = CLASS_MOBILITY[job.branch];
  const activeSkill1 = SKILLS[job.skillIds[0]];
  const activeSkill2 = SKILLS[job.skillIds[1]];
  const appearance = useMemo(() => resolveHeroAppearance(rpg), [rpg]);
  const isBeginnerSimpleMode = Boolean(starterWarmup || rpg.level <= 1);
  const isPetShiny = Boolean(rpg.shinyPetIds?.includes(activePet.id));
  const [showFullHotbar, setShowFullHotbar] = useState(false);
  const [feverSecLeft, setFeverSecLeft] = useState(0);

  const queue = useMemo(() => shuffle(words).slice(0, Math.min(words.length, 12)), [words]);
  const optionPool = useMemo(() => (allPool.length >= 4 ? allPool : queue), [allPool, queue]);

  const [useDoubleExp] = useState(() => rpg.consumables.expCharm > 0);
  const [index, setIndex] = useState(0);
  const [liveLevel, setLiveLevel] = useState(rpg.level);
  const [hp, setHp] = useState(derived.maxHp);
  const [mp, setMp] = useState(derived.maxMp);
  const [shieldActive, setShieldActive] = useState(false);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [expEarned, setExpEarned] = useState(0);
  const [combo, setCombo] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [cd1, setCd1] = useState(0);
  const [cd2, setCd2] = useState(0);
  const [mobCd, setMobCd] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const currentWord = queue[index];

  // Live refs for 60fps loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchRef = useRef({ left: false, right: false, up: false, down: false });
  const playerRef = useRef({
    x: 170,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    grounded: true,
    jumpsLeft: 2,
    climbing: false,
    dropTimer: 0,
    walkPhase: 0,
    attackAnim: 0,
    attackCd: 0,
    invuln: 50,
    hawkeyeTimer: 0,
    highlightTargetTimer: 0,
    levelUpFxTimer: 0,
    dashTimer: 0,
    glideTimer: 0,
    stealthTimer: 0,
  });
  const petRef = useRef({ x: 128, y: GROUND_Y });
  const monstersRef = useRef<WordMonster[]>([]);
  const enemySporesRef = useRef<EnemySpore[]>([]);
  const sporeCooldownRef = useRef(190);
  const projectilesRef = useRef<Projectile[]>([]);
  const dmgNumsRef = useRef<DamageNumber[]>([]);
  const lootsRef = useRef<BouncingLoot[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const shakeRef = useRef(0);
  const hitStopRef = useRef(0);
  const feverTimerRef = useRef(0);
  const feverSlimesRef = useRef<FeverSlime[]>([]);
  const feverCoinsRef = useRef(0);
  const waveAgeFramesRef = useRef(0);
  const goldenMimicRef = useRef<{
    x: number;
    y: number;
    vx: number;
    timer: number;
    bob: number;
  } | null>(null);
  const goldenMimicsCaughtRef = useRef(0);
  const goldenMimicSpawnedRef = useRef(false);

  const hpRef = useRef(derived.maxHp);
  const mpRef = useRef(derived.maxMp);
  const shieldRef = useRef(false);
  const coinsEarnedRef = useRef(0);
  const expEarnedRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const wrongCountRef = useRef(0);
  const correctKillsRef = useRef(0);
  const cardCountsRef = useRef<Record<string, number>>({});
  const lootBagRef = useRef<LootDropSummary>({
    equipmentTemplates: [],
    hpPotions: 0,
    mpPotions: 0,
    starScrolls: 0,
    expCharms: 0,
    potentialCubes: 0,
    monsterCards: [],
    mysteryEggs: { meadow: 0, starlight: 0, legendary: 0 },
  });
  const missedIdsRef = useRef<Set<string>>(new Set());
  const lockedRoundRef = useRef(false);
  const gameOverRef = useRef(false);
  const pausedRef = useRef(paused);
  const cd1Ref = useRef(0);
  const cd2Ref = useRef(0);
  const mobCdRef = useRef(0);
  const currentWordRef = useRef(currentWord);
  const indexRef = useRef(index);
  const timersRef = useRef<number[]>([]);
  const feedbackTimerRef = useRef<number | null>(null);
  const simulatedLevelRef = useRef(rpg.level);
  const simulatedExpRef = useRef(rpg.exp);
  const consumablesRef = useRef({
    hpPotion: rpg.consumables.hpPotion,
    mpPotion: rpg.consumables.mpPotion,
    shieldScroll: rpg.consumables.shieldScroll,
  });

  useEffect(() => {
    consumablesRef.current = {
      hpPotion: rpg.consumables.hpPotion,
      mpPotion: rpg.consumables.mpPotion,
      shieldScroll: rpg.consumables.shieldScroll,
    };
  }, [rpg.consumables.hpPotion, rpg.consumables.mpPotion, rpg.consumables.shieldScroll]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const showFeedback = useCallback((type: 'ok' | 'err', text: string, clearMs = 1900) => {
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    setFeedback({ type, text });
    if (clearMs > 0) {
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, clearMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    pausedRef.current = paused || voiceOpen;
    if (paused || voiceOpen) {
      keysRef.current.clear();
      touchRef.current = { left: false, right: false, up: false, down: false };
    }
  }, [paused, voiceOpen]);

  useEffect(() => {
    currentWordRef.current = currentWord;
    indexRef.current = index;
    if (!currentWord) return;
    // Clear leftover projectiles & enemy spores from previous wave
    projectilesRef.current = [];
    enemySporesRef.current = [];
    const opts = buildOptions(currentWord, optionPool);
    monstersRef.current = spawnWordMonsters(
      currentWord,
      opts,
      continent.order,
      derived.attackPower,
      index,
      isBeginnerSimpleMode
    );
    waveAgeFramesRef.current = 0;
    lockedRoundRef.current = false;

    // Spawn escaping Golden Mimic surprise event once per hunt (wave 2, or wave 1 in short warmup)!
    if (
      !goldenMimicSpawnedRef.current &&
      (index === 1 || (queue.length <= 2 && index === 0))
    ) {
      goldenMimicSpawnedRef.current = true;
      goldenMimicRef.current = {
        x: Math.random() > 0.5 ? 120 : LOGICAL_W - 120,
        y: GROUND_Y,
        vx: Math.random() > 0.5 ? 3.2 : -3.2,
        timer: 300, // 5 seconds escape window
        bob: 0,
      };
      showFeedback('ok', '✨ 快看！逃跑的【金色宝箱怪】出现啦！5 秒内点它或撞它爆魔蛋！', 2500);
    }
  }, [continent.order, currentWord, derived.attackPower, index, isBeginnerSimpleMode, optionPool, queue.length, showFeedback]);

  const catchGoldenMimic = useCallback(() => {
    const gm = goldenMimicRef.current;
    if (!gm) return;
    goldenMimicRef.current = null;
    goldenMimicsCaughtRef.current += 1;
    const bonusCoins = 60;
    coinsEarnedRef.current += bonusCoins;
    setCoinsEarned(coinsEarnedRef.current);
    const isStarlight = Math.random() < 0.45;
    const curEggs = lootBagRef.current.mysteryEggs ?? { meadow: 0, starlight: 0, legendary: 0 };
    lootBagRef.current.mysteryEggs = {
      ...curEggs,
      meadow: (curEggs.meadow ?? 0) + (isStarlight ? 0 : 1),
      starlight: (curEggs.starlight ?? 0) + (isStarlight ? 1 : 0),
    };
    shakeRef.current = 5.5;
    audioEngine.playConfettiFanfare();
    for (let i = 0; i < 20; i++) {
      const a = (Math.PI * 2 * i) / 20;
      const spd = 2.2 + Math.random() * 3.8;
      particlesRef.current.push({
        x: gm.x,
        y: gm.y - 22,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.5,
        life: 1,
        color: i % 2 === 0 ? '#FFE066' : '#E85D88',
        r: 3.5 + Math.random() * 3,
      });
    }
    dmgNumsRef.current.push({
      x: gm.x,
      y: gm.y - 46,
      vy: -2.4,
      text: `+${bonusCoins}金币 +${isStarlight ? '星光蛋' : '草甸蛋'}!`,
      color: '#D98218',
      isCrit: true,
      life: 1.4,
    });
    showFeedback(
      'ok',
      `🎉 抓住金色宝箱怪！+${bonusCoins} 枫币 & 额外掉落「${isStarlight ? '星光魔蛋' : '草甸彩蛋'} ×1」！`,
      2600
    );
  }, [showFeedback]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.6 + Math.random() * 3.4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.2,
        life: 1,
        color,
        r: 2.8 + Math.random() * 3.4,
      });
    }
  }, []);

  const addDamageNum = useCallback((x: number, y: number, text: string, color: string, isCrit = false) => {
    dmgNumsRef.current.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y - 34,
      vy: -2.2,
      text,
      color,
      isCrit,
      life: 1,
    });
  }, []);

  const spawnMonsterLoot = useCallback(
    (x: number, y: number, extraCoins = false, isElite = false) => {
      const baseCoin = Math.round(
        (12 + Math.min(comboRef.current, 6) * 2.5) * derived.coinMultiplier * (isElite ? 2.1 : 1)
      );
      const count = isElite ? 5 : extraCoins ? 4 : 2;
      for (let i = 0; i < count; i++) {
        lootsRef.current.push({
          id: Math.random(),
          x,
          y: y - 18,
          vx: (Math.random() - 0.5) * 5.6,
          vy: -5.4 - Math.random() * 2.5,
          kind: 'coin',
          value: Math.max(5, Math.round(baseCoin / count)),
          collected: false,
        });
      }
      if (isElite) {
        // Golden Elite / Mimic guarantees a Miracle Cube + Star Scroll!
        lootsRef.current.push(
          {
            id: Math.random(),
            x,
            y: y - 24,
            vx: -2.4,
            vy: -7.2,
            kind: 'cube',
            value: 1,
            collected: false,
          },
          {
            id: Math.random(),
            x,
            y: y - 24,
            vx: 2.4,
            vy: -6.8,
            kind: 'scroll',
            value: 1,
            collected: false,
          }
        );
        return;
      }
      const r = Math.random();
      if (r < 0.24 + derived.dropRateBonus * 0.35) {
        const dropKind = r < 0.05 ? 'cube' : r < 0.11 ? 'scroll' : r < 0.17 ? 'mp' : 'hp';
        lootsRef.current.push({
          id: Math.random(),
          x,
          y: y - 22,
          vx: (Math.random() - 0.5) * 4.5,
          vy: -6.5,
          kind: dropKind,
          value: 1,
          collected: false,
        });
      }
    },
    [derived.coinMultiplier, derived.dropRateBonus]
  );

  const damageHero = useCallback(
    (amount: number, msg: string, ignoreInvuln = false) => {
      if (gameOverRef.current) return;
      if (!ignoreInvuln && playerRef.current.invuln > 0) return;
      if (shieldRef.current) {
        shieldRef.current = false;
        setShieldActive(false);
        playerRef.current.invuln = 55;
        audioEngine.playShieldBreak();
        spawnBurst(playerRef.current.x, playerRef.current.y - 22, '#F4C542', 14);
        addDamageNum(playerRef.current.x, playerRef.current.y, 'BLOCK!', '#D98218', true);
        showFeedback('ok', ignoreInvuln ? `圣盾抵挡了扣血！提示：${msg}` : '圣盾抵挡了本次伤害！', 1800);
        return;
      }
      playerRef.current.invuln = 65;
      hpRef.current = Math.max(0, hpRef.current - amount);
      setHp(hpRef.current);
      audioEngine.playWrong();
      addDamageNum(playerRef.current.x, playerRef.current.y, `-${amount}`, '#C94A38', false);
      showFeedback('err', msg, 2000);
      if (hpRef.current <= 0) {
        gameOverRef.current = true;
        scheduleTimer(() => setGameOver(true), 420);
      }
    },
    [addDamageNum, scheduleTimer, showFeedback, spawnBurst]
  );

  const applyHitToMonster = useCallback(
    (m: WordMonster, damage: number, isCrit: boolean, bonusCoins = false) => {
      if (m.dead || lockedRoundRef.current || gameOverRef.current) return;
      const targetWord = currentWordRef.current;
      if (!targetWord) return;

      if (m.isTarget) {
        m.hp = Math.max(0, m.hp - damage);
        m.hitFlash = 10;
        shakeRef.current = isCrit ? 6.5 : 3.5;
        hitStopRef.current = isCrit ? 3 : 2;
        if (isCrit) audioEngine.playCrit();
        else audioEngine.playAttack();
        addDamageNum(
          m.x,
          m.y,
          isCrit ? `CRIT ${damage}!` : `${damage}`,
          isCrit ? '#D98218' : '#1F8A5B',
          isCrit
        );
        spawnBurst(m.x, m.y - 20, isCrit ? '#F4C542' : '#56C285', isCrit ? 22 : 12);

        if (m.hp <= 0) {
          m.dead = true;
          lockedRoundRef.current = true;
          comboRef.current += 1;
          maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
          setCombo(comboRef.current);
          correctKillsRef.current += 1;
          audioEngine.playComboHit(comboRef.current);
          speakEnglish(targetWord.word, speechRate);

          // Record species card drop for Monster Bestiary!
          const cardDropChance = m.isElite ? 1 : Math.min(0.85, 0.45 + derived.dropRateBonus * 0.45);
          if (Math.random() < cardDropChance) {
            cardCountsRef.current[m.species] = (cardCountsRef.current[m.species] ?? 0) + 1;
            addDamageNum(m.x, m.y - 44, '+词怪卡!', '#7B47A8', true);
          }

          // Grant EXP & live Level-Up pillar check
          const expGain = Math.round(
            (18 + Math.min(comboRef.current, 6) * 2) *
              derived.expMultiplier *
              (m.isElite ? 1.8 : 1) *
              (useDoubleExp ? 2 : 1)
          );
          expEarnedRef.current += expGain;
          setExpEarned(expEarnedRef.current);
          simulatedExpRef.current += expGain;
          let didLevelUp = false;
          while (
            simulatedLevelRef.current < 50 &&
            simulatedExpRef.current >= expRequiredForLevel(simulatedLevelRef.current)
          ) {
            simulatedExpRef.current -= expRequiredForLevel(simulatedLevelRef.current);
            simulatedLevelRef.current += 1;
            didLevelUp = true;
          }
          if (simulatedLevelRef.current >= 50) {
            simulatedExpRef.current = 0;
          }
          if (didLevelUp) {
            setLiveLevel(simulatedLevelRef.current);
            playerRef.current.levelUpFxTimer = 95;
            hpRef.current = derived.maxHp;
            mpRef.current = derived.maxMp;
            setHp(derived.maxHp);
            setMp(derived.maxMp);
            audioEngine.playLevelUp();
          }

          // Spawn bouncing Maple loot on platform!
          spawnMonsterLoot(m.x, m.y, bonusCoins, Boolean(m.isElite));

          if (
            mode === 'review' &&
            onReviewCorrect &&
            !missedIdsRef.current.has(targetWord.id)
          ) {
            onReviewCorrect(targetWord);
          }

          const shouldTriggerFever =
            comboRef.current > 0 &&
            comboRef.current % 3 === 0 &&
            indexRef.current + 1 < queue.length;

          showFeedback(
            'ok',
            shouldTriggerFever
              ? `🔥 ${comboRef.current} 连击达成！即将开启【星光狂热爆金币】！`
              : `${m.isElite ? '★ 黄金精英击破！' : '击破'} ${targetWord.word}！+${expGain} EXP · 连击 ×${comboRef.current}`,
            1250
          );

          scheduleTimer(() => {
            // Collect any remaining uncollected loots on wave clear
            for (const lt of lootsRef.current) {
              if (!lt.collected) {
                lt.collected = true;
                if (lt.kind === 'coin') {
                  coinsEarnedRef.current += lt.value;
                  setCoinsEarned(coinsEarnedRef.current);
                } else if (lt.kind === 'hp') lootBagRef.current.hpPotions += 1;
                else if (lt.kind === 'mp') lootBagRef.current.mpPotions += 1;
                else if (lt.kind === 'scroll') lootBagRef.current.starScrolls += 1;
                else if (lt.kind === 'cube') {
                  lootBagRef.current.potentialCubes = (lootBagRef.current.potentialCubes ?? 0) + 1;
                }
              }
            }

            if (indexRef.current + 1 >= queue.length) {
              const finalWrong = wrongCountRef.current;
              const stars = finalWrong === 0 ? 3 : finalWrong <= 2 ? 2 : 1;
              const rolled = rollHuntLoot(
                continent.order,
                derived.dropRateBonus,
                correctKillsRef.current
              );
              const monsterCards = Object.entries(cardCountsRef.current).map(([monsterId, count]) => ({
                monsterId,
                count,
              }));

              // Roll Mystery Pet Egg blind-box drop + merge any Golden Mimic eggs!
              const bagEggs = lootBagRef.current.mysteryEggs;
              const droppedEggs: { meadow?: number; starlight?: number; legendary?: number } = {
                meadow: bagEggs?.meadow ?? 0,
                starlight: bagEggs?.starlight ?? 0,
                legendary: bagEggs?.legendary ?? 0,
              };
              const dropChance = starterWarmup || stars >= 3 ? 1 : 0.6;
              if (Math.random() < dropChance) {
                const r = Math.random();
                if (continent.order >= 5 && stars >= 3 && r < 0.25) {
                  droppedEggs.legendary = (droppedEggs.legendary ?? 0) + 1;
                } else if (continent.order >= 3 && r < 0.5) {
                  droppedEggs.starlight = (droppedEggs.starlight ?? 0) + 1;
                } else {
                  droppedEggs.meadow = (droppedEggs.meadow ?? 0) + 1;
                }
              }
              const totalDroppedEggs =
                (droppedEggs.meadow ?? 0) +
                (droppedEggs.starlight ?? 0) +
                (droppedEggs.legendary ?? 0);

              const combinedLoot: LootDropSummary = {
                equipmentTemplates: rolled.equipmentTemplates,
                hpPotions: lootBagRef.current.hpPotions + rolled.hpPotions,
                mpPotions: lootBagRef.current.mpPotions + rolled.mpPotions,
                starScrolls: lootBagRef.current.starScrolls + rolled.starScrolls,
                expCharms: 0,
                potentialCubes: (lootBagRef.current.potentialCubes ?? 0) + (rolled.potentialCubes ?? 0),
                monsterCards,
                mysteryEggs: totalDroppedEggs > 0 ? droppedEggs : undefined,
              };
              onComplete({
                starsEarned: stars,
                coinsEarned: Math.max(25, coinsEarnedRef.current),
                expEarned: expEarnedRef.current,
                wrongCount: finalWrong,
                correctKills: correctKillsRef.current,
                maxCombo: maxComboRef.current,
                loot: combinedLoot,
                usedExpCharm: useDoubleExp,
                mode,
                feverCoinsEarned: feverCoinsRef.current,
                goldenMimicsCaught: goldenMimicsCaughtRef.current,
              });
            } else if (shouldTriggerFever) {
              // Start 7-second Starlight Fever Time: Pure NO-QUIZ bouncing gold slimes & mini chests!
              monstersRef.current = [];
              enemySporesRef.current = [];
              const slimes: FeverSlime[] = [];
              for (let s = 0; s < 12; s++) {
                const isChest = s % 4 === 0;
                slimes.push({
                  id: `fs-${Date.now()}-${s}`,
                  x: 80 + Math.random() * (LOGICAL_W - 160),
                  y: 60 + Math.random() * 140,
                  vx: (Math.random() > 0.5 ? 1 : -1) * (1.8 + Math.random() * 2.2),
                  vy: -2 - Math.random() * 4,
                  r: isChest ? 23 : 20,
                  value: isChest ? 12 : 6,
                  kind: isChest ? 'mini_chest' : 'coin_slime',
                  hue: isChest ? '#F4B427' : s % 2 === 0 ? '#FFE066' : '#7EE081',
                });
              }
              feverSlimesRef.current = slimes;
              feverTimerRef.current = 420; // 7 seconds at 60fps
              setFeverSecLeft(7);
              shakeRef.current = 6;
              audioEngine.playFeverStart();
              showFeedback(
                'ok',
                `🌟 星光狂热 7 秒！不用答题，狂点或跑过去撞金币史莱姆${isPetShiny ? '（闪光萌宠 +15% 金币！）' : '！'}`,
                2600
              );
            } else {
              setIndex((i) => i + 1);
            }
          }, shouldTriggerFever ? 540 : 760);
        }
      } else {
        // Hit wrong distractor word: goofy cartoon bounce-back & playful monster taunt!
        m.hitFlash = 10;
        comboRef.current = 0;
        setCombo(0);
        wrongCountRef.current += 1;
        setWrongCount(wrongCountRef.current);
        missedIdsRef.current.add(targetWord.id);
        onWrong(targetWord);
        speakEnglish(targetWord.word, speechRate);
        shakeRef.current = 4.5;

        // Playful cartoon knockback hop
        playerRef.current.vx = playerRef.current.x < m.x ? -7.2 : 7.2;
        playerRef.current.vy = -4.6;
        playerRef.current.grounded = false;

        addDamageNum(m.x, m.y - 12, '略略略~', '#D98218', false);
        const taunt = pickMonsterTaunt(wrongCountRef.current + indexRef.current + targetWord.word.length);

        // Potential / Set Bonus mistake guard check!
        if (derived.mistakeGuardChance > 0 && Math.random() < derived.mistakeGuardChance) {
          audioEngine.playShieldBreak();
          addDamageNum(playerRef.current.x, playerRef.current.y, '护盾弹开!', '#D98218', true);
          showFeedback(
            'ok',
            `装备触发免伤！${taunt}（已记入悬赏榜，去抓它可赚 2× 复仇金币）`,
            2300
          );
          return;
        }

        damageHero(
          Math.max(12, Math.round(derived.maxHp * 0.14)),
          `${taunt}（已记入悬赏榜，去抓它赚 2× 金币！）`,
          true
        );
      }
    },
    [
      addDamageNum,
      continent.order,
      damageHero,
      derived.dropRateBonus,
      derived.expMultiplier,
      derived.maxHp,
      derived.maxMp,
      derived.mistakeGuardChance,
      isPetShiny,
      mode,
      onComplete,
      onReviewCorrect,
      onWrong,
      queue.length,
      scheduleTimer,
      showFeedback,
      spawnBurst,
      spawnMonsterLoot,
      speechRate,
      starterWarmup,
      useDoubleExp,
    ]
  );

  const applyHitRef = useRef(applyHitToMonster);
  useEffect(() => {
    applyHitRef.current = applyHitToMonster;
  }, [applyHitToMonster]);

  /* ── Actions: Jump, Basic Attack, Skills 1 & 2, Consumables ─────────────── */

  const triggerJump = useCallback(() => {
    if (pausedRef.current || gameOverRef.current) return;
    const p = playerRef.current;
    if (keysRef.current.has('s') || keysRef.current.has('arrowdown') || touchRef.current.down) {
      if (p.y < GROUND_Y - 10) {
        p.dropTimer = 14;
        p.grounded = false;
        p.climbing = false;
        p.vy = 3.5;
        return;
      }
    }
    if (p.climbing) {
      p.climbing = false;
      p.vy = -derived.jumpPower * 0.88;
      p.jumpsLeft = 1;
      audioEngine.playJump();
      return;
    }
    if (p.jumpsLeft > 0) {
      const isDouble = !p.grounded && p.jumpsLeft === 1;
      p.vy = -derived.jumpPower * (isDouble ? 0.94 : 1);
      p.grounded = false;
      p.jumpsLeft -= 1;
      if (isDouble) {
        audioEngine.playDoubleJump();
        spawnBurst(p.x, p.y - 4, '#FFFFFF', 8);
      } else {
        audioEngine.playJump();
      }
    }
  }, [derived.jumpPower, spawnBurst]);

  const triggerMobility = useCallback(() => {
    if (pausedRef.current || gameOverRef.current) return;
    if (mobCdRef.current > 0) return;
    const p = playerRef.current;
    mobCdRef.current = mobility.cooldownSec;
    setMobCd(mobility.cooldownSec);
    audioEngine.playDash();

    const up = keysRef.current.has('w') || keysRef.current.has('arrowup') || touchRef.current.up;
    const left = keysRef.current.has('a') || keysRef.current.has('arrowleft') || touchRef.current.left;
    const right = keysRef.current.has('d') || keysRef.current.has('arrowright') || touchRef.current.right;
    const dir = left ? -1 : right ? 1 : p.facing;

    if (job.branch === 'mage') {
      spawnBurst(p.x, p.y - 22, '#5C70D6', 16);
      if (up && !left && !right) {
        p.y = Math.max(96, p.y - 125);
        p.vy = -2;
        p.grounded = false;
      } else {
        p.x = Math.max(36, Math.min(LOGICAL_W - 36, p.x + dir * 155));
      }
      p.invuln = Math.max(p.invuln, 28);
      spawnBurst(p.x, p.y - 22, '#C7D3FF', 16);
      showFeedback('ok', '瞬间移动！', 850);
    } else if (job.branch === 'archer') {
      p.vy = -derived.jumpPower * 1.12;
      p.vx = dir * 6.4;
      p.grounded = false;
      p.jumpsLeft = 1;
      p.glideTimer = 105;
      spawnBurst(p.x, p.y - 8, '#3CC28A', 16);
      showFeedback('ok', '疾风滞空跳！滑翔中', 900);
    } else if (job.branch === 'thief') {
      p.vx = dir * 11;
      p.dashTimer = 14;
      p.stealthTimer = 145;
      p.invuln = Math.max(p.invuln, 145);
      spawnBurst(p.x, p.y - 20, '#9B5CC2', 16);
      showFeedback('ok', '隐身闪步！暗影无伤穿越', 1000);
    } else if (job.branch === 'warrior') {
      p.vx = dir * 11.2;
      p.dashTimer = 16;
      p.invuln = Math.max(p.invuln, 48);
      // Knock back nearby monsters gently
      for (const m of monstersRef.current) {
        if (!m.dead && Math.abs(m.x - p.x) < 130 && Math.abs(m.y - p.y) < 70) {
          m.x = Math.max(m.minX, Math.min(m.maxX, m.x + dir * 48));
        }
      }
      spawnBurst(p.x, p.y - 20, '#E06246', 16);
      showFeedback('ok', '裂地冲锋！霸体突进', 900);
    } else {
      p.vx = dir * 9.5;
      p.dashTimer = 12;
      p.invuln = Math.max(p.invuln, 32);
      spawnBurst(p.x, p.y - 16, '#3CC28A', 12);
      showFeedback('ok', '轻风翻滚！', 800);
    }
  }, [derived.jumpPower, job.branch, mobility.cooldownSec, showFeedback, spawnBurst]);

  const fireAttack = useCallback(
    (targetMonster?: WordMonster) => {
      if (pausedRef.current || gameOverRef.current || lockedRoundRef.current) return;
      const p = playerRef.current;
      if (p.attackCd > 0) return;
      p.attackCd = targetMonster ? 10 : 16;
      p.attackAnim = 1;
      audioEngine.playAttack();

      const extraCrit = p.hawkeyeTimer > 0 ? 0.3 : 0;
      const isCrit = Math.random() < derived.critRate + extraCrit;
      const dmg = Math.round(derived.attackPower * (isCrit ? 1.55 : 1.05));

      const kind: Projectile['kind'] =
        job.branch === 'mage'
          ? 'orb'
          : job.branch === 'archer'
          ? 'arrow'
          : job.branch === 'thief'
          ? 'star'
          : 'slash';
      const color = job.accentColor;

      if (targetMonster) {
        p.facing = targetMonster.x >= p.x ? 1 : -1;
        const dx = targetMonster.x - p.x;
        const dy = targetMonster.y - 22 - (p.y - 22);
        const len = Math.hypot(dx, dy) || 1;
        projectilesRef.current.push({
          x: p.x + p.facing * 14,
          y: p.y - 22,
          vx: (dx / len) * 14.5,
          vy: (dy / len) * 14.5,
          targetMonsterId: targetMonster.id,
          damage: dmg,
          isCrit,
          color,
          radius: 10,
          kind,
          life: 65,
        });
      } else {
        // Directional attack — prefers nearest monster in facing direction
        const range = job.branch === 'warrior' || job.branch === 'beginner' ? 190 : 380;
        const inFront = monstersRef.current
          .filter((m) => !m.dead && (m.x - p.x) * p.facing > -24 && Math.abs(m.y - p.y) < 120)
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];

        if (inFront && Math.hypot(inFront.x - p.x, inFront.y - p.y) <= range) {
          const dx = inFront.x - p.x;
          const dy = inFront.y - 22 - (p.y - 22);
          const len = Math.hypot(dx, dy) || 1;
          projectilesRef.current.push({
            x: p.x + p.facing * 16,
            y: p.y - 22,
            vx: (dx / len) * 15,
            vy: (dy / len) * 15,
            targetMonsterId: inFront.id,
            damage: dmg,
            isCrit,
            color,
            radius: 11,
            kind,
            life: 48,
          });
        } else {
          projectilesRef.current.push({
            x: p.x + p.facing * 16,
            y: p.y - 22,
            vx: p.facing * 12.5,
            vy: 0,
            damage: dmg,
            isCrit,
            color,
            radius: 10,
            kind,
            life: 24,
          });
        }
      }
    },
    [derived.attackPower, derived.critRate, job.accentColor, job.branch]
  );

  const castSkill1 = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || lockedRoundRef.current || !activeSkill1) return;
    if (cd1Ref.current > 0) return;
    if (mpRef.current < activeSkill1.mpCost) {
      showFeedback('err', 'MP 不足，按 2 喝蓝药或等待自然回蓝', 1200);
      return;
    }
    const p = playerRef.current;
    const alive = monstersRef.current.filter((m) => !m.dead);
    if (alive.length === 0) return;
    // Target nearest monster in facing direction (respects player reading & positioning), fallback to nearest alive
    const inFront = alive
      .filter((m) => (m.x - p.x) * p.facing >= -28 && Math.abs(m.y - p.y) < 150)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const target =
      inFront ??
      alive
        .slice()
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!target) return;

    mpRef.current = Math.max(0, mpRef.current - activeSkill1.mpCost);
    setMp(mpRef.current);
    cd1Ref.current = activeSkill1.cooldownSec;
    setCd1(activeSkill1.cooldownSec);
    p.attackAnim = 1;
    p.facing = target.x >= p.x ? 1 : -1;
    audioEngine.playSkill();

    const lv = rpg.skillLevels[activeSkill1.id] ?? 1;
    const mult = 1.65 + (lv - 1) * 0.16;
    const isCrit = Math.random() < derived.critRate + (job.branch === 'archer' ? 0.25 : 0.12);
    const dmg = Math.round(derived.attackPower * mult * (isCrit ? 1.45 : 1));

    const dx = target.x - p.x;
    const dy = target.y - 22 - (p.y - 22);
    const len = Math.hypot(dx, dy) || 1;

    projectilesRef.current.push({
      x: p.x,
      y: p.y - 24,
      vx: (dx / len) * 16.5,
      vy: (dy / len) * 16.5,
      targetMonsterId: target.id,
      damage: dmg,
      isCrit,
      color: activeSkill1.color,
      radius: 15,
      kind: job.branch === 'mage' ? 'orb' : job.branch === 'archer' ? 'arrow' : job.branch === 'thief' ? 'star' : 'slash',
      life: 75,
      bonusCoins: job.branch === 'thief',
    });
    spawnBurst(p.x, p.y - 22, activeSkill1.color, 14);
    showFeedback('ok', `施放「${activeSkill1.name}」攻击 ${target.word.word}！`, 1000);
  }, [activeSkill1, derived.attackPower, derived.critRate, job.branch, rpg.skillLevels, showFeedback, spawnBurst]);

  const castSkill2 = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || lockedRoundRef.current || !activeSkill2) return;
    if (cd2Ref.current > 0) return;
    if (mpRef.current < activeSkill2.mpCost) {
      showFeedback('err', 'MP 不足，按 2 喝蓝药或等待自然回蓝', 1200);
      return;
    }
    const target = monstersRef.current.find((m) => m.isTarget && !m.dead);
    if (!target) return;

    mpRef.current = Math.max(0, mpRef.current - activeSkill2.mpCost);
    setMp(mpRef.current);
    cd2Ref.current = activeSkill2.cooldownSec;
    setCd2(activeSkill2.cooldownSec);
    audioEngine.playSkill();

    const lv = rpg.skillLevels[activeSkill2.id] ?? 1;

    if (job.branch === 'warrior') {
      // Holy Aegis: shield + heal
      shieldRef.current = true;
      setShieldActive(true);
      const heal = Math.round(derived.maxHp * (0.22 + lv * 0.03));
      hpRef.current = Math.min(derived.maxHp, hpRef.current + heal);
      setHp(hpRef.current);
      spawnBurst(playerRef.current.x, playerRef.current.y - 22, '#F4C542', 18);
      addDamageNum(playerRef.current.x, playerRef.current.y, `+${heal} HP`, '#1F8A5B', true);
      showFeedback('ok', `「${activeSkill2.name}」激活！获得免伤圣盾并回复 ${heal} HP`, 1600);
    } else if (job.branch === 'mage') {
      // Starfall Nova: reveal + meteor nuke
      playerRef.current.highlightTargetTimer = 240;
      const dmg = Math.round(derived.attackPower * (2.2 + lv * 0.18));
      projectilesRef.current.push({
        x: target.x,
        y: 24,
        vx: 0,
        vy: 14,
        targetMonsterId: target.id,
        damage: dmg,
        isCrit: true,
        color: '#6E5CC9',
        radius: 18,
        kind: 'meteor',
        life: 60,
      });
      showFeedback('ok', `「${activeSkill2.name}」星陨降临！`, 1400);
    } else if (job.branch === 'archer') {
      // Hawkeye Focus: reveal + audio + 6s crit buff
      playerRef.current.hawkeyeTimer = 360;
      playerRef.current.highlightTargetTimer = 300;
      if (currentWordRef.current) speakEnglish(currentWordRef.current.word, speechRate);
      spawnBurst(playerRef.current.x, playerRef.current.y - 24, '#256B7D', 14);
      showFeedback('ok', `「${activeSkill2.name}」已锁定目标词怪，暴击率 +30%！`, 1600);
    } else if (job.branch === 'thief') {
      // Shadow Burst: blink next to target + guaranteed crit strike + invuln
      playerRef.current.x = Math.max(50, Math.min(LOGICAL_W - 50, target.x - 42));
      playerRef.current.y = target.y;
      playerRef.current.vy = 0;
      playerRef.current.grounded = true;
      playerRef.current.invuln = 140;
      playerRef.current.facing = 1;
      const dmg = Math.round(derived.attackPower * (2.15 + lv * 0.16));
      spawnBurst(target.x, target.y - 20, '#8B4A9E', 20);
      applyHitRef.current(target, dmg, true, true);
    } else {
      // Beginner Wind Hop: reveal + audio + heal
      playerRef.current.highlightTargetTimer = 240;
      if (currentWordRef.current) speakEnglish(currentWordRef.current.word, speechRate);
      const heal = Math.round(derived.maxHp * 0.18);
      hpRef.current = Math.min(derived.maxHp, hpRef.current + heal);
      setHp(hpRef.current);
      spawnBurst(playerRef.current.x, playerRef.current.y - 20, '#1F8A5B', 14);
      addDamageNum(playerRef.current.x, playerRef.current.y, `+${heal} HP`, '#1F8A5B', false);
      showFeedback('ok', `「${activeSkill2.name}」光柱已标记正确词怪，回复 ${heal} HP`, 1600);
    }
  }, [
    activeSkill2,
    addDamageNum,
    derived.attackPower,
    derived.maxHp,
    job.branch,
    rpg.skillLevels,
    showFeedback,
    spawnBurst,
    speechRate,
  ]);

  const usePotion = useCallback(
    (key: 'hpPotion' | 'mpPotion' | 'shieldScroll') => {
      if (pausedRef.current || gameOverRef.current) return;
      if (consumablesRef.current[key] <= 0) {
        showFeedback('err', '该补给已用完，可在角色中心冒险商店购买', 1300);
        return;
      }
      if (key === 'hpPotion' && hpRef.current >= derived.maxHp) {
        showFeedback('ok', '生命值已满，无需使用红药水', 1100);
        return;
      }
      if (key === 'mpPotion' && mpRef.current >= derived.maxMp) {
        showFeedback('ok', '魔力值已满，无需使用蓝药水', 1100);
        return;
      }
      if (key === 'shieldScroll' && shieldRef.current) {
        showFeedback('ok', '圣盾已处于激活状态，无需重复使用', 1100);
        return;
      }
      consumablesRef.current[key] -= 1;
      onUseConsumable(key);
      if (key === 'hpPotion') {
        const heal = Math.round(derived.maxHp * 0.55);
        hpRef.current = Math.min(derived.maxHp, hpRef.current + heal);
        setHp(hpRef.current);
        audioEngine.playLoot();
        addDamageNum(playerRef.current.x, playerRef.current.y, `+${heal} HP`, '#1F8A5B', true);
      } else if (key === 'mpPotion') {
        const rec = Math.round(derived.maxMp * 0.6);
        mpRef.current = Math.min(derived.maxMp, mpRef.current + rec);
        setMp(mpRef.current);
        audioEngine.playLoot();
        addDamageNum(playerRef.current.x, playerRef.current.y, `+${rec} MP`, '#4A579E', true);
      } else {
        shieldRef.current = true;
        setShieldActive(true);
        audioEngine.playShieldBreak();
        spawnBurst(playerRef.current.x, playerRef.current.y - 22, '#F4C542', 14);
        showFeedback('ok', '枫叶护盾卷轴生效！可抵挡一次伤害', 1400);
      }
    },
    [addDamageNum, derived.maxHp, derived.maxMp, onUseConsumable, showFeedback, spawnBurst]
  );

  const openVoiceChant = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || lockedRoundRef.current || !currentWordRef.current) {
      return;
    }
    keysRef.current.clear();
    touchRef.current = { left: false, right: false, up: false, down: false };
    setVoiceOpen(true);
  }, []);

  const handleVoiceChantResult = useCallback(
    (evalRes: PronunciationEvalResult) => {
      onPronunciationResult?.(evalRes);
      const power = PRONUNCIATION_POWER_TABLE[evalRes.grade];
      if (evalRes.grade === 'C') {
        showFeedback(
          'err',
          `咏唱失谐（${evalRes.score} 分）：${evalRes.feedbackZh || '再听原声示范大声读一次！'}`,
          2600
        );
        return;
      }

      const p = playerRef.current;
      p.attackAnim = 1;
      audioEngine.playSkill();

      // Apply pronunciation-driven RPG buffs: HP/MP recovery, Shield, Bonus Coins/EXP & S-rank Cube
      const healHp = Math.round(derived.maxHp * power.healHpPct);
      if (healHp > 0) {
        hpRef.current = Math.min(derived.maxHp, hpRef.current + healHp);
        setHp(hpRef.current);
        addDamageNum(p.x - 16, p.y - 8, `+${healHp} HP`, '#1F8A5B', false);
      }
      const healMp = Math.round(derived.maxMp * power.healMpPct);
      if (healMp > 0) {
        mpRef.current = Math.min(derived.maxMp, mpRef.current + healMp);
        setMp(mpRef.current);
        addDamageNum(p.x + 16, p.y - 8, `+${healMp} MP`, '#4A579E', false);
      }
      if (power.grantShield && !shieldRef.current) {
        shieldRef.current = true;
        setShieldActive(true);
        audioEngine.playShieldBreak();
        addDamageNum(p.x, p.y - 34, '天籁圣盾!', '#D98218', true);
      }
      if (power.bonusCoins > 0) {
        coinsEarnedRef.current += power.bonusCoins;
        setCoinsEarned(coinsEarnedRef.current);
      }
      if (power.bonusExp > 0) {
        expEarnedRef.current += power.bonusExp;
        setExpEarned(expEarnedRef.current);
      }
      if (evalRes.grade === 'S') {
        lootBagRef.current.potentialCubes = (lootBagRef.current.potentialCubes ?? 0) + 1;
      }
      if (evalRes.grade === 'B') {
        p.highlightTargetTimer = 260;
      }

      spawnBurst(p.x, p.y - 24, power.color, evalRes.grade === 'S' ? 26 : 16);

      // Fire a homing sonic spell directly at the target word monster
      const targetMonster = monstersRef.current.find((m) => !m.dead && m.isTarget);
      if (targetMonster && !lockedRoundRef.current) {
        p.facing = targetMonster.x >= p.x ? 1 : -1;
        const dx = targetMonster.x - p.x;
        const dy = targetMonster.y - 24 - (p.y - 24);
        const len = Math.hypot(dx, dy) || 1;
        const speed = evalRes.grade === 'S' ? 19 : 16;
        projectilesRef.current.push({
          x: p.x,
          y: p.y - 24,
          vx: (dx / len) * speed,
          vy: (dy / len) * speed,
          targetMonsterId: targetMonster.id,
          damage: Math.max(20, Math.round(derived.attackPower * power.damageMult)),
          isCrit: power.guaranteedCrit,
          color: power.color,
          radius: evalRes.grade === 'S' ? 14 : 10,
          kind: evalRes.grade === 'S' ? 'meteor' : 'orb',
          life: 90,
          bonusCoins: evalRes.grade === 'S',
        });
      }

      const extraNote =
        evalRes.grade === 'S'
          ? ' · 额外掉落潜能魔方 ×1 + 护盾！'
          : evalRes.grade === 'A'
          ? ` · +${power.bonusCoins} 枫币`
          : ' · 目标已高亮锁定';
      showFeedback(
        'ok',
        `${evalRes.grade} 级声纹「${power.spellName}」（${evalRes.score} 分）释放成功${extraNote}`,
        2800
      );
    },
    [
      addDamageNum,
      derived.attackPower,
      derived.maxHp,
      derived.maxMp,
      onPronunciationResult,
      showFeedback,
      spawnBurst,
    ]
  );

  // Cooldown & MP regeneration tick (every 200ms)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausedRef.current || gameOverRef.current) return;
      if (cd1Ref.current > 0) {
        cd1Ref.current = Math.max(0, Number((cd1Ref.current - 0.2).toFixed(1)));
        setCd1(cd1Ref.current);
      }
      if (cd2Ref.current > 0) {
        cd2Ref.current = Math.max(0, Number((cd2Ref.current - 0.2).toFixed(1)));
        setCd2(cd2Ref.current);
      }
      if (mobCdRef.current > 0) {
        mobCdRef.current = Math.max(0, Number((mobCdRef.current - 0.2).toFixed(1)));
        setMobCd(mobCdRef.current);
      }
      if (mpRef.current < derived.maxMp) {
        const regen = Math.max(1, Math.round(1.2 + derived.int * 0.08));
        mpRef.current = Math.min(derived.maxMp, mpRef.current + regen);
        setMp(mpRef.current);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [derived.int, derived.maxMp]);

  // Keyboard bindings
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current || gameOverRef.current) return;
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
        e.preventDefault();
      }
      if ((k === ' ' || k === 'w' || k === 'arrowup') && !keysRef.current.has(k)) {
        // Only jump if not grabbing rope on W/ArrowUp
        const p = playerRef.current;
        const nearRope = ROPES.some(
          (r) => Math.abs(p.x - r.x) < 22 && p.y <= r.bottomY + 8 && p.y >= r.topY - 8
        );
        if (k === ' ' || !nearRope) {
          triggerJump();
        }
      }
      if ((k === 'shift' || k === 'u') && !keysRef.current.has(k)) triggerMobility();
      if (k === 'j') fireAttack();
      if (k === 'k') castSkill1();
      if (k === 'l') castSkill2();
      if (k === 'v' && !keysRef.current.has(k)) openVoiceChant();
      if (k === '1') usePotion('hpPotion');
      if (k === '2') usePotion('mpPotion');
      if (k === '3') usePotion('shieldScroll');
      keysRef.current.add(k);
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    const onBlur = () => {
      keysRef.current.clear();
      touchRef.current = { left: false, right: false, up: false, down: false };
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [castSkill1, castSkill2, fireAttack, openVoiceChant, triggerJump, triggerMobility, usePotion]);

  /* ── Main 60fps Side-Scrolling Parallax Canvas Loop ─────────────────────── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    let rafId = 0;
    const loop = () => {
      const now = Date.now();
      const p = playerRef.current;
      const pet = petRef.current;

      if (!pausedRef.current && !gameOverRef.current) {
        if (shakeRef.current > 0) {
          shakeRef.current = Math.max(0, shakeRef.current * 0.82 - 0.12);
        }
        if (hitStopRef.current > 0) {
          hitStopRef.current -= 1;
        } else {
          if (!lockedRoundRef.current && feverTimerRef.current <= 0) {
            waveAgeFramesRef.current += 1;
          }
          const left = keysRef.current.has('a') || keysRef.current.has('arrowleft') || touchRef.current.left;
          const right = keysRef.current.has('d') || keysRef.current.has('arrowright') || touchRef.current.right;
          const up = keysRef.current.has('w') || keysRef.current.has('arrowup') || touchRef.current.up;
          const down = keysRef.current.has('s') || keysRef.current.has('arrowdown') || touchRef.current.down;

        const nearRope = ROPES.find(
          (r) => Math.abs(p.x - r.x) < 20 && p.y >= r.topY - 6 && p.y <= r.bottomY + 6
        );
        const canGrabUp = Boolean(nearRope && up && p.y > nearRope.topY + 6);
        const canGrabDown = Boolean(nearRope && down && p.y < nearRope.bottomY - 6);
        if (nearRope && (canGrabUp || canGrabDown)) {
          p.climbing = true;
          p.x += (nearRope.x - p.x) * 0.28;
          p.vy = 0;
          p.jumpsLeft = 2;
        }
        if (p.climbing && !nearRope) p.climbing = false;

        if (p.climbing) {
          if (up) p.y = Math.max(nearRope!.topY, p.y - 3.6);
          if (down) p.y = Math.min(nearRope!.bottomY, p.y + 3.8);
          if (left || right) {
            p.climbing = false;
          }
          if (p.y <= nearRope!.topY + 2) {
            p.y = nearRope!.topY;
            p.climbing = false;
            p.grounded = true;
          }
        } else {
          // Horizontal run or mobility dash
          if (p.dashTimer > 0) {
            p.dashTimer -= 1;
            p.vx *= 0.94;
          } else {
            let move = 0;
            if (left) move -= 1;
            if (right) move += 1;
            if (move !== 0) {
              p.facing = move > 0 ? 1 : -1;
              p.vx = move * derived.moveSpeed;
              p.walkPhase += 0.24;
            } else {
              p.vx *= 0.72;
              if (Math.abs(p.vx) < 0.1) p.vx = 0;
            }
          }

          const prevY = p.y;
          p.x = Math.max(30, Math.min(LOGICAL_W - 30, p.x + p.vx));
          const grav = p.glideTimer > 0 && p.vy > 0 ? 0.18 : 0.56;
          p.vy = Math.min(p.glideTimer > 0 ? 3.2 : 13.5, p.vy + grav);
          p.y += p.vy;

          if (p.dropTimer > 0) p.dropTimer -= 1;
          if (p.glideTimer > 0) p.glideTimer -= 1;
          if (p.stealthTimer > 0) p.stealthTimer -= 1;

          // Platform landing
          p.grounded = false;
          if (p.vy >= 0) {
            for (const plat of PLATFORMS) {
              if (!plat.isGround && p.dropTimer > 0) continue;
              if (
                p.x >= plat.x + 6 &&
                p.x <= plat.x + plat.w - 6 &&
                prevY <= plat.y + 8 &&
                p.y >= plat.y
              ) {
                p.y = plat.y;
                p.vy = 0;
                p.grounded = true;
                p.jumpsLeft = 2;
                p.glideTimer = 0;
                break;
              }
            }
          }
          if (p.y > GROUND_Y) {
            p.y = GROUND_Y;
            p.vy = 0;
            p.grounded = true;
            p.jumpsLeft = 2;
          }
        }

        if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - 0.12);
        if (p.attackCd > 0) p.attackCd -= 1;
        if (p.invuln > 0) p.invuln -= 1;
        if (p.hawkeyeTimer > 0) p.hawkeyeTimer -= 1;
        if (p.highlightTargetTimer > 0) p.highlightTargetTimer -= 1;
        if (p.levelUpFxTimer > 0) p.levelUpFxTimer -= 1;

        // Auto-looting companion pet chases nearest uncollected drop, otherwise follows hero
        const nearestDrop = lootsRef.current.find((l) => !l.collected);
        const targetPetX = nearestDrop ? nearestDrop.x : p.x - p.facing * 42;
        const targetPetY = nearestDrop ? nearestDrop.y : p.y - 4;
        pet.x += (targetPetX - pet.x) * (nearestDrop ? 0.14 : 0.09);
        pet.y += (targetPetY - pet.y) * (nearestDrop ? 0.14 : 0.09);

        // Update patrolling word monsters + gentle active spore orb on Continent 2+
        for (const m of monstersRef.current) {
          if (m.dead) continue;
          m.x += m.vx;
          if (m.x <= m.minX || m.x >= m.maxX) {
            m.x = Math.max(m.minX, Math.min(m.maxX, m.x));
            m.vx *= -1;
          }
          if (m.hitFlash > 0) m.hitFlash -= 1;
        }

        if (continent.order >= 2 && !lockedRoundRef.current) {
          sporeCooldownRef.current -= 1;
          if (sporeCooldownRef.current <= 0) {
            sporeCooldownRef.current = Math.max(150, 260 - continent.order * 14);
            const shooters = monstersRef.current.filter((m) => !m.dead && !m.isTarget);
            const shooter = shooters[Math.floor(Math.random() * shooters.length)];
            if (shooter) {
              const dx = p.x - shooter.x;
              const dy = p.y - 20 - (shooter.y - 20);
              const len = Math.hypot(dx, dy) || 1;
              enemySporesRef.current.push({
                x: shooter.x,
                y: shooter.y - 22,
                vx: (dx / len) * 2.5,
                vy: (dy / len) * 2.5,
                life: 240,
              });
            }
          }
        }
        const nextSpores: EnemySpore[] = [];
        for (const sp of enemySporesRef.current) {
          sp.life -= 1;
          sp.x += sp.vx;
          sp.y += sp.vy;
          if (
            sp.life <= 0 ||
            sp.x < -20 ||
            sp.x > LOGICAL_W + 20 ||
            sp.y < -20 ||
            sp.y > LOGICAL_H + 20
          ) {
            continue;
          }
          if (p.stealthTimer <= 0 && Math.hypot(sp.x - p.x, sp.y - (p.y - 22)) < 22) {
            damageHero(
              Math.max(8, Math.round(derived.maxHp * 0.09)),
              '被野生词怪的孢子弹擦到！可跳跃或按 Shift 职业位移闪避'
            );
            continue;
          }
          nextSpores.push(sp);
        }
        enemySporesRef.current = nextSpores;

        // Update projectiles
        const aliveProjs: Projectile[] = [];
        for (const pr of projectilesRef.current) {
          pr.life -= 1;
          if (pr.life <= 0) continue;

          if (pr.targetMonsterId) {
            const tm = monstersRef.current.find((m) => m.id === pr.targetMonsterId && !m.dead);
            if (tm) {
              const dx = tm.x - pr.x;
              const dy = tm.y - 22 - pr.y;
              const len = Math.hypot(dx, dy) || 1;
              const spd = Math.hypot(pr.vx, pr.vy) || 15;
              pr.vx = (dx / len) * spd;
              pr.vy = (dy / len) * spd;
            }
          }
          pr.x += pr.vx;
          pr.y += pr.vy;

          let hit = false;
          for (const m of monstersRef.current) {
            if (m.dead) continue;
            if (pr.targetMonsterId && m.id !== pr.targetMonsterId) continue;
            if (Math.hypot(pr.x - m.x, pr.y - (m.y - 22)) < 34) {
              hit = true;
              applyHitRef.current(m, pr.damage, pr.isCrit, pr.bonusCoins);
              break;
            }
          }
          if (!hit && pr.x > -30 && pr.x < LOGICAL_W + 30 && pr.y > -30 && pr.y < LOGICAL_H + 30) {
            aliveProjs.push(pr);
          }
        }
        projectilesRef.current = aliveProjs;

        // Update physically bouncing loot drops
        for (const lt of lootsRef.current) {
          if (lt.collected) continue;
          const prevY = lt.y;
          lt.vy = Math.min(10, lt.vy + 0.42);
          lt.x = Math.max(30, Math.min(LOGICAL_W - 30, lt.x + lt.vx));
          lt.y += lt.vy;
          if (lt.vy >= 0) {
            for (const plat of PLATFORMS) {
              if (lt.x >= plat.x && lt.x <= plat.x + plat.w && prevY <= plat.y + 6 && lt.y >= plat.y - 4) {
                lt.y = plat.y - 4;
                lt.vy = Math.abs(lt.vy) > 2.2 ? -lt.vy * 0.38 : 0;
                lt.vx *= 0.65;
                break;
              }
            }
          }
          // Collected by Hero OR auto-looting Pet!
          const nearHero = Math.hypot(p.x - lt.x, p.y - 16 - lt.y) < 36;
          const nearPet = Math.hypot(pet.x - lt.x, pet.y - lt.y) < 30;
          if (nearHero || nearPet) {
            lt.collected = true;
            if (lt.kind === 'coin') {
              audioEngine.playCoin();
              coinsEarnedRef.current += lt.value;
              setCoinsEarned(coinsEarnedRef.current);
            } else {
              audioEngine.playLoot();
              if (lt.kind === 'hp') {
                lootBagRef.current.hpPotions += 1;
                addDamageNum(lt.x, lt.y, '+红药水', '#C94A38', false);
              } else if (lt.kind === 'mp') {
                lootBagRef.current.mpPotions += 1;
                addDamageNum(lt.x, lt.y, '+蓝药水', '#4A579E', false);
              } else if (lt.kind === 'cube') {
                lootBagRef.current.potentialCubes = (lootBagRef.current.potentialCubes ?? 0) + 1;
                addDamageNum(lt.x, lt.y, '+潜能魔方!', '#7B47A8', true);
              } else {
                lootBagRef.current.starScrolls += 1;
                addDamageNum(lt.x, lt.y, '+星力卷轴!', '#D98218', true);
              }
            }
          }
        }
        lootsRef.current = lootsRef.current.filter((l) => !l.collected);

        // Starlight Fever Time bouncing gold slimes & mini chests!
        if (feverTimerRef.current > 0) {
          const prevSec = Math.ceil(feverTimerRef.current / 60);
          feverTimerRef.current -= 1;
          const nextSec = Math.ceil(feverTimerRef.current / 60);
          if (nextSec !== prevSec) {
            setFeverSecLeft(nextSec);
          }

          const remainingSlimes: FeverSlime[] = [];
          for (const sl of feverSlimesRef.current) {
            sl.vy = Math.min(8.5, sl.vy + 0.28);
            sl.x += sl.vx;
            sl.y += sl.vy;
            if (sl.x < 34 || sl.x > LOGICAL_W - 34) {
              sl.x = Math.max(34, Math.min(LOGICAL_W - 34, sl.x));
              sl.vx *= -1;
            }
            if (sl.y > GROUND_Y - sl.r) {
              sl.y = GROUND_Y - sl.r;
              sl.vy = -(5.5 + Math.random() * 4.5);
            }
            const hitHero = Math.hypot(p.x - sl.x, p.y - 20 - sl.y) < sl.r + 28;
            const hitPet = Math.hypot(pet.x - sl.x, pet.y - 12 - sl.y) < sl.r + 22;
            if (hitHero || hitPet) {
              const gain = Math.round(sl.value * (isPetShiny ? 1.15 : 1));
              coinsEarnedRef.current += gain;
              feverCoinsRef.current += gain;
              setCoinsEarned(coinsEarnedRef.current);
              audioEngine.playCoin();
              spawnBurst(sl.x, sl.y, sl.hue, 12);
              addDamageNum(sl.x, sl.y - 12, `+${gain} 金币!`, '#D98218', sl.kind === 'mini_chest');
              continue;
            }
            remainingSlimes.push(sl);
          }
          if (remainingSlimes.length < 5 && feverTimerRef.current > 55) {
            for (let k = 0; k < 4; k++) {
              const isChest = Math.random() < 0.28;
              remainingSlimes.push({
                id: `fs-r-${now}-${k}-${Math.random()}`,
                x: 70 + Math.random() * (LOGICAL_W - 140),
                y: 44 + Math.random() * 60,
                vx: (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 2),
                vy: -2.5,
                r: isChest ? 23 : 20,
                value: isChest ? 12 : 6,
                kind: isChest ? 'mini_chest' : 'coin_slime',
                hue: isChest ? '#F4B427' : k % 2 === 0 ? '#FFE066' : '#7EE081',
              });
            }
          }
          feverSlimesRef.current = remainingSlimes;

          if (feverTimerRef.current <= 0) {
            feverSlimesRef.current = [];
            setFeverSecLeft(0);
            showFeedback('ok', '🌟 星光狂热结束！满载金币继续冒险！', 1400);
            setIndex((i) => i + 1);
          }
        }

        // Escaping Golden Mimic update
        const gm = goldenMimicRef.current;
        if (gm) {
          gm.timer -= 1;
          gm.bob += 0.22;
          gm.x += gm.vx;
          if (gm.x < 68 || gm.x > LOGICAL_W - 68) {
            gm.x = Math.max(68, Math.min(LOGICAL_W - 68, gm.x));
            gm.vx *= -1;
          }
          if (Math.hypot(p.x - gm.x, p.y - 20 - (gm.y - 20)) < 54) {
            catchGoldenMimic();
          } else if (gm.timer <= 0) {
            audioEngine.playMimicEscape();
            dmgNumsRef.current.push({
              x: gm.x,
              y: gm.y - 42,
              vy: -1.6,
              text: '溜走啦~',
              color: '#8C6239',
              isCrit: false,
              life: 1.0,
            });
            goldenMimicRef.current = null;
          }
        }

        // 5-Combo Starlight Trail particles behind hero!
        if ((comboRef.current >= 5 || feverTimerRef.current > 0) && Math.random() < 0.65) {
          particlesRef.current.push({
            x: p.x - p.facing * 12 + (Math.random() - 0.5) * 14,
            y: p.y - 16 - Math.random() * 24,
            vx: -p.facing * (0.8 + Math.random() * 1.4),
            vy: -0.6 - Math.random() * 1.0,
            life: 0.72,
            color: feverTimerRef.current > 0 ? '#FFE066' : Math.random() > 0.5 ? '#F4C542' : '#7EE081',
            r: feverTimerRef.current > 0 ? 4.2 : 3.2,
          });
        }
        }
      }

      /* ── Render Multi-Layer Parallax MapleStory World ───────────────────── */
      ctx.save();
      ctx.scale(dpr, dpr);
      if (shakeRef.current > 0.35) {
        const sx = (Math.random() - 0.5) * shakeRef.current * 2;
        const sy = (Math.random() - 0.5) * shakeRef.current * 2;
        ctx.translate(sx, sy);
      }

      const camParallax = (p.x - LOGICAL_W / 2) * 0.08;
      const inFever = feverTimerRef.current > 0;

      // Layer 1: Sky gradient (turns golden starlight during Fever Time!)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      skyGrad.addColorStop(0, inFever ? '#FFE59E' : '#CFE8F2');
      skyGrad.addColorStop(0.65, inFever ? '#FFF3CC' : continent.softBg);
      skyGrad.addColorStop(1, inFever ? '#FDE8B8' : '#E9F2E4');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Layer 2: Distant clouds & mountain silhouettes (slow parallax)
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      const cloudDrift = (now * 0.012) % (LOGICAL_W + 180);
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 270 + cloudDrift) % (LOGICAL_W + 180)) - 90 - camParallax * 0.4;
        const cy = 54 + (i % 2) * 32;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 48, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 24, cy - 8, 30, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant soft hills
      ctx.fillStyle = continent.islandColor;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.quadraticCurveTo(180 - camParallax * 0.6, 265, 390 - camParallax * 0.6, GROUND_Y);
      ctx.quadraticCurveTo(640 - camParallax * 0.6, 225, LOGICAL_W + 40, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Layer 3: Midground trees / wooden signposts (medium parallax)
      const treeXs = [95, 440, 815];
      for (const tx of treeXs) {
        const x = tx - camParallax * 1.1;
        ctx.fillStyle = '#9C734B';
        ctx.fillRect(x - 7, GROUND_Y - 76, 14, 76);
        ctx.fillStyle = continent.islandEdge;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(x, GROUND_Y - 90, 34, 0, Math.PI * 2);
        ctx.arc(x - 22, GROUND_Y - 72, 24, 0, Math.PI * 2);
        ctx.arc(x + 22, GROUND_Y - 72, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Ropes (classic MapleStory climbable braided ropes!)
      for (const r of ROPES) {
        ctx.strokeStyle = '#9E6E3B';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(r.x, r.topY);
        ctx.lineTo(r.x, r.bottomY);
        ctx.stroke();
        ctx.strokeStyle = '#DFBA7E';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(r.x, r.topY);
        ctx.lineTo(r.x, r.bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
        // Knot rings
        ctx.fillStyle = '#754C24';
        ctx.beginPath();
        ctx.arc(r.x, r.topY + 4, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating Platforms & Ground (chunky Maple-style grassy ledges)
      for (const plat of PLATFORMS) {
        const h = plat.isGround ? LOGICAL_H - plat.y : 22;
        // Soil underside
        ctx.fillStyle = '#B88758';
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y + 6, plat.w, h - 6, plat.isGround ? 0 : 10);
        ctx.fill();
        // Grass top crust
        ctx.fillStyle = continent.arenaGrass;
        ctx.strokeStyle = '#2F593D';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.w, 12, plat.isGround ? 0 : 8);
        ctx.fill();
        ctx.stroke();
      }

      // Draw Word Monsters + Crisp High-Contrast English Nameplates
      for (const m of monstersRef.current) {
        if (m.dead) continue;
        const hop = Math.abs(Math.sin(now * 0.0055 + m.bobOffset)) * 5;
        const my = m.y - hop;

        // Target highlight golden beacon (from Starfall / Wind Hop / Hawkeye)
        if (m.isTarget && p.highlightTargetTimer > 0) {
          const beam = ctx.createLinearGradient(m.x, 0, m.x, m.y);
          beam.addColorStop(0, 'rgba(244, 197, 66, 0.08)');
          beam.addColorStop(1, 'rgba(244, 197, 66, 0.42)');
          ctx.fillStyle = beam;
          ctx.fillRect(m.x - 28, 0, 56, m.y);
        }

        // Shadow
        ctx.fillStyle = 'rgba(29,46,37,0.18)';
        ctx.beginPath();
        ctx.ellipse(m.x, m.y + 1, 20, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Golden aura for Elite / Mimic monsters
        if (m.isElite) {
          ctx.fillStyle = 'rgba(244, 197, 66, 0.28)';
          ctx.beginPath();
          ctx.arc(m.x, my - 18, 32 + Math.sin(now * 0.01) * 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Body sprite
        ctx.save();
        ctx.fillStyle = m.hitFlash > 0 ? '#FFFFFF' : m.color;
        ctx.strokeStyle = m.isElite ? '#8F5A0B' : '#243028';
        ctx.lineWidth = m.isElite ? 2.8 : 2.2;

        if (m.species === 'mimic_chest') {
          ctx.beginPath();
          ctx.roundRect(m.x - 22, my - 32, 44, 30, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F4C542';
          ctx.fillRect(m.x - 22, my - 20, 44, 5);
          ctx.fillRect(m.x - 5, my - 23, 10, 11);
        } else if (m.species === 'mushroom') {
          // Maple Orange Mushroom silhouette
          ctx.fillStyle = m.hitFlash > 0 ? '#FFFFFF' : '#FCE8C5';
          ctx.beginPath();
          ctx.roundRect(m.x - 13, my - 19, 26, 19, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = m.hitFlash > 0 ? '#FFFFFF' : m.color;
          ctx.beginPath();
          ctx.arc(m.x, my - 18, 22, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFF5DF';
          ctx.beginPath();
          ctx.arc(m.x - 8, my - 27, 4, 0, Math.PI * 2);
          ctx.arc(m.x + 7, my - 25, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.species === 'piglet') {
          ctx.beginPath();
          ctx.ellipse(m.x, my - 17, 21, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F7B7C5';
          ctx.beginPath();
          ctx.ellipse(m.x + (m.vx >= 0 ? 11 : -11), my - 15, 7, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (m.species === 'golem') {
          ctx.beginPath();
          ctx.roundRect(m.x - 19, my - 34, 38, 34, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F4C542';
          ctx.fillRect(m.x - 10, my - 24, 6, 6);
          ctx.fillRect(m.x + 4, my - 24, 6, 6);
        } else {
          // Classic Slime / Golden Elite Slime drop
          const r = m.isElite ? 23 : 19;
          ctx.beginPath();
          ctx.arc(m.x, my - (r - 5), r, Math.PI, 0);
          ctx.quadraticCurveTo(m.x + r, my, m.x, my);
          ctx.quadraticCurveTo(m.x - r, my, m.x - r, my - (r - 5));
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(m.x - 7, my - 22, 5, 3, -0.4, 0, Math.PI * 2);
          ctx.fill();
          if (m.isElite) {
            // Golden Crown!
            ctx.fillStyle = '#FFE066';
            ctx.beginPath();
            ctx.moveTo(m.x - 11, my - 36);
            ctx.lineTo(m.x - 7, my - 46);
            ctx.lineTo(m.x, my - 40);
            ctx.lineTo(m.x + 7, my - 46);
            ctx.lineTo(m.x + 11, my - 36);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }

        // Cute eyes
        if (m.species !== 'golem' && m.species !== 'mimic_chest') {
          ctx.fillStyle = '#1D2E25';
          ctx.beginPath();
          ctx.arc(m.x - 6, my - 13, 2.4, 0, Math.PI * 2);
          ctx.arc(m.x + 6, my - 13, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Mini HP bar
        const hpRatio = m.hp / m.maxHp;
        ctx.fillStyle = 'rgba(29,46,37,0.35)';
        ctx.fillRect(m.x - 24, my - 46, 48, 5);
        ctx.fillStyle = '#47C278';
        ctx.fillRect(m.x - 24, my - 46, 48 * hpRatio, 5);

        // Crisp English Word Signboard above monster
        const label = m.word.word;
        const fontSize = label.length > 15 ? 12.5 : label.length > 11 ? 14 : 16;
        ctx.font = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
        const textW = Math.min(200, Math.max(82, ctx.measureText(label).width + 22));
        const plateY = my - 78;
        ctx.fillStyle = m.isTarget && p.highlightTargetTimer > 0 ? '#FEF3C7' : '#FFFDF8';
        ctx.strokeStyle = m.isTarget && p.highlightTargetTimer > 0 ? '#D98218' : '#2E483A';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(m.x - textW / 2, plateY, textW, 28, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#1D2E25';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, m.x, plateY + 14.5, textW - 12);
      }

      // Draw Escaping Golden Mimic Chest Surprise Event!
      const renderGm = goldenMimicRef.current;
      if (renderGm) {
        const gmy = renderGm.y - Math.abs(Math.sin(renderGm.bob)) * 12;
        const secLeft = Math.max(1, Math.ceil(renderGm.timer / 60));
        ctx.save();
        ctx.translate(renderGm.x, gmy);
        // Radiant glow
        ctx.fillStyle = 'rgba(255, 224, 102, 0.38)';
        ctx.beginPath();
        ctx.arc(0, -18, 30 + Math.sin(renderGm.bob * 2) * 3, 0, Math.PI * 2);
        ctx.fill();
        // Golden chest body
        ctx.fillStyle = '#F4B427';
        ctx.strokeStyle = '#7A4400';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-20, -32, 40, 28, 7);
        ctx.fill();
        ctx.stroke();
        // Lid band
        ctx.fillStyle = '#FFE57F';
        ctx.fillRect(-19, -22, 38, 6);
        // Goofy eyes peeking out
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-7, -25, 4, 0, Math.PI * 2);
        ctx.arc(7, -25, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1D2E25';
        ctx.beginPath();
        ctx.arc(-6, -25, 2, 0, Math.PI * 2);
        ctx.arc(8, -25, 2, 0, Math.PI * 2);
        ctx.fill();
        // Countdown badge
        ctx.font = '800 11.5px "Outfit", sans-serif';
        ctx.fillStyle = '#FFFDF2';
        ctx.strokeStyle = '#B86A12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-38, -56, 76, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#9A4800';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`抓我! ${secLeft}s`, 0, -45.5);
        ctx.restore();
      }

      // Draw bouncing Maple loot drops
      for (const lt of lootsRef.current) {
        if (lt.collected) continue;
        ctx.save();
        if (lt.kind === 'coin') {
          ctx.fillStyle = '#F4C542';
          ctx.strokeStyle = '#9A6512';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lt.x, lt.y - 6, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFF7D6';
          ctx.beginPath();
          ctx.arc(lt.x - 2.5, lt.y - 8.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (lt.kind === 'hp' || lt.kind === 'mp') {
          ctx.fillStyle = lt.kind === 'hp' ? '#E05344' : '#4E65C7';
          ctx.strokeStyle = '#1D2E25';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(lt.x, lt.y - 7, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#D9B682';
          ctx.fillRect(lt.x - 3, lt.y - 17, 6, 4);
        } else if (lt.kind === 'cube') {
          // Miracle Potential Cube!
          ctx.fillStyle = '#A06CD5';
          ctx.strokeStyle = '#4B2473';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(lt.x - 9, lt.y - 17, 18, 16, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 10px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('◆', lt.x, lt.y - 6);
        } else {
          // Star Force Scroll!
          ctx.fillStyle = '#FDF0C4';
          ctx.strokeStyle = '#B87614';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(lt.x - 9, lt.y - 16, 18, 14, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#D98218';
          ctx.font = '700 10px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', lt.x, lt.y - 6);
        }
        ctx.restore();
      }

      // Draw Active Monster Spore Orbs
      for (const sp of enemySporesRef.current) {
        ctx.save();
        ctx.fillStyle = 'rgba(155, 89, 182, 0.28)';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9B59B6';
        ctx.strokeStyle = '#4A235A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw Fever Time Bouncing Coin Slimes & Mini Chests!
      for (const sl of feverSlimesRef.current) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 214, 79, 0.35)';
        ctx.beginPath();
        ctx.arc(sl.x, sl.y, sl.r + 7, 0, Math.PI * 2);
        ctx.fill();
        if (sl.kind === 'mini_chest') {
          ctx.fillStyle = '#C97B2B';
          ctx.strokeStyle = '#6B3B0C';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(sl.x - 18, sl.y - 14, 36, 28, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFE066';
          ctx.fillRect(sl.x - 18, sl.y - 3, 36, 6);
          ctx.beginPath();
          ctx.arc(sl.x, sl.y, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = sl.hue;
          ctx.strokeStyle = '#A66D0D';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sl.x, sl.y, sl.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#3B2809';
          ctx.beginPath();
          ctx.arc(sl.x - 6, sl.y - 2, 2.5, 0, Math.PI * 2);
          ctx.arc(sl.x + 6, sl.y - 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 11px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', sl.x, sl.y + 10);
        }
        ctx.restore();
      }

      // Draw Companion Auto-Loot Pet (+ Shiny Prism Ring + Active Hint Bubble!)
      const petBob = Math.sin(now * 0.009) * 3;
      if (isPetShiny) {
        ctx.save();
        ctx.strokeStyle = '#F7C948';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(pet.x, pet.y - 12 + petBob, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = activePet.primaryColor;
      ctx.strokeStyle = isPetShiny ? '#D99B26' : activePet.accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pet.x, pet.y - 12 + petBob, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(pet.x - 3.5, pet.y - 14 + petBob, 2.2, 0, Math.PI * 2);
      ctx.arc(pet.x + 3.5, pet.y - 14 + petBob, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Companion Pet Low-HP Cheer Bubble OR Active Hint Bubble!
      const isLowHp = hpRef.current > 0 && hpRef.current < derived.maxHp * 0.35;
      if (
        (isLowHp ||
          (waveAgeFramesRef.current >= 270 &&
            feverTimerRef.current <= 0 &&
            !lockedRoundRef.current &&
            currentWordRef.current))
      ) {
        const bubbleText = isLowHp
          ? '❤️ 别慌！点红药水满血反击！'
          : `💡 开头是 "${currentWordRef.current?.word.slice(0, 2) ?? ''}..."`;
        ctx.save();
        ctx.font = '700 12px "Outfit", sans-serif';
        const tw = ctx.measureText(bubbleText).width;
        const bw = tw + 18;
        const bx = Math.max(12, Math.min(LOGICAL_W - bw - 12, pet.x - bw / 2));
        const by = Math.max(16, pet.y - 54 + petBob);
        ctx.fillStyle = isLowHp ? 'rgba(255, 241, 240, 0.96)' : 'rgba(255, 251, 235, 0.96)';
        ctx.strokeStyle = isLowHp ? '#D9534F' : '#D99B26';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, 24, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isLowHp ? '#9A251B' : '#8F5B0B';
        ctx.textAlign = 'center';
        ctx.fillText(bubbleText, bx + bw / 2, by + 16);
        ctx.restore();
      }

      // Fever Time / 5-Combo Golden Aura ring behind hero!
      if (inFever || comboRef.current >= 5) {
        ctx.save();
        const auraR = inFever ? 42 + Math.sin(now * 0.015) * 4 : 35 + Math.sin(now * 0.01) * 3;
        ctx.fillStyle = inFever ? 'rgba(255, 224, 102, 0.28)' : 'rgba(126, 224, 129, 0.2)';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 26, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = inFever ? '#F4B427' : '#46B37E';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(p.x, p.y - 26, auraR + 4, now * 0.004, now * 0.004 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Live Paper-Doll Hero! (Translucent when Thief Dark Sight stealth is active)
      ctx.save();
      if (p.stealthTimer > 0) ctx.globalAlpha = 0.48;
      drawHeroOnCanvas(ctx, p.x, p.y, p.facing, appearance, {
        walkPhase: p.walkPhase,
        attackAnim: p.attackAnim,
        climbing: p.climbing,
        invuln: p.invuln > 0 && p.stealthTimer <= 0 && Math.floor(p.invuln / 5) % 2 === 0,
        shieldActive: shieldRef.current,
        isAirborne: !p.grounded,
      });
      if (inFever) {
        // Sparkling starry crown badge above hero during Fever Time!
        ctx.font = '800 16px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFE066';
        ctx.strokeStyle = '#9A5208';
        ctx.lineWidth = 3;
        ctx.strokeText('★ FEVER ★', p.x, p.y - 70);
        ctx.fillText('★ FEVER ★', p.x, p.y - 70);
      }
      ctx.restore();

      // LEVEL UP! Golden Pillar Effect
      if (p.levelUpFxTimer > 0) {
        const alpha = Math.min(1, p.levelUpFxTimer / 30);
        const pillar = ctx.createLinearGradient(p.x, 0, p.x, p.y);
        pillar.addColorStop(0, `rgba(244, 197, 66, ${0.1 * alpha})`);
        pillar.addColorStop(1, `rgba(244, 197, 66, ${0.55 * alpha})`);
        ctx.fillStyle = pillar;
        ctx.fillRect(p.x - 42, 0, 84, p.y);
        ctx.font = '800 28px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#7A470A';
        ctx.lineWidth = 5;
        ctx.strokeText('LEVEL UP!', p.x, p.y - 78 - (95 - p.levelUpFxTimer) * 0.45);
        ctx.fillStyle = '#FFE066';
        ctx.fillText('LEVEL UP!', p.x, p.y - 78 - (95 - p.levelUpFxTimer) * 0.45);
      }

      // Draw Projectiles
      for (const pr of projectilesRef.current) {
        ctx.save();
        ctx.fillStyle = pr.color;
        if (pr.kind === 'arrow') {
          const ang = Math.atan2(pr.vy, pr.vx);
          ctx.translate(pr.x, pr.y);
          ctx.rotate(ang);
          ctx.strokeStyle = pr.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(12, 0);
          ctx.stroke();
          ctx.fillStyle = '#FFF5CC';
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.lineTo(6, -5);
          ctx.lineTo(6, 5);
          ctx.closePath();
          ctx.fill();
        } else if (pr.kind === 'star') {
          ctx.translate(pr.x, pr.y);
          ctx.rotate(now * 0.03);
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
            ctx.lineTo(Math.cos(a + Math.PI / 4) * 4, Math.sin(a + Math.PI / 4) * 4);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(pr.x - 3, pr.y - 3, pr.radius * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Particles
      particlesRef.current = particlesRef.current.filter((pt) => pt.life > 0.05);
      for (const pt of particlesRef.current) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.08;
        pt.life *= 0.9;
        ctx.globalAlpha = pt.life;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Classic MapleStory Bouncing Damage Numbers
      dmgNumsRef.current = dmgNumsRef.current.filter((d) => d.life > 0.05);
      for (const d of dmgNumsRef.current) {
        d.y += d.vy;
        d.vy *= 0.93;
        d.life -= 0.022;
        ctx.save();
        ctx.globalAlpha = Math.min(1, d.life * 1.4);
        ctx.font = `800 ${d.isCrit ? 24 : 18}px "Outfit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.strokeText(d.text, d.x, d.y);
        ctx.fillStyle = d.color;
        ctx.fillText(d.text, d.x, d.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    activePet.accentColor,
    activePet.primaryColor,
    addDamageNum,
    appearance,
    catchGoldenMimic,
    continent.arenaGrass,
    continent.islandColor,
    continent.islandEdge,
    continent.order,
    continent.softBg,
    damageHero,
    derived.maxHp,
    derived.moveSpeed,
    isPetShiny,
    showFeedback,
    spawnBurst,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (pausedRef.current || gameOverRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) * LOGICAL_W) / rect.width;
    const my = ((e.clientY - rect.top) * LOGICAL_H) / rect.height;

    // During Starlight Fever Time: tap ANY bouncing Coin Slime or Mini Chest to pop it for instant gold!
    if (feverTimerRef.current > 0) {
      let popped = false;
      const nextSlimes: FeverSlime[] = [];
      for (const sl of feverSlimesRef.current) {
        if (!popped && Math.hypot(mx - sl.x, my - sl.y) <= sl.r + 38) {
          popped = true;
          const gain = Math.round(sl.value * (isPetShiny ? 1.15 : 1));
          coinsEarnedRef.current += gain;
          feverCoinsRef.current += gain;
          setCoinsEarned(coinsEarnedRef.current);
          shakeRef.current = 3.5;
          audioEngine.playCoin();
          spawnBurst(sl.x, sl.y, sl.hue, 16);
          addDamageNum(sl.x, sl.y - 12, `+${gain} 金币!`, '#D98218', sl.kind === 'mini_chest');
          continue;
        }
        nextSlimes.push(sl);
      }
      if (popped) {
        feverSlimesRef.current = nextSlimes;
        return;
      }
      playerRef.current.facing = mx >= playerRef.current.x ? 1 : -1;
      if (my < playerRef.current.y - 45) triggerJump();
      return;
    }

    if (lockedRoundRef.current) return;

    // Click directly on the escaping Golden Mimic chest!
    const gmClick = goldenMimicRef.current;
    if (gmClick && Math.abs(mx - gmClick.x) <= 44 && my >= gmClick.y - 68 && my <= gmClick.y + 18) {
      catchGoldenMimic();
      return;
    }

    // Click directly on a monster or its overhead English word badge (pick closest if overlapping)
    let bestMonster: WordMonster | null = null;
    let bestDist = Infinity;
    for (const m of monstersRef.current) {
      if (m.dead) continue;
      if (Math.abs(mx - m.x) <= 116 && my >= m.y - 108 && my <= m.y + 24) {
        const dist = Math.hypot(mx - m.x, my - (m.y - 34));
        if (dist < bestDist) {
          bestDist = dist;
          bestMonster = m;
        }
      }
    }
    if (bestMonster) {
      fireAttack(bestMonster);
      return;
    }
    // Otherwise hop toward clicked horizontal direction
    playerRef.current.facing = mx >= playerRef.current.x ? 1 : -1;
    if (my < playerRef.current.y - 50) {
      triggerJump();
    }
  };

  const restart = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    keysRef.current.clear();
    touchRef.current = { left: false, right: false, up: false, down: false };
    hpRef.current = derived.maxHp;
    mpRef.current = derived.maxMp;
    shieldRef.current = false;
    coinsEarnedRef.current = 0;
    expEarnedRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    wrongCountRef.current = 0;
    correctKillsRef.current = 0;
    cd1Ref.current = 0;
    cd2Ref.current = 0;
    mobCdRef.current = 0;
    cardCountsRef.current = {};
    enemySporesRef.current = [];
    sporeCooldownRef.current = 190;
    simulatedLevelRef.current = rpg.level;
    simulatedExpRef.current = rpg.exp;
    lootBagRef.current = {
      equipmentTemplates: [],
      hpPotions: 0,
      mpPotions: 0,
      starScrolls: 0,
      expCharms: 0,
      potentialCubes: 0,
      monsterCards: [],
      mysteryEggs: { meadow: 0, starlight: 0, legendary: 0 },
    };
    goldenMimicRef.current = null;
    goldenMimicsCaughtRef.current = 0;
    goldenMimicSpawnedRef.current = false;
    missedIdsRef.current.clear();
    gameOverRef.current = false;
    lockedRoundRef.current = false;
    projectilesRef.current = [];
    lootsRef.current = [];
    dmgNumsRef.current = [];
    particlesRef.current = [];
    petRef.current = { x: 128, y: GROUND_Y };
    playerRef.current = {
      x: 170,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      jumpsLeft: 2,
      climbing: false,
      dropTimer: 0,
      walkPhase: 0,
      attackAnim: 0,
      attackCd: 0,
      invuln: 50,
      hawkeyeTimer: 0,
      highlightTargetTimer: 0,
      levelUpFxTimer: 0,
      dashTimer: 0,
      glideTimer: 0,
      stealthTimer: 0,
    };
    setLiveLevel(rpg.level);
    setHp(derived.maxHp);
    setMp(derived.maxMp);
    setShieldActive(false);
    setCoinsEarned(0);
    setExpEarned(0);
    setCombo(0);
    setWrongCount(0);
    setCd1(0);
    setCd2(0);
    setMobCd(0);
    feverTimerRef.current = 0;
    feverSlimesRef.current = [];
    feverCoinsRef.current = 0;
    shakeRef.current = 0;
    hitStopRef.current = 0;
    waveAgeFramesRef.current = 0;
    setFeverSecLeft(0);
    setIndex(0);
    setFeedback(null);
    setGameOver(false);
    if (queue[0]) {
      monstersRef.current = spawnWordMonsters(
        queue[0],
        buildOptions(queue[0], optionPool),
        continent.order,
        derived.attackPower,
        0,
        isBeginnerSimpleMode
      );
    }
  };

  if (!currentWord) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#D7E2D6] bg-white p-8">
          <h2 className="font-display text-xl font-bold text-[#1D2E25]">当前没有可挑战的词汇</h2>
          <p className="mt-2 text-sm text-[#586B60]">请返回选择包含词条的单元或错题列表。</p>
          <button
            type="button"
            onClick={onExit}
            className="mt-5 rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#176F48]"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1060px] px-4 py-4 sm:px-6">
      {/* Unobtrusive Top Status HUD */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E2D6] bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1 rounded-lg border border-[#D7E2D6] px-2.5 py-1.5 text-xs font-medium text-[#1D2E25] hover:bg-[#F3F7F2] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回</span>
          </button>
          <div>
            <p className="text-xs text-[#586B60] tabular-nums">
              2D 横版狩猎 · {unitCode} · 第 {index + 1}/{queue.length} 词 · Lv.{liveLevel} {job.name}
            </p>
            <h2 className="font-display text-sm font-bold text-[#1D2E25] sm:text-base">
              {unitTitle}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
          <div className="flex items-center gap-1.5">
            <Heart className="h-3.5 w-3.5 fill-[#C94A38] text-[#C94A38]" />
            <span className="text-[#9A2F20]">HP {hp}/{derived.maxHp}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 fill-[#4A579E] text-[#4A579E]" />
            <span className="text-[#3B4894]">MP {mp}/{derived.maxMp}</span>
          </div>
          <span className="flex items-center gap-1 text-[#B06C14]">
            <Coins className="h-3.5 w-3.5" />
            +{coinsEarned}
          </span>
          <span className="text-[#1F8A5B]">
            +{expEarned} EXP{useDoubleExp ? ' (2×)' : ''}
          </span>
          <span className="text-[#586B60]">连击 ×{combo}</span>
        </div>
      </div>

      {/* Target Meaning Banner (or Golden Starlight Fever Time Banner!) */}
      {feverSecLeft > 0 ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#E8AE2C] bg-[#FFF4C2] px-5 py-3 shadow-xs">
          <div>
            <span className="text-xs font-extrabold text-[#9A5B06]">
              🌟 连击达成！星光狂热 FEVER TIME（无需答题 · 纯爽爆金币）
            </span>
            <div className="mt-0.5 font-display text-lg font-extrabold text-[#7A4400] sm:text-xl">
              狂点画面里的金币史莱姆和小宝箱，或者跑过去撞碎它们！
            </div>
          </div>
          <div className="rounded-xl bg-[#D98218] px-4 py-2 text-base font-extrabold text-white tabular-nums whitespace-nowrap shrink-0">
            剩余 {feverSecLeft} 秒
          </div>
        </div>
      ) : (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] px-5 py-3">
          <div>
            <span className="text-xs font-semibold text-[#8F6412]">
              {isBeginnerSimpleMode
                ? '小提示：直接点画面里头顶对应英文的词怪，一击就能打倒它！'
                : shieldActive
                ? '圣盾激活中 · 跳台走位或点击目标词怪释放攻击'
                : '找出头顶对应英文词条的巡逻词怪，走位出招或直接点击击破（3连击触发星光狂热爆金币！）'}
            </span>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="font-display text-xl font-bold text-[#1D2E25] sm:text-2xl">
                {currentWord.meaning}
              </span>
              {currentWord.pos && (
                <span className="text-xs font-medium text-[#586B60]">{currentWord.pos}</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => speakEnglish(currentWord.word, speechRate)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D9A13B] bg-white px-3.5 py-2 text-xs font-semibold text-[#8F6412] transition-colors hover:bg-[#FFF5DC] whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-4 w-4" />
            <span>听读音提示</span>
          </button>

          <button
            type="button"
            onClick={openVoiceChant}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D98218] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#BD6E10] whitespace-nowrap shrink-0"
          >
            <Mic className="h-4 w-4" />
            <span>AI 声纹吟唱 [V]</span>
          </button>
          </div>
        </div>
      )}

      {/* 2D Multi-Layer Parallax Canvas */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#B9CBB7] bg-[#CFE8F2] shadow-sm">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block aspect-[920/500] w-full cursor-crosshair select-none touch-none"
        />

        {feedback && (
          <div
            className={`absolute bottom-3 left-1/2 max-w-[calc(100%-24px)] -translate-x-1/2 rounded-xl px-4 py-2 text-center text-xs font-semibold shadow-sm sm:text-sm ${
              feedback.type === 'ok'
                ? 'border border-[#1F8A5B] bg-[#E8F8EE]/95 text-[#176442]'
                : 'border border-[#C94A38] bg-[#FCEAE7]/95 text-[#9A2F20]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {gameOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1D2E25]/55 p-4">
            <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-[#D7E2D6] bg-white p-6 text-center shadow-lg">
              <h3 className="font-display text-2xl font-bold text-[#1D2E25]">暂时撤退回营地啦</h3>
              <p className="mt-2 text-sm text-[#586B60] tabular-nums">
                本轮遇到 {wrongCount} 只捣蛋词怪，已记入通缉悬赏榜。补瓶药水或回悬赏榜反击赚双倍金币吧！
              </p>
              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  onClick={onExit}
                  className="flex-1 rounded-xl border border-[#D7E2D6] px-4 py-2.5 text-sm font-medium text-[#1D2E25] hover:bg-[#F3F7F2]"
                >
                  返回
                </button>
                <button
                  type="button"
                  onClick={restart}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#176F48]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>重新挑战</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MapleStory Skill & Potion Hotbar (Simplified for Lv.1 newcomers; full RPG hotbar from Lv.2+ or toggle) */}
      {isBeginnerSimpleMode && !showFullHotbar ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E2D6] bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#1F8A5B]">
              直接点画面里的正确英文词怪即可施法锁敌！
            </span>
            <button
              type="button"
              onClick={() => fireAttack()}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#176F48] whitespace-nowrap shrink-0"
            >
              <Swords className="h-4 w-4" />
              <span>普攻 [J]</span>
            </button>
            <button
              type="button"
              onClick={openVoiceChant}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6B85C] bg-[#FFF8E4] px-3.5 py-2 text-xs font-bold text-[#9A6512] transition-colors hover:bg-[#FCEEC5] whitespace-nowrap shrink-0"
            >
              <Mic className="h-4 w-4 text-[#D98218]" />
              <span>读单词放大招 [V]</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowFullHotbar(true)}
            className="min-h-[40px] rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-3 py-1.5 text-xs font-semibold text-[#586B60] transition-colors hover:border-[#1F8A5B] hover:text-[#1D2E25] whitespace-nowrap shrink-0"
          >
            展开更多技能与药水
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E2D6] bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fireAttack()}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#176F48] whitespace-nowrap shrink-0"
            >
              <Swords className="h-4 w-4" />
              <span>普攻 [J]</span>
            </button>

            {activeSkill1 && (
              <button
                type="button"
                disabled={cd1 > 0 || mp < activeSkill1.mpCost}
                onClick={castSkill1}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-3.5 py-2 text-xs font-semibold text-[#1D2E25] transition-colors hover:border-[#1F8A5B] disabled:opacity-50 whitespace-nowrap shrink-0 tabular-nums"
              >
                <Sparkles className="h-4 w-4" style={{ color: activeSkill1.color }} />
                <span>
                  {activeSkill1.name} [K] {cd1 > 0 ? `${cd1.toFixed(0)}s` : `${activeSkill1.mpCost}MP`}
                </span>
              </button>
            )}

            {activeSkill2 && (
              <button
                type="button"
                disabled={cd2 > 0 || mp < activeSkill2.mpCost}
                onClick={castSkill2}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-3.5 py-2 text-xs font-semibold text-[#1D2E25] transition-colors hover:border-[#D98218] disabled:opacity-50 whitespace-nowrap shrink-0 tabular-nums"
              >
                <Zap className="h-4 w-4" style={{ color: activeSkill2.color }} />
                <span>
                  {activeSkill2.name} [L] {cd2 > 0 ? `${cd2.toFixed(0)}s` : `${activeSkill2.mpCost}MP`}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={mobCd > 0}
              onClick={triggerMobility}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-3.5 py-2 text-xs font-semibold text-[#1D2E25] transition-colors hover:border-[#2B7CB8] disabled:opacity-50 whitespace-nowrap shrink-0 tabular-nums"
            >
              <Wind className="h-4 w-4" style={{ color: mobility.color }} />
              <span>
                {mobility.name} [Shift] {mobCd > 0 ? `${mobCd.toFixed(1)}s` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={openVoiceChant}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6B85C] bg-[#FFF8E4] px-3.5 py-2 text-xs font-bold text-[#9A6512] transition-colors hover:bg-[#FCEEC5] whitespace-nowrap shrink-0"
            >
              <Mic className="h-4 w-4 text-[#D98218]" />
              <span>声纹大招 [V]</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <button
              type="button"
              disabled={rpg.consumables.hpPotion <= 0}
              onClick={() => usePotion('hpPotion')}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#F0C8C2] bg-[#FCEAE7] px-3 py-2 text-xs font-semibold text-[#9A2F20] hover:bg-[#F9D9D3] disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>红药 [1] ×{rpg.consumables.hpPotion}</span>
            </button>
            <button
              type="button"
              disabled={rpg.consumables.mpPotion <= 0}
              onClick={() => usePotion('mpPotion')}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C6CEEB] bg-[#EEF0FB] px-3 py-2 text-xs font-semibold text-[#3B4894] hover:bg-[#DFE4FA] disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>蓝药 [2] ×{rpg.consumables.mpPotion}</span>
            </button>
            <button
              type="button"
              disabled={rpg.consumables.shieldScroll <= 0 || shieldActive}
              onClick={() => usePotion('shieldScroll')}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] px-3 py-2 text-xs font-semibold text-[#9A6512] hover:bg-[#FAEBCC] disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>护盾 [3] ×{rpg.consumables.shieldScroll}</span>
            </button>
          </div>
        </div>
      )}

      {/* Controls Hint + Mobile Touch Controls (>= 44px) */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {isBeginnerSimpleMode && !showFullHotbar ? (
          <p className="text-xs text-[#586B60]">
            玩法小贴士：<strong className="text-[#1D2E25]">直接点击画面里的词怪</strong>即可自动锁敌攻击 · 也可以用{' '}
            <strong className="text-[#1D2E25]">方向键 / A D</strong> 跑动、
            <strong className="text-[#1D2E25]">空格</strong> 跳跃（升到 Lv.2 后自动展开完整技能栏）
          </p>
        ) : (
          <p className="text-xs text-[#586B60]">
            操作：<strong className="text-[#1D2E25]">A/D 或 ←/→</strong> 跑动 ·{' '}
            <strong className="text-[#1D2E25]">Space/W</strong> 跳跃与二段跳 ·{' '}
            <strong className="text-[#1D2E25]">S+Space</strong> 下跳平台 · 绳索处{' '}
            <strong className="text-[#1D2E25]">W/S</strong> 攀爬 ·{' '}
            <strong className="text-[#1D2E25]">J/K/L</strong> 或直接点击词怪攻击 ·{' '}
            <strong className="text-[#9A6512]">V</strong> 呼出 AI 声纹吟唱
          </p>
        )}

        <div className="flex touch-none select-none items-center gap-1.5 md:hidden">
          {[
            { icon: ArrowLeft, key: 'left' as const, label: '左' },
            { icon: ArrowUp, key: 'up' as const, label: '爬上' },
            { icon: ArrowDown, key: 'down' as const, label: '爬下' },
            { icon: ArrowRight, key: 'right' as const, label: '右' },
          ].map(({ icon: Icon, key, label }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              onPointerDown={(e) => {
                e.preventDefault();
                touchRef.current[key] = true;
              }}
              onPointerUp={() => (touchRef.current[key] = false)}
              onPointerLeave={() => (touchRef.current[key] = false)}
              onPointerCancel={() => (touchRef.current[key] = false)}
              className="flex h-12 w-12 touch-none select-none items-center justify-center rounded-xl border border-[#D7E2D6] bg-white text-[#1D2E25] transition-transform active:scale-95 active:bg-[#E4ECE2]"
            >
              <Icon className="h-5 w-5" />
            </button>
          ))}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerJump();
            }}
            className="flex h-12 touch-none select-none items-center justify-center rounded-xl bg-[#D98218] px-4 text-xs font-extrabold text-white transition-transform active:scale-95 active:bg-[#BD6E10]"
          >
            跳跃
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAttack();
            }}
            className="flex h-12 touch-none select-none items-center justify-center rounded-xl bg-[#1F8A5B] px-4 text-xs font-extrabold text-white transition-transform active:scale-95 active:bg-[#176F48]"
          >
            攻击
          </button>
        </div>
      </div>

      <VoiceChantModal
        open={voiceOpen}
        context="hunt"
        targetText={currentWord.word}
        phonetic={currentWord.phonetic}
        meaningZh={currentWord.meaning}
        mode={currentWord.word.trim().includes(' ') ? 'sentence' : 'word'}
        speechRate={speechRate}
        onApplyResult={handleVoiceChantResult}
        onClose={() => setVoiceOpen(false)}
      />
    </div>
  );
}
