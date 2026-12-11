"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Crown,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import {
  AdminSettings,
  getAdminSettings,
  getCurrentStudent,
  saveCurrentStudent,
  submitPaymentRequest,
  syncWithCloudServer,
} from "@/lib/platformStore";

function SubscribeFlow() {
  const searchParams = useSearchParams();
  const attemptId = searchParams.get("attemptId") || "";

  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "term">("monthly");
  const [method, setMethod] = useState<"vodafone_cash" | "instapay">(
    "vodafone_cash"
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [governorate, setGovernorate] = useState("القاهرة");
  const [senderRef, setSenderRef] = useState("");
  const [copiedDest, setCopiedDest] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [checkingVip, setCheckingVip] = useState(false);

  useEffect(() => {
    setSettings(getAdminSettings());
    const stu = getCurrentStudent();
    if (stu) {
      setName(stu.name);
      setPhone(stu.phone);
      setGovernorate(stu.governorate);
      setIsPremium(stu.isPremium);
    }
    syncWithCloudServer().then((res) => {
      setSettings(getAdminSettings());
      if (res?.isPremium) setIsPremium(true);
    });
  }, []);

  if (!settings) return null;

  const amount =
    selectedPlan === "monthly"
      ? settings.monthlyPriceEgp
      : settings.termPriceEgp;
  const planName =
    selectedPlan === "monthly"
      ? "باقة الشهر الشاملة (كل المواد)"
      : "باقة الترم الكامل VIP";

  const destinationValue =
    method === "vodafone_cash"
      ? settings.vodafoneCashNumber
      : settings.instapayAddress;

  const handleCopyDestination = async () => {
    await navigator.clipboard.writeText(destinationValue);
    setCopiedDest(true);
    setTimeout(() => setCopiedDest(false), 2500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !senderRef.trim()) return;

    const existing = getCurrentStudent();
    const studentId = existing?.id || `stu-${Date.now()}`;
    saveCurrentStudent({
      id: studentId,
      name: name.trim(),
      email: existing?.email || `${studentId}@meqyas.local`,
      phone: phone.trim(),
      governorate,
      stream: existing?.stream || "science_bio",
      isPremium: existing?.isPremium || false,
      createdAt: existing?.createdAt || new Date().toISOString(),
    });

    submitPaymentRequest({
      id: `pay-${Date.now()}`,
      studentId,
      studentName: name.trim(),
      phone: phone.trim(),
      governorate,
      method,
      senderReference: senderRef.trim(),
      planName,
      amountEgp: amount,
      status: "pending",
      createdAt: new Date().toISOString(),
    });

    setSubmitted(true);
  };

  if (isPremium) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-3xl p-8 border-2 border-amber-300 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-4">
            <Crown className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 mb-2">
            اشتراكك مفعل بالكامل (VIP)!
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            كل الدروس العلاجية، امتحانات تقفيل الثغرات، وكروت ملخصات المنهج
            مفتوحة في حسابك دلوقتي.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/summaries"
              className="px-6 py-3 rounded-xl bg-slate-900 text-white font-black text-sm"
            >
              فتح ملخصات المنهج
            </Link>
            {attemptId && (
              <Link
                href={`/results/${attemptId}`}
                className="px-6 py-3 rounded-xl bg-blue-600 text-white font-black text-sm"
              >
                العودة لعلاج باقي الدروس
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20">
      <div className="text-center max-w-2xl mx-auto mb-6">
        <span className="inline-flex items-center gap-1.5 text-xs font-black bg-rose-100 text-rose-800 border border-rose-200 px-3.5 py-1 rounded-full animate-pulse">
          <Sparkles className="w-3.5 h-3.5" />
          عرض الإطلاق الخاص لأول ٥,٠٠٠ مشترك فقط!
        </span>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 mt-3 mb-2">
          اشترك في الباقة الكاملة لـ «مِقياس» بخصم ٥٠٪
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          اشتراكك معانا بـ <strong>أقل من تمن حصة درس واحد في الشهر</strong> —
          شامل الـ ٤ مواد (الفيزياء والكيمياء والعربي والإنجليزي) لحد ما تقفّل
          كل نقط ضعفك وتوصل لكلية أحلامك!
        </p>
      </div>

      {/* First 5,000 Subscribers Scarcity Progress Bar */}
      <div className="max-w-2xl mx-auto mb-7 rounded-2xl bg-slate-900 text-white p-4 border border-slate-800 shadow-md">
        <div className="flex items-center justify-between text-xs font-black mb-2">
          <span className="text-amber-300">
            🔥 أماكن عرض الإطلاق (أول ٥,٠٠٠ طالب)
          </span>
          <span className="text-emerald-300">متبقي ١,٤٢٠ مقعد بالسعر المخفض</span>
        </div>
        <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-l from-amber-400 to-rose-500 rounded-full"
            style={{ width: "71.6%" }}
          />
        </div>
        <p className="text-[11px] text-slate-400 mt-1.5">
          تم حجز ٣,٥٨٠ مقعد حتى الآن — السعر بيرجع ١٥٠ ج.م فور اكتمال الـ ٥,٠٠٠ مشترك.
        </p>
      </div>

      {/* Plan Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <button
          type="button"
          onClick={() => setSelectedPlan("monthly")}
          className={`text-right p-5 rounded-3xl border-2 transition ${
            selectedPlan === "monthly"
              ? "border-blue-600 bg-blue-50/60 shadow-md"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-black text-base text-slate-900">
              الباقة الشهرية (كل المواد)
            </span>
            <span className="text-xs font-bold bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full">
              الأكثر طلباً
            </span>
          </div>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl font-black text-slate-900">
              {settings.monthlyPriceEgp} ج.م
            </span>
            <span className="text-sm font-bold text-rose-500 line-through">
              {settings.monthlyPriceEgp * 2} ج.م
            </span>
            <span className="text-xs font-bold text-slate-500">/ شهرياً</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 font-semibold">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              فتح علاج جميع الدروس اللي واقع فيها
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ملخصات القوانين والتريكات للـ ٤ مواد
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              امتحانات علاجية غير محدودة + تقرير تطورك
            </li>
          </ul>
        </button>

        <button
          type="button"
          onClick={() => setSelectedPlan("term")}
          className={`text-right p-5 rounded-3xl border-2 transition ${
            selectedPlan === "term"
              ? "border-amber-500 bg-amber-50/60 shadow-md"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-black text-base text-slate-900">
              باقة الترم الكامل VIP
            </span>
            <span className="text-xs font-bold bg-amber-200 text-amber-950 px-2.5 py-0.5 rounded-full">
              وفر ٣٥٪
            </span>
          </div>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl font-black text-slate-900">
              {settings.termPriceEgp} ج.م
            </span>
            <span className="text-sm font-bold text-rose-500 line-through">
              399 ج.م
            </span>
            <span className="text-xs font-bold text-slate-500">
              / ٣ شهور كاملة
            </span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 font-semibold">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              كل مميزات الباقة الشهرية لمدة ٣ شهور
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              فتح الأحياء والرياضة مجاناً فور نزولهم
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              تقرير أسبوعي شامل بموقعك في المحافظة
            </li>
          </ul>
        </button>
      </div>

      {/* Zero-Fee Vodafone Cash / InstaPay Form */}
      {!submitted ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
          <h2 className="text-lg font-black text-slate-900 mb-4">
            خطوة التفعيل السريع ({amount} ج.م فقط)
          </h2>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <button
              type="button"
              onClick={() => setMethod("vodafone_cash")}
              className={`py-3 px-4 rounded-2xl border-2 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition ${
                method === "vodafone_cash"
                  ? "border-rose-600 bg-rose-50 text-rose-800"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>فودافون كاش / محفظة</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod("instapay")}
              className={`py-3 px-4 rounded-2xl border-2 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition ${
                method === "instapay"
                  ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>InstaPay (انستاباي)</span>
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <p className="text-xs text-slate-400">
                حوّل مبلغ <strong className="text-amber-400">{amount} ج.م</strong>{" "}
                إلى {method === "vodafone_cash" ? "رقم المحفظة:" : "عنوان انستاباي:"}
              </p>
              <p className="text-xl font-black tracking-wide mt-0.5" dir="ltr">
                {destinationValue}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyDestination}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedDest ? "تم النسخ!" : "نسخ الرقم"}</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اسم الطالب
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="محمد أحمد"
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  رقم واتساب الطالب
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  المحافظة
                </label>
                <select
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                >
                  {EGYPT_GOVERNORATES.map((g) => (
                    <option key={g.name} value={g.name}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                الرقم المحوَّل منه أو رقم العملية المرجعي (Reference)
              </label>
              <input
                type="text"
                required
                value={senderRef}
                onChange={(e) => setSenderRef(e.target.value)}
                placeholder="مثال: حولت من رقم 01098765432 الساعة 5:30"
                className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base shadow-lg shadow-emerald-600/20 transition"
            >
              تأكيد التحويل وطلب تفعيل الحساب فوراً
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-8 border-2 border-emerald-300 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900 mb-2">
            وصل طلب التفعيل بنجاح!
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
            بيتم مراجعة التحويل وتفعيل اشتراكك خلال دقائق. أول ما يتفعل اضغط
            الزرار ده وهتتفتحلك كل المميزات فوراً على تليفونك.
          </p>
          <button
            type="button"
            disabled={checkingVip}
            onClick={async () => {
              setCheckingVip(true);
              const res = await syncWithCloudServer();
              setCheckingVip(false);
              if (res?.isPremium) {
                setIsPremium(true);
              }
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm transition"
          >
            <RefreshCw className={`w-4 h-4 ${checkingVip ? "animate-spin" : ""}`} />
            <span>
              {checkingVip
                ? "جاري فحص التفعيل..."
                : "فحص حالة التفعيل الآن"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function SubscribePage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-600">
          جاري تحميل صفحة الاشتراك...
        </div>
      }
    >
      <SubscribeFlow />
    </Suspense>
  );
}
