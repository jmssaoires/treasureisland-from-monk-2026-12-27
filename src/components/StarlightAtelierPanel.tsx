import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  HelpCircle,
  Palette,
  Shirt,
  Sparkles,
  UserRound,
  Users,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AvatarBaseStyleId,
  AvatarGender,
  CosmeticDef,
  CosmeticSlot,
  CosmeticVisualId,
  CraftMaterialKey,
  EquipSlot,
  OutfitLookMode,
  RpgState,
  WordForgeChallenge,
} from '../types';
import {
  AVATAR_GENDER_META,
  COSMETIC_ITEMS,
  CRAFT_MATERIAL_META,
  getAvatarBaseStyleById,
  getAvatarStylesByGender,
  HAIR_COLOR_PRESETS,
  WORD_FORGE_CHALLENGES,
} from '../data/partyAtelierData';
import { getEquipmentTemplate, RARITY_META } from '../data/rpgData';
import { audioEngine, speakEnglish } from '../utils/audio';
import { HeroPaperDoll, type HeroPreviewOverride } from './HeroPaperDoll';
import {
  EquipmentIcon,
  MaterialIcon,
  SCENIC_ART,
  ScenicBackdropImage,
} from './GameItemIcon';

export type AtelierPreviewMap = Partial<Record<CosmeticSlot, CosmeticVisualId | null>>;

type AtelierStep = 'base' | 'wardrobe';

interface StarlightAtelierPanelProps {
  rpg: RpgState;
  coins: number;
  speechRate: number;
  previewOverride?: AtelierPreviewMap;
  onPreviewChange?: (next: AtelierPreviewMap) => void;
  onSelectAvatarStyle: (
    gender: AvatarGender,
    styleId: AvatarBaseStyleId,
    syncRecommendedHair?: boolean
  ) => void;
  onChangeOutfitLookMode: (mode: OutfitLookMode) => void;
  onToggleHideBattleHat: (hide: boolean) => void;
  onEquipItem: (uid: string) => void;
  onCraftCosmetic: (
    cosmeticId: CosmeticVisualId,
    perfectForge: boolean
  ) => { ok: boolean; message: string; bonusCoins?: number };
  onEquipCosmetic: (slot: CosmeticSlot, cosmeticId: CosmeticVisualId | null) => void;
  onChangeHairColor: (hex: string) => void;
  onOpenPartyQuest: () => void;
  onOpenFashionShow?: () => void;
}

const SLOT_LABELS: Record<CosmeticSlot, string> = {
  hairpiece: '头饰',
  wing: '发光背饰',
  aura: '环绕光环',
};

const EQUIP_SLOT_LABELS: Record<EquipSlot, string> = {
  outfit: '外衣',
  hat: '帽子',
  cape: '披风',
  weapon: '武器',
};

const RARITY_LABELS: Record<CosmeticDef['rarity'], { label: string; color: string }> = {
  common: { label: '普通', color: '#586B60' },
  rare: { label: '稀有', color: '#3B6FB6' },
  epic: { label: '史诗', color: '#7B4FA6' },
  legendary: { label: '传说', color: '#C87B16' },
};

function pickTwoForgeChallenges(): WordForgeChallenge[] {
  const pool = [...WORD_FORGE_CHALLENGES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 2);
}

function CosmeticThumb({ item }: { item: CosmeticDef }) {
  const frameColors: Record<CosmeticDef['rarity'], { top: string; bot: string; stroke: string }> = {
    common: { top: '#FCFDFB', bot: '#EEF4EC', stroke: '#C6D4C4' },
    rare: { top: '#F4F8FF', bot: '#DCE9FC', stroke: '#6A98D9' },
    epic: { top: '#FAF5FF', bot: '#EAE0FA', stroke: '#9B6FD1' },
    legendary: { top: '#FFFDF2', bot: '#FCE8B6', stroke: '#D9931E' },
  };
  const fc = frameColors[item.rarity];
  return (
    <svg width="54" height="54" viewBox="0 0 48 48" className="shrink-0" aria-hidden="true">
      <rect
        x="1.5"
        y="1.5"
        width="45"
        height="45"
        rx="12.5"
        fill={fc.bot}
        stroke={fc.stroke}
        strokeWidth="1.8"
      />
      <rect x="3.5" y="3.5" width="41" height="41" rx="10.5" fill={fc.top} opacity="0.72" />
      <path d="M9 6 H39 Q42 6 42 9 V14 Q24 19 6 14 V9 Q6 6 9 6 Z" fill="#FFFFFF" opacity="0.45" />
      {item.id === 'cos_ribbon_bow' && (
        <g>
          <path d="M21 26 L15 36 L20 34 L23 27 Z" fill={item.primaryColor} opacity="0.88" />
          <path d="M27 26 L33 36 L28 34 L25 27 Z" fill={item.primaryColor} opacity="0.88" />
          <path d="M24 23 C15 12, 7 17, 11 26 C14 31, 20 28, 24 24 Z" fill={item.primaryColor} stroke="#9E3C5C" strokeWidth="1.1" />
          <path d="M24 23 C33 12, 41 17, 37 26 C34 31, 28 28, 24 24 Z" fill={item.primaryColor} stroke="#9E3C5C" strokeWidth="1.1" />
          <circle cx="24" cy="23.5" r="4.3" fill={item.accentColor} stroke={item.primaryColor} strokeWidth="1.4" />
          <circle cx="22.8" cy="22.2" r="1.2" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}
      {item.id === 'cos_cat_ears' && (
        <g>
          <path d="M12 29 Q24 19 36 29" fill="none" stroke={item.primaryColor} strokeWidth="3" strokeLinecap="round" />
          <polygon points="11,29 14.5,11 23,23" fill={item.primaryColor} stroke="#36244A" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="14.5,26 16.2,16 20.8,23" fill="#F5A3B8" />
          <polygon points="37,29 33.5,11 25,23" fill={item.primaryColor} stroke="#36244A" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="33.5,26 31.8,16 27.2,23" fill="#F5A3B8" />
          <circle cx="24" cy="31" r="4" fill={item.accentColor} stroke="#9C6A14" strokeWidth="1.1" />
          <circle cx="22.8" cy="29.8" r="1.2" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}
      {item.id === 'cos_flower_crown' && (
        <g>
          <path d="M9 28 Q24 15 39 28" fill="none" stroke={item.accentColor} strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="15" cy="24" r="4.5" fill={item.primaryColor} stroke="#B85674" strokeWidth="1" />
          <circle cx="15" cy="24" r="1.6" fill="#FFE680" />
          <circle cx="24" cy="19.5" r="5.2" fill="#FFFDF8" stroke="#EAB838" strokeWidth="1.3" />
          <circle cx="24" cy="19.5" r="2" fill="#F4C542" />
          <circle cx="33" cy="24" r="4.5" fill={item.primaryColor} stroke="#B85674" strokeWidth="1" />
          <circle cx="33" cy="24" r="1.6" fill="#FFE680" />
        </g>
      )}
      {item.id === 'cos_butterfly_wings' && (
        <g>
          <path d="M24 24 C13 9, 6 15, 10 25 C13 31, 19 30, 24 26 Z" fill={item.primaryColor} stroke="#6E3F9C" strokeWidth="1.1" opacity="0.92" />
          <path d="M24 24 C35 9, 42 15, 38 25 C35 31, 29 30, 24 26 Z" fill={item.primaryColor} stroke="#6E3F9C" strokeWidth="1.1" opacity="0.92" />
          <path d="M24 26 C16 28, 12 34, 16 37 C20 38, 23 33, 24 28 Z" fill={item.accentColor} opacity="0.88" />
          <path d="M24 26 C32 28, 36 34, 32 37 C28 38, 25 33, 24 28 Z" fill={item.accentColor} opacity="0.88" />
          <circle cx="15.5" cy="20.5" r="2.2" fill="#FFFFFF" opacity="0.85" />
          <circle cx="32.5" cy="20.5" r="2.2" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}
      {item.id === 'cos_angel_wings' && (
        <g>
          <path d="M24 28 C14 14, 7 14, 8.5 24.5 C9.5 31, 17 34, 24 31 Z" fill="#FFFFFF" stroke={item.accentColor} strokeWidth="1.7" />
          <path d="M24 28 C34 14, 41 14, 39.5 24.5 C38.5 31, 31 34, 24 31 Z" fill="#FFFFFF" stroke={item.accentColor} strokeWidth="1.7" />
          <path d="M13 21 Q17 24 21 26" fill="none" stroke={item.accentColor} strokeWidth="1.2" opacity="0.6" />
          <path d="M35 21 Q31 24 27 26" fill="none" stroke={item.accentColor} strokeWidth="1.2" opacity="0.6" />
          <circle cx="24" cy="22" r="2.4" fill="#FFE082" />
        </g>
      )}
      {item.id === 'cos_star_cloak' && (
        <g>
          <path d="M13 37 L19 13 L29 13 L35 37 Q24 32 13 37 Z" fill={item.primaryColor} stroke="#28356E" strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="24,18 25.3,21.5 29,21.8 26.2,24 27,27.5 24,25.5 21,27.5 21.8,24 19,21.8 22.7,21.5" fill={item.accentColor} />
          <circle cx="18.5" cy="30.5" r="1.5" fill="#FFF" />
          <circle cx="29.5" cy="29.5" r="1.6" fill="#FFF" />
        </g>
      )}
      {item.id === 'cos_music_notes' && (
        <g>
          <circle cx="16.5" cy="30.5" r="4" fill={item.primaryColor} stroke="#244E8F" strokeWidth="1.1" />
          <path d="M20 30.5 L20 15.5 L31.5 13 L31.5 27.5" fill="none" stroke={item.primaryColor} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="28" cy="27.5" r="4" fill={item.accentColor} stroke="#9E486B" strokeWidth="1.1" />
          <circle cx="35.5" cy="17.5" r="1.6" fill="#FFE082" />
        </g>
      )}
      {item.id === 'cos_sakura_petals' && (
        <g>
          <ellipse cx="17" cy="18.5" rx="5.4" ry="3.2" transform="rotate(-28 17 18.5)" fill={item.primaryColor} stroke="#C96482" strokeWidth="0.9" />
          <ellipse cx="32" cy="21.5" rx="5.4" ry="3.2" transform="rotate(28 32 21.5)" fill={item.primaryColor} stroke="#C96482" strokeWidth="0.9" />
          <ellipse cx="22.5" cy="32" rx="5.4" ry="3.2" transform="rotate(-12 22.5 32)" fill={item.primaryColor} stroke="#C96482" strokeWidth="0.9" />
          <circle cx="24" cy="24" r="2.6" fill={item.accentColor} />
          <circle cx="33" cy="33" r="1.5" fill="#FFE082" />
        </g>
      )}
    </svg>
  );
}

export function StarlightAtelierPanel({
  rpg,
  coins,
  speechRate,
  previewOverride,
  onPreviewChange,
  onSelectAvatarStyle,
  onChangeOutfitLookMode,
  onToggleHideBattleHat,
  onEquipItem,
  onCraftCosmetic,
  onEquipCosmetic,
  onChangeHairColor,
  onOpenPartyQuest,
  onOpenFashionShow,
}: StarlightAtelierPanelProps) {
  const [studioStep, setStudioStep] = useState<AtelierStep>('base');
  const [selectedGenderTab, setSelectedGenderTab] = useState<AvatarGender>(
    rpg.avatarGender ?? 'female'
  );
  const [slotFilter, setSlotFilter] = useState<'all' | CosmeticSlot>('all');
  const [equipQuickSlot, setEquipQuickSlot] = useState<EquipSlot>('outfit');
  const [localPreviewMap, setLocalPreviewMap] = useState<AtelierPreviewMap>({});
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Word Forge Modal State
  const [forgingItem, setForgingItem] = useState<CosmeticDef | null>(null);
  const [forgeTasks, setForgeTasks] = useState<WordForgeChallenge[]>([]);
  const [forgeStep, setForgeStep] = useState<number>(0);
  const [forgeInput, setForgeInput] = useState<string>('');
  const [forgeHintOpen, setForgeHintOpen] = useState<boolean>(false);
  const [forgeMistakes, setForgeMistakes] = useState<number>(0);
  const [forgeError, setForgeError] = useState<string | null>(null);

  const speechTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedGenderTab(rpg.avatarGender ?? 'female');
  }, [rpg.avatarGender]);

  const previewSlotMap = previewOverride ?? localPreviewMap;
  const updatePreviewMap = (updater: (prev: AtelierPreviewMap) => AtelierPreviewMap) => {
    const next = updater(previewSlotMap);
    if (onPreviewChange) {
      onPreviewChange(next);
    } else {
      setLocalPreviewMap(next);
    }
  };

  useEffect(() => {
    return () => {
      if (speechTimerRef.current !== null) {
        window.clearTimeout(speechTimerRef.current);
        speechTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!forgingItem) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (speechTimerRef.current !== null) {
          window.clearTimeout(speechTimerRef.current);
          speechTimerRef.current = null;
        }
        setForgingItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [forgingItem]);

  const currentBaseStyle = getAvatarBaseStyleById(rpg.avatarBaseStyle);
  const genderStyles = useMemo(
    () => getAvatarStylesByGender(selectedGenderTab),
    [selectedGenderTab]
  );

  const hasPreview = Object.keys(previewSlotMap).length > 0;

  const filteredItems = useMemo(
    () =>
      slotFilter === 'all'
        ? COSMETIC_ITEMS
        : COSMETIC_ITEMS.filter((c) => c.slot === slotFilter),
    [slotFilter]
  );

  const quickEquipItems = useMemo(() => {
    return rpg.inventory
      .filter((item) => getEquipmentTemplate(item.templateId).slot === equipQuickSlot)
      .sort((a, b) => {
        const aEq = rpg.equipped[equipQuickSlot] === a.uid ? 1 : 0;
        const bEq = rpg.equipped[equipQuickSlot] === b.uid ? 1 : 0;
        if (aEq !== bEq) return bEq - aEq;
        return b.stars - a.stars;
      });
  }, [equipQuickSlot, rpg.equipped, rpg.inventory]);

  const checkCraftable = (item: CosmeticDef): { ok: boolean; missingText: string | null } => {
    if (coins < item.coinCost) {
      return { ok: false, missingText: `还差 ${item.coinCost - coins} 枫币` };
    }
    const keys: CraftMaterialKey[] = ['starRibbon', 'melodyCrystal', 'moonDew'];
    for (const key of keys) {
      const need = item.recipe[key] ?? 0;
      const have = rpg.materials?.[key] ?? 0;
      if (have < need) {
        return {
          ok: false,
          missingText: `还差 ${need - have} 个${CRAFT_MATERIAL_META[key].name}`,
        };
      }
    }
    return { ok: true, missingText: null };
  };

  const togglePreview = (item: CosmeticDef) => {
    updatePreviewMap((prev) => {
      if (prev[item.slot] === item.id) {
        const next = { ...prev };
        delete next[item.slot];
        return next;
      }
      return { ...prev, [item.slot]: item.id };
    });
  };

  const openWordForge = (item: CosmeticDef) => {
    const tasks = pickTwoForgeChallenges();
    setForgingItem(item);
    setForgeTasks(tasks);
    setForgeStep(0);
    setForgeInput('');
    setForgeHintOpen(false);
    setForgeMistakes(0);
    setForgeError(null);
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
    }
    if (tasks[0]) {
      speechTimerRef.current = window.setTimeout(() => {
        speechTimerRef.current = null;
        speakEnglish(tasks[0].answer, speechRate);
      }, 180);
    }
  };

  const closeWordForge = () => {
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    setForgingItem(null);
  };

  const handleForgeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgingItem) return;
    const currentTask = forgeTasks[forgeStep];
    if (!currentTask) return;

    const normalized = forgeInput
      .trim()
      .replace(/^[.,!?;:'"()（）\s]+|[.,!?;:'"()（）\s]+$/g, '')
      .toLowerCase();
    if (!normalized) {
      setForgeError('请先输入英文单词再提交。');
      return;
    }
    if (normalized === currentTask.answer.toLowerCase()) {
      audioEngine.playCorrect();
      setForgeError(null);
      if (forgeStep + 1 < forgeTasks.length) {
        const nextStep = forgeStep + 1;
        setForgeStep(nextStep);
        setForgeInput('');
        setForgeHintOpen(false);
        speakEnglish(forgeTasks[nextStep].answer, speechRate);
      } else {
        const perfect = forgeMistakes === 0;
        const res = onCraftCosmetic(forgingItem.id, perfect);
        if (res.ok) {
          audioEngine.playLevelUp();
          updatePreviewMap(() => ({}));
          setBannerMsg(res.message);
        } else {
          setBannerMsg(res.message);
        }
        closeWordForge();
      }
    } else {
      audioEngine.playWrong();
      setForgeMistakes((m) => m + 1);
      setForgeHintOpen(true);
      setForgeError(`拼写还差一点点，材料完全不会损失！提示：${currentTask.hintZh}`);
    }
  };

  const unlockedCount = rpg.unlockedCosmetics?.length ?? 0;

  return (
    <div className="space-y-5">
      {/* 2-Step Guided Switcher with Warm Storybook Atelier Backdrop */}
      <div className="relative overflow-hidden rounded-2xl border border-[#DCE5DA] bg-gradient-to-r from-[#5D3D2E] via-[#7A5140] to-[#563A32] p-4 shadow-2xs">
        <ScenicBackdropImage
          src={SCENIC_ART.atelierDressingStudio}
          alt="星光形象工坊试衣镜插画"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(36, 22, 18, 0.82) 0%, rgba(36, 22, 18, 0.58) 58%, rgba(36, 22, 18, 0.42) 100%)',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/92 p-1 shadow-xs backdrop-blur-xs">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setStudioStep('base');
              }}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                studioStep === 'base'
                  ? 'bg-[#1F8A5B] text-white shadow-xs'
                  : 'text-[#4D5F53] hover:text-[#1D2E25]'
              }`}
            >
              <UserRound className="h-3.5 w-3.5" />
              <span>01. 选性别与基础形象</span>
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setStudioStep('wardrobe');
              }}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                studioStep === 'wardrobe'
                  ? 'bg-[#C85A7C] text-white shadow-xs'
                  : 'text-[#4D5F53] hover:text-[#1D2E25]'
              }`}
            >
              <Shirt className="h-3.5 w-3.5" />
              <span>02. 服饰与饰品搭配</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl bg-black/38 px-3.5 py-2 text-xs text-[#FFF6EB] backdrop-blur-xs">
              当前形象：
              <strong className="font-bold text-white">
                {AVATAR_GENDER_META[rpg.avatarGender ?? 'female'].label} · {currentBaseStyle.name}
              </strong>
            </div>
            {onOpenFashionShow && (
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  onOpenFashionShow();
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D98218] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#BE6D11] whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>去主题穿搭秀 T 台 →</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Celebration / Notice Banner */}
      {bannerMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#B8DEC7] bg-[#ECF8F0] px-4 py-3 text-xs font-bold text-[#166642]">
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{bannerMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            aria-label="关闭提示"
            className="text-[#166642] hover:opacity-75"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Compact Mobile Live Mirror (desktop already mirrors live on the left CharacterHub sidebar) */}
      <div className="relative flex flex-col items-center overflow-hidden rounded-2xl border border-[#DCE5DA] bg-[#FAFDF9] p-4 text-center lg:hidden">
        <ScenicBackdropImage
          src={SCENIC_ART.atelierDressingStudio}
          alt="星光工坊镜前背景"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-22"
        />
        <div className="relative z-10 flex flex-col items-center">
          <HeroPaperDoll
            rpg={rpg}
            size={148}
            previewOverride={hasPreview ? previewSlotMap : undefined}
          />
          <p className="mt-1 rounded-lg bg-white/85 px-3 py-0.5 text-xs font-semibold text-[#1D2E25]">
            {AVATAR_GENDER_META[rpg.avatarGender ?? 'female'].label} · {currentBaseStyle.name}
          </p>
          {hasPreview && (
            <div className="mt-1.5 flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#7B4FA6]">正在试穿预览</span>
              <button
                type="button"
                onClick={() => updatePreviewMap(() => ({}))}
                className="font-bold text-[#1D2E25] underline underline-offset-2"
              >
                恢复当前穿搭
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── STEP 1: GENDER & BASE STYLE SELECTION ──────────────────────────── */}
      {studioStep === 'base' && (
        <div className="space-y-5">
          {/* Gender Selection Cards */}
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                第一步：选择角色性别
              </h2>
              <span className="text-xs text-[#586B60]">
                随时可免费切换，不影响等级、装备与已解锁饰品
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(['female', 'male'] as const).map((g) => {
                const meta = AVATAR_GENDER_META[g];
                const isViewing = selectedGenderTab === g;
                const isEquippedGender = (rpg.avatarGender ?? 'female') === g;
                const sampleOverride: HeroPreviewOverride = {
                  avatarGender: g,
                  avatarBaseStyle: meta.defaultStyleId,
                  hairColor: getAvatarBaseStyleById(meta.defaultStyleId).recommendedHairColor,
                  outfitLookMode: 'base_style',
                  hideBattleHat: true,
                  hideWeapon: true,
                  hideCape: true,
                  hairpiece: null,
                  wing: null,
                  aura: null,
                };
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedGenderTab(g);
                      if (rpg.avatarGender !== g) {
                        onSelectAvatarStyle(g, meta.defaultStyleId, true);
                      }
                    }}
                    className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-all ${
                      isViewing
                        ? 'border-[#1F8A5B] bg-[#F2FBF5]'
                        : 'border-[#DCE5DA] bg-[#FAFDF9] hover:border-[#B6CBB9]'
                    }`}
                  >
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E5EDE4]">
                      <HeroPaperDoll
                        rpg={rpg}
                        size={76}
                        showMedal={false}
                        previewOverride={sampleOverride}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-extrabold text-[#1D2E25]">
                          {meta.label}
                        </span>
                        {isEquippedGender && (
                          <span className="flex items-center gap-0.5 text-xs font-bold text-[#1F8A5B] whitespace-nowrap">
                            <Check className="h-3.5 w-3.5" />
                            当前
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#586B60]">{meta.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Base Style Presets under Selected Gender */}
          <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#1D2E25]">
                第二步：挑选「{AVATAR_GENDER_META[selectedGenderTab].label}」基础形象
              </h2>
              <span className="text-xs text-[#586B60]">
                点击即可即时切换发型、眼妆与服装轮廓
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {genderStyles.map((style) => {
                const isSelected = rpg.avatarBaseStyle === style.id;
                const stylePreview: HeroPreviewOverride = {
                  avatarGender: style.gender,
                  avatarBaseStyle: style.id,
                  hairColor: style.recommendedHairColor,
                  outfitLookMode: 'base_style',
                  hideBattleHat: true,
                  hideWeapon: true,
                  hideCape: true,
                  hairpiece: null,
                  wing: null,
                  aura: null,
                };
                return (
                  <div
                    key={style.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? 'border-[#1F8A5B] bg-[#F2FBF5]'
                        : 'border-[#DCE5DA] bg-white hover:border-[#B6CBB9]'
                    }`}
                  >
                    <div>
                      <div className="flex flex-col items-center rounded-xl border border-[#E6EEE5] bg-[#FAFDF9] py-2.5">
                        <HeroPaperDoll
                          rpg={rpg}
                          size={122}
                          showMedal={false}
                          previewOverride={stylePreview}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                          {style.name}
                        </h3>
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                          style={{ backgroundColor: style.signaturePrimaryColor }}
                          title="主题代表色"
                        />
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-[#1F8A5B]">
                        {style.tagline}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#586B60]">
                        {style.desc}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playCorrect();
                        onSelectAvatarStyle(style.gender, style.id, true);
                        setBannerMsg(
                          `已选定基础形象「${AVATAR_GENDER_META[style.gender].label} · ${style.name}」，现在可以去自由搭配发色、外衣与星光饰品啦！`
                        );
                      }}
                      className={`mt-4 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors ${
                        isSelected
                          ? 'border border-[#1F8A5B] bg-white text-[#1F8A5B]'
                          : 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>已选用此基础形象</span>
                        </>
                      ) : (
                        <span>选用此基础形象</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Proceed to Step 2 CTA */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECF1EB] pt-4">
              <p className="text-xs text-[#586B60]">
                选好基础形象后，点击右侧按钮开始自由搭配发色、外衣、头饰、翅膀与光环。
              </p>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setStudioStep('wardrobe');
                }}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C85A7C] px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#AE4868] whitespace-nowrap shrink-0"
              >
                <span>已选「{currentBaseStyle.name}」· 去搭配服饰</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ── STEP 2: OUTFIT, HAIR COLOR & STARLIGHT COSMETICS STYLING ───────── */}
      {studioStep === 'wardrobe' && (
        <div className="space-y-5">
          {/* Desktop Preview Notice Strip */}
          {hasPreview && (
            <div className="hidden items-center justify-between gap-3 rounded-xl border border-[#D4C3E8] bg-[#F8F4FC] px-4 py-2.5 text-xs lg:flex">
              <span className="font-semibold text-[#6F4399]">
                左侧角色立绘正在实时试穿预览中，你可以自由搭配头饰、背饰与光环！
              </span>
              <button
                type="button"
                onClick={() => updatePreviewMap(() => ({}))}
                className="font-bold text-[#1D2E25] underline underline-offset-2"
              >
                恢复当前穿搭
              </button>
            </div>
          )}

          {/* Appearance Display Toggles (Base Style Colors vs Equipment Colors + Hat Visibility) */}
          <div className="rounded-2xl border border-[#DCE5DA] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                  基础形象穿搭偏好（仅改变外观，100% 保留全部装备属性）
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  基础形象：{AVATAR_GENDER_META[rpg.avatarGender ?? 'female'].label} · {currentBaseStyle.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setStudioStep('base');
                }}
                className="text-xs font-bold text-[#1F8A5B] hover:underline whitespace-nowrap shrink-0"
              >
                更换性别/基础形象 →
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Outfit Color Mode Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5EDE4] bg-[#FAFDF9] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2E25]">
                    <Palette className="h-3.5 w-3.5 text-[#C85A7C]" />
                    <span>服装配色风格</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#586B60]">
                    {rpg.outfitLookMode === 'equipment'
                      ? '当前使用已穿戴外衣装备的配色'
                      : '当前展示基础形象专属主题原色'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#E8EFE7] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onChangeOutfitLookMode('base_style');
                    }}
                    className={`rounded-md px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                      rpg.outfitLookMode !== 'equipment'
                        ? 'bg-white text-[#1D2E25] shadow-xs'
                        : 'text-[#586B60]'
                    }`}
                  >
                    主题原色
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onChangeOutfitLookMode('equipment');
                    }}
                    className={`rounded-md px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                      rpg.outfitLookMode === 'equipment'
                        ? 'bg-white text-[#1D2E25] shadow-xs'
                        : 'text-[#586B60]'
                    }`}
                  >
                    装备配色
                  </button>
                </div>
              </div>

              {/* Battle Hat Visibility Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5EDE4] bg-[#FAFDF9] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2E25]">
                    {rpg.hideBattleHat ? (
                      <EyeOff className="h-3.5 w-3.5 text-[#1F8A5B]" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 text-[#1F8A5B]" />
                    )}
                    <span>战斗帽子显示</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#586B60]">
                    {rpg.hideBattleHat
                      ? '已隐藏装备帽，清爽展示基础发型与星光头饰'
                      : '正在显示当前装备帽子（穿戴星光头饰时优先显示头饰）'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    onToggleHideBattleHat(!rpg.hideBattleHat);
                  }}
                  className={`min-h-[34px] shrink-0 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    rpg.hideBattleHat
                      ? 'border-[#1F8A5B] bg-[#EDF7E8] text-[#176442]'
                      : 'border-[#D7E2D6] bg-white text-[#4D5F53]'
                  }`}
                >
                  {rpg.hideBattleHat ? '展示发型中' : '显示装备帽'}
                </button>
              </div>
            </div>
          </div>

          {/* Top Studio Controls: Hair Color + Material Inventory */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Hair Color Picker */}
            <div className="rounded-2xl border border-[#DCE5DA] bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                  免费发色切换
                </h3>
                <span className="text-[11px] text-[#586B60]">即时同步立绘与地图角色</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {HAIR_COLOR_PRESETS.map((preset) => {
                  const active =
                    (rpg.hairColor ?? '#5C3D2E').toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onChangeHairColor(preset.hex);
                        audioEngine.playCorrect();
                      }}
                      className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#1F8A5B] bg-[#F1FAF5] text-[#1D2E25]'
                          : 'border-[#DCE5DA] bg-white text-[#4D5F53] hover:border-[#B6CBB9]'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Crafting Material Inventory */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#DCE5DA] bg-white p-4">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                    工坊原料库存
                  </h3>
                  <span className="text-xs font-bold text-[#B86A0E] tabular-nums">
                    已收藏 {unlockedCount} / {COSMETIC_ITEMS.length} · 枫币 {coins}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(['starRibbon', 'melodyCrystal', 'moonDew'] as const).map((key) => {
                    const meta = CRAFT_MATERIAL_META[key];
                    const count = rpg.materials?.[key] ?? 0;
                    return (
                      <div
                        key={key}
                        title={meta.sourceHint}
                        className="flex flex-col items-center rounded-xl border border-black/5 px-2 py-2.5 text-center"
                        style={{ backgroundColor: meta.softBg }}
                      >
                        <MaterialIcon materialKey={key} size={38} />
                        <div className="mt-1 text-[11px] font-bold" style={{ color: meta.color }}>
                          {meta.name}
                        </div>
                        <div
                          className="font-display text-base font-extrabold leading-tight tabular-nums"
                          style={{ color: meta.color }}
                        >
                          ×{count}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenPartyQuest}
                className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#C85A7C] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#AE4868]"
              >
                <Users className="h-4 w-4" />
                <span>去主题组队副本收集更多原料</span>
              </button>
            </div>
          </div>

          {/* Quick Wardrobe Equipment Swap (Owned Outfits / Hats / Capes / Weapons) */}
          <div className="rounded-2xl border border-[#DCE5DA] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#1D2E25]">
                  背包服饰快换（已拥有的外衣 / 帽子 / 披风 / 武器）
                </h3>
                <p className="mt-0.5 text-xs text-[#586B60]">
                  切换外衣会自动同步为装备配色；切换帽子会自动展示帽饰，让基础形象与装备无缝搭配。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#DCE5DA] bg-[#F5F9F5] p-1">
                {(['outfit', 'hat', 'cape', 'weapon'] as EquipSlot[]).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setEquipQuickSlot(slot)}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                      equipQuickSlot === slot
                        ? 'bg-white text-[#1D2E25] shadow-xs'
                        : 'text-[#586B60] hover:text-[#1D2E25]'
                    }`}
                  >
                    {EQUIP_SLOT_LABELS[slot]}
                  </button>
                ))}
              </div>
            </div>

            {quickEquipItems.length === 0 ? (
              <p className="mt-3 rounded-xl bg-[#F8FAF7] px-4 py-3 text-xs text-[#586B60]">
                当前还没有该部位的服饰装备，打怪、挑战 Boss 或在冒险商店兑换即可丰富衣橱！
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {quickEquipItems.map((item) => {
                  const tpl = getEquipmentTemplate(item.templateId);
                  const rarity = RARITY_META[tpl.rarity];
                  const equipped = rpg.equipped[equipQuickSlot] === item.uid;
                  return (
                    <div
                      key={item.uid}
                      className={`item-card-lift flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 ${
                        equipped
                          ? 'border-[#1F8A5B] bg-[#F2FBF5]'
                          : 'border-[#DCE5DA] bg-[#FAFDF9] hover:bg-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <EquipmentIcon template={tpl} stars={item.stars} size={42} />
                        <div className="min-w-0">
                          <p
                            className="truncate text-xs font-extrabold"
                            style={{ color: rarity.textColor }}
                          >
                            {tpl.name}
                          </p>
                          <p className="text-[11px] text-[#586B60] tabular-nums">
                            {rarity.label}
                            {item.stars > 0 ? ` · ★${item.stars}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={equipped}
                        onClick={() => {
                          audioEngine.playCorrect();
                          onEquipItem(item.uid);
                          if (equipQuickSlot === 'outfit') {
                            onChangeOutfitLookMode('equipment');
                          } else if (equipQuickSlot === 'hat' && rpg.hideBattleHat) {
                            onToggleHideBattleHat(false);
                          }
                        }}
                        className={`min-h-[34px] shrink-0 rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                          equipped
                            ? 'bg-[#D6F5E3] text-[#176442]'
                            : 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                        }`}
                      >
                        {equipped ? '穿戴中' : '换上'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Wardrobe & Word-Forge Cosmetics */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#1D2E25]">
                  星光工坊 · 装扮饰品与词灵锻造
                </h2>
                <p className="text-xs text-[#586B60]">
                  点击「试穿」可在立绘实时预览；通过 2 道英语词形锻造题即可亲手制作，零失误额外返还 25% 枫币与 80 EXP！
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#DCE5DA] bg-[#F5F9F5] p-1">
                {(
                  [
                    { id: 'all', label: `全部 (${COSMETIC_ITEMS.length})` },
                    { id: 'hairpiece', label: '头饰' },
                    { id: 'wing', label: '背饰' },
                    { id: 'aura', label: '光环' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSlotFilter(tab.id)}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      slotFilter === tab.id
                        ? 'bg-white text-[#1D2E25] shadow-xs'
                        : 'text-[#586B60] hover:text-[#1D2E25]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {filteredItems.map((item) => {
                const unlocked = rpg.unlockedCosmetics?.includes(item.id) ?? false;
                const equipped = rpg.equippedCosmetics?.[item.slot] === item.id;
                const previewing = previewSlotMap[item.slot] === item.id;
                const rarity = RARITY_LABELS[item.rarity];
                const craftCheck = checkCraftable(item);

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                      equipped
                        ? 'border-[#1F8A5B] bg-[#F5FBF7]'
                        : 'border-[#DCE5DA] bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-start gap-3">
                        <CosmeticThumb item={item} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="truncate font-display text-sm font-extrabold text-[#1D2E25]">
                              {item.name}
                            </h3>
                            <span
                              className="shrink-0 text-[11px] font-bold"
                              style={{ color: rarity.color }}
                            >
                              {SLOT_LABELS[item.slot]} · {rarity.label}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#586B60]">
                            {item.desc}
                          </p>
                        </div>
                      </div>

                      {/* Recipe Costs */}
                      {!unlocked && (
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#ECF1EB] pt-2.5 text-[11px] font-semibold tabular-nums">
                          {(['starRibbon', 'melodyCrystal', 'moonDew'] as const)
                            .filter((k) => (item.recipe[k] ?? 0) > 0)
                            .map((k) => {
                              const need = item.recipe[k] ?? 0;
                              const have = rpg.materials?.[k] ?? 0;
                              const enough = have >= need;
                              return (
                                <span
                                  key={k}
                                  className={enough ? 'text-[#1F8A5B]' : 'text-[#B34B5E]'}
                                >
                                  {CRAFT_MATERIAL_META[k].name} {have}/{need}
                                </span>
                              );
                            })}
                          <span className={coins >= item.coinCost ? 'text-[#B86A0E]' : 'text-[#B34B5E]'}>
                            {item.coinCost} 枫币
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Card Actions */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => togglePreview(item)}
                        className={`flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          previewing
                            ? 'border-[#7B4FA6] bg-[#F5EFFB] text-[#6A3F94]'
                            : 'border-[#D7E2D6] bg-white text-[#4D5F53] hover:text-[#1D2E25]'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{previewing ? '预览中' : '试穿'}</span>
                      </button>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            onEquipCosmetic(item.slot, equipped ? null : item.id);
                            audioEngine.playCorrect();
                          }}
                          className={`flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                            equipped
                              ? 'border border-[#1F8A5B] bg-white text-[#1F8A5B] hover:bg-[#F1FAF5]'
                              : 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{equipped ? '穿戴中 · 点击卸下' : '换上这件装扮'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!craftCheck.ok}
                          onClick={() => openWordForge(item)}
                          className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D98218] px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#B86A0E] disabled:cursor-not-allowed disabled:bg-[#E4E9E3] disabled:text-[#7B8B80]"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          <span>
                            {craftCheck.ok ? '单词锻造制作' : craftCheck.missingText}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── WORD FORGE CRAFTING MODAL ─────────────────────────────────────── */}
      {forgingItem && forgeTasks[forgeStep] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#122018]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`单词锻造制作 ${forgingItem.name}`}
        >
          <div className="animate-pop-in flex max-h-[84dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-2xl border border-[#DCE5DA] bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#ECF1EB] bg-[#FAFDF9] px-5 py-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#D98218]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    星光词灵锻造 · 第 {forgeStep + 1} / {forgeTasks.length} 步
                  </span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-extrabold text-[#1D2E25]">
                  正在制作「{forgingItem.name}」
                </h3>
              </div>
              <button
                type="button"
                onClick={closeWordForge}
                aria-label="关闭锻造窗口"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D7E2D6] bg-white text-[#586B60] hover:text-[#1D2E25]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleForgeSubmit} className="overflow-y-auto p-5">
              <div className="rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1F8A5B]">
                    {forgeTasks[forgeStep].kindLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(forgeTasks[forgeStep].answer, speechRate)}
                    className="flex items-center gap-1 font-semibold text-[#1D2E25] hover:text-[#1F8A5B]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>听读音</span>
                  </button>
                </div>

                <p className="mt-2 font-display text-base font-extrabold text-[#1D2E25]">
                  {forgeTasks[forgeStep].promptZh}
                </p>
                {forgeTasks[forgeStep].baseWord.toLowerCase() !==
                  forgeTasks[forgeStep].answer.toLowerCase() && (
                  <p className="mt-1.5 font-display text-sm font-bold text-[#4A579E]">
                    原词：{forgeTasks[forgeStep].baseWord} → ？
                  </p>
                )}
                <p className="mt-1 text-xs text-[#586B60]">
                  音标：{forgeTasks[forgeStep].phonetic} · 释义：{forgeTasks[forgeStep].meaningZh}
                </p>

                {forgeHintOpen && (
                  <p className="mt-2.5 text-xs font-semibold text-[#7B4FA6]">
                    小提示：{forgeTasks[forgeStep].hintZh}
                  </p>
                )}
              </div>

              <div className="mt-4">
                <label className="block text-xs font-semibold text-[#4D5F53]">
                  输入英文单词完成锻造（答错不会损耗原料）
                </label>
                <input
                  type="text"
                  autoFocus
                  value={forgeInput}
                  onChange={(e) => setForgeInput(e.target.value)}
                  placeholder="在这里拼写英文答案…"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD8CB] bg-white px-4 font-display text-base font-bold text-[#1D2E25] focus:border-[#1F8A5B] focus:outline-none"
                />
              </div>

              {forgeError && (
                <p className="mt-2 text-xs font-semibold text-[#C94A38]">{forgeError}</p>
              )}

              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setForgeHintOpen(true)}
                  className="flex min-h-[44px] items-center gap-1 text-xs font-semibold text-[#586B60] hover:text-[#1D2E25]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>查看拼写提示</span>
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-[#1F8A5B] px-6 text-sm font-extrabold text-white hover:bg-[#176F48]"
                >
                  {forgeStep + 1 < forgeTasks.length ? '确认 · 进入下一步' : '完成锻造并换上！'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
