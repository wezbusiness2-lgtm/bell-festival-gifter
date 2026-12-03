# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **No Unvalidated Writes / No Shadow Fields**: Every document written to `/investors`, `/holdings`, or `/transactions` must pass strict `keys().hasAll(...)` and `keys().hasOnly(...)` allowlists matching `firebase-blueprint.json`.
2. **ID & Path Integrity**: All document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and `incoming().id == documentId` on create and `incoming().id == existing().id` on update.
3. **Immutable Creation Metadata & Role Lock**: `id`, `createdAt` (or `acquiredAt` on holdings), and `role` cannot be mutated after creation. Investor registration cannot self-assign `role == 'admin'`.
4. **Admin Record Protection**: The structural admin document (`role == 'admin'`) cannot be deleted.
5. **Compulsory Investor Referral Code**: New investor accounts (`role != 'admin'`) must include a valid `referralCode` (`3–24` uppercase alphanumeric/hyphen/underscore chars).
6. **Non-Negative Financial Fields & Terminal Transaction State**: `cashBalance >= 0`, `todayEarnings >= 0`, `principalAmount > 0`, `amount >= 0`. Pending deposit/withdrawal transactions can transition only once from `pending` to `approved` or `rejected` (`affectedKeys().hasOnly(['status', 'reviewedAt'])`).

## 2. Adversarial Payloads Checked
1. **Shadow Field Injection**: `{ ...validInvestor, isSuperUser: true }` -> Rejected by `hasOnly(...)`.
2. **Admin Role Escalation on Registration**: `{ ...validInvestor, role: 'admin' }` -> Rejected by investor create rule (`incoming().role == 'investor'`).
3. **Missing Compulsory Referral Code**: Investor create without `referralCode` -> Rejected by `hasAll` / `referralCode` validator.
4. **Oversized ID Poisoning**: Document ID > 128 chars or containing `/` or spaces -> Rejected by `isValidId()`.
5. **Negative Wallet Injection**: `{ ...validInvestor, cashBalance: -50000 }` -> Rejected by `cashBalance >= 0`.
6. **Immutable Field Tampering**: Updating `createdAt` or `id` or `role` on `/investors/{id}` -> Rejected by immutability guard.
7. **Admin Deletion Attempt**: `deleteDoc(doc(db, 'investors', 'inv-akera'))` -> Rejected by `existing().role != 'admin'`.
8. **Double-Approval Replay**: Updating a transaction already marked `approved` or `rejected` -> Rejected by terminal-state guard.
9. **Arbitrary Transaction Field Mutation**: Updating `amount` or `ownerId` on an existing transaction -> Rejected by `affectedKeys().hasOnly(['status', 'reviewedAt'])`.
10. **Holding Principal Tampering**: Updating `principalAmount` or `ownerId` on an existing holding -> Rejected by holding update immutability + `affectedKeys().hasOnly(...)`.
11. **Oversized String DoS**: `title` > 200 chars or `username` > 32 chars -> Rejected by `.size()` bounds.
12. **Unrecognized Collection Write**: Writing to `/arbitraryCollection/doc1` -> Rejected by global deny catch-all.
