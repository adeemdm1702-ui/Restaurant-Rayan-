import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RESTAURANT_ASSETS } from '../constants/restaurant';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#FBF8F4] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white border border-[#E5D9CC] rounded-xl p-8 text-center">
            <img
              src={RESTAURANT_ASSETS.logo}
              alt="مطعم ريان"
              className="w-20 h-20 rounded-full object-cover mx-auto mb-5 border border-[#DFC394]"
            />
            <h1 className="font-display text-2xl font-bold text-[#5C111D] mb-2">
              عذراً، حدث خلل تقني مؤقت
            </h1>
            <p className="text-sm text-[#685658] leading-relaxed mb-6">
              واجه النظام خطأ غير متوقع أثناء تحميل البيانات. يمكنك إعادة تحميل
              الصفحة أو العودة إلى الرئيسية.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 text-sm font-medium bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] transition-colors cursor-pointer"
              >
                إعادة التحميل
              </button>
              <a
                href="/"
                className="px-5 py-2.5 text-sm font-medium border border-[#E5D9CC] text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors"
              >
                الصفحة الرئيسية
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
