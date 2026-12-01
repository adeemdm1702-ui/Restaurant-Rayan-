import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ANNABA_MUNICIPALITIES,
  DEFAULT_SANDWICH_IMAGE_URL,
  DELIVERY_FEE_DZD,
  MAX_ORDER_ITEMS,
  MAX_QTY_PER_ITEM,
  PERMANENT_DISHES_SEED,
  SANDWICH_OPTION_BY_ID,
} from '../constants/restaurant';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CartItem,
  DailyMenu,
  DailyMenuItemSnapshot,
  Dish,
  Municipality,
  Order,
  OrderItem,
  OrderPricingStatus,
  OrderStatus,
  OrderTrackingDoc,
  OrderTrackingItemSummary,
  SandwichSettings,
} from '../types';
import { getAlgiersDateKey } from '../utils/algiersTime';
import {
  computeTrackingKey,
  generateOrderNumber,
  generateSafeDocId,
  normalizePhone,
} from '../utils/trackingCrypto';

export function subscribeTodayMenu(
  dateKey: string,
  onData: (menu: DailyMenu | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `dailyMenus/${dateKey}`;
  return onSnapshot(
    doc(db, 'dailyMenus', dateKey),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as DailyMenu);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function subscribeSandwichSettings(
  onData: (settings: SandwichSettings) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'settings/sandwiches';
  return onSnapshot(
    doc(db, 'settings', 'sandwiches'),
    (snap) => {
      if (!snap.exists()) {
        onData({ imageUrl: DEFAULT_SANDWICH_IMAGE_URL });
        return;
      }
      const data = snap.data() as Partial<SandwichSettings>;
      onData({
        imageUrl:
          typeof data.imageUrl === 'string' && data.imageUrl.trim()
            ? data.imageUrl.trim()
            : DEFAULT_SANDWICH_IMAGE_URL,
        updatedAt: data.updatedAt ?? null,
      });
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        onData({ imageUrl: DEFAULT_SANDWICH_IMAGE_URL });
      }
    }
  );
}

const LOCAL_ASSET_IMAGE_REGEX = /^\/assets\/aistudio\/[a-zA-Z0-9_.-]+$/;

export async function saveSandwichImageUrl(imageUrl: string): Promise<void> {
  const cleanUrl = imageUrl.trim().slice(0, 2000);
  if (
    cleanUrl &&
    !isValidDishImageUrl(cleanUrl) &&
    !LOCAL_ASSET_IMAGE_REGEX.test(cleanUrl)
  ) {
    throw new Error('رابط صورة السندويتشات غير صالح.');
  }
  try {
    await setDoc(doc(db, 'settings', 'sandwiches'), {
      imageUrl: cleanUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/sandwiches');
  }
}

export function subscribeDishes(
  onData: (dishes: Dish[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'dishes';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as Dish);
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeDailyMenuArchive(
  onData: (menus: DailyMenu[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'dailyMenus';
  const q = query(collection(db, path), orderBy('dateKey', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as DailyMenu));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeOrders(
  onData: (orders: Order[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Order, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function seedPermanentDishes(existingIds: Set<string>): Promise<number> {
  const missing = PERMANENT_DISHES_SEED.filter((d) => !existingIds.has(d.id));
  if (missing.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const dish of missing) {
      const refDoc = doc(db, 'dishes', dish.id);
      batch.set(refDoc, {
        id: dish.id,
        name: dish.name,
        price: Math.round(dish.price),
        category: dish.category,
        imageUrl: '',
        sortOrder: dish.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'dishes');
  }
}

export async function createDish(input: {
  name: string;
  price: number;
  category: string;
  imageUrl?: string;
  sortOrder: number;
}): Promise<string> {
  const dishId = generateSafeDocId('dish');
  const cleanName = input.name.trim().slice(0, 120);
  const cleanCategory = input.category.trim().slice(0, 80);
  const cleanImageUrl = (input.imageUrl ?? '').trim().slice(0, 2000);
  const cleanPrice = Math.round(input.price);

  if (cleanName.length < 2) {
    throw new Error('يرجى إدخال اسم طبق صحيح (حرفان على الأقل).');
  }
  if (!Number.isInteger(cleanPrice) || cleanPrice < 50 || cleanPrice > 100000) {
    throw new Error('يرجى إدخال سعر صحيح بين 50 و 100,000 دج.');
  }
  if (cleanImageUrl && !isValidDishImageUrl(cleanImageUrl)) {
    throw new Error('يجب أن يكون رابط الصورة رابط https:// صالحاً.');
  }

  try {
    await setDoc(doc(db, 'dishes', dishId), {
      id: dishId,
      name: cleanName,
      price: cleanPrice,
      category: cleanCategory,
      imageUrl: cleanImageUrl,
      sortOrder: Math.max(0, Math.min(10000, Math.round(input.sortOrder))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return dishId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dishes/${dishId}`);
  }
}

async function syncDishInTodayMenuIfPresent(
  dishId: string,
  patch: Partial<Pick<DailyMenuItemSnapshot, 'name' | 'price' | 'category' | 'imageUrl'>>
): Promise<void> {
  try {
    const todayKey = getAlgiersDateKey();
    const menuRef = doc(db, 'dailyMenus', todayKey);
    const snap = await getDoc(menuRef);
    if (!snap.exists()) return;
    const menu = snap.data() as DailyMenu;
    const existingItem = menu.items?.[dishId];
    if (!existingItem) return;

    const updatedItems: Record<string, DailyMenuItemSnapshot> = {
      ...menu.items,
      [dishId]: {
        ...existingItem,
        ...patch,
      },
    };
    await updateDoc(menuRef, {
      items: updatedItems,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not sync updated dish into today menu snapshot:', err);
  }
}

const R2_IMAGE_PATH_REGEX = /^\/api\/images\/(dishes\/[a-zA-Z0-9_-]{1,128}\/[a-zA-Z0-9_.-]{1,128})$/;

export function isValidDishImageUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('https://')) return true;
  return R2_IMAGE_PATH_REGEX.test(url);
}

/**
 * Extracts the Cloudflare R2 object key if the given imageUrl belongs to our Worker R2 API.
 * Returns null for external/legacy URLs so old dish photos are never touched.
 */
export function extractR2ImageKey(imageUrl: string): string | null {
  const trimmed = imageUrl.trim();
  if (!trimmed) return null;

  const directMatch = trimmed.match(R2_IMAGE_PATH_REGEX);
  if (directMatch) return directMatch[1];

  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    try {
      const parsed = new URL(trimmed);
      const pathMatch = parsed.pathname.match(R2_IMAGE_PATH_REGEX);
      if (pathMatch) return pathMatch[1];
    } catch {
      return null;
    }
  }
  return null;
}

export async function updateDish(
  dishId: string,
  input: {
    name: string;
    price: number;
    category: string;
    imageUrl: string;
    sortOrder: number;
  }
): Promise<void> {
  const cleanName = input.name.trim().slice(0, 120);
  const cleanCategory = input.category.trim().slice(0, 80);
  const cleanImageUrl = input.imageUrl.trim().slice(0, 2000);
  const cleanPrice = Math.round(input.price);

  if (cleanName.length < 2) {
    throw new Error('يرجى إدخال اسم طبق صحيح.');
  }
  if (!Number.isInteger(cleanPrice) || cleanPrice < 50 || cleanPrice > 100000) {
    throw new Error('يرجى إدخال سعر صحيح بالدينار الجزائري.');
  }
  if (cleanImageUrl && !isValidDishImageUrl(cleanImageUrl)) {
    throw new Error('يجب أن يكون رابط الصورة رابط https:// صالحاً.');
  }

  try {
    await updateDoc(doc(db, 'dishes', dishId), {
      name: cleanName,
      price: cleanPrice,
      category: cleanCategory,
      imageUrl: cleanImageUrl,
      sortOrder: Math.max(0, Math.min(10000, Math.round(input.sortOrder))),
      updatedAt: serverTimestamp(),
    });
    await syncDishInTodayMenuIfPresent(dishId, {
      name: cleanName,
      price: cleanPrice,
      category: cleanCategory,
      imageUrl: cleanImageUrl,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dishes/${dishId}`);
  }
}

export async function updateDishImageUrl(
  dishId: string,
  imageUrl: string
): Promise<void> {
  const cleanImageUrl = imageUrl.trim().slice(0, 2000);
  if (cleanImageUrl && !isValidDishImageUrl(cleanImageUrl)) {
    throw new Error('يجب أن يكون رابط الصورة رابط https:// صالحاً.');
  }

  try {
    await updateDoc(doc(db, 'dishes', dishId), {
      imageUrl: cleanImageUrl,
      updatedAt: serverTimestamp(),
    });
    await syncDishInTodayMenuIfPresent(dishId, { imageUrl: cleanImageUrl });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dishes/${dishId}`);
  }
}

export async function deleteDish(dishId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'dishes', dishId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dishes/${dishId}`);
  }
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

async function compressImageFile(file: File): Promise<{ blob: Blob; filename: string }> {
  const fallbackExt =
    file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const fallback = { blob: file, filename: `dish.${fallbackExt}` };

  if (typeof createImageBitmap !== 'function') {
    return fallback;
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const maxWidth = 1200;
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return fallback;
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const encoded = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.86);
      } catch {
        resolve(null);
      }
    });

    if (
      encoded &&
      encoded.size > 0 &&
      ALLOWED_IMAGE_MIME_TYPES.has(encoded.type) &&
      (encoded.size <= file.size || file.size > MAX_UPLOAD_BYTES)
    ) {
      return { blob: encoded, filename: 'dish.webp' };
    }
    return fallback;
  } catch {
    return fallback;
  } finally {
    bitmap?.close();
  }
}

/**
 * Uploads a dish photo securely to Cloudflare R2 through the same-origin Worker API
 * (/api/images/upload), authenticated via the admin's Firebase ID Token.
 */
export async function uploadDishImage(
  dishId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('يجب تسجيل الدخول بحساب المدير قبل رفع صور الأطباق.');
  }

  if (!file.type || !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      'صيغة الصورة غير مدعومة. الصيغ المسموحة فقط هي JPG وPNG وWebP.'
    );
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error(
      'حجم ملف الصورة كبير جداً. يرجى اختيار صورة لا تتجاوز 5 ميغابايت.'
    );
  }

  let preparedBlob: Blob = file;
  let filename =
    file.type === 'image/png'
      ? 'dish.png'
      : file.type === 'image/webp'
      ? 'dish.webp'
      : 'dish.jpg';

  // Preserve 100% original quality & resolution when file is already <= 5MB
  if (file.size > MAX_UPLOAD_BYTES) {
    const compressed = await compressImageFile(file);
    preparedBlob = compressed.blob;
    filename = compressed.filename;
  }

  if (preparedBlob.size <= 0) {
    throw new Error('ملف الصورة فارغ أو تالف.');
  }
  if (preparedBlob.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميغابايت). يرجى اختيار صورة أصغر.'
    );
  }

  const idToken = await currentUser.getIdToken();
  const safeDishId = dishId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);

  const formData = new FormData();
  formData.append('dishId', safeDishId);
  formData.append('file', preparedBlob, filename);

  return await new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/images/upload', true);
    xhr.timeout = 30000;
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let parsed: { ok?: boolean; url?: string; error?: string } | null = null;
      try {
        parsed = JSON.parse(xhr.responseText) as {
          ok?: boolean;
          url?: string;
          error?: string;
        };
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed?.ok && parsed.url) {
        onProgress?.(100);
        resolve(parsed.url);
        return;
      }

      if (parsed?.error) {
        reject(new Error(parsed.error));
        return;
      }

      if (xhr.status === 401 || xhr.status === 403) {
        reject(
          new Error('تم رفض رفع الصورة: يرجى التأكد من تسجيل الدخول بحساب المدير الموثّق.')
        );
        return;
      }
      if (xhr.status === 404) {
        reject(
          new Error(
            'واجهة رفع الصور (/api/images/upload) غير مفعّلة في هذه البيئة. تأكد من نشر التحديث وربط R2 في Cloudflare Worker.'
          )
        );
        return;
      }
      if (xhr.status === 413) {
        reject(
          new Error('حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميغابايت).')
        );
        return;
      }
      if (xhr.status === 415) {
        reject(
          new Error('صيغة الصورة غير مدعومة. الصيغ المسموحة فقط هي JPG وPNG وWebP.')
        );
        return;
      }
      if (xhr.status === 503) {
        reject(
          new Error(
            'حاوية Cloudflare R2 غير مرتبطة بالـ Worker بعد. يرجى إتمام ربط DISH_IMAGES في لوحة Cloudflare.'
          )
        );
        return;
      }

      reject(new Error('تعذر رفع الصورة حالياً. يرجى المحاولة مجدداً.'));
    };

    xhr.onerror = () => {
      reject(
        new Error('تعذر الاتصال بخادم رفع الصور. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.')
      );
    };

    xhr.ontimeout = () => {
      reject(
        new Error('انتهت مهلة رفع الصورة. يرجى المحاولة بصورة أصغر أو التحقق من الاتصال.')
      );
    };

    xhr.send(formData);
  });
}

/**
 * Explicitly deletes an R2-hosted dish image via the admin-authenticated Worker API.
 * Ignores legacy/external URLs so existing non-R2 links are never affected.
 */
export async function deleteDishImageFromR2(imageUrl: string): Promise<boolean> {
  const key = extractR2ImageKey(imageUrl);
  if (!key) return false;

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('يجب تسجيل الدخول بحساب المدير لحذف الصور من التخزين.');
  }

  const idToken = await currentUser.getIdToken();
  const res = await fetch(`/api/images/${key}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (!res.ok) {
    let errText = 'تعذر حذف الصورة من التخزين السحابي حالياً.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) errText = data.error;
    } catch {
      // keep default message
    }
    throw new Error(errText);
  }
  return true;
}

export async function saveDailyMenu(params: {
  dateKey: string;
  published: boolean;
  dishIds: string[];
  items: Record<string, DailyMenuItemSnapshot>;
  existsAlready: boolean;
}): Promise<void> {
  const path = `dailyMenus/${params.dateKey}`;
  const cleanDishIds = params.dishIds.slice(0, 100);
  const cleanItems: Record<string, DailyMenuItemSnapshot> = {};

  for (const id of cleanDishIds) {
    const snap = params.items[id];
    if (snap) {
      cleanItems[id] = {
        name: snap.name.trim().slice(0, 120),
        price: Math.round(snap.price),
        category: snap.category.trim().slice(0, 80),
        imageUrl: (snap.imageUrl ?? '').trim().slice(0, 2000),
        available: Boolean(snap.available),
      };
    }
  }

  try {
    const refDoc = doc(db, 'dailyMenus', params.dateKey);
    if (params.existsAlready) {
      await updateDoc(refDoc, {
        published: params.published,
        dishIds: cleanDishIds,
        items: cleanItems,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        dateKey: params.dateKey,
        published: params.published,
        dishIds: cleanDishIds,
        items: cleanItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      params.existsAlready ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export interface CreateOrderInput {
  customerName: string;
  phone: string;
  municipality: Municipality;
  address: string;
  notes: string;
  cartItems: CartItem[];
}

export interface CreatedOrderResult {
  orderId: string;
  orderNumber: string;
  trackingKey: string;
  subtotal: number | null;
  deliveryFee: number;
  total: number | null;
  pricingStatus: OrderPricingStatus;
}

/**
 * Fetches today's live published daily menu from Firestore for regular dishes,
 * validates allowlisted sandwich options (with pricePending: true and no default/zero price),
 * and atomically writes both `orders/{orderId}` and zero-PII `orderTracking/{trackingKey}`
 * in a single batch enforced by Firestore Rules.
 */
export async function createSecureOrder(
  input: CreateOrderInput
): Promise<CreatedOrderResult> {
  const todayKey = getAlgiersDateKey();
  const cleanName = input.customerName.trim().slice(0, 120);
  const cleanPhone = normalizePhone(input.phone.trim());
  const cleanAddress = input.address.trim().slice(0, 300);
  const cleanNotes = input.notes.trim().slice(0, 500);

  if (cleanName.length < 2) {
    throw new Error('يرجى إدخال الاسم الكامل بشكل صحيح.');
  }
  if (cleanPhone.length < 8 || cleanPhone.length > 20) {
    throw new Error('يرجى إدخال رقم هاتف جزائري صحيح.');
  }
  if (!ANNABA_MUNICIPALITIES.includes(input.municipality)) {
    throw new Error('يرجى اختيار بلدية توصيل صالحة داخل ولاية عنابة.');
  }
  if (cleanAddress.length < 4) {
    throw new Error('يرجى إدخال العنوان بالتفصيل.');
  }
  if (input.cartItems.length === 0) {
    throw new Error('سلة المشتريات فارغة.');
  }
  if (input.cartItems.length > MAX_ORDER_ITEMS) {
    throw new Error(`الحد الأقصى للطلب الواحد هو ${MAX_ORDER_ITEMS} طبقاً مختلفاً.`);
  }

  const hasRegularDishes = input.cartItems.some(
    (item) => !SANDWICH_OPTION_BY_ID[item.dishId]
  );

  let liveMenu: DailyMenu | null = null;
  if (hasRegularDishes) {
    const menuSnap = await getDocFromServer(doc(db, 'dailyMenus', todayKey));
    if (!menuSnap.exists()) {
      throw new Error('عذراً، لم يتم نشر قائمة اليوم بعد. يرجى المحاولة لاحقاً.');
    }
    liveMenu = menuSnap.data() as DailyMenu;
    if (!liveMenu.published) {
      throw new Error('عذراً، استقبال الطلبات متوقف حالياً حتى نشر قائمة اليوم.');
    }
  }

  const verifiedItems: OrderItem[] = [];
  let fixedSubtotal = 0;
  let itemCount = 0;
  let hasPendingPrice = false;

  for (const cartItem of input.cartItems) {
    const qty = Math.max(1, Math.min(MAX_QTY_PER_ITEM, Math.round(cartItem.quantity)));
    const sandwichOption = SANDWICH_OPTION_BY_ID[cartItem.dishId];

    if (sandwichOption) {
      hasPendingPrice = true;
      verifiedItems.push({
        dishId: sandwichOption.id,
        name: sandwichOption.name,
        unitPrice: null,
        quantity: qty,
        lineTotal: null,
        isSandwich: true,
        sandwichType: sandwichOption.type,
        pricePending: true,
      });
      itemCount += qty;
      continue;
    }

    const authoritative = liveMenu?.items?.[cartItem.dishId];
    if (!authoritative || !authoritative.available) {
      throw new Error(
        `عذراً، طبق "${cartItem.name}" لم يعد متوفراً في قائمة اليوم. يرجى تحديث السلة.`
      );
    }
    const unitPrice = Math.round(authoritative.price);
    const lineTotal = unitPrice * qty;
    verifiedItems.push({
      dishId: cartItem.dishId,
      name: authoritative.name,
      unitPrice,
      quantity: qty,
      lineTotal,
    });
    fixedSubtotal += lineTotal;
    itemCount += qty;
  }

  const deliveryFee = DELIVERY_FEE_DZD;
  const pricingStatus: OrderPricingStatus = hasPendingPrice ? 'pending_price' : 'priced';
  const subtotal: number | null = hasPendingPrice
    ? fixedSubtotal > 0
      ? fixedSubtotal
      : null
    : fixedSubtotal;
  const total: number | null = hasPendingPrice ? null : fixedSubtotal + deliveryFee;

  const orderId = generateSafeDocId('ord');
  const orderNumber = generateOrderNumber(todayKey);
  const trackingKey = await computeTrackingKey(orderNumber, cleanPhone);

  const nowTs = serverTimestamp();

  const orderDocPayload = {
    orderNumber,
    trackingKey,
    menuDate: todayKey,
    customerName: cleanName,
    phone: cleanPhone,
    municipality: input.municipality,
    address: cleanAddress,
    notes: cleanNotes,
    items: verifiedItems,
    subtotal,
    deliveryFee,
    total,
    pricingStatus,
    paymentMethod: 'cash_on_delivery' as const,
    status: 'pending' as const,
    createdAt: nowTs,
    updatedAt: nowTs,
  };

  const itemsSummary: OrderTrackingItemSummary[] = verifiedItems.map((it) =>
    it.isSandwich && it.sandwichType
      ? {
          name: it.name,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
          isSandwich: true,
          sandwichType: it.sandwichType,
          pricePending: Boolean(it.pricePending),
        }
      : {
          name: it.name,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        }
  );

  const trackingDocPayload = {
    orderId,
    orderNumber,
    status: 'pending' as const,
    municipality: input.municipality,
    itemCount,
    itemsSummary,
    subtotal,
    deliveryFee,
    total,
    pricingStatus,
    paymentMethod: 'cash_on_delivery' as const,
    createdAt: nowTs,
    updatedAt: nowTs,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderDocPayload);
    batch.set(doc(db, 'orderTracking', trackingKey), trackingDocPayload);
    await batch.commit();

    return {
      orderId,
      orderNumber,
      trackingKey,
      subtotal,
      deliveryFee,
      total,
      pricingStatus,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function lookupOrderTracking(
  orderNumber: string,
  phone: string
): Promise<OrderTrackingDoc | null> {
  const cleanOrder = orderNumber.trim().toUpperCase();
  const cleanPhone = normalizePhone(phone.trim());
  if (!/^RYN-\d{6}-\d{4}$/.test(cleanOrder) || cleanPhone.length < 8) {
    return null;
  }

  const trackingKey = await computeTrackingKey(cleanOrder, cleanPhone);
  const path = `orderTracking/${trackingKey}`;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', trackingKey));
    if (!snap.exists()) return null;
    return snap.data() as OrderTrackingDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateOrderStatus(
  order: Pick<Order, 'id' | 'trackingKey'>,
  newStatus: OrderStatus
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const nowTs = serverTimestamp();
    batch.update(doc(db, 'orders', order.id), {
      status: newStatus,
      updatedAt: nowTs,
    });
    batch.update(doc(db, 'orderTracking', order.trackingKey), {
      status: newStatus,
      updatedAt: nowTs,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Updates sandwich unit prices on an existing order, recalculates item totals,
 * subtotal, and final total (+ deliveryFee), marks pricingStatus as 'priced',
 * and optionally confirms the order atomically across both `orders` and `orderTracking`.
 */
export async function updateOrderSandwichPrices(
  order: Order,
  sandwichUnitPricesByIndex: Record<number, number>,
  confirmOrder: boolean
): Promise<{
  subtotal: number | null;
  total: number | null;
  pricingStatus: OrderPricingStatus;
  status: OrderStatus;
}> {
  const updatedItems: OrderItem[] = order.items.map((item, idx) => {
    if (!item.isSandwich) {
      return {
        dishId: item.dishId,
        name: item.name,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      };
    }

    const rawInput = sandwichUnitPricesByIndex[idx];
    const resolvedUnitPrice =
      typeof rawInput === 'number' && Number.isFinite(rawInput)
        ? Math.round(rawInput)
        : item.unitPrice;

    if (
      resolvedUnitPrice === null ||
      !Number.isInteger(resolvedUnitPrice) ||
      resolvedUnitPrice < 50 ||
      resolvedUnitPrice > 100000
    ) {
      throw new Error(
        `يرجى إدخال سعر صحيح (بين 50 و 100,000 دج) لصنف "${item.name}".`
      );
    }

    return {
      dishId: item.dishId,
      name: item.name,
      unitPrice: resolvedUnitPrice,
      quantity: item.quantity,
      lineTotal: resolvedUnitPrice * item.quantity,
      isSandwich: true,
      sandwichType: item.sandwichType,
      pricePending: false,
    };
  });

  const anyStillPending = updatedItems.some((it) => it.pricePending === true);
  const computedSub = updatedItems.reduce((sum, it) => sum + (it.lineTotal ?? 0), 0);
  const pricingStatus: OrderPricingStatus = anyStillPending ? 'pending_price' : 'priced';
  const subtotal: number | null = anyStillPending
    ? computedSub > 0
      ? computedSub
      : null
    : computedSub;
  const total: number | null = anyStillPending ? null : computedSub + order.deliveryFee;
  const nextStatus: OrderStatus = confirmOrder ? 'confirmed' : order.status;

  const updatedSummary: OrderTrackingItemSummary[] = updatedItems.map((it) =>
    it.isSandwich && it.sandwichType
      ? {
          name: it.name,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
          isSandwich: true,
          sandwichType: it.sandwichType,
          pricePending: Boolean(it.pricePending),
        }
      : {
          name: it.name,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        }
  );

  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const nowTs = serverTimestamp();

    batch.update(doc(db, 'orders', order.id), {
      items: updatedItems,
      subtotal,
      total,
      pricingStatus,
      status: nextStatus,
      updatedAt: nowTs,
    });

    batch.update(doc(db, 'orderTracking', order.trackingKey), {
      itemsSummary: updatedSummary,
      subtotal,
      total,
      pricingStatus,
      status: nextStatus,
      updatedAt: nowTs,
    });

    await batch.commit();
    return { subtotal, total, pricingStatus, status: nextStatus };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
