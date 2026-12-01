import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import type { AvailableDishView } from '../hooks/useTodayMenu';
import { formatDzd } from '../utils/algiersTime';
import { DishImageFrame } from './DishImageFrame';

interface DishCardProps {
  dish: AvailableDishView;
}

export function DishCard({ dish }: DishCardProps) {
  const { items, addItem, incrementItem, decrementItem } = useCart();
  const inCart = items.find((i) => i.dishId === dish.id);

  const handleAdd = () => {
    addItem({
      dishId: dish.id,
      name: dish.name,
      price: dish.price,
      category: dish.category,
      imageUrl: dish.imageUrl,
    });
  };

  return (
    <article className="group bg-white border border-[#E5D9CC] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <DishImageFrame
        imageUrl={dish.imageUrl}
        dishName={dish.name}
        category={dish.category}
      />

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8E652A] font-medium">{dish.category}</p>
          <h3 className="text-base font-semibold text-[#231417] leading-snug">
            {dish.name}
          </h3>
        </div>

        <div className="pt-3 border-t border-[#F0E6DB] flex items-center justify-between gap-3">
          <span className="text-base font-bold text-[#5C111D] tabular-nums whitespace-nowrap">
            {formatDzd(dish.price)}
          </span>

          {inCart ? (
            <div className="inline-flex items-center border border-[#5C111D]/30 rounded-lg bg-[#FBF8F4]">
              <button
                type="button"
                onClick={() => incrementItem(dish.id)}
                aria-label={`زيادة كمية ${dish.name}`}
                className="w-9 h-9 flex items-center justify-center text-[#5C111D] hover:bg-[#5C111D] hover:text-white transition-colors rounded-r-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <span className="w-8 text-center text-sm font-bold tabular-nums text-[#231417]">
                {inCart.quantity}
              </span>
              <button
                type="button"
                onClick={() => decrementItem(dish.id)}
                aria-label={`تقليل كمية ${dish.name}`}
                className="w-9 h-9 flex items-center justify-center text-[#5C111D] hover:bg-[#5C111D] hover:text-white transition-colors rounded-l-lg cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>أضف إلى السلة</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
