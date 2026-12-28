import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CheckCircle2,
  Coffee,
  Compass,
  Crown,
  Hammer,
  MapPin,
  ScrollText,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wand2,
  Wind,
  X,
} from 'lucide-react';
import type {
  CompanionPet,
  ContinentTheme,
  DerivedStats,
  QuestDef,
  RpgState,
  UnitData,
} from '../types';
import {
  CLASS_MOBILITY,
  JOBS,
  MAIN_QUESTS,
  getNpcByContinent,
  getWorldBossByContinent,
} from '../data/rpgData';
import { getQuestCurrentProgress, getQuestStatus } from '../utils/rpgEngine';
import { audioEngine } from '../utils/audio';
import { drawHeroOnCanvas, resolveHeroAppearance } from './HeroPaperDoll';

interface IslandTownViewProps {
  continent: ContinentTheme;
  units: UnitData[];
  unitStars: Record<string, number>;
  activePet: CompanionPet;
  rpg: RpgState;
  derived: DerivedStats;
  coins: number;
  paused?: boolean;
  onEnterHunt: (unitId: string) => void;
  onEnterPreview: (unitId: string) => void;
  onEnterJumpQuest: () => void;
  onEnterWorldBoss: () => void;
  onEnterPartyQuest: () => void;
  onOpenTreehouse: () => void;
  onOpenFashionShow: () => void;
  onOpenStarTower: () => void;
  onOpenCharacterHub: (tab?: 'stats' | 'skills' | 'equip' | 'atelier' | 'shop' | 'bestiary') => void;
  onOpenQuestCenter: () => void;
  onAcceptQuest: (questId: string) => void;
  onClaimQuest: (questId: string) => void;
  onBackToMap: () => void;
}

interface TownPlatform {
  x: number;
  y: number;
  w: number;
  isGround?: boolean;
}

interface TownRope {
  x: number;
  topY: number;
  bottomY: number;
}

interface TownStation {
  id: 'portal_map' | 'npc_resident' | 'anvil_forge' | 'portal_hunt' | 'portal_jump' | 'portal_boss';
  kind: 'portal' | 'npc' | 'forge';
  x: number;
  y: number;
  label: string;
  sublabel: string;
  color: string;
}

const VIEW_W = 920;
const VIEW_H = 500;
const WORLD_W = 2120;
const GROUND_Y = 442;

const PLATFORMS: TownPlatform[] = [
  { x: 0, y: GROUND_Y, w: WORLD_W, isGround: true },
  { x: 350, y: 334, w: 280 },
  { x: 780, y: 320, w: 340 },
  { x: 1260, y: 334, w: 300 },
  { x: 1640, y: 286, w: 250 },
];

const ROPES: TownRope[] = [
  { x: 485, topY: 334, bottomY: GROUND_Y },
  { x: 950, topY: 320, bottomY: GROUND_Y },
  { x: 1410, topY: 334, bottomY: GROUND_Y },
];

export function IslandTownView({
  continent,
  units,
  unitStars,
  activePet,
  rpg,
  derived,
  coins,
  paused = false,
  onEnterHunt,
  onEnterPreview,
  onEnterJumpQuest,
  onEnterWorldBoss,
  onEnterPartyQuest,
  onOpenTreehouse,
  onOpenFashionShow,
  onOpenStarTower,
  onOpenCharacterHub,
  onOpenQuestCenter,
  onAcceptQuest,
  onClaimQuest,
  onBackToMap,
}: IslandTownViewProps) {
  const npc = useMemo(() => getNpcByContinent(continent.id), [continent.id]);
  const boss = useMemo(() => getWorldBossByContinent(continent.id), [continent.id]);
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  const mobility = CLASS_MOBILITY[job.branch];
  const appearance = useMemo(() => resolveHeroAppearance(rpg), [rpg]);

  const islandQuests = useMemo(
    () =>
      MAIN_QUESTS.filter((q) => q.continentId === continent.id || q.npcId === npc.id).sort(
        (a, b) => a.order - b.order
      ),
    [continent.id, npc.id]
  );

  const npcBubbleState = useMemo(() => {
    const hasClaimable = islandQuests.some((q) => getQuestStatus(rpg, q) === 'claimable');
    if (hasClaimable) return 'claimable' as const;
    const hasAvailable = islandQuests.some((q) => getQuestStatus(rpg, q) === 'available');
    if (hasAvailable) return 'available' as const;
    const hasActive = islandQuests.some((q) => getQuestStatus(rpg, q) === 'active');
    if (hasActive) return 'active' as const;
    return 'idle' as const;
  }, [islandQuests, rpg]);

  const stations = useMemo<TownStation[]>(
    () => [
      {
        id: 'portal_map',
        kind: 'portal',
        x: 135,
        y: GROUND_Y,
        label: '浮岛航船港口',
        sublabel: '返回世界地图',
        color: '#3B97D3',
      },
      {
        id: 'npc_resident',
        kind: 'npc',
        x: 560,
        y: GROUND_Y,
        label: npc.name,
        sublabel: npc.role,
        color: npc.avatarColor,
      },
      {
        id: 'anvil_forge',
        kind: 'forge',
        x: 960,
        y: GROUND_Y,
        label: '冒险商店 · 强化台',
        sublabel: '补给 / 星力 / 魔方',
        color: '#D98218',
      },
      {
        id: 'portal_hunt',
        kind: 'portal',
        x: 1365,
        y: GROUND_Y,
        label: '野外词怪狩猎',
        sublabel: `${units.length} 个探索单元`,
        color: '#2B8FD9',
      },
      {
        id: 'portal_jump',
        kind: 'portal',
        x: 1765,
        y: 286,
        label: '忍耐跳跳乐塔',
        sublabel: '云端宝箱 · 潜能魔方',
        color: '#3FA7E8',
      },
      {
        id: 'portal_boss',
        kind: 'portal',
        x: 1965,
        y: GROUND_Y,
        label: `Boss · ${boss.name}`,
        sublabel: `推荐 Lv.${boss.recommendedLevel}`,
        color: '#C94A38',
      },
    ],
    [boss.name, boss.recommendedLevel, npc.avatarColor, npc.name, npc.role, units.length]
  );

  const [nearbyId, setNearbyId] = useState<TownStation['id'] | null>(null);
  const [npcDialogOpen, setNpcDialogOpen] = useState(false);
  const [huntPickerOpen, setHuntPickerOpen] = useState(false);
  const [mobCd, setMobCd] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchRef = useRef({ left: false, right: false, up: false, down: false });
  const camXRef = useRef(120);
  const mobCdRef = useRef(0);
  const pausedRef = useRef(paused);
  const modalOpenRef = useRef(false);
  const nearbyIdRef = useRef<TownStation['id'] | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const playerRef = useRef({
    x: 420,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    grounded: true,
    jumpsLeft: 2,
    climbing: false,
    dropTimer: 0,
    walkPhase: 0,
    dashTimer: 0,
    glideTimer: 0,
    stealthTimer: 0,
  });
  const petRef = useRef({ x: 376, y: GROUND_Y });
  const particlesRef = useRef<
    Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string; r: number }>
  >([]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      keysRef.current.clear();
      touchRef.current = { left: false, right: false, up: false, down: false };
    }
  }, [paused]);

  useEffect(() => {
    modalOpenRef.current = npcDialogOpen || huntPickerOpen;
    if (modalOpenRef.current) {
      keysRef.current.clear();
      touchRef.current = { left: false, right: false, up: false, down: false };
    }
  }, [huntPickerOpen, npcDialogOpen]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((cur) => (cur === msg ? null : cur));
    }, 1800);
  }, []);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.4 + Math.random() * 3.0;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.8,
        life: 1,
        color,
        r: 2.6 + Math.random() * 2.8,
      });
    }
  }, []);

  const activateStation = useCallback(
    (stationId: TownStation['id']) => {
      switch (stationId) {
        case 'portal_map':
          audioEngine.playPortal();
          onBackToMap();
          break;
        case 'npc_resident':
          audioEngine.playClick();
          setNpcDialogOpen(true);
          break;
        case 'anvil_forge':
          audioEngine.playClick();
          onOpenCharacterHub('equip');
          break;
        case 'portal_hunt':
          audioEngine.playPortal();
          if (units.length === 1) {
            onEnterHunt(units[0].id);
          } else {
            setHuntPickerOpen(true);
          }
          break;
        case 'portal_jump':
          audioEngine.playPortal();
          onEnterJumpQuest();
          break;
        case 'portal_boss':
          audioEngine.playPortal();
          onEnterWorldBoss();
          break;
      }
    },
    [onBackToMap, onEnterHunt, onEnterJumpQuest, onEnterWorldBoss, onOpenCharacterHub, units]
  );

  const triggerJump = useCallback(() => {
    if (pausedRef.current || modalOpenRef.current) return;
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
    if (pausedRef.current || modalOpenRef.current) return;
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
      spawnBurst(p.x, p.y - 22, '#6E82E5', 16);
      if (up && !left && !right) {
        p.y = Math.max(120, p.y - 130);
        p.vy = -2;
        p.grounded = false;
      } else {
        p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + dir * 165));
      }
      spawnBurst(p.x, p.y - 22, '#B6C4FF', 16);
      showToast('瞬间移动！');
    } else if (job.branch === 'archer') {
      p.vy = -derived.jumpPower * 1.12;
      p.vx = dir * 6.5;
      p.grounded = false;
      p.jumpsLeft = 1;
      p.glideTimer = 105;
      spawnBurst(p.x, p.y - 8, '#3CC28A', 16);
      showToast('疾风滞空跳！');
    } else if (job.branch === 'thief') {
      p.vx = dir * 11.5;
      p.dashTimer = 14;
      p.stealthTimer = 145;
      spawnBurst(p.x, p.y - 20, '#9B5CC2', 16);
      showToast('隐身闪步！');
    } else if (job.branch === 'warrior') {
      p.vx = dir * 11;
      p.dashTimer = 16;
      spawnBurst(p.x, p.y - 20, '#E06246', 16);
      showToast('裂地冲锋！');
    } else {
      p.vx = dir * 9.5;
      p.dashTimer = 12;
      spawnBurst(p.x, p.y - 16, '#3CC28A', 12);
      showToast('轻风翻滚！');
    }
  }, [derived.jumpPower, job.branch, mobility.cooldownSec, showToast, spawnBurst]);

  // Cooldown ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausedRef.current || modalOpenRef.current) return;
      if (mobCdRef.current > 0) {
        mobCdRef.current = Math.max(0, Number((mobCdRef.current - 0.2).toFixed(1)));
        setMobCd(mobCdRef.current);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' && (npcDialogOpen || huntPickerOpen)) {
        setNpcDialogOpen(false);
        setHuntPickerOpen(false);
        return;
      }
      if (modalOpenRef.current || document.querySelector('[role="dialog"]')) return;

      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
        e.preventDefault();
      }

      if ((k === 'e' || k === 'enter') && nearbyIdRef.current) {
        activateStation(nearbyIdRef.current);
        return;
      }

      if ((k === 'w' || k === 'arrowup') && !keysRef.current.has(k)) {
        // If standing directly inside a blue portal, W/Up enters portal just like classic MapleStory!
        const nearSt = stations.find((s) => s.id === nearbyIdRef.current);
        if (nearSt && nearSt.kind === 'portal') {
          activateStation(nearSt.id);
          return;
        }
        const p = playerRef.current;
        const nearRope = ROPES.some(
          (r) => Math.abs(p.x - r.x) < 22 && p.y <= r.bottomY + 8 && p.y >= r.topY - 8
        );
        if (!nearRope) triggerJump();
      }
      if (k === ' ' && !keysRef.current.has(k)) {
        triggerJump();
      }
      if ((k === 'shift' || k === 'u') && !keysRef.current.has(k)) {
        triggerMobility();
      }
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
  }, [activateStation, huntPickerOpen, npcDialogOpen, stations, triggerJump, triggerMobility]);

  // 60fps Scrollable Island Town Canvas Loop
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
      const pet = petRef.current;

      if (!pausedRef.current && !modalOpenRef.current) {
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
          if (left || right) p.climbing = false;
          if (p.y <= nearRope!.topY + 2) {
            p.y = nearRope!.topY;
            p.climbing = false;
            p.grounded = true;
          }
        } else {
          if (p.dashTimer > 0) {
            p.dashTimer -= 1;
            p.vx *= 0.94;
          } else {
            let move = 0;
            if (left) move -= 1;
            if (right) move += 1;
            if (move !== 0) {
              p.facing = move > 0 ? 1 : -1;
              p.vx = move * (derived.moveSpeed + 0.35);
              p.walkPhase += 0.24;
            } else {
              p.vx *= 0.72;
              if (Math.abs(p.vx) < 0.1) p.vx = 0;
            }
          }

          const prevY = p.y;
          p.x = Math.max(36, Math.min(WORLD_W - 36, p.x + p.vx));
          const gravity = p.glideTimer > 0 && p.vy > 0 ? 0.18 : 0.56;
          p.vy = Math.min(p.glideTimer > 0 ? 3.2 : 13.5, p.vy + gravity);
          p.y += p.vy;

          if (p.dropTimer > 0) p.dropTimer -= 1;
          if (p.glideTimer > 0) p.glideTimer -= 1;
          if (p.stealthTimer > 0) p.stealthTimer -= 1;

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

        // Pet follows smoothly
        pet.x += (p.x - p.facing * 42 - pet.x) * 0.1;
        pet.y += (p.y - 4 - pet.y) * 0.1;

        // Smooth camera tracking
        const desiredCam = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W * 0.48));
        camXRef.current += (desiredCam - camXRef.current) * 0.12;

        // Proximity detection for stations
        let found: TownStation['id'] | null = null;
        for (const st of stations) {
          if (Math.abs(p.x - st.x) < 58 && Math.abs(p.y - st.y) < 62) {
            found = st.id;
            break;
          }
        }
        if (found !== nearbyIdRef.current) {
          nearbyIdRef.current = found;
          setNearbyId(found);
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

      /* ── Render Scrollable MapleStory Town ─────────────────────────────── */
      ctx.save();
      ctx.scale(dpr, dpr);
      const camX = camXRef.current;

      // 1. Sky
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#C8E6F5');
      sky.addColorStop(0.65, continent.softBg);
      sky.addColorStop(1, '#EAF2E5');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Sun / Moon glow
      ctx.fillStyle = 'rgba(255, 246, 206, 0.72)';
      ctx.beginPath();
      ctx.arc(760 - camX * 0.05, 76, 40, 0, Math.PI * 2);
      ctx.fill();

      // 2. Parallax Clouds
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      const drift = (now * 0.008) % (VIEW_W + 240);
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 230 + drift - camX * 0.15) % (VIEW_W + 240) + (VIEW_W + 240)) % (VIEW_W + 240) - 110;
        const cy = 54 + (i % 3) * 28;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 48, 15, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 22, cy - 8, 28, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Distant Hills (0.35x parallax)
      ctx.fillStyle = continent.islandColor;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      for (let hx = -100; hx <= VIEW_W + 240; hx += 260) {
        const x = hx - ((camX * 0.35) % 260);
        ctx.quadraticCurveTo(x + 130, 235, x + 260, GROUND_Y);
      }
      ctx.lineTo(VIEW_W, VIEW_H);
      ctx.lineTo(0, VIEW_H);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // World-space transform
      ctx.save();
      ctx.translate(-camX, 0);

      // 4. Maple Town Architecture (Cottages, Lantern Posts, Trees, Town Signpost)
      const houses = [
        { x: 260, w: 150, h: 120, roof: continent.accentColor, label: '旅人驿站' },
        { x: 670, w: 175, h: 138, roof: '#C9613B', label: '冒险公会' },
        { x: 1095, w: 150, h: 124, roof: '#4A6CA8', label: '语境书屋' },
        { x: 1510, w: 145, h: 118, roof: '#8B5A2B', label: '远征哨塔' },
      ];
      for (const h of houses) {
        // Wall
        ctx.fillStyle = '#FFF9EE';
        ctx.strokeStyle = '#6E553C';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(h.x, GROUND_Y - h.h, h.w, h.h, 8);
        ctx.fill();
        ctx.stroke();
        // Timber trim
        ctx.fillStyle = '#C99E6B';
        ctx.fillRect(h.x + 12, GROUND_Y - h.h + 10, 8, h.h - 10);
        ctx.fillRect(h.x + h.w - 20, GROUND_Y - h.h + 10, 8, h.h - 10);
        // Pitched roof
        ctx.fillStyle = h.roof;
        ctx.beginPath();
        ctx.moveTo(h.x - 16, GROUND_Y - h.h + 6);
        ctx.lineTo(h.x + h.w / 2, GROUND_Y - h.h - 46);
        ctx.lineTo(h.x + h.w + 16, GROUND_Y - h.h + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Warm glowing windows
        ctx.fillStyle = '#FFE499';
        ctx.beginPath();
        ctx.roundRect(h.x + 30, GROUND_Y - h.h + 26, 30, 28, 5);
        ctx.roundRect(h.x + h.w - 60, GROUND_Y - h.h + 26, 30, 28, 5);
        ctx.fill();
        ctx.stroke();
        // Wooden door
        ctx.fillStyle = '#8C5E35';
        ctx.beginPath();
        ctx.roundRect(h.x + h.w / 2 - 17, GROUND_Y - 52, 34, 52, [14, 14, 0, 0]);
        ctx.fill();
        ctx.stroke();
        // Shop sign
        ctx.fillStyle = '#4A3623';
        ctx.font = '700 11px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(h.label, h.x + h.w / 2, GROUND_Y - h.h - 10);
      }

      // Trees & Street Lanterns
      const treeXs = [70, 445, 880, 1275, 1690, 2060];
      for (const tx of treeXs) {
        ctx.fillStyle = '#8A603B';
        ctx.fillRect(tx - 6, GROUND_Y - 72, 12, 72);
        ctx.fillStyle = continent.islandEdge;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(tx, GROUND_Y - 88, 32, 0, Math.PI * 2);
        ctx.arc(tx - 20, GROUND_Y - 70, 22, 0, Math.PI * 2);
        ctx.arc(tx + 20, GROUND_Y - 70, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Town Wooden Welcome Banner
      ctx.fillStyle = '#8C5B2B';
      ctx.fillRect(410, GROUND_Y - 76, 8, 76);
      ctx.fillStyle = '#FFF6DF';
      ctx.strokeStyle = '#6E4A24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(352, GROUND_Y - 102, 126, 30, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4A341C';
      ctx.font = '800 12px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${continent.name} · 城镇`, 415, GROUND_Y - 82);

      // 5. Climbable Ropes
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
      }

      // 6. Platforms & Cobblestone Town Ground
      for (const plat of PLATFORMS) {
        const h = plat.isGround ? VIEW_H - plat.y : 20;
        ctx.fillStyle = plat.isGround ? '#C5A882' : '#B88758';
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y + 6, plat.w, h - 6, plat.isGround ? 0 : 9);
        ctx.fill();
        // Cobblestone bricks on town ground
        if (plat.isGround) {
          ctx.fillStyle = 'rgba(110, 82, 52, 0.18)';
          for (let sx = 16; sx < WORLD_W; sx += 56) {
            ctx.beginPath();
            ctx.roundRect(sx, plat.y + 18, 38, 12, 4);
            ctx.fill();
          }
        }
        ctx.fillStyle = continent.arenaGrass;
        ctx.strokeStyle = '#2F593D';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.w, 12, plat.isGround ? 0 : 8);
        ctx.fill();
        ctx.stroke();
      }

      // 7. Draw Town Stations (Classic Animated Blue Maple Portals, Resident NPC, Star Forge Anvil)
      for (const st of stations) {
        const isNear = nearbyIdRef.current === st.id;

        if (st.kind === 'portal') {
          const pulse = Math.sin(now * 0.006 + st.x * 0.01) * 5;
          const isBossPortal = st.id === 'portal_boss';
          const outerCol = isBossPortal ? 'rgba(217, 74, 56, 0.25)' : 'rgba(56, 168, 245, 0.24)';
          const midCol = isBossPortal ? 'rgba(235, 118, 72, 0.55)' : 'rgba(92, 198, 255, 0.52)';
          const coreCol = isBossPortal ? '#FFE7C2' : '#E6F9FF';

          // Swirling light column
          const grad = ctx.createLinearGradient(st.x, st.y - 110, st.x, st.y);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.5, outerCol);
          grad.addColorStop(1, midCol);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(st.x, st.y - 44, 34 + pulse * 0.4, 56 + pulse * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();

          // Inner bright ring
          ctx.fillStyle = midCol;
          ctx.beginPath();
          ctx.ellipse(st.x, st.y - 34, 22 + pulse * 0.25, 40 + pulse * 0.4, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = coreCol;
          ctx.beginPath();
          ctx.ellipse(st.x, st.y - 26, 11, 24, 0, 0, Math.PI * 2);
          ctx.fill();

          // Base glowing portal ring
          ctx.strokeStyle = isBossPortal ? '#F0885B' : '#7DD3FC';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(st.x, st.y - 2, 32, 9, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Orbiting light motes
          for (let m = 0; m < 3; m++) {
            const ang = now * 0.004 + (m * Math.PI * 2) / 3;
            const mx = st.x + Math.cos(ang) * 26;
            const my = st.y - 34 + Math.sin(ang) * 28;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(mx, my, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }

          // Floating wooden signpost above portal
          ctx.fillStyle = isNear ? '#1C2E24' : 'rgba(255, 253, 248, 0.94)';
          ctx.strokeStyle = isNear ? '#F4C542' : st.color;
          ctx.lineWidth = isNear ? 2.5 : 1.8;
          ctx.beginPath();
          ctx.roundRect(st.x - 68, st.y - 134, 136, 36, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isNear ? '#FFF9E8' : '#1E2A22';
          ctx.font = '800 12px "Noto Sans SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(st.label, st.x, st.y - 118);
          ctx.fillStyle = isNear ? '#FDE49B' : '#5F7166';
          ctx.font = '600 10px "Noto Sans SC", sans-serif';
          ctx.fillText(isNear ? '按 W / 点击 传送进入' : st.sublabel, st.x, st.y - 104);
        } else if (st.kind === 'npc') {
          // Classic Maple Resident NPC sprite
          const bob = Math.sin(now * 0.004) * 2;
          ctx.fillStyle = 'rgba(29,46,37,0.18)';
          ctx.beginPath();
          ctx.ellipse(st.x, st.y + 1, 20, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Robe body
          ctx.fillStyle = npc.avatarColor;
          ctx.strokeStyle = '#243028';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(st.x - 15, st.y - 34 + bob, 30, 32, 10);
          ctx.fill();
          ctx.stroke();
          // Head
          ctx.fillStyle = '#FFE4C7';
          ctx.beginPath();
          ctx.arc(st.x, st.y - 44 + bob, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Eyes
          ctx.fillStyle = '#243028';
          ctx.beginPath();
          ctx.arc(st.x - 4.5, st.y - 44 + bob, 2, 0, Math.PI * 2);
          ctx.arc(st.x + 4.5, st.y - 44 + bob, 2, 0, Math.PI * 2);
          ctx.fill();
          // NPC Hat
          ctx.fillStyle = npc.hatColor;
          ctx.beginPath();
          ctx.arc(st.x, st.y - 52 + bob, 15, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Classic Floating Yellow ! / ? Quest Bubble!
          if (npcBubbleState === 'claimable' || npcBubbleState === 'available') {
            const floatY = st.y - 86 + Math.sin(now * 0.007) * 4;
            ctx.fillStyle = npcBubbleState === 'claimable' ? '#F4C542' : '#FFE484';
            ctx.strokeStyle = '#7A4E0B';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(st.x, floatY, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#523205';
            ctx.font = '900 17px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(npcBubbleState === 'claimable' ? '?' : '!', st.x, floatY + 6);
          }

          // Nameplate
          ctx.fillStyle = isNear ? '#1C2E24' : 'rgba(255,253,248,0.95)';
          ctx.strokeStyle = isNear ? '#F4C542' : '#D4DEC9';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(st.x - 56, st.y + 8, 112, 22, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isNear ? '#FFF9E8' : '#1E2A22';
          ctx.font = '800 11px "Noto Sans SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(isNear ? `${npc.name} · 按 E 对话` : npc.name, st.x, st.y + 23);
        } else {
          // Adventure Shop & Star Force Forge Anvil
          ctx.fillStyle = 'rgba(29,46,37,0.18)';
          ctx.beginPath();
          ctx.ellipse(st.x, st.y + 1, 28, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          // Wooden forge stall canopy
          ctx.fillStyle = '#8C5B2B';
          ctx.fillRect(st.x - 32, st.y - 66, 6, 66);
          ctx.fillRect(st.x + 26, st.y - 66, 6, 66);
          ctx.fillStyle = '#D98218';
          ctx.strokeStyle = '#5C3812';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(st.x - 40, st.y - 78, 80, 18, 6);
          ctx.fill();
          ctx.stroke();
          // Glowing Star Anvil
          ctx.fillStyle = '#53606B';
          ctx.strokeStyle = '#243028';
          ctx.beginPath();
          ctx.roundRect(st.x - 20, st.y - 24, 40, 24, 5);
          ctx.fill();
          ctx.stroke();
          // Golden star spark over anvil
          ctx.fillStyle = '#F4C542';
          ctx.beginPath();
          ctx.arc(st.x, st.y - 36 + Math.sin(now * 0.008) * 3, 6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isNear ? '#1C2E24' : 'rgba(255,253,248,0.95)';
          ctx.strokeStyle = isNear ? '#F4C542' : '#D98218';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(st.x - 66, st.y - 108, 132, 24, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isNear ? '#FFF9E8' : '#523205';
          ctx.font = '800 11px "Noto Sans SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(isNear ? '按 E 打开商店/强化台' : '商店 · 星力魔方台', st.x, st.y - 92);
        }
      }

      // 8. Companion Pet
      const petBob = Math.sin(now * 0.007) * 3.5;
      ctx.fillStyle = activePet.primaryColor;
      ctx.strokeStyle = '#243028';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pet.x, pet.y - 14 + petBob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#243028';
      ctx.beginPath();
      ctx.arc(pet.x - 3.5, pet.y - 15 + petBob, 1.8, 0, Math.PI * 2);
      ctx.arc(pet.x + 3.5, pet.y - 15 + petBob, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // 9. Live Paper-Doll Hero
      ctx.save();
      if (p.stealthTimer > 0) ctx.globalAlpha = 0.48;
      drawHeroOnCanvas(ctx, p.x, p.y, p.facing, appearance, {
        walkPhase: p.walkPhase,
        isAirborne: !p.grounded,
        climbing: p.climbing,
        attackAnim: 0,
        shieldActive: false,
        invuln: false,
      });
      ctx.restore();

      // Name & Job title under hero feet (classic MapleStory style!)
      ctx.fillStyle = 'rgba(24, 38, 30, 0.82)';
      ctx.beginPath();
      ctx.roundRect(p.x - 46, p.y + 6, 92, 18, 5);
      ctx.fill();
      ctx.fillStyle = '#FFFDF8';
      ctx.font = '700 10px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Lv.${rpg.level} ${job.name}`, p.x, p.y + 18.5);

      // Particles
      for (const pt of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore(); // end world transform

      // Mini-map bar in top-right of canvas (classic MapleStory town minimap!)
      const mmW = 166;
      const mmH = 34;
      const mmX = VIEW_W - mmW - 14;
      const mmY = 12;
      ctx.fillStyle = 'rgba(24, 38, 30, 0.72)';
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(mmX, mmY, mmW, mmH, 8);
      ctx.fill();
      ctx.stroke();

      for (const st of stations) {
        const sx = mmX + 8 + (st.x / WORLD_W) * (mmW - 16);
        const sy = mmY + (st.y < GROUND_Y - 50 ? 11 : 22);
        ctx.fillStyle = st.kind === 'portal' ? '#66CCFF' : st.kind === 'npc' ? '#F4C542' : '#FFA447';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Hero dot on minimap
      const hx = mmX + 8 + (p.x / WORLD_W) * (mmW - 16);
      const hy = mmY + (p.y < GROUND_Y - 50 ? 11 : 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#1F8A5B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    activePet.primaryColor,
    appearance,
    continent.accentColor,
    continent.arenaGrass,
    continent.islandColor,
    continent.islandEdge,
    continent.name,
    continent.softBg,
    derived.moveSpeed,
    job.name,
    npc.avatarColor,
    npc.hatColor,
    npc.name,
    npcBubbleState,
    rpg.level,
    stations,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const viewX = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const viewY = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const worldX = viewX + camXRef.current;
    const worldY = viewY;

    // Check if player clicked any station directly
    for (const st of stations) {
      if (Math.abs(worldX - st.x) < 62 && Math.abs(worldY - (st.y - 45)) < 85) {
        activateStation(st.id);
        return;
      }
    }
    // Otherwise gently nudge hero toward clicked horizontal spot
    const p = playerRef.current;
    p.facing = worldX >= p.x ? 1 : -1;
    p.vx = p.facing * 5.2;
  };

  const nearbyStation = stations.find((s) => s.id === nearbyId) ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-3 px-4 py-4">
      {/* Compact Maple Town HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE5D5] bg-[#FFFDF8] px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToMap}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-white px-3 py-1.5 text-sm font-bold text-[#2F4639] hover:bg-[#F3F7EE]"
          >
            <ArrowLeft className="h-4 w-4" />
            返回世界地图
          </button>
          <div>
            <div className="flex items-center gap-2 text-base font-extrabold text-[#1E2A22]">
              <MapPin className="h-4 w-4" style={{ color: continent.accentColor }} />
              {continent.name} · 卷轴安全城镇
            </div>
            <div className="text-xs font-medium text-[#5A6D61]">
              A/D 跑动 · 空格 二段跳 · Shift {mobility.name} · 走进蓝色传送门按 W 或直接点击进入
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular-nums text-xs font-bold text-[#495B50]">
            Lv.{rpg.level} {job.name} · {coins} 枫币 · 战力 {derived.combatPower}
          </span>
          <button
            type="button"
            onClick={() => onOpenCharacterHub('equip')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-white px-3 py-1.5 text-xs font-extrabold text-[#2A4235] hover:bg-[#F3F7EE]"
          >
            <Hammer className="h-3.5 w-3.5 text-[#D98218]" />
            商店/强化
          </button>
          <button
            type="button"
            onClick={() => setNpcDialogOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#19744C]"
          >
            <ScrollText className="h-3.5 w-3.5" />
            {npc.name}
          </button>
        </div>
      </div>

      {/* Main Scrollable Town Canvas */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-[#D4E0CD] bg-[#E8F2E6] shadow-md">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block w-full cursor-pointer select-none"
          style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }}
        />

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-xl bg-[#1C2E24]/90 px-4 py-1.5 text-xs font-extrabold text-[#FFF9E8] shadow">
            {toast}
          </div>
        )}

        {/* Proximity Quick-Action Prompt */}
        {nearbyStation && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
            <button
              type="button"
              onClick={() => activateStation(nearbyStation.id)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-[#F4C542] bg-[#1C2E24]/95 px-5 py-2 text-sm font-extrabold text-[#FFF9E8] shadow-lg transition hover:scale-[1.02]"
            >
              <Sparkles className="h-4 w-4 text-[#F4C542]" />
              {nearbyStation.kind === 'portal'
                ? `进入「${nearbyStation.label}」(W)`
                : `互动「${nearbyStation.label}」(E)`}
            </button>
          </div>
        )}
      </div>

      {/* Quick Town Portal & Mobility Dock (Touch-Friendly >= 44px) */}
      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DCE5D5] bg-[#FFFDF8] p-3">
          <button
            type="button"
            onClick={() => activateStation('portal_hunt')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#19744C]"
          >
            <Swords className="h-4 w-4" />
            野外狩猎传送门
          </button>
          <button
            type="button"
            onClick={() => activateStation('portal_jump')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2B7CB8] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#23679A]"
          >
            <Trophy className="h-4 w-4" />
            忍耐跳跳乐塔
          </button>
          <button
            type="button"
            onClick={() => activateStation('portal_boss')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C94A38] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#AF3D2D]"
          >
            <Compass className="h-4 w-4" />
            Boss · {boss.name}
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playPortal();
              onEnterPartyQuest();
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C85A7C] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#AD4767]"
          >
            <Users className="h-4 w-4" />
            组队副本 PQ
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenCharacterHub('atelier');
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#7B4FA6] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#653D8C]"
          >
            <Wand2 className="h-4 w-4" />
            星光工坊
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playPortal();
              onOpenTreehouse();
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C97B24] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#AE6618]"
          >
            <Coffee className="h-4 w-4" />
            浮岛树屋
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playPortal();
              onOpenFashionShow();
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#D14F7E] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#B43F6A]"
          >
            <Camera className="h-4 w-4" />
            主题穿搭秀
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playPortal();
              onOpenStarTower();
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#3B5FA6] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#2F4E8C]"
          >
            <Crown className="h-4 w-4" />
            无尽星塔
          </button>
          <button
            type="button"
            onClick={triggerMobility}
            disabled={mobCd > 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-white px-3.5 py-2 text-xs font-extrabold text-[#1E2A22] hover:bg-[#F3F7EE] disabled:opacity-55"
          >
            <Wind className="h-4 w-4" style={{ color: mobility.color }} />
            Shift {mobility.name}
            {mobCd > 0 ? <span className="tabular-nums text-[#C94A38]">{mobCd.toFixed(1)}s</span> : null}
          </button>
        </div>

        {/* Mobile D-pad & Jump */}
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#DCE5D5] bg-[#FFFDF8] p-2.5">
          <button
            type="button"
            aria-label="向左走"
            onPointerDown={() => {
              touchRef.current.left = true;
            }}
            onPointerUp={() => {
              touchRef.current.left = false;
            }}
            onPointerLeave={() => {
              touchRef.current.left = false;
            }}
            onPointerCancel={() => {
              touchRef.current.left = false;
            }}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE5D5] bg-white text-[#1E2A22] active:bg-[#EAF4EA]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="向右走"
            onPointerDown={() => {
              touchRef.current.right = true;
            }}
            onPointerUp={() => {
              touchRef.current.right = false;
            }}
            onPointerLeave={() => {
              touchRef.current.right = false;
            }}
            onPointerCancel={() => {
              touchRef.current.right = false;
            }}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE5D5] bg-white text-[#1E2A22] active:bg-[#EAF4EA]"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="跳跃"
            onPointerDown={triggerJump}
            className="flex h-11 min-w-[60px] items-center justify-center gap-1 rounded-xl bg-[#1F8A5B] px-3 text-xs font-extrabold text-white active:scale-95"
          >
            <ArrowUp className="h-4 w-4" />
            跳
          </button>
        </div>
      </div>

      {/* Resident NPC Dialogue & Quest Modal */}
      {npcDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18261E]/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#DCE5D5] bg-[#FFFDF8] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#5A6D61]">{npc.role}</div>
                <h3 className="text-xl font-black text-[#1E2A22]">{npc.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setNpcDialogOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE5D5] bg-white text-[#4A5D52] hover:bg-[#F3F7EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 rounded-2xl bg-[#F4F8F0] p-3.5 text-sm font-medium leading-relaxed text-[#2C3E33]">
              “{npc.greeting}”
            </p>

            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#4E6155]">
                <span>本岛驻守委托</span>
                <button
                  type="button"
                  onClick={() => {
                    setNpcDialogOpen(false);
                    onOpenQuestCenter();
                  }}
                  className="text-[#1F8A5B] underline underline-offset-2"
                >
                  查看全部主线与悬赏 →
                </button>
              </div>
              {islandQuests.length === 0 ? (
                <div className="rounded-xl border border-[#E4ECE0] bg-white p-3 text-xs text-[#5E7065]">
                  本岛暂无额外委托，去挑战野外词怪或忍耐跳跳乐塔吧！
                </div>
              ) : (
                islandQuests.map((q: QuestDef) => {
                  const status = getQuestStatus(rpg, q);
                  const prog = Math.min(q.targetCount, getQuestCurrentProgress(rpg, q));
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[#DCE5D5] bg-white p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-extrabold text-[#1E2A22]">{q.title}</div>
                          <div className="mt-0.5 text-xs text-[#5E7065]">{q.storyText}</div>
                          <div className="mt-1.5 tabular-nums text-xs font-bold text-[#2F5B42]">
                            {q.objectiveLabel}：{prog} / {q.targetCount} · 奖励 {q.rewardExp} EXP ·{' '}
                            {q.rewardCoins} 枫币
                          </div>
                        </div>
                        {status === 'claimable' && (
                          <button
                            type="button"
                            onClick={() => onClaimQuest(q.id)}
                            className="shrink-0 rounded-xl bg-[#D98218] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#BE6F12]"
                          >
                            领取奖励
                          </button>
                        )}
                        {status === 'available' && (
                          <button
                            type="button"
                            onClick={() => onAcceptQuest(q.id)}
                            className="shrink-0 rounded-xl bg-[#1F8A5B] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#19744C]"
                          >
                            接受委托
                          </button>
                        )}
                        {status === 'completed' && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#1F8A5B]">
                            <CheckCircle2 className="h-4 w-4" />
                            已完成
                          </span>
                        )}
                        {status === 'active' && (
                          <span className="shrink-0 text-xs font-bold text-[#2B7CB8]">进行中</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Field Hunt Portal Unit Picker Modal */}
      {huntPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18261E]/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-xl rounded-3xl border border-[#DCE5D5] bg-[#FFFDF8] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#2B7CB8]">蓝色传送门 · 野外词怪地图</div>
                <h3 className="text-xl font-black text-[#1E2A22]">选择要进入的狩猎单元</h3>
              </div>
              <button
                type="button"
                onClick={() => setHuntPickerOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE5D5] bg-white text-[#4A5D52] hover:bg-[#F3F7EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid max-h-[60vh] gap-2.5 overflow-y-auto pr-1">
              {units.map((u) => {
                const stars = unitStars[u.id] ?? 0;
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5D5] bg-white p-3.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#5A6D61]">
                        {u.gradeLabel} · {u.code} · {u.words.length} 词 · ★ {stars}/3
                      </div>
                      <div className="text-sm font-extrabold text-[#1E2A22]">
                        {u.title}（{u.topicZh}）
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHuntPickerOpen(false);
                          onEnterPreview(u.id);
                        }}
                        className="min-h-[38px] rounded-xl border border-[#DCE5D5] bg-[#F8FAF6] px-3 py-1.5 text-xs font-bold text-[#2F4639] hover:bg-[#EDF3E8]"
                      >
                        预习词汇
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHuntPickerOpen(false);
                          onEnterHunt(u.id);
                        }}
                        className="min-h-[38px] rounded-xl bg-[#1F8A5B] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#19744C]"
                      >
                        传送狩猎
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
