import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  KeyRound,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  Wind,
} from 'lucide-react';
import type {
  CompanionPet,
  ContinentTheme,
  DerivedStats,
  LootDropSummary,
  RpgState,
  VocabEntry,
} from '../types';
import { CLASS_MOBILITY, JOBS } from '../data/rpgData';
import { audioEngine, speakEnglish } from '../utils/audio';
import { isMeaningConflicting } from '../utils/repoParser';
import { drawHeroOnCanvas, resolveHeroAppearance } from './HeroPaperDoll';

interface JumpQuestViewProps {
  continent: ContinentTheme;
  wordPool: VocabEntry[];
  allPool: VocabEntry[];
  activePet: CompanionPet;
  rpg: RpgState;
  derived: DerivedStats;
  speechRate: number;
  paused?: boolean;
  onWrong: (word: VocabEntry) => void;
  onComplete: (result: {
    starsEarned: number;
    coinsEarned: number;
    expEarned: number;
    wrongCount: number;
    loot: LootDropSummary;
  }) => void;
  onExit: () => void;
}

interface TowerPlatform {
  id: string;
  x: number;
  y: number;
  w: number;
  isGround?: boolean;
  moveMinX?: number;
  moveMaxX?: number;
  moveSpeed?: number;
  baseX: number;
}

interface BounceSpring {
  x: number;
  y: number;
  bounceAnim: number;
}

interface TowerHazard {
  id: number;
  x: number;
  y: number;
  vx: number;
  minX: number;
  maxX: number;
  r: number;
}

interface TreasureChest {
  id: number;
  floorLabel: string;
  x: number;
  y: number;
  isSummit: boolean;
  opened: boolean;
}

interface ChestQuizState {
  chest: TreasureChest;
  target: VocabEntry;
  options: VocabEntry[];
}

const VIEW_W = 920;
const VIEW_H = 500;
const TOWER_H = 1140;
const GROUND_Y = TOWER_H - 56; // 1084

const INITIAL_PLATFORMS: TowerPlatform[] = [
  { id: 'g', x: 0, baseX: 0, y: GROUND_Y, w: VIEW_W, isGround: true },
  // Floor 1 climb
  { id: 'p1', x: 110, baseX: 110, y: 978, w: 200 },
  { id: 'p2', x: 420, baseX: 420, y: 902, w: 195, moveMinX: 350, moveMaxX: 560, moveSpeed: 1.1 },
  { id: 'p3', x: 650, baseX: 650, y: 812, w: 210 },
  // Floor 2 climb
  { id: 'p4', x: 355, baseX: 355, y: 718, w: 205 },
  { id: 'p5', x: 85, baseX: 85, y: 632, w: 225 },
  { id: 'p6', x: 375, baseX: 375, y: 540, w: 180, moveMinX: 310, moveMaxX: 525, moveSpeed: 1.35 },
  // Floor 3 climb
  { id: 'p7', x: 640, baseX: 640, y: 446, w: 210 },
  { id: 'p8', x: 320, baseX: 320, y: 352, w: 195, moveMinX: 220, moveMaxX: 470, moveSpeed: 1.4 },
  { id: 'p9', x: 95, baseX: 95, y: 258, w: 200 },
  // Summit sanctuary
  { id: 'summit', x: 355, baseX: 355, y: 170, w: 260 },
];

const INITIAL_SPRINGS: BounceSpring[] = [
  { x: 755, y: 812, bounceAnim: 0 },
  { x: 145, y: 632, bounceAnim: 0 },
  { x: 160, y: 258, bounceAnim: 0 },
];

const INITIAL_HAZARDS: TowerHazard[] = [
  { id: 1, x: 460, y: 696, vx: 1.6, minX: 370, maxX: 545, r: 13 },
  { id: 2, x: 710, y: 424, vx: -1.8, minX: 655, maxX: 835, r: 13 },
];

const INITIAL_CHESTS: TreasureChest[] = [
  { id: 1, floorLabel: '一层宝箱', x: 790, y: 812, isSummit: false, opened: false },
  { id: 2, floorLabel: '二层宝箱', x: 245, y: 632, isSummit: false, opened: false },
  { id: 3, floorLabel: '云端巅峰宝箱', x: 485, y: 170, isSummit: true, opened: false },
];

interface SkyNote {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

const INITIAL_SKY_NOTES: SkyNote[] = [
  { id: 1, x: 210, y: 928, collected: false },
  { id: 2, x: 455, y: 852, collected: false },
  { id: 3, x: 695, y: 760, collected: false },
  { id: 4, x: 520, y: 662, collected: false },
  { id: 5, x: 205, y: 572, collected: false },
  { id: 6, x: 455, y: 488, collected: false },
  { id: 7, x: 720, y: 392, collected: false },
  { id: 8, x: 410, y: 298, collected: false },
  { id: 9, x: 220, y: 206, collected: false },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizOptions(target: VocabEntry, pool: VocabEntry[]): VocabEntry[] {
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

export function JumpQuestView({
  continent,
  wordPool,
  allPool,
  activePet,
  rpg,
  derived,
  speechRate,
  paused = false,
  onWrong,
  onComplete,
  onExit,
}: JumpQuestViewProps) {
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  const mobility = CLASS_MOBILITY[job.branch];
  const appearance = useMemo(() => resolveHeroAppearance(rpg), [rpg]);

  const quizWords = useMemo(
    () => shuffle(wordPool.length >= 4 ? wordPool : allPool),
    [allPool, wordPool]
  );
  const optionPool = useMemo(() => (allPool.length >= 4 ? allPool : quizWords), [allPool, quizWords]);

  const [chestsOpened, setChestsOpened] = useState(0);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [expEarned, setExpEarned] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [mobCd, setMobCd] = useState(0);
  const [altitudePct, setAltitudePct] = useState(0);
  const [quizModal, setQuizModal] = useState<ChestQuizState | null>(null);
  const [quizHint, setQuizHint] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState('踏上弹跳蘑菇、巧用 Shift 职业位移，登顶开启云端英语宝箱！');
  const [noteCombo, setNoteCombo] = useState(0);
  const [notesCollected, setNotesCollected] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completeTimerRef = useRef<number | null>(null);
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
        completeTimerRef.current = null;
      }
    };
  }, []);
  const touchRef = useRef({ left: false, right: false });
  const platformsRef = useRef<TowerPlatform[]>(INITIAL_PLATFORMS.map((p) => ({ ...p })));
  const springsRef = useRef<BounceSpring[]>(INITIAL_SPRINGS.map((s) => ({ ...s })));
  const hazardsRef = useRef<TowerHazard[]>(INITIAL_HAZARDS.map((h) => ({ ...h })));
  const chestsRef = useRef<TreasureChest[]>(INITIAL_CHESTS.map((c) => ({ ...c })));
  const notesRef = useRef<SkyNote[]>(INITIAL_SKY_NOTES.map((n) => ({ ...n })));
  const noteComboRef = useRef(0);
  const notesCollectedRef = useRef(0);
  const particlesRef = useRef<
    Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string; r: number }>
  >([]);

  const playerRef = useRef({
    x: 130,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    grounded: true,
    jumpsLeft: 2,
    walkPhase: 0,
    invuln: 30,
    dashTimer: 0,
    glideTimer: 0,
    stealthTimer: 0,
    checkpointX: 130,
    checkpointY: GROUND_Y,
  });
  const camYRef = useRef(TOWER_H - VIEW_H);
  const mobCdRef = useRef(0);
  const coinsRef = useRef(0);
  const expRef = useRef(0);
  const wrongRef = useRef(0);
  const cubesRef = useRef(0);
  const scrollsRef = useRef(0);
  const quizCursorRef = useRef(0);
  const pausedRef = useRef(paused);
  const modalOpenRef = useRef(false);
  const completedRef = useRef(false);
  const lastAltPctRef = useRef(0);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      keysRef.current.clear();
      touchRef.current = { left: false, right: false };
    }
  }, [paused]);

  useEffect(() => {
    modalOpenRef.current = Boolean(quizModal);
    if (quizModal) {
      keysRef.current.clear();
      touchRef.current = { left: false, right: false };
    }
  }, [quizModal]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.5 + Math.random() * 3.4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.2,
        life: 1,
        color,
        r: 2.8 + Math.random() * 3,
      });
    }
  }, []);

  const openChestQuiz = useCallback(
    (chest: TreasureChest) => {
      if (chest.opened || modalOpenRef.current || completedRef.current) return;
      const word = quizWords[quizCursorRef.current % Math.max(1, quizWords.length)];
      quizCursorRef.current += 1;
      if (!word) return;
      audioEngine.playClick();
      speakEnglish(word.word, speechRate);
      setQuizHint(null);
      setQuizModal({
        chest,
        target: word,
        options: buildQuizOptions(word, optionPool),
      });
    },
    [optionPool, quizWords, speechRate]
  );

  const handleQuizPick = (picked: VocabEntry) => {
    if (!quizModal) return;
    const { chest, target } = quizModal;
    if (picked.word.toLowerCase() === target.word.toLowerCase()) {
      chest.opened = true;
      audioEngine.playLoot();
      spawnBurst(chest.x, chest.y - 20, '#F4C542', 22);

      const coinGain = Math.round((chest.isSummit ? 95 : 42) * derived.coinMultiplier);
      const expGain = Math.round((chest.isSummit ? 130 : 52) * derived.expMultiplier);
      coinsRef.current += coinGain;
      expRef.current += expGain;
      scrollsRef.current += chest.isSummit ? 2 : 1;
      cubesRef.current += chest.isSummit ? 2 : 1;

      setCoinsEarned(coinsRef.current);
      setExpEarned(expRef.current);
      setChestsOpened((c) => c + 1);
      // Save checkpoint on this floor!
      playerRef.current.checkpointX = chest.x;
      playerRef.current.checkpointY = chest.y;
      setQuizModal(null);

      if (chest.isSummit) {
        completedRef.current = true;
        audioEngine.playVictory();
        setBannerMsg('登顶云端宝箱塔！正在结算奇幻魔方与星力奖励…');
        const stars = wrongRef.current === 0 ? 3 : wrongRef.current <= 2 ? 2 : 1;
        completeTimerRef.current = window.setTimeout(() => {
          completeTimerRef.current = null;
          onComplete({
            starsEarned: stars,
            coinsEarned: coinsRef.current,
            expEarned: expRef.current,
            wrongCount: wrongRef.current,
            loot: {
              equipmentTemplates: [],
              hpPotions: 1,
              mpPotions: 1,
              starScrolls: scrollsRef.current,
              expCharms: 0,
              potentialCubes: cubesRef.current,
              monsterCards: [{ monsterId: 'mimic_chest', count: 1 }],
              materials: { moonDew: 1 },
            },
          });
        }, 550);
      } else {
        setBannerMsg(`${chest.floorLabel}开启成功！获得 +${coinGain} 枫币 · +1 潜能魔方 · 已存档安全检查点！`);
      }
    } else {
      wrongRef.current += 1;
      setWrongCount(wrongRef.current);
      onWrong(target);
      audioEngine.playWrong();
      speakEnglish(target.word, speechRate);
      setQuizHint(`再听一次读音提示：「${target.meaning}」是哪个英文词？（已记入错题本）`);
    }
  };

  const triggerJump = useCallback(() => {
    if (pausedRef.current || modalOpenRef.current || completedRef.current) return;
    const p = playerRef.current;
    if (p.jumpsLeft > 0) {
      const isDouble = !p.grounded && p.jumpsLeft === 1;
      p.vy = -(derived.jumpPower + 0.6) * (isDouble ? 0.96 : 1);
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
    if (pausedRef.current || modalOpenRef.current || completedRef.current) return;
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
      spawnBurst(p.x, p.y - 20, '#5B6DC4', 14);
      if (up && !left && !right) {
        p.y = Math.max(95, p.y - 125);
        p.vy = -3;
        p.grounded = false;
      } else {
        p.x = Math.max(36, Math.min(VIEW_W - 36, p.x + dir * 145));
      }
      spawnBurst(p.x, p.y - 20, '#C9D6FF', 14);
      setBannerMsg('瞬间移动！');
    } else if (job.branch === 'archer') {
      p.vy = -(derived.jumpPower + 1.8);
      p.vx = dir * 6;
      p.grounded = false;
      p.jumpsLeft = 1;
      p.glideTimer = 110;
      spawnBurst(p.x, p.y - 8, '#2F9E66', 14);
      setBannerMsg('疾风滞空跳！滑翔腾空');
    } else if (job.branch === 'thief') {
      p.vx = dir * 10.5;
      p.dashTimer = 14;
      p.stealthTimer = 150;
      spawnBurst(p.x, p.y - 18, '#8B4A9E', 14);
      setBannerMsg('隐身闪步！可无伤穿越滚石机关');
    } else if (job.branch === 'warrior') {
      p.vx = dir * 10.5;
      p.dashTimer = 15;
      p.invuln = 55;
      spawnBurst(p.x, p.y - 18, '#C94A38', 14);
      setBannerMsg('裂地冲锋！霸体免疫滚石击退');
    } else {
      p.vx = dir * 9;
      p.dashTimer = 12;
      p.invuln = 35;
      spawnBurst(p.x, p.y - 16, '#1F8A5B', 12);
      setBannerMsg('轻风翻滚！');
    }
  }, [derived.jumpPower, job.branch, mobility.cooldownSec, spawnBurst]);

  // Cooldown timer
  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausedRef.current || modalOpenRef.current || completedRef.current) return;
      if (mobCdRef.current > 0) {
        mobCdRef.current = Math.max(0, Number((mobCdRef.current - 0.2).toFixed(1)));
        setMobCd(mobCdRef.current);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current || modalOpenRef.current || completedRef.current) return;
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if ((k === ' ' || k === 'w' || k === 'arrowup') && !keysRef.current.has(k)) triggerJump();
      if ((k === 'shift' || k === 'u') && !keysRef.current.has(k)) triggerMobility();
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
  }, [triggerJump, triggerMobility]);

  // 60fps Vertical Tower Platformer Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = VIEW_W * dpr;
    canvas.height = VIEW_H * dpr;

    let rafId = 0;
    const loop = () => {
      const now = Date.now();
      const p = playerRef.current;

      if (!pausedRef.current && !modalOpenRef.current && !completedRef.current) {
        // Update moving platforms
        for (const plat of platformsRef.current) {
          if (plat.moveSpeed && plat.moveMinX !== undefined && plat.moveMaxX !== undefined) {
            const oldX = plat.x;
            plat.x += plat.moveSpeed;
            if (plat.x <= plat.moveMinX || plat.x >= plat.moveMaxX) {
              plat.x = Math.max(plat.moveMinX, Math.min(plat.moveMaxX, plat.x));
              plat.moveSpeed *= -1;
            }
            const dx = plat.x - oldX;
            if (p.grounded && Math.abs(p.y - plat.y) < 3 && p.x >= plat.x && p.x <= plat.x + plat.w) {
              p.x = Math.max(28, Math.min(VIEW_W - 28, p.x + dx));
            }
          }
        }

        // Hero movement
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
            p.vx = move * (derived.moveSpeed + 0.25);
            p.walkPhase += 0.24;
          } else {
            p.vx *= 0.72;
          }
        }

        const prevY = p.y;
        p.x = Math.max(28, Math.min(VIEW_W - 28, p.x + p.vx));
        const grav = p.glideTimer > 0 && p.vy > 0 ? 0.18 : 0.54;
        p.vy = Math.min(p.glideTimer > 0 ? 3.2 : 13.5, p.vy + grav);
        p.y += p.vy;

        if (p.invuln > 0) p.invuln -= 1;
        if (p.glideTimer > 0) p.glideTimer -= 1;
        if (p.stealthTimer > 0) p.stealthTimer -= 1;

        p.grounded = false;
        if (p.vy >= 0) {
          for (const plat of platformsRef.current) {
            if (
              p.x >= plat.x + 4 &&
              p.x <= plat.x + plat.w - 4 &&
              prevY <= plat.y + 10 &&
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

        // Bouncing Mushroom Springs!
        for (const sp of springsRef.current) {
          if (sp.bounceAnim > 0) sp.bounceAnim -= 1;
          if (Math.abs(p.x - sp.x) < 28 && Math.abs(p.y - sp.y) < 18 && p.vy >= -1) {
            p.vy = -17.2;
            p.grounded = false;
            p.jumpsLeft = 1;
            sp.bounceAnim = 18;
            audioEngine.playSpring();
            spawnBurst(sp.x, sp.y - 12, '#6FE0A0', 14);
          }
        }

        // Rolling stone hazards (gentle knockback, never frustrating instant death)
        for (const hz of hazardsRef.current) {
          hz.x += hz.vx;
          if (hz.x <= hz.minX || hz.x >= hz.maxX) {
            hz.x = Math.max(hz.minX, Math.min(hz.maxX, hz.x));
            hz.vx *= -1;
          }
          if (
            p.invuln <= 0 &&
            p.stealthTimer <= 0 &&
            Math.hypot(p.x - hz.x, p.y - 18 - hz.y) < hz.r + 16
          ) {
            p.invuln = 65;
            p.vy = -7.5;
            p.vx = (p.x < hz.x ? -1 : 1) * 7.5;
            audioEngine.playWrong();
            setBannerMsg('被滚石轻轻弹开了！试试跳过去或按 Shift 职业位移穿越！');
          }
        }

        // Sky musical note combo collectibles along jump arcs!
        for (const note of notesRef.current) {
          if (!note.collected && Math.hypot(p.x - note.x, p.y - 22 - note.y) < 36) {
            note.collected = true;
            noteComboRef.current += 1;
            notesCollectedRef.current += 1;
            coinsRef.current += 5;
            setNoteCombo(noteComboRef.current);
            setNotesCollected(notesCollectedRef.current);
            setCoinsEarned(coinsRef.current);
            audioEngine.playComboHit(noteComboRef.current);
            spawnBurst(note.x, note.y, '#F7C948', 12);
            setBannerMsg(
              `♪ 空中音符连击 ×${noteComboRef.current}！额外 +5 枫币（${notesCollectedRef.current}/${INITIAL_SKY_NOTES.length}）`
            );
          }
        }

        // Check treasure chest collisions
        for (const chest of chestsRef.current) {
          if (!chest.opened && Math.abs(p.x - chest.x) < 34 && Math.abs(p.y - chest.y) < 34) {
            openChestQuiz(chest);
            break;
          }
        }

        // Vertical camera smoothly follows hero
        const desiredCamY = Math.max(0, Math.min(TOWER_H - VIEW_H, p.y - VIEW_H * 0.56));
        camYRef.current += (desiredCamY - camYRef.current) * 0.12;
        const pct = Math.max(0, Math.min(100, Math.round(((GROUND_Y - p.y) / (GROUND_Y - 170)) * 100)));
        if (pct !== lastAltPctRef.current) {
          lastAltPctRef.current = pct;
          setAltitudePct(pct);
        }
      }

      // Particles update
      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.08;
        pt.life -= 0.032;
        return pt.life > 0;
      });

      /* ── Render Vertical Sky Tower ─────────────────────────────────────── */
      ctx.save();
      ctx.scale(dpr, dpr);
      const camY = camYRef.current;

      // Sky gradient shifts brighter as you climb toward summit
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#B8DCF2');
      sky.addColorStop(0.55, continent.softBg);
      sky.addColorStop(1, '#E5F0E3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Parallax drifting clouds
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 7; i++) {
        const cx = ((i * 195 + now * 0.01) % (VIEW_W + 160)) - 80;
        const cy = ((i * 170 - camY * 0.35) % (VIEW_H + 120) + (VIEW_H + 120)) % (VIEW_H + 120) - 40;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 46, 15, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 22, cy - 8, 28, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(0, -camY);

      // Decorative Tower Side Pillars
      ctx.fillStyle = 'rgba(130, 108, 84, 0.14)';
      ctx.fillRect(16, 80, 26, TOWER_H);
      ctx.fillRect(VIEW_W - 42, 80, 26, TOWER_H);

      // Platforms
      for (const plat of platformsRef.current) {
        const h = plat.isGround ? 70 : 20;
        ctx.fillStyle = plat.moveSpeed ? '#5A84A8' : '#A97E56';
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y + 6, plat.w, h - 6, plat.isGround ? 0 : 9);
        ctx.fill();
        ctx.fillStyle = plat.id === 'summit' ? '#F4C542' : plat.moveSpeed ? '#7EC2E8' : continent.arenaGrass;
        ctx.strokeStyle = '#2B4A38';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.w, 12, plat.isGround ? 0 : 7);
        ctx.fill();
        ctx.stroke();
      }

      // Bouncing Mushroom Springs
      for (const sp of springsRef.current) {
        const stretch = sp.bounceAnim > 0 ? Math.sin(sp.bounceAnim * 0.5) * 6 : 0;
        ctx.fillStyle = '#FCE8C5';
        ctx.strokeStyle = '#243028';
        ctx.lineWidth = 2;
        ctx.fillRect(sp.x - 8, sp.y - 14 - stretch, 16, 14 + stretch);
        ctx.strokeRect(sp.x - 8, sp.y - 14 - stretch, 16, 14 + stretch);
        ctx.fillStyle = '#38B87C';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y - 16 - stretch, 24, 10, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▲ 弹跳', sp.x, sp.y - 26 - stretch);
      }

      // Rolling Stone Hazards
      for (const hz of hazardsRef.current) {
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.rotate(now * 0.008 * Math.sign(hz.vx));
        ctx.fillStyle = '#8C4D46';
        ctx.strokeStyle = '#3D1E1B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, hz.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F5C453';
        ctx.beginPath();
        ctx.arc(4, -3, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Treasure Chests
      for (const chest of chestsRef.current) {
        const glow = !chest.opened ? Math.sin(now * 0.007) * 4 : 0;
        if (!chest.opened) {
          ctx.fillStyle = chest.isSummit ? 'rgba(244, 197, 66, 0.32)' : 'rgba(92, 198, 255, 0.25)';
          ctx.beginPath();
          ctx.arc(chest.x, chest.y - 18, 30 + glow, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = chest.opened ? '#9EA89F' : chest.isSummit ? '#E5A82E' : '#C97B2E';
        ctx.strokeStyle = '#3D260F';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(chest.x - 20, chest.y - 28, 40, 28, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF5CC';
        ctx.fillRect(chest.x - 20, chest.y - 17, 40, 4);
        ctx.fillRect(chest.x - 4, chest.y - 20, 8, 10);

        ctx.fillStyle = chest.opened ? '#586B60' : '#1E2A22';
        ctx.font = '800 11px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(chest.opened ? '已开启 ✓' : chest.floorLabel, chest.x, chest.y - 36);
      }

      // Collectible Floating Golden Musical Notes
      for (const note of notesRef.current) {
        if (note.collected) continue;
        const bob = Math.sin(now * 0.006 + note.id * 1.1) * 5;
        ctx.save();
        ctx.translate(note.x, note.y + bob);
        ctx.fillStyle = 'rgba(247, 201, 72, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F5B82E';
        ctx.strokeStyle = '#7A4C06';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFDF0';
        ctx.font = '800 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♪', 0, 1);
        ctx.restore();
      }

      // Pet & Hero
      ctx.fillStyle = activePet.primaryColor;
      ctx.strokeStyle = '#243028';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x - p.facing * 36, p.y - 14 + Math.sin(now * 0.008) * 3, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      if (p.stealthTimer > 0) ctx.globalAlpha = 0.48;
      drawHeroOnCanvas(ctx, p.x, p.y, p.facing, appearance, {
        walkPhase: p.walkPhase,
        attackAnim: 0,
        climbing: false,
        invuln: p.invuln > 0 && p.stealthTimer <= 0 && Math.floor(p.invuln / 5) % 2 === 0,
        shieldActive: false,
        isAirborne: !p.grounded,
      });
      ctx.restore();

      // Particles
      for (const pt of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore(); // end vertical camera transform
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [activePet.primaryColor, appearance, continent.arenaGrass, continent.softBg, derived.moveSpeed, openChestQuiz, spawnBurst]);

  const respawnCheckpoint = () => {
    const p = playerRef.current;
    p.x = p.checkpointX;
    p.y = p.checkpointY;
    p.vx = 0;
    p.vy = 0;
    p.grounded = true;
    p.jumpsLeft = 2;
    p.invuln = 60;
    audioEngine.playPortal();
    setBannerMsg('已返回最近开启宝箱的安全检查点！');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 py-4">
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE5D5] bg-[#FFFDF8] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-white px-3 py-1.5 text-sm font-bold text-[#2F4639] hover:bg-[#F3F7EE]"
          >
            <ArrowLeft className="h-4 w-4" />
            返回城镇
          </button>
          <div>
            <div className="flex items-center gap-2 text-base font-extrabold text-[#1E2A22]">
              <Trophy className="h-4 w-4 text-[#D98218]" />
              {continent.name} · 忍耐跳跳乐塔
            </div>
            <div className="tabular-nums text-xs font-medium text-[#5A6D61]">
              登高进度 {altitudePct}% · 已开宝箱 {chestsOpened}/3 · 奖励含奇幻潜能魔方与星力卷轴
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 tabular-nums text-xs font-extrabold text-[#3B4E42]">
          {notesCollected > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF4D6] px-2.5 py-1 text-[#A66308]">
              ♪ 音符连击 ×{noteCombo}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[#B87614]">
            <Coins className="h-3.5 w-3.5" />+{coinsEarned}
          </span>
          <span className="text-[#1F8A5B]">+{expEarned} EXP</span>
          <button
            type="button"
            onClick={respawnCheckpoint}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#DCE5D5] bg-white px-2.5 py-1 text-xs font-bold text-[#2F4639] hover:bg-[#F3F7EE]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            回检查点
          </button>
        </div>
      </div>

      {/* Tower Canvas */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-[#C8DBC7] bg-[#DCEEF7] shadow-md">
        <canvas
          ref={canvasRef}
          className="block w-full select-none"
          style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }}
        />

        <div className="pointer-events-none absolute bottom-3 left-1/2 max-w-[92%] -translate-x-1/2 rounded-xl bg-[#1C2E24]/88 px-4 py-1.5 text-center text-xs font-bold text-[#FFF9E8] shadow">
          {bannerMsg}
        </div>
      </div>

      {/* Controls & Mobility Dock */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5D5] bg-[#FFFDF8] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={mobCd > 0}
            onClick={triggerMobility}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2B7CB8] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#23679A] disabled:opacity-55 tabular-nums"
          >
            <Wind className="h-4 w-4" />
            Shift · {mobility.name}
            {mobCd > 0 ? ` (${mobCd.toFixed(1)}s)` : ''}
          </button>
          <span className="text-xs font-medium text-[#5A6D61]">
            A/D 移动 · 空格/W 二段跳 · 绿色蘑菇可弹飞 · 触碰宝箱解开英语锁
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="向左"
            onPointerDown={() => (touchRef.current.left = true)}
            onPointerUp={() => (touchRef.current.left = false)}
            onPointerLeave={() => (touchRef.current.left = false)}
            onPointerCancel={() => (touchRef.current.left = false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE5D5] bg-white text-[#1E2A22]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="向右"
            onPointerDown={() => (touchRef.current.right = true)}
            onPointerUp={() => (touchRef.current.right = false)}
            onPointerLeave={() => (touchRef.current.right = false)}
            onPointerCancel={() => (touchRef.current.right = false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE5D5] bg-white text-[#1E2A22]"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="跳跃"
            onPointerDown={triggerJump}
            className="flex h-11 min-w-[60px] items-center justify-center gap-1 rounded-xl bg-[#1F8A5B] px-3 text-xs font-extrabold text-white"
          >
            <ArrowUp className="h-4 w-4" />
            跳
          </button>
        </div>
      </div>

      {/* English Treasure Lock Quiz Modal */}
      {quizModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18261E]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-[#E5B85C] bg-[#FFFDF8] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#A86B12]">
                <KeyRound className="h-4 w-4" />
                {quizModal.chest.floorLabel} · 英语密码锁
              </div>
              <button
                type="button"
                onClick={() => speakEnglish(quizModal.target.word, speechRate)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#DCE5D5] bg-white px-3 py-1 text-xs font-bold text-[#2F4639] hover:bg-[#F3F7EE]"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#1F8A5B]" />
                听发音
              </button>
            </div>

            <div className="mt-3 rounded-2xl bg-[#FDF6E7] p-4 text-center">
              <div className="text-xs font-bold text-[#8A6320]">选出对应中文释义的英文单词开启宝箱</div>
              <div className="mt-1 text-2xl font-black text-[#1E2A22]">
                {quizModal.target.meaning}
              </div>
              {quizModal.target.pos && (
                <div className="mt-0.5 text-xs font-semibold text-[#6A7B70]">
                  {quizModal.target.pos}
                </div>
              )}
            </div>

            {quizHint && (
              <div className="mt-2.5 rounded-xl bg-[#FCEAE7] px-3 py-2 text-xs font-bold text-[#A63A2B]">
                {quizHint}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {quizModal.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleQuizPick(opt)}
                  className="min-h-[50px] rounded-2xl border-2 border-[#DCE5D5] bg-white px-3 py-2.5 text-base font-extrabold text-[#1E2A22] transition hover:border-[#1F8A5B] hover:bg-[#EDF7EE]"
                >
                  {opt.word}
                </button>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#607368]">
              <Sparkles className="h-3.5 w-3.5 text-[#7B47A8]" />
              开启奖励：枫币 + 星力卷轴 + 奇幻潜能魔方！
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
