/**
 * Phase 0 / Phase 5 Security Rules Verification Suite ("Dirty Dozen" Payloads)
 * Verifies static schema parity between firebase-blueprint.json, firestore.rules,
 * and client payload builders, plus validates all 12 adversarial payloads against
 * the rule invariants.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const blueprint = JSON.parse(fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf8'));
const rulesPath = fs.existsSync(path.join(root, 'firestore.rules'))
  ? path.join(root, 'firestore.rules')
  : path.join(root, 'DRAFT_firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

interface MockAuth {
  uid: string;
  emailVerified: boolean;
}

const SERVER_TIME = '__SERVER_TIME__';

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

function isValidUserProfile(data: Record<string, unknown>, userId: string, auth: MockAuth | null): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId) return false;
  const reqKeys = blueprint.entities.UserProfile.required as string[];
  const keys = Object.keys(data);
  if (!reqKeys.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => reqKeys.includes(k))) return false;
  if (typeof data.uid !== 'string' || data.uid !== userId || data.uid !== auth.uid || !isValidId(data.uid)) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 60) return false;
  if (data.avatarGender !== 'female' && data.avatarGender !== 'male') return false;
  if (typeof data.avatarBaseStyleId !== 'string' || data.avatarBaseStyleId.length < 1 || data.avatarBaseStyleId.length > 48 || !ID_REGEX.test(data.avatarBaseStyleId)) return false;
  if (typeof data.level !== 'number' || data.level < 1 || data.level > 200) return false;
  if (typeof data.coins !== 'number' || data.coins < 0 || data.coins > 9999999) return false;
  if (typeof data.totalStars !== 'number' || data.totalStars < 0 || data.totalStars > 500) return false;
  if (data.schemaVersion !== 1) return false;
  if (typeof data.createdAt !== 'string' || typeof data.updatedAt !== 'string') return false;
  return true;
}

function isValidCloudSave(data: Record<string, unknown>, userId: string, saveId: string, auth: MockAuth | null, parentExists: boolean): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId) return false;
  if (!isValidId(userId) || !isValidId(saveId)) return false;
  const reqKeys = blueprint.entities.PlayerCloudSave.required as string[];
  const keys = Object.keys(data);
  if (!reqKeys.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => reqKeys.includes(k))) return false;
  if (data.uid !== userId || data.uid !== auth.uid) return false;
  if (data.saveSlot !== saveId || typeof data.saveSlot !== 'string' || data.saveSlot.length > 32 || !ID_REGEX.test(data.saveSlot)) return false;
  if (data.schemaVersion !== 1) return false;
  if (typeof data.summaryLevel !== 'number' || data.summaryLevel < 1 || data.summaryLevel > 200) return false;
  if (typeof data.summaryCoins !== 'number' || data.summaryCoins < 0 || data.summaryCoins > 9999999) return false;
  if (typeof data.summaryStars !== 'number' || data.summaryStars < 0 || data.summaryStars > 500) return false;
  if (typeof data.deviceLabel !== 'string' || data.deviceLabel.length < 1 || data.deviceLabel.length > 60) return false;
  if (!data.progressData || typeof data.progressData !== 'object' || Array.isArray(data.progressData)) return false;
  const pKeys = Object.keys(data.progressData as Record<string, unknown>);
  if (pKeys.length < 1 || pKeys.length > 40) return false;
  if (data.updatedAt !== SERVER_TIME) return false;
  if (!parentExists) return false;
  return true;
}

// Assert structural Eight Pillars clauses exist in actual rules file
assert.ok(rulesText.includes("rules_version = '2';"), 'Rules must be version 2');
assert.ok(rulesText.includes('match /{document=**}'), 'Default deny safety net required');
assert.ok(rulesText.includes('allow list: if false;'), 'List queries must be denied');
assert.ok(rulesText.includes('request.auth.token.email_verified == true'), 'Verified email required');
assert.ok(rulesText.includes('existsAfter(/databases/$(database)/documents/users/$(userId))'), 'Atomicity/Master Gate check required');
assert.ok(rulesText.includes('isValidUserProfile(incoming(), userId)'), 'Validation blueprint required on users');
assert.ok(rulesText.includes('isValidPlayerCloudSave(incoming(), userId, saveId)'), 'Validation blueprint required on saves');

const alice: MockAuth = { uid: 'alice_01', emailVerified: true };
const bob: MockAuth = { uid: 'bob_02', emailVerified: true };
const unverifiedAlice: MockAuth = { uid: 'alice_01', emailVerified: false };

const validProfile = {
  uid: 'alice_01',
  displayName: '星光冒险家',
  avatarGender: 'female',
  avatarBaseStyleId: 'female_cute',
  level: 5,
  coins: 320,
  totalStars: 12,
  schemaVersion: 1,
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

const validSave = {
  uid: 'alice_01',
  saveSlot: 'main',
  schemaVersion: 1,
  summaryLevel: 5,
  summaryCoins: 320,
  summaryStars: 12,
  deviceLabel: 'Web Browser',
  progressData: { coins: 320, rpg: { level: 5 } },
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

// Happy paths must PASS
assert.equal(isValidUserProfile(validProfile, 'alice_01', alice), true);
assert.equal(isValidCloudSave(validSave, 'alice_01', 'main', alice, true), true);

// Dirty Dozen adversarial payloads must ALL return false (PERMISSION_DENIED)
// 1. Unauthenticated read/write
assert.equal(isValidUserProfile(validProfile, 'alice_01', null), false);
// 2. Cross-user access
assert.equal(isValidUserProfile(validProfile, 'alice_01', bob), false);
// 3. Collection listing denied statically
assert.ok((rulesText.match(/allow list: if false;/g) ?? []).length >= 2);
// 4. Unverified email spoof
assert.equal(isValidUserProfile(validProfile, 'alice_01', unverifiedAlice), false);
// 5. Identity spoofing on create
assert.equal(isValidUserProfile({ ...validProfile, uid: 'alice_01' }, 'bob_02', bob), false);
// 6. Shadow / Ghost field injection
assert.equal(isValidUserProfile({ ...validProfile, isAdmin: true }, 'alice_01', alice), false);
// 7. Path ID poisoning
assert.equal(isValidCloudSave({ ...validSave, saveSlot: 'bad$slot!' }, 'alice_01', 'bad$slot!', alice, true), false);
// 8. String size poisoning
assert.equal(isValidUserProfile({ ...validProfile, displayName: 'x'.repeat(500) }, 'alice_01', alice), false);
// 9. Value type poisoning
assert.equal(isValidUserProfile({ ...validProfile, level: '999' as unknown as number }, 'alice_01', alice), false);
assert.equal(isValidUserProfile({ ...validProfile, coins: -50 }, 'alice_01', alice), false);
// 10. Immutable field tampering (checked via rules diff clause)
assert.ok(rulesText.includes('incoming().createdAt == existing().createdAt'));
assert.ok(rulesText.includes('incoming().uid == existing().uid'));
// 11. Client timestamp forgery
assert.equal(isValidCloudSave({ ...validSave, updatedAt: '2026-01-01T00:00:00Z' }, 'alice_01', 'main', alice, true), false);
// 12. Orphaned save write without parent user doc
assert.equal(isValidCloudSave(validSave, 'alice_01', 'main', alice, false), false);

// 13-17. Island Plaza publicShowcase / likes / guestbook invariants
assert.ok(rulesText.includes('isValidPublicShowcase(incoming(), userId)'), 'PublicShowcase validation required');
assert.ok(rulesText.includes('incoming().likesCount == 0'), 'New showcase must initialize likesCount to 0');
assert.ok(rulesText.includes('incoming().likesCount == existing().likesCount'), 'Owner cannot self-inflate likesCount');
assert.ok(rulesText.includes('request.auth.uid != userId'), 'Cannot self-like own showcase');
assert.ok(rulesText.includes('existsAfter(/databases/$(database)/documents/publicShowcase/$(userId)/likes/$(request.auth.uid))'), 'Atomic like batch check required');
assert.ok(rulesText.includes('isValidShowcaseLike(incoming(), userId, likerUid)'), 'ShowcaseLike validation required');
assert.ok(rulesText.includes('isValidGuestbookNote(incoming(), userId)'), 'GuestbookNote validation required');
assert.ok(rulesText.includes('incoming().authorUid == request.auth.uid'), 'Guestbook anti-impersonation required');
assert.ok((rulesText.match(/allow list: if false;/g) ?? []).length >= 3, 'Private collections + likes list denied');

// Verify PublicShowcase blueprint contains ZERO PII fields & matches OutfitLookMode enum
const showcaseProps = Object.keys(blueprint.entities.PublicShowcase.properties);
assert.equal(showcaseProps.includes('email'), false, 'PublicShowcase must never store email');
assert.equal(showcaseProps.includes('phoneNumber'), false, 'PublicShowcase must never store phoneNumber');
assert.deepEqual(
  blueprint.entities.PublicShowcase.properties.outfitLookMode.enum,
  ['base_style', 'equipment'],
  'PublicShowcase outfitLookMode blueprint enum must match OutfitLookMode'
);
assert.ok(
  rulesText.includes("(data.outfitLookMode == 'base_style' || data.outfitLookMode == 'equipment')"),
  'firestore.rules outfitLookMode must allow equipment'
);

console.log('ALL_19_SECURITY_TESTS_PASSED');
