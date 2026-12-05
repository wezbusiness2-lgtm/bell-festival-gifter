# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Firebase Auth Gate on All Reads & Writes**: Every read and write across `/investors`, `/holdings`, and `/transactions` requires `request.auth != null && request.auth.token.email_verified == true`. Unauthenticated requests are denied at the root gate.
2. **Verified Admin Gate (`isAdmin`)**: Admin moderation, deposit/withdrawal approval or rejection, balance adjustments, grant bonuses, and account/record deletion are strictly restricted to the verified admin email (`akerarogerswezroji@gmail.com` with `email_verified == true`).
3. **Owner-Scoped Investor & Holding Writes (`authUid`)**: Non-admin investors can only create/update their own investor profile (`authUid == request.auth.uid`), create/update holdings whose parent investor has `authUid == request.auth.uid`, and create their own non-admin transactions (deposits, withdrawals, investments, check-ins, daily settlements).
4. **No Unvalidated Writes / No Shadow Fields**: Every document written to `/investors`, `/holdings`, or `/transactions` must pass strict `keys().hasAll(...)` and `keys().hasOnly(...)` allowlists matching `firebase-blueprint.json`.
5. **ID, Immutability & Terminal State**: `id`, `createdAt`, `acquiredAt`, `role`, and existing `authUid` cannot be mutated after creation. Pending deposit/withdrawal transactions can transition only once from `pending` to `approved` or `rejected`.

## 2. Adversarial Payloads Checked
1. **Unauthenticated Write**: Any write with `request.auth == null` -> Rejected by `isSignedIn()`.
2. **Unverified Email Token**: Write with `request.auth.token.email_verified == false` -> Rejected by `isSignedIn()`.
3. **Spoofed Admin Claim**: Non-admin email attempting transaction approval, account deletion, or moderation -> Rejected by `isAdmin()`.
4. **Cross-Account Write**: Investor A trying to bind withdrawal account or deduct balance on Investor B -> Rejected by `isRecordOwner()`.
5. **Auth UID Hijack**: Investor attempting to overwrite an already-set `authUid` on another investor doc -> Rejected by `incoming().authUid == existing().authUid`.
6. **Shadow Field Injection**: `{ ...validInvestor, isSuperUser: true }` -> Rejected by `hasOnly(...)`.
7. **Admin Role Escalation on Registration**: `{ ...validInvestor, role: 'admin' }` -> Rejected by investor create rule (`incoming().role == 'investor'`).
8. **Missing Compulsory Referral Code**: Investor create without `referralCode` -> Rejected by `referralCode` validator.
9. **Oversized ID Poisoning**: Document ID > 128 chars or invalid characters -> Rejected by `isValidId()`.
10. **Negative Wallet Injection**: `{ ...validInvestor, cashBalance: -50000 }` -> Rejected by `cashBalance >= 0`.
11. **Double-Approval Replay**: Updating a transaction already `approved` or `rejected` -> Rejected by terminal-state guard.
12. **Unrecognized Collection Write**: Writing to `/arbitraryCollection/doc1` -> Rejected by global deny catch-all.
