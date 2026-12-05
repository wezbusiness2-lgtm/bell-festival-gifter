# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Direct Phone & Password Access (No External Google Verification Required)**: Investors register, sign in, reset passwords, deposit, buy VIP plans, and withdraw directly using their phone number + password + compulsory referral code; Admin manages the platform using the owner email + password gate without requiring Google Sign-In domain allowlisting.
2. **No Unvalidated Writes / No Shadow Fields**: Every document written to `/investors`, `/holdings`, or `/transactions` must pass strict `keys().hasAll(...)` and `keys().hasOnly(...)` allowlists matching `firebase-blueprint.json`.
3. **ID Poisoning & Size Bounds**: Every single-document `get`, `create`, `update`, and `delete` enforces `isValidId(...)` (`^[a-zA-Z0-9_\-]+$`, length 3–128) and bounded string/numeric ranges on every field.
4. **Immutability & Role Protection**: `id`, `createdAt`, `acquiredAt`, `ownerId`, `principalAmount`, `role`, and existing `authUid` cannot be mutated after creation. Non-admin registrations cannot claim `role: 'admin'`, must include a compulsory `referralCode`, and `'inv-akera'` cannot be deleted.
5. **Terminal State Locking**: Pending deposit and withdrawal transactions can transition only once from `status: 'pending'` to `'approved'` or `'rejected'` with only `['status', 'reviewedAt']` mutable.

## 2. Adversarial Payloads Checked
1. **Shadow Field Injection**: `{ ...validInvestor, isSuperUser: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Admin Role Escalation on Registration**: `{ ...validInvestor, role: 'admin' }` -> Rejected by investor create rule (`incoming().role == 'investor'`).
3. **Missing Compulsory Referral Code**: Investor create without `referralCode` -> Rejected by `referralCode` validator.
4. **Oversized ID Poisoning**: Document ID > 128 chars or invalid characters -> Rejected by `isValidId()`.
5. **Negative Wallet Injection**: `{ ...validInvestor, cashBalance: -50000 }` -> Rejected by `cashBalance >= 0`.
6. **Immutable Principal Tampering**: Modifying `principalAmount` or `ownerId` on a holding -> Rejected by holding update immutability checks.
7. **Double-Approval Replay**: Updating a transaction already `approved` or `rejected` -> Rejected by terminal-state guard (`existing().status == 'pending'`).
8. **Admin Deletion Protection**: Attempting to delete `'inv-akera'` -> Rejected by `investorId != 'inv-akera'`.
9. **Unbounded Collection Scraping**: List queries without `limit(...)` or with `limit > 2000` -> Rejected by `request.query.limit <= 2000`.
10. **Unrecognized Collection Write**: Writing to `/arbitraryCollection/doc1` -> Rejected by global deny catch-all.
