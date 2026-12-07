import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { PesaJet, PesaJetError, WebhookVerificationError } from '@pesajet/sdk';
import type { Provider } from '@pesajet/sdk';
import { initializeApp, getApps } from 'firebase/app';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
}

const ADMIN_ID = 'inv-akera';
const VALID_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;
const PLATFORM_LAUNCH_MS = new Date('2026-12-07T12:00:00+03:00').getTime();

function isBeforePlatformLaunch(): boolean {
  return Date.now() < PLATFORM_LAUNCH_MS;
}

let cachedDb: ReturnType<typeof getFirestore> | null = null;

function loadFirebaseConfig(): FirebaseAppletConfig {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(import.meta.dirname ?? process.cwd(), '..', 'firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as FirebaseAppletConfig;
    }
  }
  try {
    const req = createRequire(import.meta.url);
    return req('../firebase-applet-config.json') as FirebaseAppletConfig;
  } catch {
    throw new Error('firebase-applet-config.json not found on server.');
  }
}

function getServerDb() {
  if (cachedDb) return cachedDb;
  const cfg = loadFirebaseConfig();
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  cachedDb = getFirestore(app, cfg.firestoreDatabaseId);
  return cachedDb;
}

let ephemeralSecret: string | null = null;
function getSessionSecret(): string {
  if (process.env.PESAJET_SESSION_SECRET && process.env.PESAJET_SESSION_SECRET.length >= 16) {
    return process.env.PESAJET_SESSION_SECRET;
  }
  if (process.env.PESAJET_WEBHOOK_SECRET && process.env.PESAJET_WEBHOOK_SECRET.length >= 16) {
    return process.env.PESAJET_WEBHOOK_SECRET;
  }
  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralSecret;
}

function createPesaJetClient(): PesaJet | null {
  const apiKey = process.env.PESAJET_API_KEY?.trim();
  if (!apiKey) return null;
  const webhookSecret = process.env.PESAJET_WEBHOOK_SECRET?.trim() || undefined;
  const baseUrl = process.env.PESAJET_BASE_URL?.trim() || undefined;
  return new PesaJet({
    apiKey,
    ...(webhookSecret ? { webhookSecret } : {}),
    ...(baseUrl ? { baseUrl } : {}),
  });
}

function timingSafeEqualsString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function issueAdminBearerToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ sub: ADMIN_ID, role: 'admin', exp: expiresAt }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

export function verifyAdminBearerToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  if (!timingSafeEqualsString(sig, expectedSig)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    return (
      decoded.sub === ADMIN_ID &&
      decoded.role === 'admin' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function sanitizeTxDocId(rawId: string): string {
  const clean = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `tx-pj-${clean}`.slice(0, 128);
}

function normalizeUgandaPhone(rawPhone: string, client: PesaJet): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  try {
    return client.utils.formatPhoneNumber(rawPhone.trim());
  } catch {
    if (digits.startsWith('256') && digits.length === 12) return `+${digits}`;
    if (digits.startsWith('0') && digits.length === 10) return `+256${digits.slice(1)}`;
    return rawPhone.trim();
  }
}

function resolveProvider(
  requestedProvider: unknown,
  phone: string,
  client: PesaJet
): Provider | null {
  if (requestedProvider === 'mtn' || requestedProvider === 'airtel') {
    return requestedProvider;
  }
  return client.utils.detectProvider(phone);
}

async function settleCompletedCollectionInFirestore(
  pesajetTransactionId: string,
  metadataFirestoreId?: string
): Promise<{ settled: boolean; status: string }> {
  const db = getServerDb();
  const candidateIds = new Set<string>();
  if (metadataFirestoreId && VALID_ID_RE.test(metadataFirestoreId)) {
    candidateIds.add(metadataFirestoreId);
  }
  candidateIds.add(sanitizeTxDocId(pesajetTransactionId));

  let targetDocId: string | null = null;
  for (const id of candidateIds) {
    const snap = await getDoc(doc(db, 'transactions', id));
    if (snap.exists()) {
      targetDocId = id;
      break;
    }
  }

  if (!targetDocId) {
    const q = query(
      collection(db, 'transactions'),
      where('transactionId', '==', pesajetTransactionId),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      targetDocId = snap.docs[0].id;
    }
  }

  if (!targetDocId) {
    return { settled: false, status: 'NOT_FOUND' };
  }

  let settled = false;
  await runTransaction(db, async (trx) => {
    const txRef = doc(db, 'transactions', targetDocId);
    const txSnap = await trx.get(txRef);
    if (!txSnap.exists()) return;
    const txData = txSnap.data() as {
      ownerId?: string;
      type?: string;
      status?: string;
      amount?: number;
    };
    if (txData.type !== 'deposit' || txData.status !== 'pending' || !txData.ownerId) {
      return;
    }

    const invRef = doc(db, 'investors', txData.ownerId);
    const invSnap = await trx.get(invRef);
    if (!invSnap.exists()) return;
    const invData = invSnap.data() as { cashBalance?: number };

    const addAmount = Number(txData.amount ?? 0);
    if (!Number.isFinite(addAmount) || addAmount <= 0) return;

    const nextBalance = Math.round((Number(invData.cashBalance ?? 0) + addAmount) * 100) / 100;
    trx.update(invRef, { cashBalance: nextBalance });
    trx.update(txRef, {
      status: 'approved',
      reviewedAt: new Date().toISOString(),
    });
    settled = true;
  });

  return { settled, status: 'COMPLETED' };
}

async function rejectFailedCollectionInFirestore(
  pesajetTransactionId: string,
  metadataFirestoreId?: string
): Promise<void> {
  const db = getServerDb();
  const candidateIds = new Set<string>();
  if (metadataFirestoreId && VALID_ID_RE.test(metadataFirestoreId)) {
    candidateIds.add(metadataFirestoreId);
  }
  candidateIds.add(sanitizeTxDocId(pesajetTransactionId));

  let targetDocId: string | null = null;
  for (const id of candidateIds) {
    const snap = await getDoc(doc(db, 'transactions', id));
    if (snap.exists()) {
      targetDocId = id;
      break;
    }
  }

  if (!targetDocId) return;

  await runTransaction(db, async (trx) => {
    const txRef = doc(db, 'transactions', targetDocId);
    const txSnap = await trx.get(txRef);
    if (!txSnap.exists()) return;
    const txData = txSnap.data() as { type?: string; status?: string };
    if (txData.type !== 'deposit' || txData.status !== 'pending') return;
    trx.update(txRef, {
      status: 'rejected',
      reviewedAt: new Date().toISOString(),
    });
  });
}

export interface ServiceResponse {
  status: number;
  body: Record<string, unknown>;
}

export function handleGetPesaJetConfig(): ServiceResponse {
  return {
    status: 200,
    body: {
      ok: true,
      configured: Boolean(process.env.PESAJET_API_KEY?.trim()),
      webhookConfigured: Boolean(process.env.PESAJET_WEBHOOK_SECRET?.trim()),
    },
  };
}

export async function handleAdminSession(payload: unknown): Promise<ServiceResponse> {
  if (!payload || typeof payload !== 'object') {
    return { status: 400, body: { ok: false, error: 'Invalid request payload.' } };
  }
  const { password } = payload as { password?: unknown };
  if (typeof password !== 'string' || password.length < 1) {
    return { status: 400, body: { ok: false, error: 'Admin password is required.' } };
  }

  try {
    const db = getServerDb();
    const adminSnap = await getDoc(doc(db, 'investors', ADMIN_ID));
    if (!adminSnap.exists()) {
      return { status: 404, body: { ok: false, error: 'Admin profile has not been initialized.' } };
    }
    const adminData = adminSnap.data() as { password?: string };
    if (!adminData.password || !timingSafeEqualsString(password, adminData.password)) {
      return { status: 401, body: { ok: false, error: 'Invalid Admin password.' } };
    }

    const session = issueAdminBearerToken();
    return {
      status: 200,
      body: { ok: true, token: session.token, expiresAt: session.expiresAt },
    };
  } catch (error) {
    return {
      status: 500,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to verify Admin session.',
      },
    };
  }
}

export async function handleInitiateCollection(payload: unknown): Promise<ServiceResponse> {
  if (isBeforePlatformLaunch()) {
    return {
      status: 403,
      body: {
        ok: false,
        error:
          'Official launch is 7th December 2026 at 12:00 Noon EAT. Deposits unlock at 12:00 Noon.',
      },
    };
  }
  const client = createPesaJetClient();
  if (!client) {
    return {
      status: 503,
      body: {
        ok: false,
        notConfigured: true,
        error:
          'PesaJet API key is not configured yet. Add PESAJET_API_KEY in server environment variables, or use Manual MoMo Transfer.',
      },
    };
  }

  if (!payload || typeof payload !== 'object') {
    return { status: 400, body: { ok: false, error: 'Invalid payment payload.' } };
  }

  const { investorId, amount, phoneNumber, provider } = payload as {
    investorId?: unknown;
    amount?: unknown;
    phoneNumber?: unknown;
    provider?: unknown;
  };

  if (typeof investorId !== 'string' || !VALID_ID_RE.test(investorId)) {
    return { status: 400, body: { ok: false, error: 'Valid investorId is required.' } };
  }

  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount < 10000 || numAmount > 50000000) {
    return {
      status: 400,
      body: { ok: false, error: 'Deposit amount must be between UGX 10,000 and UGX 50,000,000.' },
    };
  }

  if (typeof phoneNumber !== 'string') {
    return { status: 400, body: { ok: false, error: 'Phone number is required.' } };
  }

  const formattedPhone = normalizeUgandaPhone(phoneNumber, client);
  if (!formattedPhone) {
    return {
      status: 400,
      body: { ok: false, error: 'Enter a valid Uganda Mobile Money phone number (7–15 digits).' },
    };
  }

  const resolvedProvider = resolveProvider(provider, formattedPhone, client);
  if (!resolvedProvider) {
    return {
      status: 400,
      body: {
        ok: false,
        error: 'Please select MTN or Airtel Mobile Money network for this phone number.',
      },
    };
  }

  try {
    const db = getServerDb();
    const invSnap = await getDoc(doc(db, 'investors', investorId));
    if (!invSnap.exists()) {
      return { status: 404, body: { ok: false, error: 'Investor account not found.' } };
    }
    const invData = invSnap.data() as { isBanned?: boolean };
    if (invData.isBanned) {
      return {
        status: 403,
        body: { ok: false, error: 'Banned accounts cannot initiate deposits.' },
      };
    }

    const cleanAmount = Math.round(numAmount);
    const reference = `BFG-DEP-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const payment = await client.payments.create({
      type: 'COLLECTION',
      amount: cleanAmount,
      currency: 'UGX',
      phoneNumber: formattedPhone,
      provider: resolvedProvider,
      reference,
      description: 'Bell Festival Gifter Wallet Deposit',
      idempotencyKey: reference,
      metadata: {
        investorId,
        reference,
      },
    });

    const firestoreTxId = sanitizeTxDocId(payment.transactionId);
    const createdAt = new Date().toISOString();
    const channelLabel = `PesaJet (${resolvedProvider.toUpperCase()})`.slice(0, 40);

    await setDoc(doc(db, 'transactions', firestoreTxId), {
      id: firestoreTxId,
      ownerId: investorId,
      type: 'deposit',
      title: `Auto Deposit via ${channelLabel} · ${formattedPhone}`.slice(0, 200),
      amount: cleanAmount,
      signedDelta: cleanAmount,
      referenceCode: (payment.reference || reference).slice(0, 80),
      status: 'pending',
      senderPhone: formattedPhone.slice(0, 24),
      depositChannel: channelLabel,
      transactionId: payment.transactionId.slice(0, 80),
      createdAt,
    });

    return {
      status: 200,
      body: {
        ok: true,
        transactionId: payment.transactionId,
        firestoreTxId,
        providerReference: payment.providerReference ?? null,
        status: payment.status,
        amount: payment.amount,
        provider: payment.provider,
        phoneNumber: payment.phoneNumber,
        reference: payment.reference,
        createdAt,
      },
    };
  } catch (error) {
    if (error instanceof PesaJetError) {
      return {
        status: error.statusCode || 502,
        body: { ok: false, error: error.message },
      };
    }
    return {
      status: 500,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to initiate PesaJet payment.',
      },
    };
  }
}

export async function handleCheckStatus(transactionId: string | undefined): Promise<ServiceResponse> {
  const client = createPesaJetClient();
  if (!client) {
    return {
      status: 503,
      body: { ok: false, notConfigured: true, error: 'PesaJet API key is not configured.' },
    };
  }

  if (!transactionId || !VALID_ID_RE.test(transactionId)) {
    return { status: 400, body: { ok: false, error: 'Valid transactionId is required.' } };
  }

  try {
    const tx = await client.payments.get(transactionId);
    let settled = false;
    if (tx.status === 'COMPLETED') {
      const res = await settleCompletedCollectionInFirestore(
        tx.transactionId,
        typeof tx.metadata?.firestoreTxId === 'string' ? tx.metadata.firestoreTxId : undefined
      );
      settled = res.settled;
    } else if (tx.status === 'FAILED' || tx.status === 'EXPIRED') {
      await rejectFailedCollectionInFirestore(
        tx.transactionId,
        typeof tx.metadata?.firestoreTxId === 'string' ? tx.metadata.firestoreTxId : undefined
      );
    }

    return {
      status: 200,
      body: {
        ok: true,
        transactionId: tx.transactionId,
        status: tx.status,
        amount: tx.amount,
        provider: tx.provider,
        providerReference: tx.providerReference ?? null,
        reference: tx.reference,
        failureReason: tx.failureReason ?? null,
        settled,
      },
    };
  } catch (error) {
    if (error instanceof PesaJetError) {
      return {
        status: error.statusCode || 502,
        body: { ok: false, error: error.message },
      };
    }
    return {
      status: 500,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to check PesaJet status.',
      },
    };
  }
}

export async function handleSendPayout(
  payload: unknown,
  authHeader: string | undefined
): Promise<ServiceResponse> {
  if (!verifyAdminBearerToken(authHeader)) {
    return { status: 401, body: { ok: false, error: 'Unauthorized: valid Admin session required.' } };
  }

  const client = createPesaJetClient();
  if (!client) {
    return {
      status: 503,
      body: {
        ok: false,
        notConfigured: true,
        error: 'PesaJet API key is not configured yet. Add PESAJET_API_KEY in server settings.',
      },
    };
  }

  if (!payload || typeof payload !== 'object') {
    return { status: 400, body: { ok: false, error: 'Invalid payout payload.' } };
  }

  const { txId, provider } = payload as { txId?: unknown; provider?: unknown };
  if (typeof txId !== 'string' || !VALID_ID_RE.test(txId)) {
    return { status: 400, body: { ok: false, error: 'Valid withdrawal txId is required.' } };
  }

  try {
    const db = getServerDb();
    const txSnap = await getDoc(doc(db, 'transactions', txId));
    if (!txSnap.exists()) {
      return { status: 404, body: { ok: false, error: 'Withdrawal transaction not found.' } };
    }
    const txData = txSnap.data() as {
      ownerId: string;
      type: string;
      status?: string;
      amount: number;
      netAmount?: number;
      referenceCode?: string;
    };
    if (txData.type !== 'withdraw' || txData.status !== 'pending') {
      return {
        status: 400,
        body: { ok: false, error: 'Only pending withdrawal requests can be paid out.' },
      };
    }

    const invSnap = await getDoc(doc(db, 'investors', txData.ownerId));
    if (!invSnap.exists()) {
      return { status: 404, body: { ok: false, error: 'Investor profile not found.' } };
    }
    const invData = invSnap.data() as {
      boundPhoneNumber?: string;
      phoneNumber: string;
      boundName?: string;
      name: string;
    };

    const destPhoneRaw = invData.boundPhoneNumber || invData.phoneNumber;
    const formattedPhone = normalizeUgandaPhone(destPhoneRaw, client);
    if (!formattedPhone) {
      return {
        status: 400,
        body: { ok: false, error: 'Investor does not have a valid bound mobile money number.' },
      };
    }

    const resolvedProvider = resolveProvider(provider, formattedPhone, client);
    if (!resolvedProvider) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'Select MTN or Airtel network for this phone number (073 requires manual selection).',
        },
      };
    }

    const payoutAmount = Math.round(txData.netAmount ?? txData.amount * 0.85);
    if (!Number.isFinite(payoutAmount) || payoutAmount < 500) {
      return { status: 400, body: { ok: false, error: 'Invalid net payout amount.' } };
    }

    const reference = `BFG-PAY-${txId.slice(-12)}-${Date.now().toString().slice(-6)}`;
    const disbursement = await client.payments.create({
      type: 'DISBURSEMENT',
      amount: payoutAmount,
      currency: 'UGX',
      phoneNumber: formattedPhone,
      provider: resolvedProvider,
      reference,
      description: `Bell Festival Gifter Payout (${invData.boundName || invData.name})`,
      idempotencyKey: `payout-${txId}`,
      metadata: {
        withdrawalTxId: txId,
        investorId: txData.ownerId,
      },
    });

    if (disbursement.status === 'FAILED' || disbursement.status === 'EXPIRED') {
      return {
        status: 502,
        body: {
          ok: false,
          error:
            disbursement.failureReason ||
            `PesaJet payout returned ${disbursement.status}. Balance was not marked paid.`,
        },
      };
    }

    await runTransaction(db, async (trx) => {
      const ref = doc(db, 'transactions', txId);
      const snap = await trx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as { status?: string };
      if (cur.status !== 'pending') return;
      trx.update(ref, {
        status: 'approved',
        reviewedAt: new Date().toISOString(),
      });
    });

    return {
      status: 200,
      body: {
        ok: true,
        transactionId: disbursement.transactionId,
        status: disbursement.status,
        amount: payoutAmount,
        provider: resolvedProvider,
        phoneNumber: formattedPhone,
      },
    };
  } catch (error) {
    if (error instanceof PesaJetError) {
      return {
        status: error.statusCode || 502,
        body: { ok: false, error: error.message },
      };
    }
    return {
      status: 500,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to send PesaJet payout.',
      },
    };
  }
}

function getServerUgandaDateKey(date = new Date()): string {
  const shifted = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function handleAutoWithdraw(payload: unknown): Promise<ServiceResponse> {
  if (isBeforePlatformLaunch()) {
    return {
      status: 403,
      body: {
        ok: false,
        error:
          'Official launch is 7th December 2026 at 12:00 Noon EAT. Withdrawals unlock at 12:00 Noon.',
      },
    };
  }
  const client = createPesaJetClient();
  if (!client) {
    return {
      status: 503,
      body: {
        ok: false,
        notConfigured: true,
        error: 'Automatic PesaJet withdrawal gateway is not configured yet.',
      },
    };
  }

  if (!payload || typeof payload !== 'object') {
    return { status: 400, body: { ok: false, error: 'Invalid withdrawal payload.' } };
  }

  const { investorId, amount, withdrawalPassword, provider } = payload as {
    investorId?: unknown;
    amount?: unknown;
    withdrawalPassword?: unknown;
    provider?: unknown;
  };

  if (typeof investorId !== 'string' || !VALID_ID_RE.test(investorId)) {
    return { status: 400, body: { ok: false, error: 'Valid investorId is required.' } };
  }

  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount < 3000 || numAmount > 50000000) {
    return { status: 400, body: { ok: false, error: 'Minimum withdrawal amount is UGX 3,000.' } };
  }
  const cleanAmount = Math.round(numAmount * 100) / 100;

  if (typeof withdrawalPassword !== 'string' || withdrawalPassword.length < 4) {
    return { status: 400, body: { ok: false, error: 'Enter your bound withdrawal password.' } };
  }

  try {
    const db = getServerDb();
    const invRef = doc(db, 'investors', investorId);
    const invSnap = await getDoc(invRef);
    if (!invSnap.exists()) {
      return { status: 404, body: { ok: false, error: 'Investor account not found.' } };
    }

    const invData = invSnap.data() as {
      name?: string;
      phoneNumber?: string;
      boundPhoneNumber?: string;
      boundName?: string;
      withdrawalPassword?: string;
      cashBalance?: number;
      isBanned?: boolean;
      withdrawFrozen?: boolean;
    };

    if (invData.isBanned) {
      return { status: 403, body: { ok: false, error: 'This account is banned and cannot withdraw.' } };
    }
    if (invData.withdrawFrozen) {
      return {
        status: 403,
        body: { ok: false, error: 'Withdrawals are currently frozen on this account by the Administrator.' },
      };
    }

    if (!invData.boundPhoneNumber || !invData.boundName || !invData.withdrawalPassword) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'Bind your payout phone number, registered name, and withdrawal password in My account first.',
        },
      };
    }

    if (!timingSafeEqualsString(withdrawalPassword, invData.withdrawalPassword)) {
      return {
        status: 401,
        body: { ok: false, error: 'Incorrect withdrawal password. Please check your bound password.' },
      };
    }

    const holdingsSnap = await getDocs(
      query(collection(db, 'holdings'), where('ownerId', '==', investorId), limit(500))
    );
    const hasActiveVip = holdingsSnap.docs.some(
      (d) => (d.data() as { originType?: string }).originType === 'vip_plan'
    );
    if (!hasActiveVip) {
      return {
        status: 403,
        body: {
          ok: false,
          error: 'Withdrawals are only eligible for accounts with an active Bell (VIP plan).',
        },
      };
    }

    const todayKey = getServerUgandaDateKey();
    const txSnap = await getDocs(
      query(collection(db, 'transactions'), where('ownerId', '==', investorId), limit(500))
    );
    const todayWithdrawCount = txSnap.docs.filter((d) => {
      const tx = d.data() as { type?: string; status?: string; createdAt?: string };
      if (tx.type !== 'withdraw' || tx.status === 'rejected' || !tx.createdAt) return false;
      const dt = new Date(tx.createdAt);
      if (Number.isNaN(dt.getTime())) return false;
      return getServerUgandaDateKey(dt) === todayKey;
    }).length;

    if (todayWithdrawCount >= 2) {
      return {
        status: 429,
        body: {
          ok: false,
          error: 'Daily limit reached: only 2 withdrawals are allowed per day. Please try again tomorrow after 00:00 EAT.',
        },
      };
    }

    const formattedPhone = normalizeUgandaPhone(invData.boundPhoneNumber, client);
    if (!formattedPhone) {
      return { status: 400, body: { ok: false, error: 'Bound payout phone number is invalid.' } };
    }

    const resolvedProvider = resolveProvider(provider, formattedPhone, client);
    if (!resolvedProvider) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'Select MTN MoMo or Airtel Money network for your payout phone number.',
        },
      };
    }

    const taxAmount = Math.round(cleanAmount * 0.15);
    const netAmount = Math.round((cleanAmount - taxAmount) * 100) / 100;
    const payoutAmount = Math.round(netAmount);
    if (!Number.isFinite(payoutAmount) || payoutAmount < 500) {
      return { status: 400, body: { ok: false, error: 'Net payout amount is too small.' } };
    }

    const txId = `tx-wdr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const refCode = `WDR-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    await runTransaction(db, async (trx) => {
      const freshInvSnap = await trx.get(invRef);
      if (!freshInvSnap.exists()) {
        throw new Error('INVESTOR_NOT_FOUND');
      }
      const freshBalance = Number((freshInvSnap.data() as { cashBalance?: number }).cashBalance ?? 0);
      if (cleanAmount > freshBalance) {
        throw new Error('INSUFFICIENT_BALANCE');
      }
      const nextBalance = Math.round((freshBalance - cleanAmount) * 100) / 100;
      trx.update(invRef, { cashBalance: nextBalance });
      trx.set(doc(db, 'transactions', txId), {
        id: txId,
        ownerId: investorId,
        type: 'withdraw',
        title: `Auto Withdrawal to ${formattedPhone} (${invData.boundName})`.slice(0, 200),
        amount: cleanAmount,
        signedDelta: -cleanAmount,
        referenceCode: refCode,
        status: 'pending',
        taxAmount,
        netAmount,
        createdAt,
      });
    });

    try {
      const disbursement = await client.payments.create({
        type: 'DISBURSEMENT',
        amount: payoutAmount,
        currency: 'UGX',
        phoneNumber: formattedPhone,
        provider: resolvedProvider,
        reference: refCode,
        description: `Bell Festival Gifter Instant Payout (${invData.boundName})`,
        idempotencyKey: `auto-withdraw-${txId}`,
        metadata: {
          withdrawalTxId: txId,
          investorId,
        },
      });

      if (disbursement.status === 'FAILED' || disbursement.status === 'EXPIRED') {
        throw new Error(
          disbursement.failureReason ||
            `PesaJet payout ${disbursement.status.toLowerCase()}. Amount refunded to your balance.`
        );
      }

      await runTransaction(db, async (trx) => {
        const txRef = doc(db, 'transactions', txId);
        const snap = await trx.get(txRef);
        if (!snap.exists()) return;
        if ((snap.data() as { status?: string }).status !== 'pending') return;
        trx.update(txRef, {
          status: 'approved',
          reviewedAt: new Date().toISOString(),
        });
      });

      return {
        status: 200,
        body: {
          ok: true,
          txId,
          transactionId: disbursement.transactionId,
          status: disbursement.status,
          requestedAmount: cleanAmount,
          taxAmount,
          netAmount,
          provider: resolvedProvider,
          phoneNumber: formattedPhone,
        },
      };
    } catch (disburseErr) {
      // Refund wallet balance atomically if PesaJet payout fails
      await runTransaction(db, async (trx) => {
        const txRef = doc(db, 'transactions', txId);
        const txCheck = await trx.get(txRef);
        if (!txCheck.exists()) return;
        if ((txCheck.data() as { status?: string }).status !== 'pending') return;
        const freshInv = await trx.get(invRef);
        if (freshInv.exists()) {
          const curBal = Number((freshInv.data() as { cashBalance?: number }).cashBalance ?? 0);
          trx.update(invRef, {
            cashBalance: Math.round((curBal + cleanAmount) * 100) / 100,
          });
        }
        trx.update(txRef, {
          status: 'rejected',
          reviewedAt: new Date().toISOString(),
        });
      });

      if (disburseErr instanceof PesaJetError) {
        return {
          status: disburseErr.statusCode || 502,
          body: { ok: false, error: `${disburseErr.message} (Balance refunded)` },
        };
      }
      return {
        status: 502,
        body: {
          ok: false,
          error:
            disburseErr instanceof Error
              ? disburseErr.message
              : 'Automatic payout failed. Your balance has been refunded.',
        },
      };
    }
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'INSUFFICIENT_BALANCE') {
        return { status: 400, body: { ok: false, error: 'Withdrawal exceeds your available account balance.' } };
      }
      if (error.message === 'INVESTOR_NOT_FOUND') {
        return { status: 404, body: { ok: false, error: 'Investor account not found.' } };
      }
    }
    return {
      status: 500,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to process automatic withdrawal.',
      },
    };
  }
}

export async function handleWebhook(
  rawBody: string,
  signatureHeader: string | undefined
): Promise<ServiceResponse> {
  const webhookSecret = process.env.PESAJET_WEBHOOK_SECRET?.trim();
  const client = createPesaJetClient();
  if (!client || !webhookSecret) {
    return {
      status: 503,
      body: { ok: false, error: 'PesaJet webhook secret is not configured.' },
    };
  }

  if (!signatureHeader) {
    return { status: 401, body: { ok: false, error: 'Missing x-webhook-signature header.' } };
  }

  try {
    const event = client.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
    if (event.event === 'ping') {
      return { status: 200, body: { ok: true, received: true } };
    }

    if (event.transactionId) {
      const firestoreTxId =
        typeof event.metadata?.firestoreTxId === 'string'
          ? event.metadata.firestoreTxId
          : undefined;

      if (event.event === 'payment.completed' || event.status === 'COMPLETED') {
        await settleCompletedCollectionInFirestore(event.transactionId, firestoreTxId);
      } else if (
        event.event === 'payment.failed' ||
        event.event === 'payment.expired' ||
        event.status === 'FAILED' ||
        event.status === 'EXPIRED'
      ) {
        await rejectFailedCollectionInFirestore(event.transactionId, firestoreTxId);
      }
    }

    return { status: 200, body: { ok: true, received: true } };
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      return { status: 401, body: { ok: false, error: 'Invalid webhook signature.' } };
    }
    return {
      status: 500,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Webhook processing failed.',
      },
    };
  }
}
