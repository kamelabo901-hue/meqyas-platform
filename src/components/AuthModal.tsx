"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  BookMarked,
  CheckCircle2,
  Crown,
  Lock,
  LogOut,
  Phone,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import {
  loginWithPhonePin,
  logoutCurrentStudent,
  registerWithPhonePin,
} from "@/lib/platformStore";
import { StreamType, StudentProfile } from "@/types/platform";

interface Props {
  open: boolean;
  onClose: () => void;
  student: StudentProfile | null;
  onAuthSuccess: () => void;
}

export default function AuthModal({
  open,
  onClose,
  student,
  onAuthSuccess,
}: Props) {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [governorate, setGovernorate] = useState("القاهرة");
  const [stream, setStream] = useState<StreamType>("science_bio");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  if (!open) return null;

  const isLoggedIn = Boolean(student && student.phone);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await loginWithPhonePin(phone, pin);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "تعذر تسجيل الدخول.");
      return;
    }
    onAuthSuccess();
    onClose();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await registerWithPhonePin({
      name,
      phone,
      pin,
      governorate,
      stream,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "تعذر إنشاء الحساب.");
      return;
    }
    onAuthSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 py-6 overflow-y-auto">
      <div className="relative my-auto bg-white rounded-3xl max-w-sm w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute left-4 top-4 p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="w-5 h-5" />
        </button>

        {isLoggedIn && student ? (
          <div className="space-y-4 pt-1">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black text-lg shrink-0">
                {student.name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-black text-slate-900 truncate">
                  {student.name}
                </h2>
                <p className="text-xs font-bold text-slate-500" dir="ltr">
                  {student.phone} • {student.governorate}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-600">حالة الاشتراك:</span>
                {student.isPremium ? (
                  <span className="inline-flex items-center gap-1 font-black text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                    <Crown className="w-3.5 h-3.5" />
                    مشترك VIP مفعل
                  </span>
                ) : (
                  <span className="font-extrabold text-slate-600">
                    حساب مجاني
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-emerald-700 font-bold">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  حماية الجهاز الواحد نشطة
                </span>
                <span>محمي بكود سري</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/report"
                onClick={onClose}
                className="py-2.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 font-black text-xs flex items-center justify-center gap-1.5"
              >
                <BarChart3 className="w-4 h-4" />
                <span>تقريري</span>
              </Link>
              <Link
                href="/mistakes"
                onClick={onClose}
                className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 font-black text-xs flex items-center justify-center gap-1.5"
              >
                <BookMarked className="w-4 h-4" />
                <span>دفتر أخطائي</span>
              </Link>
            </div>

            {!student.isPremium && (
              <Link
                href="/subscribe"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5"
              >
                <Crown className="w-4 h-4" />
                <span>ترقية إلى VIP (٤٩ ج/شهر)</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                logoutCurrentStudent();
                onAuthSuccess();
                onClose();
              }}
              className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-extrabold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج من هذا الجهاز</span>
            </button>
          </div>
        ) : (
          <>
            <div className="text-center pt-1">
              <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto mb-2">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-black text-slate-900">
                حسابك على «مِقياس»
              </h2>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                محمي برقم موبايلك + كود سري (٤ أرقام) ويعمل على جهاز واحد في نفس
                الوقت.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setError("");
                }}
                className={`py-2 rounded-xl text-xs font-black transition ${
                  tab === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError("");
                }}
                className={`py-2 rounded-xl text-xs font-black transition ${
                  tab === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            {tab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-3">
                <div className="relative">
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    placeholder="رقم الموبايل (010...)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>

                <div className="relative">
                  <input
                    type="password"
                    inputMode="numeric"
                    required
                    maxLength={4}
                    dir="ltr"
                    placeholder="الكود السري (4 أرقام)"
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>

                {error && (
                  <p className="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-2 rounded-xl flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-blue-700 disabled:opacity-70 text-white font-black text-sm transition"
                >
                  {loading ? "جاري التحقق..." : "دخول لحسابي"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-2.5">
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="اسمك الأول (مثال: محمد أحمد)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 pr-9 text-sm font-bold focus:border-blue-600 focus:outline-none"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>

                <div className="relative">
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    placeholder="رقم الموبايل (010...)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>

                <div className="relative">
                  <input
                    type="password"
                    inputMode="numeric"
                    required
                    maxLength={4}
                    dir="ltr"
                    placeholder="اختار كود سري (4 أرقام)"
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold focus:border-blue-600 focus:outline-none"
                  >
                    {EGYPT_GOVERNORATES.map((g) => (
                      <option key={g.name} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={stream}
                    onChange={(e) => setStream(e.target.value as StreamType)}
                    className="rounded-xl border-2 border-slate-200 px-2.5 py-2 text-xs font-bold focus:border-blue-600 focus:outline-none"
                  >
                    <option value="science_bio">علمي علوم</option>
                    <option value="science_math">علمي رياضة</option>
                  </select>
                </div>

                {error && (
                  <p className="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-2 rounded-xl flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-black text-sm transition"
                >
                  {loading ? "جاري الإنشاء..." : "إنشاء حسابي وحفظ تقدمي"}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
