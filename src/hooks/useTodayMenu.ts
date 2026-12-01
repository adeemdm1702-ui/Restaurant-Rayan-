import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_SANDWICH_IMAGE_URL } from '../constants/restaurant';
import { useCart } from '../context/CartContext';
import {
  subscribeSandwichSettings,
  subscribeTodayMenu,
} from '../services/restaurantApi';
import type { DailyMenu, DailyMenuItemSnapshot } from '../types';
import { getAlgiersDateKey } from '../utils/algiersTime';
import {
  resolveDishImageUrl,
  sortDishesWithImagesFirst,
} from '../utils/dishImageMatcher';

export interface AvailableDishView extends DailyMenuItemSnapshot {
  id: string;
}

export function useTodayMenu() {
  const [dateKey, setDateKey] = useState<string>(() => getAlgiersDateKey());
  const [menu, setMenu] = useState<DailyMenu | null>(null);
  const [sandwichImageUrl, setSandwichImageUrl] = useState<string>(
    DEFAULT_SANDWICH_IMAGE_URL
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { syncWithTodayMenu } = useCart();

  // Keep Algiers dateKey fresh if the tab stays open across midnight in Algeria
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getAlgiersDateKey();
      setDateKey((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeTodayMenu(
      dateKey,
      (data) => {
        setMenu(data);
        setLoading(false);
        syncWithTodayMenu(data);
      },
      (err) => {
        console.error('Failed to load today menu:', err);
        setError('تعذر تحميل قائمة اليوم حالياً. يرجى المحاولة بعد قليل.');
        setLoading(false);
      }
    );
    return unsub;
  }, [dateKey, syncWithTodayMenu]);

  useEffect(() => {
    const unsub = subscribeSandwichSettings(
      (settings) => setSandwichImageUrl(settings.imageUrl || DEFAULT_SANDWICH_IMAGE_URL),
      () => setSandwichImageUrl(DEFAULT_SANDWICH_IMAGE_URL)
    );
    return unsub;
  }, []);

  const availableDishes: AvailableDishView[] = useMemo(() => {
    if (!menu || !menu.published || !menu.items) return [];
    const orderedIds = Array.isArray(menu.dishIds)
      ? menu.dishIds
      : Object.keys(menu.items);

    const result: AvailableDishView[] = [];
    for (const id of orderedIds) {
      const snap = menu.items[id];
      if (snap && snap.available) {
        result.push({
          id,
          ...snap,
          imageUrl: resolveDishImageUrl(snap),
        });
      }
    }
    return sortDishesWithImagesFirst(result);
  }, [menu]);

  return {
    dateKey,
    menu,
    isPublished: Boolean(menu?.published),
    availableDishes,
    sandwichImageUrl,
    loading,
    error,
  };
}
