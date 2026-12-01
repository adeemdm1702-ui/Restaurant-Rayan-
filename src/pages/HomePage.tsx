import { ArrowLeft, Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DishCard } from '../components/DishCard';
import { SandwichCard } from '../components/SandwichCard';
import { RESTAURANT_ASSETS, RESTAURANT_INFO } from '../constants/restaurant';
import { useTodayMenu } from '../hooks/useTodayMenu';
import { formatDateKeyArabic } from '../utils/algiersTime';

export function HomePage() {
  const { dateKey, availableDishes, sandwichImageUrl, loading } = useTodayMenu();
  const featuredDishes = availableDishes.slice(0, 5);

  return (
    <div className="bg-[#FBF8F4]">
      {/* Section 1: Hero Welcome Section with Official Logo & Authentic Storefront Photo */}
      <section className="border-b border-[#E5D9CC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Editorial Welcome Column */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex items-center gap-3 text-xs font-medium text-[#8E652A]">
                <span>{RESTAURANT_INFO.address}</span>
                <span aria-hidden="true">·</span>
                <span>أطباق جزائرية تقليدية</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold text-[#231417] leading-[1.2] [text-wrap:balance]">
                أصالة المطبخ العنابي،{' '}
                <span className="text-[#5C111D]">محضّرة يومياً بعناية</span>
              </h1>

              <p className="text-base text-[#5C4A4C] leading-relaxed max-w-xl">
                في مطعم ريان بسيدي إبراهيم، نختار لكم يومياً أشهى الأطباق الجزائرية
                التقليدية — من الشخشوخة والتليتلي والكسكسي إلى الطواجن والمحاشي —
                تُطهى طازجة صباح كل يوم بمكونات مختارة وبالمذاق الأصيل الذي يجمع
                العائلة.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/menu"
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] transition-colors whitespace-nowrap"
                >
                  <span>عرض قائمة الطعام</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <Link
                  to="/track"
                  className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#D8C7B4] bg-white text-[#231417] text-sm font-medium rounded-lg hover:bg-[#F3ECE4] transition-colors whitespace-nowrap"
                >
                  <span>تتبع طلبك</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-[#E5D9CC] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#685658]">
                <span>قائمة متجددة كل يوم</span>
                <span aria-hidden="true">·</span>
                <span>مكونات طازجة يومياً</span>
                <span aria-hidden="true">·</span>
                <span>الدفع نقداً عند الاستلام</span>
              </div>
            </div>

            {/* Real Storefront Photo Showcase */}
            <div className="lg:col-span-6 relative">
              <div className="relative h-full min-h-[340px] sm:min-h-[420px] rounded-xl overflow-hidden border border-[#E5D9CC] bg-[#231417]">
                <img
                  src={RESTAURANT_ASSETS.storefront}
                  alt="واجهة مطعم ريان الحقيقية في سيدي إبراهيم، عنابة"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#231417]/75 via-[#231417]/15 to-transparent" />
                <div className="absolute bottom-5 right-5 left-5 flex items-end justify-between gap-4">
                  <div className="text-white">
                    <p className="font-display text-2xl font-bold">
                      {RESTAURANT_INFO.nameAr}
                    </p>
                    <p className="text-xs text-[#F2E3CE] mt-0.5">
                      {RESTAURANT_INFO.address}
                    </p>
                  </div>
                  <img
                    src={RESTAURANT_ASSETS.logo}
                    alt="شعار مطعم ريان"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-[#DFC394] shadow-lg shrink-0"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Available Dishes of Today */}
      <section className="py-16 lg:py-20 border-b border-[#E5D9CC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#8E652A]">
                قائمة اليوم · {formatDateKeyArabic(dateKey)}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#231417]">
                الأطباق المتوفرة اليوم
              </h2>
            </div>

            {availableDishes.length > 0 && (
              <Link
                to="/menu"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#5C111D] hover:text-[#420A13] transition-colors whitespace-nowrap"
              >
                <span>مشاهدة القائمة الكاملة ({availableDishes.length})</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-[#E5D9CC] rounded-xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#F3ECE4]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-20 bg-[#EFE6DC] rounded" />
                    <div className="h-5 w-40 bg-[#EFE6DC] rounded" />
                    <div className="h-9 w-full bg-[#F3ECE4] rounded mt-4" />
                  </div>
                </div>
              ))}
            </div>
          ) : featuredDishes.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredDishes.map((dish) => (
                <DishCard key={dish.id} dish={dish} />
              ))}
              <SandwichCard imageUrl={sandwichImageUrl} />
            </div>
          ) : (
            <div className="bg-white border border-[#E5D9CC] rounded-xl p-10 sm:p-12 text-center max-w-2xl mx-auto">
              <img
                src={RESTAURANT_ASSETS.logo}
                alt="مطعم ريان"
                className="w-16 h-16 rounded-full object-cover mx-auto mb-4 border border-[#DFC394]"
              />
              <h3 className="font-display text-2xl font-bold text-[#231417] mb-2">
                قائمة اليوم قيد التحضير حالياً
              </h3>
              <p className="text-sm text-[#685658] leading-relaxed mb-6">
                يقوم فريق مطبخ مطعم ريان باختيار وتحضير أطباق اليوم الطازجة. يرجى
                زيارة صفحة قائمة الطعام بعد قليل أو التواصل معنا هاتفياً للاستفسار.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/menu"
                  className="px-5 py-2.5 text-sm font-medium bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] transition-colors"
                >
                  تحديث قائمة اليوم
                </Link>
                <a
                  href={`tel:${RESTAURANT_INFO.phonePrimaryTel}`}
                  className="px-5 py-2.5 text-sm font-medium border border-[#E5D9CC] text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors tabular-nums"
                  dir="ltr"
                >
                  {RESTAURANT_INFO.phonePrimary}
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Authentic Delivery Showcase & Contact / Location (NO municipality list, NO delivery fee here) */}
      <section id="contact" className="py-16 lg:py-20 bg-[#F3ECE4]/55">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Real Restaurant Delivery & Brand Visual */}
            <div className="lg:col-span-5">
              <div className="h-full min-h-[340px] rounded-xl overflow-hidden border border-[#E5D9CC] bg-[#231417]">
                <img
                  src={RESTAURANT_ASSETS.deliveryShowcase}
                  alt="خدمة مطعم ريان في سيدي إبراهيم عنابة"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Contact & Location Details */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#8E652A]">
                  زورونا أو اطلبوا مباشرة
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#231417]">
                  موقع المطعم ومعلومات التواصل
                </h2>
                <p className="text-sm sm:text-base text-[#5C4A4C] leading-relaxed max-w-xl">
                  يسعدنا استقبالكم يومياً في مطعم ريان بحي سيدي إبراهيم في عنابة،
                  كما نوفر لكم خدمة الطلب عبر الموقع الإلكتروني بسهولة وسرعة.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-[#E5D9CC]">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[#5C111D] font-semibold text-sm">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>العنوان</span>
                  </div>
                  <p className="text-sm text-[#4A3639]">
                    {RESTAURANT_INFO.address}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[#5C111D] font-semibold text-sm">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>ساعات العمل</span>
                  </div>
                  <p className="text-sm text-[#4A3639]">
                    {RESTAURANT_INFO.hours}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[#5C111D] font-semibold text-sm">
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>الهاتف للطلب والاستفسار</span>
                  </div>
                  <div className="flex flex-col gap-1 text-sm text-[#231417] font-medium tabular-nums">
                    <a
                      href={`tel:${RESTAURANT_INFO.phonePrimaryTel}`}
                      className="hover:text-[#5C111D] transition-colors w-fit"
                      dir="ltr"
                    >
                      {RESTAURANT_INFO.phonePrimary}
                    </a>
                    <a
                      href={`tel:${RESTAURANT_INFO.phoneSecondaryTel}`}
                      className="hover:text-[#5C111D] transition-colors w-fit"
                      dir="ltr"
                    >
                      {RESTAURANT_INFO.phoneSecondary}
                    </a>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[#5C111D] font-semibold text-sm">
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>التواصل عبر واتساب</span>
                  </div>
                  <a
                    href={RESTAURANT_INFO.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#5C111D] underline underline-offset-4 hover:text-[#420A13]"
                  >
                    مراسلتنا عبر واتساب مباشرة
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
