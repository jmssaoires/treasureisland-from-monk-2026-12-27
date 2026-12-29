import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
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
  WorldBossDef,
} from '../types';
import { CLASS_MOBILITY, getEquipmentTemplate, JOBS, SKILLS } from '../data/rpgData';
import { audioEngine, speakEnglish } from '../utils/audio';
import { isMeaningConflicting } from '../utils/repoParser';
import { PRONUNCIATION_POWER_TABLE } from '../utils/speakingApi';
import { drawHeroOnCanvas, resolveHeroAppearance } from './HeroPaperDoll';
import { VoiceChantModal } from './VoiceChantModal';

interface WorldBossViewProps {
  boss: WorldBossDef;
  continent: ContinentTheme;
  wordPool: VocabEntry[];
  allPool: VocabEntry[];
  activePet: CompanionPet;
  rpg: RpgState;
  derived: DerivedStats;
  speechRate: number;
  paused?: boolean;
  onUseConsumable: (key: ConsumableKey) => void;
  onWrong: (word: VocabEntry) => void;
  onPronunciationResult?: (result: PronunciationEvalResult) => void;
  onComplete: (result: {
    starsEarned: number;
    coinsEarned: number;
    expEarned: number;
    wrongCount: number;
    maxCombo: number;
    loot: LootDropSummary;
    usedExpCharm: boolean;
    mode: 'world_boss';
  }) => void;
  onExit: () => void;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  isGround?: boolean;
}

interface WordCore {
  id: number;
  word: VocabEntry;
  isTarget: boolean;
  x: number;
  y: number;
  baseY: number;
  phase: number;
  hitFlash: number;
}

interface DangerZone {
  id: number;
  kind: 'pillar' | 'ground';
  x: number;
  y: number;
  w: number;
  h: number;
  timer: number; // counts down from 78 -> 0; triggers hit at 14..0
  triggered: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetType: 'core' | 'boss';
  targetId?: number;
  damage: number;
  isCrit: boolean;
  color: string;
  life: number;
}

interface DamageNum {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  isCrit: boolean;
  life: number;
}

const LOGICAL_W = 920;
const LOGICAL_H = 500;
const GROUND_Y = 446;

const BOSS_PLATFORMS: Platform[] = [
  { x: 0, y: GROUND_Y, w: LOGICAL_W, isGround: true },
  { x: 64, y: 334, w: 225 },
  { x: 350, y: 266, w: 200 },
  { x: 635, y: 334, w: 220 },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildCoreOptions(target: VocabEntry, pool: VocabEntry[]): VocabEntry[] {
  const filtered = shuffle(pool.filter((w) => !isMeaningConflicting(w, target)));
  const chosen: VocabEntry[] = [target];
  for (const cand of filtered) {
    if (chosen.length >= 4) break;
    if (!chosen.some((x) => isMeaningConflicting(x, cand))) chosen.push(cand);
  }
  if (chosen.length < 4) {
    for (const extra of shuffle(pool)) {
      if (chosen.length >= 4) break;
      if (!chosen.some((x) => x.word.toLowerCase() === extra.word.toLowerCase())) {
        chosen.push(extra);
      }
    }
  }
  return shuffle(chosen);
}

function spawnCores(target: VocabEntry, options: VocabEntry[]): WordCore[] {
  // Positioned clearly away from Giant Boss sprite at (745, 235)
  const spots = [
    { x: 155, y: 245 },
    { x: 445, y: 175 },
    { x: 520, y: 365 },
    { x: 215, y: 382 },
  ];
  return options.map((word, idx) => ({
    id: idx + 1,
    word,
    isTarget: word.word.toLowerCase() === target.word.toLowerCase(),
    x: spots[idx % spots.length].x,
    y: spots[idx % spots.length].y,
    baseY: spots[idx % spots.length].y,
    phase: idx * 1.5,
    hitFlash: 0,
  }));
}

export function WorldBossView({
  boss,
  continent,
  wordPool,
  allPool,
  activePet,
  rpg,
  derived,
  speechRate,
  paused = false,
  onUseConsumable,
  onWrong,
  onPronunciationResult,
  onComplete,
  onExit,
}: WorldBossViewProps) {
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  const mobility = CLASS_MOBILITY[job.branch];
  const activeSkill1 = SKILLS[job.skillIds[0]];
  const activeSkill2 = SKILLS[job.skillIds[1]];
  const appearance = useMemo(() => resolveHeroAppearance(rpg), [rpg]);

  const safeWords = useMemo(
    () => shuffle(wordPool.length >= 4 ? wordPool : allPool),
    [allPool, wordPool]
  );
  const optionPool = useMemo(() => (allPool.length >= 4 ? allPool : safeWords), [allPool, safeWords]);

  const [useDoubleExp] = useState(() => rpg.consumables.expCharm > 0);
  const [wordIdx, setWordIdx] = useState(0);
  const [bossHp, setBossHp] = useState(boss.maxHp);
  const [breakGauge, setBreakGauge] = useState(0); // 0..100
  const [stunTimer, setStunTimer] = useState(0); // seconds
  const [hp, setHp] = useState(derived.maxHp);
  const [mp, setMp] = useState(derived.maxMp);
  const [shieldActive, setShieldActive] = useState(false);
  const [combo, setCombo] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [cd1, setCd1] = useState(0);
  const [cd2, setCd2] = useState(0);
  const [mobCd, setMobCd] = useState(0);
  const [bossAnnouncement, setBossAnnouncement] = useState<string>(boss.introQuote);
  const [gameOver, setGameOver] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const currentWord = safeWords[wordIdx % Math.max(1, safeWords.length)];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchRef = useRef({ left: false, right: false });
  const playerRef = useRef({
    x: 160,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    grounded: true,
    jumpsLeft: 2,
    dropTimer: 0,
    walkPhase: 0,
    attackAnim: 0,
    attackCd: 0,
    invuln: 50,
    highlightTimer: 0,
    dashTimer: 0,
    glideTimer: 0,
    stealthTimer: 0,
  });
  const bossRef = useRef({
    x: 745,
    y: 235,
    hp: boss.maxHp,
    hitFlash: 0,
    attackCooldown: 155,
    stunFrames: 0,
  });

  const coresRef = useRef<WordCore[]>([]);
  const dangersRef = useRef<DangerZone[]>([]);
  const projsRef = useRef<Projectile[]>([]);
  const dmgNumsRef = useRef<DamageNum[]>([]);

  const hpRef = useRef(derived.maxHp);
  const mpRef = useRef(derived.maxMp);
  const shieldRef = useRef(false);
  const breakRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const wrongRef = useRef(0);
  const cd1Ref = useRef(0);
  const cd2Ref = useRef(0);
  const mobCdRef = useRef(0);
  const finishedRef = useRef(false);
  const gameOverRef = useRef(false);
  const pausedRef = useRef(paused);
  const currentWordRef = useRef(currentWord);
  const bonusCoinsRef = useRef(0);
  const bonusExpRef = useRef(0);
  const bonusCubesRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const consumablesRef = useRef({
    hpPotion: rpg.consumables.hpPotion,
    mpPotion: rpg.consumables.mpPotion,
    shieldScroll: rpg.consumables.shieldScroll,
  });

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    consumablesRef.current = {
      hpPotion: rpg.consumables.hpPotion,
      mpPotion: rpg.consumables.mpPotion,
      shieldScroll: rpg.consumables.shieldScroll,
    };
  }, [rpg.consumables.hpPotion, rpg.consumables.mpPotion, rpg.consumables.shieldScroll]);

  useEffect(() => {
    pausedRef.current = paused || voiceOpen;
    if (paused || voiceOpen) {
      keysRef.current.clear();
      touchRef.current = { left: false, right: false };
    }
  }, [paused, voiceOpen]);

  useEffect(() => {
    currentWordRef.current = currentWord;
    if (!currentWord) return;
    // Clear in-flight core projectiles so previous shots don't strike freshly spawned cores
    projsRef.current = projsRef.current.filter((pr) => pr.targetType === 'boss');
    coresRef.current = spawnCores(currentWord, buildCoreOptions(currentWord, optionPool));
  }, [currentWord, optionPool]);

  const addDmg = useCallback((x: number, y: number, text: string, color: string, isCrit = false) => {
    dmgNumsRef.current.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y - 24,
      vy: -2.4,
      text,
      color,
      isCrit,
      life: 1,
    });
  }, []);

  const hurtHero = useCallback(
    (dmg: number, reason: string, ignoreInvuln = false) => {
      if (gameOverRef.current || finishedRef.current) return;
      if (!ignoreInvuln && playerRef.current.invuln > 0) return;
      if (shieldRef.current) {
        shieldRef.current = false;
        setShieldActive(false);
        playerRef.current.invuln = 55;
        audioEngine.playShieldBreak();
        addDmg(playerRef.current.x, playerRef.current.y, 'BLOCK!', '#D98218', true);
        setBossAnnouncement(ignoreInvuln ? `圣盾抵挡了反伤！${reason}` : '圣盾格挡了 Boss 的攻击！');
        return;
      }
      playerRef.current.invuln = 65;
      hpRef.current = Math.max(0, hpRef.current - dmg);
      setHp(hpRef.current);
      audioEngine.playWrong();
      addDmg(playerRef.current.x, playerRef.current.y, `-${dmg}`, '#C94A38', false);
      setBossAnnouncement(reason);
      if (hpRef.current <= 0) {
        gameOverRef.current = true;
        scheduleTimer(() => setGameOver(true), 420);
      }
    },
    [addDmg, scheduleTimer]
  );

  const damageBoss = useCallback(
    (amount: number, isCrit: boolean, addBreakPct = 0) => {
      if (finishedRef.current || gameOverRef.current) return;
      const isStunned = bossRef.current.stunFrames > 0;
      const finalDmg = Math.round(amount * (isStunned ? 1.9 : 1));
      bossRef.current.hp = Math.max(0, bossRef.current.hp - finalDmg);
      bossRef.current.hitFlash = 10;
      setBossHp(bossRef.current.hp);

      if (isCrit || isStunned) audioEngine.playCrit();
      else audioEngine.playAttack();

      addDmg(
        bossRef.current.x,
        bossRef.current.y - 45,
        isStunned ? `BREAK ${finalDmg}!` : isCrit ? `CRIT ${finalDmg}!` : `${finalDmg}`,
        isStunned ? '#D98218' : isCrit ? '#B83D2B' : '#1F8A5B',
        isCrit || isStunned
      );

      if (!isStunned && addBreakPct > 0) {
        const nextBreak = Math.min(100, breakRef.current + addBreakPct);
        breakRef.current = nextBreak;
        setBreakGauge(nextBreak);
        if (nextBreak >= 100) {
          bossRef.current.stunFrames = 300; // 5 seconds STUN!
          dangersRef.current = [];
          setStunTimer(5);
          audioEngine.playBossStun();
          setBossAnnouncement(`${boss.name} 已被破防眩晕 5 秒！快用 J/K/L 疯狂输出双倍伤害！`);
        }
      }

      if (bossRef.current.hp <= 0) {
        finishedRef.current = true;
        dangersRef.current = [];
        audioEngine.playVictory();
        setBossAnnouncement(`${boss.name} 已被击败！正在开启远征宝箱…`);
        const stars = wrongRef.current === 0 ? 3 : wrongRef.current <= 2 ? 2 : 1;
        const expEarned =
          Math.round(boss.rewardExp * derived.expMultiplier * (useDoubleExp ? 2 : 1)) +
          bonusExpRef.current;
        const coinsEarned =
          Math.round(boss.rewardCoins * derived.coinMultiplier) + bonusCoinsRef.current;
        const guaranteedTpl = getEquipmentTemplate(boss.guaranteedEquipTemplateId);
        scheduleTimer(() => {
          onComplete({
            starsEarned: stars,
            coinsEarned,
            expEarned,
            wrongCount: wrongRef.current,
            maxCombo: maxComboRef.current,
            loot: {
              equipmentTemplates: [guaranteedTpl],
              hpPotions: 2,
              mpPotions: 2,
              starScrolls: 3,
              expCharms: 0,
              potentialCubes: 1 + bonusCubesRef.current,
              monsterCards: [{ monsterId: boss.id, count: 1 }],
            },
            usedExpCharm: useDoubleExp,
            mode: 'world_boss',
          });
        }, 650);
      }
    },
    [
      addDmg,
      boss.guaranteedEquipTemplateId,
      boss.id,
      boss.name,
      boss.rewardCoins,
      boss.rewardExp,
      derived.coinMultiplier,
      derived.expMultiplier,
      onComplete,
      scheduleTimer,
      useDoubleExp,
    ]
  );

  const resolveCoreHit = useCallback(
    (core: WordCore, damage: number, isCrit: boolean) => {
      if (finishedRef.current || gameOverRef.current) return;
      const targetWord = currentWordRef.current;
      if (!targetWord) return;

      if (core.isTarget) {
        comboRef.current += 1;
        maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
        setCombo(comboRef.current);
        const isWeakpointSurge = comboRef.current >= 2;
        if (isWeakpointSurge) {
          audioEngine.playShieldCrack();
          addDmg(bossRef.current.x, bossRef.current.y - 78, `弱点暴击 ×1.6!`, '#F59E0B', true);
        } else {
          audioEngine.playCorrect();
        }
        speakEnglish(targetWord.word, speechRate);
        const breakGain = job.branch === 'warrior' ? 42 : 34;
        const mult = isWeakpointSurge ? 1.45 * 1.6 : 1.45;
        damageBoss(Math.round(damage * mult), isCrit || isWeakpointSurge, breakGain);
        if (bossRef.current.stunFrames <= 0) {
          setBossAnnouncement(
            isWeakpointSurge
              ? `弱点暴击词条触发！连击 ×${comboRef.current} 击破「${targetWord.word}」→ 伤害 ×1.6！`
              : `击破弱点词核「${targetWord.word}」！Boss 破防值 +${breakGain}%`
          );
        }
        setWordIdx((i) => i + 1);
      } else {
        comboRef.current = 0;
        setCombo(0);
        wrongRef.current += 1;
        setWrongCount(wrongRef.current);
        onWrong(targetWord);
        speakEnglish(targetWord.word, speechRate);
        if (derived.mistakeGuardChance > 0 && Math.random() < derived.mistakeGuardChance) {
          audioEngine.playShieldBreak();
          addDmg(playerRef.current.x, playerRef.current.y, '词条免伤!', '#D98218', true);
          setBossAnnouncement(`装备潜能免伤！「${targetWord.meaning}」是 ${targetWord.word}`);
          return;
        }
        hurtHero(
          Math.max(16, Math.round(derived.maxHp * 0.17)),
          `击中干扰词核！「${targetWord.meaning}」是 ${targetWord.word}（已记入错题本）`,
          true
        );
      }
    },
    [addDmg, damageBoss, derived.maxHp, derived.mistakeGuardChance, hurtHero, job.branch, onWrong, speechRate]
  );

  const resolveCoreRef = useRef(resolveCoreHit);
  const damageBossRef = useRef(damageBoss);
  useEffect(() => {
    resolveCoreRef.current = resolveCoreHit;
    damageBossRef.current = damageBoss;
  }, [damageBoss, resolveCoreHit]);

  const triggerJump = useCallback(() => {
    if (pausedRef.current || gameOverRef.current) return;
    const p = playerRef.current;
    if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) {
      if (p.y < GROUND_Y - 10) {
        p.dropTimer = 14;
        p.grounded = false;
        p.vy = 3.5;
        return;
      }
    }
    if (p.jumpsLeft > 0) {
      const isDouble = !p.grounded && p.jumpsLeft === 1;
      p.vy = -derived.jumpPower * (isDouble ? 0.94 : 1);
      p.grounded = false;
      p.jumpsLeft -= 1;
      if (isDouble) audioEngine.playDoubleJump();
      else audioEngine.playJump();
    }
  }, [derived.jumpPower]);

  const triggerMobility = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || finishedRef.current) return;
    if (mobCdRef.current > 0) return;
    const p = playerRef.current;
    mobCdRef.current = mobility.cooldownSec;
    setMobCd(mobility.cooldownSec);
    audioEngine.playDash();

    const up = keysRef.current.has('w') || keysRef.current.has('arrowup');
    const left = keysRef.current.has('a') || keysRef.current.has('arrowleft') || touchRef.current.left;
    const right = keysRef.current.has('d') || keysRef.current.has('arrowright') || touchRef.current.right;
    const dir = left ? -1 : right ? 1 : p.facing;

    if (job.branch === 'mage') {
      if (up && !left && !right) {
        p.y = Math.max(110, p.y - 125);
        p.vy = -2;
        p.grounded = false;
      } else {
        p.x = Math.max(36, Math.min(LOGICAL_W - 36, p.x + dir * 165));
      }
      p.invuln = Math.max(p.invuln, 30);
      addDmg(p.x, p.y - 10, '瞬移!', '#4A579E', false);
    } else if (job.branch === 'archer') {
      p.vy = -derived.jumpPower * 1.12;
      p.vx = dir * 6.5;
      p.grounded = false;
      p.jumpsLeft = 1;
      p.glideTimer = 105;
      addDmg(p.x, p.y - 10, '滞空跳!', '#167A50', false);
    } else if (job.branch === 'thief') {
      p.vx = dir * 11.2;
      p.dashTimer = 14;
      p.stealthTimer = 145;
      p.invuln = Math.max(p.invuln, 145);
      addDmg(p.x, p.y - 10, '隐身闪步!', '#8B4A9E', false);
    } else if (job.branch === 'warrior') {
      p.vx = dir * 11.2;
      p.dashTimer = 16;
      p.invuln = Math.max(p.invuln, 50);
      addDmg(p.x, p.y - 10, '霸体冲锋!', '#C94A38', false);
    } else {
      p.vx = dir * 9.5;
      p.dashTimer = 12;
      p.invuln = Math.max(p.invuln, 36);
      addDmg(p.x, p.y - 10, '翻滚闪避!', '#1F8A5B', false);
    }
  }, [addDmg, derived.jumpPower, job.branch, mobility.cooldownSec]);

  const fireBasic = useCallback(
    (targetCore?: WordCore) => {
      if (pausedRef.current || gameOverRef.current || finishedRef.current) return;
      const p = playerRef.current;
      if (p.attackCd > 0) return;
      p.attackCd = 14;
      p.attackAnim = 1;
      audioEngine.playAttack();

      const isCrit = Math.random() < derived.critRate;
      const dmg = Math.round(derived.attackPower * (isCrit ? 1.55 : 1.05));

      if (bossRef.current.stunFrames > 0 && !targetCore) {
        // Stunned window: direct Boss combo spam!
        p.facing = bossRef.current.x >= p.x ? 1 : -1;
        const dx = bossRef.current.x - p.x;
        const dy = bossRef.current.y - (p.y - 22);
        const len = Math.hypot(dx, dy) || 1;
        projsRef.current.push({
          x: p.x,
          y: p.y - 22,
          vx: (dx / len) * 18,
          vy: (dy / len) * 18,
          targetType: 'boss',
          damage: dmg,
          isCrit: true,
          color: job.accentColor,
          life: 60,
        });
        return;
      }

      const chosenCore =
        targetCore ??
        coresRef.current
          .slice()
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];

      if (chosenCore) {
        p.facing = chosenCore.x >= p.x ? 1 : -1;
        const dx = chosenCore.x - p.x;
        const dy = chosenCore.y - (p.y - 22);
        const len = Math.hypot(dx, dy) || 1;
        projsRef.current.push({
          x: p.x,
          y: p.y - 22,
          vx: (dx / len) * 16.5,
          vy: (dy / len) * 16.5,
          targetType: 'core',
          targetId: chosenCore.id,
          damage: dmg,
          isCrit,
          color: job.accentColor,
          life: 65,
        });
      }
    },
    [derived.attackPower, derived.critRate, job.accentColor]
  );

  const castSkill1 = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || finishedRef.current || !activeSkill1) return;
    if (cd1Ref.current > 0) return;
    if (mpRef.current < activeSkill1.mpCost) {
      setBossAnnouncement('MP 不足，按 2 喝蓝药或等待自然回蓝！');
      return;
    }
    const p = playerRef.current;
    const lv = rpg.skillLevels[activeSkill1.id] ?? 1;
    const dmg = Math.round(derived.attackPower * (1.85 + lv * 0.16));

    if (bossRef.current.stunFrames > 0) {
      mpRef.current -= activeSkill1.mpCost;
      setMp(mpRef.current);
      cd1Ref.current = activeSkill1.cooldownSec;
      setCd1(activeSkill1.cooldownSec);
      p.attackAnim = 1;
      audioEngine.playSkill();
      damageBoss(dmg * 1.25, true, 0);
      return;
    }
    // Target nearest core in hero's facing direction (fallback to nearest core overall)
    const inFront = coresRef.current
      .filter((c) => (c.x - p.x) * p.facing >= -28)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const chosenCore =
      inFront ??
      coresRef.current
        .slice()
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!chosenCore) return;

    mpRef.current -= activeSkill1.mpCost;
    setMp(mpRef.current);
    cd1Ref.current = activeSkill1.cooldownSec;
    setCd1(activeSkill1.cooldownSec);
    p.attackAnim = 1;
    p.facing = chosenCore.x >= p.x ? 1 : -1;
    audioEngine.playSkill();

    const dx = chosenCore.x - p.x;
    const dy = chosenCore.y - (p.y - 24);
    const len = Math.hypot(dx, dy) || 1;
    projsRef.current.push({
      x: p.x,
      y: p.y - 24,
      vx: (dx / len) * 18,
      vy: (dy / len) * 18,
      targetType: 'core',
      targetId: chosenCore.id,
      damage: dmg,
      isCrit: true,
      color: activeSkill1.color,
      life: 60,
    });
  }, [activeSkill1, damageBoss, derived.attackPower, rpg.skillLevels]);

  const castSkill2 = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || finishedRef.current || !activeSkill2) return;
    if (cd2Ref.current > 0) return;
    if (mpRef.current < activeSkill2.mpCost) {
      setBossAnnouncement('MP 不足，按 2 喝蓝药或等待自然回蓝！');
      return;
    }
    mpRef.current -= activeSkill2.mpCost;
    setMp(mpRef.current);
    cd2Ref.current = activeSkill2.cooldownSec;
    setCd2(activeSkill2.cooldownSec);
    audioEngine.playSkill();

    shieldRef.current = true;
    setShieldActive(true);
    playerRef.current.highlightTimer = 260;
    const heal = Math.round(derived.maxHp * 0.2);
    hpRef.current = Math.min(derived.maxHp, hpRef.current + heal);
    setHp(hpRef.current);
    if (currentWordRef.current) speakEnglish(currentWordRef.current.word, speechRate);
    if (bossRef.current.stunFrames > 0) {
      damageBoss(Math.round(derived.attackPower * 2.2), true, 0);
    } else {
      setBossAnnouncement(`「${activeSkill2.name}」激活！获得护盾 + 高亮正确词核！`);
    }
  }, [activeSkill2, damageBoss, derived.attackPower, derived.maxHp, speechRate]);

  const usePotion = useCallback(
    (key: 'hpPotion' | 'mpPotion' | 'shieldScroll') => {
      if (pausedRef.current || gameOverRef.current || finishedRef.current) return;
      if (consumablesRef.current[key] <= 0) {
        setBossAnnouncement('该补给已用完，可在角色中心冒险商店购买！');
        return;
      }
      if (key === 'hpPotion' && hpRef.current >= derived.maxHp) {
        setBossAnnouncement('生命值已满，无需使用红药水');
        return;
      }
      if (key === 'mpPotion' && mpRef.current >= derived.maxMp) {
        setBossAnnouncement('魔力值已满，无需使用蓝药水');
        return;
      }
      if (key === 'shieldScroll' && shieldRef.current) {
        setBossAnnouncement('圣盾已激活，无需重复使用');
        return;
      }
      consumablesRef.current[key] -= 1;
      onUseConsumable(key);
      if (key === 'hpPotion') {
        const heal = Math.round(derived.maxHp * 0.55);
        hpRef.current = Math.min(derived.maxHp, hpRef.current + heal);
        setHp(hpRef.current);
        audioEngine.playLoot();
        addDmg(playerRef.current.x, playerRef.current.y, `+${heal} HP`, '#1F8A5B', true);
      } else if (key === 'mpPotion') {
        const rec = Math.round(derived.maxMp * 0.6);
        mpRef.current = Math.min(derived.maxMp, mpRef.current + rec);
        setMp(mpRef.current);
        audioEngine.playLoot();
        addDmg(playerRef.current.x, playerRef.current.y, `+${rec} MP`, '#4A579E', true);
      } else {
        shieldRef.current = true;
        setShieldActive(true);
        audioEngine.playShieldBreak();
        setBossAnnouncement('枫叶护盾卷轴生效！可抵挡一次 Boss 伤害');
      }
    },
    [addDmg, derived.maxHp, derived.maxMp, onUseConsumable]
  );

  // Cooldown & MP regen
  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausedRef.current || gameOverRef.current || finishedRef.current) return;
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
        mpRef.current = Math.min(derived.maxMp, mpRef.current + Math.max(2, Math.round(1.5 + derived.int * 0.08)));
        setMp(mpRef.current);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [derived.int, derived.maxMp]);

  const openVoiceChant = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || finishedRef.current || !currentWordRef.current) {
      return;
    }
    keysRef.current.clear();
    touchRef.current = { left: false, right: false };
    setVoiceOpen(true);
  }, []);

  const handleVoiceChantResult = useCallback(
    (evalRes: PronunciationEvalResult) => {
      onPronunciationResult?.(evalRes);
      const power = PRONUNCIATION_POWER_TABLE[evalRes.grade];
      if (evalRes.grade === 'C') {
        setBossAnnouncement(
          `咏唱失谐（${evalRes.score} 分）：${evalRes.feedbackZh || '听听示范音再来一次！'}`
        );
        return;
      }

      const p = playerRef.current;
      p.attackAnim = 1;
      audioEngine.playSkill();

      const healHp = Math.round(derived.maxHp * power.healHpPct);
      if (healHp > 0) {
        hpRef.current = Math.min(derived.maxHp, hpRef.current + healHp);
        setHp(hpRef.current);
        addDmg(p.x - 16, p.y - 8, `+${healHp} HP`, '#1F8A5B', false);
      }
      const healMp = Math.round(derived.maxMp * power.healMpPct);
      if (healMp > 0) {
        mpRef.current = Math.min(derived.maxMp, mpRef.current + healMp);
        setMp(mpRef.current);
        addDmg(p.x + 16, p.y - 8, `+${healMp} MP`, '#4A579E', false);
      }
      if (power.grantShield && !shieldRef.current) {
        shieldRef.current = true;
        setShieldActive(true);
        audioEngine.playShieldBreak();
        addDmg(p.x, p.y - 34, '真言圣盾!', '#D98218', true);
      }

      bonusCoinsRef.current += power.bonusCoins;
      bonusExpRef.current += power.bonusExp;
      if (evalRes.grade === 'S') {
        bonusCubesRef.current += 1;
      }

      comboRef.current += 1;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      setCombo(comboRef.current);

      const spellDmg = Math.max(30, Math.round(derived.attackPower * power.damageMult));
      const wasStunned = bossRef.current.stunFrames > 0;
      damageBoss(spellDmg, power.guaranteedCrit, power.bossBreakBonus);

      if (!finishedRef.current && bossRef.current.stunFrames <= 0) {
        setBossAnnouncement(
          `${evalRes.grade} 级真言「${power.spellName}」（${evalRes.score} 分）命中 Boss！破防 +${power.bossBreakBonus}%`
        );
      }
      if (!wasStunned) {
        setWordIdx((i) => i + 1);
      }
    },
    [
      addDmg,
      damageBoss,
      derived.attackPower,
      derived.maxHp,
      derived.maxMp,
      onPronunciationResult,
    ]
  );

  // Keyboard listeners
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current || gameOverRef.current || finishedRef.current) return;
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if ((k === ' ' || k === 'w' || k === 'arrowup') && !keysRef.current.has(k)) triggerJump();
      if ((k === 'shift' || k === 'u') && !keysRef.current.has(k)) triggerMobility();
      if (k === 'j') fireBasic();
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
      touchRef.current = { left: false, right: false };
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [castSkill1, castSkill2, fireBasic, openVoiceChant, triggerJump, triggerMobility, usePotion]);

  /* ── 60fps World Boss Canvas Loop ───────────────────────────────────────── */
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
      const b = bossRef.current;

      if (!pausedRef.current && !gameOverRef.current && !finishedRef.current) {
        // Hero movement & platform physics
        const left = keysRef.current.has('a') || keysRef.current.has('arrowleft') || touchRef.current.left;
        const right = keysRef.current.has('d') || keysRef.current.has('arrowright') || touchRef.current.right;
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

        p.grounded = false;
        if (p.vy >= 0) {
          for (const plat of BOSS_PLATFORMS) {
            if (!plat.isGround && p.dropTimer > 0) continue;
            if (p.x >= plat.x + 6 && p.x <= plat.x + plat.w - 6 && prevY <= plat.y + 8 && p.y >= plat.y) {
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

        if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - 0.12);
        if (p.attackCd > 0) p.attackCd -= 1;
        if (p.invuln > 0) p.invuln -= 1;
        if (p.highlightTimer > 0) p.highlightTimer -= 1;
        if (b.hitFlash > 0) b.hitFlash -= 1;

        // Boss AI: stun countdown or telegraphed attack zones
        if (b.stunFrames > 0) {
          b.stunFrames -= 1;
          if (b.stunFrames % 30 === 0) setStunTimer(Math.ceil(b.stunFrames / 60));
          if (b.stunFrames === 0) {
            breakRef.current = 0;
            setBreakGauge(0);
            setStunTimer(0);
            setBossAnnouncement(`${boss.name} 恢复姿态，新一轮英语词核已展开！`);
          }
        } else {
          const hpPct = b.hp / boss.maxHp;
          const phaseIdx = hpPct > 0.66 ? 0 : hpPct > 0.33 ? 1 : 2;
          b.attackCooldown -= 1;
          if (b.attackCooldown <= 0) {
            b.attackCooldown = phaseIdx === 2 ? 135 : phaseIdx === 1 ? 160 : 185;
            const atkName = boss.attackNames[phaseIdx];
            setBossAnnouncement(`⚠ ${boss.name} 蓄力「${atkName}」！快跳离红色预警区！`);
            if (phaseIdx === 0) {
              dangersRef.current.push({
                id: Math.random(),
                kind: 'pillar',
                x: Math.max(60, Math.min(LOGICAL_W - 140, p.x - 45)),
                y: 80,
                w: 92,
                h: GROUND_Y - 80,
                timer: 82,
                triggered: false,
              });
            } else if (phaseIdx === 1) {
              dangersRef.current.push({
                id: Math.random(),
                kind: 'ground',
                x: 20,
                y: GROUND_Y - 46,
                w: LOGICAL_W - 40,
                h: 48,
                timer: 86,
                triggered: false,
              });
            } else {
              // Phase 3: double meteor pillars
              dangersRef.current.push(
                {
                  id: Math.random(),
                  kind: 'pillar',
                  x: Math.max(40, Math.min(LOGICAL_W - 140, p.x - 45)),
                  y: 80,
                  w: 88,
                  h: GROUND_Y - 80,
                  timer: 78,
                  triggered: false,
                },
                {
                  id: Math.random(),
                  kind: 'pillar',
                  x: Math.max(
                    40,
                    Math.min(LOGICAL_W - 128, p.x < LOGICAL_W / 2 ? p.x + 170 : p.x - 210)
                  ),
                  y: 80,
                  w: 88,
                  h: GROUND_Y - 80,
                  timer: 78,
                  triggered: false,
                }
              );
            }
          }
        }

        // Update danger zones
        const nextDangers: DangerZone[] = [];
        for (const dz of dangersRef.current) {
          dz.timer -= 1;
          if (dz.timer <= 14 && dz.timer > 0 && !dz.triggered) {
            const insideX = p.x >= dz.x && p.x <= dz.x + dz.w;
            const insideY = p.y >= dz.y && p.y - 32 <= dz.y + dz.h;
            if (insideX && insideY) {
              dz.triggered = true;
              hurtHero(
                Math.max(15, Math.round(derived.maxHp * 0.16)),
                `被 ${boss.name} 的预警技能命中！记得提前二段跳或上平台躲避`
              );
            }
          }
          if (dz.timer > 0) nextDangers.push(dz);
        }
        dangersRef.current = nextDangers;

        // Float Word Cores
        for (const c of coresRef.current) {
          c.y = c.baseY + Math.sin(now * 0.004 + c.phase) * 9;
        }

        // Update Projectiles
        const aliveProjs: Projectile[] = [];
        for (const pr of projsRef.current) {
          pr.life -= 1;
          if (pr.life <= 0) continue;
          if (pr.targetType === 'boss') {
            const dx = b.x - pr.x;
            const dy = b.y - pr.y;
            const len = Math.hypot(dx, dy) || 1;
            pr.vx = (dx / len) * 18;
            pr.vy = (dy / len) * 18;
            pr.x += pr.vx;
            pr.y += pr.vy;
            if (Math.hypot(pr.x - b.x, pr.y - b.y) < 55) {
              damageBossRef.current(pr.damage, pr.isCrit, 0);
              continue;
            }
          } else {
            const tc = coresRef.current.find((c) => c.id === pr.targetId);
            if (tc) {
              const dx = tc.x - pr.x;
              const dy = tc.y - pr.y;
              const len = Math.hypot(dx, dy) || 1;
              pr.vx = (dx / len) * 18;
              pr.vy = (dy / len) * 18;
            }
            pr.x += pr.vx;
            pr.y += pr.vy;
            if (tc && Math.hypot(pr.x - tc.x, pr.y - tc.y) < 34) {
              resolveCoreRef.current(tc, pr.damage, pr.isCrit);
              continue;
            }
          }
          aliveProjs.push(pr);
        }
        projsRef.current = aliveProjs;
      }

      /* ── Render Boss Arena ──────────────────────────────────────────────── */
      ctx.save();
      ctx.scale(dpr, dpr);

      // Dramatic twilight sky themed by continent
      const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      bg.addColorStop(0, '#E1EEF5');
      bg.addColorStop(0.55, continent.softBg);
      bg.addColorStop(1, '#E6EDE3');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Distant Boss Sanctuary arches
      ctx.strokeStyle = continent.islandEdge;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(140 + i * 220, GROUND_Y, 85, Math.PI, 0);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Platforms
      for (const plat of BOSS_PLATFORMS) {
        const h = plat.isGround ? LOGICAL_H - plat.y : 20;
        ctx.fillStyle = '#9C7C5D';
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y + 6, plat.w, h - 6, plat.isGround ? 0 : 9);
        ctx.fill();
        ctx.fillStyle = continent.arenaGrass;
        ctx.strokeStyle = '#2B4B3A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.w, 11, plat.isGround ? 0 : 7);
        ctx.fill();
        ctx.stroke();
      }

      // Danger Warning Zones (1.3s telegraph -> red impact flash!)
      for (const dz of dangersRef.current) {
        const erupting = dz.timer <= 14;
        ctx.fillStyle = erupting ? 'rgba(201, 74, 56, 0.55)' : 'rgba(201, 74, 56, 0.18)';
        ctx.strokeStyle = '#C94A38';
        ctx.lineWidth = erupting ? 3.5 : 2;
        ctx.setLineDash(erupting ? [] : [8, 6]);
        ctx.beginPath();
        ctx.roundRect(dz.x, dz.y, dz.w, dz.h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        if (!erupting) {
          ctx.fillStyle = '#9A2F20';
          ctx.font = '800 13px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠ 躲避', dz.x + dz.w / 2, dz.y + 24);
        }
      }

      // Giant World Boss Sprite
      const bossBob = b.stunFrames > 0 ? 34 : Math.sin(now * 0.004) * 11;
      const bx = b.x;
      const by = b.y + bossBob;
      ctx.save();
      ctx.fillStyle = b.hitFlash > 0 ? '#FFFFFF' : boss.primaryColor;
      ctx.strokeStyle = boss.accentColor;
      ctx.lineWidth = 3.5;

      // Boss Aura
      ctx.beginPath();
      ctx.arc(bx, by, 76, 0, Math.PI * 2);
      ctx.fillStyle = b.stunFrames > 0 ? 'rgba(244,197,66,0.22)' : 'rgba(29,46,37,0.08)';
      ctx.fill();

      // Core Boss silhouette
      ctx.fillStyle = b.hitFlash > 0 ? '#FFFFFF' : boss.primaryColor;
      if (boss.species === 'spore_king') {
        ctx.fillStyle = b.hitFlash > 0 ? '#FFFFFF' : boss.secondaryColor;
        ctx.beginPath();
        ctx.roundRect(bx - 42, by - 20, 84, 70, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = b.hitFlash > 0 ? '#FFFFFF' : boss.primaryColor;
        ctx.beginPath();
        ctx.arc(bx, by - 16, 68, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Crown
        ctx.fillStyle = '#F4C542';
        ctx.beginPath();
        ctx.moveTo(bx - 22, by - 82);
        ctx.lineTo(bx - 14, by - 102);
        ctx.lineTo(bx, by - 88);
        ctx.lineTo(bx + 14, by - 102);
        ctx.lineTo(bx + 22, by - 82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Majestic winged/crowned guardian boss
        ctx.beginPath();
        ctx.moveTo(bx - 52, by - 10);
        ctx.lineTo(bx - 96, by - 52);
        ctx.lineTo(bx - 76, by + 22);
        ctx.closePath();
        ctx.moveTo(bx + 52, by - 10);
        ctx.lineTo(bx + 96, by - 52);
        ctx.lineTo(bx + 76, by + 22);
        ctx.closePath();
        ctx.fillStyle = boss.secondaryColor;
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = b.hitFlash > 0 ? '#FFFFFF' : boss.primaryColor;
        ctx.beginPath();
        ctx.ellipse(bx, by, 58, 52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Boss fierce eyes (or dizzy X eyes when STUNNED!)
      ctx.fillStyle = '#1D2E25';
      if (b.stunFrames > 0) {
        ctx.font = '800 18px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('×   ×', bx, by + 8);
        ctx.fillStyle = '#D98218';
        ctx.fillText('STUNNED! 2× 伤害', bx, by - 88);
      } else {
        ctx.beginPath();
        ctx.arc(bx - 18, by + 2, 6, 0, Math.PI * 2);
        ctx.arc(bx + 18, by + 2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF5CC';
        ctx.beginPath();
        ctx.arc(bx - 16, by, 2.2, 0, Math.PI * 2);
        ctx.arc(bx + 20, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Orbiting English Word Cores (hidden during STUN so player spams Boss!)
      if (b.stunFrames <= 0) {
        for (const c of coresRef.current) {
          const highlighted = c.isTarget && p.highlightTimer > 0;
          ctx.save();
          ctx.fillStyle = highlighted ? '#FEF3C7' : '#FFFFFF';
          ctx.strokeStyle = highlighted ? '#D98218' : boss.accentColor;
          ctx.lineWidth = highlighted ? 3.5 : 2.5;
          const fontSize = c.word.word.length > 14 ? 13 : 16;
          ctx.font = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
          const w = Math.min(200, Math.max(96, ctx.measureText(c.word.word).width + 28));
          ctx.beginPath();
          ctx.roundRect(c.x - w / 2, c.y - 18, w, 36, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#1D2E25';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(c.word.word, c.x, c.y, w - 14);
          ctx.restore();
        }
      }

      // Draw Pet & Hero
      ctx.fillStyle = activePet.primaryColor;
      ctx.strokeStyle = activePet.accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x - p.facing * 42, p.y - 14 + Math.sin(now * 0.008) * 3, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      if (p.stealthTimer > 0) ctx.globalAlpha = 0.48;
      drawHeroOnCanvas(ctx, p.x, p.y, p.facing, appearance, {
        walkPhase: p.walkPhase,
        attackAnim: p.attackAnim,
        climbing: false,
        invuln: p.invuln > 0 && p.stealthTimer <= 0 && Math.floor(p.invuln / 5) % 2 === 0,
        shieldActive: shieldRef.current,
        isAirborne: !p.grounded,
      });
      ctx.restore();

      // Projectiles
      for (const pr of projsRef.current) {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pr.x - 3, pr.y - 3, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Damage numbers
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
    appearance,
    boss.accentColor,
    boss.attackNames,
    boss.maxHp,
    boss.name,
    boss.primaryColor,
    boss.secondaryColor,
    boss.species,
    continent.arenaGrass,
    continent.islandEdge,
    continent.softBg,
    derived.maxHp,
    derived.moveSpeed,
    hurtHero,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (pausedRef.current || gameOverRef.current || finishedRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) * LOGICAL_W) / rect.width;
    const my = ((e.clientY - rect.top) * LOGICAL_H) / rect.height;

    if (bossRef.current.stunFrames > 0) {
      fireBasic();
      return;
    }

    for (const c of coresRef.current) {
      if (Math.abs(mx - c.x) <= 95 && Math.abs(my - c.y) <= 28) {
        fireBasic(c);
        return;
      }
    }
    if (my < playerRef.current.y - 50) triggerJump();
  };

  const restart = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    keysRef.current.clear();
    touchRef.current = { left: false, right: false };
    bossRef.current.hp = boss.maxHp;
    bossRef.current.hitFlash = 0;
    bossRef.current.stunFrames = 0;
    bossRef.current.attackCooldown = 155;
    playerRef.current = {
      x: 160,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      jumpsLeft: 2,
      dropTimer: 0,
      walkPhase: 0,
      attackAnim: 0,
      attackCd: 0,
      invuln: 50,
      highlightTimer: 0,
      dashTimer: 0,
      glideTimer: 0,
      stealthTimer: 0,
    };
    hpRef.current = derived.maxHp;
    mpRef.current = derived.maxMp;
    bonusCoinsRef.current = 0;
    bonusExpRef.current = 0;
    bonusCubesRef.current = 0;
    setVoiceOpen(false);
    shieldRef.current = false;
    breakRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    wrongRef.current = 0;
    cd1Ref.current = 0;
    cd2Ref.current = 0;
    mobCdRef.current = 0;
    finishedRef.current = false;
    gameOverRef.current = false;
    dangersRef.current = [];
    projsRef.current = [];
    dmgNumsRef.current = [];
    setBossHp(boss.maxHp);
    setBreakGauge(0);
    setStunTimer(0);
    setHp(derived.maxHp);
    setMp(derived.maxMp);
    setShieldActive(false);
    setCd1(0);
    setCd2(0);
    setMobCd(0);
    setCombo(0);
    setWrongCount(0);
    setGameOver(false);
    setBossAnnouncement(boss.introQuote);
    if (currentWordRef.current) {
      coresRef.current = spawnCores(
        currentWordRef.current,
        buildCoreOptions(currentWordRef.current, optionPool)
      );
    }
  };

  const hpPct = Math.round((bossHp / boss.maxHp) * 100);
  const phaseNum = hpPct > 66 ? 1 : hpPct > 33 ? 2 : 3;
  const barColor = phaseNum === 1 ? '#1F8A5B' : phaseNum === 2 ? '#D98218' : '#C94A38';

  if (!currentWord) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#D7E2D6] bg-white p-8">
          <h2 className="font-display text-xl font-bold text-[#1D2E25]">词核词库加载中</h2>
          <p className="mt-2 text-sm text-[#586B60]">当前岛屿暂未加载词汇，请返回地图重试。</p>
          <button
            type="button"
            onClick={onExit}
            className="mt-5 rounded-xl bg-[#D98218] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#BD6E10]"
          >
            返回世界地图
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1060px] px-4 py-4 sm:px-6">
      {/* Boss Multi-Phase Top HUD */}
      <div className="mb-3 rounded-xl border border-[#D7E2D6] bg-white px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1 rounded-lg border border-[#D7E2D6] px-2.5 py-1.5 text-xs font-medium text-[#1D2E25] hover:bg-[#F3F7F2] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>撤退</span>
            </button>
            <div>
              <p className="text-xs font-medium text-[#9A6512]">
                世界 Boss 远征 · {continent.name} · 阶段 {phaseNum}/3
              </p>
              <h2 className="font-display text-base font-bold text-[#1D2E25]">
                {boss.name}（{boss.title}）
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
            <span className="flex items-center gap-1 text-[#9A2F20]">
              <Heart className="h-3.5 w-3.5 fill-[#C94A38] text-[#C94A38]" />
              HP {hp}/{derived.maxHp}
            </span>
            <span className="flex items-center gap-1 text-[#3B4894]">
              <Zap className="h-3.5 w-3.5 fill-[#4A579E] text-[#4A579E]" />
              MP {mp}/{derived.maxMp}
            </span>
            <span className="text-[#586B60]">连击 ×{combo}</span>
          </div>
        </div>

        {/* Boss HP & Stagger Break Bars */}
        <div className="mt-3 grid gap-2 sm:grid-cols-[2fr_1fr]">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold tabular-nums">
              <span style={{ color: barColor }}>Boss 生命值（第 {phaseNum} 阶段）</span>
              <span className="text-[#1D2E25]">
                {bossHp} / {boss.maxHp} ({hpPct}%)
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-[#E8EFE7]">
              <div
                className="h-full transition-all duration-200"
                style={{ width: `${hpPct}%`, backgroundColor: barColor }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold tabular-nums">
              <span className="text-[#9A6512]">
                {stunTimer > 0 ? `破防眩晕中 ${stunTimer}s` : '弱点破防槽'}
              </span>
              <span className="text-[#1D2E25]">{breakGauge}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-[#F5EBCE]">
              <div
                className="h-full bg-[#D98218] transition-all duration-200"
                style={{ width: `${breakGauge}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Target English Core Prompt */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] px-5 py-3">
        <div>
          <span className="text-xs font-medium text-[#8F6412]">
            {stunTimer > 0
              ? 'Boss 倒地眩晕！立即连按 J / K / L 或点击画面倾泻双倍伤害！'
              : '击破对应下列中文释义的「弱点词核」累积破防槽'}
          </span>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-xl font-bold text-[#1D2E25] sm:text-2xl">
              {stunTimer > 0 ? '破防输出时刻！' : currentWord.meaning}
            </span>
            {stunTimer <= 0 && currentWord.pos && (
              <span className="text-xs font-medium text-[#586B60]">{currentWord.pos}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => speakEnglish(currentWord.word, speechRate)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D9A13B] bg-white px-3.5 py-2 text-xs font-semibold text-[#8F6412] hover:bg-[#FFF5DC] whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-4 w-4" />
            <span>听弱点词发音</span>
          </button>

          <button
            type="button"
            onClick={openVoiceChant}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D98218] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#BD6E10] whitespace-nowrap shrink-0"
          >
            <Mic className="h-4 w-4" />
            <span>AI 真言破盾 [V]</span>
          </button>
        </div>
      </div>

      {/* Boss Raid Canvas */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#B9CBB7] bg-[#E1EEF5] shadow-sm">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block aspect-[920/500] w-full cursor-crosshair select-none touch-none"
        />

        <div className="absolute bottom-3 left-1/2 max-w-[calc(100%-24px)] -translate-x-1/2 rounded-xl border border-[#D7E2D6] bg-white/95 px-4 py-1.5 text-center text-xs font-semibold text-[#1D2E25] shadow-xs">
          {bossAnnouncement}
        </div>

        {gameOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1D2E25]/55 p-4">
            <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-[#D7E2D6] bg-white p-6 text-center shadow-lg">
              <h3 className="font-display text-2xl font-bold text-[#1D2E25]">远征暂时受挫</h3>
              <p className="mt-2 text-sm text-[#586B60] tabular-nums">
                Boss 剩余 {hpPct}% 血量（本轮答错 {wrongCount} 次）。可去角色中心强化星力或备好红莓药水再战！
              </p>
              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  onClick={onExit}
                  className="flex-1 rounded-xl border border-[#D7E2D6] px-4 py-2.5 text-sm font-medium text-[#1D2E25] hover:bg-[#F3F7F2]"
                >
                  返回地图
                </button>
                <button
                  type="button"
                  onClick={restart}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D98218] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#BD6E10]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>再次远征</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Skill & Potion Action Dock */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D7E2D6] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fireBasic()}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#176F48] whitespace-nowrap shrink-0"
          >
            <Swords className="h-4 w-4" />
            <span>攻击 [J]</span>
          </button>
          {activeSkill1 && (
            <button
              type="button"
              disabled={cd1 > 0 || mp < activeSkill1.mpCost}
              onClick={castSkill1}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-3.5 py-2 text-xs font-semibold text-[#1D2E25] disabled:opacity-50 whitespace-nowrap shrink-0 tabular-nums"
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
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-3.5 py-2 text-xs font-semibold text-[#1D2E25] disabled:opacity-50 whitespace-nowrap shrink-0 tabular-nums"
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
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-[#F8FAF7] px-3.5 py-2 text-xs font-semibold text-[#1D2E25] disabled:opacity-50 whitespace-nowrap shrink-0 tabular-nums"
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
            <span>真言破盾 [V]</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <button
            type="button"
            disabled={rpg.consumables.hpPotion <= 0}
            onClick={() => usePotion('hpPotion')}
            className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#F0C8C2] bg-[#FCEAE7] px-3 py-2 text-xs font-semibold text-[#9A2F20] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>红药 [1] ×{rpg.consumables.hpPotion}</span>
          </button>
          <button
            type="button"
            disabled={rpg.consumables.mpPotion <= 0}
            onClick={() => usePotion('mpPotion')}
            className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C6CEEB] bg-[#EEF0FB] px-3 py-2 text-xs font-semibold text-[#3B4894] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>蓝药 [2] ×{rpg.consumables.mpPotion}</span>
          </button>
          <button
            type="button"
            disabled={rpg.consumables.shieldScroll <= 0 || shieldActive}
            onClick={() => usePotion('shieldScroll')}
            className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#E6C58E] bg-[#FDF6E7] px-3 py-2 text-xs font-semibold text-[#9A6512] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Shield className="h-3.5 w-3.5" />
            <span>护盾 [3] ×{rpg.consumables.shieldScroll}</span>
          </button>

          <div className="flex items-center gap-1 md:hidden">
            <button
              type="button"
              aria-label="左"
              onPointerDown={() => (touchRef.current.left = true)}
              onPointerUp={() => (touchRef.current.left = false)}
              onPointerLeave={() => (touchRef.current.left = false)}
              onPointerCancel={() => (touchRef.current.left = false)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D7E2D6] bg-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="右"
              onPointerDown={() => (touchRef.current.right = true)}
              onPointerUp={() => (touchRef.current.right = false)}
              onPointerLeave={() => (touchRef.current.right = false)}
              onPointerCancel={() => (touchRef.current.right = false)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D7E2D6] bg-white"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="跳跃"
              onPointerDown={triggerJump}
              className="flex h-11 items-center justify-center rounded-xl bg-[#D98218] px-3 text-xs font-bold text-white"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <VoiceChantModal
        open={voiceOpen}
        context="boss"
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
