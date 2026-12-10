# Security Specification — Laboratório Linguístico

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unspecified Firestore paths deny read and write (`match /{document=**} { allow read, write: if false; }`).
2. **Profile Ownership & Zero PII**: `/labProfiles/{uid}` contains no emails, phone numbers, or home addresses. Only the verified owner (`request.auth.uid == uid`) may read, create, or update their profile.
3. **Master Gate on Subcollections**: `/labProfiles/{uid}/notes/{noteId}` and `/labProfiles/{uid}/history/{eventId}` require both ownership (`request.auth.uid == uid`) and existence of the parent `/labProfiles/{uid}` document (`exists(...)`). History entries are append-only (`allow update: if false;`) and owner-deletable.
4. **Atomic Cohort Integrity**: `/experimentStats/{experimentId}` (`exp1`..`exp7`) cannot be mutated arbitrarily. Every increment MUST occur inside the exact same atomic `WriteBatch` as a newly created `/experimentTrials/{trialId}` document owned by `request.auth.uid`, enforced via `getAfter(...)`.
5. **Strict Key Allowlists & Immutable Timestamps**: Every create checks `hasAll` and `hasOnly` plus `createdAt == request.time`; every update checks `affectedKeys().hasOnly(...)`, preserves `createdAt`, and enforces `updatedAt == request.time`.
6. **Bounded Strings & Arrays**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces `.size()` bounds, and arrays are strictly bounded (`completedModuleIds <= 7`, `bookmarkedItemIds <= 50`, `activities <= 12`).

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Profile Identity Spoof**: Signed-in User A attempts `setDoc(/labProfiles/userB, { uid: 'userB', ... })` -> DENIED (`!isOwner('userB')`).
2. **Ghost Field Injection on Profile**: User A creates `/labProfiles/userA` with extra `isAdmin: true` -> DENIED (`hasOnly` check rejects ghost field).
3. **Unverified Timestamp Backdating**: User A creates `/labProfiles/userA` with `createdAt: Timestamp(2020-01-01)` -> DENIED (`createdAt == request.time`).
4. **Unbounded Bookmark Array Flood**: User A updates `bookmarkedItemIds` with 100 items -> DENIED (`size() <= 50`).
5. **Orphaned Note Write**: User A tries to create `/labProfiles/userA/notes/n1` before parent `/labProfiles/userA` exists -> DENIED (Master Gate `exists(...)`).
6. **Cross-User Note Read/List**: User B attempts `getDoc(/labProfiles/userA/notes/n1)` -> DENIED (`!isOwner(uid)`).
7. **Experiment Score Tampering**: User A creates `/experimentTrials/t1` with `accuracy: 150` -> DENIED (`accuracy >= 0 && accuracy <= 100`).
8. **Metric Inflation Without Trial Batch**: User A calls `updateDoc(/experimentStats/exp1, { totalRuns: 9999, sumAccuracy: 999900 })` directly -> DENIED (`getAfter` requires matching new `ExperimentTrial` and `totalRuns == existing().totalRuns + 1`).
9. **Cross-User Trial Deletion**: User B attempts `deleteDoc(/experimentTrials/t1)` owned by User A -> DENIED (`allow delete: if false`).
10. **ID Poisoning**: User A writes `/lessonPlans/../../../etc/passwd` or 500-char ID -> DENIED (`isValidId(planId)`).
11. **Teacher Plan Hijack**: User B updates User A's shared `/lessonPlans/p1` -> DENIED (`existing().authorUid == request.auth.uid`).
12. **Blanket List Scraping**: Unauthenticated user queries `collection(db, 'lessonPlans')` without auth or non-author private plans -> DENIED (`isSignedIn()` and `resource.data` constraint).
