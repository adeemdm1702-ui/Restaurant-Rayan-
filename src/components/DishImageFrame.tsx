import { UtensilsCrossed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RESTAURANT_ASSETS } from '../constants/restaurant';

interface DishImageFrameProps {
  imageUrl?: string;
  dishName: string;
  category?: string;
  aspectClass?: string;
}

/**
 * Displays the real uploaded photo of a dish when available.
 * When no photo has been uploaded yet by the admin, renders an intentional
 * Restaurant Rayen signature frame (never AI-generated food photography).
 */
export function DishImageFrame({
  imageUrl,
  dishName,
  category,
  aspectClass = 'aspect-[4/3]',
}: DishImageFrameProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const isAllowedUrl = Boolean(
    imageUrl &&
      (imageUrl.startsWith('https://') ||
        imageUrl.startsWith('/api/images/dishes/'))
  );
  const showRealPhoto = isAllowedUrl && !failed;

  if (showRealPhoto) {
    return (
      <div className={`relative w-full ${aspectClass} overflow-hidden bg-[#F3ECE4]`}>
        <img
          src={imageUrl}
          alt={dishName}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden bg-gradient-to-br from-[#F9F3EC] via-[#F4EAE0] to-[#EFE2D4] flex flex-col items-center justify-center p-5 text-center select-none`}
    >
      <div
        className="absolute inset-3 border border-[#C9A66B]/35 rounded-md pointer-events-none"
        aria-hidden="true"
      />
      <div className="relative flex flex-col items-center gap-2.5">
        <div className="w-12 h-12 rounded-full bg-white/85 border border-[#DFC394] flex items-center justify-center overflow-hidden">
          <img
            src={RESTAURANT_ASSETS.logo}
            alt="مطعم ريان"
            className="w-full h-full object-cover opacity-90"
          />
        </div>
        <div className="space-y-1">
          {category && (
            <p className="text-[11px] font-medium text-[#8E652A]">{category}</p>
          )}
          <p className="font-display text-lg font-bold text-[#5C111D] leading-snug line-clamp-1">
            {dishName}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[#685658]/80">
          <UtensilsCrossed className="w-3 h-3 text-[#B48642]" />
          <span>تحضير يومي طازج</span>
        </div>
      </div>
    </div>
  );
}
