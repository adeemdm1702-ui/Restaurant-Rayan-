import { Lock, LogIn, LogOut, ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ADMIN_EMAIL, RESTAURANT_ASSETS } from '../../constants/restaurant';
import { useAuth } from '../../context/AuthContext';

export function AdminLogin() {
  const { user, isAdmin, signInWithGoogle, signInWithEmail, logout } = useAuth();
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg(
          'هذا النطاق غير مضاف في Authorized Domains داخل إعدادات Firebase Authentication.'
        );
      } else {
        setErrorMsg('تعذر تسجيل الدخول بحساب Google. يرجى المحاولة مجدداً.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل في Firebase Console. استخدم تسجيل الدخول بحساب Google.'
        );
      } else {
        setErrorMsg('تعذر تسجيل الدخول. يرجى التحقق من البيانات والمحاولة مجدداً.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Signed in, but NOT the authorized admin account
  if (user && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#FBF8F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5D9CC] rounded-xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-[#FDF2F2] border border-[#F3C6C6] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7 text-[#9B1C1C]" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold text-[#231417]">
              غير مصرح بالوصول
            </h1>
            <p className="text-sm text-[#685658] leading-relaxed">
              الحساب المسجل حالياً (<span dir="ltr">{user.email}</span>) لا يملك
              صلاحيات إدارة مطعم ريان. يرجى تسجيل الدخول بحساب المدير المعتمد فقط.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full py-2.5 px-4 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج وتبديل الحساب</span>
            </button>
            <Link
              to="/"
              className="w-full py-2.5 px-4 border border-[#E5D9CC] text-sm font-medium text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors"
            >
              العودة إلى موقع المطعم
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF8F4] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white border border-[#E5D9CC] rounded-xl p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-3">
          <img
            src={RESTAURANT_ASSETS.logo}
            alt="شعار مطعم ريان"
            className="w-20 h-20 rounded-full object-cover mx-auto border border-[#DFC394]"
          />
          <div>
            <h1 className="font-display text-3xl font-bold text-[#231417]">
              لوحة تحكم الإدارة
            </h1>
            <p className="text-xs text-[#685658] mt-1">
              مطعم ريان · سيدي إبراهيم، عنابة
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-[#FBF8F4] border border-[#E5D9CC] flex items-center gap-2.5 text-xs text-[#5C4A4C]">
          <Lock className="w-4 h-4 text-[#5C111D] shrink-0" />
          <span>
            الدخول محصور بحساب المدير المعتمد:{' '}
            <strong dir="ltr" className="text-[#231417]">
              {ADMIN_EMAIL}
            </strong>
          </span>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-[#FDF2F2] border border-[#F3C6C6] text-xs text-[#9B1C1C]">
            {errorMsg}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleLogin}
            className="w-full py-3 px-5 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {submitting ? 'جاري التحقق...' : 'تسجيل الدخول بحساب Google'}
            </span>
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowEmailForm((v) => !v)}
              className="text-xs font-medium text-[#685658] hover:text-[#5C111D] transition-colors cursor-pointer"
            >
              {showEmailForm
                ? 'إخفاء نموذج البريد وكلمة المرور'
                : 'تسجيل الدخول بالبريد الإلكتروني وكلمة المرور'}
            </button>
          </div>
        </div>

        {showEmailForm && (
          <form
            onSubmit={handleEmailLogin}
            className="space-y-4 pt-4 border-t border-[#F0E6DB]"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="adminEmail"
                className="block text-xs font-medium text-[#231417]"
              >
                البريد الإلكتروني للمدير
              </label>
              <input
                id="adminEmail"
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={ADMIN_EMAIL}
                className="w-full px-3.5 py-2.5 text-sm text-right bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg focus:outline-none focus:border-[#5C111D]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adminPassword"
                className="block text-xs font-medium text-[#231417]"
              >
                كلمة المرور
              </label>
              <input
                id="adminPassword"
                type="password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-right bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg focus:outline-none focus:border-[#5C111D]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 border border-[#5C111D] text-[#5C111D] text-sm font-semibold rounded-lg hover:bg-[#5C111D] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
            >
              دخول بالبريد وكلمة المرور
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#F0E6DB] text-center">
          <Link
            to="/"
            className="text-xs text-[#685658] hover:text-[#5C111D] transition-colors"
          >
            العودة إلى واجهة الزبائن
          </Link>
        </div>
      </div>
    </div>
  );
}
