import { useEffect, useMemo, useState } from 'react';
import { useCart } from '../context/CartContext';
import { subscribeTodayMenu } from '../services/restaurantApi';
import type { DailyMenu, DailyMenuItemSnapshot } from '../types';
import { getAlgiersDateKey } from '../utils/algiersTime';

export interface AvailableDishView extends DailyMenuItemSnapshot {
  id: string;
}

export function useTodayMenu() {
  const [dateKey, setDateKey] = useState<string>(() => getAlgiersDateKey());
  const [menu, setMenu] = useState<DailyMenu | null>(null);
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

  const availableDishes: AvailableDishView[] = useMemo(() => {
    if (!menu || !menu.published || !menu.items) return [];
    const orderedIds = Array.isArray(menu.dishIds)
      ? menu.dishIds
      : Object.keys(menu.items);

    const result: AvailableDishView[] = [];
    for (const id of orderedIds) {
      const snap = menu.items[id];
      if (snap && snap.available) {
        result.push({ id, ...snap });
      }
    }
    return result;
  }, [menu]);

  return {
    dateKey,
    menu,
    isPublished: Boolean(menu?.published),
    availableDishes,
    loading,
    error,
  };
}
