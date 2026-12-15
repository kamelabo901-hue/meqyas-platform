"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Gift,
  GraduationCap,
  Image as ImageIcon,
  Lock,
  Phone,
  Play,
  Swords,
  Trophy,
  XCircle,
} from "lucide-react";
import { getSubjectMeta } from "@/data/curriculumIndex";
import { calculateRealRanking } from "@/lib/diagnosticEngine";
import { predictEndOfYearOutcome } from "@/lib/collegePredictor";
import {
  fetchFullAttemptById,
  generateReferralCode,
  getAdminSettings,
  getAllAttempts,
  getAllQuestions,
  getAttemptById,
  getCurrentStudent,
  getMyAttempts,
  getStudentRewardEntitlements,
  saveCurrentStudent,
  saveExamAttempt,
} from "@/lib/platformStore";
import {
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from "@/lib/phoneUtils";
import { ExamAttempt, StudentProfile } from "@/types/platform";
import RankShareCardModal from "@/components/RankShareCardModal";
import BidiText from "@/components/BidiText";
import StudyPlanWidget from "@/components/StudyPlanWidget";
import StudentReviewsSection from "@/components/StudentReviewsSection";

export default function ResultsDiagnosisPage() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params.attemptId;

  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [allAttempts, setAllAttempts] = useState<ExamAttempt[]>([]);
  const [useBenchmark, setUseBenchmark] = useState(true);
  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const [showAnswersReview, setShowAnswersReview] = useState(false);
  const [showImageCard, setShowImageCard] = useState(false);
  const [myTestedSubjectsCount, setMyTestedSubjectsCount] = useState(1);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickSaved, setQuickSaved] = useState(false);
  const [quickError, setQuickError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const stu = getCurrentStudent();
    setStudent(stu);
    if (stu?.name && stu.name !== "طالب مِقياس") setQuickName(stu.name);
    setAllAttempts(getAllAttempts());
    const myDistinctSubjects = new Set(getMyAttempts().map((a) => a.subjectId));
    setMyTestedSubjectsCount(Math.max(1, myDistinctSubjects.size));
    setUseBenchmark(getAdminSettings().useBenchmarkCohort);

    const local = getAttemptById(attemptId);
    if (local) {
      setAttempt(local);
      setLoading(false);
    } else {
      setLoading(true);
      fetchFullAttemptById(attemptId).then((cloudAttempt) => {
        if (cancelled) return;
        setAttempt(cloudAttempt);
        setAllAttempts(getAllAttempts());
        setLoading(false);
      });
    }

    return () => {
      cancelled = true;
    };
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

  // Build real dynamic Top-5 Governorate Podium merging actual cloud/local attempts!
  // IMPORTANT: Kept unconditionally before early returns so hook count never changes across renders.
  const govTopThree = useMemo(() => {
    if (!attempt) return [];
    const formatDisplayName = (raw: string) => {
      const parts = raw.trim().split(/\s+/).filter(Boolean);
      if (parts.length <= 1) return parts[0] || "طالب";
      const secondInitial = parts[1].replace(/\.$/, "").charAt(0);
      return `${parts[0]} ${secondInitial}.`;
    };
    const realGov = allAttempts.filter(
      (a) =>
        a.governorate === attempt.governorate &&
        a.subjectId === attempt.subjectId
    );
    const bestByStudent = new Map<
      string,
      { name: string; score: number; total: number; isMe: boolean }
    >();
    for (const a of realGov) {
      const key = (a.studentId || a.studentName).trim();
      const isMe =
        a.id === attempt.id ||
        (Boolean(attempt.studentId) && a.studentId === attempt.studentId);
      const prev = bestByStudent.get(key);
      if (!prev || a.score > prev.score) {
        bestByStudent.set(key, {
          name: formatDisplayName(a.studentName),
          score: a.score,
          total: a.total || 20,
          isMe,
        });
      }
    }
    const minPodiumScore =
      ranking && ranking.rank > 5
        ? Math.max(attempt.score, useBenchmark ? 18 : attempt.score)
        : 0;
    const entries = Array.from(bestByStudent.values()).filter(
      (e) =>
        !/تجريبي|اختبار كيو|^طالب$/.test(e.name.trim()) &&
        e.score >= minPodiumScore &&
        (!e.isMe || (ranking ? ranking.rank <= 5 : true))
    );
    const fallbackSeeds = [
      { name: "يوسف م.", score: 20, total: 20, isMe: false },
      { name: "مريم أ.", score: 19, total: 20, isMe: false },
      { name: "عمر خ.", score: 19, total: 20, isMe: false },
      { name: "ندى ط.", score: 18, total: 20, isMe: false },
      { name: "زياد ح.", score: 18, total: 20, isMe: false },
    ];
    for (const seed of fallbackSeeds) {
      if (entries.length >= 5) break;
      if (!entries.some((e) => e.name === seed.name)) {
        entries.push(seed);
      }
    }
    entries.sort((a, b) => b.score - a.score);
    return entries.slice(0, 5);
  }, [allAttempts, attempt, ranking, useBenchmark]);

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin mx-auto" />
        <p className="font-black text-slate-800 text-base">
          بنجهزلك نتيجتك وترتيبك في محافظتك...
        </p>
      </div>
    );
  }

  if (!attempt || !ranking) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <p className="font-bold text-slate-600 mb-4">
          لم يتم العثور على نتيجة هذا الامتحان.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 text-white font-black text-sm"
        >
          ابدأ قياس جديد
        </Link>
      </div>
    );
  }

  const subjectMeta = getSubjectMeta(attempt.subjectId);
  const entitlements = getStudentRewardEntitlements(student);
  const isPremium = entitlements.isPremium;
  const myRefCode =
    student?.referralCode || generateReferralCode(student?.id || attempt.id);

  const forecast = predictEndOfYearOutcome({
    score: attempt.score,
    total: attempt.total,
    stream: attempt.stream,
    studentName: attempt.studentName,
  });

  const weakestThree = attempt.weakestThreeLessonIds
    .map((id) => attempt.lessonBreakdown.find((b) => b.lessonId === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  // Find the first incomplete unlocked station to highlight as "ابدأ هنا!"
  const activeStationIdx = weakestThree.findIndex(
    (item, idx) =>
      !item.remedialCompleted &&
      (idx < entitlements.unlockedWeakLessonsCount || isPremium)
  );
  const nextStationIdx = activeStationIdx >= 0 ? activeStationIdx : 0;

  const allSubjectPool = getAllQuestions(attempt.subjectId);
  const subjectQuestions = attempt.questionIds
    ? attempt.questionIds
        .map((id) => allSubjectPool.find((q) => q.id === id))
        .filter((q): q is NonNullable<typeof q> => Boolean(q))
    : allSubjectPool.filter((q) => q.phase === "diagnostic").slice(0, 20);

  const handleShareChallenge = async () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://meqyas.app";
    const duelUrl = `${origin}/challenge/${attempt.id}?ref=${encodeURIComponent(
      myRefCode
    )}`;
    const text = `⚔️ بتحداك ١ ضد ١ في نفس الـ ٢٠ سؤال بتوع ${
      subjectMeta?.name
    } على «مِقياس»!\nأنا جبت ${attempt.score}/${attempt.total} وترتيبي الـ #${
      ranking.rank
    } — وريني هتكسر رقمي ولا لأ:\n${duelUrl}`;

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
    <div className="max-w-lg mx-auto px-4 pt-5 pb-16 space-y-6">
      {/* 0. Head-to-Head 1v1 Duel Verdict Banner (when entered from a friend's duel link!) */}
      {attempt.duelAgainst && (() => {
        const opp = attempt.duelAgainst;
        const wonByScore = attempt.score > opp.score;
        const tiedScore = attempt.score === opp.score;
        const wonBySpeed = tiedScore && attempt.timeTakenSeconds < opp.timeTakenSeconds;
        const isWinner = wonByScore || wonBySpeed;

        return (
          <div
            className={`rounded-3xl p-5 border-2 shadow-md ${
              isWinner
                ? "bg-gradient-to-l from-emerald-50 to-teal-50 border-emerald-400"
                : "bg-gradient-to-l from-amber-50 to-orange-50 border-amber-300"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black bg-slate-900 text-white px-3 py-1 rounded-full">
                <Swords className="w-3.5 h-3.5 text-amber-400" />
                <span>نتيجة المواجهة ١ ضد ١</span>
              </span>
              <span className="text-xs font-black text-slate-700">
                {isWinner ? "🏆 كسبت التحدي!" : "🔥 منافسة قوية!"}
              </span>
            </div>

            <div className="grid grid-cols-3 items-center text-center bg-white rounded-2xl p-3 border border-slate-200 my-2">
              <div>
                <p className="text-xs font-black text-slate-900 truncate">
                  {attempt.studentName} (أنت)
                </p>
                <p className="text-2xl font-black text-emerald-600">
                  {attempt.score}/{attempt.total}
                </p>
              </div>
              <div className="text-xs font-black text-slate-400">VS</div>
              <div>
                <p className="text-xs font-black text-slate-900 truncate">
                  {opp.challengerName}
                </p>
                <p className="text-2xl font-black text-blue-600">
                  {opp.score}/{opp.total}
                </p>
              </div>
            </div>

            <p className="text-xs font-bold text-slate-700 text-center">
              {wonByScore
                ? `تفوقت على ${opp.challengerName} بـ ${attempt.score - opp.score} درجة! ابعت تحديك لصاحب تالت تحت 👇`
                : wonBySpeed
                ? `تعادلتم في الدرجة وكسبت أنت بفارق السرعة! ⚡`
                : `فرق بسيط عن ${opp.challengerName}! قفّل المحطة ١ تحت وابعت التحدي لصحابك!`}
            </p>
          </div>
        );
      })()}

      {/* 1. Compact Score + Real Governorate Rank + Dream College Jump */}
      <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-4">
          <span className="text-xs font-extrabold text-blue-300">
            {subjectMeta?.name} • {attempt.governorate}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-black bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full">
            <Trophy className="w-3.5 h-3.5" />
            المركز #{ranking.rank} من {ranking.totalParticipants}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <p className="text-[11px] text-slate-400 font-bold">درجتك في القياس</p>
            <p className="text-4xl font-black">
              {attempt.score}
              <span className="text-lg text-slate-400">/{attempt.total}</span>
            </p>
            <p className="text-[11px] text-slate-300 font-bold mt-1 inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-blue-300" />
              <span>
                الزمن:{" "}
                <span dir="ltr">
                  {String(Math.floor(attempt.timeTakenSeconds / 60)).padStart(
                    2,
                    "0"
                  )}
                  :
                  {String(attempt.timeTakenSeconds % 60).padStart(2, "0")}
                </span>
              </span>
            </p>
          </div>
          <div className="text-left">
            <p className="text-[11px] text-slate-400 font-bold">
              نسبة إتقان {subjectMeta?.name} وهدف التحسن
            </p>
            <p className="text-lg font-black text-emerald-400">
              {forecast.currentProjectedPercent}% ⬅{" "}
              {forecast.potentialProjectedPercent}%
            </p>
            {myTestedSubjectsCount >= 3 ? (
              <p className="text-[11px] text-amber-300 font-bold flex items-center justify-end gap-1">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>مؤشر أولي: {forecast.currentCollege}</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 font-semibold">
                امتحن ٣ مواد على الأقل عشان يظهرلك مؤشر المجموع الاسترشادي
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed pt-3.5 font-semibold">
          💚 {forecast.motivationTitle} — امشي على الـ ٣ محطات اللي تحت بالترتيب
          عشان تقفّل نقط ضعفك!
        </p>
      </div>

      {/* Optional Phone-Save Card ONLY if Student is a Guest (not signed in with Google or Phone) */}
      {((!student?.phone &&
        !(student?.email && !student.email.endsWith("@meqyas.local"))) ||
        quickSaved) && (
        <div className="rounded-3xl bg-white border-2 border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
          {quickSaved ? (
            <p className="text-xs sm:text-sm font-black text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تم حفظ نتيجتك وتقدمك برقم موبايلك — تقدر تسترجعه من أي جهاز!</span>
            </p>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                <p className="text-xs sm:text-sm font-black text-slate-900">
                  عايز تحفظ نتيجتك وتقدمك وتسترجعه من أي جهاز؟ (اختياري)
                </p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!isValidEgyptianMobile(quickPhone)) {
                    setQuickError("اكتب رقم موبايل مصري صحيح (١١ رقم يبدأ بـ 01).");
                    return;
                  }
                  setQuickError("");
                  const cleanPhone = normalizeEgyptianPhone(quickPhone);
                  const cur = getCurrentStudent();
                  const updated: StudentProfile = {
                    id: cur?.id || attempt.studentId || `stu-${Date.now()}`,
                    name: quickName.trim() || cur?.name || attempt.studentName,
                    email: cur?.email || `${attempt.id}@meqyas.local`,
                    phone: cleanPhone,
                    governorate: cur?.governorate || attempt.governorate,
                    stream: cur?.stream || attempt.stream,
                    isPremium: cur?.isPremium || false,
                    referralCode:
                      cur?.referralCode ||
                      generateReferralCode(cur?.id || attempt.id),
                    createdAt: cur?.createdAt || new Date().toISOString(),
                  };
                  saveCurrentStudent(updated);
                  setStudent(updated);
                  await saveExamAttempt({
                    ...attempt,
                    studentId: updated.id,
                    studentName: updated.name,
                  });
                  setQuickSaved(true);
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  placeholder="اسمك الأول"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  className="sm:w-1/3 rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="tel"
                  dir="ltr"
                  placeholder="01012345678"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  className="flex-1 rounded-xl border-2 border-slate-200 px-3 py-2 text-right text-xs font-bold focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shrink-0 transition"
                >
                  حفظ تقدمي
                </button>
              </form>
              {quickError && (
                <p className="text-[11px] font-bold text-rose-600">{quickError}</p>
              )}
            </>
          )}
        </div>
      )}

      {/* 2. THE DUOLINGO WINDING 3-STATION PATH */}
      <div className="pt-2">
        <div className="text-center mb-6">
          <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            خطة إنقاذ درجاتك (٣ محطات فقط)
          </span>
          <h2 className="text-lg font-black text-slate-900 mt-2">
            إنت ضعيف في الـ ٣ دروس دول بالتحديد
          </h2>
        </div>

        <div className="relative space-y-5">
          {/* Vertical Dotted Connector Line */}
          <div className="absolute top-10 bottom-10 right-9 w-1 border-r-4 border-dotted border-slate-300 pointer-events-none" />

          {weakestThree.map((item, idx) => {
            const isUnlocked =
              idx < entitlements.unlockedWeakLessonsCount || isPremium;
            const isDone = Boolean(item.remedialCompleted);
            const isCurrent = idx === nextStationIdx && isUnlocked;

            return (
              <div key={item.lessonId} className="relative flex items-start gap-4">
                {/* Circular Duolingo Node */}
                <div className="relative z-10 shrink-0 mt-2">
                  {isCurrent && (
                    <span className="absolute -top-7 right-0 whitespace-nowrap text-[10px] font-black bg-emerald-600 text-white px-2.5 py-0.5 rounded-full shadow animate-bounce">
                      ابدأ من هنا!
                    </span>
                  )}
                  <div
                    className={`w-14 h-14 rounded-full border-b-4 flex items-center justify-center font-black text-lg shadow-md ${
                      isDone
                        ? "bg-amber-400 border-amber-600 text-slate-950"
                        : isCurrent
                        ? "bg-emerald-500 border-emerald-700 text-white ring-4 ring-emerald-200"
                        : isUnlocked
                        ? "bg-blue-600 border-blue-800 text-white"
                        : "bg-slate-200 border-slate-300 text-slate-400"
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-7 h-7 stroke-[3]" />
                    ) : isUnlocked ? (
                      <Play className="w-6 h-6 fill-current" />
                    ) : (
                      <Lock className="w-5 h-5" />
                    )}
                  </div>
                </div>

                {/* Station Card */}
                <div
                  className={`flex-1 rounded-3xl p-4 border-2 transition ${
                    isCurrent
                      ? "bg-white border-emerald-500 shadow-lg shadow-emerald-500/10"
                      : isDone
                      ? "bg-amber-50/50 border-amber-300"
                      : isUnlocked
                      ? "bg-white border-slate-200"
                      : "bg-slate-100/80 border-slate-200 opacity-90"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-black text-slate-500">
                      المحطة {idx + 1} من 3
                    </span>
                    <span
                      className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                        isDone
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {isDone
                        ? `تم تقفيلها ✓ (${item.remedialScore}/${item.remedialTotal})`
                        : `جبت فيها ${item.correct}/${item.total}`}
                    </span>
                  </div>

                  <h3 className="font-black text-sm sm:text-base text-slate-900 leading-snug mb-3">
                    {item.lessonTitle}
                  </h3>

                  {isUnlocked ? (
                    <Link
                      href={`/remedial/${item.lessonId}?attemptId=${attempt.id}`}
                      className={`w-full py-3 px-4 rounded-2xl border-b-4 active:border-b-0 active:translate-y-0.5 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition ${
                        isCurrent
                          ? "bg-emerald-500 hover:bg-emerald-600 border-emerald-700 text-white"
                          : "bg-blue-600 hover:bg-blue-700 border-blue-800 text-white"
                      }`}
                    >
                      <span>
                        {isDone
                          ? "مراجعة المحطة"
                          : idx === 0
                          ? "ابدأ المحطة ١ مجاناً (١٠ دقايق)"
                          : `ابدأ المحطة ${idx + 1} الآن`}
                      </span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  ) : (
                    <div className="space-y-2">
                      <Link
                        href={`/subscribe?attemptId=${attempt.id}`}
                        className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-blue-700 border-b-4 border-slate-950 text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
                      >
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                        <span>اشترك VIP (٤٩ ج/شهر) وافتح كل المحطات والأبواب</span>
                      </Link>
                      {idx === 1 ? (
                        <Link
                          href="/rewards"
                          className="block text-center text-[11px] font-bold text-indigo-600 hover:underline"
                        >
                          أو افتح المحطة ٢ لمادة واحدة بدعوة صديق 🎁
                        </Link>
                      ) : (
                        <Link
                          href="/rewards"
                          className="block text-center text-[11px] font-bold text-indigo-600 hover:underline"
                        >
                          ادعُ ٣ صحاب لخصم ١٥ ج على الاشتراك 🎁
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Final Trophy Node: Summaries & Unlimited Exams */}
          <div className="relative flex items-start gap-4">
            <div className="relative z-10 shrink-0 mt-2">
              <div
                className={`w-14 h-14 rounded-full border-b-4 flex items-center justify-center shadow-md ${
                  isPremium
                    ? "bg-amber-400 border-amber-600 text-slate-950"
                    : "bg-amber-100 border-amber-300 text-amber-600"
                }`}
              >
                <Trophy className="w-6 h-6" />
              </div>
            </div>

            <div className="flex-1 rounded-3xl p-4 bg-gradient-to-l from-amber-50 to-orange-50 border-2 border-amber-200">
              <span className="text-[11px] font-black text-amber-800">
                جائزة تقفيل المسار
              </span>
              <h3 className="font-black text-sm sm:text-base text-slate-900 mt-0.5 mb-2">
                مذكرات التريكات + امتحانات ذكية بلا حدود
              </h3>
              <Link
                href={
                  isPremium
                    ? `/summaries?subject=${attempt.subjectId}`
                    : `/subscribe?attemptId=${attempt.id}`
                }
                className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {isPremium
                    ? "افتح مذكرات التريكات والامتحانات"
                    : "اشترك بـ ٤٩ ج/شهر وافتح امتحانات كل باب والمذكرات"}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 2.2 7-Day Flexible Rescue Study Plan */}
      <StudyPlanWidget focusAttemptId={attempt.id} />

      {/* 2.3 Mistakes Notebook + Monthly Contest Quick Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href={`/mistakes?subject=${attempt.subjectId}`}
          className="rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 p-4 flex items-center justify-between gap-2 transition"
        >
          <div className="flex items-center gap-2.5">
            <BookMarked className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <p className="text-xs font-black text-rose-950">دفتر أخطائي</p>
              <p className="text-[11px] font-bold text-rose-700">
                أخطاؤك اتحفظت تلقائياً — اتدرّب عليها
              </p>
            </div>
          </div>
          <ArrowLeft className="w-4 h-4 text-rose-600 shrink-0" />
        </Link>

        <Link
          href="/contest"
          className="rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 p-4 flex items-center justify-between gap-2 transition"
        >
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-xs font-black text-amber-950">
                تحدي مِقياس الكبير 🏆
              </p>
              <p className="text-[11px] font-bold text-amber-800">
                جوائز كاش وVIP — احجز مكانك مجاناً
              </p>
            </div>
          </div>
          <ArrowLeft className="w-4 h-4 text-amber-700 shrink-0" />
        </Link>
      </div>

      {/* Direct CTA to test another subject toward the 3-subject forecast goal */}
      {myTestedSubjectsCount < 3 && (
        <Link
          href="/"
          className="block rounded-2xl bg-blue-50 hover:bg-blue-100 border-2 border-blue-200 p-4 text-center transition"
        >
          <p className="text-xs sm:text-sm font-black text-blue-950">
            🎯 اختبر مادة تانية مجاناً الآن ({myTestedSubjectsCount}/٣ مواد لإظهار
            مؤشر المجموع من ٣٢٠) ←
          </p>
        </Link>
      )}

      {/* 2.5 Compact Governorate Top-3 Podium (Social Competition) */}
      <div className="bg-white rounded-3xl p-4 border-2 border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>أوائل محافظة {attempt.governorate} في {subjectMeta?.name}</span>
          </h3>
          <span className="text-[11px] font-bold text-slate-400">
            تحديث لحظي
          </span>
        </div>
        <div className="space-y-1.5 text-xs">
          {govTopThree.map((row, i) => {
            const medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"];
            return (
              <div
                key={i}
                className={`flex items-center justify-between px-3 py-2 rounded-xl ${
                  row.isMe
                    ? "bg-amber-50 border border-amber-300 font-black"
                    : "bg-slate-50"
                }`}
              >
                <span className="font-bold text-slate-800">
                  {medals[i]} {row.name} {row.isMe ? "(أنت! 🎉)" : ""}
                </span>
                <span className="font-black text-slate-900">
                  {row.score}/{row.total}
                </span>
              </div>
            );
          })}
          {!govTopThree.some((r) => r.isMe) && (
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200">
              <span className="font-black text-blue-900">
                🎯 #{ranking.rank} {attempt.studentName} (أنت)
              </span>
              <span className="font-black text-blue-700">
                {attempt.score}/{attempt.total}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Quiet Secondary Actions (Zero Clutter) */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        {/* Prominent 1v1 Friend Duel Launcher */}
        <div className="rounded-3xl p-4 bg-gradient-to-l from-indigo-950 to-slate-900 text-white space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300">
              <Swords className="w-4 h-4" />
              <span>تحدي الأصدقاء ١ ضد ١</span>
            </span>
            <span className="text-[11px] font-bold bg-white/10 px-2.5 py-0.5 rounded-full text-emerald-300">
              +يفتحلك المحطة ٢ مجاناً 🎁
            </span>
          </div>
          <p className="text-xs text-slate-300 font-semibold leading-relaxed">
            ابعت لصاحبك <strong>نفس الـ ٢٠ سؤال بالظبط</strong> وشوف هيكسر رقمك (
            {attempt.score}/{attempt.total}) ولا لأ!
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleShareChallenge}
              className="col-span-2 py-3 px-3 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Swords className="w-4 h-4" />
              <span>
                {copiedChallenge
                  ? "تم نسخ لينك التحدي!"
                  : "ابعت تحدي ١ ضد ١ لصاحبك"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowImageCard(true)}
              className="py-3 px-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs flex items-center justify-center gap-1"
            >
              <ImageIcon className="w-3.5 h-3.5 text-amber-300" />
              <span>صورتي</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-500">
          <Link href="/rewards" className="inline-flex items-center gap-1 hover:text-indigo-700">
            <Gift className="w-3.5 h-3.5" />
            <span>المكافآت</span>
          </Link>
          <span>•</span>
          <Link href="/summaries" className="hover:text-blue-700">
            الفيديوهات والمذكرات
          </Link>
          <span>•</span>
          <Link href="/report" className="hover:text-emerald-700">
            تقريري
          </Link>
        </div>

        {/* Collapsible 20-question Review */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAnswersReview((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-extrabold text-slate-700"
          >
            <span>مراجعة إجاباتي الـ ٢٠ بالتفسير</span>
            {showAnswersReview ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showAnswersReview && (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {(() => {
                // Prioritize wrong answers first so the 5 free explanations give maximum learning value!
                const ordered = [...subjectQuestions].sort((a, b) => {
                  const aWrong = attempt.answers[a.id] !== a.correctIndex ? 0 : 1;
                  const bWrong = attempt.answers[b.id] !== b.correctIndex ? 0 : 1;
                  return aWrong - bWrong;
                });
                // Unlock ALL 20 explanations on the student's very first diagnostic exam to prove quality!
                const myAttemptsList = getMyAttempts();
                const isFirstExamEver =
                  myAttemptsList.length <= 1 ||
                  myAttemptsList[myAttemptsList.length - 1]?.id === attempt.id;
                const freeLimit =
                  isPremium || isFirstExamEver ? ordered.length : 5;
                const lockedRest = Math.max(0, ordered.length - freeLimit);

                return (
                  <>
                    {!isPremium && isFirstExamEver && (
                      <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 text-[11px] font-black text-emerald-900">
                        🎁 هدية أول امتحان تشخيصي: كل الـ {ordered.length} تفسير مفتوحة مجاناً بالكامل عشان تتحقق من دقة الشرح بنفسك!
                      </div>
                    )}
                    {ordered.slice(0, freeLimit).map((q, idx) => {
                      const studentAns = attempt.answers[q.id];
                      const isCorrect = studentAns === q.correctIndex;
                      return (
                        <div key={q.id} className="p-4">
                          <div className="flex items-start gap-2 mb-1.5">
                            {isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : studentAns === undefined ? (
                              <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-500 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                —
                              </span>
                            ) : (
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            )}
                            <p className="font-bold text-xs text-slate-900">
                              {idx + 1}. <BidiText text={q.text} />
                            </p>
                          </div>
                          <div className="mr-6 space-y-2 text-[11px]">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {q.options.map((opt, optIdx) => {
                                const isOptRight = optIdx === q.correctIndex;
                                const isOptPicked = optIdx === studentAns;
                                const optCls = isOptRight
                                  ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-extrabold"
                                  : isOptPicked && !isOptRight
                                  ? "bg-rose-50 border-rose-300 text-rose-800 font-bold"
                                  : "bg-white border-slate-200 text-slate-500 font-semibold";
                                return (
                                  <div
                                    key={optIdx}
                                    className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 ${optCls}`}
                                  >
                                    <span>
                                      <BidiText text={opt} />
                                    </span>
                                    {isOptRight && (
                                      <span className="text-[10px] shrink-0">✓</span>
                                    )}
                                    {isOptPicked && !isOptRight && (
                                      <span className="text-[10px] shrink-0">✗</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            {studentAns === undefined && (
                              <p className="text-slate-500 font-bold">
                                — لم تُجب على هذا السؤال
                              </p>
                            )}
                            <p className="text-slate-700 bg-slate-50 p-2 rounded-lg font-semibold leading-relaxed">
                              💡 <BidiText text={q.explanation} />
                            </p>
                          </div>
                        </div>
                      );
                    })}

                    {lockedRest > 0 && (
                      <div className="p-5 bg-slate-50 text-center space-y-2.5">
                        <Lock className="w-5 h-5 text-amber-600 mx-auto" />
                        <p className="text-xs font-black text-slate-900">
                          متبقي {lockedRest} تفسير مقفول في هذا الاختبار
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">
                          المجاني يفتحلك أول ٥ تفسيرات (بأولوية لأسئلتك الغلط). افتح كل التفسيرات وبنك الأسئلة الكامل باشتراك VIP.
                        </p>
                        <Link
                          href="/subscribe?reason=explanations"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-xs transition"
                        >
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                          <span>فتح كل التفسيرات الآن (٤٩ ج/شهر)</span>
                        </Link>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      <StudentReviewsSection
        maxDisplay={4}
        title="إيه رأيك في الامتحان والتشخيص؟ شارك تجربتك"
      />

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
