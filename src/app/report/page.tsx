"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Copy,
  Crown,
  LineChart,
  Lock,
  MapPin,
  MessageCircle,
  Share2,
  Trophy,
  X,
} from "lucide-react";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import CollegeForecastCard from "@/components/CollegeForecastCard";
import StudyPlanWidget from "@/components/StudyPlanWidget";
import { SUBJECT_WEIGHTS_320 } from "@/lib/collegePredictor";
import { calculateRealRanking } from "@/lib/diagnosticEngine";
import { getActiveMistakes } from "@/lib/mistakesStore";
import {
  getAdminSettings,
  getAllAttempts,
  getCurrentStudent,
  getMyAttempts,
} from "@/lib/platformStore";
import { ExamAttempt, StudentProfile } from "@/types/platform";

export default function ProgressReportPage() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [myAttempts, setMyAttempts] = useState<ExamAttempt[]>([]);
  const [allAttempts, setAllAttempts] = useState<ExamAttempt[]>([]);
  const [useBenchmark, setUseBenchmark] = useState(true);
  const [copiedParentMsg, setCopiedParentMsg] = useState(false);
  const [showParentModal, setShowParentModal] = useState(false);
  const [activeMistakesCount, setActiveMistakesCount] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewSent, setReviewSent] = useState(false);
  const [reviewError, setReviewError] = useState("");

  useEffect(() => {
    setStudent(getCurrentStudent());
    setMyAttempts(getMyAttempts());
    setAllAttempts(getAllAttempts());
    setUseBenchmark(getAdminSettings().useBenchmarkCohort);
    setActiveMistakesCount(getActiveMistakes().length);
  }, []);

  const isPremium = student?.isPremium ?? false;
  const attempts = myAttempts;
  const currentStream = student?.stream || attempts[0]?.stream || "science_bio";
  const activeSubjects = SUBJECTS_META.filter(
    (s) => s.available && s.streams.includes(currentStream)
  );

  if (attempts.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm">
          <LineChart className="w-12 h-12 text-blue-600 mx-auto mb-3" />
          <h1 className="text-xl font-black text-slate-900 mb-2">
            لسه مفيش تقرير مسجل ليك
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mb-6">
            ادخل أول امتحان تشخيصي مجاني (١٥ دقيقة) وهنبني لك خريطة مستواك
            وترتيبك في محافظتك في كل مادة.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white font-black text-sm"
          >
            <span>ابدأ أول امتحان تشخيصي الآن</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const latestBySubject = activeSubjects.map((subj) => {
    const subAttempts = attempts.filter((a) => a.subjectId === subj.id);
    const latest = subAttempts[0] || null;
    const rankInfo = latest
      ? calculateRealRanking({
          governorate: latest.governorate,
          subjectId: subj.id,
          score: latest.score,
          total: latest.total,
          storedAttempts: allAttempts,
          useBenchmarkCohort: useBenchmark,
        })
      : null;
    return { subj, latest, count: subAttempts.length, rankInfo };
  });

  const buildParentReportText = () => {
    const stuName = student?.name || attempts[0].studentName;
    const gov = student?.governorate || attempts[0].governorate;
    const lines = [
      `📊 تقرير مستوى الطالب (${stuName}) على منصة «مِقياس» — محافظة ${gov}:`,
    ];
    for (const item of latestBySubject) {
      if (!item.latest || !item.rankInfo) continue;
      const pct = Math.round((item.latest.score / item.latest.total) * 100);
      lines.push(
        `• ${item.subj.name}: ${item.latest.score}/${item.latest.total} (${pct}%) — المركز #${item.rankInfo.rank} من ${item.rankInfo.totalParticipants} طالب.`
      );
    }
    lines.push("تم تحديد الدروس التي تحتاج تقوية وخطة علاجها على المنصة.");
    return lines.join("\n");
  };

  const parentReportText = buildParentReportText();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/10 text-emerald-300 px-3 py-1 rounded-full">
            <MapPin className="w-3.5 h-3.5" />
            تقرير التطور والترتيب • محافظة{" "}
            {student?.governorate || attempts[0].governorate}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            ملف مستوى: {student?.name || attempts[0].studentName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            إجمالي الاختبارات المحلولة: {attempts.length} اختبار (
            {latestBySubject.filter((i) => Boolean(i.latest)).length} من{" "}
            {latestBySubject.length} مواد في شعبتك)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowParentModal(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shrink-0 transition"
        >
          <Share2 className="w-4 h-4" />
          <span>نسخ التقرير لولي الأمر (واتساب)</span>
        </button>
      </div>

      {/* Show 320/College Forecast ONLY after testing >= 3 subjects (with official Ministry weights: Arabic 80, others 60)! */}
      {(() => {
        const testedLatest = latestBySubject
          .map((item) => item.latest)
          .filter((a): a is ExamAttempt => Boolean(a));
        const weightedEarned = testedLatest.reduce((s, a) => {
          const w = SUBJECT_WEIGHTS_320[a.subjectId] ?? 60;
          const pct = a.total > 0 ? a.score / a.total : 0;
          return s + pct * w;
        }, 0);
        const weightedTotal = testedLatest.reduce(
          (s, a) => s + (SUBJECT_WEIGHTS_320[a.subjectId] ?? 60),
          0
        );
        const avgPct =
          weightedTotal > 0
            ? Math.round((weightedEarned / weightedTotal) * 1000) / 10
            : 0;

        if (testedLatest.length < 3) {
          return (
            <div className="bg-white rounded-3xl p-6 border-2 border-slate-200 shadow-sm space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  ملخص إتقانك الحالي ({testedLatest.length} من {activeSubjects.length} مواد)
                </h2>
                <span className="text-sm font-black bg-blue-50 text-blue-700 px-3 py-1 rounded-full">
                  متوسط المواد المختبَرة (مرجّح): {avgPct}%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 font-semibold leading-relaxed">
                امتحن <strong>٣ مواد على الأقل</strong> عشان يظهرلك مؤشر المجموع الاسترشادي من ٣٢٠ وتوقعات التنسيق بدقة بدون أرقام مبالغ فيها.
              </p>
            </div>
          );
        }

        return (
          <CollegeForecastCard
            score={weightedEarned}
            total={weightedTotal}
            stream={currentStream}
            studentName={student?.name || attempts[0].studentName}
            isPremium={isPremium}
            testedSubjectsCount={testedLatest.length}
            totalStreamSubjects={activeSubjects.length}
          />
        );
      })()}

      {/* Mistakes Notebook & Summaries Quick Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href="/mistakes"
          className="block rounded-3xl bg-rose-50 hover:bg-rose-100/80 border-2 border-rose-200 p-5 transition"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <BookMarked className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-rose-950">
                  دفتر أخطائي ({activeMistakesCount} خطأ نشط)
                </h2>
                <p className="text-xs font-bold text-rose-800">
                  راجع أخطاءك والأسئلة المتروكة وامتحن نفسك فيها.
                </p>
              </div>
            </div>
            <ArrowLeft className="w-5 h-5 text-rose-700 shrink-0" />
          </div>
        </Link>

        <Link
          href="/summaries"
          className="block rounded-3xl bg-indigo-50 hover:bg-indigo-100/80 border-2 border-indigo-200 p-5 transition"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-indigo-950">
                  مكتبة الملخصات والفيديوهات
                </h2>
                <p className="text-xs font-bold text-indigo-800">
                  قوانين وأفخاخ الوزارة لـ ٥ مواد لكل شعبة (٦ مواد بالمنصة).
                </p>
              </div>
            </div>
            <ArrowLeft className="w-5 h-5 text-indigo-700 shrink-0" />
          </div>
        </Link>
      </div>

      {/* 7-Day Flexible Rescue Study Plan */}
      <StudyPlanWidget />

      {/* Subject-by-Subject Radar Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {latestBySubject.map(({ subj, latest, rankInfo }) => (
          <div
            key={subj.id}
            className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-black text-lg text-slate-900">{subj.name}</h2>
                {latest ? (
                  <span className="text-xs font-black bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full">
                    {Math.round((latest.score / latest.total) * 100)}%
                  </span>
                ) : (
                  <span className="text-xs font-bold bg-slate-100 text-slate-500 px-2.5 py-0.5 rounded-full">
                    لم يُختبر بعد
                  </span>
                )}
              </div>

              {latest && rankInfo ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>
                        المركز #{rankInfo.rank} من {rankInfo.totalParticipants}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      آخر درجة: {latest.score} من {latest.total}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-extrabold text-slate-500 mb-1.5">
                      حالة أضعف ٣ دروس:
                    </p>
                    <div className="space-y-1.5">
                      {latest.weakestThreeLessonIds.map((lid) => {
                        const lb = latest.lessonBreakdown.find(
                          (b) => b.lessonId === lid
                        );
                        if (!lb) return null;
                        return (
                          <div
                            key={lid}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="truncate font-semibold text-slate-700 max-w-[175px]">
                              {lb.lessonTitle}
                            </span>
                            {lb.remedialCompleted ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                تم علاجه
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                يحتاج علاج
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed py-4">
                  لسه ممتحنتش تشخيص {subj.name}. ادخل الامتحان المجاني (١٥ دقيقة)
                  عشان تكمل خريطة مستواك.
                </p>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100">
              {latest ? (
                <Link
                  href={`/results/${latest.id}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-bold text-xs transition"
                >
                  <span>فتح تفاصيل التشخيص والعلاج</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <Link
                  href={`/?subject=${subj.id}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition"
                >
                  <span>ابدأ تشخيص {subj.name}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Detailed Weekly Trend & Exam History (VIP Feature) */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-black text-base sm:text-lg text-slate-900">
            سجل تطور الامتحانات التفصيلي وتوصيات الأسبوع
          </h2>
          {!isPremium && (
            <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full">
              <Crown className="w-3.5 h-3.5" />
              ميزة VIP
            </span>
          )}
        </div>

        {isPremium ? (
          <div className="space-y-3">
            {attempts.map((a) => {
              const meta = SUBJECTS_META.find((s) => s.id === a.subjectId);
              return (
                <Link
                  key={a.id}
                  href={`/results/${a.id}`}
                  className="p-4 rounded-2xl bg-slate-50 hover:bg-blue-50/50 border border-slate-200 flex items-center justify-between transition"
                >
                  <div>
                    <p className="font-black text-sm text-slate-900">
                      امتحان تشخيص {meta?.name} • محافظة {a.governorate}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      الوقت المستغرق: {Math.max(1, Math.round(a.timeTakenSeconds / 60))}{" "}
                      دقيقة • أضعف الدروس المكتشفة: {a.weakestThreeLessonIds.length}
                    </p>
                  </div>
                  <span className="font-black text-base text-blue-700">
                    {a.score}/{a.total}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center">
            <Lock className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            <p className="font-extrabold text-sm text-slate-800 mb-1">
              سجل تتبع الترتيب الأسبوعي وخطة المذاكرة التفصيلية مقفول
            </p>
            <p className="text-xs text-slate-500 mb-4">
              اشترك في الباقة الكاملة لمتابعة تطور ترتيبك أسبوع بأسبوع مع فتح كل
              الملخصات والامتحانات الذكية.
            </p>
            <Link
              href="/subscribe"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm"
            >
              <Crown className="w-4 h-4 text-amber-300" />
              <span>تفعيل الباقة الكاملة</span>
            </Link>
          </div>
        )}
      </div>

      {/* Real Student Review Box (Helps build authentic Beta testimonials) */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-slate-200 shadow-sm space-y-3">
        <h2 className="font-black text-base text-slate-900">
          ⭐ شاركنا رأيك الصريح في «مِقياس»
        </h2>
        {reviewSent ? (
          <p className="text-xs sm:text-sm font-black text-emerald-700 bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl">
            ✓ شكراً لتقييمك الحقيقي! هيتم مراجعته ونشره عشان يساعد باقي طلاب دفعة ٢٠٢٧.
          </p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setReviewError("");
              if (reviewText.trim().length < 10) {
                setReviewError("اكتب رأيك في سطر واحد على الأقل (١٠ حروف).");
                return;
              }
              const res = await fetch("/api/public/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "submit_review",
                  review: {
                    studentName: student?.name || attempts[0]?.studentName || "طالب ٣ ثانوي",
                    governorate: student?.governorate || attempts[0]?.governorate || "القاهرة",
                    stream: currentStream,
                    rating: reviewRating,
                    comment: reviewText.trim(),
                  },
                }),
              });
              const data = (await res.json()) as { ok?: boolean; error?: string };
              if (!res.ok || !data.ok) {
                setReviewError(data.error || "تعذر إرسال التقييم.");
                return;
              }
              setReviewSent(true);
            }}
            className="space-y-3"
          >
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className={`text-2xl transition ${
                    star <= reviewRating ? "text-amber-400" : "text-slate-200"
                  }`}
                  aria-label={`تقييم ${star} من ٥`}
                >
                  ★
                </button>
              ))}
              <span className="text-xs font-bold text-slate-500 mr-2">
                ({reviewRating} / ٥)
              </span>
            </div>
            <textarea
              rows={2}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="إيه أكتر حاجة فادتك أو محتاجة تتحسن في مِقياس؟"
              className="w-full rounded-2xl border-2 border-slate-200 p-3 text-xs sm:text-sm font-semibold focus:border-blue-600 focus:outline-none"
            />
            {reviewError && (
              <p className="text-xs font-bold text-rose-600">{reviewError}</p>
            )}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs transition"
            >
              إرسال رأيي الحقيقي
            </button>
          </form>
        )}
      </div>

      {/* Parent Report Preview Modal */}
      {showParentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                معاينة تقرير ولي الأمر قبل الإرسال
              </h3>
              <button
                type="button"
                onClick={() => setShowParentModal(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 max-h-64 overflow-y-auto leading-relaxed">
              {parentReportText}
            </pre>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(parentReportText);
                  setCopiedParentMsg(true);
                  setTimeout(() => setCopiedParentMsg(false), 2500);
                }}
                className="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4" />
                <span>{copiedParentMsg ? "تم النسخ ✓" : "نسخ النص"}</span>
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  parentReportText
                )}`}
                target="_blank"
                rel="noreferrer"
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال عبر واتساب</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
