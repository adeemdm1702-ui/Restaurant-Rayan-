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
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  ANNABA_MUNICIPALITIES,
  DELIVERY_FEE_DZD,
  MAX_ORDER_ITEMS,
  MAX_QTY_PER_ITEM,
  PERMANENT_DISHES_SEED,
} from '../constants/restaurant';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import type {
  CartItem,
  DailyMenu,
  DailyMenuItemSnapshot,
  Dish,
  Municipality,
  Order,
  OrderItem,
  OrderStatus,
  OrderTrackingDoc,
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
  if (cleanImageUrl && !cleanImageUrl.startsWith('https://')) {
    throw new Error('يجب أن يبدأ رابط الصورة بـ https://');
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
  if (cleanImageUrl && !cleanImageUrl.startsWith('https://')) {
    throw new Error('يجب أن يبدأ رابط الصورة بـ https://');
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

async function compressImageFile(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 1200;
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const targetW = Math.max(1, Math.round(bitmap.width * scale));
  const targetH = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  return await new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (blob) => {
        resolve(blob ?? file);
      },
      'image/webp',
      0.86
    );
  });
}

export async function uploadDishImage(dishId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً. الحد الأقصى قبل الضغط هو 10 ميغابايت.');
  }

  const compressed = await compressImageFile(file);
  const ext = compressed.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `dishes/${dishId}/${Date.now()}.${ext}`;
  const storageRef = ref(storage, filePath);

  await uploadBytes(storageRef, compressed, {
    contentType: compressed.type || 'image/jpeg',
    cacheControl: 'public, max-age=31536000',
  });
  return await getDownloadURL(storageRef);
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
  subtotal: number;
  deliveryFee: number;
  total: number;
}

/**
 * Fetches today's live published daily menu from Firestore, recalculates every price
 * from the authoritative server snapshot, and atomically writes both `orders/{orderId}`
 * and zero-PII `orderTracking/{trackingKey}` in a single batch enforced by Firestore Rules.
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

  // Fetch authoritative live menu directly from Firestore server
  const menuSnap = await getDocFromServer(doc(db, 'dailyMenus', todayKey));
  if (!menuSnap.exists()) {
    throw new Error('عذراً، لم يتم نشر قائمة اليوم بعد. يرجى المحاولة لاحقاً.');
  }
  const liveMenu = menuSnap.data() as DailyMenu;
  if (!liveMenu.published) {
    throw new Error('عذراً، استقبال الطلبات متوقف حالياً حتى نشر قائمة اليوم.');
  }

  const verifiedItems: OrderItem[] = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const cartItem of input.cartItems) {
    const authoritative = liveMenu.items?.[cartItem.dishId];
    if (!authoritative || !authoritative.available) {
      throw new Error(
        `عذراً، طبق "${cartItem.name}" لم يعد متوفراً في قائمة اليوم. يرجى تحديث السلة.`
      );
    }
    const qty = Math.max(1, Math.min(MAX_QTY_PER_ITEM, Math.round(cartItem.quantity)));
    const unitPrice = Math.round(authoritative.price);
    const lineTotal = unitPrice * qty;
    verifiedItems.push({
      dishId: cartItem.dishId,
      name: authoritative.name,
      unitPrice,
      quantity: qty,
      lineTotal,
    });
    subtotal += lineTotal;
    itemCount += qty;
  }

  const deliveryFee = DELIVERY_FEE_DZD;
  const total = subtotal + deliveryFee;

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
    paymentMethod: 'cash_on_delivery' as const,
    status: 'pending' as const,
    createdAt: nowTs,
    updatedAt: nowTs,
  };

  const trackingDocPayload = {
    orderId,
    orderNumber,
    status: 'pending' as const,
    municipality: input.municipality,
    itemCount,
    itemsSummary: verifiedItems.map((it) => ({
      name: it.name,
      quantity: it.quantity,
      lineTotal: it.lineTotal,
    })),
    subtotal,
    deliveryFee,
    total,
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
