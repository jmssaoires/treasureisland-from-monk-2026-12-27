import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Languages,
  Lock,
  Sparkles,
  Store,
  UtensilsCrossed,
  Volume2,
} from 'lucide-react';
import type {
  CafeCustomerDef,
  CafeDishDef,
  CafeFlavorTag,
  CafeServiceReplyOption,
  RpgState,
  WeatherId,
} from '../types';
import {
  CAFE_CUSTOMERS,
  CAFE_DISHES,
  getCafePrestigeInfo,
  WEATHER_BY_ID,
} from '../data/deepExpansionData';
import { computeTreehouseCozyScore } from '../utils/rpgEngine';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { MaterialIcon } from './GameItemIcon';

export interface CafeShiftCompletePayload {
  customersServed: number;
  perfectCount: number;
  earnedCoins: number;
  earnedRep: number;
  earnedExp: number;
  earnedBiscuits: number;
  earnedStarRibbon: number;
}

export interface CafeShiftCompleteSummary {
  leveledUp: boolean;
  newLevel: number;
  cafeLvBefore: number;
  cafeLvAfter: number;
}

interface TreehouseCafePanelProps {
  rpg: RpgState;
  coins: number;
  activeWeatherId: WeatherId;
  speechRate: number;
  onUnlockDish: (dishId: string) => { ok: boolean; reason?: string };
  onCompleteShift: (payload: CafeShiftCompletePayload) => CafeShiftCompleteSummary;
  onShowNotice: (text: string, tone?: 'ok' | 'warn') => void;
}

const FLAVOR_LABEL: Record<CafeFlavorTag, string> = {
  warm: '温热',
  sweet: '香甜',
  fruity: '果香',
  floral: '花香',
  crispy: '酥脆',
  creamy: '奶香',
};

function DishMiniIcon({ dish }: { dish: CafeDishDef }) {
  const c = dish.accentColor;
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="12" fill="#FAF6EE" stroke="#E5DEC9" strokeWidth="1.5" />
      {dish.id === 'cafe_honey_tea' && (
        <g>
          <path d="M14 21 H31 V30 C31 34, 27 36, 22.5 36 C18 36, 14 34, 14 30 Z" fill="#FFFDF9" stroke={c} strokeWidth="2" />
          <path d="M31 23 C36 23, 36 30, 31 30" fill="none" stroke={c} strokeWidth="2" />
          <ellipse cx="22.5" cy="21" rx="8.5" ry="2.6" fill="#D98218" />
          <path d="M19 16 Q17 12 20 9" fill="none" stroke="#C98A4B" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M25 16 Q27 12 24 9" fill="none" stroke="#C98A4B" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {dish.id === 'cafe_berry_muffin' && (
        <g>
          <polygon points="15,26 33,26 30,37 18,37" fill="#D9A86C" stroke="#8C592D" strokeWidth="1.6" />
          <path d="M13 26 C13 15, 35 15, 35 26 Z" fill="#E8A96B" stroke="#8C592D" strokeWidth="1.6" />
          <circle cx="20" cy="21" r="2.6" fill="#C85A7C" />
          <circle cx="28" cy="20" r="2.6" fill="#4F6EC2" />
          <circle cx="24" cy="17" r="2.2" fill="#E05268" />
        </g>
      )}
      {dish.id === 'cafe_sakura_latte' && (
        <g>
          <rect x="16" y="16" width="16" height="21" rx="4" fill="#FDE8EE" stroke={c} strokeWidth="1.8" />
          <path d="M15 17 C16 11, 32 11, 33 17 Z" fill="#FFFFFF" stroke="#E8B2C4" strokeWidth="1.4" />
          <circle cx="24" cy="14" r="3" fill="#F29BB4" />
          <line x1="28" y1="9" x2="25" y2="17" stroke="#C85A7C" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {dish.id === 'cafe_star_pudding' && (
        <g>
          <ellipse cx="24" cy="36" rx="13" ry="3.5" fill="#FFFDF9" stroke="#C9A87C" strokeWidth="1.4" />
          <path d="M14 35 L17 20 C19 16, 29 16, 31 20 L34 35 Z" fill="#FCE39D" stroke="#B87A1E" strokeWidth="1.6" />
          <path d="M17 20 C19 15, 29 15, 31 20 C28 22, 26 24, 24 21 C22 24, 19 22, 17 20 Z" fill="#A65A1A" />
          <circle cx="24" cy="13" r="2.2" fill="#F4C542" />
        </g>
      )}
      {dish.id === 'cafe_moon_matcha' && (
        <g>
          <circle cx="24" cy="26" r="11" fill="#6BB57B" stroke="#2E7D4F" strokeWidth="1.8" />
          <circle cx="24" cy="26" r="7.2" fill="#FFFDF7" />
          <path d="M24 21 A5 5 0 1 1 20 28 A3 3 0 1 1 24 25" fill="none" stroke="#3F915B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="13" r="2.6" fill="#FCE08A" />
        </g>
      )}
      {dish.id === 'cafe_caramel_waffle' && (
        <g>
          <rect x="13" y="15" width="22" height="20" rx="5" fill="#E3A552" stroke="#8C5318" strokeWidth="1.8" />
          <line x1="20" y1="16" x2="20" y2="34" stroke="#A66521" strokeWidth="1.5" />
          <line x1="28" y1="16" x2="28" y2="34" stroke="#A66521" strokeWidth="1.5" />
          <line x1="14" y1="22" x2="34" y2="22" stroke="#A66521" strokeWidth="1.5" />
          <line x1="14" y1="28" x2="34" y2="28" stroke="#A66521" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="3.2" fill="#FFF7D4" />
        </g>
      )}
      {dish.id === 'cafe_rainbow_tart' && (
        <g>
          <path d="M12 27 L36 27 L33 36 L15 36 Z" fill="#D9A362" stroke="#8C592D" strokeWidth="1.6" />
          <ellipse cx="24" cy="26" rx="12" ry="4" fill="#FFF7E3" />
          <circle cx="17" cy="24" r="3" fill="#E65C6E" />
          <circle cx="22" cy="22" r="3" fill="#F2B84B" />
          <circle cx="27" cy="22" r="3" fill="#5BB57A" />
          <circle cx="31" cy="24" r="3" fill="#5A87D1" />
        </g>
      )}
      {dish.id === 'cafe_cloud_souffle' && (
        <g>
          <ellipse cx="24" cy="36" rx="13" ry="3.5" fill="#FFFDF9" stroke="#B8A2CC" strokeWidth="1.4" />
          <path d="M14 27 C14 15, 34 15, 34 27 L33 35 L15 35 Z" fill="#FFF8E8" stroke="#C9A875" strokeWidth="1.6" />
          <circle cx="19" cy="21" r="4.5" fill="#FFFDF9" />
          <circle cx="24" cy="18" r="5" fill="#FFFDF9" />
          <circle cx="29" cy="21" r="4.5" fill="#FFFDF9" />
          <text x="24" y="15" textAnchor="middle" fill="#9D7CE0" fontSize="9" fontWeight="800">✦</text>
        </g>
      )}
    </svg>
  );
}

function CustomerPortrait({ customer }: { customer: CafeCustomerDef }) {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#FAF6EE" stroke={customer.avatarColor} strokeWidth="2.4" />
      {/* Shoulders */}
      <path d="M15 56 C18 44, 46 44, 49 56 Z" fill={customer.avatarColor} />
      {/* Collar */}
      <path d="M25 46 L32 52 L39 46 Z" fill="#FFFDF9" />
      {/* Face */}
      <circle cx="32" cy="30" r="14" fill="#FDE3CF" stroke="#2D231E" strokeWidth="1.6" />
      {/* Hair cap */}
      <path d="M18 28 C19 14, 45 14, 46 28 C41 23, 36 22, 32 25 C28 22, 23 23, 18 28 Z" fill={customer.avatarColor} />
      {/* VIP Crown or Ribbon */}
      {customer.weatherExclusive && (
        <polygon points="24,15 27,8 32,12 37,8 40,15" fill={customer.accentColor} stroke="#8C5918" strokeWidth="1.2" />
      )}
      {/* Eyes & smile */}
      <circle cx="27" cy="31" r="2" fill="#231F20" />
      <circle cx="37" cy="31" r="2" fill="#231F20" />
      <circle cx="27.6" cy="30.2" r="0.7" fill="#FFFFFF" />
      <circle cx="37.6" cy="30.2" r="0.7" fill="#FFFFFF" />
      <ellipse cx="22.5" cy="34.5" rx="2.4" ry="1.3" fill="#F59BA4" opacity="0.6" />
      <ellipse cx="41.5" cy="34.5" rx="2.4" ry="1.3" fill="#F59BA4" opacity="0.6" />
      <path d="M29 36.5 Q32 39 35 36.5" fill="none" stroke="#8C4E3B" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface ServedRecord {
  customer: CafeCustomerDef;
  dish: CafeDishDef;
  matchTier: 'exact' | 'flavor' | 'standard';
  weatherBoosted: boolean;
  reply: CafeServiceReplyOption;
  coinsEarned: number;
  repEarned: number;
}

export function TreehouseCafePanel({
  rpg,
  coins,
  activeWeatherId,
  speechRate,
  onUnlockDish,
  onCompleteShift,
  onShowNotice,
}: TreehouseCafePanelProps) {
  const cafe = rpg.treehouseCafe ?? {
    reputation: 0,
    unlockedDishIds: CAFE_DISHES.filter((d) => d.starter).map((d) => d.id),
    totalServed: 0,
    totalRevenue: 0,
    lastShiftDate: '',
    shiftsToday: 0,
  };
  const mats = rpg.materials ?? { starRibbon: 0, melodyCrystal: 0, moonDew: 0 };
  const weatherDef = WEATHER_BY_ID[activeWeatherId];
  const prestige = getCafePrestigeInfo(cafe.reputation);
  const cozyScore = useMemo(() => computeTreehouseCozyScore(rpg.treehouse), [rpg.treehouse]);
  const cozyTipPct = Math.min(25, Math.floor(cozyScore / 10) * 2);

  const weatherVipCustomer = useMemo(
    () => CAFE_CUSTOMERS.find((c) => c.weatherExclusive === activeWeatherId) ?? null,
    [activeWeatherId]
  );

  const unlockedDishes = useMemo(
    () => CAFE_DISHES.filter((d) => cafe.unlockedDishIds.includes(d.id)),
    [cafe.unlockedDishIds]
  );

  // Active 3-customer shift state
  const [shiftQueue, setShiftQueue] = useState<CafeCustomerDef[] | null>(null);
  const [customerIdx, setCustomerIdx] = useState(0);
  const [selectedDish, setSelectedDish] = useState<CafeDishDef | null>(null);
  const [dishMatchInfo, setDishMatchInfo] = useState<{
    tier: 'exact' | 'flavor' | 'standard';
    weatherBoosted: boolean;
    dishCoins: number;
    dishRep: number;
  } | null>(null);
  const [chosenReply, setChosenReply] = useState<CafeServiceReplyOption | null>(null);
  const [servedLog, setServedLog] = useState<ServedRecord[]>([]);
  const [shiftSummary, setShiftSummary] = useState<
    (CafeShiftCompleteSummary & {
      totalCoins: number;
      totalRep: number;
      totalExp: number;
      biscuits: number;
      ribbon: number;
      perfectCount: number;
    }) | null
  >(null);
  const [showTranslation, setShowTranslation] = useState(true);
  const [replyShuffleSeed, setReplyShuffleSeed] = useState(0);
  const shiftSettledRef = useRef(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const currentCustomer = shiftQueue && !shiftSummary ? shiftQueue[customerIdx] ?? null : null;

  const shuffledReplies = useMemo(() => {
    if (!currentCustomer) return [];
    const copy = [...currentCustomer.replies];
    let hash = replyShuffleSeed * 37 + customerIdx * 19;
    for (let i = 0; i < currentCustomer.id.length; i++) {
      hash = (hash * 31 + currentCustomer.id.charCodeAt(i)) >>> 0;
    }
    for (let i = copy.length - 1; i > 0; i--) {
      hash = (hash * 1664525 + 1013904223) >>> 0;
      const j = hash % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [currentCustomer, customerIdx, replyShuffleSeed]);

  const startNewShift = () => {
    audioEngine.playClick();
    stopSpeaking();
    shiftSettledRef.current = false;

    const regularPool = CAFE_CUSTOMERS.filter((c) => !c.weatherExclusive);
    const shuffledRegulars = [...regularPool].sort(() => Math.random() - 0.5);
    const queue: CafeCustomerDef[] = weatherVipCustomer
      ? [shuffledRegulars[0], weatherVipCustomer, shuffledRegulars[1]]
      : shuffledRegulars.slice(0, 3);

    setShiftQueue(queue);
    setCustomerIdx(0);
    setSelectedDish(null);
    setDishMatchInfo(null);
    setChosenReply(null);
    setServedLog([]);
    setShiftSummary(null);
    setReplyShuffleSeed((s) => s + 1);

    if (queue[0]) {
      speakEnglish(queue[0].orderEn, speechRate);
    }
  };

  const handleServeDish = (dish: CafeDishDef) => {
    if (!currentCustomer || selectedDish) return;
    const isExact = currentCustomer.preferredDishIds.includes(dish.id);
    const isFlavorMatch = dish.flavorTags.some((t) =>
      currentCustomer.preferredFlavors.includes(t)
    );
    const tier: 'exact' | 'flavor' | 'standard' = isExact
      ? 'exact'
      : isFlavorMatch
      ? 'flavor'
      : 'standard';
    const weatherBoosted = dish.flavorTags.includes(weatherDef.cafeBoostFlavor);

    const tierMult = tier === 'exact' ? 1.35 : tier === 'flavor' ? 1.15 : 1.0;
    const weatherMult = weatherBoosted ? 1.3 : 1.0;
    const cozyMult = 1 + cozyTipPct / 100;
    const vipMult = currentCustomer.weatherExclusive ? 1.25 : 1.0;

    const dishCoins = Math.round(dish.basePrice * tierMult * weatherMult * cozyMult * vipMult);
    const dishRep =
      (tier === 'exact' ? 14 : tier === 'flavor' ? 9 : 5) +
      (currentCustomer.weatherExclusive ? 8 : 0);

    if (tier === 'exact') {
      audioEngine.playCorrect();
    } else {
      audioEngine.playClick();
    }

    setSelectedDish(dish);
    setDishMatchInfo({ tier, weatherBoosted, dishCoins, dishRep });
  };

  const handleChooseReply = (reply: CafeServiceReplyOption) => {
    if (!currentCustomer || !selectedDish || !dishMatchInfo || chosenReply) return;
    if (reply.quality === 'ok') {
      audioEngine.playClick();
    } else {
      audioEngine.playCorrect();
    }
    setChosenReply(reply);
    speakEnglish(reply.customerReactionEn, speechRate);

    const vipTipMult = currentCustomer.weatherExclusive ? 1.25 : 1.0;
    const coinsEarned = dishMatchInfo.dishCoins + Math.round(reply.tipBonus * vipTipMult);
    const repEarned = dishMatchInfo.dishRep + reply.repBonus;

    setServedLog((prev) => [
      ...prev,
      {
        customer: currentCustomer,
        dish: selectedDish,
        matchTier: dishMatchInfo.tier,
        weatherBoosted: dishMatchInfo.weatherBoosted,
        reply,
        coinsEarned,
        repEarned,
      },
    ]);
  };

  const handleNextCustomer = () => {
    if (!shiftQueue) return;
    audioEngine.playClick();
    stopSpeaking();

    if (customerIdx + 1 < shiftQueue.length) {
      const nextIdx = customerIdx + 1;
      setCustomerIdx(nextIdx);
      setSelectedDish(null);
      setDishMatchInfo(null);
      setChosenReply(null);
      if (shiftQueue[nextIdx]) {
        speakEnglish(shiftQueue[nextIdx].orderEn, speechRate);
      }
      return;
    }

    // Settle shift once
    if (shiftSettledRef.current) return;
    shiftSettledRef.current = true;

    const totalCoins = servedLog.reduce((sum, r) => sum + r.coinsEarned, 0);
    const totalRep = servedLog.reduce((sum, r) => sum + r.repEarned, 0);
    const perfectCount = servedLog.filter(
      (r) => r.reply.quality === 'best' || r.matchTier === 'exact'
    ).length;
    const hadVip = servedLog.some((r) => Boolean(r.customer.weatherExclusive));
    const totalExp = 55 + perfectCount * 18 + (hadVip ? 20 : 0);
    const biscuits = perfectCount >= 2 ? 2 : 1;
    const ribbon = perfectCount >= 2 || hadVip ? 1 : 0;

    const res = onCompleteShift({
      customersServed: servedLog.length,
      perfectCount,
      earnedCoins: totalCoins,
      earnedRep: totalRep,
      earnedExp: totalExp,
      earnedBiscuits: biscuits,
      earnedStarRibbon: ribbon,
    });

    if (res.cafeLvAfter > res.cafeLvBefore || res.leveledUp) {
      audioEngine.playLevelUp();
    } else {
      audioEngine.playVictory();
    }

    setShiftSummary({
      ...res,
      totalCoins,
      totalRep,
      totalExp,
      biscuits,
      ribbon,
      perfectCount,
    });
  };

  const exitShift = () => {
    audioEngine.playClick();
    stopSpeaking();
    shiftSettledRef.current = false;
    setShiftQueue(null);
    setSelectedDish(null);
    setDishMatchInfo(null);
    setChosenReply(null);
    setServedLog([]);
    setShiftSummary(null);
  };

  const handleUnlockDishClick = (dish: CafeDishDef) => {
    const res = onUnlockDish(dish.id);
    if (res.ok) {
      audioEngine.playLevelUp();
      onShowNotice(`已研发新招牌食谱「${dish.nameZh} (${dish.nameEn})」，开店即可上菜！`, 'ok');
    } else {
      audioEngine.playClick();
      onShowNotice(res.reason ?? '材料或枫币不足', 'warn');
    }
  };

  return (
    <div className="mt-5 space-y-5">
      {/* ── Café Prestige & Dynamic Weather Synergy Overview ───────────────── */}
      <div className="rounded-2xl border border-[#DCE5DA] bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Store className="h-5 w-5 text-[#1F8A5B]" />
              <h2 className="font-display text-base font-extrabold text-[#1D2E25] sm:text-lg">
                浮岛星光小铺 · Lv.{prestige.level} {prestige.title}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#586B60] tabular-nums">
              已接待 <strong className="text-[#1D2E25]">{cafe.totalServed}</strong> 位浮岛客 · 累计营收{' '}
              <strong className="text-[#B86A12]">{cafe.totalRevenue}</strong> 枫币 · 永久加成：全冒险枫币{' '}
              <strong className="text-[#B86A12]">+{prestige.passiveCoinPct}%</strong> / 经验{' '}
              <strong className="text-[#1F8A5B]">+{prestige.passiveExpPct}%</strong>
            </p>
            <div className="mt-3 max-w-md">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#586B60] tabular-nums">
                <span>小铺声望 {cafe.reputation}</span>
                <span>
                  {prestige.nextRep !== null ? `下一星级 ${prestige.nextRep}` : '已达传奇沙龙满级'}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#E8EFE7]">
                <div
                  className="h-full rounded-full bg-[#D98218] transition-all"
                  style={{ width: `${prestige.progressPct}%` }}
                />
              </div>
            </div>
          </div>

          {!shiftQueue && (
            <button
              type="button"
              onClick={startNewShift}
              className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#1F8A5B] px-5 py-3 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#176F48]"
            >
              <UtensilsCrossed className="h-4 w-4" />
              <span>开门营业（接待 3 位客人）</span>
            </button>
          )}
        </div>

        {/* Weather + Treehouse Cozy Synergy Bar */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-[#EDF2EC] pt-3.5 text-xs sm:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#E5EDE4] bg-[#F8FBF8] px-3.5 py-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: weatherDef.accentColor }} />
            <div>
              <div className="font-bold text-[#1D2E25]">
                当前天象「{weatherDef.nameZh}」联动：
                <span style={{ color: weatherDef.accentColor }}>
                  「{FLAVOR_LABEL[weatherDef.cafeBoostFlavor]}」风味菜品小费 +30%
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#586B60]">
                {weatherVipCustomer
                  ? `今日限定贵客「${weatherVipCustomer.name}」正在窗外徘徊，本轮营业必来光临！`
                  : '在世界地图拨动天象星仪至樱吹花雨/星雨夜空/彩虹晴雨，可邀请限定 VIP 贵客！'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-[#E5EDE4] bg-[#FBF9F4] px-3.5 py-2.5">
            <Crown className="mt-0.5 h-4 w-4 shrink-0 text-[#B86A12]" />
            <div className="tabular-nums">
              <div className="font-bold text-[#1D2E25]">
                树屋温馨度联动：当前 {cozyScore} 点 → 每位客人小费 +{cozyTipPct}%
              </div>
              <p className="mt-0.5 text-[11px] text-[#586B60]">
                摆放更多家具与词怪手办可提升温馨度，最高带来 +25% 额外小铺小费！
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ACTIVE 3-CUSTOMER ENGLISH CAFÉ SHIFT                               */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {shiftQueue && (
        <div className="rounded-2xl border border-[#CFE0D2] bg-white p-5 shadow-xs">
          {/* Shift Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECF1EB] pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#1F8A5B] tabular-nums">
                <Store className="h-4 w-4" />
                <span>
                  {shiftSummary
                    ? '本轮星光小铺营业结算'
                    : `营业中 · 第 ${customerIdx + 1} / ${shiftQueue.length} 位浮岛客人`}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#586B60]">
                {shiftSummary
                  ? '感谢店主的温暖英文款待，小铺声望与收益已入账！'
                  : !selectedDish
                  ? '听懂客人的英语点单需求，点击下方已解锁食谱为其上菜！'
                  : !chosenReply
                  ? '选一句最礼貌地道的英文待客用语，赢取高额小费与星级声望！'
                  : '客人正在品尝并留下评价，准备迎接下一位吧！'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!shiftSummary && (
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#D7E2D6] bg-[#F8FAF7] px-2.5 py-1.5 text-xs font-semibold text-[#4D5F53] hover:text-[#1D2E25]"
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>{showTranslation ? '隐藏中文' : '显示中文'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={exitShift}
                className="shrink-0 whitespace-nowrap rounded-lg border border-[#D7E2D6] bg-white px-3 py-1.5 text-xs font-semibold text-[#586B60] hover:text-[#1D2E25]"
              >
                {shiftSummary ? '回到小铺总览' : '结束本轮'}
              </button>
            </div>
          </div>

          {/* Active Customer Interaction */}
          {currentCustomer && !shiftSummary && (
            <div className="mt-4 space-y-4">
              {/* Customer Order Card */}
              <div
                className={`rounded-xl border p-4 ${
                  currentCustomer.weatherExclusive
                    ? 'border-[#E8C98F] bg-[#FFFBF2]'
                    : 'border-[#DCE8DD] bg-[#F4F9F5]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <CustomerPortrait customer={currentCustomer} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-sm font-extrabold text-[#1D2E25]">
                          {currentCustomer.name}
                        </span>
                        <span className="ml-2 text-xs font-semibold text-[#6E6050]">
                          {currentCustomer.role}
                        </span>
                        {currentCustomer.weatherExclusive && (
                          <span className="ml-2 text-xs font-extrabold text-[#B86A12]">
                            ★ 天象限定 VIP（小费 1.25×）
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => speakEnglish(currentCustomer.orderEn, speechRate)}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#C6DFD2] bg-white px-3 py-1.5 text-xs font-bold text-[#1F8A5B] hover:bg-[#EAF5EE]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>重听点单</span>
                      </button>
                    </div>
                    <p className="mt-1.5 font-display text-base font-extrabold leading-snug text-[#1D2E25]">
                      “{currentCustomer.orderEn}”
                    </p>
                    {showTranslation && (
                      <p className="mt-1 text-xs text-[#586B60]">{currentCustomer.orderZh}</p>
                    )}
                    <p className="mt-2 text-[11px] font-semibold text-[#4D5F53]">
                      偏好风味线索：
                      {currentCustomer.preferredFlavors
                        .map((f) => FLAVOR_LABEL[f])
                        .join(' · ')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 1: Choose Dish to Serve */}
              {!selectedDish && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#4D5F53]">
                    第一步：从你已解锁的招牌菜单中挑选最合心意的茶点端给 {currentCustomer.name}：
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {unlockedDishes.map((dish) => {
                      const isWeatherBoost = dish.flavorTags.includes(weatherDef.cafeBoostFlavor);
                      return (
                        <button
                          key={dish.id}
                          type="button"
                          onClick={() => handleServeDish(dish)}
                          className="flex items-start gap-2.5 rounded-xl border border-[#DCE5DA] bg-white p-3 text-left transition-all hover:border-[#1F8A5B] hover:bg-[#F5FBF7]"
                        >
                          <DishMiniIcon dish={dish} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-display text-xs font-extrabold text-[#1D2E25]">
                              {dish.nameZh}
                            </div>
                            <div className="truncate text-[11px] font-semibold text-[#586B60]">
                              {dish.nameEn}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums">
                              <span className="font-bold text-[#B86A12]">{dish.basePrice}币</span>
                              <span className="text-[#6E7F74]">
                                {dish.flavorTags.map((f) => FLAVOR_LABEL[f]).join('/')}
                              </span>
                            </div>
                            {isWeatherBoost && (
                              <div className="mt-0.5 text-[10px] font-bold text-[#1F8A5B]">
                                天象加成 +30%
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 2: Dish Served Banner + Polite Service English Replies */}
              {selectedDish && dishMatchInfo && !chosenReply && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4E6D9] bg-[#F6FBF7] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#1F8A5B]" />
                      <span>
                        已端上 <strong>{selectedDish.nameZh}</strong>（{selectedDish.nameEn}） ·{' '}
                        <strong
                          className={
                            dishMatchInfo.tier === 'exact'
                              ? 'text-[#1F8A5B]'
                              : dishMatchInfo.tier === 'flavor'
                              ? 'text-[#3B6FB6]'
                              : 'text-[#8C6239]'
                          }
                        >
                          {dishMatchInfo.tier === 'exact'
                            ? '招牌绝配！客人眼前一亮'
                            : dishMatchInfo.tier === 'flavor'
                            ? '风味契合！客人很满意'
                            : '暖心款待！客人礼貌道谢'}
                        </strong>
                        {dishMatchInfo.weatherBoosted && (
                          <span className="ml-1.5 font-bold text-[#D98218]">
                            （触发天象风味 +30%！）
                          </span>
                        )}
                      </span>
                    </div>
                    <span className="font-bold text-[#B86A12] tabular-nums">
                      餐费 +{dishMatchInfo.dishCoins} 枫币
                    </span>
                  </div>

                  <p className="text-xs font-bold text-[#4D5F53]">
                    第二步：再说一句地道礼貌的英语招待语，冲刺额外小费与五星好评：
                  </p>

                  <div className="space-y-2.5">
                    {shuffledReplies.map((opt, idx) => (
                      <div
                        key={`${customerIdx}-${idx}`}
                        className="flex items-center gap-2 rounded-xl border border-[#DCE5DA] bg-white p-3 transition-colors hover:border-[#1F8A5B] hover:bg-[#F7FBF8]"
                      >
                        <button
                          type="button"
                          onClick={() => handleChooseReply(opt)}
                          className="flex-1 text-left"
                        >
                          <p className="text-sm font-bold text-[#1D2E25]">{opt.en}</p>
                          {showTranslation && (
                            <p className="mt-0.5 text-xs text-[#586B60]">{opt.zh}</p>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakEnglish(opt.en, speechRate);
                          }}
                          aria-label="试听该句英语待客用语"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2EAE1] bg-[#F8FAF7] text-[#586B60] hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 3: Customer Reaction + Grammar Tip */}
              {selectedDish && dishMatchInfo && chosenReply && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[#CDE3D4] bg-[#F2FAF5] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                      <span
                        className={
                          chosenReply.quality === 'best'
                            ? 'text-[#1F8A5B]'
                            : chosenReply.quality === 'good'
                            ? 'text-[#3B6FB6]'
                            : 'text-[#B86A12]'
                        }
                      >
                        {chosenReply.quality === 'best'
                          ? '金牌五星待客英语！'
                          : chosenReply.quality === 'good'
                          ? '清晰礼貌的英语款待！'
                          : '贴心待客英语小课堂'}
                      </span>
                      <span className="text-[#B86A12] tabular-nums">
                        本单总入账 +{servedLog[servedLog.length - 1]?.coinsEarned ?? 0} 枫币 · 声望 +
                        {servedLog[servedLog.length - 1]?.repEarned ?? 0}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-bold text-[#1D2E25]">
                      {currentCustomer.name}：“{chosenReply.customerReactionEn}”
                    </p>
                    <p className="mt-0.5 text-xs text-[#4D5F53]">
                      {chosenReply.customerReactionZh}
                    </p>

                    <div className="mt-3 rounded-lg border border-[#DCE5DA] bg-white px-3 py-2 text-xs text-[#3C5044]">
                      <strong className="text-[#1F8A5B]">小铺英语贴士：</strong>
                      {chosenReply.tipZh}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleNextCustomer}
                      className="rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#176F48]"
                    >
                      {customerIdx + 1 < shiftQueue.length
                        ? '迎接下一位客人'
                        : '结算本轮小铺营收'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Shift Settlement Summary */}
          {shiftSummary && (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-[#C5E2D0] bg-[#F2FAF5] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#1F8A5B]" />
                    <h3 className="font-display text-base font-extrabold text-[#1D2E25]">
                      本轮星光小铺圆满打烊！
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-[#1F8A5B] tabular-nums">
                    好评招待 {shiftSummary.perfectCount} / {servedLog.length} 位
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs tabular-nums sm:grid-cols-4">
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">本轮营收</div>
                    <div className="mt-0.5 text-base font-extrabold text-[#B86A12]">
                      +{shiftSummary.totalCoins} 枫币
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">小铺声望</div>
                    <div className="mt-0.5 text-base font-extrabold text-[#D98218]">
                      +{shiftSummary.totalRep}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">冒险经验</div>
                    <div className="mt-0.5 text-base font-extrabold text-[#1F8A5B]">
                      +{shiftSummary.totalExp}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE5DA] bg-white px-3 py-2.5">
                    <div className="text-[#586B60]">赠礼收获</div>
                    <div className="mt-0.5 text-sm font-extrabold text-[#3B6FB6]">
                      饼干 +{shiftSummary.biscuits}
                      {shiftSummary.ribbon > 0 ? ` · 丝带 +${shiftSummary.ribbon}` : ''}
                    </div>
                  </div>
                </div>

                {shiftSummary.cafeLvAfter > shiftSummary.cafeLvBefore && (
                  <div className="mt-3 rounded-lg border border-[#E7D4A1] bg-[#FFFBEB] px-3.5 py-2 text-xs font-bold text-[#9A6512]">
                    小铺晋升至 Lv.{shiftSummary.cafeLvAfter}「
                    {getCafePrestigeInfo(cafe.reputation).title}」！全冒险永久枫币与经验加成已提升！
                  </div>
                )}

                <div className="mt-4 flex flex-wrap justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={exitShift}
                    className="rounded-xl border border-[#D4DEC9] bg-white px-4 py-2.5 text-xs font-bold text-[#4D5F53] hover:text-[#1D2E25]"
                  >
                    返回食谱研发
                  </button>
                  <button
                    type="button"
                    onClick={startNewShift}
                    className="rounded-xl bg-[#1F8A5B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#176F48]"
                  >
                    再开一轮营业
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* SIGNATURE CAFÉ RECIPE MENU & R&D UNLOCKING (8 DISHES)              */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {!shiftQueue && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-[#1D2E25]">
              星光小铺招牌食谱（已解锁 {cafe.unlockedDishIds.length} / {CAFE_DISHES.length} 道）
            </h3>
            <span className="text-xs text-[#586B60]">
              解锁更高价位与多元风味食谱，精准匹配 VIP 贵客与天象加成！
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CAFE_DISHES.map((dish) => {
              const unlocked = cafe.unlockedDishIds.includes(dish.id);
              const isWeatherBoost = dish.flavorTags.includes(weatherDef.cafeBoostFlavor);
              const needRibbon = dish.unlockRecipe.starRibbon ?? 0;
              const needCrystal = dish.unlockRecipe.melodyCrystal ?? 0;
              const needDew = dish.unlockRecipe.moonDew ?? 0;
              const canAfford =
                coins >= dish.unlockCoins &&
                mats.starRibbon >= needRibbon &&
                mats.melodyCrystal >= needCrystal &&
                mats.moonDew >= needDew;

              return (
                <div
                  key={dish.id}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 transition-colors ${
                    unlocked
                      ? isWeatherBoost
                        ? 'border-[#BFE3CE] bg-[#F4FAF6]'
                        : 'border-[#DCE5DA] bg-white'
                      : 'border-[#E6ECE5] bg-[#FAFBF9]'
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-2.5">
                      <DishMiniIcon dish={dish} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-display text-sm font-extrabold text-[#1D2E25]">
                            {dish.nameZh}
                          </span>
                          <button
                            type="button"
                            onClick={() => speakEnglish(dish.nameEn, speechRate)}
                            aria-label={`朗读 ${dish.nameEn}`}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#586B60] hover:bg-[#EAF5EE] hover:text-[#1F8A5B]"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="truncate text-[11px] font-semibold text-[#586B60]">
                          {dish.nameEn}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[11px] tabular-nums">
                          <span className="inline-flex items-center gap-0.5 font-bold text-[#B86A12]">
                            <Coins className="h-3 w-3" />
                            {dish.basePrice}
                          </span>
                          <span className="text-[#6E7F74]">
                            {dish.flavorTags.map((f) => FLAVOR_LABEL[f]).join(' · ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-[#586B60]">{dish.descZh}</p>

                    {isWeatherBoost && (
                      <p className="mt-1.5 text-[11px] font-bold text-[#1F8A5B]">
                        ✦ 契合当前天象「{weatherDef.nameZh}」，小费 +30%
                      </p>
                    )}
                  </div>

                  <div className="mt-3 border-t border-[#EDF2EC] pt-2.5">
                    {unlocked ? (
                      <div className="flex items-center justify-between text-xs font-bold text-[#1F8A5B]">
                        <span className="flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> 已加入菜单
                        </span>
                        <span className="text-[11px] text-[#6E7F74]">营业可用</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#586B60] tabular-nums">
                          <span className={coins >= dish.unlockCoins ? 'font-bold text-[#B86A12]' : 'font-bold text-[#C2410C]'}>
                            {dish.unlockCoins} 枫币
                          </span>
                          {needRibbon > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <MaterialIcon materialKey="starRibbon" size={16} />
                              {needRibbon}
                            </span>
                          )}
                          {needCrystal > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <MaterialIcon materialKey="melodyCrystal" size={16} />
                              {needCrystal}
                            </span>
                          )}
                          {needDew > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <MaterialIcon materialKey="moonDew" size={16} />
                              {needDew}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleUnlockDishClick(dish)}
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                            canAfford
                              ? 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                              : 'border border-[#D7E2D6] bg-white text-[#7A8A80] hover:border-[#B86A12]'
                          }`}
                        >
                          {!canAfford && <Lock className="h-3.5 w-3.5" />}
                          <span>{canAfford ? '研发解锁此食谱' : '材料/枫币不足'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
