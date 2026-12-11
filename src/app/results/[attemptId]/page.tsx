"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Lock,
  MapPin,
  PlayCircle,
  Share2,
  Trophy,
  Users,
  XCircle,
  Image as ImageIcon,
  Repeat,
  LineChart,
} from "lucide-react";
import RankShareCardModal from "@/components/RankShareCardModal";
import CollegeForecastCard from "@/components/CollegeForecastCard";
import { getSubjectMeta } from "@/data/curriculumIndex";
import { calculateRealRanking } from "@/lib/diagnosticEngine";
import {
  generateReferralCode,
  getAdminSettings,
  getAllAttempts,
  getAllQuestions,
  getAttemptById,
  getCurrentStudent,
  getStudentRewardEntitlements,
} from "@/lib/platformStore";
import { ExamAttempt, StudentProfile } from "@/types/platform";

export default function ResultsDiagnosisPage() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params.attemptId;

  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [allAttempts, setAllAttempts] = useState<ExamAttempt[]>([]);
  const [useBenchmark, setUseBenchmark] = useState(true);
  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const [showAnswersReview, setShowAnswersReview] = useState(false);
  const [showImageCard, setShowImageCard] = useState(false);

  useEffect(() => {
    setAttempt(getAttemptById(attemptId));
    setStudent(getCurrentStudent());
    setAllAttempts(getAllAttempts());
    setUseBenchmark(getAdminSettings().useBenchmarkCohort);
  }, [attemptId]);

  const ranking = useMemo(() => {
    if (!attempt) return null;
    return calculateRealRanking({
      governorate: attempt.governorate,
      subjectId: attempt.subjectId,
      score: attempt.score,
      total: attempt.total,
      storedAttempts: allAttempts,
      useBenchmarkCohort: useBenchmark,
    });
  }, [allAttempts, attempt, useBenchmark]);

  if (!attempt || !ranking) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="font-bold text-slate-600 mb-4">
          لم يتم العثور على نتيجة هذا الامتحان.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm"
        >
          العودة للصفحة الرئيسية
        </Link>
      </div>
    );
  }

  const subjectMeta = getSubjectMeta(attempt.subjectId);
  const entitlements = getStudentRewardEntitlements(student);
  const isPremium = entitlements.isPremium;
  const myRefCode =
    student?.referralCode || generateReferralCode(student?.id || attempt.id);
  const scorePercent =
    attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;

  // Weakest 3 lessons in exact order
  const weakestThree = attempt.weakestThreeLessonIds
    .map((id) => attempt.lessonBreakdown.find((b) => b.lessonId === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const nextAccessibleLesson = weakestThree.find(
    (lesson, index) =>
      !lesson.remedialCompleted && (isPremium || index < entitlements.unlockedWeakLessonsCount)
  );
  const nextLockedLesson = weakestThree.find(
    (lesson, index) =>
      !lesson.remedialCompleted && !isPremium && index >= entitlements.unlockedWeakLessonsCount
  );
  const additionalWeaknesses = weakestThree.filter(
    (lesson) => lesson.lessonId !== nextAccessibleLesson?.lessonId
  );

  const allSubjectDiag = getAllQuestions(attempt.subjectId).filter(
    (q) => q.phase === "diagnostic"
  );
  const subjectQuestions = attempt.questionIds
    ? attempt.questionIds
        .map((id) => allSubjectDiag.find((q) => q.id === id))
        .filter((q): q is NonNullable<typeof q> => Boolean(q))
    : allSubjectDiag.slice(0, 20);

  const handleShareChallenge = async () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://meqyas.app";
    const text = `🔥 جبت ${attempt.score}/${attempt.total} في امتحان تشخيص ${
      subjectMeta?.name
    } على منصة «مِقياس»، وترتيبي الـ ${ranking.rank} ${
      ranking.mode === "governorate"
        ? `على محافظة ${attempt.governorate} من أصل ${ranking.totalParticipants} طالب`
        : `على الجمهورية من أصل ${ranking.totalParticipants} طالب`
    }!\nاتحداك تكسر رقمي في ١٥ دقيقة من غير تسجيل:\n${origin}/?gov=${encodeURIComponent(
      attempt.governorate
    )}&subject=${attempt.subjectId}&ref=${encodeURIComponent(myRefCode)}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: "تحدي مِقياس", text });
      } else {
        await navigator.clipboard.writeText(text);
        setCopiedChallenge(true);
        setTimeout(() => setCopiedChallenge(false), 3000);
      }
    } catch {
      await navigator.clipboard.writeText(text);
      setCopiedChallenge(true);
      setTimeout(() => setCopiedChallenge(false), 3000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-7 pb-20 space-y-6">
      {/* 1. Score & Real Governorate Ranking Hero Card */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/10 text-blue-200 px-3 py-1 rounded-full">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            {subjectMeta?.name} • محافظة {attempt.governorate}
          </span>
          <span className="text-xs text-slate-300 font-semibold">
            الطالب: {attempt.studentName}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Score Box */}
          <div>
            <p className="text-xs font-bold text-slate-400 mb-1">
              نتيجتك في الاختبار التشخيصي
            </p>
            <div className="flex items-baseline gap-3">
              <span className="text-5xl sm:text-6xl font-black text-white">
                {attempt.score}
                <span className="text-2xl text-slate-400">/{attempt.total}</span>
              </span>
              <span
                className={`text-sm font-black px-3 py-1 rounded-full ${
                  scorePercent >= 75
                    ? "bg-emerald-500/20 text-emerald-300"
                    : scorePercent >= 50
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {scorePercent}%
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-2">
              تفوقت على{" "}
              <strong className="text-amber-400">{ranking.percentile}%</strong>{" "}
              من الطلاب الذين خاضوا نفس الاختبار.
            </p>
          </div>

          {/* Governorate Rank Box */}
          <div className="bg-white/10 backdrop-blur rounded-2xl p-5 border border-white/15">
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Trophy className="w-4 h-4" />
                {ranking.mode === "governorate"
                  ? `ترتيبك الحقيقي في محافظة ${attempt.governorate}`
                  : "ترتيبك الحالي على مستوى الجمهورية"}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/10 px-2.5 py-0.5 rounded-full text-slate-200">
                <Users className="w-3.5 h-3.5 text-blue-300" />
                {ranking.totalParticipants} طالب
              </span>
            </div>

            <div className="text-3xl sm:text-4xl font-black text-white mb-1">
              المركز #{ranking.rank}
              <span className="text-sm font-bold text-slate-300 mr-2">
                من أصل {ranking.totalParticipants} طالب
              </span>
            </div>

            {ranking.mode === "republic_fallback" && (
              <div className="mt-3 pt-3 border-t border-white/10 text-xs text-amber-200 leading-relaxed">
                <p className="font-bold">
                  محافظة {attempt.governorate} فيها حالياً{" "}
                  {ranking.governorateCurrentCount} طالب — فاضل{" "}
                  {ranking.remainingToUnlockGov} طالب علشان يظهر ترتيب
                  محافظتك بشكل أدق.
                </p>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Start with one clear next step before showing extra analysis. */}
      <div className="path-card bg-[#fffdf5] p-6 sm:p-7">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-[#e8f8dc] text-[#368b0b] flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-extrabold text-[#368b0b] bg-[#e8f8dc] px-2.5 py-0.5 rounded-full">
              خطوتك التالية
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {nextAccessibleLesson
                ? "ابدأ بالدرس التالي"
                : nextLockedLesson
                ? "أنهيت الدروس المفتوحة"
                : "جاهز تقيس تقدمك؟"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {nextAccessibleLesson
                ? `الدرس اللي تبدأ به هو: ${nextAccessibleLesson.lessonTitle}.`
                : nextLockedLesson
                ? `الدرس التالي هو: ${nextLockedLesson.lessonTitle}. افتح خطوته من هنا.`
                : "أعد القياس علشان تعرف خطوتك التالية."}
            </p>
          </div>
        </div>

        <div className="space-y-3.5">
          {nextAccessibleLesson && [nextAccessibleLesson].map((item) => {
            const idx = weakestThree.findIndex((lesson) => lesson.lessonId === item.lessonId);
            const isFreeFirstLesson = idx === 0;
            const isUnlockedByReferral =
              !isFreeFirstLesson &&
              !isPremium &&
              idx < entitlements.unlockedWeakLessonsCount;
            const isUnlocked =
              idx < entitlements.unlockedWeakLessonsCount || isPremium;

            return (
              <div
                key={item.lessonId}
                className={`rounded-2xl p-4 sm:p-5 border-2 transition ${
                  item.remedialCompleted
                    ? "border-emerald-300 bg-emerald-50/40"
                    : isFreeFirstLesson
                    ? "border-[#58cc02] bg-[#f3ffe4]"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                          idx === 0
                            ? "bg-[#58cc02] text-white"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {idx === 0 ? "ابدأ هنا" : `بعدها · ${idx + 1}`}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">
                        {item.chapterTitle}
                      </span>
                      {isFreeFirstLesson && !isPremium && (
                        <span className="text-[11px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                          مفتوح مجاناً للتجربة
                        </span>
                      )}
                      {isUnlockedByReferral && (
                        <span className="text-[11px] font-extrabold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full">
                          🎁 مفتوح بمكافأة دعوة صحابك
                        </span>
                      )}
                    </div>

                    <h3 className="font-black text-base sm:text-lg text-slate-900">
                      {item.lessonTitle}
                    </h3>

                    <div className="flex items-center gap-3 mt-1.5 text-xs font-bold">
                      <span className="text-rose-600">
                        درجتك في التشخيص: {item.correct} من {item.total} (
                        {item.percentage}%)
                      </span>
                      {item.remedialCompleted && (
                        <span className="text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          ✓ بعد العلاج: {item.remedialScore}/{item.remedialTotal}
                        </span>
                      )}
                    </div>
                  </div>

                  {isUnlocked ? (
                    <Link
                      href={`/remedial/${item.lessonId}?attemptId=${attempt.id}`}
                      className="path-cta inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white font-black text-xs sm:text-sm shrink-0"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>
                        {item.remedialCompleted
                          ? "مراجعة الدرس والامتحان الثاني"
                          : "ابدأ علاج الدرس"}
                      </span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <Link
                        href="/rewards"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs transition"
                      >
                        <span>
                          افتحه مجاناً بدعوة {idx === 1 ? "صديق" : "٣ صحاب"}
                        </span>
                      </Link>
                      <Link
                        href={`/subscribe?attemptId=${attempt.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition"
                      >
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <span>أو تفعيل VIP</span>
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {!nextAccessibleLesson && (
          <div className="mt-4">
            {nextLockedLesson ? (
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/rewards"
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-50 px-4 py-3 text-sm font-bold text-indigo-800 hover:bg-indigo-100"
                >
                  افتح الدرس بمكافأة دعوة
                </Link>
                <Link
                  href={`/subscribe?attemptId=${attempt.id}`}
                  className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800"
                >
                  افتح باقي الخطة
                </Link>
              </div>
            ) : (
              <Link
                href={`/exam/${attempt.subjectId}?${new URLSearchParams({
                  gov: attempt.governorate,
                  stream: attempt.stream,
                  scope: "full",
                }).toString()}`}
                className="path-cta inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black"
              >
                اختبر تقدمك الآن
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}

        {additionalWeaknesses.length > 0 && (
          <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <summary className="cursor-pointer text-sm font-bold text-slate-700">
              عرض باقي نقاط الضعف ({additionalWeaknesses.length})
            </summary>
            <div className="mt-3 space-y-2">
              {additionalWeaknesses.map((item) => {
                const idx = weakestThree.findIndex((lesson) => lesson.lessonId === item.lessonId);
                const isUnlocked =
                  idx < entitlements.unlockedWeakLessonsCount || isPremium;

                return (
                  <div
                    key={item.lessonId}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-500">
                        الخطوة {idx + 1} · {item.chapterTitle}
                      </p>
                      <p className="mt-1 font-extrabold text-slate-900">
                        {item.lessonTitle}
                      </p>
                    </div>
                    {isUnlocked ? (
                      <Link
                        href={`/remedial/${item.lessonId}?attemptId=${attempt.id}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        <PlayCircle className="h-4 w-4" />
                        افتح الدرس
                      </Link>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href="/rewards"
                          className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                        >
                          افتحه بمكافأة دعوة
                        </Link>
                        <Link
                          href={`/subscribe?attemptId=${attempt.id}`}
                          className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          فتح VIP
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        )}
      </div>

      <CollegeForecastCard
        score={attempt.score}
        total={attempt.total}
        stream={attempt.stream}
        studentName={attempt.studentName}
        isPremium={isPremium}
        attemptId={attempt.id}
      />

      {/* 3. Full Subject Mastery Breakdown + Paid Summaries Banner */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
        <div className="md:col-span-3 bg-white rounded-3xl p-6 border border-slate-200">
          <h3 className="font-black text-base text-slate-900 mb-4">
            تحليل مستواك في كل دروس الاختبار
          </h3>
          <div className="space-y-3.5">
            {attempt.lessonBreakdown.map((lb) => (
              <div key={lb.lessonId}>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-slate-800">{lb.lessonTitle}</span>
                  <span
                    className={
                      lb.percentage >= 75
                        ? "text-emerald-600"
                        : lb.percentage >= 50
                        ? "text-amber-600"
                        : "text-rose-600"
                    }
                  >
                    {lb.correct}/{lb.total} ({lb.percentage}%)
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      lb.percentage >= 75
                        ? "bg-emerald-500"
                        : lb.percentage >= 50
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${Math.max(6, lb.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Step 5 CTA: Curriculum Summaries & Unlimited Exams */}
        <div className="md:col-span-2 bg-gradient-to-br from-amber-50 to-orange-50 rounded-3xl p-6 border border-amber-200 flex flex-col justify-between">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-black bg-amber-400/30 text-amber-900 px-2.5 py-1 rounded-full">
              <Crown className="w-3.5 h-3.5" />
              الخطوة ٥: تلخيصات المنهج
            </span>
            <h3 className="text-lg font-black text-slate-900 mt-3 mb-2">
              كروت قوانين وتريكات {subjectMeta?.name} + امتحانات بلا حدود
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              افتح ملخصات القوانين، أشهر أفخاخ امتحانات الوزارة، وامتحانات
              علاجية لا نهائية لحد ما تقفل الـ ٣ دروس اللي واقع فيهم.
            </p>
          </div>

          <div className="space-y-2">
            <Link
              href={`/summaries?subject=${attempt.subjectId}`}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm transition"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              <span>
                {isPremium
                  ? "فتح ملخصات وتريكات المنهج"
                  : "معاينة ملخصات المنهج والتريكات"}
              </span>
            </Link>
            {!isPremium && (
              <Link
                href={`/subscribe?attemptId=${attempt.id}`}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition"
              >
                <Flame className="w-4 h-4" />
                <span>تفعيل الباقة الكاملة (فودافون كاش / انستاباي)</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 4. Expandable Question-by-Question Review */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAnswersReview((v) => !v)}
          className="w-full p-5 flex items-center justify-between text-right hover:bg-slate-50 transition"
        >
          <div>
            <h3 className="font-black text-base text-slate-900">
              مراجعة إجاباتك الـ ٢٠ بالتفسير العلمي
            </h3>
            <p className="text-xs text-slate-500">
              اعرف غلطت في إيه بالظبط وليه الإجابة الصح كده
            </p>
          </div>
          {showAnswersReview ? (
            <ChevronUp className="w-5 h-5 text-slate-500" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-500" />
          )}
        </button>

        {showAnswersReview && (
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {subjectQuestions.map((q, idx) => {
              const studentAns = attempt.answers[q.id];
              const isCorrect = studentAns === q.correctIndex;
              return (
                <div key={q.id} className="p-5">
                  <div className="flex items-start gap-2.5 mb-2">
                    {isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <p className="font-bold text-sm text-slate-900">
                      {idx + 1}. {q.text}
                    </p>
                  </div>
                  <div className="mr-7 space-y-1 text-xs">
                    {studentAns !== undefined && !isCorrect && (
                      <p className="text-rose-600 font-bold">
                        إجابتك: {q.options[studentAns]}
                      </p>
                    )}
                    {studentAns === undefined && (
                      <p className="text-rose-600 font-bold">لم تُجب على السؤال</p>
                    )}
                    <p className="text-emerald-700 font-extrabold">
                      الإجابة الصحيحة: {q.options[q.correctIndex]}
                    </p>
                    <p className="text-slate-600 bg-slate-50 p-2.5 rounded-xl mt-1.5 leading-relaxed">
                      💡 {q.explanation}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Actions to Unlimited Practice & Full Progress Report */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href="/practice"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-blue-500 flex items-center justify-between transition"
        >
          <div className="flex items-center gap-3">
            <Repeat className="w-5 h-5 text-blue-600" />
            <div>
              <p className="font-black text-sm text-slate-900">
                مولّد الامتحانات الذكية
              </p>
              <p className="text-xs text-slate-500">
                تدريب لا نهائي يركز على غلطاتك
              </p>
            </div>
          </div>
          <ArrowLeft className="w-4 h-4 text-slate-400" />
        </Link>

        <Link
          href="/report"
          className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 flex items-center justify-between transition"
        >
          <div className="flex items-center gap-3">
            <LineChart className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="font-black text-sm text-slate-900">
                تقرير مستواك الشامل
              </p>
              <p className="text-xs text-slate-500">
                متابعة الترتيب وتقرير ولي الأمر
              </p>
            </div>
          </div>
          <ArrowLeft className="w-4 h-4 text-slate-400" />
        </Link>
      </div>

      <details className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold text-slate-600">
          مشاركة النتيجة مع أصحابك
        </summary>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowImageCard(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
          >
            <ImageIcon className="h-4 w-4" />
            تحميل صورة الترتيب
          </button>
          <button
            type="button"
            onClick={handleShareChallenge}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
          >
            <Share2 className="h-4 w-4" />
            {copiedChallenge ? "تم نسخ التحدي" : "إرسال التحدي"}
          </button>
        </div>
      </details>

      <RankShareCardModal
        open={showImageCard}
        onClose={() => setShowImageCard(false)}
        studentName={attempt.studentName}
        subjectName={subjectMeta?.name || ""}
        governorate={attempt.governorate}
        score={attempt.score}
        total={attempt.total}
        rank={ranking.rank}
        totalParticipants={ranking.totalParticipants}
        isGovRank={ranking.mode === "governorate"}
      />
    </div>
  );
}
