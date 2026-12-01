import type { Municipality, OrderStatus, SandwichType } from '../types';

export const RESTAURANT_ASSETS = {
  logo: '/assets/aistudio/1795797706269_603fdd00_603fdd00.jpg',
  storefront: '/assets/aistudio/1795797830695_ba2dce86_ba2dce86.jpg',
  deliveryShowcase: '/assets/aistudio/1795797805618_021edcca_021edcca.jpg',
} as const;

export const RESTAURANT_INFO = {
  nameAr: 'مطعم ريان',
  nameLat: 'Restaurant Rayen',
  taglineFr: 'BON GOÛT, TOUJOURS AVEC VOUS',
  taglineAr: 'المذاق الأصيل، دائماً معكم',
  address: 'سيدي إبراهيم، ولاية عنابة، الجزائر',
  phonePrimary: '0699.39.42.17',
  phonePrimaryTel: '+213699394217',
  phoneSecondary: '0779.67.30.40',
  phoneSecondaryTel: '+213779673040',
  whatsappUrl: 'https://wa.me/213779673040',
  facebookHandle: 'restaurant rayen',
  instagramHandle: 'restaurant_rayen',
  tiktokHandle: 'restaurant rayen',
  hours: 'يومياً من 11:00 صباحاً حتى 23:00 مساءً',
} as const;

export const ADMIN_EMAIL = 'adeemdm1702@gmail.com';
export const DELIVERY_FEE_DZD = 300;
export const MAX_ORDER_ITEMS = 15;
export const MAX_QTY_PER_ITEM = 20;

export const ANNABA_MUNICIPALITIES: readonly Municipality[] = [
  'عنابة',
  'البوني',
  'الحجار',
  'سيدي عمار',
  'برحال',
  'وادي العنب',
  'الشرفة',
  'سرايدي',
  'عين الباردة',
  'شطايبي',
  'العلمة',
  'التريعات',
] as const;

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; textClass: string; bgClass: string; borderClass: string }
> = {
  pending: {
    label: 'في انتظار المعالجة',
    description: 'تم استلام طلبك بنجاح وهو في انتظار مراجعة وتأكيد فريق المطعم.',
    textClass: 'text-[#8E652A]',
    bgClass: 'bg-[#FAF3E6]',
    borderClass: 'border-[#E6CFA6]',
  },
  confirmed: {
    label: 'تم التأكيد',
    description: 'تم تأكيد طلبك ويجري حالياً تحضير أطباقك طازجة في مطبخ مطعم ريان.',
    textClass: 'text-[#5C111D]',
    bgClass: 'bg-[#F9EDEF]',
    borderClass: 'border-[#E4C2C7]',
  },
  shipped: {
    label: 'تم الشحن',
    description: 'طلبك الآن مع عامل التوصيل وفي طريقه إلى عنوانك.',
    textClass: 'text-[#1E4E79]',
    bgClass: 'bg-[#EEF5FB]',
    borderClass: 'border-[#C5DCEF]',
  },
  delivered: {
    label: 'تم التسليم',
    description: 'تم تسليم الطلب بنجاح. شهية طيبة ونسعد دائماً بخدمتكم.',
    textClass: 'text-[#1F6340]',
    bgClass: 'bg-[#EDF7F1]',
    borderClass: 'border-[#C0E2CE]',
  },
  cancelled: {
    label: 'ملغي',
    description: 'تم إلغاء هذا الطلب. للاستفسار يرجى التواصل مع إدارة المطعم.',
    textClass: 'text-[#9B1C1C]',
    bgClass: 'bg-[#FDF2F2]',
    borderClass: 'border-[#F3C6C6]',
  },
};

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
];

export const DISH_CATEGORIES = [
  'الشوربات',
  'الضولمة والمحاشي',
  'الشخشوخة والمقرطفة والفطير',
  'التليتلي والكسكسي',
  'الطواجن والأطباق التقليدية',
  'الغراتان والخضر',
] as const;

export interface PermanentDishSeed {
  id: string;
  name: string;
  price: number;
  category: string;
  sortOrder: number;
}

export const PERMANENT_DISHES_SEED: readonly PermanentDishSeed[] = [
  { id: 'dish_01', name: 'شربة', price: 450, category: 'الشوربات', sortOrder: 1 },
  { id: 'dish_02', name: 'سوب ليغيم', price: 400, category: 'الشوربات', sortOrder: 2 },
  { id: 'dish_03', name: 'ضولمة لحم', price: 800, category: 'الضولمة والمحاشي', sortOrder: 3 },
  { id: 'dish_04', name: 'ضولمة سكالوب', price: 600, category: 'الضولمة والمحاشي', sortOrder: 4 },
  { id: 'dish_05', name: 'فلفل محشي لحم', price: 800, category: 'الضولمة والمحاشي', sortOrder: 5 },
  { id: 'dish_06', name: 'فلفل محشي سكالوب', price: 600, category: 'الضولمة والمحاشي', sortOrder: 6 },
  { id: 'dish_07', name: 'شخشوخة لحم', price: 1300, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 7 },
  { id: 'dish_08', name: 'شخشوخة دجاج', price: 700, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 8 },
  { id: 'dish_09', name: 'شخشوخ كويس محمر', price: 900, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 9 },
  { id: 'dish_10', name: 'مقرطفة دجاج', price: 700, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 10 },
  { id: 'dish_11', name: 'مقرطفة لحم', price: 900, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 11 },
  { id: 'dish_12', name: 'مقرطفة دجاج محمر', price: 900, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 12 },
  { id: 'dish_13', name: 'تليتلي دجاج', price: 600, category: 'التليتلي والكسكسي', sortOrder: 13 },
  { id: 'dish_14', name: 'تليتلي دجاج محمر', price: 800, category: 'التليتلي والكسكسي', sortOrder: 14 },
  { id: 'dish_15', name: 'تليتلي لحم', price: 900, category: 'التليتلي والكسكسي', sortOrder: 15 },
  { id: 'dish_16', name: 'ضولمة سلق', price: 900, category: 'الضولمة والمحاشي', sortOrder: 16 },
  { id: 'dish_17', name: 'طاجين الحوت', price: 800, category: 'الطواجن والأطباق التقليدية', sortOrder: 17 },
  { id: 'dish_18', name: 'ملوخية لحم', price: 700, category: 'الطواجن والأطباق التقليدية', sortOrder: 18 },
  { id: 'dish_19', name: 'ملوخية دجاج', price: 500, category: 'الطواجن والأطباق التقليدية', sortOrder: 19 },
  { id: 'dish_20', name: 'شطيطحة لحم', price: 1100, category: 'الطواجن والأطباق التقليدية', sortOrder: 20 },
  { id: 'dish_21', name: 'طاجين جبن بولي', price: 700, category: 'الطواجن والأطباق التقليدية', sortOrder: 21 },
  { id: 'dish_22', name: 'طاجين جبن فيوند', price: 900, category: 'الطواجن والأطباق التقليدية', sortOrder: 22 },
  { id: 'dish_23', name: 'رولي بولي', price: 700, category: 'الطواجن والأطباق التقليدية', sortOrder: 23 },
  { id: 'dish_24', name: 'رولي فيوند', price: 900, category: 'الطواجن والأطباق التقليدية', sortOrder: 24 },
  { id: 'dish_25', name: 'كمونية دجاج', price: 700, category: 'الطواجن والأطباق التقليدية', sortOrder: 25 },
  { id: 'dish_26', name: 'كسكسي دجاج', price: 600, category: 'التليتلي والكسكسي', sortOrder: 26 },
  { id: 'dish_27', name: 'كسكسي دجاج محمر', price: 800, category: 'التليتلي والكسكسي', sortOrder: 27 },
  { id: 'dish_28', name: 'كسكسي لحم', price: 1100, category: 'التليتلي والكسكسي', sortOrder: 28 },
  { id: 'dish_29', name: 'فطير دجاج', price: 700, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 29 },
  { id: 'dish_30', name: 'فطير دجاج محمر', price: 900, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 30 },
  { id: 'dish_31', name: 'فطير لحم', price: 1300, category: 'الشخشوخة والمقرطفة والفطير', sortOrder: 31 },
  { id: 'dish_32', name: 'غراطا دجاج', price: 600, category: 'الغراتان والخضر', sortOrder: 32 },
  { id: 'dish_33', name: 'غراطا بيضنجان', price: 700, category: 'الغراتان والخضر', sortOrder: 33 },
  { id: 'dish_34', name: 'غراطا سلغ', price: 700, category: 'الغراتان والخضر', sortOrder: 34 },
  { id: 'dish_35', name: 'لوبيا خضرة دجاج', price: 700, category: 'الغراتان والخضر', sortOrder: 35 },
  { id: 'dish_36', name: 'لوبيا خضرة لحم', price: 900, category: 'الغراتان والخضر', sortOrder: 36 },
  { id: 'dish_37', name: 'غناوية لحم', price: 900, category: 'الغراتان والخضر', sortOrder: 37 },
] as const;

export const SANDWICH_CATEGORY = 'السندويتشات';
export const DEFAULT_SANDWICH_IMAGE_URL = '/assets/aistudio/_________3a51ad54.jpg';
export const SANDWICH_PRICE_NOTICE =
  'السعر يحدد من طرف المطعم بعد استلام الطلب، وسيتم الاتصال بك لتأكيد السعر والطلب.';

export interface SandwichOption {
  id: string;
  type: SandwichType;
  name: string;
}

export const SANDWICH_OPTIONS: readonly SandwichOption[] = [
  { id: 'sandwich_escalope', type: 'سكالوب', name: 'سندويتش - سكالوب' },
  { id: 'sandwich_kebda', type: 'كبدة', name: 'سندويتش - كبدة' },
  { id: 'sandwich_marine', type: 'ماريني', name: 'سندويتش - ماريني' },
  { id: 'sandwich_merguez', type: 'مرقاز', name: 'سندويتش - مرقاز' },
  { id: 'sandwich_frite_omelette', type: 'فريت أوملات', name: 'سندويتش - فريت أوملات' },
] as const;

export const SANDWICH_OPTION_BY_ID: Record<string, SandwichOption> = Object.fromEntries(
  SANDWICH_OPTIONS.map((opt) => [opt.id, opt])
);
