import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coffee,
  Flame,
  Heart,
  Home,
  MessageCircleHeart,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  UploadCloud,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { PlayerProgress, RpgState, WeatherId } from '../types';
import { getPetById } from '../data';
import { JOBS } from '../data/rpgData';
import { computeStreakFromDates, createInitialRpgState } from '../utils/rpgEngine';
import { audioEngine, speakEnglish, stopSpeaking } from '../utils/audio';
import {
  CURATED_ISLAND_NEIGHBORS,
  deleteGuestbookNote,
  fetchGuestbookNotes,
  fetchMyLikedStatus,
  fetchPlazaShowcases,
  postGuestbookNote,
  publishMyShowcase,
  QUICK_ENGLISH_BLESSINGS,
  toggleShowcaseLikeAtomic,
  type GuestbookNoteItem,
  type PublicShowcaseProfile,
} from '../utils/plazaSync';
import { HeroPaperDoll } from './HeroPaperDoll';
import { TreehouseScene } from './TreehouseScene';

type PlazaTab = 'leaderboard' | 'plaza';
type BoardCategory = 'tower' | 'alchemy' | 'cafe' | 'streak';

interface IslandPlazaViewProps {
  authUser: User | null;
  displayName: string;
  progress: PlayerProgress;
  activeWeatherId: WeatherId;
  speechRate: number;
  onOpenAccount: () => void;
  onGrantVisitorCoinBonus: (coins: number, reason: string) => boolean;
  onBack: () => void;
}

function buildShowcasePreviewRpg(showcase: PublicShowcaseProfile): RpgState {
  const base = createInitialRpgState(0);
  return {
    ...base,
    level: showcase.level,
    jobId: showcase.jobId,
    avatarGender: showcase.avatarGender,
    avatarBaseStyle: showcase.avatarBaseStyle,
    hairColor: showcase.hairColor,
    outfitLookMode: showcase.outfitLookMode,
    hideBattleHat: showcase.hideBattleHat,
    equippedCosmetics: showcase.equippedCosmetics,
    treehouse: {
      ...base.treehouse,
      themeId: showcase.treehouseThemeId,
      placedFurniture: showcase.placedFurniture,
    },
  };
}

export function IslandPlazaView({
  authUser,
  displayName,
  progress,
  activeWeatherId,
  speechRate,
  onOpenAccount,
  onGrantVisitorCoinBonus,
  onBack,
}: IslandPlazaViewProps) {
  const [tab, setTab] = useState<PlazaTab>('leaderboard');
  const [boardCategory, setBoardCategory] = useState<BoardCategory>('tower');
  const [cloudList, setCloudList] = useState<PublicShowcaseProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Publish my showcase controls
  const [bioDraft, setBioDraft] = useState('Learning English and decorating my floating treehouse!');
  const [publishing, setPublishing] = useState(false);

  // Visiting a player's Treehouse / OOTD detail modal
  const [visiting, setVisiting] = useState<PublicShowcaseProfile | null>(null);
  const [visitedLiked, setVisitedLiked] = useState(false);
  const [npcLikedMap, setNpcLikedMap] = useState<Record<string, boolean>>({});
  const [likeBusy, setLikeBusy] = useState(false);
  const [guestbook, setGuestbook] = useState<GuestbookNoteItem[]>([]);
  const [guestbookLoading, setGuestbookLoading] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const mountedRef = useRef(true);
  const listSeqRef = useRef(0);
  const visitSeqRef = useRef(0);
  const rewardedLikeTargetsRef = useRef<Set<string>>(new Set());

  const liveStreakDays = useMemo(
    () => computeStreakFromDates(progress.rpg.learningAnalytics?.checkInDates ?? []),
    [progress.rpg.learningAnalytics?.checkInDates]
  );

  const closeVisitModal = () => {
    visitSeqRef.current += 1;
    stopSpeaking();
    setVisiting(null);
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      listSeqRef.current += 1;
      visitSeqRef.current += 1;
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!visiting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        visitSeqRef.current += 1;
        stopSpeaking();
        setVisiting(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visiting]);

  const loadShowcases = async () => {
    const seq = ++listSeqRef.current;
    setLoading(true);
    setErrorMsg(null);
    try {
      const items = await fetchPlazaShowcases(30);
      if (!mountedRef.current || seq !== listSeqRef.current) return;
      setCloudList(items);
      if (authUser) {
        const mine = items.find((i) => i.uid === authUser.uid);
        if (mine?.bioEn) setBioDraft(mine.bioEn);
      }
    } catch (err) {
      if (!mountedRef.current || seq !== listSeqRef.current) return;
      setErrorMsg(
        err instanceof Error ? err.message : '暂时无法加载广场榜单，已为你展示驻岛邻居风采。'
      );
    } finally {
      if (mountedRef.current && seq === listSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    void loadShowcases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.uid]);

  // Combine real cloud players with curated island neighbors (cloud players always keep priority)
  const combinedShowcases = useMemo(() => {
    const map = new Map<string, PublicShowcaseProfile>();
    for (const item of cloudList) {
      map.set(item.uid, item);
    }
    for (const npc of CURATED_ISLAND_NEIGHBORS) {
      if (!map.has(npc.uid)) {
        map.set(npc.uid, {
          ...npc,
          likesCount: npc.likesCount + (npcLikedMap[npc.uid] ? 1 : 0),
        });
      }
    }
    return Array.from(map.values());
  }, [cloudList, npcLikedMap]);

  const sortedLeaderboard = useMemo(() => {
    const list = [...combinedShowcases];
    list.sort((a, b) => {
      if (boardCategory === 'tower') {
        return b.towerBestFloor - a.towerBestFloor || b.level - a.level;
      }
      if (boardCategory === 'alchemy') {
        return b.alchemyWordsCount - a.alchemyWordsCount || b.totalStars - a.totalStars;
      }
      if (boardCategory === 'cafe') {
        return b.cafeReputation - a.cafeReputation || b.likesCount - a.likesCount;
      }
      return b.streakDays - a.streakDays || b.totalStars - a.totalStars;
    });
    return list;
  }, [boardCategory, combinedShowcases]);

  const handlePublishMine = async () => {
    if (!authUser || !authUser.emailVerified) {
      onOpenAccount();
      return;
    }
    setPublishing(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const saved = await publishMyShowcase({
        uid: authUser.uid,
        displayName,
        bioEn: bioDraft,
        progress,
      });
      setCloudList((prev) => {
        const filtered = prev.filter((item) => item.uid !== saved.uid);
        return [saved, ...filtered];
      });
      audioEngine.playStar();
      setNoticeMsg('已将你的最新穿搭、树屋装潢与赛季战绩同步到浮岛广场！');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '同步名片失败，请稍后重试。');
    } finally {
      setPublishing(false);
    }
  };

  const handleOpenVisit = async (target: PublicShowcaseProfile) => {
    const seq = ++visitSeqRef.current;
    audioEngine.playPortal();
    stopSpeaking();
    setVisiting(target);
    setNoteDraft('');
    setNoticeMsg(null);
    setErrorMsg(null);

    if (target.isResidentNpc) {
      setVisitedLiked(Boolean(npcLikedMap[target.uid]));
      setGuestbook([
        {
          id: `npc_welcome_${target.uid}`,
          targetUid: target.uid,
          authorUid: target.uid,
          authorName: target.displayName,
          authorGender: target.avatarGender,
          authorStyle: target.avatarBaseStyle,
          messageEn: target.bioEn,
          createdAtMs: null,
        },
      ]);
      setGuestbookLoading(false);
      return;
    }

    setVisitedLiked(false);
    setGuestbook([]);
    setGuestbookLoading(true);
    try {
      const [liked, notes] = await Promise.all([
        authUser ? fetchMyLikedStatus(target.uid, authUser.uid) : Promise.resolve(false),
        fetchGuestbookNotes(target.uid, 20),
      ]);
      if (!mountedRef.current || seq !== visitSeqRef.current) return;
      setVisitedLiked(liked);
      setGuestbook(notes);
    } catch {
      if (!mountedRef.current || seq !== visitSeqRef.current) return;
      setGuestbook([]);
    } finally {
      if (mountedRef.current && seq === visitSeqRef.current) {
        setGuestbookLoading(false);
      }
    }
  };

  const handleToggleLike = async () => {
    if (!visiting) return;
    if (visiting.isResidentNpc) {
      const wasLiked = Boolean(npcLikedMap[visiting.uid]);
      setNpcLikedMap((prev) => ({ ...prev, [visiting.uid]: !wasLiked }));
      setVisitedLiked(!wasLiked);
      setVisiting((prev) =>
        prev
          ? { ...prev, likesCount: Math.max(0, prev.likesCount + (wasLiked ? -1 : 1)) }
          : null
      );
      if (!wasLiked && !rewardedLikeTargetsRef.current.has(visiting.uid)) {
        rewardedLikeTargetsRef.current.add(visiting.uid);
        audioEngine.playCoin();
        const granted = onGrantVisitorCoinBonus(
          10,
          `给驻岛邻居「${visiting.displayName}」送出星光赞`
        );
        setNoticeMsg(
          granted
            ? `已给驻岛邻居「${visiting.displayName}」送出星光赞，获赠 +10 枫币！`
            : `已给驻岛邻居「${visiting.displayName}」送出星光赞！（今日互访奖励已达 5 次上限）`
        );
      }
      return;
    }

    if (!authUser || !authUser.emailVerified) {
      onOpenAccount();
      return;
    }
    if (authUser.uid === visiting.uid) {
      setNoticeMsg('这是你自己的浮岛树屋，快邀请其他冒险家来串门点赞吧！');
      return;
    }

    const targetUid = visiting.uid;
    const targetName = visiting.displayName;
    setLikeBusy(true);
    setErrorMsg(null);
    try {
      const res = await toggleShowcaseLikeAtomic({
        targetUid,
        myUid: authUser.uid,
        currentlyLiked: visitedLiked,
        currentLikesCount: visiting.likesCount,
      });
      if (!mountedRef.current) return;
      setVisitedLiked(res.liked);
      setVisiting((prev) =>
        prev && prev.uid === targetUid ? { ...prev, likesCount: res.nextLikesCount } : prev
      );
      setCloudList((prev) =>
        prev.map((item) =>
          item.uid === targetUid ? { ...item, likesCount: res.nextLikesCount } : item
        )
      );
      if (res.liked && !rewardedLikeTargetsRef.current.has(targetUid)) {
        rewardedLikeTargetsRef.current.add(targetUid);
        audioEngine.playCoin();
        const granted = onGrantVisitorCoinBonus(10, `给「${targetName}」的穿搭与树屋点星光赞`);
        setNoticeMsg(
          granted
            ? `已为「${targetName}」投出星光赞，获赠 +10 枫币！`
            : `已为「${targetName}」投出星光赞！（今日互访奖励已达 5 次上限）`
        );
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : '点赞未能完成，请稍后重试。');
    } finally {
      if (mountedRef.current) setLikeBusy(false);
    }
  };

  const handleSendNote = async (textOverride?: string) => {
    if (!visiting) return;
    const msg = (textOverride ?? noteDraft).trim();
    if (msg.length < 2) return;

    if (visiting.isResidentNpc) {
      const localNote: GuestbookNoteItem = {
        id: `local_${Date.now()}`,
        targetUid: visiting.uid,
        authorUid: authUser?.uid ?? 'guest',
        authorName: displayName,
        authorGender: progress.rpg.avatarGender,
        authorStyle: progress.rpg.avatarBaseStyle,
        messageEn: msg.slice(0, 140),
        createdAtMs: Date.now(),
      };
      setGuestbook((prev) => [localNote, ...prev]);
      setNoteDraft('');
      audioEngine.playStar();
      const granted = onGrantVisitorCoinBonus(12, `给「${visiting.displayName}」留下英语祝福便签`);
      setNoticeMsg(
        granted
          ? `已留下英语祝福便签，获赠 +12 枫币！`
          : `已留下英语祝福便签！（今日互访奖励已达 5 次上限）`
      );
      return;
    }

    if (!authUser || !authUser.emailVerified) {
      onOpenAccount();
      return;
    }

    const targetUid = visiting.uid;
    const targetName = visiting.displayName;
    setNoteBusy(true);
    setErrorMsg(null);
    try {
      const created = await postGuestbookNote({
        targetUid,
        authorUid: authUser.uid,
        authorName: displayName,
        authorGender: progress.rpg.avatarGender,
        authorStyle: progress.rpg.avatarBaseStyle,
        messageEn: msg,
      });
      if (!mountedRef.current) return;
      setGuestbook((prev) => [created, ...prev]);
      setNoteDraft('');
      audioEngine.playStar();
      if (targetUid !== authUser.uid) {
        const granted = onGrantVisitorCoinBonus(12, `在「${targetName}」树屋留下英语祝福`);
        setNoticeMsg(
          granted
            ? `已给「${targetName}」留下英语祝福便签，获赠 +12 枫币！`
            : `已给「${targetName}」留下英语祝福便签！（今日互访奖励已达 5 次上限）`
        );
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : '留言发送失败，请稍后重试。');
    } finally {
      if (mountedRef.current) setNoteBusy(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!visiting || visiting.isResidentNpc) {
      setGuestbook((prev) => prev.filter((n) => n.id !== noteId));
      return;
    }
    setErrorMsg(null);
    try {
      await deleteGuestbookNote(visiting.uid, noteId);
      if (!mountedRef.current) return;
      setGuestbook((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : '删除留言失败，请稍后重试。');
    }
  };

  const getBoardMetric = (item: PublicShowcaseProfile) => {
    if (boardCategory === 'tower') return `第 ${item.towerBestFloor} 层`;
    if (boardCategory === 'alchemy') return `${item.alchemyWordsCount} 构词`;
    if (boardCategory === 'cafe') return `${item.cafeReputation} 声望`;
    return `${item.streakDays} 天连胜 · ${item.totalStars} 星`;
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D2E25] hover:border-[#1F8A5B]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>返回地图</span>
          </button>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1D2E25]">
              浮岛云端广场 · 名人堂与树屋串门
            </h1>
            <p className="text-xs text-[#586B60]">
              展示你的 OOTD 穿搭与赛季战绩，拜访其他冒险家的树屋并留下英语祝福便签
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadShowcases()}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl border border-[#D7E2D6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D2E25] hover:border-[#1F8A5B] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>刷新广场</span>
        </button>
      </div>

      {/* Publish My Showcase Card */}
      <section className="mt-5 rounded-2xl border border-[#CFE0D2] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="shrink-0 rounded-2xl border border-[#E5EDE4] bg-[#F8FAF7] p-2">
              <HeroPaperDoll rpg={progress.rpg} size={74} showMedal={false} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-base font-extrabold text-[#1D2E25]">
                  {displayName}
                </span>
                <span className="rounded-md bg-[#EFF9F3] px-2 py-0.5 text-[11px] font-bold text-[#176844] tabular-nums">
                  Lv.{progress.rpg.level} · {(JOBS[progress.rpg.jobId] ?? JOBS.beginner).name}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#586B60] tabular-nums">
                <span>星光塔 {progress.rpg.starTower?.bestFloor ?? 0} 层</span>
                <span>构词 {progress.rpg.affixAlchemy?.discoveredWords?.length ?? 0} 词</span>
                <span>小铺声望 {progress.rpg.treehouseCafe?.reputation ?? 0}</span>
                <span>连胜 {liveStreakDays} 天</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={bioDraft}
                  maxLength={100}
                  onChange={(e) => setBioDraft(e.target.value)}
                  placeholder="写一句英文树屋迎宾语，例如：Welcome to my starlight treehouse!"
                  className="w-full min-w-[220px] max-w-md rounded-xl border border-[#D7E2D6] bg-[#FCFDFB] px-3 py-1.5 text-xs text-[#1D2E25] outline-none focus:border-[#1F8A5B]"
                />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={publishing}
              onClick={() => void handlePublishMine()}
              className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#176F48] disabled:opacity-50"
            >
              <UploadCloud className="h-4 w-4" />
              <span>
                {publishing
                  ? '同步名片中...'
                  : authUser
                  ? '发布/刷新我的广场名片'
                  : '登录 Google 账号上榜'}
              </span>
            </button>
          </div>
        </div>

        {noticeMsg && (
          <div className="mt-3 rounded-xl border border-[#BFE3CE] bg-[#EFF9F3] px-3.5 py-2 text-xs font-semibold text-[#176844]">
            {noticeMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mt-3 rounded-xl border border-[#F0C89B] bg-[#FFF6EB] px-3.5 py-2 text-xs font-semibold text-[#9A5212]">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Main Mode Tabs */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5DA] pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'leaderboard'
                ? 'bg-[#1F8A5B] text-white'
                : 'border border-[#D7E2D6] bg-white text-[#4D5F53] hover:border-[#1F8A5B]'
            }`}
          >
            <Trophy className="h-4 w-4" />
            <span>浮岛名人堂 · 赛季榜</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('plaza')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'plaza'
                ? 'bg-[#1F8A5B] text-white'
                : 'border border-[#D7E2D6] bg-white text-[#4D5F53] hover:border-[#1F8A5B]'
            }`}
          >
            <Home className="h-4 w-4" />
            <span>穿搭广场 & 树屋串门 ({combinedShowcases.length})</span>
          </button>
        </div>

        {tab === 'leaderboard' && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                { id: 'tower', label: '星光爬塔', icon: Sparkles },
                { id: 'alchemy', label: '构词词典', icon: Wand2 },
                { id: 'cafe', label: '树屋小铺', icon: Coffee },
                { id: 'streak', label: '打卡连胜', icon: Flame },
              ] as const
            ).map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setBoardCategory(cat.id)}
                  className={`flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                    boardCategory === cat.id
                      ? 'bg-[#EDF7E8] text-[#176844] ring-1 ring-[#1F8A5B]'
                      : 'bg-white text-[#586B60] ring-1 ring-[#DCE5DA] hover:text-[#1D2E25]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* TAB 1: LEADERBOARDS */}
      {tab === 'leaderboard' && (
        <div className="mt-5 space-y-2.5">
          {sortedLeaderboard.map((item, idx) => {
            const rank = idx + 1;
            const isMe = authUser?.uid === item.uid;
            const previewRpg = buildShowcasePreviewRpg(item);
            return (
              <div
                key={item.uid}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                  isMe
                    ? 'border-[#1F8A5B] bg-[#F3FAF5]'
                    : 'border-[#DCE5DA] bg-white hover:border-[#B6CEBE]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold tabular-nums ${
                      rank === 1
                        ? 'bg-[#FFF0C2] text-[#9A5B06]'
                        : rank === 2
                        ? 'bg-[#E9EEF2] text-[#455663]'
                        : rank === 3
                        ? 'bg-[#F8E4D4] text-[#8E4B22]'
                        : 'bg-[#F3F7F2] text-[#586B60]'
                    }`}
                  >
                    #{rank}
                  </div>
                  <div className="shrink-0">
                    <HeroPaperDoll rpg={previewRpg} size={52} showMedal={false} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-display text-sm font-extrabold text-[#1D2E25]">
                        {item.displayName}
                      </span>
                      {isMe && (
                        <span className="rounded bg-[#1F8A5B] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          我
                        </span>
                      )}
                      {item.isResidentNpc && (
                        <span className="rounded bg-[#EFF4F8] px-1.5 py-0.5 text-[10px] font-bold text-[#46627A]">
                          驻岛邻居
                        </span>
                      )}
                      <span className="text-xs text-[#586B60] tabular-nums">
                        Lv.{item.level} · {(JOBS[item.jobId] ?? JOBS.beginner).name}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#586B60]">{item.bioEn}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right tabular-nums">
                    <div className="font-display text-sm font-extrabold text-[#1F8A5B]">
                      {getBoardMetric(item)}
                    </div>
                    <div className="flex items-center justify-end gap-1 text-[11px] text-[#C85A7C]">
                      <Heart className="h-3 w-3 fill-[#C85A7C]" />
                      <span>{item.likesCount} 星光赞</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleOpenVisit(item)}
                    className="rounded-xl border border-[#CFE0D2] bg-[#F8FAF7] px-3 py-2 text-xs font-bold text-[#1D2E25] hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
                  >
                    串门树屋
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: OOTD PLAZA & TREEHOUSE VISITS */}
      {tab === 'plaza' && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {combinedShowcases.map((item) => {
            const previewRpg = buildShowcasePreviewRpg(item);
            const isMe = authUser?.uid === item.uid;
            return (
              <div
                key={item.uid}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE5DA] bg-white p-4 shadow-2xs transition-colors hover:border-[#1F8A5B]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate font-display text-base font-extrabold text-[#1D2E25]">
                          {item.displayName}
                        </h3>
                        {isMe && (
                          <span className="rounded bg-[#1F8A5B] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            我的名片
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#586B60] tabular-nums">
                        Lv.{item.level} · {item.totalStars} 星 · 连胜 {item.streakDays} 天
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-[#FDF2F6] px-2 py-1 text-xs font-bold text-[#C85A7C] tabular-nums">
                      <Heart className="h-3.5 w-3.5 fill-[#C85A7C]" />
                      <span>{item.likesCount}</span>
                    </div>
                  </div>

                  <div className="my-4 flex items-center justify-center rounded-xl bg-gradient-to-b from-[#EDF7F1] to-[#FAFBF8] py-4">
                    <HeroPaperDoll rpg={previewRpg} size={112} showMedal={false} />
                  </div>

                  <div className="flex items-start gap-1.5 rounded-xl bg-[#F8FAF7] px-3 py-2 text-xs text-[#3C5044]">
                    <span className="flex-1 italic">&ldquo;{item.bioEn}&rdquo;</span>
                    <button
                      type="button"
                      onClick={() => speakEnglish(item.bioEn, speechRate)}
                      aria-label="朗读迎宾英文"
                      className="shrink-0 text-[#1F8A5B] hover:text-[#176844]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleOpenVisit(item)}
                  className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1F8A5B] py-2.5 text-xs font-bold text-white hover:bg-[#176F48]"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>进入 TA 的树屋 · 点赞留言</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TREEHOUSE VISIT & GUESTBOOK MODAL */}
      {visiting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D2E25]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="拜访浮岛树屋"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeVisitModal();
          }}
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#D4DEC9] bg-[#FCFDFB] p-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EDE4] pb-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#1D2E25]">
                  {visiting.displayName} 的浮岛树屋
                </h2>
                <p className="text-xs text-[#586B60] tabular-nums">
                  Lv.{visiting.level} · 星光塔 {visiting.towerBestFloor} 层 · 构词 {visiting.alchemyWordsCount} 词 · 树屋小铺 {visiting.cafeReputation} 声望
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={likeBusy}
                  onClick={() => void handleToggleLike()}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    visitedLiked
                      ? 'bg-[#C85A7C] text-white'
                      : 'border border-[#E7C2CE] bg-[#FFF5F8] text-[#B8456A] hover:bg-[#FCE6EE]'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${visitedLiked ? 'fill-white' : ''}`} />
                  <span>{visitedLiked ? '已送星光赞' : '投星光赞'} ({visiting.likesCount})</span>
                </button>
                <button
                  type="button"
                  onClick={closeVisitModal}
                  className="rounded-xl border border-[#DCE5DA] bg-white px-3 py-2 text-xs font-semibold text-[#586B60] hover:text-[#1D2E25]"
                >
                  离开树屋
                </button>
              </div>
            </div>

            {/* Live Visited Treehouse Scene */}
            <div className="mt-4 overflow-hidden rounded-2xl border border-[#DCE5DA]">
              <TreehouseScene
                rpg={buildShowcasePreviewRpg(visiting)}
                activePet={getPetById(visiting.activePetId)}
                invitedPartnerId="luna"
                weatherId={activeWeatherId}
                partnerSpeech={visiting.bioEn}
                hideSpeechBubble={false}
              />
            </div>

            {/* English Blessing Guestbook */}
            <div className="mt-4 rounded-2xl border border-[#DCE5DA] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1D2E25]">
                  <MessageCircleHeart className="h-4 w-4 text-[#1F8A5B]" />
                  <span>树屋英语祝福留言板</span>
                </div>
                <span className="text-[11px] text-[#586B60]">用英语送出祝福可获 +12 枫币</span>
              </div>

              {/* Quick English Blessing Chips */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {QUICK_ENGLISH_BLESSINGS.map((b) => (
                  <button
                    key={b.en}
                    type="button"
                    disabled={noteBusy}
                    onClick={() => void handleSendNote(b.en)}
                    className="rounded-lg border border-[#D4DEC9] bg-[#F8FAF7] px-2.5 py-1 text-[11px] font-medium text-[#355148] hover:border-[#1F8A5B] hover:text-[#1F8A5B]"
                    title={b.zh}
                  >
                    + {b.en}
                  </button>
                ))}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={noteDraft}
                  maxLength={140}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !noteBusy) void handleSendNote();
                  }}
                  placeholder="输入一句英语祝福，例如：Nice outfit! Keep going!"
                  className="flex-1 rounded-xl border border-[#D7E2D6] bg-[#FCFDFB] px-3 py-2 text-xs text-[#1D2E25] outline-none focus:border-[#1F8A5B]"
                />
                <button
                  type="button"
                  disabled={noteBusy || noteDraft.trim().length < 2}
                  onClick={() => void handleSendNote()}
                  className="flex items-center gap-1.5 rounded-xl bg-[#1F8A5B] px-4 py-2 text-xs font-bold text-white hover:bg-[#176F48] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>留言</span>
                </button>
              </div>

              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                {guestbookLoading ? (
                  <p className="py-3 text-center text-xs text-[#6E7F74]">正在读取树屋留言...</p>
                ) : guestbook.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[#6E7F74]">
                    还没有留言，成为第一位留下英语祝福的访客吧！
                  </p>
                ) : (
                  guestbook.map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#E5EDE4] bg-[#FAFBF9] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-bold text-[#1D2E25]">
                          <Star className="h-3 w-3 fill-[#D98218] text-[#D98218]" />
                          <span>{n.authorName}</span>
                        </div>
                        <p className="mt-0.5 text-[#3C5044]">{n.messageEn}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => speakEnglish(n.messageEn, speechRate)}
                          aria-label="朗读留言"
                          className="rounded-md p-1 text-[#1F8A5B] hover:bg-[#EFF9F3]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        {authUser && (n.authorUid === authUser.uid || visiting.uid === authUser.uid) && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteNote(n.id)}
                            aria-label="删除留言"
                            className="rounded-md p-1 text-[#9A4238] hover:bg-[#FDF3F2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
