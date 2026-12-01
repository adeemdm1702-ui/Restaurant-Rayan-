import type { WorkerEnv } from './types';

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'restaurant-rayen';
const DEFAULT_ADMIN_EMAIL = 'adeemdm1702@gmail.com';
const CLOCK_SKEW_SECONDS = 300;

interface FirebaseJwk extends JsonWebKey {
  kid: string;
  alg?: string;
  use?: string;
}

interface JwksCacheEntry {
  keys: Map<string, FirebaseJwk>;
  expiresAtMs: number;
}

interface JwtHeader {
  alg?: string;
  kid?: string;
  typ?: string;
}

interface FirebaseTokenPayload {
  aud?: unknown;
  iss?: unknown;
  sub?: unknown;
  exp?: unknown;
  iat?: unknown;
  auth_time?: unknown;
  email?: unknown;
  email_verified?: unknown;
}

export type AdminAuthResult =
  | { ok: true; uid: string; email: string }
  | { ok: false; status: 401 | 403; error: string };

let jwksCache: JwksCacheEntry | null = null;

function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLen);
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtJson<T>(segment: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

async function fetchFirebaseJwks(forceRefresh = false): Promise<Map<string, FirebaseJwk>> {
  const now = Date.now();
  if (!forceRefresh && jwksCache && now < jwksCache.expiresAtMs) {
    return jwksCache.keys;
  }

  const res = await fetch(FIREBASE_JWKS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase JWKS: ${res.status}`);
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(21600, Number(maxAgeMatch[1]))) : 3600;

  const data = (await res.json()) as { keys?: FirebaseJwk[] };
  const map = new Map<string, FirebaseJwk>();
  for (const jwk of data.keys ?? []) {
    if (jwk && typeof jwk.kid === 'string' && jwk.kid.length > 0) {
      map.set(jwk.kid, jwk);
    }
  }

  jwksCache = {
    keys: map,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return map;
}

async function verifyJwtSignature(
  headerSegment: string,
  payloadSegment: string,
  signatureSegment: string,
  kid: string
): Promise<boolean> {
  let jwks = await fetchFirebaseJwks(false);
  let jwk = jwks.get(kid);
  if (!jwk) {
    jwks = await fetchFirebaseJwks(true);
    jwk = jwks.get(kid);
  }
  if (!jwk) return false;

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signedBytes = new TextEncoder().encode(`${headerSegment}.${payloadSegment}`);
  const signatureBytes = base64UrlToUint8Array(signatureSegment);
  return crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signatureBytes,
    signedBytes
  );
}

/**
 * Cryptographically verifies a Firebase Auth ID token via Google's official JWKS
 * and enforces that the caller is the verified Restaurant Rayen admin email.
 */
export async function verifyAdminFirebaseToken(
  request: Request,
  env: WorkerEnv
): Promise<AdminAuthResult> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'يجب تسجيل الدخول بحساب المدير للقيام بهذا الإجراء.',
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const segments = token.split('.');
  if (segments.length !== 3 || !segments[0] || !segments[1] || !segments[2]) {
    return {
      ok: false,
      status: 401,
      error: 'رمز المصادقة غير صالح. يرجى إعادة تسجيل الدخول.',
    };
  }

  const [headerSeg, payloadSeg, sigSeg] = segments;
  const header = decodeJwtJson<JwtHeader>(headerSeg);
  const payload = decodeJwtJson<FirebaseTokenPayload>(payloadSeg);
  if (!header || !payload || header.alg !== 'RS256' || typeof header.kid !== 'string') {
    return {
      ok: false,
      status: 401,
      error: 'رمز المصادقة غير صالح أو تالف.',
    };
  }

  const projectId = (env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID).trim();
  const expectedAdminEmail = (env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (
    payload.aud !== projectId ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128
  ) {
    return {
      ok: false,
      status: 401,
      error: 'رمز المصادقة لا ينتمي لمشروع مطعم ريان.',
    };
  }

  if (
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + CLOCK_SKEW_SECONDS ||
    typeof payload.auth_time !== 'number' ||
    payload.auth_time > nowSec + CLOCK_SKEW_SECONDS
  ) {
    return {
      ok: false,
      status: 401,
      error: 'انتهت صلاحية جلسة المدير. يرجى تحديث الصفحة وإعادة تسجيل الدخول.',
    };
  }

  let signatureValid = false;
  try {
    signatureValid = await verifyJwtSignature(headerSeg, payloadSeg, sigSeg, header.kid);
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'تعذر التحقق من توقيع جلسة المدير حالياً.',
    };
  }

  if (!signatureValid) {
    return {
      ok: false,
      status: 401,
      error: 'توقيع رمز المصادقة غير صالح.',
    };
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const emailVerified = payload.email_verified === true;

  if (!email || email !== expectedAdminEmail || !emailVerified) {
    return {
      ok: false,
      status: 403,
      error: 'عذراً، هذا الحساب لا يملك صلاحية رفع أو حذف صور الأطباق.',
    };
  }

  return {
    ok: true,
    uid: payload.sub,
    email,
  };
}
