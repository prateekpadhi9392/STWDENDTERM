# Security Specification: Bennett Hostel Expense Tracker

## 1. Data Invariants

1. **Strict Ownership**: Every document in `/expenses/{expenseId}` and `/budgets/{userId}` belongs to a single verified Firebase Auth user (`userId == request.auth.uid`). No user may read, list, create, update, or delete another user's expenses or budget.
2. **Verified Email Mandate**: Standard write and read operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Closed Schema**:
   - `Expense`: Only keys `['userId', 'date', 'category', 'amount', 'createdAt', 'updatedAt']` are allowed.
   - `UserBudget`: Only keys `['userId', 'monthlyBudget', 'createdAt', 'updatedAt']` are allowed.
4. **Controlled Categories**: `category` must strictly be one of `'Food'`, `'Hostel'`, `'Books'`, `'Entertainment'`, `'Others'`.
5. **Valid Calendar Date**: `date` must be a 10-character string matching `^\d{4}-\d{2}-\d{2}$`.
6. **Positive Bounded Amount**: `amount` and `monthlyBudget` must be an `int` or `float` strictly greater than `0` and `<= 10000000`.
7. **Temporal & Ownership Immutability**: `createdAt` must equal `request.time` on creation and never change; `updatedAt` must equal `request.time` on create and update; `userId` may never change on update.
8. **Path ID Hardening**: `expenseId` and `userId` must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.

## 2. The "Dirty Dozen" Adversarial Payloads

All 12 payloads below must be rejected with `PERMISSION_DENIED`:

1. **Unauthenticated Create**: `auth: null`, valid expense or budget payload.
2. **Unverified Email Create**: `auth: { uid: "u1", token: { email_verified: false } }`, valid payload.
3. **Identity Spoofing Create**: `auth: u1`, payload has `userId: "u2"`, or budget path `/budgets/u2`.
4. **Shadow Field Injection**: `auth: u1`, payload includes extra key `isAdmin: true` or `approved: true`.
5. **Missing Required Field**: `auth: u1`, payload omits `createdAt`, `updatedAt`, or `amount`.
6. **Negative / Zero Amount**: `auth: u1`, payload has `amount: -500` or `amount: 0` or `monthlyBudget: 0`.
7. **Overflow / Wrong Type Amount**: `auth: u1`, payload has `amount: 999999999` or `amount: "500"`.
8. **Invalid Category**: `auth: u1`, payload has `category: "Crypto"` or `category: "Entertainment & Others"`.
9. **Malformed Date / String Poisoning**: `auth: u1`, payload has `date: "2026-11-17" + "x".repeat(5000)` or `date: "17/11/2026"`.
10. **Client-Forged Timestamp**: `auth: u1`, payload has `createdAt` or `updatedAt` set to a past client timestamp instead of `request.time`.
11. **Cross-User Read / List Scraping**: `auth: u2` attempts `get` on `u1`'s expense/budget or `list` `/expenses` without `where("userId", "==", "u2")`.
12. **Cross-User Delete or Ownership Mutation**: `auth: u2` attempts `delete` on `u1`'s expense, or `u1` attempts `update` changing `userId` or `createdAt`.
