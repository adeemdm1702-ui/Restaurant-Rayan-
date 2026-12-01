import { Search, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DishCard } from '../components/DishCard';
import { SandwichCard } from '../components/SandwichCard';
import {
  DISH_CATEGORIES,
  RESTAURANT_ASSETS,
  SANDWICH_CATEGORY,
  SANDWICH_OPTIONS,
} from '../constants/restaurant';
import { useCart } from '../context/CartContext';
import { useTodayMenu } from '../hooks/useTodayMenu';
import { formatDateKeyArabic, formatDzd } from '../utils/algiersTime';
import { hasDishImage } from '../utils/dishImageMatcher';

export function MenuPage() {
  const { dateKey, availableDishes, sandwichImageUrl, loading, error } =
    useTodayMenu();
  const { itemCount, subtotal, hasPendingPriceItems, openDrawer } = useCart();
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [searchQuery, setSearchQuery] = useState('');

  // List Sandwiches + categories that actually have available dishes today
  const activeCategories = useMemo(() => {
    const present = new Set(availableDishes.map((d) => d.category));
    const ordered = DISH_CATEGORIES.filter((c) => present.has(c));
    const extras = Array.from(present).filter(
      (c) => !(DISH_CATEGORIES as readonly string[]).includes(c)
    );
    return ['الكل', SANDWICH_CATEGORY, ...ordered, ...extras];
  }, [availableDishes]);

  const sandwichMatchesSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    if (
      SANDWICH_CATEGORY.includes(q) ||
      'سندويتش'.includes(q) ||
      'ساندويتش'.includes(q) ||
      'سندويتشات'.includes(q)
    ) {
      return true;
    }
    return SANDWICH_OPTIONS.some(
      (opt) => opt.type.includes(q) || opt.name.includes(q)
    );
  }, [searchQuery]);

  const showSandwichCard =
    (selectedCategory === 'الكل' || selectedCategory === SANDWICH_CATEGORY) &&
    sandwichMatchesSearch;

  const filteredDishes = useMemo(() => {
    if (selectedCategory === SANDWICH_CATEGORY) return [];
    const q = searchQuery.trim().toLowerCase();
    return availableDishes.filter((dish) => {
      const matchesCat =
        selectedCategory === 'الكل' || dish.category === selectedCategory;
      const matchesSearch =
        !q ||
        dish.name.toLowerCase().includes(q) ||
        dish.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [availableDishes, selectedCategory, searchQuery]);

  // Split dishes with images first, then dishes without images
  const picturedFilteredDishes = useMemo(
    () => filteredDishes.filter((d) => hasDishImage(d.imageUrl)),
    [filteredDishes]
  );

  const unpicturedFilteredDishes = useMemo(
    () => filteredDishes.filter((d) => !hasDishImage(d.imageUrl)),
    [filteredDishes]
  );

  // Group unpictured dishes by category when viewing "الكل" and no search filter is active
  const unpicturedCategoryGroups = useMemo(() => {
    if (selectedCategory !== 'الكل' || searchQuery.trim()) {
      return unpicturedFilteredDishes.length > 0
        ? [{ category: selectedCategory, items: unpicturedFilteredDishes }]
        : [];
    }
    const groups: { category: string; items: typeof unpicturedFilteredDishes }[] = [];
    for (const cat of activeCategories) {
      if (cat === 'الكل' || cat === SANDWICH_CATEGORY) continue;
      const items = unpicturedFilteredDishes.filter((d) => d.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  }, [activeCategories, unpicturedFilteredDishes, selectedCategory, searchQuery]);

  const hasAnyVisibleResult = showSandwichCard || filteredDishes.length > 0;

  return (
    <div className="bg-[#FBF8F4] min-h-[75vh] pb-20">
      {/* Page Header */}
      <section className="border-b border-[#E5D9CC] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#8E652A]">
                توقيت الجزائر · {formatDateKeyArabic(dateKey)}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#231417]">
                قائمة طعام اليوم
              </h1>
              <p className="text-sm text-[#685658] max-w-xl">
                نعرض لكم الأطباق المتوفرة اليوم فقط، محضّرة طازجة في مطبخ مطعم ريان.
              </p>
            </div>

            <div className="w-full md:w-72 relative">
              <Search className="w-4 h-4 text-[#685658] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن طبق أو سندويتش..."
                className="w-full pr-10 pl-4 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] placeholder:text-[#8F7D7F] focus:outline-none focus:border-[#5C111D]"
              />
            </div>
          </div>

          {/* Interactive Category Filter Bar */}
          {activeCategories.length > 2 && (
            <div
              role="tablist"
              aria-label="تصنيفات الأطباق"
              className="mt-7 flex items-center gap-2 overflow-x-auto pb-1"
            >
              {activeCategories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#5C111D] text-white'
                        : 'bg-[#F3ECE4] text-[#4A3639] hover:bg-[#E8DDD0]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Menu Content */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10">
        {error && (
          <div className="mb-6 p-4 bg-[#FDF2F2] border border-[#F3C6C6] rounded-lg text-sm text-[#9B1C1C]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-[#E5D9CC] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#F3ECE4]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-[#EFE6DC] rounded" />
                  <div className="h-5 w-40 bg-[#EFE6DC] rounded" />
                  <div className="h-9 w-full bg-[#F3ECE4] rounded mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : !hasAnyVisibleResult ? (
          <div className="bg-white border border-[#E5D9CC] rounded-xl p-10 text-center max-w-lg mx-auto">
            <UtensilsCrossed className="w-8 h-8 text-[#B48642] mx-auto mb-3" />
            <h2 className="font-display text-2xl font-bold text-[#231417] mb-2">
              لا توجد أطباق مطابقة للبحث
            </h2>
            <p className="text-sm text-[#685658] mb-5">
              جرّب تغيير كلمة البحث أو اختيار تصنيف آخر.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('الكل');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-sm font-medium bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] transition-colors cursor-pointer"
            >
              إظهار جميع أطباق اليوم
            </button>
          </div>
        ) : (
          <div className="space-y-12">
            {/* 1. Pictured Dishes Always Appear First */}
            {picturedFilteredDishes.length > 0 && (
              <div className="space-y-5">
                <div className="flex items-baseline justify-between border-b border-[#E5D9CC] pb-2.5">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#5C111D]">
                    {selectedCategory === 'الكل' && !searchQuery.trim()
                      ? 'أطباق اليوم بالصور'
                      : selectedCategory === 'الكل'
                      ? 'نتائج البحث'
                      : selectedCategory}
                  </h2>
                  <span className="text-xs text-[#685658] tabular-nums">
                    {picturedFilteredDishes.length} طبق متوفر
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {picturedFilteredDishes.map((dish) => (
                    <DishCard key={dish.id} dish={dish} />
                  ))}
                  {showSandwichCard && selectedCategory === 'الكل' && (
                    <SandwichCard imageUrl={sandwichImageUrl} />
                  )}
                </div>
              </div>
            )}

            {/* 2. Sandwiches Section (when not already combined above) */}
            {showSandwichCard &&
              (picturedFilteredDishes.length === 0 ||
                selectedCategory === SANDWICH_CATEGORY) && (
                <div className="space-y-5">
                  <div className="flex items-baseline justify-between border-b border-[#E5D9CC] pb-2.5">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#5C111D]">
                      {SANDWICH_CATEGORY}
                    </h2>
                    <span className="text-xs text-[#685658] tabular-nums">
                      5 أنواع متوفرة
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    <SandwichCard imageUrl={sandwichImageUrl} />
                  </div>
                </div>
              )}

            {/* 3. Notice if today's regular menu has not been published yet */}
            {availableDishes.length === 0 &&
              selectedCategory !== SANDWICH_CATEGORY &&
              !searchQuery.trim() && (
                <div className="bg-white border border-[#E5D9CC] rounded-xl p-10 text-center max-w-xl mx-auto">
                  <img
                    src={RESTAURANT_ASSETS.logo}
                    alt="مطعم ريان"
                    className="w-16 h-16 rounded-full object-cover mx-auto mb-4 border border-[#DFC394]"
                  />
                  <h2 className="font-display text-2xl font-bold text-[#231417] mb-2">
                    أطباق قائمة اليوم قيد النشر
                  </h2>
                  <p className="text-sm text-[#685658] leading-relaxed">
                    لم يتم نشر أطباق قائمة اليوم بعد، ويمكنكم حالياً طلب
                    السندويتشات أعلاه أو العودة بعد قليل للاطلاع على بقية أطباق
                    اليوم.
                  </p>
                </div>
              )}

            {/* 4. Dishes Without Images Appear After Pictured Dishes */}
            {unpicturedCategoryGroups.map((group) => (
              <div key={group.category} className="space-y-5">
                <div className="flex items-baseline justify-between border-b border-[#E5D9CC] pb-2.5">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#5C111D]">
                    {group.category === 'الكل' ? 'نتائج البحث' : group.category}
                  </h2>
                  <span className="text-xs text-[#685658] tabular-nums">
                    {group.items.length} طبق متوفر
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {group.items.map((dish) => (
                    <DishCard key={dish.id} dish={dish} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Compact Mobile Cart Summary Bar (Only visible when items > 0, well under 15% mobile viewport cap) */}
      {itemCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 sm:hidden z-30">
          <button
            type="button"
            onClick={openDrawer}
            className="w-full py-3 px-4 bg-[#5C111D] text-white rounded-xl shadow-lg flex items-center justify-between text-sm font-semibold cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>عرض السلة ({itemCount})</span>
            </span>
            <span className="tabular-nums text-[#F4D9A6]">
              {hasPendingPriceItems
                ? subtotal > 0
                  ? `${formatDzd(subtotal)} + السندويتشات`
                  : 'السعر بعد التأكيد'
                : formatDzd(subtotal)}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
