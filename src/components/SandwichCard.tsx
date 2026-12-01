import { Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_SANDWICH_IMAGE_URL,
  MAX_QTY_PER_ITEM,
  SANDWICH_CATEGORY,
  SANDWICH_OPTIONS,
  SANDWICH_PRICE_NOTICE,
  type SandwichOption,
} from '../constants/restaurant';
import { useCart } from '../context/CartContext';
import { DishImageFrame } from './DishImageFrame';

interface SandwichCardProps {
  imageUrl?: string;
}

export function SandwichCard({ imageUrl }: SandwichCardProps) {
  const { items, addItem } = useCart();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<SandwichOption>(
    SANDWICH_OPTIONS[0]
  );
  const [quantity, setQuantity] = useState(1);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const resolvedImageUrl =
    imageUrl && imageUrl.trim() ? imageUrl.trim() : DEFAULT_SANDWICH_IMAGE_URL;

  const sandwichItemsInCart = items.filter((it) => it.isSandwich);
  const totalSandwichesInCart = sandwichItemsInCart.reduce(
    (sum, it) => sum + it.quantity,
    0
  );

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const handleOpenModal = () => {
    setAddedBanner(null);
    setQuantity(1);
    setModalOpen(true);
  };

  const handleAddToCart = () => {
    addItem(
      {
        dishId: selectedOption.id,
        name: selectedOption.name,
        price: null,
        category: SANDWICH_CATEGORY,
        imageUrl: resolvedImageUrl,
        isSandwich: true,
        sandwichType: selectedOption.type,
      },
      quantity
    );
    setAddedBanner(
      `تمت إضافة ${quantity} × ${selectedOption.name} إلى السلة بنجاح.`
    );
    setQuantity(1);
  };

  return (
    <>
      <article className="group bg-white border border-[#E5D9CC] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:border-[#C9B396] hover:shadow-md">
        <button
          type="button"
          onClick={handleOpenModal}
          className="text-right cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5C111D]"
          aria-label="اضغط لاختيار نوع السندويتش"
        >
          <DishImageFrame
            imageUrl={resolvedImageUrl}
            dishName="سندويتشات مطعم ريان"
            category={SANDWICH_CATEGORY}
          />
        </button>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#8E652A]">
                {SANDWICH_CATEGORY}
              </p>
              {totalSandwichesInCart > 0 && (
                <span className="text-[11px] font-semibold text-[#5C111D] bg-[#F9EDEF] border border-[#E4C2C7] px-2 py-0.5 rounded tabular-nums">
                  في السلة: {totalSandwichesInCart}
                </span>
              )}
            </div>
            <h3 className="text-lg font-semibold text-[#231417] leading-snug">
              سندويتشات متنوعة
            </h3>
            <p className="text-xs text-[#685658] leading-relaxed">
              سكالوب · كبدة · ماريني · مرقاز · فريت أوملات
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#F0E6DB]">
            <p className="text-xs leading-relaxed text-[#8E652A] bg-[#FAF3E6] border border-[#E6CFA6] rounded-lg px-3 py-2">
              {SANDWICH_PRICE_NOTICE}
            </p>

            <button
              type="button"
              onClick={handleOpenModal}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#5C111D] text-white hover:bg-[#420A13] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>اختر نوع السندويتش والكمية</span>
            </button>
          </div>
        </div>
      </article>

      {/* Sandwich Type & Quantity Selection Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#231417]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="اختيار نوع السندويتش"
        >
          <div
            className="fixed inset-0"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative z-10 bg-white border border-[#E5D9CC] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E5D9CC] flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <p className="text-xs font-medium text-[#8E652A]">
                  {SANDWICH_CATEGORY}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#231417]">
                  اختر نوع السندويتش
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#685658] hover:bg-[#F3ECE4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Single Shared Sandwich Photo */}
              <div className="rounded-lg overflow-hidden border border-[#E5D9CC]">
                <DishImageFrame
                  imageUrl={resolvedImageUrl}
                  dishName="سندويتشات مطعم ريان"
                  category={SANDWICH_CATEGORY}
                  aspectClass="aspect-[16/9]"
                />
              </div>

              {/* Required Price Notice (No default or zero price) */}
              <div className="p-3.5 rounded-lg bg-[#FAF3E6] border border-[#E6CFA6] text-xs leading-relaxed text-[#7A541F] font-medium">
                {SANDWICH_PRICE_NOTICE}
              </div>

              {/* 5 Sandwich Types Selection */}
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[#231417]">
                  النوع المطلوب:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SANDWICH_OPTIONS.map((opt) => {
                    const active = selectedOption.id === opt.id;
                    const inCartQty =
                      items.find((it) => it.dishId === opt.id)?.quantity ?? 0;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedOption(opt);
                          setAddedBanner(null);
                        }}
                        className={`flex items-center justify-between gap-2 px-4 py-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer text-right ${
                          active
                            ? 'bg-[#5C111D] text-white border-[#5C111D]'
                            : 'bg-[#FBF8F4] text-[#231417] border-[#E5D9CC] hover:border-[#B48642]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              active
                                ? 'border-white bg-white/15'
                                : 'border-[#C9B396]'
                            }`}
                          >
                            {active && <Check className="w-3 h-3 text-white" />}
                          </span>
                          <span>{opt.type}</span>
                        </span>
                        {inCartQty > 0 && (
                          <span
                            className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-[#F3ECE4] text-[#5C111D]'
                            }`}
                          >
                            {inCartQty} في السلة
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity Selector */}
              <div className="flex items-center justify-between pt-3 border-t border-[#F0E6DB]">
                <div>
                  <p className="text-sm font-semibold text-[#231417]">الكمية</p>
                  <p className="text-xs text-[#685658]">
                    {selectedOption.name}
                  </p>
                </div>
                <div className="inline-flex items-center border border-[#E5D9CC] rounded-lg bg-[#FBF8F4]">
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(MAX_QTY_PER_ITEM, q + 1))
                    }
                    aria-label="زيادة الكمية"
                    className="w-10 h-10 flex items-center justify-center text-[#231417] hover:bg-[#F3ECE4] transition-colors cursor-pointer rounded-r-lg"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center text-base font-bold tabular-nums text-[#231417]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="تقليل الكمية"
                    className="w-10 h-10 flex items-center justify-center text-[#231417] hover:bg-[#F3ECE4] transition-colors cursor-pointer rounded-l-lg"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {addedBanner && (
                <div className="p-3 rounded-lg bg-[#EDF7F1] border border-[#C0E2CE] text-xs font-medium text-[#1F6340]">
                  {addedBanner}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="w-full sm:flex-1 py-3 px-5 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] transition-colors cursor-pointer"
                >
                  أضف إلى السلة ({selectedOption.type})
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto px-5 py-3 border border-[#E5D9CC] text-sm font-medium text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
