import type { Timestamp } from 'firebase/firestore';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type Municipality =
  | 'عنابة'
  | 'البوني'
  | 'الحجار'
  | 'سيدي عمار'
  | 'برحال'
  | 'وادي العنب'
  | 'الشرفة'
  | 'سرايدي'
  | 'عين الباردة'
  | 'شطايبي'
  | 'العلمة'
  | 'التريعات';

export interface Dish {
  id: string;
  name: string;
  price: number;
  category: string;
  imageUrl: string;
  sortOrder: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DailyMenuItemSnapshot {
  name: string;
  price: number;
  category: string;
  imageUrl: string;
  available: boolean;
}

export interface DailyMenu {
  dateKey: string;
  published: boolean;
  dishIds: string[];
  items: Record<string, DailyMenuItemSnapshot>;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CartItem {
  dishId: string;
  name: string;
  price: number;
  category: string;
  imageUrl: string;
  quantity: number;
}

export interface OrderItem {
  dishId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  trackingKey: string;
  menuDate: string;
  customerName: string;
  phone: string;
  municipality: Municipality;
  address: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'cash_on_delivery';
  status: OrderStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderTrackingItemSummary {
  name: string;
  quantity: number;
  lineTotal: number;
}

export interface OrderTrackingDoc {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  municipality: Municipality;
  itemCount: number;
  itemsSummary: OrderTrackingItemSummary[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'cash_on_delivery';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
