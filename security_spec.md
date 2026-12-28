# Security Specification & Payload-First TDD (`语境浮岛` Cloud Accounts)

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth**: `/users/{userId}` is the root owner document for each Google-authenticated player (`userId == request.auth.uid`).
- **Subcollection Master Gate**: `/users/{userId}/saves/{saveId}` belongs strictly to `/users/{userId}`. Every read/update/delete verifies parent existence (`exists(/databases/$(database)/documents/users/$(userId)) && get(...).data.uid == request.auth.uid`); atomic initial batch creation verifies `existsAfter(...) && getAfter(...).data.uid == request.auth.uid`.
- **Zero PII Leakage**: No `email`, `phone`, or `address` fields are persisted in Firestore documents; `/users/{userId}` and `/users/{userId}/saves/{saveId}` deny `list` completely (`allow list: if false`) and restrict `get` strictly to verified owners (`request.auth.uid == userId && request.auth.token.email_verified == true`).
- **Temporal & Field Immutability**: `uid`, `saveSlot`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`.
- **Native Map Storage**: `progressData` is stored as a native Firestore Map (never `JSON.stringify`), with strict key allowlists (`hasAll` + `hasOnly`) and explicit string `.size()` and numeric range bounds on all top-level fields.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unauthenticated Read**: Anonymous client attempts `get /users/alice`.
2. **Cross-User Profile Read (PII/Ownership Leak)**: Verified user `bob` attempts `get /users/alice`.
3. **Collection Scraping (`list` Abuse)**: Verified user `alice` attempts `list /users` or `list /users/alice/saves`.
4. **Unverified Email Write (Spoof Attack)**: User with `email_verified: false` attempts `create /users/alice`.
5. **Identity Spoofing on Create**: Verified user `bob` attempts `create /users/bob` with `uid: "alice"`.
6. **Shadow / Ghost Field Injection**: Verified user `alice` attempts `create` or `update` on `/users/alice` with extra field `isAdmin: true`.
7. **Path ID Poisoning**: Verified user attempts `create /users/alice/saves/bad$slot!id` or >128-char ID.
8. **String Size / Resource Poisoning**: Verified user `alice` sets `displayName` to a 500-character string (`> 60`).
9. **Value Type Poisoning on Update**: Verified user `alice` updates `level` to `"999"` (string instead of number) or `coins` to `-50`.
10. **Immutable Field Tampering**: Verified user `alice` attempts `update /users/alice` changing `createdAt` or `uid`.
11. **Client Timestamp Forgery**: Verified user `alice` supplies a client-chosen timestamp instead of `serverTimestamp()` (`request.time`) for `updatedAt`.
12. **Orphaned Save Write (Master Gate Bypass)**: Verified user `alice` attempts `create /users/alice/saves/main` when parent `/users/alice` does not exist in the database or batch.
