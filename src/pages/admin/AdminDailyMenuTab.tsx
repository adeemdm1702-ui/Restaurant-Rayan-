import {
  Archive,
  Check,
  EyeOff,
  Globe,
  Search,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DISH_CATEGORIES } from '../../constants/restaurant';
import { saveDailyMenu } from '../../services/restaurantApi';
import type { DailyMenu, DailyMenuItemSnapshot, Dish } from '../../types';
import { formatDateKeyArabic, formatDzd } from '../../utils/algiersTime';

interface AdminDailyMenuTabProps {
  todayKey: string;
  todayMenu: DailyMenu | null;
  menuArchive: DailyMenu[];
  dishes: Dish[];
}

export function AdminDailyMenuTab({
  todayKey,
  todayMenu,
  menuArchive,
  dishes,
}: AdminDailyMenuTabProps) {
  const [selectedMap, setSelectedMap] = useState<
    Record<string, { available: boolean }>
  >({});
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [viewingArchiveDate, setViewingArchiveDate] = useState<string | null>(null);

  // Sync local selection state from today's Firestore doc ONLY (never carries over previous days!)
  useEffect(() => {
    if (!todayMenu || !todayMenu.items) {
      setSelectedMap({});
      return;
    }
    const next: Record<string, { available: boolean }> = {};
    for (const [dishId, snap] of Object.entries(todayMenu.items)) {
      next[dishId] = { available: Boolean(snap.available) };
    }
    setSelectedMap(next);
  }, [todayMenu]);

  const dishById = useMemo(() => {
    const map = new Map<string, Dish>();
    for (const d of dishes) map.set(d.id, d);
    return map;
  }, [dishes]);

  const pastMenus = useMemo(
    () => menuArchive.filter((m) => m.dateKey !== todayKey),
    [menuArchive, todayKey]
  );

  const selectedArchiveMenu = useMemo(
    () => pastMenus.find((m) => m.dateKey === viewingArchiveDate) ?? null,
    [pastMenus, viewingArchiveDate]
  );

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dishes.filter((d) => {
      const catOk = categoryFilter === 'الكل' || d.category === categoryFilter;
      const qOk =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [dishes, searchQuery, categoryFilter]);

  const toggleDishInTodayMenu = (dishId: string) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[dishId]) {
        delete next[dishId];
      } else {
        next[dishId] = { available: true };
      }
      return next;
    });
  };

  const toggleAvailability = (dishId: string) => {
    setSelectedMap((prev) => {
      if (!prev[dishId]) return prev;
      return {
        ...prev,
        [dishId]: { available: !prev[dishId].available },
      };
    });
  };

  const selectedCount = Object.keys(selectedMap).length;
  const availableCount = Object.values(selectedMap).filter((v) => v.available).length;

  const handlePersistMenu = async (published: boolean) => {
    setSaving(true);
    setFeedback(null);
    try {
      // Preserve clean dish order matching master library sortOrder
      const orderedIds = dishes
        .filter((d) => Boolean(selectedMap[d.id]))
        .map((d) => d.id);

      const items: Record<string, DailyMenuItemSnapshot> = {};
      for (const id of orderedIds) {
        const d = dishById.get(id);
        if (!d) continue;
        items[id] = {
          name: d.name,
          price: d.price,
          category: d.category,
          imageUrl: d.imageUrl || '',
          available: selectedMap[id].available,
        };
      }

      await saveDailyMenu({
        dateKey: todayKey,
        published,
        dishIds: orderedIds,
        items,
        existsAlready: Boolean(todayMenu),
      });

      setFeedback(
        published
          ? `تم نشر قائمة اليوم (${todayKey}) بنجاح — يظهر للزبائن الآن ${availableCount} طبقاً متوفراً.`
          : `تم حفظ التغييرات وإيقاف نشر قائمة اليوم مؤقتاً.`
      );
    } catch {
      setFeedback('تعذر حفظ قائمة اليوم. يرجى المحاولة مجدداً.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Publish Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#8E652A] font-medium">
            توقيت الجزائر (Africa/Algiers) · {formatDateKeyArabic(todayKey)}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#231417] mt-1">
            إدارة قائمة اليوم
          </h1>
          <p className="text-xs text-[#685658] mt-1">
            تبدأ قائمة كل يوم جديد فارغة تلقائياً. اختر الأطباق المتوفرة اليوم فقط
            ثم اضغط على «نشر قائمة اليوم».
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {todayMenu?.published && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handlePersistMenu(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#E5D9CC] bg-white text-[#685658] rounded-lg hover:bg-[#F3ECE4] transition-colors cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
              <span>إيقاف النشر</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || selectedCount === 0}
            onClick={() => void handlePersistMenu(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            <span>
              {saving
                ? 'جاري الحفظ...'
                : todayMenu?.published
                ? `حفظ وتحديث قائمة اليوم (${availableCount} متوفر)`
                : `نشر قائمة اليوم (${availableCount} متوفر)`}
            </span>
          </button>
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-[#231417]">
            الحالة الحالية:{' '}
            <span
              className={
                todayMenu?.published ? 'text-[#1F6340]' : 'text-[#8E652A]'
              }
            >
              {todayMenu?.published ? 'منشورة للزبائن' : 'غير منشورة بعد'}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#D8C7B4]">
            ·
          </span>
          <span className="text-[#685658] tabular-nums">
            الأطباق المختارة: <strong className="text-[#231417]">{selectedCount}</strong>
          </span>
          <span aria-hidden="true" className="text-[#D8C7B4]">
            ·
          </span>
          <span className="text-[#685658] tabular-nums">
            المتوفرة للطلب: <strong className="text-[#1F6340]">{availableCount}</strong>
          </span>
        </div>

        {selectedCount > 0 && (
          <button
            type="button"
            onClick={() => setSelectedMap({})}
            className="text-xs text-[#9B1C1C] hover:underline cursor-pointer"
          >
            إلغاء تحديد الكل
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-[#EDF7F1] border border-[#C0E2CE] text-xs font-medium text-[#1F6340]">
          {feedback}
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#685658] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في مكتبة الأطباق الدائمة..."
            className="w-full pr-10 pl-4 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg focus:outline-none focus:border-[#5C111D]"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['الكل', ...DISH_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#5C111D] text-white'
                  : 'bg-[#F3ECE4] text-[#4A3639] hover:bg-[#E8DDD0]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Dish Selection List */}
      {dishes.length === 0 ? (
        <div className="bg-white border border-[#E5D9CC] rounded-xl p-10 text-center text-sm text-[#685658]">
          مكتبة الأطباق الدائمة فارغة حالياً. انتقل إلى قسم «مكتبة الأطباق» لتحميل
          قائمة الـ 37 طبقاً الرسمية أو إضافة أطباق جديدة.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredDishes.map((dish) => {
            const entry = selectedMap[dish.id];
            const isSelected = Boolean(entry);
            const isAvailable = Boolean(entry?.available);

            return (
              <div
                key={dish.id}
                className={`p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                  isSelected
                    ? isAvailable
                      ? 'bg-[#FDFBF9] border-[#5C111D]'
                      : 'bg-[#FAF7F2] border-[#D8C7B4]'
                    : 'bg-white border-[#E5D9CC]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleDishInTodayMenu(dish.id)}
                  className="flex items-center gap-3 text-right flex-1 min-w-0 cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#5C111D] border-[#5C111D] text-white'
                        : 'border-[#CBBBA9] bg-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#231417] truncate">
                      {dish.name}
                    </p>
                    <p className="text-xs text-[#685658]">
                      <span>{dish.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-semibold text-[#5C111D] tabular-nums">
                        {formatDzd(dish.price)}
                      </span>
                    </p>
                  </div>
                </button>

                {isSelected && (
                  <button
                    type="button"
                    onClick={() => toggleAvailability(dish.id)}
                    title="تبديل حالة التوفر للزبائن"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer border transition-colors ${
                      isAvailable
                        ? 'bg-[#EDF7F1] text-[#1F6340] border-[#C0E2CE]'
                        : 'bg-[#FDF2F2] text-[#9B1C1C] border-[#F3C6C6]'
                    }`}
                  >
                    {isAvailable ? (
                      <>
                        <ToggleRight className="w-4 h-4" />
                        <span>متوفر</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-4 h-4" />
                        <span>غير متوفر</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Archive of Previous Daily Menus */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#F0E6DB] pb-3">
          <Archive className="w-5 h-5 text-[#8E652A]" />
          <h2 className="font-display text-2xl font-bold text-[#231417]">
            أرشيف القوائم السابقة
          </h2>
        </div>

        {pastMenus.length === 0 ? (
          <p className="text-xs text-[#685658]">
            سيتم حفظ القوائم اليومية السابقة تلقائياً هنا في الأرشيف مع بداية كل
            يوم جديد دون نقل أطباقها تلقائياً.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {pastMenus.map((m) => {
                const count = Object.keys(m.items ?? {}).length;
                const active = viewingArchiveDate === m.dateKey;
                return (
                  <button
                    key={m.dateKey}
                    type="button"
                    onClick={() =>
                      setViewingArchiveDate(active ? null : m.dateKey)
                    }
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#5C111D] text-white border-[#5C111D]'
                        : 'bg-[#FBF8F4] text-[#231417] border-[#E5D9CC] hover:bg-[#F3ECE4]'
                    }`}
                  >
                    {m.dateKey} ({count} طبق)
                  </button>
                );
              })}
            </div>

            {selectedArchiveMenu && (
              <div className="p-4 rounded-lg bg-[#FBF8F4] border border-[#E5D9CC] space-y-3">
                <p className="text-sm font-semibold text-[#231417]">
                  أرشيف قائمة يوم: {formatDateKeyArabic(selectedArchiveMenu.dateKey)}
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                  {Object.entries(selectedArchiveMenu.items ?? {}).map(
                    ([id, snap]) => (
                      <li
                        key={id}
                        className="px-3 py-2 bg-white border border-[#E5D9CC] rounded-lg flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-medium text-[#231417]">
                          {snap.name}
                        </span>
                        <span className="tabular-nums text-[#5C111D] shrink-0">
                          {formatDzd(snap.price)}
                        </span>
                      </li>
                    )
                  )}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
