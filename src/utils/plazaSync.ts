import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  AvatarBaseStyleId,
  AvatarGender,
  CosmeticLoadout,
  JobId,
  OutfitLookMode,
  PlayerProgress,
  TreehouseFurnitureId,
  TreehouseSlot,
  TreehouseThemeId,
} from '../types';
import {
  auth,
  db,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
} from '../firebase';
import {
  clampInt,
  CLOUD_SCHEMA_VERSION,
  computeTotalStars,
  MAX_LEVEL,
  MAX_STARS,
  sanitizeDisplayName,
  VALID_ID_REGEX,
} from './cloudSync';
import { computeStreakFromDates } from './rpgEngine';

export interface PublicShowcaseProfile {
  uid: string;
  displayName: string;
  bioEn: string;
  avatarGender: AvatarGender;
  avatarBaseStyle: AvatarBaseStyleId;
  hairColor: string;
  jobId: JobId;
  outfitLookMode: OutfitLookMode;
  hideBattleHat: boolean;
  equippedCosmetics: CosmeticLoadout;
  treehouseThemeId: TreehouseThemeId;
  placedFurniture: Record<TreehouseSlot, TreehouseFurnitureId | null>;
  activePetId: string;
  level: number;
  totalStars: number;
  towerBestFloor: number;
  alchemyWordsCount: number;
  cafeReputation: number;
  streakDays: number;
  likesCount: number;
  updatedAtMs: number | null;
  isResidentNpc?: boolean;
}

export interface GuestbookNoteItem {
  id: string;
  targetUid: string;
  authorUid: string;
  authorName: string;
  authorGender: AvatarGender;
  authorStyle: AvatarBaseStyleId;
  messageEn: string;
  createdAtMs: number | null;
}

export const QUICK_ENGLISH_BLESSINGS: Array<{ en: string; zh: string }> = [
  { en: 'Your treehouse looks so cozy! Keep shining!', zh: '你的树屋好温馨呀！继续闪耀吧！' },
  { en: 'Awesome outfit! Good luck on your English adventure!', zh: '穿搭超好看！祝你的英语冒险顺利！' },
  { en: 'Love your floating island style. See you in Star Tower!', zh: '好喜欢你的浮岛风格，星光塔见！' },
  { en: 'Great job learning every day! You inspire me!', zh: '每天坚持学习太厉害啦，很有榜样感！' },
];

/** Curated island resident showcases so the Plaza & Treehouse Visit feel vibrant even for early visitors */
export const CURATED_ISLAND_NEIGHBORS: PublicShowcaseProfile[] = [
  {
    uid: 'npc_island_luna',
    displayName: '星图学者 · 露娜',
    bioEn: 'Reading under the starlight tree with honey chamomile tea!',
    avatarGender: 'female',
    avatarBaseStyle: 'female_cute',
    hairColor: '#5B4E8C',
    jobId: 'archmage',
    outfitLookMode: 'base_style',
    hideBattleHat: true,
    equippedCosmetics: { hairpiece: 'cos_flower_crown', wing: 'cos_angel_wings', aura: 'cos_music_notes' },
    treehouseThemeId: 'theme_starlight_dome',
    placedFurniture: {
      tea_table: 'furn_tea_sakura',
      window_decor: 'furn_win_chime',
      bookshelf: 'furn_shelf_star',
      rug: 'furn_rug_cloud',
      music_box: 'furn_music_crystal',
      trophy_shelf: 'furn_trophy_royal',
    },
    activePetId: 'xingli',
    level: 14,
    totalStars: 38,
    towerBestFloor: 16,
    alchemyWordsCount: 18,
    cafeReputation: 140,
    streakDays: 12,
    likesCount: 28,
    updatedAtMs: null,
    isResidentNpc: true,
  },
  {
    uid: 'npc_island_moko',
    displayName: '甜风剑士 · 莫可',
    bioEn: 'Practice makes progress! Come taste my blueberry scones.',
    avatarGender: 'male',
    avatarBaseStyle: 'male_sunny',
    hairColor: '#9C5C34',
    jobId: 'paladin',
    outfitLookMode: 'base_style',
    hideBattleHat: true,
    equippedCosmetics: { hairpiece: 'cos_cat_ears', wing: 'cos_butterfly_wings', aura: null },
    treehouseThemeId: 'theme_sakura_loft',
    placedFurniture: {
      tea_table: 'furn_tea_sakura',
      window_decor: 'furn_win_chime',
      bookshelf: 'furn_shelf_oak',
      rug: 'furn_rug_clover',
      music_box: 'furn_music_gramophone',
      trophy_shelf: 'furn_trophy_wood',
    },
    activePetId: 'shanhu',
    level: 11,
    totalStars: 29,
    towerBestFloor: 11,
    alchemyWordsCount: 14,
    cafeReputation: 185,
    streakDays: 9,
    likesCount: 19,
    updatedAtMs: null,
    isResidentNpc: true,
  },
  {
    uid: 'npc_island_kuri',
    displayName: '林风工匠 · 库里',
    bioEn: 'Collecting root words and carving music boxes in the breeze.',
    avatarGender: 'male',
    avatarBaseStyle: 'male_cool',
    hairColor: '#2B3A42',
    jobId: 'windrunner',
    outfitLookMode: 'base_style',
    hideBattleHat: true,
    equippedCosmetics: { hairpiece: null, wing: 'cos_star_cloak', aura: 'cos_sakura_petals' },
    treehouseThemeId: 'theme_meadow_wood',
    placedFurniture: {
      tea_table: 'furn_tea_honey',
      window_decor: 'furn_win_ivy',
      bookshelf: 'furn_shelf_star',
      rug: 'furn_rug_clover',
      music_box: 'furn_music_gramophone',
      trophy_shelf: 'furn_trophy_royal',
    },
    activePetId: 'fengling',
    level: 12,
    totalStars: 33,
    towerBestFloor: 13,
    alchemyWordsCount: 22,
    cafeReputation: 95,
    streakDays: 15,
    likesCount: 24,
    updatedAtMs: null,
    isResidentNpc: true,
  },
];

function toMillis(ts: unknown): number | null {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: unknown }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return null;
}

function sanitizeIdOrFallback(raw: unknown, fallback: string, maxLen = 48): string {
  if (typeof raw === 'string' && raw.length >= 1 && raw.length <= maxLen && VALID_ID_REGEX.test(raw)) {
    return raw;
  }
  return fallback;
}

function sanitizeHairHex(raw: unknown): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw)) return raw;
  return '#5C3D2E';
}

function parseShowcaseDoc(id: string, data: Record<string, unknown>): PublicShowcaseProfile {
  const rawCosm = (data.equippedCosmetics && typeof data.equippedCosmetics === 'object'
    ? data.equippedCosmetics
    : {}) as Record<string, unknown>;
  const rawFurn = (data.placedFurniture && typeof data.placedFurniture === 'object'
    ? data.placedFurniture
    : {}) as Record<string, unknown>;

  return {
    uid: typeof data.uid === 'string' ? data.uid : id,
    displayName: sanitizeDisplayName(typeof data.displayName === 'string' ? data.displayName : undefined),
    bioEn: typeof data.bioEn === 'string' ? data.bioEn.slice(0, 100) : 'Exploring Context Islands!',
    avatarGender: data.avatarGender === 'male' ? 'male' : 'female',
    avatarBaseStyle: sanitizeIdOrFallback(data.avatarBaseStyle, 'female_cute') as AvatarBaseStyleId,
    hairColor: sanitizeHairHex(data.hairColor),
    jobId: sanitizeIdOrFallback(data.jobId, 'beginner', 40) as JobId,
    outfitLookMode: data.outfitLookMode === 'equipment' ? 'equipment' : 'base_style',
    hideBattleHat: data.hideBattleHat !== false,
    equippedCosmetics: {
      hairpiece: typeof rawCosm.hairpiece === 'string' ? (rawCosm.hairpiece as CosmeticLoadout['hairpiece']) : null,
      wing: typeof rawCosm.wing === 'string' ? (rawCosm.wing as CosmeticLoadout['wing']) : null,
      aura: typeof rawCosm.aura === 'string' ? (rawCosm.aura as CosmeticLoadout['aura']) : null,
    },
    treehouseThemeId: sanitizeIdOrFallback(data.treehouseThemeId, 'theme_meadow_wood') as TreehouseThemeId,
    placedFurniture: {
      tea_table: typeof rawFurn.tea_table === 'string' ? (rawFurn.tea_table as TreehouseFurnitureId) : null,
      window_decor: typeof rawFurn.window_decor === 'string' ? (rawFurn.window_decor as TreehouseFurnitureId) : null,
      bookshelf: typeof rawFurn.bookshelf === 'string' ? (rawFurn.bookshelf as TreehouseFurnitureId) : null,
      rug: typeof rawFurn.rug === 'string' ? (rawFurn.rug as TreehouseFurnitureId) : null,
      music_box: typeof rawFurn.music_box === 'string' ? (rawFurn.music_box as TreehouseFurnitureId) : null,
      trophy_shelf: typeof rawFurn.trophy_shelf === 'string' ? (rawFurn.trophy_shelf as TreehouseFurnitureId) : null,
    },
    activePetId: sanitizeIdOrFallback(data.activePetId, 'xingli'),
    level: clampInt(Number(data.level ?? 1), 1, MAX_LEVEL),
    totalStars: clampInt(Number(data.totalStars ?? 0), 0, MAX_STARS),
    towerBestFloor: clampInt(Number(data.towerBestFloor ?? 0), 0, 999),
    alchemyWordsCount: clampInt(Number(data.alchemyWordsCount ?? 0), 0, 500),
    cafeReputation: clampInt(Number(data.cafeReputation ?? 0), 0, 999999),
    streakDays: clampInt(Number(data.streakDays ?? 0), 0, 3650),
    likesCount: clampInt(Number(data.likesCount ?? 0), 0, 999999),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function publishMyShowcase(params: {
  uid: string;
  displayName: string;
  bioEn: string;
  progress: PlayerProgress;
}): Promise<PublicShowcaseProfile> {
  const { uid, progress } = params;
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    throw new Error('请先登录已验证的 Google 账号，再发布名片到浮岛广场。');
  }
  const ref = doc(db, 'publicShowcase', uid);
  const cleanName = sanitizeDisplayName(params.displayName);
  const cleanBio = params.bioEn.trim().slice(0, 100) || 'Learning English on Context Islands!';

  const baseFields = {
    displayName: cleanName,
    bioEn: cleanBio,
    avatarGender: (progress.rpg.avatarGender === 'male' ? 'male' : 'female') as AvatarGender,
    avatarBaseStyle: sanitizeIdOrFallback(progress.rpg.avatarBaseStyle, 'female_cute') as AvatarBaseStyleId,
    hairColor: sanitizeHairHex(progress.rpg.hairColor),
    jobId: sanitizeIdOrFallback(progress.rpg.jobId, 'beginner', 40) as JobId,
    outfitLookMode: (progress.rpg.outfitLookMode === 'equipment' ? 'equipment' : 'base_style') as OutfitLookMode,
    hideBattleHat: Boolean(progress.rpg.hideBattleHat),
    equippedCosmetics: {
      hairpiece: progress.rpg.equippedCosmetics?.hairpiece ?? null,
      wing: progress.rpg.equippedCosmetics?.wing ?? null,
      aura: progress.rpg.equippedCosmetics?.aura ?? null,
    },
    treehouseThemeId: sanitizeIdOrFallback(
      progress.rpg.treehouse?.themeId,
      'theme_meadow_wood'
    ) as TreehouseThemeId,
    placedFurniture: {
      tea_table: progress.rpg.treehouse?.placedFurniture?.tea_table ?? null,
      window_decor: progress.rpg.treehouse?.placedFurniture?.window_decor ?? null,
      bookshelf: progress.rpg.treehouse?.placedFurniture?.bookshelf ?? null,
      rug: progress.rpg.treehouse?.placedFurniture?.rug ?? null,
      music_box: progress.rpg.treehouse?.placedFurniture?.music_box ?? null,
      trophy_shelf: progress.rpg.treehouse?.placedFurniture?.trophy_shelf ?? null,
    },
    activePetId: sanitizeIdOrFallback(progress.activePetId, 'xingli'),
    level: clampInt(progress.rpg.level ?? 1, 1, MAX_LEVEL),
    totalStars: computeTotalStars(progress),
    towerBestFloor: clampInt(progress.rpg.starTower?.bestFloor ?? 0, 0, 999),
    alchemyWordsCount: clampInt(progress.rpg.affixAlchemy?.discoveredWords?.length ?? 0, 0, 500),
    cafeReputation: clampInt(progress.rpg.treehouseCafe?.reputation ?? 0, 0, 999999),
    streakDays: clampInt(
      computeStreakFromDates(progress.rpg.learningAnalytics?.checkInDates ?? []),
      0,
      3650
    ),
  };

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    handleFirestoreError(err, OperationType.GET, `publicShowcase/${uid}`);
  }

  let existingLikes = 0;
  try {
    if (existingSnap.exists()) {
      existingLikes = clampInt(Number(existingSnap.data().likesCount ?? 0), 0, 999999);
      await updateDoc(ref, {
        ...baseFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        ...baseFields,
        likesCount: 0,
        schemaVersion: CLOUD_SCHEMA_VERSION,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, `publicShowcase/${uid}`);
  }

  return {
    uid,
    ...baseFields,
    likesCount: existingLikes,
    updatedAtMs: Date.now(),
  };
}

export async function fetchPlazaShowcases(maxItems = 30): Promise<PublicShowcaseProfile[]> {
  try {
    const q = query(
      collection(db, 'publicShowcase'),
      orderBy('updatedAt', 'desc'),
      limit(Math.max(1, Math.min(50, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseShowcaseDoc(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    handleFirestoreError(err, OperationType.LIST, 'publicShowcase');
  }
}

export async function fetchMyLikedStatus(targetUid: string, myUid: string): Promise<boolean> {
  if (!VALID_ID_REGEX.test(targetUid) || !VALID_ID_REGEX.test(myUid)) return false;
  try {
    const snap = await getDoc(doc(db, 'publicShowcase', targetUid, 'likes', myUid));
    return snap.exists();
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    return false;
  }
}

export async function toggleShowcaseLikeAtomic(params: {
  targetUid: string;
  myUid: string;
  currentlyLiked: boolean;
  currentLikesCount: number;
}): Promise<{ liked: boolean; nextLikesCount: number }> {
  const { targetUid, myUid, currentlyLiked, currentLikesCount } = params;
  if (!auth.currentUser || auth.currentUser.uid !== myUid || !auth.currentUser.emailVerified) {
    throw new Error('请先登录 Google 账号再给伙伴投星光赞。');
  }
  if (targetUid === myUid) {
    throw new Error('不能给自己的浮岛名片点赞哦。');
  }
  const showcaseRef = doc(db, 'publicShowcase', targetUid);
  const likeRef = doc(db, 'publicShowcase', targetUid, 'likes', myUid);
  const batch = writeBatch(db);

  const nextLikesCount = currentlyLiked
    ? Math.max(0, currentLikesCount - 1)
    : currentLikesCount + 1;

  if (currentlyLiked) {
    batch.delete(likeRef);
  } else {
    batch.set(likeRef, {
      targetUid,
      likerUid: myUid,
      createdAt: serverTimestamp(),
    });
  }

  batch.update(showcaseRef, {
    likesCount: increment(currentlyLiked ? -1 : 1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    handleFirestoreError(err, OperationType.WRITE, `publicShowcase/${targetUid}/likes/${myUid}`);
  }

  return {
    liked: !currentlyLiked,
    nextLikesCount,
  };
}

export async function fetchGuestbookNotes(targetUid: string, maxItems = 20): Promise<GuestbookNoteItem[]> {
  if (!VALID_ID_REGEX.test(targetUid)) return [];
  try {
    const q = query(
      collection(db, 'publicShowcase', targetUid, 'guestbook'),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(30, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        targetUid: typeof data.targetUid === 'string' ? data.targetUid : targetUid,
        authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
        authorName: sanitizeDisplayName(typeof data.authorName === 'string' ? data.authorName : undefined),
        authorGender: data.authorGender === 'male' ? 'male' : 'female',
        authorStyle: sanitizeIdOrFallback(data.authorStyle, 'female_cute') as AvatarBaseStyleId,
        messageEn: typeof data.messageEn === 'string' ? data.messageEn.slice(0, 140) : '',
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    handleFirestoreError(err, OperationType.LIST, `publicShowcase/${targetUid}/guestbook`);
  }
}

export async function postGuestbookNote(params: {
  targetUid: string;
  authorUid: string;
  authorName: string;
  authorGender: AvatarGender;
  authorStyle: AvatarBaseStyleId;
  messageEn: string;
}): Promise<GuestbookNoteItem> {
  if (!auth.currentUser || auth.currentUser.uid !== params.authorUid || !auth.currentUser.emailVerified) {
    throw new Error('请先登录 Google 账号再留下英语祝福便签。');
  }
  const cleanMessage = params.messageEn.trim().slice(0, 140);
  if (cleanMessage.length < 2) {
    throw new Error('祝福便签至少需要 2 个字符。');
  }
  const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'publicShowcase', params.targetUid, 'guestbook', noteId);
  const cleanAuthor = sanitizeDisplayName(params.authorName);
  const cleanStyle = sanitizeIdOrFallback(params.authorStyle, 'female_cute') as AvatarBaseStyleId;

  try {
    await setDoc(ref, {
      targetUid: params.targetUid,
      authorUid: params.authorUid,
      authorName: cleanAuthor,
      authorGender: params.authorGender === 'male' ? 'male' : 'female',
      authorStyle: cleanStyle,
      messageEn: cleanMessage,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    handleFirestoreError(err, OperationType.CREATE, `publicShowcase/${params.targetUid}/guestbook/${noteId}`);
  }

  return {
    id: noteId,
    targetUid: params.targetUid,
    authorUid: params.authorUid,
    authorName: cleanAuthor,
    authorGender: params.authorGender === 'male' ? 'male' : 'female',
    authorStyle: cleanStyle,
    messageEn: cleanMessage,
    createdAtMs: Date.now(),
  };
}

export async function deleteGuestbookNote(targetUid: string, noteId: string): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  try {
    await deleteDoc(doc(db, 'publicShowcase', targetUid, 'guestbook', noteId));
  } catch (err) {
    if (isQuotaExceededError(err)) throw err;
    handleFirestoreError(err, OperationType.DELETE, `publicShowcase/${targetUid}/guestbook/${noteId}`);
  }
}
