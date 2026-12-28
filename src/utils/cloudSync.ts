import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { AvatarGender, PlayerProgress } from '../types';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
} from '../firebase';
import { sanitizeProgress } from './storage';

// ── Blueprint-Synchronized Constants (Must match firebase-blueprint.json & firestore.rules) ──
export const CLOUD_SCHEMA_VERSION = 1;
export const MAIN_SAVE_SLOT = 'main';
export const DISPLAY_NAME_MAX_LEN = 60;
export const DEVICE_LABEL_MAX_LEN = 60;
export const AVATAR_STYLE_MAX_LEN = 48;
export const MAX_LEVEL = 200;
export const MAX_COINS = 9999999;
export const MAX_STARS = 500;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export interface CloudProfileSummary {
  uid: string;
  displayName: string;
  avatarGender: AvatarGender;
  avatarBaseStyleId: string;
  level: number;
  coins: number;
  totalStars: number;
  updatedAtMs: number | null;
}

export interface CloudLoadResult {
  hasProfile: boolean;
  hasSave: boolean;
  profile: CloudProfileSummary | null;
  cloudProgress: PlayerProgress | null;
  saveUpdatedAtMs: number | null;
  deviceLabel: string | null;
}

export function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeDisplayName(raw: string | null | undefined, fallback = '浮岛冒险家'): string {
  const cleaned = (raw ?? '').trim().slice(0, DISPLAY_NAME_MAX_LEN);
  return cleaned.length >= 1 ? cleaned : fallback;
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Safari';
  if (/Android/i.test(ua)) return 'Android Browser';
  if (/Mac OS X/i.test(ua)) return 'macOS Browser';
  if (/Windows/i.test(ua)) return 'Windows Browser';
  if (/Linux/i.test(ua)) return 'Linux Browser';
  return 'Web Browser'.slice(0, DEVICE_LABEL_MAX_LEN);
}

export function computeTotalStars(progress: PlayerProgress): number {
  return clampInt(
    Object.values(progress.unitStars ?? {}).reduce((sum, s) => sum + (Number.isFinite(s) ? s : 0), 0),
    0,
    MAX_STARS
  );
}

/**
 * Recursively strips `undefined` and non-finite numbers so native Firestore Maps/Lists
 * never throw invalid-argument errors during serialization.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Prepares a compact, Firestore-safe native Map representation of PlayerProgress.
 * Omits externally synced large textbook `customUnits` to keep documents well under 1 MiB.
 */
export function buildCloudProgressMap(progress: PlayerProgress): Record<string, unknown> {
  const sanitized = sanitizeProgress(progress);
  const compact: PlayerProgress = {
    ...sanitized,
    customUnits: [],
  };
  return stripUndefinedDeep(compact) as unknown as Record<string, unknown>;
}

/**
 * Computes a deterministic fingerprint of cloud-persisted PlayerProgress so we skip no-op writes.
 */
export function computeProgressFingerprint(progress: PlayerProgress): string {
  const compact = buildCloudProgressMap(progress);
  return JSON.stringify(compact);
}

/**
 * Measures how much real gameplay/customization progress a save contains,
 * helping distinguish a fresh default guest state from an active save.
 */
export function computeProgressRichness(progress: PlayerProgress): number {
  const stars = computeTotalStars(progress);
  const rpg = progress.rpg;
  const cosmeticsExtra = rpg.unlockedCosmetics?.length ?? 0;
  const furnitureExtra = Math.max(0, (rpg.treehouse?.unlockedFurniture?.length ?? 0) - 4);
  const discoveredWords = rpg.affixAlchemy?.discoveredWords?.length ?? 0;
  const cafeRep = rpg.treehouseCafe?.reputation ?? 0;
  const mistakesCount = Object.keys(progress.mistakes ?? {}).length;
  const petsExtra = Math.max(0, (progress.unlockedPets?.length ?? 1) - 1);
  const customizedAvatar =
    rpg.avatarGender !== 'female' ||
    rpg.avatarBaseStyle !== 'female_cute' ||
    rpg.hairColor !== '#5C3D2E' ||
    rpg.jobId !== 'beginner'
      ? 1
      : 0;
  return (
    stars * 10 +
    Math.max(0, (rpg.level ?? 1) - 1) * 25 +
    Math.floor((rpg.exp ?? 0) / 10) +
    Math.max(0, (progress.coins ?? 120) - 120) +
    cosmeticsExtra * 15 +
    furnitureExtra * 15 +
    discoveredWords * 10 +
    cafeRep +
    mistakesCount * 5 +
    petsExtra * 20 +
    (rpg.starTower?.bestFloor ?? 0) * 15 +
    customizedAvatar * 20
  );
}

function toMillis(ts: unknown): number | null {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: unknown }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return null;
}

export async function signInWithGooglePopup(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
}

export async function loadCloudProfileAndSave(uid: string): Promise<CloudLoadResult> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return {
      hasProfile: false,
      hasSave: false,
      profile: null,
      cloudProgress: null,
      saveUpdatedAtMs: null,
      deviceLabel: null,
    };
  }

  const profilePath = `users/${uid}`;
  const savePath = `users/${uid}/saves/${MAIN_SAVE_SLOT}`;

  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    if (isQuotaExceededError(error)) throw error;
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (!profileSnap.exists()) {
    return {
      hasProfile: false,
      hasSave: false,
      profile: null,
      cloudProgress: null,
      saveUpdatedAtMs: null,
      deviceLabel: null,
    };
  }

  const pData = profileSnap.data();
  const profile: CloudProfileSummary = {
    uid,
    displayName: sanitizeDisplayName(typeof pData.displayName === 'string' ? pData.displayName : undefined),
    avatarGender: pData.avatarGender === 'male' ? 'male' : 'female',
    avatarBaseStyleId:
      typeof pData.avatarBaseStyleId === 'string' && VALID_ID_REGEX.test(pData.avatarBaseStyleId)
        ? pData.avatarBaseStyleId.slice(0, AVATAR_STYLE_MAX_LEN)
        : 'female_cute',
    level: clampInt(Number(pData.level ?? 1), 1, MAX_LEVEL),
    coins: clampInt(Number(pData.coins ?? 0), 0, MAX_COINS),
    totalStars: clampInt(Number(pData.totalStars ?? 0), 0, MAX_STARS),
    updatedAtMs: toMillis(pData.updatedAt),
  };

  let saveSnap;
  try {
    saveSnap = await getDoc(doc(db, 'users', uid, 'saves', MAIN_SAVE_SLOT));
  } catch (error) {
    if (isQuotaExceededError(error)) throw error;
    handleFirestoreError(error, OperationType.GET, savePath);
  }

  if (!saveSnap.exists()) {
    return {
      hasProfile: true,
      hasSave: false,
      profile,
      cloudProgress: null,
      saveUpdatedAtMs: null,
      deviceLabel: null,
    };
  }

  const sData = saveSnap.data();
  const rawProgress =
    sData.progressData && typeof sData.progressData === 'object' ? sData.progressData : null;
  const cloudProgress = rawProgress ? sanitizeProgress(rawProgress) : null;

  return {
    hasProfile: true,
    hasSave: Boolean(cloudProgress),
    profile,
    cloudProgress,
    saveUpdatedAtMs: toMillis(sData.updatedAt),
    deviceLabel: typeof sData.deviceLabel === 'string' ? sData.deviceLabel : null,
  };
}

export async function saveCloudProgressAtomic(params: {
  uid: string;
  displayName: string;
  progress: PlayerProgress;
  hasExistingProfile: boolean;
  hasExistingSave: boolean;
}): Promise<{ savedAtMs: number; profile: CloudProfileSummary }> {
  const { uid, progress, hasExistingProfile, hasExistingSave } = params;
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    throw new Error('请先使用已验证的 Google 账号登录再同步云端存档。');
  }
  if (!VALID_ID_REGEX.test(uid)) {
    throw new Error('无效的用户标识。');
  }

  const cleanName = sanitizeDisplayName(params.displayName);
  const avatarGender: AvatarGender = progress.rpg.avatarGender === 'male' ? 'male' : 'female';
  const rawStyleId = progress.rpg.avatarBaseStyle ?? 'female_cute';
  const avatarBaseStyleId = VALID_ID_REGEX.test(rawStyleId)
    ? rawStyleId.slice(0, AVATAR_STYLE_MAX_LEN)
    : 'female_cute';
  const level = clampInt(progress.rpg.level ?? 1, 1, MAX_LEVEL);
  const coins = clampInt(progress.coins ?? 0, 0, MAX_COINS);
  const totalStars = computeTotalStars(progress);
  const deviceLabel = getDeviceLabel().slice(0, DEVICE_LABEL_MAX_LEN);
  const progressData = buildCloudProgressMap(progress);

  const userRef = doc(db, 'users', uid);
  const saveRef = doc(db, 'users', uid, 'saves', MAIN_SAVE_SLOT);
  const batch = writeBatch(db);

  if (hasExistingProfile) {
    batch.update(userRef, {
      displayName: cleanName,
      avatarGender,
      avatarBaseStyleId,
      level,
      coins,
      totalStars,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(userRef, {
      uid,
      displayName: cleanName,
      avatarGender,
      avatarBaseStyleId,
      level,
      coins,
      totalStars,
      schemaVersion: CLOUD_SCHEMA_VERSION,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (hasExistingSave) {
    batch.update(saveRef, {
      summaryLevel: level,
      summaryCoins: coins,
      summaryStars: totalStars,
      deviceLabel,
      progressData,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(saveRef, {
      uid,
      saveSlot: MAIN_SAVE_SLOT,
      schemaVersion: CLOUD_SCHEMA_VERSION,
      summaryLevel: level,
      summaryCoins: coins,
      summaryStars: totalStars,
      deviceLabel,
      progressData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    if (isQuotaExceededError(error)) throw error;
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/saves/${MAIN_SAVE_SLOT}`);
  }

  const now = Date.now();
  return {
    savedAtMs: now,
    profile: {
      uid,
      displayName: cleanName,
      avatarGender,
      avatarBaseStyleId,
      level,
      coins,
      totalStars,
      updatedAtMs: now,
    },
  };
}

export async function updateCloudDisplayName(uid: string, nextDisplayName: string): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    throw new Error('请先登录后再修改冒险家昵称。');
  }
  const cleanName = sanitizeDisplayName(nextDisplayName);
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isQuotaExceededError(error)) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
  return cleanName;
}
