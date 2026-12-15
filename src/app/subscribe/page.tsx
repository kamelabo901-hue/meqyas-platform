"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Award,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Layers,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import {
  AdminSettings,
  getAdminSettings,
  getAllLessons,
  getAllQuestions,
  getCurrentStudent,
  getSessionToken,
  registerWithPhonePin,
  saveCurrentStudent,
  submitPaymentRequest,
  syncWithCloudServer,
} from "@/lib/platformStore";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import {
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from "@/lib/phoneUtils";
import { trackEvent } from "@/lib/analytics";

function toWhatsappUrl(rawPhone: string, message: string): string {
  const clean = normalizeEgyptianPhone(rawPhone) || "01033667940";
  const intl = clean.startsWith("0") ? `20${clean.slice(1)}` : clean;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

function SubscribeFlow() {
  const searchParams = useSearchParams();
  const attemptId = searchParams.get("attemptId") || "";
  const reason = searchParams.get("reason") || "";
  const promoParam = (searchParams.get("promo") || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");

  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "term">("monthly");
  const [method, setMethod] = useState<"vodafone_cash" | "instapay">(
    "vodafone_cash"
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [accountPin, setAccountPin] = useState("");
  const [governorate, setGovernorate] = useState("القاهرة");
  const [senderRef, setSenderRef] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copiedDest, setCopiedDest] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [checkingVip, setCheckingVip] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState(promoParam);
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [redeemingPromo, setRedeemingPromo] = useState(false);
  const [trialUsed, setTrialUsed] = useState(false);
  const [activatingTrial, setActivatingTrial] = useState(false);
  const [trialMsg, setTrialMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [approvedReviews, setApprovedReviews] = useState<
    Array<{
      id: string;
      studentName: string;
      governorate: string;
      stream: string;
      rating: number;
      comment: string;
    }>
  >([]);

  useEffect(() => {
    setSettings(getAdminSettings());
    const stu = getCurrentStudent();
    if (stu) {
      setName(stu.name);
      setPhone(stu.phone);
      setGovernorate(stu.governorate);
      setIsPremium(stu.isPremium);
      setTrialUsed(Boolean(stu.trialUsed));
      if (stu.pin) setAccountPin(stu.pin);
    }
    syncWithCloudServer().then((res) => {
      setSettings(getAdminSettings());
      if (res?.isPremium) setIsPremium(true);
      if (res?.trialUsed) setTrialUsed(true);
    });
    fetch("/api/public/sync", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.approvedReviews && Array.isArray(d.approvedReviews)) {
          setApprovedReviews(d.approvedReviews);
        }
      })
      .catch(() => {});
    trackEvent("subscribe_view", { reason: reason || "direct" });
  }, [reason]);

  if (!settings) return null;

  const amount =
    selectedPlan === "monthly"
      ? settings.monthlyPriceEgp
      : settings.termPriceEgp;
  const planName =
    selectedPlan === "monthly"
      ? "الباقة الشهرية (كل المواد + امتحانات كل باب)"
      : "باقة الـ ٣ شهور VIP (كل المواد + امتحانات كل باب)";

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

  const totalBankLessons = getAllLessons().length;
  const currentStuForTrial = getCurrentStudent();
  const hasRealAccountNow = Boolean(
    currentStuForTrial &&
      (currentStuForTrial.phone ||
        (currentStuForTrial.email &&
          !currentStuForTrial.email.endsWith("@meqyas.local")))
  );
  const allBankQuestions = getAllQuestions();
  const totalBankQuestions = allBankQuestions.length;
  const subjectBankBreakdown = SUBJECTS_META.filter((s) => s.available).map(
    (subj) => ({
      id: subj.id,
      name: subj.name,
      lessons: getAllLessons(subj.id).length,
      questions: allBankQuestions.filter((q) => q.subjectId === subj.id).length,
    })
  );

  const handleActivateFreeTrial = async () => {
    setTrialMsg(null);
    let stu = getCurrentStudent();
    const hasRealAccount = Boolean(
      stu &&
        (stu.phone || (stu.email && !stu.email.endsWith("@meqyas.local")))
    );
    setActivatingTrial(true);
    try {
      if (!hasRealAccount) {
        // Inline quick sign-up: no need to leave the page
        if (name.trim().length < 2) {
          setTrialMsg({ ok: false, text: "اكتب اسمك (حرفين على الأقل)." });
          return;
        }
        if (!isValidEgyptianMobile(phone)) {
          setTrialMsg({
            ok: false,
            text: "اكتب رقم موبايل مصري صحيح (١١ رقم يبدأ بـ 01).",
          });
          return;
        }
        if (!/^\d{4}$/.test(accountPin)) {
          setTrialMsg({
            ok: false,
            text: "اختار كود سري من ٤ أرقام لحماية حسابك.",
          });
          return;
        }
        const reg = await registerWithPhonePin({
          name: name.trim(),
          phone: normalizeEgyptianPhone(phone),
          pin: accountPin,
          governorate,
          stream: "science_bio",
        });
        if (!reg.ok) {
          setTrialMsg({
            ok: false,
            text:
              (reg.error || "تعذر إنشاء الحساب.") +
              " لو عندك حساب بالفعل سجّل دخولك من زر «دخول» بالأعلى.",
          });
          return;
        }
        stu = getCurrentStudent();
      }
      if (!stu) return;
      await runTrialRequest(stu);
    } finally {
      setActivatingTrial(false);
    }
  };

  const runTrialRequest = async (stu: NonNullable<ReturnType<typeof getCurrentStudent>>) => {
    setTrialMsg(null);
    try {
      const sessionToken = getSessionToken();
      const res = await fetch("/api/public/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "activate_trial",
          promo: {
            studentId: stu.id,
            phone: stu.phone,
            email: stu.email,
            sessionToken,
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        vipExpiresAt?: string;
      };
      if (!res.ok || !data.ok) {
        setTrialMsg({
          ok: false,
          text: data.error || "تعذر تفعيل التجربة المجانية.",
        });
        return;
      }
      saveCurrentStudent({
        ...stu,
        isPremium: true,
        trialUsed: true,
        vipExpiresAt: data.vipExpiresAt,
      });
      setTrialUsed(true);
      setIsPremium(true);
      trackEvent("free_trial_24h_activated", { student_id: stu.id });
      window.dispatchEvent(new Event("meqyas-auth-change"));
    } catch {
      setTrialMsg({ ok: false, text: "مشكلة في الاتصال — حاول تاني." });
    }
  };

  const handleRedeemPromoCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = promoCodeInput.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setPromoMsg({ ok: false, text: "اكتب كود التفعيل الصحيح أولاً." });
      return;
    }
    setRedeemingPromo(true);
    setPromoMsg(null);
    try {
      let stu = getCurrentStudent();
      const hasAccount = Boolean(
        stu &&
          (stu.phone || (stu.email && !stu.email.endsWith("@meqyas.local")))
      );
      if (!hasAccount) {
        if (name.trim().length < 2) {
          setPromoMsg({ ok: false, text: "اكتب اسمك (حرفين على الأقل) لتفعيل الكود على حسابك." });
          return;
        }
        if (!isValidEgyptianMobile(phone)) {
          setPromoMsg({ ok: false, text: "اكتب رقم موبايل مصري صحيح (١١ رقم يبدأ بـ 01)." });
          return;
        }
        if (!/^\d{4}$/.test(accountPin)) {
          setPromoMsg({ ok: false, text: "اختار كود سري من ٤ أرقام لحماية حسابك." });
          return;
        }
        const reg = await registerWithPhonePin({
          name: name.trim(),
          phone: normalizeEgyptianPhone(phone),
          pin: accountPin,
          governorate,
          stream: "science_bio",
        });
        if (!reg.ok) {
          setPromoMsg({
            ok: false,
            text:
              (reg.error || "تعذر إنشاء الحساب.") +
              " لو عندك حساب بالفعل سجّل دخولك من زر «دخول» بالأعلى ثم فعّل الكود.",
          });
          return;
        }
        stu = getCurrentStudent();
      }
      if (!stu) return;
      const sessionToken = getSessionToken();
      const res = await fetch("/api/public/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "redeem_promo",
          promo: {
            code: cleanCode,
            studentId: stu.id,
            phone: stu.phone,
            email: stu.email,
            sessionToken,
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        vipExpiresAt?: string;
      };
      if (!res.ok || !data.ok) {
        setPromoMsg({
          ok: false,
          text: data.error || "الكود غير صحيح أو وصل للحد الأقصى.",
        });
        return;
      }
      saveCurrentStudent({
        ...stu,
        isPremium: true,
        vipExpiresAt: data.vipExpiresAt,
      });
      setIsPremium(true);
      setPromoMsg({
        ok: true,
        text: "🎉 مبروك! تم تفعيل اشتراك VIP المجاني على حسابك فوراً!",
      });
      window.dispatchEvent(new Event("meqyas-auth-change"));
    } finally {
      setRedeemingPromo(false);
    }
  };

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
    if (!/^\d{4}$/.test(accountPin)) {
      setFormError(
        "الكود السري (٤ أرقام) إجباري لحماية اشتراكك VIP ومنع فتحه بدون إذنك."
      );
      return;
    }
    if (senderRef.trim().length < 4) {
      setFormError("اكتب الرقم اللي حوّلت منه أو اسم حساب إنستاباي.");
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
        pin: accountPin.trim() || existing?.pin || undefined,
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

      trackEvent("payment_submit", {
        plan: selectedPlan,
        method,
        amount_egp: amount,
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
            كل امتحانات الأبواب المتخصصة، المحطات العلاجية، وملخصات الـ ٦ مواد
            مفتوحة في حسابك ومربوطة برقمك ({phone}) على أي جهاز.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/summaries"
              className="px-6 py-3 rounded-xl bg-slate-900 text-white font-black text-sm"
            >
              فتح ملخصات الـ ٦ مواد
            </Link>
            <Link
              href={attemptId ? `/results/${attemptId}` : "/"}
              className="px-6 py-3 rounded-xl bg-blue-600 text-white font-black text-sm"
            >
              {attemptId ? "العودة لعلاج باقي الدروس" : "ابدأ امتحان باب متخصص"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20 space-y-7">
      {/* Direct Shareable Invite Link Banner (?promo=FIRST50) */}
      {promoParam && (
        <div className="bg-gradient-to-l from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-3xl p-5 sm:p-6 shadow-xl border-2 border-indigo-400/50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black bg-amber-400 text-slate-950 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              دعوة VIP مجانية مفعّلة في الرابط
            </span>
            <span
              dir="ltr"
              className="text-xs font-black bg-white/10 text-indigo-200 px-3 py-1 rounded-full border border-white/20"
            >
              {promoParam}
            </span>
          </div>
          <h2 className="text-lg sm:text-2xl font-black">
            فعّل اشتراكك VIP مجاناً بضغطة واحدة الآن!
          </h2>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            الكود جاهز للتفعيل الفوري على حسابك بدون أي دفع أو تحويل — يفتحلك كل
            الـ {totalBankQuestions} سؤال وامتحانات الأبواب والـ {totalBankLessons}{" "}
            درس فوراً.
          </p>
          {!hasRealAccountNow && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسمك"
                className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-400 focus:border-amber-300 focus:outline-none"
              />
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01012345678"
                className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-400 text-right focus:border-amber-300 focus:outline-none"
              />
              <select
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="rounded-xl bg-slate-800 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white focus:border-amber-300 focus:outline-none"
              >
                {EGYPT_GOVERNORATES.map((g) => (
                  <option key={g.name} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                dir="ltr"
                value={accountPin}
                onChange={(e) =>
                  setAccountPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="كود سري ٤ أرقام"
                className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-400 text-right focus:border-amber-300 focus:outline-none"
              />
            </div>
          )}
          <button
            type="button"
            disabled={redeemingPromo}
            onClick={() => void handleRedeemPromoCode()}
            className="w-full px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black text-sm sm:text-base transition"
          >
            {redeemingPromo
              ? "جاري تفعيل اشتراكك المجاني..."
              : `فعّل اشتراك VIP المجاني الآن (${promoParam}) ←`}
          </button>
          {!hasRealAccountNow && (
            <p className="text-[11px] font-bold text-indigo-200/90">
              🔒 رقمك لحفظ حسابك والدخول فقط — بدون أي رسائل دعائية.
            </p>
          )}
          {promoMsg && (
            <p
              className={`text-xs font-extrabold ${
                promoMsg.ok ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {promoMsg.text}
            </p>
          )}
        </div>
      )}

      {/* Honest 2027 Cohort Header */}
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-200 px-3.5 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          دفعة ٢٠٢٧ • ٦ مواد متاحة الآن بالكامل (شاملة الأحياء والرياضيات)
        </span>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 mt-3 mb-2">
          {reason === "chapter"
            ? "افتح امتحانات كل باب لوحده لكل مواد شعبتك"
            : reason === "plan"
            ? "افتح خطة إنقاذ الـ ٧ أيام كاملة وادمج كل موادك"
            : reason === "mistakes"
            ? "افتح دفتر أخطائك بالكامل واتدرّب بلا حدود"
            : reason === "explanations"
            ? "افتح كل تفسيرات الإجابات وبنك الأسئلة الكامل"
            : reason === "contest"
            ? "فعّل اشتراكك VIP وشارك في مسابقة مِقياس"
            : "اشترك في «مِقياس» بسعر واضح وبدون أي مبالغة"}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          سعر صريح ومباشر (<strong>{settings.monthlyPriceEgp} ج.م شهرياً</strong>)
          يفتحلك <strong>امتحانات متخصصة على كل باب لوحده</strong> + باقي
          المحطات العلاجية + ملخصات فخاخ الوزارة لجميع مواد شعبتك — بضمان استرداد
          ١٠٠٪ خلال ٤٨ ساعة.
        </p>
      </div>

      {/* 48-Hour 100% Money-Back Guarantee + Live Bank Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-black text-emerald-950">
              ضمان استرداد ١٠٠٪ (٤٨ ساعة)
            </p>
            <p className="text-[11px] text-emerald-800 font-semibold">
              لو مش مفيدة ليك، فلوسك ترجعلك كاملة بدون أسئلة
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-black text-slate-900">
              بنك مصنّف بالباب والفخ (٥ مواد لشعبتك — ٦ مواد بالمنصة)
            </p>
            <p className="text-[11px] text-slate-500 font-semibold">
              مُعدّ ومُراجع وفق مواصفات امتحانات الوزارة لدفعة ٢٠٢٧ بإشراف م. محمد كامل
            </p>
          </div>
        </div>

        <a
          href={toWhatsappUrl(
            supportPhone,
            "السلام عليكم م. محمد، عندي استفسار بخصوص الاشتراك في منصة مِقياس دفعة ٢٠٢٧"
          )}
          target="_blank"
          rel="noreferrer"
          className="rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-3 transition"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-black text-slate-900">
              تواصل مباشر مع المؤسس ↗
            </p>
            <p className="text-[11px] text-slate-600 font-bold" dir="ltr">
              واتساب: {supportPhone}
            </p>
          </div>
        </a>
      </div>

      {/* Honest Plan Selector (Zero fake crossed-out anchor prices!) */}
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
              مرنة • شهر واحد
            </span>
          </div>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl font-black text-slate-900">
              {settings.monthlyPriceEgp} ج.م
            </span>
            <span className="text-xs font-bold text-slate-500">/ ٣٠ يوم</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 font-semibold">
            <li className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-600 shrink-0" />
              <strong>امتحانات متخصصة على كل باب لوحده</strong> (ميزة حصرية)
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              شامل الـ ٥ مواد لشعبتك (علمي علوم أو رياضة — ٦ مواد بالمنصة)
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              كل المحطات العلاجية + ملخصات الـ {totalBankLessons} درس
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
              باقة الـ ٣ شهور VIP
            </span>
            {termSavingsVsMonthly > 0 && (
              <span className="text-xs font-bold bg-amber-200 text-amber-950 px-2.5 py-0.5 rounded-full">
                وفر {termSavingsVsMonthly} ج عن الشهري
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2 mb-1.5">
            <span className="text-3xl font-black text-slate-900">
              {settings.termPriceEgp} ج.م
            </span>
            <span className="text-xs font-bold text-slate-500">
              / ٩٠ يوم (≈ {Math.round(settings.termPriceEgp / 3)} ج/شهر)
            </span>
          </div>
          {termSavingsVsMonthly > 0 && (
            <p className="text-[11px] font-extrabold text-amber-900 mb-2.5">
              بدل ما تدفع {threeMonthsSeparate} ج على ٣ شهور متفرقة (٣ ×{" "}
              {settings.monthlyPriceEgp} ج)
            </p>
          )}
          <ul className="space-y-1.5 text-xs text-slate-600 font-semibold">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              كل مميزات الباقة الشهرية لمدة ٩٠ يوم كاملة
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              فتح كل التحديثات والأسئلة الجديدة لدفعة ٢٠٢٧ تلقائياً
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              سجل تتبع التطور التراكمي بين محاولاتك في كل مادة
            </li>
          </ul>
        </button>
      </div>

      {/* Concise Free vs VIP Comparison Table */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-black text-slate-900">
            مقارنة سريعة: الحساب المجاني مقابل VIP
          </h2>
          <Link
            href="/terms"
            className="text-[11px] font-extrabold text-blue-700 hover:underline"
          >
            شروط الاستخدام ↗
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-slate-500">
                <th className="py-2.5 px-4 font-black">الميزة</th>
                <th className="py-2.5 px-4 font-black">المجاني</th>
                <th className="py-2.5 px-4 font-black text-blue-700">VIP (٤٩ ج/شهر)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
              <tr>
                <td className="py-2.5 px-4">القياس الشامل (٢٠ سؤال)</td>
                <td className="py-2.5 px-4">متاح للـ ٦ مواد (إعادة واحدة بعد المحطة ١)</td>
                <td className="py-2.5 px-4 text-emerald-700">غير محدود بأسئلة متجددة</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4">امتحان متخصص على كل باب</td>
                <td className="py-2.5 px-4">أي باب من اختيارك مجاناً</td>
                <td className="py-2.5 px-4 text-emerald-700">كل الأبواب في الـ ٦ مواد</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4">تفسيرات أسئلة الامتحان</td>
                <td className="py-2.5 px-4">كل تفسيرات أول امتحان مجاناً</td>
                <td className="py-2.5 px-4 text-emerald-700">تفسيرات كل الامتحانات والإعادات</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4">خطة إنقاذ ٧ أيام</td>
                <td className="py-2.5 px-4">اليوم ١ و ٢ (مادة واحدة)</td>
                <td className="py-2.5 px-4 text-emerald-700">الأيام ١ إلى ٧ + دمج كل المواد</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4">دفتر أخطائي والتدريب عليها</td>
                <td className="py-2.5 px-4">أول ٥ أخطاء فقط</td>
                <td className="py-2.5 px-4 text-emerald-700">غير محدود + إتقان كامل</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4">المحطات العلاجية والملخصات</td>
                <td className="py-2.5 px-4">
                  المحطة ١ +{" "}
                  <Link
                    href="/summaries"
                    className="text-blue-700 underline hover:text-blue-900"
                  >
                    عينتين ملخص ↗
                  </Link>
                </td>
                <td className="py-2.5 px-4 text-emerald-700">كل المحطات والـ {totalBankLessons} درس</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Real Question Bank Proof per Subject */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-black text-slate-900">
            📦 إيه اللي جوه الاشتراك فعلياً؟ ({totalBankQuestions} سؤال في {totalBankLessons} درس)
          </h2>
          <span className="text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            أرقام فعلية من بنك المنصة
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {subjectBankBreakdown.map((item) => {
            const lessonWord =
              item.lessons >= 3 && item.lessons <= 10 ? "دروس" : "درس";
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <span className="font-black text-slate-900 whitespace-nowrap">
                  {item.name}
                </span>
                <span className="font-bold text-blue-700 whitespace-nowrap">
                  {item.questions} سؤال ({item.lessons} {lessonWord})
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Zero-Risk 24-Hour Instant Free VIP Trial */}
      {!trialUsed && (
        <div className="bg-gradient-to-l from-emerald-950 via-slate-900 to-emerald-900 text-white rounded-3xl p-5 sm:p-6 shadow-lg border-2 border-emerald-400/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black bg-emerald-400 text-slate-950 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              متردد تدفع قبل ما تجرب؟
            </span>
            <span className="text-[11px] font-bold text-emerald-200">
              بدون تحويل • تفعيل لحظي على حسابك
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-black">
            جرّب اشتراك VIP الكامل مجاناً لمدة ٢٤ ساعة
          </h2>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            افتح كل امتحانات الأبواب، دفتر أخطائك، والـ {totalBankLessons} درس لمدة
            يوم كامل مجاناً — ولو حسّيت إنه فرّق في مذاكرتك فعلاً، اشترك بـ{" "}
            {settings.monthlyPriceEgp} ج.م.
          </p>
          {!hasRealAccountNow && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسمك"
                className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-400 focus:border-emerald-300 focus:outline-none"
              />
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01012345678"
                className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-400 text-right focus:border-emerald-300 focus:outline-none"
              />
              <select
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="rounded-xl bg-slate-800 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white focus:border-emerald-300 focus:outline-none"
              >
                {EGYPT_GOVERNORATES.map((g) => (
                  <option key={g.name} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                dir="ltr"
                value={accountPin}
                onChange={(e) =>
                  setAccountPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="كود سري ٤ أرقام"
                className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-400 text-right focus:border-emerald-300 focus:outline-none"
              />
            </div>
          )}
          <button
            type="button"
            disabled={activatingTrial}
            onClick={handleActivateFreeTrial}
            className="w-full px-6 py-3.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 text-slate-950 font-black text-sm transition"
          >
            {activatingTrial
              ? "جاري تفعيل الـ ٢٤ ساعة..."
              : "فعّل ٢٤ ساعة VIP مجاناً الآن ←"}
          </button>
          {!hasRealAccountNow && (
            <p className="text-[11px] font-bold text-emerald-200/90">
              🔒 رقمك لحفظ حسابك والدخول فقط — بدون أي رسائل دعائية أو مشاركة مع أي جهة.
            </p>
          )}
          {trialMsg && (
            <p
              className={`text-xs font-extrabold ${
                trialMsg.ok ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {trialMsg.text}
            </p>
          )}
        </div>
      )}

      {/* Beta / Gift Promo Code Instant Activation */}
      <div className="bg-indigo-50/70 rounded-3xl p-5 border-2 border-indigo-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-black text-indigo-950">
            🎟️ معاك كود دعوة أو كود تفعيل{" "}
            <span dir="ltr" className="inline-block">
              VIP
            </span>
            ؟
          </h2>
          <span className="text-[11px] font-black text-indigo-700 bg-white px-2.5 py-0.5 rounded-full border border-indigo-200">
            تفعيل فوري
          </span>
        </div>
        <form
          onSubmit={handleRedeemPromoCode}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            dir="ltr"
            value={promoCodeInput}
            onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
            placeholder="مثال: MEQYAS-BETA2027"
            className="flex-1 rounded-xl border-2 border-indigo-200 bg-white px-3.5 py-2.5 text-sm font-black tracking-wider text-center sm:text-left focus:border-indigo-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={redeemingPromo || promoCodeInput.trim().length < 4}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm transition whitespace-nowrap"
          >
            {redeemingPromo ? "جاري التفعيل..." : "تفعيل الكود الآن"}
          </button>
        </form>
        {promoMsg && (
          <p
            className={`text-xs font-extrabold ${
              promoMsg.ok ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {promoMsg.text}
          </p>
        )}
      </div>

      {/* Real Approved Student Reviews (Only shown when real approved reviews exist!) */}
      {approvedReviews.length > 0 && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base sm:text-lg font-black text-slate-900">
            آراء طلاب ٣ ثانوي حقيقيين جربوا «مِقياس» ({approvedReviews.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {approvedReviews.slice(0, 6).map((rev) => (
              <div
                key={rev.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-slate-900">
                      {rev.studentName}
                    </p>
                    <p className="text-[11px] font-bold text-slate-500">
                      {rev.stream} • {rev.governorate}
                    </p>
                  </div>
                  <span className="text-xs font-black text-amber-500">
                    {"★".repeat(rev.rating)}
                  </span>
                </div>
                <p className="text-xs text-slate-700 font-semibold leading-relaxed">
                  «{rev.comment}»
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Frequently Asked Questions (FAQ) right above Payment */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-3">
        <h2 className="text-base sm:text-lg font-black text-slate-900">
          الأسئلة الشائعة قبل الاشتراك (بصراحة ومن الآخر)
        </h2>
        <div className="divide-y divide-slate-100 text-xs sm:text-sm">
          {[
            {
              q: "هل الاشتراك بيتجدد تلقائياً أو بيسحب من محفظتي؟",
              a: "لأ إطلاقاً — الدفع يدوي بالكامل عن طريق فودافون كاش أو InstaPay، ومفيش أي تجديد تلقائي أو سحب بدون علمك.",
            },
            {
              q: "إزاي بيتم الاسترجاع خلال ٤٨ ساعة لو معجبنيش؟",
              a: "لو جرّبت الاشتراك وملاقيتش إنه فادك فعلاً، ابعتلنا رسالة واتساب على 01033667940 خلال ٤٨ ساعة من التفعيل وهنرجّعلك المبلغ كامل على نفس المحفظة أو InstaPay.",
            },
            {
              q: "هل الشعبة الأدبية متاحة حالياً؟",
              a: "حالياً «مِقياس» مخصّص لطلاب ٣ ثانوي علمي علوم وعلمي رياضة فقط (٥ مواد لكل شعبة — ٦ مواد إجمالاً بالمنصة)، عشان نضمن أعلى جودة علمية قبل التوسع لأدبي.",
            },
            {
              q: "لو غيرت موبايلي أو فتحت من اللابتوب.. اشتراكي هيروح؟",
              a: "أبداً! بتدخل بحساب جوجل أو رقم موبايلك + الكود السري من أي جهاز. فقط قاعدة الجهاز الواحد معناها إن لو فتحت على جهاز جديد الجلسة القديمة بتتقفل تلقائياً لحماية اشتراكك من التوزيع.",
            },
            {
              q: "إيه الفرق بين «مِقياس VIP» وفيديوهات يوتيوب المجانية؟",
              a: "يوتيوب فيه ساعات شرح طويلة بس مش بيقيسك ولا بيقولك إنت واقع فين! مِقياس بيديك تشخيص دقيق بالباب، أفخاخ امتحان الوزارة، محاكاة PhET التفاعلية، دفتر أخطائي التلقائي، وخطة إنقاذ ٧ أيام مرنة — والفيديو المقصوص مجرد أداة مساعدة سريعة جوه المحطة.",
            },
          ].map((item, idx) => (
            <details key={idx} className="py-3 group">
              <summary className="font-black text-slate-900 cursor-pointer list-none flex items-center justify-between gap-2">
                <span>{item.q}</span>
                <span className="text-blue-600 font-black text-base group-open:rotate-45 transition-transform">
                  +
                </span>
              </summary>
              <p className="text-slate-600 font-semibold leading-relaxed mt-2 pr-1">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>

      {/* Zero-Fee Vodafone Cash / InstaPay Form */}
      {!submitted ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="text-lg font-black text-slate-900">
              خطوة الدفع والتفعيل السريع ({amount} ج.م فقط)
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              <Clock className="w-3.5 h-3.5" />
              تفعيل خلال ١٥ دقيقة
            </span>
          </div>
          <p className="text-[11px] font-bold text-slate-500 mb-4">
            ساعات التفعيل اليومية: من ٩ صباحاً حتى ١٢ منتصف الليل (وأي طلب بعد
            منتصف الليل بيتفعّل أول حاجة الصبح وتتحسب مدة الاشتراك من لحظة التفعيل).
          </p>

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
                    ? "محفظة فودافون كاش (م. محمد كامل):"
                    : isInstapayLink
                    ? "رابط InstaPay المباشر (م. محمد كامل):"
                    : "عنوان InstaPay:"}
                </p>
                {isInstapayLink ? (
                  <p
                    className="text-xs sm:text-sm font-bold text-indigo-300 break-all mt-1"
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

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>كود سري لحماية حسابك VIP (٤ أرقام • إجباري)</span>
                </label>
                <input
                  type="password"
                  required
                  inputMode="numeric"
                  maxLength={4}
                  dir="ltr"
                  value={accountPin}
                  onChange={(e) =>
                    setAccountPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="اختار ٤ أرقام (مثال: 4820)"
                  className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                />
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
                : `تأكيد التحويل (${amount} ج.م) وطلب التفعيل خلال ١٥ دقيقة`}
            </button>

            <p className="text-[11px] text-center text-slate-500 font-semibold">
              بإرسال الطلب فأنت محمي بـ{" "}
              <Link
                href="/terms"
                className="text-blue-700 font-extrabold hover:underline"
              >
                ضمان الاسترداد ١٠٠٪ خلال ٤٨ ساعة وسياسة الخصوصية
              </Link>
              .
            </p>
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
            خلال <strong>١٥ دقيقة</strong>. تقدر تبعت سكرين التحويل على واتساب
            للتفعيل الفوري:
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <a
              href={toWhatsappUrl(
                supportPhone,
                `السلام عليكم م. محمد، سجلت طلب تفعيل على مِقياس باسم (${name}) ورقم (${phone}) بمبلغ ${amount} ج (${senderRef})`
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

      {/* Transparent Founder Attribution & Refund Guarantee (Zero fake testimonials!) */}
      <div className="rounded-3xl bg-white border-2 border-slate-200 p-6 space-y-3">
        <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
          <Award className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>شفافية كاملة: مين ورا «مِقياس» وإيه اللي بتاخده فعلياً؟</span>
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
          مؤسس ومشغّل المنصة: <strong>م. محمد كامل</strong> (رقم التواصل
          المباشر: <span dir="ltr">01033667940</span>). مش بنبيعلك «فيديوهات
          يوتيوب مجانية» — الفيديوهات ومحاكاة PhET أدوات مساعدة مجانية من
          أصحابها، أما قيمة اشتراك «مِقياس» الحقيقية فهي:{" "}
          <strong>
            تشخيص دقيق لكل باب ودرس + امتحانات متخصصة على كل باب لوحده + ملخصات
            «الزتونة وفخاخ الوزارة» لـ {totalBankLessons} محطة علاجية + خطة إنقاذ
            ٧ أيام + دفتر أخطاء تلقائي
          </strong>{" "}
          توفّرلك ساعات التوهان في المراجعة.
        </p>
        <div className="pt-1 flex flex-wrap items-center gap-4 text-xs font-extrabold">
          <Link href="/terms" className="text-blue-700 hover:underline">
            قراءة سياسة الاسترداد (٤٨ ساعة) والخصوصية ↗
          </Link>
          <a
            href="https://www.facebook.com/share/1CXRWAAxHg/"
            target="_blank"
            rel="noreferrer"
            className="text-slate-600 hover:text-blue-700 hover:underline"
          >
            صفحة مِقياس الرسمية على فيسبوك ↗
          </a>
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
