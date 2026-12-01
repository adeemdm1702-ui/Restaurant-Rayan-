import { verifyAdminFirebaseToken } from './firebaseAuth';
import type { WorkerEnv } from './types';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_MULTIPART_BYTES = MAX_IMAGE_BYTES + 256 * 1024;
const DISH_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const OBJECT_KEY_REGEX = /^dishes\/[a-zA-Z0-9_-]{1,128}\/[a-zA-Z0-9_.-]{1,128}$/;

interface DetectedImageFormat {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function isTrustedSameOrigin(request: Request, requestUrl: URL): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  return origin === requestUrl.origin;
}

/**
 * Verifies real binary magic bytes for JPG, PNG, and WebP so untrusted MIME headers
 * or spoofed extensions can never upload non-image payloads into R2.
 */
function detectImageFormat(bytes: Uint8Array): DetectedImageFormat | null {
  if (bytes.byteLength < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { contentType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { contentType: 'image/png', ext: 'png' };
  }

  // WebP: "RIFF" at 0..3 and "WEBP" at 8..11
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { contentType: 'image/webp', ext: 'webp' };
  }

  return null;
}

function randomHex(byteLength = 8): string {
  const arr = new Uint8Array(byteLength);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function extractValidatedObjectKey(pathname: string): string | null {
  const prefix = '/api/images/';
  if (!pathname.startsWith(prefix)) return null;
  let decoded = '';
  try {
    decoded = decodeURIComponent(pathname.slice(prefix.length));
  } catch {
    return null;
  }
  if (!decoded || decoded.includes('..') || decoded.includes('\\')) {
    return null;
  }
  if (!OBJECT_KEY_REGEX.test(decoded)) {
    return null;
  }
  return decoded;
}

async function handleImageGet(
  request: Request,
  env: WorkerEnv,
  pathname: string
): Promise<Response> {
  if (!env.DISH_IMAGES) {
    return jsonResponse(
      { ok: false, error: 'حاوية تخزين الصور R2 غير مرتبطة بالخادم بعد.' },
      503
    );
  }

  const key = extractValidatedObjectKey(pathname);
  if (!key) {
    return jsonResponse({ ok: false, error: 'مسار الصورة غير صالح.' }, 400);
  }

  if (request.method === 'HEAD') {
    const headObj = await env.DISH_IMAGES.head(key);
    if (!headObj) {
      return new Response(null, { status: 404 });
    }
    const headers = new Headers();
    headObj.writeHttpMetadata(headers);
    headers.set('ETag', headObj.httpEtag);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(null, { status: 200, headers });
  }

  const object = await env.DISH_IMAGES.get(key);
  if (!object) {
    return jsonResponse({ ok: false, error: 'الصورة غير موجودة.' }, 404);
  }

  const ifNoneMatch = request.headers.get('If-None-Match');
  if (ifNoneMatch && ifNoneMatch === object.httpEtag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: object.httpEtag,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  const allowedServingTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const storedType = object.httpMetadata?.contentType || '';
  const safeContentType = allowedServingTypes.has(storedType)
    ? storedType
    : 'application/octet-stream';

  const headers = new Headers();
  headers.set('Content-Type', safeContentType);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox");

  return new Response(object.body, { status: 200, headers });
}

async function handleImageUpload(
  request: Request,
  env: WorkerEnv,
  requestUrl: URL
): Promise<Response> {
  if (!isTrustedSameOrigin(request, requestUrl)) {
    return jsonResponse({ ok: false, error: 'مصدر الطلب غير مسموح به.' }, 403);
  }

  const authResult = await verifyAdminFirebaseToken(request, env);
  if (!authResult.ok) {
    return jsonResponse({ ok: false, error: authResult.error }, authResult.status);
  }

  if (!env.DISH_IMAGES) {
    return jsonResponse(
      {
        ok: false,
        error:
          'لم يتم ربط Cloudflare R2 (DISH_IMAGES) بالـ Worker بعد. يرجى إتمام ربط R2 من لوحة Cloudflare ثم المحاولة مجدداً.',
      },
      503
    );
  }

  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BYTES) {
      return jsonResponse(
        { ok: false, error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميغابايت).' },
        413
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse(
      { ok: false, error: 'بيانات الرفع غير صالحة. يرجى إرسال ملف صورة صحيح.' },
      400
    );
  }

  const dishIdRaw = formData.get('dishId');
  const dishId = typeof dishIdRaw === 'string' ? dishIdRaw.trim() : '';
  if (!DISH_ID_REGEX.test(dishId)) {
    return jsonResponse({ ok: false, error: 'معرف الطبق غير صالح.' }, 400);
  }

  const fileEntry = formData.get('file');
  if (!fileEntry || typeof fileEntry === 'string') {
    return jsonResponse({ ok: false, error: 'لم يتم إرفاق أي ملف صورة.' }, 400);
  }

  const fileBlob = fileEntry as Blob;
  if (fileBlob.size <= 0) {
    return jsonResponse({ ok: false, error: 'ملف الصورة فارغ.' }, 400);
  }
  if (fileBlob.size > MAX_IMAGE_BYTES) {
    return jsonResponse(
      { ok: false, error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميغابايت).' },
      413
    );
  }

  const bytes = new Uint8Array(await fileBlob.arrayBuffer());
  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    return jsonResponse(
      { ok: false, error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميغابايت).' },
      413
    );
  }

  const detected = detectImageFormat(bytes);
  if (!detected) {
    return jsonResponse(
      {
        ok: false,
        error: 'صيغة الملف غير مدعومة. الصيغ المسموحة فقط هي JPG وPNG وWebP.',
      },
      415
    );
  }

  const objectKey = `dishes/${dishId}/${Date.now()}_${randomHex(8)}.${detected.ext}`;

  await env.DISH_IMAGES.put(objectKey, bytes, {
    httpMetadata: {
      contentType: detected.contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      dishId,
      uploadedBy: authResult.email,
      uploadedAt: new Date().toISOString(),
    },
  });

  const configuredBase = (env.PUBLIC_IMAGE_BASE_URL || '').trim().replace(/\/+$/, '');
  const baseUrl = configuredBase || requestUrl.origin;
  const imageUrl = `${baseUrl}/api/images/${objectKey}`;

  return jsonResponse(
    {
      ok: true,
      key: objectKey,
      url: imageUrl,
      contentType: detected.contentType,
      size: bytes.byteLength,
    },
    201
  );
}

async function handleImageDelete(
  request: Request,
  env: WorkerEnv,
  requestUrl: URL
): Promise<Response> {
  if (!isTrustedSameOrigin(request, requestUrl)) {
    return jsonResponse({ ok: false, error: 'مصدر الطلب غير مسموح به.' }, 403);
  }

  const authResult = await verifyAdminFirebaseToken(request, env);
  if (!authResult.ok) {
    return jsonResponse({ ok: false, error: authResult.error }, authResult.status);
  }

  if (!env.DISH_IMAGES) {
    return jsonResponse(
      { ok: false, error: 'حاوية تخزين الصور R2 غير مرتبطة بالخادم بعد.' },
      503
    );
  }

  const key = extractValidatedObjectKey(requestUrl.pathname);
  if (!key) {
    return jsonResponse({ ok: false, error: 'معرف الصورة المطلوب حذفها غير صالح.' }, 400);
  }

  await env.DISH_IMAGES.delete(key);
  return jsonResponse({ ok: true, deletedKey: key }, 200);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (url.pathname === '/api/images/upload' && request.method === 'POST') {
        return handleImageUpload(request, env, url);
      }

      if (url.pathname.startsWith('/api/images/')) {
        if (request.method === 'GET' || request.method === 'HEAD') {
          return handleImageGet(request, env, url.pathname);
        }
        if (request.method === 'DELETE') {
          return handleImageDelete(request, env, url);
        }
        return jsonResponse({ ok: false, error: 'طريقة الطلب غير مسموحة.' }, 405);
      }

      return jsonResponse({ ok: false, error: 'المسار غير موجود.' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
