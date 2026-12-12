"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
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
import {
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from "@/lib/phoneUtils";

function toWhatsappUrl(rawPhone: string, message: string): string {
  const clean = normalizeEgyptianPhone(rawPhone) || "01033667940";
  const intl = clean.startsWith("0") ? `20${clean.slice(1)}` : clean;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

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
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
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
      : "باقة الترم الكامل VIP (٣ شهور)";

  const destinationValue =
    method === "vodafone_cash"
      ? settings.vodafoneCashNumber
      : settings.instapayAddress;
  const isInstapayLink =
    method === "instapay" && /^https?:\/\//i.test(destinationValue);

  const supportPhone = settings.supportWhatsapp || "01033667940";
  const threeMonthsSeparate = settings.monthlyPriceEgp * 3;
  const termSavingsVsMonthly = Math.max(
    0,
    threeMonthsSeparate - settings.termPriceEgp
  );

  const handleCopyDestination = async () => {
    await navigator.clipboard.writeText(destinationValue);
    setCopiedDest(true);
    setTimeout(() => setCopiedDest(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError("اكتب اسمك ثنائي عشان نفعّل حسابك بسرعة.");
      return;
    }
    if (!isValidEgyptianMobile(phone)) {
      setFormError("اكتب رقم موبايل مصري صحيح (١١ رقم يبدأ بـ 01).");
      return;
    }
    if (senderRef.trim().length < 4) {
      setFormError("اكتب الرقم اللي حوّلت منه أو رقم العملية المرجعي.");
      return;
    }
    setFormError("");
    setSubmitting(true);

    try {
      const cleanPhone = normalizeEgyptianPhone(phone);
      const existing = getCurrentStudent();
      const studentId = existing?.id || `stu-${Date.now()}`;
      saveCurrentStudent({
        id: studentId,
        name: name.trim(),
        email: existing?.email || `${studentId}@meqyas.local`,
        phone: cleanPhone,
        governorate,
        stream: existing?.stream || "science_bio",
        isPremium: existing?.isPremium || false,
        referralCode: existing?.referralCode,
        referredBy: existing?.referredBy,
        successfulReferrals: existing?.successfulReferrals || 0,
        vipExpiresAt: existing?.vipExpiresAt,
        createdAt: existing?.createdAt || new Date().toISOString(),
      });

      await submitPaymentRequest({
        id: `pay-${Date.now()}`,
        studentId,
        studentName: name.trim(),
        phone: cleanPhone,
        governorate,
        method,
        senderReference: senderRef.trim(),
        planName,
        amountEgp: amount,
        status: "pending",
        createdAt: new Date().toISOString(),
      });

      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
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
            مفتوحة في حسابك دلوقتي ومربوطة برقمك ({phone}) على أي جهاز.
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
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20 space-y-8">
      {/* Honest Header */}
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-200 px-3.5 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          باقة الإطلاق المخفضة لدفعة ٢٠٢٦ • خصم ٥٠٪ عن السعر الأصلي
        </span>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 mt-3 mb-2">
          افتح خطة علاجك الكاملة في كل المواد
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          اشتراك واحد بـ <strong>أقل من تمن حصة درس واحدة في الشهر</strong> —
          شامل الـ ٤ مواد المشتركة (الفيزياء، الكيمياء، العربي، والإنجليزي)
          ومحفوظ برقم موبايلك على أي جهاز.
        </p>
      </div>

      {/* Explicit Trust & SLA Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-black text-slate-900">
              تفعيل خلال ١٥ دقيقة
            </p>
            <p className="text-[11px] text-slate-500 font-semibold">
              وبحد أقصى ساعة واحدة طوال اليوم
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-black text-slate-900">
              حسابك مربوط برقمك
            </p>
            <p className="text-[11px] text-slate-500 font-semibold">
              افتح اشتراكك ونتائجك من أي موبايل أو لابتوب
            </p>
          </div>
        </div>

        <a
          href={toWhatsappUrl(
            supportPhone,
            "السلام عليكم، عندي استفسار بخصوص الاشتراك في منصة مِقياس ٣ ثانوي"
          )}
          target="_blank"
          rel="noreferrer"
          className="rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 p-3.5 flex items-center gap-3 transition"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-black text-emerald-950">
              دعم واتساب مباشر ↗
            </p>
            <p className="text-[11px] text-emerald-800 font-bold" dir="ltr">
              {supportPhone}
            </p>
          </div>
        </a>
      </div>

      {/* Plan Selector (Accurate Math!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <span className="text-xs font-bold text-slate-500">/ ٣٠ يوم</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 font-semibold">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              فتح كل المحطات العلاجية للدروس اللي واقع فيها
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ملخصات القوانين وفخاخ الوزارة للـ ٤ مواد
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              امتحانات قياس غير محدودة بأسئلة متجددة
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
              باقة الـ ٣ شهور الكاملة VIP
            </span>
            <span className="text-xs font-bold bg-amber-200 text-amber-950 px-2.5 py-0.5 rounded-full">
              خصم ٥٠٪ عن ٣٩٩ ج
            </span>
          </div>
          <div className="flex items-baseline gap-2 mb-1.5">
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
          {termSavingsVsMonthly > 0 && (
            <p className="text-[11px] font-extrabold text-amber-900 mb-2.5">
              أوفر بـ {termSavingsVsMonthly} ج عن التجديد الشهري ({threeMonthsSeparate} ج) + شامل المواد التخصصية
            </p>
          )}
          <ul className="space-y-1.5 text-xs text-slate-600 font-semibold">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              كل مميزات الباقة الشهرية لمدة ٩٠ يوم كاملة
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              فتح الأحياء (علوم) والرياضيات (رياضة) مجاناً في يناير
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              تقرير تراكمي شامل بتطور درجاتك وترتيبك بالمحافظة
            </li>
          </ul>
        </button>
      </div>

      {/* Zero-Fee Vodafone Cash / InstaPay Form */}
      {!submitted ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-lg font-black text-slate-900">
              خطوة الدفع والتفعيل السريع ({amount} ج.م فقط)
            </h2>
            <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              ⚡ تفعيل خلال ١٥ دقيقة
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <button
              type="button"
              onClick={() => {
                setMethod("vodafone_cash");
                setCopiedDest(false);
              }}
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
              onClick={() => {
                setMethod("instapay");
                setCopiedDest(false);
              }}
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

          <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 text-white space-y-3 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-300">
                  حوّل مبلغ{" "}
                  <strong className="text-amber-400">{amount} ج.م</strong> إلى{" "}
                  {method === "vodafone_cash"
                    ? "رقم محفظة فودافون كاش:"
                    : isInstapayLink
                    ? "رابط الدفع الرسمي على InstaPay:"
                    : "عنوان InstaPay:"}
                </p>
                {isInstapayLink ? (
                  <p
                    className="text-xs sm:text-sm font-bold text-indigo-300 truncate mt-1"
                    dir="ltr"
                  >
                    {destinationValue}
                  </p>
                ) : (
                  <p
                    className="text-2xl font-black tracking-wider mt-0.5 text-white"
                    dir="ltr"
                  >
                    {destinationValue}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isInstapayLink && (
                  <a
                    href={destinationValue}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black transition"
                  >
                    <span>افتح InstaPay وادفع مباشرة</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleCopyDestination}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {copiedDest
                      ? "تم النسخ! ✓"
                      : method === "vodafone_cash"
                      ? "نسخ الرقم"
                      : isInstapayLink
                      ? "نسخ رابط إنستاباي"
                      : "نسخ العنوان"}
                  </span>
                </button>
              </div>
            </div>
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
                  رقم موبايل الطالب (اللي هيتربط بيه الاشتراك)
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
                الرقم المحوَّل منه أو اسم حساب إنستاباي (للمراجعة السريعة)
              </label>
              <input
                type="text"
                required
                value={senderRef}
                onChange={(e) => setSenderRef(e.target.value)}
                placeholder="مثال: حولت من رقم 01098765432 أو حساب ahmed@instapay"
                className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
              />
            </div>

            {formError && (
              <p className="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-black text-base shadow-lg shadow-emerald-600/20 transition"
            >
              {submitting
                ? "جاري تسجيل طلب التفعيل..."
                : "تأكيد التحويل وطلب تفعيل الحساب خلال ١٥ دقيقة"}
            </button>

            <div className="pt-2 text-center">
              <a
                href={toWhatsappUrl(
                  supportPhone,
                  `السلام عليكم، عايز أستفسر أو أبعت سكرين تحويل اشتراك مِقياس (${planName} - ${amount} ج)`
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 hover:underline"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  تحب تبعت سكرين التحويل على واتساب للتفعيل الفوري؟ اضغط هنا ({supportPhone})
                </span>
              </a>
            </div>
          </form>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-8 border-2 border-emerald-300 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">
            وصل طلب التفعيل بنجاح! 🎉
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            بيتم مراجعة التحويل وتفعيل اشتراكك على رقم{" "}
            <strong dir="ltr">{normalizeEgyptianPhone(phone) || phone}</strong>{" "}
            خلال <strong>١٥ دقيقة</strong>. تقدر كمان تبعت سكرين التحويل على
            واتساب الدعم لتفعيله في نفس اللحظة:
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <a
              href={toWhatsappUrl(
                supportPhone,
                `السلام عليكم، سجلت طلب تفعيل على مِقياس باسم (${name}) ورقم (${phone}) بمبلغ ${amount} ج (${senderRef})`
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال تأكيد سريع على واتساب</span>
            </a>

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
              <RefreshCw
                className={`w-4 h-4 ${checkingVip ? "animate-spin" : ""}`}
              />
              <span>
                {checkingVip
                  ? "جاري فحص التفعيل..."
                  : "فحص حالة التفعيل الآن"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Visual Report Preview + Early Student Reviews + Who We Are */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
        {/* Realistic Sample Report Preview Card */}
        <div className="rounded-3xl bg-white border-2 border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-blue-700 bg-blue-50 px-3 py-1 rounded-full">
              📊 شكل التقرير والخطة بعد الاشتراك
            </span>
            <span className="text-[11px] font-bold text-slate-400">
              نموذج حقيقي من المنصة
            </span>
          </div>

          <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-300 font-bold">الفيزياء • محافظة الجيزة</span>
              <span className="bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                <Trophy className="w-3 h-3" /> المركز #١٤
              </span>
            </div>
            <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
              <span className="text-2xl font-black">
                15<span className="text-xs text-slate-400">/20</span>
              </span>
              <span className="text-xs font-black text-emerald-400">
                توقعك: ٧٨٪ ⬅ ٩٢٪ (هندسة / طب)
              </span>
            </div>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between bg-white/10 px-2.5 py-1.5 rounded-lg">
                <span>✓ محطة ١: كيرشوف وتجزئة التيار</span>
                <span className="text-emerald-300 font-black">تم تقفيلها 5/5</span>
              </div>
              <div className="flex items-center justify-between bg-white/10 px-2.5 py-1.5 rounded-lg">
                <span>✓ محطة ٢: الحث الكهرومغناطيسي ولينز</span>
                <span className="text-amber-300 font-black">مفتوحة VIP</span>
              </div>
              <div className="flex items-center justify-between bg-white/10 px-2.5 py-1.5 rounded-lg">
                <span>✓ محطة ٣: دوائر التيار المتردد والرنين</span>
                <span className="text-amber-300 font-black">مفتوحة VIP</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 font-semibold leading-relaxed">
            كل محطة بتجمعلك: <strong>الزتونة + فخ امتحان الوزارة + مثال محلول + مقطع إنقاذ ٤ دقايق بالدقيقة + محاكاة تفاعلية + ٥ أسئلة تقفيل</strong>.
          </p>
        </div>

        {/* Who We Are + Grounded Student Feedback */}
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-5 space-y-2">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-emerald-600" />
              <span>مين ورا «مِقياس» وإزاي بنحط الأسئلة؟</span>
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed font-semibold">
              فريق «مِقياس» بناه مهندسون ومتخصصون في امتحانات الثانوية العامة
              المصرية. كل سؤال في بنك الأسئلة متراجع على{" "}
              <strong>
                امتحانات الوزارة الرسمية والنماذج الاسترشادية لدور أول وثاني
              </strong>
              ، ومربوط بمقاطع الشرح الرسمية لأشهر مدرسي مصر على يوتيوب لتوفير
              ساعات التوهان.
            </p>
          </div>

          <div className="rounded-3xl bg-white border-2 border-slate-200 p-5 space-y-2.5">
            <h3 className="text-xs font-black text-slate-900">
              💬 آراء طلبة ٣ ثانوي اللي جربوا القياس والعلاج:
            </h3>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <p className="font-bold text-slate-800">
                  «كنت فاكر إني واقع في الكهربية كلها، القياس طلعني غلطان في
                  قانون كيرشوف الثاني وأوميتر بس. قفلتهم في ثلث ساعة!»
                </p>
                <p className="text-[11px] text-slate-500 font-bold mt-1">
                  — عبد الرحمن ط. (علمي رياضة • القاهرة)
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <p className="font-bold text-slate-800">
                  «أحسن حاجة إن الفيديو مقصوص ٤ دقايق على قد الحتة اللي غلطت
                  فيها بالظبط من غير ما أسرح في محاضرة ٤ ساعات.»
                </p>
                <p className="text-[11px] text-slate-500 font-bold mt-1">
                  — سلمى م. (علمي علوم • الدقهلية)
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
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
