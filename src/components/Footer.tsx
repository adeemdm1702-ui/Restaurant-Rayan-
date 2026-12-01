import { Clock, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RESTAURANT_ASSETS, RESTAURANT_INFO } from '../constants/restaurant';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#231417] text-[#F5EDE4] border-t border-[#3B2126]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pb-10 border-b border-white/10">
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src={RESTAURANT_ASSETS.logo}
                alt="شعار مطعم ريان"
                className="w-14 h-14 rounded-full object-cover border border-[#DFC394]/70 shrink-0"
              />
              <div>
                <p className="font-display text-2xl font-bold text-white leading-tight">
                  {RESTAURANT_INFO.nameAr}
                </p>
                <p className="text-xs text-[#DFC394] mt-0.5">
                  {RESTAURANT_INFO.nameLat}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#D6C8C2] leading-relaxed max-w-sm">
              مطبخ جزائري وعنابي أصيل في قلب سيدي إبراهيم. نحضّر أطباقنا اليومية
              بعناية ومكونات طازجة لتصلكم بالمذاق الذي تعودتم عليه.
            </p>
          </div>

          {/* Navigation Column */}
          <div className="space-y-4">
            <h3 className="font-display text-xl font-bold text-[#DFC394]">
              روابط سريعة
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D6C8C2]">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  الصفحة الرئيسية
                </Link>
              </li>
              <li>
                <Link to="/menu" className="hover:text-white transition-colors">
                  قائمة الطعام اليومية
                </Link>
              </li>
              <li>
                <Link to="/track" className="hover:text-white transition-colors">
                  تتبع حالة الطلب
                </Link>
              </li>
              <li>
                <Link to="/checkout" className="hover:text-white transition-colors">
                  إتمام الطلب
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Column */}
          <div className="space-y-4">
            <h3 className="font-display text-xl font-bold text-[#DFC394]">
              معلومات التواصل
            </h3>
            <ul className="space-y-3 text-sm text-[#D6C8C2]">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#DFC394] shrink-0 mt-1" />
                <span>{RESTAURANT_INFO.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#DFC394] shrink-0" />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums" dir="ltr">
                  <a
                    href={`tel:${RESTAURANT_INFO.phonePrimaryTel}`}
                    className="hover:text-white transition-colors"
                  >
                    {RESTAURANT_INFO.phonePrimary}
                  </a>
                  <span className="text-white/30">·</span>
                  <a
                    href={`tel:${RESTAURANT_INFO.phoneSecondaryTel}`}
                    className="hover:text-white transition-colors"
                  >
                    {RESTAURANT_INFO.phoneSecondary}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#DFC394] shrink-0 mt-1" />
                <span>{RESTAURANT_INFO.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#B8A7A1]">
          <p>
            © {year} {RESTAURANT_INFO.nameAr} ({RESTAURANT_INFO.nameLat}) — جميع
            الحقوق محفوظة.
          </p>
          <div className="flex items-center gap-4">
            <span>فيسبوك: {RESTAURANT_INFO.facebookHandle}</span>
            <span aria-hidden="true">·</span>
            <span>إنستغرام: {RESTAURANT_INFO.instagramHandle}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
