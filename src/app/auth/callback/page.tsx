"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import { completeGoogleLogin } from "@/lib/platformStore";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function finishAuth() {
      const sb = getSupabaseBrowser();
      if (!sb) {
        if (!cancelled) setError("إعدادات تسجيل الدخول بجوجل غير مكتملة.");
        return;
      }

      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        if (code) {
          await sb.auth.exchangeCodeForSession(code);
        }

        const { data, error: sessErr } = await sb.auth.getSession();
        if (sessErr || !data.session?.user?.email) {
          if (!cancelled) {
            setError(
              "لم يتم استلام بيانات حساب جوجل — جرّب تسجيل الدخول مرة أخرى."
            );
          }
          return;
        }

        const user = data.session.user;
        const fullName =
          (user.user_metadata?.full_name as string) ||
          (user.user_metadata?.name as string) ||
          user.email!.split("@")[0];

        const res = await completeGoogleLogin({
          email: user.email!,
          name: fullName,
          googleId: user.id,
          accessToken: data.session.access_token,
        });

        if (!res.ok) {
          if (!cancelled) setError(res.error || "تعذر إكمال تسجيل الدخول.");
          return;
        }

        router.replace("/");
      } catch {
        if (!cancelled) {
          setError("حدث خطأ أثناء الاتصال بجوجل — حاول مرة أخرى.");
        }
      }
    }

    void finishAuth();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="bg-white rounded-3xl p-6 border-2 border-rose-200 space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="text-lg font-black text-slate-900">
            تعذر تسجيل الدخول بجوجل
          </h1>
          <p className="text-xs sm:text-sm font-bold text-slate-600">{error}</p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-slate-900 text-white font-black text-xs"
          >
            العودة للصفحة الرئيسية
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center space-y-3">
      <div className="w-10 h-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin mx-auto" />
      <p className="font-black text-slate-800 text-base">
        جاري تأكيد حسابك على جوجل وحفظ تقدمك...
      </p>
    </div>
  );
}
