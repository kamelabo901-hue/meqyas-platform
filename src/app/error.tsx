"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Meqyas runtime error:", error);
  }, [error]);

  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-slate-200 shadow-sm space-y-3">
        <h2 className="text-xl font-black text-slate-900">
          حصل خطأ بسيط أثناء تحميل الصفحة
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
          نتايجك وحسابك محفوظين بأمان — اضغط إعادة المحاولة أو ارجع للصفحة
          الرئيسية.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm transition"
          >
            إعادة المحاولة
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs sm:text-sm transition"
          >
            الصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
