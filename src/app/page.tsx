"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Flame,
  Lock,
  MapPin,
  Sparkles,
  Target,
  Trophy,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { EGYPT_GOVERNORATES } from "@/data/egyptGovernorates";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  captureIncomingReferralCode,
  ExamScope,
  getCurrentStudent,
} from "@/lib/platformStore";
import { StreamType, SubjectId } from "@/types/platform";

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [governorate, setGovernorate] = useState<string>("القاهرة");
  const [stream, setStream] = useState<StreamType>("science_bio");
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>("physics");
  const [scope, setScope] = useState<ExamScope>("full");
  const [invitedByCode, setInvitedByCode] = useState<string | null>(null);

  useEffect(() => {
    const saved = getCurrentStudent();
    if (saved) {
      setGovernorate(saved.governorate);
      setStream(saved.stream);
    }
    // Ad & Challenge Deep-Link overrides (?gov=الدقهلية&subject=chemistry&ref=MQ-XXXXX)
    const qGov = searchParams.get("gov");
    const qSub = searchParams.get("subject") as SubjectId | null;
    const qStream = searchParams.get("stream") as StreamType | null;
    const qRef = searchParams.get("ref");

    if (qRef && qRef.toUpperCase().startsWith("MQ-")) {
      captureIncomingReferralCode(qRef);
      setInvitedByCode(qRef.toUpperCase());
    }

    if (qGov && EGYPT_GOVERNORATES.some((g) => g.name === qGov)) {
      setGovernorate(qGov);
    }
    if (qStream === "science_bio" || qStream === "science_math") {
      setStream(qStream);
    }
    if (qSub && ["physics", "chemistry", "arabic"].includes(qSub)) {
      setSelectedSubject(qSub);
    }
  }, [searchParams]);

  const visibleSubjects = SUBJECTS_META.filter((s) =>
    s.streams.includes(stream)
  );

  const handleStartExam = () => {
    const params = new URLSearchParams({
      gov: governorate,
      stream,
      scope,
    });
    router.push(`/exam/${selectedSubject}?${params.toString()}`);
  };

  return (
    <div className="pb-16">
      {/* Hero + Zero-Friction Exam Launcher */}
      <section className="bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 text-white pt-10 pb-14 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-bold px-3.5 py-1.5 rounded-full mb-5">
            <Flame className="w-4 h-4 text-amber-400" />
            <span>بدون تسجيل مسبق • ٢٠ سؤال في ١٥ دقيقة • تشخيص فوري</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black leading-tight mb-4">
            منصة مش بتشرح..{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-l from-amber-400 to-blue-400">
              بتقيس مستواك الحقيقي
            </span>
          </h1>

          <p className="text-slate-300 text-sm sm:text-lg max-w-2xl mx-auto leading-relaxed mb-8">
            حِل امتحان تشخيصي مجاني في ١٥ دقيقة، اعرف{" "}
            <strong className="text-white">ترتيبك الحقيقي في محافظتك</strong>،
            واكتشف{" "}
            <strong className="text-rose-300">الـ ٣ دروس بالتحديد</strong> اللي
            بيضيعوا منك درجات، وخد علاجهم فوراً.
          </p>

          {/* Zero-Friction Start Box */}
          {invitedByCode && (
            <div className="max-w-2xl mx-auto mb-4 p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs sm:text-sm font-extrabold">
              🔥 صديقك دعاك لتحدي «مِقياس»! خلّص الامتحان في ١٥ دقيقة عشان تشوف
              ترتيبك مقارنة بيه ويكسب هو مكافأته.
            </div>
          )}

          <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-7 shadow-2xl border border-slate-200 text-right max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-blue-600" />
                <h2 className="font-extrabold text-base sm:text-lg">
                  ابدأ اختبار التشخيص المجاني فوراً
                </h2>
              </div>
              <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200">
                مجاناً ١٠٠٪
              </span>
            </div>

            {/* Step 1: Governorate & Stream */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  ١. اختار محافظتك (لحساب ترتيبك فيها)
                </label>
                <div className="relative">
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="w-full appearance-none rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    {EGYPT_GOVERNORATES.map((g) => (
                      <option key={g.name} value={g.name}>
                        محافظة {g.name}
                      </option>
                    ))}
                  </select>
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  ٢. اختار الشعبة
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStream("science_bio")}
                    className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition ${
                      stream === "science_bio"
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    علمي علوم
                  </button>
                  <button
                    type="button"
                    onClick={() => setStream("science_math")}
                    className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition ${
                      stream === "science_math"
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    علمي رياضة
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2: Subject Picker */}
            <div className="mb-6">
              <label className="block text-xs font-bold text-slate-600 mb-2">
                ٣. اختار المادة اللي عايز تقيس مستواك فيها دلوقتي
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleSubjects.map((subj) => {
                  const isSelected = selectedSubject === subj.id;
                  return (
                    <button
                      key={subj.id}
                      type="button"
                      disabled={!subj.available}
                      onClick={() => subj.available && setSelectedSubject(subj.id)}
                      className={`text-right p-3.5 rounded-2xl border-2 transition relative ${
                        !subj.available
                          ? "border-slate-100 bg-slate-50/70 opacity-65 cursor-not-allowed"
                          : isSelected
                          ? "border-blue-600 bg-blue-50/70 shadow-sm"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-black text-sm sm:text-base text-slate-900">
                          {subj.name}
                        </span>
                        {subj.available ? (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isSelected
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            ٢٠ سؤال • ١٥ د
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                            <Lock className="w-3 h-3" />
                            قريباً
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {subj.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Curriculum Scope */}
            <div className="mb-6">
              <label className="block text-xs font-bold text-slate-600 mb-2">
                ٤. نطاق التشخيص (٢٠ سؤال في ١٥ دقيقة)
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setScope("full")}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition ${
                    scope === "full"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  المنهج كامل (كل الأبواب)
                </button>
                <button
                  type="button"
                  onClick={() => setScope("part1")}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition ${
                    scope === "part1"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  الأبواب الأولى فقط (نصف المنهج)
                </button>
              </div>
            </div>

            {/* Start CTA */}
            <button
              type="button"
              onClick={handleStartExam}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-l from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-base sm:text-lg shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2.5 transition transform active:scale-[0.99]"
            >
              <span>ابدأ امتحان المحافظة الآن (١٥ دقيقة)</span>
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-slate-500 font-semibold">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                ١٥ دقيقة فقط
              </span>
              <span className="inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                ترتيب حقيقي في محافظة {governorate}
              </span>
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                تشخيص أضعف ٣ دروس
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* How the Loop Works */}
      <section className="max-w-5xl mx-auto px-4 pt-12">
        <div className="text-center mb-8">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">
            حلقة «مِقياس» في ٥ خطوات بس
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            بدل ما تضيع ١٠ ساعات في شرح دروس إنت أصلاً عارفها
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {[
            {
              step: "١",
              title: "امتحان ١٥ دقيقة",
              desc: "٢٠ سؤال متوزعين بذكاء على دروس المادة من غير تسجيل ممل.",
            },
            {
              step: "٢",
              title: "ترتيبك في محافظتك",
              desc: "تعرف مركزك الحقيقي وسط زمايلك اللي امتحنوا معاك في نفس المحافظة.",
            },
            {
              step: "٣",
              title: "كشف أضعف ٣ دروس",
              desc: "نحددلك بالاسم الـ ٣ دروس اللي بيضيعوا منك درجات.",
            },
            {
              step: "٤",
              title: "علاج + PhET + امتحان",
              desc: "مقطع الفيديو على قد غلطتك بالظبط + محاكاة PhET التفاعلية وامتحان تاني.",
            },
            {
              step: "٥",
              title: "تريكات وملخصات المنهج",
              desc: "كروت القوانين وأفخاخ الثانوية العامة وامتحانات علاجية بلا حدود.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-black text-sm flex items-center justify-center mb-3">
                {item.step}
              </div>
              <h3 className="font-extrabold text-sm text-slate-900 mb-1">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Free vs Paid Comparison */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-3xl p-6 border border-slate-200">
            <span className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
              المجاني لكل طالب
            </span>
            <h3 className="text-lg font-black mt-3 mb-4">
              امتحان التشخيص والترتيب وأول درس علاجي
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {[
                "امتحان تشخيصي مجاني في كل مادة (٢٠ سؤال / ١٥ دقيقة)",
                "ترتيبك الحقيقي وسط طلاب محافظتك وعددهم الفعلي",
                "تحديد أضعف ٣ دروس عندك بالدرجات والنسب",
                "تجربة العلاج الكاملة لأضعف درس (فيديو + PhET + امتحان تحسن)",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-6 border border-indigo-800 shadow-xl">
            <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-400 text-slate-950 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              الباقة المدفوعة (تقفيل الثغرات)
            </span>
            <h3 className="text-lg font-black mt-3 mb-4">
              ملخصات التريكات + امتحانات لا نهائية + التقرير
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-200">
              {[
                "فتح علاج كل الدروس اللي واقع فيها في كل المواد",
                "كروت تلخيصات المنهج وقوانين الحل السريع وأفخاخ الامتحانات",
                "امتحانات علاجية غير محدودة بتتولد على نقط ضعفك لحد ما تقفلها",
                "تقرير تطور مستواك وترتيبك الأسبوعي في محافظتك",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-600">
          جاري تحميل منصة مِقياس...
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
