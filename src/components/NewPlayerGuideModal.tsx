import { useEffect } from 'react';
import { Check, Play, Sparkles, X } from 'lucide-react';
import type { AvatarBaseStyleId, AvatarGender, RpgState } from '../types';
import {
  AVATAR_GENDER_META,
  getAvatarStylesByGender,
  HAIR_COLOR_PRESETS,
} from '../data/partyAtelierData';
import { HeroPaperDoll } from './HeroPaperDoll';
import { audioEngine } from '../utils/audio';

interface NewPlayerGuideModalProps {
  open: boolean;
  rpg: RpgState;
  onSelectAvatarStyle: (
    gender: AvatarGender,
    styleId: AvatarBaseStyleId,
    syncRecommendedHair?: boolean
  ) => void;
  onChangeHairColor: (hex: string) => void;
  onStartFirstAdventure: () => void;
  onDismiss: () => void;
}

export function NewPlayerGuideModal({
  open,
  rpg,
  onSelectAvatarStyle,
  onChangeHairColor,
  onStartFirstAdventure,
  onDismiss,
}: NewPlayerGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  const currentGender: AvatarGender = rpg.avatarGender ?? 'female';
  const currentStyleId: AvatarBaseStyleId =
    rpg.avatarBaseStyle ?? AVATAR_GENDER_META[currentGender].defaultStyleId;
  const styles = getAvatarStylesByGender(currentGender);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18261E]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="选好形象 30 秒开玩"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div className="animate-pop-in w-full max-w-xl overflow-hidden rounded-3xl border border-[#CBE0D2] bg-white shadow-2xl">
        {/* Clean Header */}
        <div className="flex items-center justify-between border-b border-[#ECF3EC] bg-gradient-to-r from-[#EFF9F2] via-[#FAFDF9] to-[#FFF9EC] px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#1F8A5B]">
            <Sparkles className="h-4 w-4" />
            <span>欢迎来到《语境浮岛》· 30 秒轻松启程</span>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onDismiss();
            }}
            aria-label="关闭欢迎窗口"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6A7B70] hover:bg-white hover:text-[#1D2E25]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="font-display text-xl font-extrabold text-[#1D2E25] sm:text-2xl">
            选一个你喜欢的冒险形象，直接开玩！
          </h2>

          {/* Interactive Avatar Stage + 1-Tap Customization */}
          <div className="mt-4 grid items-center gap-5 rounded-2xl border border-[#E1ECE3] bg-[#F7FBF8] p-4 sm:grid-cols-[152px_1fr]">
            {/* Live Paper Doll Preview */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#D8E7DC] bg-gradient-to-b from-[#EAF7F0] via-[#F5FBF7] to-[#E6F2DC] py-4">
              <HeroPaperDoll rpg={rpg} size={116} showMedal={false} />
              <span className="mt-1.5 text-xs font-bold text-[#1F8A5B]">
                Lv.1 新手冒险家
              </span>
            </div>

            {/* Gender, 3 Starter Styles & Hair Swatches */}
            <div className="space-y-3">
              {/* Gender Toggle */}
              <div>
                <div className="mb-1.5 text-xs font-bold text-[#4D5F53]">1. 选择角色</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['female', 'male'] as AvatarGender[]).map((g) => {
                    const active = currentGender === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          onSelectAvatarStyle(g, AVATAR_GENDER_META[g].defaultStyleId, true);
                        }}
                        className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-[#1F8A5B] bg-[#1F8A5B] text-white'
                            : 'border-[#D7E2D6] bg-white text-[#1D2E25] hover:border-[#1F8A5B]'
                        }`}
                      >
                        {g === 'female' ? '女生冒险家' : '男生冒险家'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Starter Outfit Styles */}
              <div>
                <div className="mb-1.5 text-xs font-bold text-[#4D5F53]">2. 挑一套初始穿搭</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {styles.map((style) => {
                    const active = currentStyleId === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          audioEngine.playClick();
                          onSelectAvatarStyle(currentGender, style.id, true);
                        }}
                        className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#1F8A5B] bg-[#E8F7EE] text-[#156440]'
                            : 'border-[#D7E2D6] bg-white text-[#4D5F53] hover:border-[#9EC4AD]'
                        }`}
                      >
                        {style.name.replace('风', '')}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Hair Color Swatches */}
              <div>
                <div className="mb-1.5 text-xs font-bold text-[#4D5F53]">3. 换个发色</div>
                <div className="flex flex-wrap items-center gap-2">
                  {HAIR_COLOR_PRESETS.map((preset) => {
                    const active =
                      (rpg.hairColor ?? '').toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.name}
                        aria-label={`选择发色：${preset.name}`}
                        onClick={() => {
                          audioEngine.playClick();
                          onChangeHairColor(preset.hex);
                        }}
                        className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 ${
                          active
                            ? 'border-[#1F8A5B] ring-2 ring-[#1F8A5B]/30'
                            : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      >
                        {active && <Check className="h-3.5 w-3.5 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 1-Sentence Crystal Clear How-To-Play */}
          <div className="mt-4 rounded-2xl border border-[#E7D8B6] bg-[#FFFBF0] px-4 py-3 text-xs leading-relaxed text-[#5C4415] sm:text-sm">
            <strong className="text-[#8F5B08]">超简单玩法：</strong>
            看画面上方的中文意思，<strong>直接点屏幕里对应的英文词怪就能打怪！</strong>
            30 秒打通 3 个热身词，立刻升到 <strong>Lv.2</strong> 解锁换装工坊与更多浮岛。
          </div>

          {/* Primary & Secondary Actions */}
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onStartFirstAdventure();
              }}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1F8A5B] px-6 py-3 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#176F48]"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>立刻开始第 1 关（3 词轻松热身）</span>
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onDismiss();
              }}
              className="min-h-[48px] rounded-2xl border border-[#D7E2D6] bg-white px-5 py-3 text-xs font-bold text-[#586B60] transition-colors hover:bg-[#F5F9F5] hover:text-[#1D2E25] whitespace-nowrap"
            >
              我先自己逛地图
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
