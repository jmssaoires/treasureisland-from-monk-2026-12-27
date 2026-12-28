import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Coins,
  Flame,
  Heart,
  Lightbulb,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';
import type {
  AffixCardDef,
  AffixWordRecipe,
  CompanionPet,
  DerivedStats,
  PlayerProgress,
} from '../types';
import {
  AFFIX_CARD_BY_ID,
  AFFIX_CARDS,
  AFFIX_WORD_RECIPES,
  ALCHEMY_MILESTONES,
  ALCHEMY_RUN_ENEMIES,
  findAffixRecipe,
  STARTER_AFFIX_CARD_IDS,
  type AlchemyEnemyDef,
} from '../data/deepExpansionData';
import { getPetStageForXp } from '../data/depthSystemsData';
import { RARITY_META } from '../data/rpgData';
import { computeAlchemyPassiveBonus } from '../utils/rpgEngine';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import { HeroPaperDoll } from './HeroPaperDoll';
import { PetAvatar } from './PetAvatar';

interface AffixAlchemyViewProps {
  progress: PlayerProgress;
  derived: DerivedStats;
  activePet: CompanionPet;
  onCompleteRun: (payload: {
    won: boolean;
    newlyForgedWords: string[];
    wordsForgedCount: number;
    draftedCardIds: string[];
    earnedCoins: number;
    earnedExp: number;
    earnedBiscuits: number;
    earnedStarRibbon: number;
  }) => {
    leveledUp: boolean;
    newLevel: number;
    newlyDiscoveredCount: number;
    newlyUnlockedCards: string[];
  };
  onClaimMilestone: (milestoneId: string) => { ok: boolean; reason?: string };
  onBack: () => void;
}

type AlchemyPhase = 'LOBBY' | 'BATTLE' | 'DRAFT' | 'SUMMARY';

interface HandCard {
  uid: string;
  def: AffixCardDef;
}

interface AlchemySummary {
  won: boolean;
  wavesCleared: number;
  wordsForged: string[];
  newlyDiscoveredCount: number;
  newlyUnlockedCards: string[];
  earnedCoins: number;
  earnedExp: number;
  earnedBiscuits: number;
  earnedStarRibbon: number;
  leveledUp: boolean;
  newLevel: number;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function AlchemyEnemySvg({ enemy, hurt }: { enemy: AlchemyEnemyDef; hurt: boolean }) {
  return (
    <svg
      viewBox="0 0 140 130"
      className={`h-28 w-28 sm:h-32 sm:w-32 transition-transform duration-150 ${
        hurt ? 'scale-90 brightness-125' : 'animate-float-slow'
      }`}
      aria-label={enemy.name}
    >
      <ellipse cx="70" cy="116" rx="40" ry="9" fill="rgba(20, 32, 24, 0.16)" />
      {enemy.wave === 1 && (
        <g>
          <path
            d="M28 96 Q24 54 70 46 Q116 54 112 96 Q92 108 70 108 Q48 108 28 96 Z"
            fill={enemy.primaryColor}
            stroke={enemy.accentColor}
            strokeWidth="3"
          />
          <ellipse cx="52" cy="64" rx="9" ry="5" fill="#FFFFFF" opacity="0.45" transform="rotate(-18 52 64)" />
          <circle cx="54" cy="78" r="5" fill="#18241C" />
          <circle cx="86" cy="78" r="5" fill="#18241C" />
          <circle cx="56" cy="76" r="1.8" fill="#FFFFFF" />
          <circle cx="88" cy="76" r="1.8" fill="#FFFFFF" />
          <path d="M62 88 Q70 95 78 88" stroke="#18241C" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <text x="70" y="36" textAnchor="middle" fontSize="13" fontWeight="800" fill={enemy.accentColor}>
            un- / -ful
          </text>
        </g>
      )}
      {enemy.wave === 2 && (
        <g>
          <rect
            x="34"
            y="38"
            width="72"
            height="68"
            rx="16"
            fill={enemy.primaryColor}
            stroke={enemy.accentColor}
            strokeWidth="3.2"
          />
          <rect x="44" y="48" width="52" height="22" rx="8" fill="#2E2552" />
          <circle cx="58" cy="59" r="4.5" fill="#FDE047" />
          <circle cx="82" cy="59" r="4.5" fill="#FDE047" />
          <path d="M52 86 L64 80 L76 86 L88 80" stroke="#EDE9FE" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <polygon points="70,18 82,36 58,36" fill="#F4C542" stroke={enemy.accentColor} strokeWidth="2.2" />
        </g>
      )}
      {enemy.wave === 3 && (
        <g>
          <path d="M22 66 Q6 36 38 48 L44 74 Z" fill="#F59E0B" stroke={enemy.accentColor} strokeWidth="2.4" />
          <path d="M118 66 Q134 36 102 48 L96 74 Z" fill="#F59E0B" stroke={enemy.accentColor} strokeWidth="2.4" />
          <ellipse cx="70" cy="74" rx="34" ry="32" fill={enemy.primaryColor} stroke={enemy.accentColor} strokeWidth="3.2" />
          <polygon points="46,44 38,20 58,38" fill="#FDE047" stroke={enemy.accentColor} strokeWidth="2.2" />
          <polygon points="94,44 102,20 82,38" fill="#FDE047" stroke={enemy.accentColor} strokeWidth="2.2" />
          <circle cx="56" cy="68" r="5.5" fill="#FEF08A" />
          <circle cx="84" cy="68" r="5.5" fill="#FEF08A" />
          <circle cx="57" cy="68" r="2.4" fill="#3B120D" />
          <circle cx="85" cy="68" r="2.4" fill="#3B120D" />
          <path d="M56 86 Q70 94 84 86" stroke="#FFF7ED" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/**
 * Guarantees every dealt hand contains playable Prefix + Root + Suffix combinations
 * drawn from the player's current run deck so players never draw an unplayable hand.
 */
function dealBalancedHand(deckCardIds: string[], count = 8): HandCard[] {
  const uniqueIds = Array.from(new Set(deckCardIds)).filter((id) => Boolean(AFFIX_CARD_BY_ID[id]));
  const idSet = new Set(uniqueIds);
  const validRecipes = AFFIX_WORD_RECIPES.filter(
    (r) =>
      idSet.has(r.rootId) &&
      (!r.prefixId || idSet.has(r.prefixId)) &&
      (!r.suffixId || idSet.has(r.suffixId))
  );

  const chosenIds: string[] = [];
  const chosenSet = new Set<string>();
  const addId = (id: string | null) => {
    if (!id || chosenSet.has(id) || !AFFIX_CARD_BY_ID[id]) return;
    chosenSet.add(id);
    chosenIds.push(id);
  };

  // Seed hand with 2 real craftable recipes (preferring 1 legendary 3-card if available!)
  const shuffledRecipes = shuffle(validRecipes);
  const legendary = shuffledRecipes.find((r) => r.isLegendary);
  if (legendary) {
    addId(legendary.prefixId);
    addId(legendary.rootId);
    addId(legendary.suffixId);
  }
  for (const r of shuffledRecipes) {
    if (chosenIds.length >= Math.min(5, count)) break;
    addId(r.prefixId);
    addId(r.rootId);
    addId(r.suffixId);
  }

  // Fill remaining slots with balanced roles
  const prefixes = shuffle(uniqueIds.filter((id) => AFFIX_CARD_BY_ID[id].role === 'prefix'));
  const roots = shuffle(uniqueIds.filter((id) => AFFIX_CARD_BY_ID[id].role === 'root'));
  const suffixes = shuffle(uniqueIds.filter((id) => AFFIX_CARD_BY_ID[id].role === 'suffix'));
  const fillOrder = [...roots.slice(0, 3), ...prefixes.slice(0, 3), ...suffixes.slice(0, 3), ...shuffle(uniqueIds)];
  for (const id of fillOrder) {
    if (chosenIds.length >= count) break;
    addId(id);
  }

  const stamp = Date.now().toString(36);
  // Keep hand tidily sorted: Prefix -> Root -> Suffix for effortless scanning
  const roleRank = { prefix: 0, root: 1, suffix: 2 };
  return chosenIds
    .map((id, i) => ({ uid: `${id}_${stamp}_${i}_${Math.random().toString(36).slice(2, 5)}`, def: AFFIX_CARD_BY_ID[id] }))
    .sort((a, b) => roleRank[a.def.role] - roleRank[b.def.role]);
}

export function AffixAlchemyView({
  progress,
  derived,
  activePet,
  onCompleteRun,
  onClaimMilestone,
  onBack,
}: AffixAlchemyViewProps) {
  const { rpg } = progress;
  const alcState = rpg.affixAlchemy ?? {
    discoveredWords: [],
    unlockedCardIds: [...STARTER_AFFIX_CARD_IDS],
    runsCleared: 0,
    claimedMilestones: [],
  };
  const petStage = getPetStageForXp(rpg.petGrowth?.[activePet.id]?.xp ?? 0);
  const passiveBonus = computeAlchemyPassiveBonus(rpg);

  const [phase, setPhase] = useState<AlchemyPhase>('LOBBY');
  const [lobbyTab, setLobbyTab] = useState<'arena' | 'grimoire'>('arena');
  const [toast, setToast] = useState<string | null>(null);

  // Active Battle State
  const [runDeckIds, setRunDeckIds] = useState<string[]>([]);
  const [draftedCards, setDraftedCards] = useState<string[]>([]);
  const [draftOptions, setDraftOptions] = useState<AffixCardDef[]>([]);
  const [waveIdx, setWaveIdx] = useState(0); // 0, 1, 2
  const [turnNum, setTurnNum] = useState(1);

  const heroMaxHp = Math.max(100, Math.min(180, Math.round(derived.maxHp * 0.85)));
  const [heroHp, setHeroHp] = useState(heroMaxHp);
  const [heroShield, setHeroShield] = useState(0);
  const [energy, setEnergy] = useState(3);
  const [hand, setHand] = useState<HandCard[]>([]);

  const [enemyHp, setEnemyHp] = useState(92);
  const [enemyMaxHp, setEnemyMaxHp] = useState(92);
  const [enemyShield, setEnemyShield] = useState(0);
  const [enemyWeakened, setEnemyWeakened] = useState(false);
  const [intentIdx, setIntentIdx] = useState(0);

  // Forge Altar Slots (store HandCard.uid)
  const [prefixUid, setPrefixUid] = useState<string | null>(null);
  const [rootUid, setRootUid] = useState<string | null>(null);
  const [suffixUid, setSuffixUid] = useState<string | null>(null);

  const [forgedWordsThisRun, setForgedWordsThisRun] = useState<string[]>([]);
  const [lastRecipe, setLastRecipe] = useState<AffixWordRecipe | null>(null);
  const [combatLog, setCombatLog] = useState<string>('点选手牌中的「前缀 + 词根 + 后缀」拼出合法英语词，释放构词魔法！');
  const [hintRecipe, setHintRecipe] = useState<AffixWordRecipe | null>(null);
  const [enemyHurt, setEnemyHurt] = useState(false);
  const [heroHurt, setHeroHurt] = useState(false);
  const [enemyActing, setEnemyActing] = useState(false);
  const [summary, setSummary] = useState<AlchemySummary | null>(null);

  const settledRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      stopSpeaking();
    };
  }, [clearAllTimers]);

  const currentEnemy = ALCHEMY_RUN_ENEMIES[waveIdx] ?? ALCHEMY_RUN_ENEMIES[0];
  const currentIntent = currentEnemy.intents[intentIdx % currentEnemy.intents.length];

  const selectedPrefix = hand.find((c) => c.uid === prefixUid) ?? null;
  const selectedRoot = hand.find((c) => c.uid === rootUid) ?? null;
  const selectedSuffix = hand.find((c) => c.uid === suffixUid) ?? null;

  const previewRecipe = useMemo(
    () =>
      findAffixRecipe(
        selectedPrefix?.def.id ?? null,
        selectedRoot?.def.id ?? null,
        selectedSuffix?.def.id ?? null
      ),
    [selectedPrefix, selectedRoot, selectedSuffix]
  );

  // Subtle compatibility highlight: when a root is chosen, mark affixes in hand that form a real word with it
  const compatibleCardUids = useMemo(() => {
    if (!selectedRoot) return new Set<string>();
    const out = new Set<string>();
    const rootId = selectedRoot.def.id;
    const preId = selectedPrefix?.def.id ?? null;
    const sufId = selectedSuffix?.def.id ?? null;

    for (const card of hand) {
      if (card.def.role === 'prefix') {
        if (findAffixRecipe(card.def.id, rootId, sufId) || findAffixRecipe(card.def.id, rootId, null)) {
          out.add(card.uid);
        }
      } else if (card.def.role === 'suffix') {
        if (findAffixRecipe(preId, rootId, card.def.id) || findAffixRecipe(null, rootId, card.def.id)) {
          out.add(card.uid);
        }
      }
    }
    return out;
  }, [hand, selectedPrefix, selectedRoot, selectedSuffix]);

  // All valid recipes currently craftable from the player's hand
  const craftableInHand = useMemo(() => {
    const idSet = new Set(hand.map((c) => c.def.id));
    return AFFIX_WORD_RECIPES.filter(
      (r) =>
        idSet.has(r.rootId) &&
        (!r.prefixId || idSet.has(r.prefixId)) &&
        (!r.suffixId || idSet.has(r.suffixId))
    );
  }, [hand]);

  const startWave = useCallback(
    (nextWaveIdx: number, deckIds: string[]) => {
      const enemy = ALCHEMY_RUN_ENEMIES[nextWaveIdx] ?? ALCHEMY_RUN_ENEMIES[0];
      const scaledHp = Math.round(enemy.baseHp * (1 + Math.max(0, rpg.level - 1) * 0.03));
      setWaveIdx(nextWaveIdx);
      setTurnNum(1);
      setEnemyHp(scaledHp);
      setEnemyMaxHp(scaledHp);
      setEnemyShield(0);
      setEnemyWeakened(false);
      setIntentIdx(0);
      setEnergy(3);
      setHeroShield(0);
      setPrefixUid(null);
      setRootUid(null);
      setSuffixUid(null);
      setHintRecipe(null);
      setHand(dealBalancedHand(deckIds, 8));
      setCombatLog(`第 ${nextWaveIdx + 1}/3 波 · 「${enemy.name}」现身！组合词缀卡牌施放构词魔法！`);
      setPhase('BATTLE');
    },
    [rpg.level]
  );

  const startNewRun = () => {
    audioEngine.playClick();
    clearAllTimers();
    stopSpeaking();
    settledRef.current = false;
    const starterDeck = Array.from(new Set([...STARTER_AFFIX_CARD_IDS, ...alcState.unlockedCardIds]));
    setRunDeckIds(starterDeck);
    setDraftedCards([]);
    setForgedWordsThisRun([]);
    setLastRecipe(null);
    setSummary(null);
    setHeroHp(heroMaxHp);
    setEnemyActing(false);
    startWave(0, starterDeck);
  };

  const finishRun = useCallback(
    (won: boolean, wavesCleared: number, wordsList: string[], draftedList: string[]) => {
      if (settledRef.current) return;
      settledRef.current = true;
      clearAllTimers();
      stopSpeaking();

      const uniqueWords = Array.from(new Set(wordsList));
      const baseCoins = (won ? 125 : 40 + wavesCleared * 32) + uniqueWords.length * 10;
      const baseExp = (won ? 140 : 45 + wavesCleared * 35) + uniqueWords.length * 12;
      const earnedCoins = Math.round(baseCoins * derived.coinMultiplier);
      const earnedExp = Math.round(baseExp * derived.expMultiplier);
      const earnedBiscuits = won ? 3 : wavesCleared >= 1 ? 1 : 0;
      const earnedStarRibbon = won ? 2 : wavesCleared >= 2 ? 1 : 0;

      const res = onCompleteRun({
        won,
        newlyForgedWords: uniqueWords,
        wordsForgedCount: wordsList.length,
        draftedCardIds: draftedList,
        earnedCoins,
        earnedExp,
        earnedBiscuits,
        earnedStarRibbon,
      });

      if (won) {
        audioEngine.playVictory();
      } else {
        audioEngine.playStar();
      }

      setSummary({
        won,
        wavesCleared,
        wordsForged: uniqueWords,
        newlyDiscoveredCount: res.newlyDiscoveredCount,
        newlyUnlockedCards: res.newlyUnlockedCards,
        earnedCoins,
        earnedExp,
        earnedBiscuits,
        earnedStarRibbon,
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
      });
      setPhase('SUMMARY');
    },
    [clearAllTimers, derived.coinMultiplier, derived.expMultiplier, onCompleteRun]
  );

  const handleToggleCard = (card: HandCard) => {
    if (phase !== 'BATTLE' || enemyActing) return;
    audioEngine.playClick();
    setHintRecipe(null);
    if (card.def.role === 'prefix') {
      setPrefixUid((cur) => (cur === card.uid ? null : card.uid));
    } else if (card.def.role === 'root') {
      setRootUid((cur) => (cur === card.uid ? null : card.uid));
    } else {
      setSuffixUid((cur) => (cur === card.uid ? null : card.uid));
    }
  };

  const handleForgeSpell = () => {
    if (phase !== 'BATTLE' || enemyActing) return;
    if (!previewRecipe) {
      audioEngine.playWrong();
      setCombatLog('当前槽位还不是一个合法英语构词，换一张前缀或后缀，或点击「词源提示」试试！');
      return;
    }
    if (energy < 1) {
      audioEngine.playWrong();
      setCombatLog('本回合魔力已耗尽，请点击「结束回合」补充 3 点魔力并重抽手牌！');
      return;
    }

    const recipe = previewRecipe;
    audioEngine.playStar();
    speakEnglish(recipe.word, progress.audioPrefs.speechRate);

    // Scale spell numbers gently with Hero Attack Power so RPG growth feels awesome
    const atkScale = 1 + Math.min(0.6, Math.max(0, derived.attackPower - 30) * 0.008);
    const dmg = Math.round(recipe.damage * atkScale);
    const shieldGain = recipe.shield;
    const healGain = recipe.heal;

    // Consume used cards from hand & draw replenishment
    const usedUids = new Set([prefixUid, rootUid, suffixUid].filter(Boolean) as string[]);
    const remaining = hand.filter((c) => !usedUids.has(c.uid));
    const drawNeeded = Math.max(0, Math.min(9 - remaining.length, recipe.drawCards + 2));
    const extras = dealBalancedHand(runDeckIds, drawNeeded + 3).filter(
      (nc) => !remaining.some((r) => r.def.id === nc.def.id)
    );
    const nextHand = [...remaining, ...extras.slice(0, drawNeeded)].sort((a, b) => {
      const rank = { prefix: 0, root: 1, suffix: 2 };
      return rank[a.def.role] - rank[b.def.role];
    });

    setHand(nextHand);
    setPrefixUid(null);
    setRootUid(null);
    setSuffixUid(null);
    setHintRecipe(null);
    setEnergy((e) => Math.max(0, e - 1));
    setLastRecipe(recipe);

    const nextForgedList = [...forgedWordsThisRun, recipe.word];
    setForgedWordsThisRun(nextForgedList);

    if (shieldGain > 0) setHeroShield((s) => s + shieldGain);
    if (healGain > 0) setHeroHp((hp) => Math.min(heroMaxHp, hp + healGain));
    if (recipe.weakenEnemy) setEnemyWeakened(true);

    // Apply damage against enemy shield first, then HP
    let dmgLeft = dmg;
    let nextEnemyShield = enemyShield;
    if (nextEnemyShield > 0 && dmgLeft > 0) {
      const absorbed = Math.min(nextEnemyShield, dmgLeft);
      nextEnemyShield -= absorbed;
      dmgLeft -= absorbed;
    }
    const nextEnemyHp = Math.max(0, enemyHp - dmgLeft);
    setEnemyShield(nextEnemyShield);
    setEnemyHp(nextEnemyHp);

    if (dmg > 0) {
      setEnemyHurt(true);
      scheduleTimer(() => setEnemyHurt(false), 240);
    }

    const isNewWord =
      !alcState.discoveredWords.includes(recipe.word) &&
      !forgedWordsThisRun.includes(recipe.word);

    setCombatLog(
      `炼成「${recipe.word}」(${recipe.meaningZh}) · ${recipe.effectName}！${
        dmg > 0 ? `造成 ${dmg} 伤害` : ''
      }${shieldGain > 0 ? ` +${shieldGain} 护盾` : ''}${healGain > 0 ? ` +${healGain} HP` : ''}${
        recipe.weakenEnemy ? ' · 敌人攻击削弱40%' : ''
      }${isNewWord ? ' ★ 新词收录魔典！' : ''}`
    );

    if (nextEnemyHp <= 0) {
      // Wave defeated!
      if (waveIdx >= ALCHEMY_RUN_ENEMIES.length - 1) {
        scheduleTimer(() => finishRun(true, 3, nextForgedList, draftedCards), 420);
      } else {
        // Offer 3 draftable cards (prioritize unowned cards for exciting collection progress!)
        const lockedPool = AFFIX_CARDS.filter((c) => !runDeckIds.includes(c.id));
        const fallbackPool = AFFIX_CARDS.filter((c) => !c.starter);
        const pool = lockedPool.length >= 3 ? lockedPool : [...lockedPool, ...shuffle(fallbackPool)];
        const uniquePool: AffixCardDef[] = [];
        for (const c of shuffle(pool)) {
          if (!uniquePool.some((u) => u.id === c.id)) uniquePool.push(c);
          if (uniquePool.length >= 3) break;
        }
        setDraftOptions(uniquePool);
        audioEngine.playVictory();
        scheduleTimer(() => setPhase('DRAFT'), 420);
      }
    }
  };

  const handleEndTurn = () => {
    if (phase !== 'BATTLE' || enemyActing) return;
    audioEngine.playClick();
    setEnemyActing(true);
    setPrefixUid(null);
    setRootUid(null);
    setSuffixUid(null);
    setHintRecipe(null);

    const intent = currentIntent;
    scheduleTimer(() => {
      if (intent.kind === 'shield') {
        setEnemyShield((s) => s + intent.value);
        setCombatLog(`「${currentEnemy.name}」施放【${intent.label}】，获得 +${intent.value} 护盾！`);
        setEnemyWeakened(false);
        setIntentIdx((i) => i + 1);
        setTurnNum((t) => t + 1);
        setEnergy(3);
        setHeroShield(0);
        setHand(dealBalancedHand(runDeckIds, 8));
        setEnemyActing(false);
        return;
      }

      const rawAtk = enemyWeakened ? Math.round(intent.value * 0.6) : intent.value;
      const blocked = Math.min(heroShield, rawAtk);
      const hpDmg = Math.max(0, rawAtk - blocked);
      const nextHeroHp = Math.max(0, heroHp - hpDmg);

      setHeroHp(nextHeroHp);
      setHeroShield(0);
      setEnemyWeakened(false);
      if (hpDmg > 0) {
        audioEngine.playWrong();
        setHeroHurt(true);
        scheduleTimer(() => setHeroHurt(false), 260);
      } else {
        audioEngine.playStar();
      }

      setCombatLog(
        hpDmg > 0
          ? `「${currentEnemy.name}」发动【${intent.label}】，护盾抵挡 ${blocked} 点，受到 ${hpDmg} 点伤害！`
          : `「${currentEnemy.name}」发动【${intent.label}】，被你的构词圣盾完美格挡！`
      );

      if (nextHeroHp <= 0) {
        scheduleTimer(() => {
          setEnemyActing(false);
          finishRun(false, waveIdx, forgedWordsThisRun, draftedCards);
        }, 380);
      } else {
        setIntentIdx((i) => i + 1);
        setTurnNum((t) => t + 1);
        setEnergy(3);
        setHand(dealBalancedHand(runDeckIds, 8));
        setEnemyActing(false);
      }
    }, 340);
  };

  const handlePickDraftCard = (card: AffixCardDef) => {
    audioEngine.playStar();
    const nextDeck = Array.from(new Set([...runDeckIds, card.id]));
    const nextDrafted = [...draftedCards, card.id];
    setRunDeckIds(nextDeck);
    setDraftedCards(nextDrafted);
    setHeroHp((hp) => Math.min(heroMaxHp, hp + 22));
    startWave(waveIdx + 1, nextDeck);
  };

  const handleRequestHint = () => {
    if (craftableInHand.length === 0) {
      setCombatLog('当前手牌暂无可组合词缀，点「结束回合」立即换一批新符文牌！');
      return;
    }
    audioEngine.playClick();
    // Prefer an undiscovered recipe or legendary combo
    const pick =
      craftableInHand.find((r) => !alcState.discoveredWords.includes(r.word)) ??
      craftableInHand.find((r) => r.isLegendary) ??
      craftableInHand[0];
    setHintRecipe(pick);
    const preCard = pick.prefixId ? hand.find((c) => c.def.id === pick.prefixId) : null;
    const rtCard = hand.find((c) => c.def.id === pick.rootId);
    const sufCard = pick.suffixId ? hand.find((c) => c.def.id === pick.suffixId) : null;
    setPrefixUid(preCard?.uid ?? null);
    setRootUid(rtCard?.uid ?? null);
    setSuffixUid(sufCard?.uid ?? null);
    setCombatLog(`灵感提示：试试组合 ${pick.breakdownZh} → 「${pick.word}」(${pick.meaningZh})！`);
  };

  const discoveredSet = useMemo(() => new Set(alcState.discoveredWords), [alcState.discoveredWords]);

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Top Bar */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (phase === 'BATTLE' || phase === 'DRAFT') {
                  if (forgedWordsThisRun.length === 0 && waveIdx === 0) {
                    clearAllTimers();
                    stopSpeaking();
                    setPhase('LOBBY');
                    return;
                  }
                  finishRun(false, waveIdx, forgedWordsThisRun, draftedCards);
                } else {
                  clearAllTimers();
                  stopSpeaking();
                  onBack();
                }
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE6D9] bg-white px-4 py-2 text-sm font-bold text-[#2F4538] shadow-xs hover:bg-[#F5FAF3]"
            >
              <ArrowLeft className="h-4 w-4" />
              {phase === 'BATTLE' || phase === 'DRAFT'
                ? forgedWordsThisRun.length > 0 || waveIdx > 0
                  ? '提前结算本局'
                  : '返回炼金大厅'
                : '返回浮岛'}
            </button>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#1E3328] sm:text-2xl">
                词缀魔法炼金炉
              </h1>
              <p className="text-xs font-medium text-[#5D7366] tabular-nums">
                前缀 + 词根 + 后缀自由构词出牌 · 已收录 {alcState.discoveredWords.length}/{AFFIX_WORD_RECIPES.length} 个词源魔典 · 常驻攻击 +{passiveBonus.atk} / 智力 +{passiveBonus.int}
              </p>
            </div>
          </div>

          {phase === 'LOBBY' && (
            <div className="flex items-center gap-1 rounded-xl bg-[#E4ECE2] p-1">
              <button
                type="button"
                onClick={() => setLobbyTab('arena')}
                className={`min-h-[38px] rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition ${
                  lobbyTab === 'arena' ? 'bg-white text-[#1E3328] shadow-xs' : 'text-[#556B5E] hover:text-[#1E3328]'
                }`}
              >
                炼金牌桌
              </button>
              <button
                type="button"
                onClick={() => setLobbyTab('grimoire')}
                className={`min-h-[38px] rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition tabular-nums ${
                  lobbyTab === 'grimoire' ? 'bg-white text-[#1E3328] shadow-xs' : 'text-[#556B5E] hover:text-[#1E3328]'
                }`}
              >
                词源魔典 ({alcState.discoveredWords.length}/{AFFIX_WORD_RECIPES.length})
              </button>
            </div>
          )}
        </header>

        {toast && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#C6E5D0] bg-[#EEF9F1] px-4 py-2.5 text-xs font-bold text-[#176442]">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} className="ml-3 underline">
              关闭
            </button>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════ */}
        {/* LOBBY PHASE                                                 */}
        {/* ═══════════════════════════════════════════════════════════ */}
        {phase === 'LOBBY' && lobbyTab === 'arena' && (
          <div className="space-y-5">
            {/* Hero Focal Banner */}
            <section className="grid gap-5 rounded-3xl border border-[#CFE0D4] bg-gradient-to-br from-[#0F4C3A] via-[#155E49] to-[#1D4E5E] p-6 text-white shadow-sm lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="text-xs font-bold text-[#A7F3D0]">
                  构词肉鸽卡牌对战 · 英语词根词缀降维打击
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-black tracking-tight sm:text-3xl">
                  把前缀、词根与后缀炼成绝杀魔法
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#D9F3E7]">
                  每回合拥有 3 点魔力与 8 张词缀符文牌。自由组合「前缀 + 词根」「词根 + 后缀」或高阶「前缀 + 词根 + 后缀」三连词（如 un + break + able = unbreakable 圣盾金身），攻防博弈连破三波词魔并永久扩充你的词源牌库！
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-semibold text-[#C7EFE0] tabular-nums">
                  <span>已解锁符文牌：{alcState.unlockedCardIds.length} / {AFFIX_CARDS.length}</span>
                  <span>·</span>
                  <span>魔典收录：{alcState.discoveredWords.length} / {AFFIX_WORD_RECIPES.length} 词</span>
                  <span>·</span>
                  <span>通关试炼：{alcState.runsCleared} 次</span>
                </div>
              </div>

              <div className="flex flex-col items-center gap-3">
                <div className="flex items-end gap-2">
                  <HeroPaperDoll rpg={rpg} size={108} showMedal={false} />
                  <PetAvatar pet={activePet} stage={petStage} size={50} className="mb-2" />
                </div>
                <button
                  type="button"
                  onClick={startNewRun}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F4C542] px-6 text-sm font-black text-[#3B2604] shadow-sm transition hover:bg-[#E7B52E] whitespace-nowrap"
                >
                  <Wand2 className="h-4 w-4" />
                  开始三波炼金试炼
                </button>
              </div>
            </section>

            {/* Grimoire Discovery Milestones */}
            <section className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#1E3328]">
                    词源魔典图鉴里程碑（永久加成战力）
                  </h3>
                  <p className="text-xs text-[#586B60]">
                    每次炼成新构词永久收录进魔典，达到数量即可领取永久攻击力/智力加成与丰厚奖励！
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {ALCHEMY_MILESTONES.map((m) => {
                  const claimed = alcState.claimedMilestones.includes(m.id);
                  const reached = alcState.discoveredWords.length >= m.targetWords;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 ${
                        claimed
                          ? 'border-[#DCE5DA] bg-[#F7FAF6]'
                          : reached
                          ? 'border-[#1F8A5B] bg-[#EFFAF3]'
                          : 'border-[#E5EBE3] bg-white'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-extrabold text-[#1E3328]">{m.title}</div>
                        <p className="mt-1 text-xs font-bold text-[#1F8A5B] tabular-nums">
                          永久攻击 +{m.passiveAtk} · 智力 +{m.passiveInt}
                        </p>
                        <p className="mt-1 text-[11px] text-[#586B60] tabular-nums">
                          {m.rewardCoins} 枫币 · {m.rewardBiscuits} 饼干 · {m.rewardStarRibbon} 丝带
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={claimed || !reached}
                        onClick={() => {
                          const res = onClaimMilestone(m.id);
                          if (res.ok) {
                            audioEngine.playLevelUp();
                            setToast(`已领取「${m.title}」！获得永久攻击 +${m.passiveAtk} / 智力 +${m.passiveInt} 与 ${m.rewardCoins} 枫币！`);
                          } else if (res.reason) {
                            setToast(res.reason);
                          }
                        }}
                        className={`mt-3 min-h-[38px] w-full rounded-xl text-xs font-extrabold transition ${
                          claimed
                            ? 'bg-[#E5ECE4] text-[#6D7E73]'
                            : reached
                            ? 'bg-[#1F8A5B] text-white hover:bg-[#176F48]'
                            : 'bg-[#F0F4EF] text-[#8E9E93]'
                        }`}
                      >
                        {claimed
                          ? '已领取'
                          : reached
                          ? '领取图鉴大奖'
                          : `进度 ${alcState.discoveredWords.length}/${m.targetWords}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════ */}
        {/* GRIMOIRE CATALOG TAB                                        */}
        {/* ═══════════════════════════════════════════════════════════ */}
        {phase === 'LOBBY' && lobbyTab === 'grimoire' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#DCE5DA] bg-white p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#1E3328]">
                    构词炼金魔典（共 {AFFIX_WORD_RECIPES.length} 个精选真实词源）
                  </h2>
                  <p className="text-xs text-[#586B60]">
                    已炼成的构词可随时点击朗读例句与复习词缀拆分；未发现的配方会保留词缀轮廓线索等你探索！
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startNewRun}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 text-xs font-bold text-white hover:bg-[#176F48]"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  立即开局炼词
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {AFFIX_WORD_RECIPES.map((r) => {
                  const found = discoveredSet.has(r.word);
                  return (
                    <div
                      key={r.word}
                      className={`rounded-2xl border p-3.5 ${
                        found
                          ? r.isLegendary
                            ? 'border-[#E6C57A] bg-[#FFFDF4]'
                            : 'border-[#CFE3D6] bg-[#F8FCF9]'
                          : 'border-[#E7ECE6] bg-[#F9FAF9]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-en text-base font-black text-[#1E3328]">
                            {found ? r.word : '???'}
                          </div>
                          <div className="text-[11px] font-semibold text-[#586B60]">
                            {found
                              ? `${r.phonetic} · ${r.pos} ${r.meaningZh}`
                              : `线索：${r.prefixId ? AFFIX_CARD_BY_ID[r.prefixId].text + ' + ' : ''}${AFFIX_CARD_BY_ID[r.rootId].text}${r.suffixId ? ' + ' + AFFIX_CARD_BY_ID[r.suffixId].text : ''}`}
                          </div>
                        </div>
                        {found && (
                          <button
                            type="button"
                            onClick={() => speakEnglish(r.word, progress.audioPrefs.speechRate)}
                            aria-label={`朗读 ${r.word}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4E2D8] bg-white text-[#1F8A5B] hover:bg-[#EAF6EE]"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      {found ? (
                        <>
                          <p className="mt-1.5 text-[11px] font-bold text-[#1F8A5B]">
                            {r.breakdownZh} · {r.effectName}
                          </p>
                          <p className="mt-1 font-en text-[11px] text-[#43564B]">{r.exampleEn}</p>
                        </>
                      ) : (
                        <p className="mt-2 text-[11px] text-[#83948A]">
                          {r.isLegendary ? '★ 三阶传奇构词 · 待炼成解锁' : '在炼金牌桌中拼出即可永久收录'}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════ */}
        {/* ACTIVE BATTLE CARD TABLE                                    */}
        {/* ═══════════════════════════════════════════════════════════ */}
        {phase === 'BATTLE' && (
          <div className="space-y-4">
            {/* Felt Arena Zone (Top) */}
            <section className="rounded-3xl border border-[#2A6F56] bg-gradient-to-b from-[#0F4C3A] via-[#135A46] to-[#186851] p-5 text-white shadow-sm">
              {/* Compact HUD Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3 text-xs font-bold tabular-nums">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[#FDE68A]">
                    第 {waveIdx + 1} / 3 波 · {currentEnemy.title}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>第 {turnNum} 回合</span>
                  <span aria-hidden="true">·</span>
                  <span>本局炼成 {forgedWordsThisRun.length} 词</span>
                </div>
                <div className="flex items-center gap-2 text-[#A7F3D0]">
                  <Zap className="h-3.5 w-3.5 text-[#FDE047]" />
                  <span>本回合魔力：{energy} / 3</span>
                </div>
              </div>

              {/* Combatants Row */}
              <div className="mt-4 grid grid-cols-1 items-center gap-5 md:grid-cols-2">
                {/* Player Side */}
                <div className="flex items-center gap-4">
                  <div className={`transition-transform duration-150 ${heroHurt ? 'scale-90 brightness-125' : ''}`}>
                    <HeroPaperDoll rpg={rpg} size={104} showMedal={false} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>炼金冒险家 Lv.{rpg.level}</span>
                      <span className="tabular-nums text-[#A7F3D0]">
                        HP {heroHp} / {heroMaxHp}
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-black/35">
                      <div
                        className="h-full rounded-full bg-[#34D399] transition-all duration-200"
                        style={{ width: `${Math.max(0, Math.min(100, (heroHp / heroMaxHp) * 100))}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#D9F3E7] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Shield className="h-3.5 w-3.5 text-[#93C5FD]" />
                        护盾 {heroShield}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5 text-[#FDE047]" />
                        魔力 {energy}/3
                      </span>
                    </div>
                  </div>
                </div>

                {/* Enemy Side with Clear Intent Telegraph */}
                <div className="flex items-center justify-between gap-4 rounded-2xl bg-black/22 p-3.5">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate text-[#FEF3C7]">{currentEnemy.name}</span>
                      <span className="shrink-0 tabular-nums text-[#FCA5A5]">
                        HP {enemyHp} / {enemyMaxHp}
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-black/40">
                      <div
                        className="h-full rounded-full bg-[#F87171] transition-all duration-200"
                        style={{ width: `${Math.max(0, Math.min(100, (enemyHp / enemyMaxHp) * 100))}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      {enemyShield > 0 && (
                        <span className="font-bold text-[#93C5FD]">敌方护盾 {enemyShield}</span>
                      )}
                      <span className="font-bold text-[#FDE68A]">
                        下回合意图：{currentIntent.label}（
                        {currentIntent.kind === 'shield'
                          ? `护盾 +${currentIntent.value}`
                          : enemyWeakened
                          ? `伤害 ${Math.round(currentIntent.value * 0.6)}（已削弱）`
                          : `伤害 ${currentIntent.value}`}
                        ）
                      </span>
                    </div>
                  </div>
                  <AlchemyEnemySvg enemy={currentEnemy} hurt={enemyHurt} />
                </div>
              </div>

              {/* Combat Log Line */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/25 px-3.5 py-2 text-xs font-semibold text-[#E8F8F0]">
                <span>{combatLog}</span>
                {lastRecipe && (
                  <button
                    type="button"
                    onClick={() => speakEnglish(lastRecipe.word, progress.audioPrefs.speechRate)}
                    className="inline-flex shrink-0 items-center gap-1 text-[#FDE68A] hover:underline"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    重听 {lastRecipe.word}
                  </button>
                )}
              </div>
            </section>

            {/* Center Forge Altar */}
            <section className="rounded-3xl border border-[#D4E2D7] bg-white p-5 shadow-xs">
              <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[1fr_auto]">
                {/* 3 Morpheme Slots */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  {[
                    { role: 'prefix', label: '前缀（可选）', card: selectedPrefix, clear: () => setPrefixUid(null) },
                    { role: 'root', label: '词根（必选）', card: selectedRoot, clear: () => setRootUid(null) },
                    { role: 'suffix', label: '后缀（可选）', card: selectedSuffix, clear: () => setSuffixUid(null) },
                  ].map((slot, idx) => (
                    <div key={slot.role} className="flex items-center gap-2">
                      {idx > 0 && <span className="text-lg font-black text-[#9EB0A3]">+</span>}
                      <button
                        type="button"
                        onClick={slot.clear}
                        disabled={!slot.card}
                        className={`flex min-h-[60px] min-w-[104px] flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 text-center transition ${
                          slot.card
                            ? 'border-[#1F8A5B] bg-[#EFFAF3] text-[#154A33]'
                            : 'border-dashed border-[#CFDCD2] bg-[#F8FAF8] text-[#7A8C80]'
                        }`}
                      >
                        <span className="text-[10px] font-bold">{slot.label}</span>
                        <span className="font-en text-base font-black">
                          {slot.card ? slot.card.def.text : '—'}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>

                {/* Forge & Turn Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={enemyActing || !previewRecipe || energy < 1}
                    onClick={handleForgeSpell}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#1F8A5B] px-5 text-sm font-black text-white shadow-xs transition hover:bg-[#176F48] disabled:cursor-not-allowed disabled:bg-[#D5DFD8] disabled:text-[#7D8E83] whitespace-nowrap"
                  >
                    <Flame className="h-4 w-4" />
                    {previewRecipe ? `施放「${previewRecipe.word}」(-1魔力)` : '组合合法构词出牌'}
                  </button>
                  <button
                    type="button"
                    disabled={enemyActing}
                    onClick={handleRequestHint}
                    className="flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-[#E5D5A8] bg-[#FFFBEB] px-3.5 text-xs font-bold text-[#9A6010] hover:bg-[#FEF3C7] whitespace-nowrap"
                  >
                    <Lightbulb className="h-4 w-4" />
                    词源提示
                  </button>
                  <button
                    type="button"
                    disabled={enemyActing}
                    onClick={handleEndTurn}
                    className="flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-[#D4DFD7] bg-[#F5F8F6] px-4 text-xs font-extrabold text-[#2B3E33] hover:border-[#1F8A5B] whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    结束回合
                  </button>
                </div>
              </div>

              {/* Live Forge Preview Banner */}
              <div
                className={`mt-3 rounded-2xl border px-4 py-2.5 text-xs ${
                  previewRecipe
                    ? previewRecipe.isLegendary
                      ? 'border-[#E6BE67] bg-[#FFFBEB] text-[#7A4B08]'
                      : 'border-[#BFE3CE] bg-[#EFF9F3] text-[#175B3D]'
                    : 'border-[#E6ECE5] bg-[#F9FBF9] text-[#586B60]'
                }`}
              >
                {previewRecipe ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="font-en text-sm">{previewRecipe.word}</strong>{' '}
                      <span className="opacity-80">{previewRecipe.phonetic}</span> ·{' '}
                      <strong>{previewRecipe.meaningZh}</strong>（{previewRecipe.breakdownZh}）
                    </div>
                    <div className="font-extrabold">
                      {previewRecipe.isLegendary ? '★ 三阶传奇 · ' : ''}
                      {previewRecipe.effectName}：{previewRecipe.effectDesc}
                    </div>
                  </div>
                ) : (
                  <span>
                    提示：点击下方手牌中的 <strong>词根</strong>，再搭配 <strong>前缀</strong> 或{' '}
                    <strong>后缀</strong>（三张全配可触发传奇构词！）。当前手牌存在{' '}
                    <strong className="tabular-nums text-[#1F8A5B]">{craftableInHand.length}</strong>{' '}
                    个可炼成英语词。
                    {hintRecipe ? `（已为你填入「${hintRecipe.word}」）` : ''}
                  </span>
                )}
              </div>
            </section>

            {/* Player Hand (Bottom Card Tray) */}
            <section className="rounded-3xl border border-[#DCE5DA] bg-white p-4 shadow-xs">
              <div className="mb-2.5 flex items-center justify-between text-xs font-bold text-[#586B60]">
                <span>你的词缀符文手牌（点击放入炼金槽，已选词根时自动微亮可搭配词缀）</span>
                <span className="tabular-nums">手牌 {hand.length} 张</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-4">
                {hand.map((card) => {
                  const isSelected =
                    card.uid === prefixUid || card.uid === rootUid || card.uid === suffixUid;
                  const isCompatible = compatibleCardUids.has(card.uid);
                  const roleLabel =
                    card.def.role === 'prefix' ? '前缀' : card.def.role === 'root' ? '词根' : '后缀';
                  return (
                    <button
                      key={card.uid}
                      type="button"
                      disabled={enemyActing}
                      onClick={() => handleToggleCard(card)}
                      className={`flex min-h-[82px] flex-col justify-between rounded-2xl border-2 p-3 text-left transition-transform duration-150 ${
                        isSelected
                          ? '-translate-y-1 border-[#1F8A5B] bg-[#EAF8EF] shadow-sm'
                          : isCompatible
                          ? 'border-[#D9A441] bg-[#FFFDF5] hover:-translate-y-0.5'
                          : 'border-[#E1E9E0] bg-white hover:-translate-y-0.5 hover:border-[#A8C8B6]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-extrabold">
                        <span style={{ color: card.def.accentColor }}>{roleLabel}</span>
                        {isSelected ? (
                          <span className="text-[#1F8A5B]">已放入</span>
                        ) : isCompatible ? (
                          <span className="text-[#B87614]">可共振</span>
                        ) : null}
                      </div>
                      <div className="font-en text-lg font-black text-[#1E3328]">{card.def.text}</div>
                      <div className="truncate text-[11px] font-medium text-[#5D7366]">
                        {card.def.meaningZh}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════ */}
        {/* DRAFT PHASE (Between Waves)                                 */}
        {/* ═══════════════════════════════════════════════════════════ */}
        {phase === 'DRAFT' && (
          <section className="rounded-3xl border border-[#CFE0D4] bg-white p-6 shadow-sm">
            <div className="text-center">
              <p className="text-xs font-bold text-[#1F8A5B]">
                第 {waveIdx + 1} 波试炼大捷 · 自动回复 +22 HP
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-[#1E3328]">
                挑选 1 张稀有词缀符文牌加入牌组
              </h2>
              <p className="mt-1 text-xs text-[#586B60]">
                选中的新符文牌不仅本局立即生效，结算后还会永久解锁进你的炼金牌库！
              </p>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {draftOptions.map((card) => {
                const meta = RARITY_META[card.rarity];
                const isNew = !alcState.unlockedCardIds.includes(card.id);
                const roleLabel =
                  card.role === 'prefix' ? '前缀符文' : card.role === 'root' ? '词根核心' : '后缀符文';
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handlePickDraftCard(card)}
                    className="flex flex-col justify-between rounded-2xl border-2 p-5 text-left transition hover:-translate-y-1 hover:shadow-md"
                    style={{ borderColor: meta.borderColor, backgroundColor: meta.softBg }}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-extrabold">
                        <span style={{ color: meta.textColor }}>{meta.label} · {roleLabel}</span>
                        {isNew && <span className="text-[#C85A7C]">★ 新牌解锁</span>}
                      </div>
                      <div className="mt-3 font-en text-3xl font-black text-[#1E3328]">{card.text}</div>
                      <p className="mt-2 text-sm font-bold text-[#44584C]">{card.meaningZh}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-center rounded-xl bg-[#1F8A5B] py-2.5 text-xs font-extrabold text-white">
                      收入牌库 · 进军第 {waveIdx + 2} 波
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════ */}
        {/* SUMMARY PHASE                                               */}
        {/* ═══════════════════════════════════════════════════════════ */}
        {phase === 'SUMMARY' && summary && (
          <section className="rounded-3xl border border-[#CFE0D4] bg-white p-6 shadow-sm">
            <div className="text-center">
              <p className="text-xs font-bold text-[#1F8A5B]">
                {summary.won ? '词缀魔法炼金 · 三波全胜凯旋！' : `炼金试炼结算 · 突破 ${summary.wavesCleared} 波`}
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-[#1E3328]">
                本局共炼成 {summary.wordsForged.length} 个英语构词
              </h2>
              {summary.newlyDiscoveredCount > 0 && (
                <p className="mt-1 text-xs font-bold text-[#B87614]">
                  ★ 魔典新增收录 {summary.newlyDiscoveredCount} 个新单词！
                </p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-center text-xs tabular-nums sm:grid-cols-4">
              <div className="rounded-2xl border border-[#E5ECE4] bg-[#F9FBF9] p-3">
                <div className="text-[#586B60]">获得枫币</div>
                <div className="mt-1 text-lg font-black text-[#B86A12]">+{summary.earnedCoins}</div>
              </div>
              <div className="rounded-2xl border border-[#E5ECE4] bg-[#F9FBF9] p-3">
                <div className="text-[#586B60]">冒险经验</div>
                <div className="mt-1 text-lg font-black text-[#1F8A5B]">+{summary.earnedExp}</div>
              </div>
              <div className="rounded-2xl border border-[#E5ECE4] bg-[#F9FBF9] p-3">
                <div className="text-[#586B60]">宠物饼干</div>
                <div className="mt-1 text-lg font-black text-[#9A5B13]">+{summary.earnedBiscuits}</div>
              </div>
              <div className="rounded-2xl border border-[#E5ECE4] bg-[#F9FBF9] p-3">
                <div className="text-[#586B60]">星尘丝带</div>
                <div className="mt-1 text-lg font-black text-[#C85A7C]">+{summary.earnedStarRibbon}</div>
              </div>
            </div>

            {summary.newlyUnlockedCards.length > 0 && (
              <div className="mt-4 rounded-2xl border border-[#E6D4A1] bg-[#FFFBEB] px-4 py-3 text-xs font-bold text-[#9A5B13]">
                永久解锁新符文牌：
                {summary.newlyUnlockedCards.map((id) => AFFIX_CARD_BY_ID[id]?.text ?? id).join(' · ')}
              </div>
            )}

            {summary.wordsForged.length > 0 && (
              <div className="mt-4 rounded-2xl border border-[#DCE5DA] bg-[#F8FAF8] p-4">
                <div className="mb-2 text-xs font-bold text-[#1E3328]">本局炼成单词复习（点击朗读）</div>
                <div className="flex flex-wrap gap-2">
                  {summary.wordsForged.map((w) => {
                    const rec = AFFIX_WORD_RECIPES.find((r) => r.word === w);
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => speakEnglish(w, progress.audioPrefs.speechRate)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4E2D8] bg-white px-3 py-1.5 text-xs font-bold text-[#1E3328] hover:border-[#1F8A5B]"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[#1F8A5B]" />
                        <span className="font-en">{w}</span>
                        {rec && <span className="font-normal text-[#586B60]">{rec.meaningZh}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startNewRun}
                className="flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#1F8A5B] px-6 text-sm font-extrabold text-white hover:bg-[#176F48]"
              >
                <Wand2 className="h-4 w-4" />
                再来一局炼金试炼
              </button>
              <button
                type="button"
                onClick={() => setPhase('LOBBY')}
                className="min-h-[44px] rounded-2xl border border-[#D4DFD7] bg-white px-5 text-sm font-bold text-[#2F4538] hover:bg-[#F5FAF4]"
              >
                查看词源魔典与奖励
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
