import type { Dish } from '../types';

const ARABIC_DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL_REGEX = /\u0640/g;

const SANDWICH_NORMALIZED_FILENAMES = new Set([
  'سندويتش',
  'سندويتشات',
  'سوندويتش',
  'سوندويتشات',
  'ساندويتش',
  'ساندويتشات',
  'سندوتش',
  'سندوتشات',
  'ساندوتش',
  'ساندوتشات',
  'السندويتش',
  'السندويتشات',
  'السوندويتش',
  'السوندويتشات',
  'sandwich',
  'sandwiches',
]);

/**
 * Exact normalized filename-to-dish matches from the original uploaded assets
 * (zero guessing — only 100% exact filename matches with dishes in the database).
 */
export const EXACT_UPLOADED_DISH_IMAGES: Readonly<Record<string, string>> = {
  'رولي بولي': '/assets/aistudio/__________99b96540.jpg',
  'شطيطحه لحم': '/assets/aistudio/___________204f6297.jpg',
};

/**
 * Strips path & extension and normalizes spaces, underscores, hyphens, and minor
 * Arabic spelling variations (أ/إ/آ -> ا, ة -> ه, ى -> ي, diacritics/tatweel)
 * for strict exact filename-to-dish matching without any guessing.
 */
export function normalizeArabicDishName(raw: string): string {
  const baseName = raw.split(/[\\/]/).pop() ?? '';
  const withoutExt = baseName.replace(/\.[^.]+$/, '');

  return withoutExt
    .normalize('NFKC')
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(TATWEEL_REGEX, '')
    .replace(/[_\-./\\,،()[\]{}]+/g, ' ')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function hasDishImage(imageUrl?: string | null): boolean {
  return typeof imageUrl === 'string' && imageUrl.trim().length > 0;
}

/**
 * Resolves the dish image URL: prefers the admin-configured Firestore imageUrl,
 * falling back only to an exact normalized filename match from uploaded assets.
 */
export function resolveDishImageUrl(dish: {
  name: string;
  imageUrl?: string | null;
}): string {
  if (hasDishImage(dish.imageUrl)) {
    return (dish.imageUrl as string).trim();
  }
  const key = normalizeArabicDishName(dish.name);
  return EXACT_UPLOADED_DISH_IMAGES[key] ?? '';
}

/**
 * Stable sort placing dishes that have a matched/configured image first,
 * followed by dishes without images, preserving relative order within each group.
 */
export function sortDishesWithImagesFirst<T extends { imageUrl?: string | null }>(
  items: readonly T[]
): T[] {
  const withImage: T[] = [];
  const withoutImage: T[] = [];
  for (const item of items) {
    if (hasDishImage(item.imageUrl)) {
      withImage.push(item);
    } else {
      withoutImage.push(item);
    }
  }
  return [...withImage, ...withoutImage];
}

export interface MatchedDishFile {
  file: File;
  dish: Dish;
  normalizedName: string;
}

export interface MatchedSandwichFile {
  file: File;
  normalizedName: string;
}

export interface UnmatchedDishFile {
  file: File;
  normalizedName: string;
  reason: string;
}

export interface DishFileMatchResult {
  matchedDishes: MatchedDishFile[];
  matchedSandwichFile: MatchedSandwichFile | null;
  unmatchedFiles: UnmatchedDishFile[];
}

/**
 * Strictly matches uploaded image files to dishes by exact normalized filename.
 * Never guesses, never analyzes image content, and never matches partial/similar names.
 */
export function matchDishImageFiles(
  files: readonly File[],
  dishes: readonly Dish[]
): DishFileMatchResult {
  const dishesByNormalizedName = new Map<string, Dish[]>();
  for (const dish of dishes) {
    const key = normalizeArabicDishName(dish.name);
    if (!key) continue;
    const list = dishesByNormalizedName.get(key) ?? [];
    list.push(dish);
    dishesByNormalizedName.set(key, list);
  }

  const matchedDishes: MatchedDishFile[] = [];
  const unmatchedFiles: UnmatchedDishFile[] = [];
  const matchedDishIds = new Set<string>();
  let matchedSandwichFile: MatchedSandwichFile | null = null;

  for (const file of files) {
    const normalizedName = normalizeArabicDishName(file.name);
    if (!normalizedName) {
      unmatchedFiles.push({
        file,
        normalizedName,
        reason: 'اسم الملف لا يحتوي على اسم طبق واضح',
      });
      continue;
    }

    if (SANDWICH_NORMALIZED_FILENAMES.has(normalizedName)) {
      if (!matchedSandwichFile) {
        matchedSandwichFile = { file, normalizedName };
      } else {
        unmatchedFiles.push({
          file,
          normalizedName,
          reason: 'تم تحديد صورة سندويتش واحدة بالفعل',
        });
      }
      continue;
    }

    const candidates = dishesByNormalizedName.get(normalizedName);
    if (!candidates || candidates.length === 0) {
      unmatchedFiles.push({
        file,
        normalizedName,
        reason: 'لا يوجد طبق مطابق تماماً لهذا الاسم في القائمة (تم التجاهل دون تخمين)',
      });
      continue;
    }

    if (candidates.length > 1) {
      unmatchedFiles.push({
        file,
        normalizedName,
        reason: 'يوجد أكثر من طبق بنفس الاسم المطبع — يرجى الربط يدوياً',
      });
      continue;
    }

    const dish = candidates[0];
    if (matchedDishIds.has(dish.id)) {
      unmatchedFiles.push({
        file,
        normalizedName,
        reason: `يوجد ملف صورة آخر مطابق بالفعل لطبق "${dish.name}"`,
      });
      continue;
    }

    matchedDishIds.add(dish.id);
    matchedDishes.push({ file, dish, normalizedName });
  }

  return {
    matchedDishes,
    matchedSandwichFile,
    unmatchedFiles,
  };
}
