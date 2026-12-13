"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Crown,
  Gift,
  Lock,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import {
  generateReferralCode,
  getCurrentStudent,
  getReferredFriends,
  getStudentRewardEntitlements,
  saveCurrentStudent,
  syncWithCloudServer,
} from "@/lib/platformStore";
import { StudentProfile } from "@/types/platform";

export default function RewardsPage() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [friends, setFriends] = useState<
    Array<{ name: string; createdAt: string }>
  >([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadState = () => {
    let cur = getCurrentStudent();
    if (cur && !cur.referralCode) {
      cur = { ...cur, referralCode: generateReferralCode(cur.id) };
      saveCurrentStudent(cur);
    }
    setStudent(cur);
    setFriends(getReferredFriends());
  };

  useEffect(() => {
    loadState();
    syncWithCloudServer().then(() => loadState());
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await syncWithCloudServer();
    loadState();
    setRefreshing(false);
  };

  const entitlements = getStudentRewardEntitlements(student);
  const refCount = entitlements.referrals;
  const progressPct = Math.min(100, Math.round((refCount / 5) * 100));

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://meqyas.app";
  const myCode = student?.referralCode || "";
  const inviteLink = myCode
    ? `${origin}/?ref=${encodeURIComponent(myCode)}&gov=${encodeURIComponent(
        student?.governorate || "القاهرة"
      )}`
    : origin;

  const whatsappMessage = `🔥 بتحداك في امتحان تشخيص ٣ ثانوي على منصة «مِقياس»!\n٢٠ سؤال في ١٥ دقيقة من غير تسجيل ممل، وهتعرف ترتيبك الحقيقي وسط طلاب محافظة ${
    student?.governorate || "محافظتك"
  } وأضعف ٣ دروس عندك وعلاجهم بـ PhET وفيديو المدرس بالظبط.\nادخل من لينك التحدي بتاعي وشوف هتجيب أعلى مني ولا لأ:\n${inviteLink}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    whatsappMessage
  )}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const milestones = [
    {
      target: 1,
      title: "المستوى ١: دعوة صديق واحد",
      reward: "فتح المحطة العلاجية رقم ٢ لمادة واحدة (لمرة واحدة)",
      unlocked: refCount >= 1 || entitlements.isPremium,
    },
    {
      target: 3,
      title: "المستوى ٢: دعوة ٣ أصدقاء",
      reward: "خصم ١٥ ج.م على الباقة الشهرية (أو فتح باب إضافي واحد للمعاينة)",
      unlocked: refCount >= 3 || entitlements.isPremium,
    },
    {
      target: 5,
      title: "المستوى ٣: دعوة ٥ أصدقاء",
      reward: "خصم ٢٥ ج.م على باقة الـ ٣ شهور الكاملة VIP",
      unlocked: refCount >= 5 || entitlements.isPremium,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20 space-y-6">
      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-blue-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-black bg-amber-400 text-slate-950 px-3 py-1 rounded-full">
            <Gift className="w-3.5 h-3.5" />
            نظام المشاركة والمكافآت المجانية
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1 text-xs font-bold bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full transition"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>تحديث عداد صحابك</span>
          </button>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black mb-2">
          شارك لينك التحدي مع صحابك.. واكسب مكافآت وخصومات!
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed mb-6">
          ابعت لينكك الشخصي لجروب درسك أو صحابك على الواتساب؛ كل صاحب يخلص
          امتحان تشخيصي (١٥ دقيقة) من لينكك بيتحسبلك فوراً وبيفتحلك مميزات
          مدفوعة مجاناً!
        </p>

        {/* Progress Bar toward 5 Friends = 7 Days VIP */}
        <div className="bg-white/10 backdrop-blur rounded-2xl p-4 sm:p-5 border border-white/15">
          <div className="flex items-center justify-between text-xs sm:text-sm font-black mb-2">
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-300" />
              <span>أصدقاء أتمّوا التحدي من لينكك: {refCount} / 5</span>
            </span>
            <span className="text-amber-300">{progressPct}%</span>
          </div>
          <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-amber-400 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-300 mt-2">
            {refCount >= 5
              ? "🎉 مبروك! وصلت لـ ٥ أصدقاء ولك خصم ٢٥ ج.م على باقة الـ ٣ شهور!"
              : refCount >= 3
              ? `مبروك خصم ١٥ ج.م على الشهري! فاضلك ${5 - refCount} أصدقاء لخصم ٢٥ ج.م على باقة الـ ٣ شهور.`
              : `فاضلك ${Math.max(1, 5 - refCount)} أصدقاء للوصول لأعلى خصم (٢٥ ج.م على باقة الـ ٣ شهور)!`}
          </p>
        </div>
      </div>

      {/* Personal Referral Link Box */}
      {!student ? (
        <div className="bg-white rounded-3xl p-7 border-2 border-blue-200 text-center">
          <Sparkles className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h2 className="text-lg font-black text-slate-900 mb-2">
            خد أول امتحان تشخيصي عشان يطلعلك كود الدعوة بتاعك!
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mb-5">
            أول ما تخلص امتحان ١٥ دقيقة وتسجل رقمك هيطلعلك لينك التحدي الخاص بيك
            تشاركه مع صحابك.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm"
          >
            <span>ابدأ الامتحان المجاني الآن</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-6 border-2 border-emerald-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-base sm:text-lg text-slate-900">
                لينك الدعوة الشخصي بتاعك
              </h2>
              <p className="text-xs text-slate-500">
                كودك المميز:{" "}
                <strong className="text-indigo-700" dir="ltr">
                  {myCode}
                </strong>
              </p>
            </div>
            <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full">
              الدعوة تتحسب فور إنهاء صديقك للامتحان
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              readOnly
              dir="ltr"
              value={inviteLink}
              className="flex-1 rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-3 text-xs sm:text-sm font-bold text-slate-800"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shrink-0 transition"
            >
              <Copy className="w-4 h-4" />
              <span>{copiedLink ? "تم نسخ اللينك!" : "نسخ اللينك"}</span>
            </button>
          </div>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition"
          >
            <MessageCircle className="w-5 h-5" />
            <span>ابعت التحدي فوراً على جروب الواتساب</span>
          </a>
        </div>
      )}

      {/* 3 Milestone Reward Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {milestones.map((m) => (
          <div
            key={m.target}
            className={`rounded-3xl p-5 border-2 transition ${
              m.unlocked
                ? "border-emerald-400 bg-emerald-50/50"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className={`text-xs font-black px-2.5 py-1 rounded-full ${
                  m.unlocked
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {m.target} {m.target === 1 ? "صديق" : "أصدقاء"}
              </span>
              {m.unlocked ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <Lock className="w-4 h-4 text-slate-400" />
              )}
            </div>
            <h3 className="font-black text-sm sm:text-base text-slate-900 mb-1.5">
              {m.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">{m.reward}</p>
            <div className="mt-4 pt-3 border-t border-slate-200/70 text-xs font-black">
              {m.unlocked ? (
                <span className="text-emerald-700">✓ مفتوحة في حسابك الآن</span>
              ) : (
                <span className="text-slate-500">
                  {(() => {
                    const left = Math.max(1, m.target - refCount);
                    if (left === 1) return "متبقي صديق واحد";
                    if (left === 2) return "متبقي صديقان";
                    return `متبقي ${left} أصدقاء`;
                  })()}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Friends Who Joined List */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-black text-base text-slate-900">
            أصدقاؤك الذين قبلوا التحدي ({friends.length})
          </h2>
          {!entitlements.isPremium && (
            <Link
              href="/subscribe"
              className="inline-flex items-center gap-1 text-xs font-black text-amber-700 hover:underline"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>أو فعّل VIP فوراً بدون انتظار</span>
            </Link>
          )}
        </div>

        {friends.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 py-4 text-center">
            لسه مفيش حد امتحن من لينكك — ابعته دلوقتي في جروب الدرس وهتلاقي
            أسماء صحابك بتظهر هنا أول ما يخلصوا!
          </p>
        ) : (
          <div className="space-y-2">
            {friends.map((f, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between text-xs sm:text-sm"
              >
                <span className="font-black text-slate-900">
                  ✓ {f.name} أتم الاختبار التشخيصي
                </span>
                <span className="text-emerald-700 font-bold text-xs">
                  تم احتساب المكافأة
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
