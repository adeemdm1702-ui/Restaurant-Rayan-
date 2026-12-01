import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RESTAURANT_ASSETS, RESTAURANT_INFO } from '../constants/restaurant';
import { useCart } from '../context/CartContext';

const NAV_LINKS = [
  { to: '/', label: 'الرئيسية' },
  { to: '/menu', label: 'قائمة الطعام' },
  { to: '/track', label: 'تتبع الطلب' },
  { to: '/#contact', label: 'تواصل معنا' },
] as const;

export function Navbar() {
  const { itemCount, openDrawer } = useCart();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/' && !location.hash;
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === '#contact';
    return location.pathname === to;
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FBF8F4]/95 backdrop-blur-md border-b border-[#E5D9CC]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Official Logo + Single-Line Brand Wordmark */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-3 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C111D] rounded-lg"
        >
          <img
            src={RESTAURANT_ASSETS.logo}
            alt="شعار مطعم ريان الرسمي"
            className="w-11 h-11 rounded-full object-cover border border-[#DFC394] shrink-0"
          />
          <span className="font-display text-2xl font-bold text-[#5C111D] whitespace-nowrap">
            {RESTAURANT_INFO.nameAr}
          </span>
        </Link>

        {/* Zone 2: 4 Clean Single-Line Navigation Links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A3639]"
        >
          {NAV_LINKS.map((link) => {
            const active = isActive(link.to);
            return link.to === '/#contact' ? (
              <a
                key={link.to}
                href="/#contact"
                className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#5C111D] hover:border-[#B48642] transition-colors"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.to}
                to={link.to}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-[#5C111D] border-[#5C111D] font-semibold'
                    : 'border-transparent hover:text-[#5C111D] hover:border-[#B48642]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action (Cart Button) + Mobile Menu Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openDrawer}
            aria-label="فتح سلة المشتريات"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#5C111D] text-white hover:bg-[#420A13] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>السلة</span>
            {itemCount > 0 && (
              <span className="tabular-nums text-xs font-semibold bg-[#B48642] text-white px-1.5 py-0.5 rounded">
                {itemCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E5D9CC] text-[#231417] hover:bg-[#F3ECE4] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5D9CC] bg-[#FBF8F4] px-4 py-3">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) =>
              link.to === '/#contact' ? (
                <a
                  key={link.to}
                  href="/#contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#231417] hover:bg-[#F3ECE4] transition-colors"
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive(link.to)
                      ? 'bg-[#5C111D]/10 text-[#5C111D] font-semibold'
                      : 'text-[#231417] hover:bg-[#F3ECE4]'
                  }`}
                >
                  {link.label}
                </Link>
              )
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
