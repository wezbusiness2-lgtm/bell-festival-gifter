import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { initializeApp, getApps } from 'firebase/app';
import {
  collection,
  doc,
  getDocs,
  getFirestore,
  limit,
  query,
  runTransaction,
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

export interface ObPayServiceResponse {
  status: number;
  body: Record<string, unknown>;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;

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

function timingSafeEqualsDigest(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function verifyObPaySignature(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const cleaned = signatureHeader.trim().replace(/^sha256=/i, '');
  if (!cleaned) return false;

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');
  const expectedBase64 = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('base64');

  return (
    timingSafeEqualsDigest(cleaned.toLowerCase(), expectedHex.toLowerCase()) ||
    timingSafeEqualsDigest(cleaned, expectedBase64)
  );
}

function normalizePhoneTail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 9) return digits.slice(-9);
  return digits;
}

function getObPayBaseUrl(): string {
  const raw = process.env.OBPAY_BASE_URL?.trim();
  if (!raw) return 'https://obpay.online';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('obpay.online')) {
      return parsed.origin;
    }
  } catch {
    // Fallback to official ObPay origin
  }
  return 'https://obpay.online';
}

function extractString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return undefined;
}

function extractNumber(obj: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const val = obj[key];
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      return num;
    }
  }
  return undefined;
}

async function findMatchingPendingTransaction(
  type: 'deposit' | 'withdraw',
  refs: string[],
  phoneTail: string,
  amount?: number
): Promise<string | null> {
  const db = getServerDb();
  const q = query(
    collection(db, 'transactions'),
    where('type', '==', type),
    where('status', '==', 'pending'),
    limit(100)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;

  const normalizedRefs = new Set(refs.map((r) => r.trim().toUpperCase()).filter(Boolean));

  // First pass: exact reference/transactionId match
  for (const docSnap of snap.docs) {
    const data = docSnap.data() as {
      referenceCode?: string;
      transactionId?: string;
    };
    const docRef = data.referenceCode?.trim().toUpperCase();
    const docTx = data.transactionId?.trim().toUpperCase();
    if ((docRef && normalizedRefs.has(docRef)) || (docTx && normalizedRefs.has(docTx))) {
      return docSnap.id;
    }
  }

  // Second pass: match hosted checkout deposits by sender phone tail + amount (most recent first)
  if (phoneTail && typeof amount === 'number' && amount > 0) {
    const matches = snap.docs
      .map((d) => ({
        id: d.id,
        data: d.data() as {
          senderPhone?: string;
          amount?: number;
          netAmount?: number;
          createdAt?: string;
        },
      }))
      .filter((item) => {
        const docTail = normalizePhoneTail(item.data.senderPhone);
        const targetAmt =
          type === 'deposit'
            ? Number(item.data.amount ?? 0)
            : Number(item.data.netAmount ?? item.data.amount ?? 0);
        return docTail === phoneTail && Math.round(targetAmt) === Math.round(amount);
      })
      .sort((a, b) => (b.data.createdAt ?? '').localeCompare(a.data.createdAt ?? ''));

    if (matches.length > 0) {
      return matches[0].id;
    }
  }

  return null;
}

async function approveDepositInFirestore(txDocId: string): Promise<boolean> {
  const db = getServerDb();
  let settled = false;
  await runTransaction(db, async (trx) => {
    const txRef = doc(db, 'transactions', txDocId);
    const txSnap = await trx.get(txRef);
    if (!txSnap.exists()) return;
    const txData = txSnap.data() as {
      ownerId?: string;
      type?: string;
      status?: string;
      amount?: number;
    };
    if (
      txData.type !== 'deposit' ||
      txData.status !== 'pending' ||
      !txData.ownerId ||
      !VALID_ID_RE.test(txData.ownerId)
    ) {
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
  return settled;
}

async function rejectDepositInFirestore(txDocId: string): Promise<boolean> {
  const db = getServerDb();
  let updated = false;
  await runTransaction(db, async (trx) => {
    const txRef = doc(db, 'transactions', txDocId);
    const txSnap = await trx.get(txRef);
    if (!txSnap.exists()) return;
    const txData = txSnap.data() as { type?: string; status?: string };
    if (txData.type !== 'deposit' || txData.status !== 'pending') return;
    trx.update(txRef, {
      status: 'rejected',
      reviewedAt: new Date().toISOString(),
    });
    updated = true;
  });
  return updated;
}

async function finalizeWithdrawInFirestore(
  txDocId: string,
  outcome: 'approved' | 'rejected'
): Promise<boolean> {
  const db = getServerDb();
  let updated = false;
  await runTransaction(db, async (trx) => {
    const txRef = doc(db, 'transactions', txDocId);
    const txSnap = await trx.get(txRef);
    if (!txSnap.exists()) return;
    const txData = txSnap.data() as {
      ownerId?: string;
      type?: string;
      status?: string;
      amount?: number;
    };
    if (txData.type !== 'withdraw' || txData.status !== 'pending') return;

    if (outcome === 'rejected' && txData.ownerId && VALID_ID_RE.test(txData.ownerId)) {
      const invRef = doc(db, 'investors', txData.ownerId);
      const invSnap = await trx.get(invRef);
      if (invSnap.exists()) {
        const invData = invSnap.data() as { cashBalance?: number };
        const refund = Number(txData.amount ?? 0);
        if (Number.isFinite(refund) && refund > 0) {
          const nextBalance =
            Math.round((Number(invData.cashBalance ?? 0) + refund) * 100) / 100;
          trx.update(invRef, { cashBalance: nextBalance });
        }
      }
    }

    trx.update(txRef, {
      status: outcome,
      reviewedAt: new Date().toISOString(),
    });
    updated = true;
  });
  return updated;
}

export function handleGetObPayConfig(): ObPayServiceResponse {
  return {
    status: 200,
    body: {
      ok: true,
      apiKeyConfigured: Boolean(process.env.OBPAY_API_KEY?.trim()),
      webhookConfigured: Boolean(process.env.OBPAY_WEBHOOK_SECRET?.trim()),
      baseUrl: getObPayBaseUrl(),
    },
  };
}

export async function handleObPayWebhook(
  rawBody: string,
  signatureHeader: string | undefined
): Promise<ObPayServiceResponse> {
  const webhookSecret = process.env.OBPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return {
      status: 503,
      body: {
        ok: false,
        error: 'OBPAY_WEBHOOK_SECRET is not configured on the server.',
      },
    };
  }

  if (!verifyObPaySignature(rawBody, signatureHeader, webhookSecret)) {
    return {
      status: 401,
      body: { ok: false, error: 'Invalid X-ObPay-Signature header.' },
    };
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return { status: 400, body: { ok: false, error: 'Invalid JSON webhook payload.' } };
  }

  const eventName = (
    extractString(payload, ['event', 'type', 'event_type']) ?? ''
  ).toLowerCase();
  const data =
    payload.data && typeof payload.data === 'object'
      ? (payload.data as Record<string, unknown>)
      : payload;

  const refs = [
    extractString(data, ['merchant_reference', 'reference', 'external_reference', 'client_ref']),
    extractString(data, ['transaction_id', 'tx_id', 'id']),
    extractString(payload, ['merchant_reference', 'reference', 'transaction_id']),
  ].filter((v): v is string => Boolean(v));

  const phoneTail = normalizePhoneTail(
    extractString(data, ['phone', 'phone_number', 'msisdn', 'customer_phone', 'sender_phone']) ??
      extractString(payload, ['phone', 'phone_number', 'msisdn'])
  );
  const amount =
    extractNumber(data, ['amount', 'total_amount', 'net_amount']) ??
    extractNumber(payload, ['amount']);

  try {
    if (eventName === 'collection.success') {
      const txDocId = await findMatchingPendingTransaction('deposit', refs, phoneTail, amount);
      const settled = txDocId ? await approveDepositInFirestore(txDocId) : false;
      return {
        status: 200,
        body: { ok: true, event: eventName, matched: Boolean(txDocId), settled },
      };
    }

    if (eventName === 'collection.failed') {
      const txDocId = await findMatchingPendingTransaction('deposit', refs, phoneTail, amount);
      const rejected = txDocId ? await rejectDepositInFirestore(txDocId) : false;
      return {
        status: 200,
        body: { ok: true, event: eventName, matched: Boolean(txDocId), rejected },
      };
    }

    if (eventName === 'payout.success' || eventName === 'payout.failed') {
      const txDocId = await findMatchingPendingTransaction('withdraw', refs, phoneTail, amount);
      const outcome = eventName === 'payout.success' ? 'approved' : 'rejected';
      const updated = txDocId ? await finalizeWithdrawInFirestore(txDocId, outcome) : false;
      return {
        status: 200,
        body: { ok: true, event: eventName, matched: Boolean(txDocId), updated },
      };
    }

    return {
      status: 200,
      body: { ok: true, ignored: true, event: eventName || 'unknown' },
    };
  } catch (error) {
    return {
      status: 500,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed processing ObPay webhook.',
      },
    };
  }
}

export async function handleObPayCollect(payload: unknown): Promise<ObPayServiceResponse> {
  const apiKey = process.env.OBPAY_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      body: {
        ok: false,
        notConfigured: true,
        error: 'OBPAY_API_KEY is not configured yet.',
      },
    };
  }

  if (!payload || typeof payload !== 'object') {
    return { status: 400, body: { ok: false, error: 'Invalid payment payload.' } };
  }

  const { amount, phoneNumber, reference } = payload as {
    amount?: unknown;
    phoneNumber?: unknown;
    reference?: unknown;
  };

  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount < 10000 || numAmount > 50000000) {
    return {
      status: 400,
      body: { ok: false, error: 'Deposit amount must be between UGX 10,000 and UGX 50,000,000.' },
    };
  }

  if (typeof phoneNumber !== 'string' || phoneNumber.replace(/\D/g, '').length < 7) {
    return { status: 400, body: { ok: false, error: 'Valid phone number is required.' } };
  }

  const cleanRef =
    typeof reference === 'string' && reference.trim().length >= 4
      ? reference.trim().slice(0, 80)
      : `OBP-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const appUrl = process.env.APP_URL?.trim();
  const callbackUrl = appUrl ? `${appUrl.replace(/\/$/, '')}/api/obpay/webhook` : undefined;

  try {
    const response = await fetch(`${getObPayBaseUrl()}/v1/collect`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(numAmount),
        currency: 'UGX',
        phone: phoneNumber.trim(),
        reference: cleanRef,
        ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      }),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      return {
        status: response.status,
        body: {
          ok: false,
          error:
            (typeof data.message === 'string' && data.message) ||
            (typeof data.error === 'string' && data.error) ||
            'ObPay API request failed.',
        },
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        reference: cleanRef,
        data,
      },
    };
  } catch (error) {
    return {
      status: 502,
      body: {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to reach ObPay API.',
      },
    };
  }
}
