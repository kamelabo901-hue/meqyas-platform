"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import { getSubjectMeta } from "@/data/curriculumIndex";
import { evaluateDiagnosticExam } from "@/lib/diagnosticEngine";
import {
  ExamScope,
  generateReferralCode,
  getAllLessons,
  getCurrentStudent,
  getDiagnosticQuestionsForSubject,
  getIncomingReferralCode,
  saveCurrentStudent,
  saveExamAttempt,
} from "@/lib/platformStore";
import { ExamAttempt, Question, StreamType, SubjectId } from "@/types/platform";
import QuestionDiagram from "@/components/QuestionDiagram";

function ExamRunner() {
  const params = useParams<{ subjectId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const subjectId = (params.subjectId || "physics") as SubjectId;
  const governorate = searchParams.get("gov") || "القاهرة";
  const stream = (searchParams.get("stream") || "science_bio") as StreamType;
  const scope = (searchParams.get("scope") || "full") as ExamScope;

  const subjectMeta = getSubjectMeta(subjectId);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [showLeadGate, setShowLeadGate] = useState(false);

  // Lead Gate Form
  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [gateError, setGateError] = useState("");
  const startTimeRef = useRef<number>(Date.now());
  const autoSubmittedRef = useRef<boolean>(false);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const qs = getDiagnosticQuestionsForSubject(subjectId, scope);
    setQuestions(qs);
    startTimeRef.current = Date.now();

    const existing = getCurrentStudent();
    if (existing) {
      setStudentName(existing.name);
      setStudentPhone(existing.phone);
    }
    return () => {
      if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    };
  }, [scope, subjectId]);

  const finalizeAndSaveAttempt = useCallback(
    (name: string, phone: string) => {
      const existing = getCurrentStudent();
      const studentId = existing?.id || `stu-${Date.now()}`;
      const profile = {
        id: studentId,
        name: name.trim() || "طالب مِقياس",
        email: existing?.email || `${studentId}@google-oauth.local`,
        phone: phone.trim(),
        governorate,
        stream,
        isPremium: existing?.isPremium || false,
        referralCode:
          existing?.referralCode || generateReferralCode(studentId),
        referredBy:
          existing?.referredBy || getIncomingReferralCode() || undefined,
        successfulReferrals: existing?.successfulReferrals || 0,
        vipExpiresAt: existing?.vipExpiresAt,
        createdAt: existing?.createdAt || new Date().toISOString(),
      };
      saveCurrentStudent(profile);

      const lessons = getAllLessons(subjectId);
      const evaluation = evaluateDiagnosticExam({
        subjectId,
        questions,
        lessons,
        answers,
      });

      const elapsedSeconds = Math.min(
        15 * 60,
        Math.max(10, Math.round((Date.now() - startTimeRef.current) / 1000))
      );

      const attemptId = `att-${Date.now()}`;
      const attempt: ExamAttempt = {
        id: attemptId,
        studentId: profile.id,
        studentName: profile.name,
        governorate,
        stream,
        subjectId,
        score: evaluation.score,
        total: evaluation.total,
        timeTakenSeconds: elapsedSeconds,
        questionIds: questions.map((q) => q.id),
        answers,
        lessonBreakdown: evaluation.lessonBreakdown,
        weakestThreeLessonIds: evaluation.weakestThreeLessonIds,
        createdAt: new Date().toISOString(),
      };

      saveExamAttempt(attempt);
      router.push(`/results/${attemptId}`);
    },
    [answers, governorate, questions, router, stream, subjectId]
  );

  const handleRequestFinish = useCallback(() => {
    const existing = getCurrentStudent();
    if (existing && existing.phone) {
      finalizeAndSaveAttempt(existing.name, existing.phone);
    } else {
      setShowLeadGate(true);
    }
  }, [finalizeAndSaveAttempt]);

  // 15-minute Countdown Timer
  useEffect(() => {
    if (questions.length === 0 || showLeadGate) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            setShowLeadGate(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [questions.length, showLeadGate]);

  const formattedTime = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [secondsLeft]);

  const answeredCount = Object.keys(answers).length;
  const currentQuestion = questions[currentIndex];

  const handleQuickGoogleSign = () => {
    const cleanPhone = studentPhone.trim() || "01000000000";
    const cleanName = studentName.trim() || "طالب ثانوية عامة";
    finalizeAndSaveAttempt(cleanName, cleanPhone);
  };

  const handleManualGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (studentName.trim().length < 2) {
      setGateError("اكتب اسمك عشان يظهر في شهادة الترتيب والتحدي.");
      return;
    }
    if (studentPhone.trim().length < 10) {
      setGateError("اكتب رقم واتساب صحيح (١١ رقم) لحفظ نتيجتك وترتيبك.");
      return;
    }
    setGateError("");
    finalizeAndSaveAttempt(studentName, studentPhone);
  };

  if (!currentQuestion) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="font-bold text-slate-600">جاري تجهيز أسئلة الامتحان...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-20">
      {/* Top Sticky Exam Bar */}
      <div className="sticky top-16 z-30 path-card p-3.5 sm:p-4 shadow-sm mb-5 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-black text-sm sm:text-base text-slate-900">
              امتحان {subjectMeta?.name || "التشخيص"}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">
              <MapPin className="w-3 h-3" />
              {governorate}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            تم حل {answeredCount} من {questions.length} سؤال
          </p>
          <div
            className="mt-2 h-2 w-40 max-w-full overflow-hidden rounded-full bg-slate-100 sm:w-56"
            role="progressbar"
            aria-label="تقدم الإجابة"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={answeredCount}
          >
            <div
              className="h-full rounded-full bg-[#58cc02] transition-all"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }}
            />
          </div>
        </div>

        <div
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-black text-sm sm:text-base border ${
            secondsLeft <= 60
              ? "bg-rose-50 text-rose-700 border-rose-300 animate-pulse"
              : secondsLeft <= 180
              ? "bg-amber-50 text-amber-800 border-amber-300"
              : "bg-slate-900 text-white border-slate-900"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span dir="ltr">{formattedTime}</span>
        </div>
      </div>

      {/* Question Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4">
        {questions.map((q, idx) => {
          const isAnswered = answers[q.id] !== undefined;
          const isCurrent = idx === currentIndex;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`w-8 h-8 shrink-0 rounded-lg text-xs font-extrabold border transition ${
                isCurrent
                  ? "bg-[#58cc02] text-white border-[#46a302] scale-105 shadow-[0_2px_0_#46a302]"
                  : isAnswered
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                  : "bg-white text-slate-500 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Question Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-3 py-1 rounded-full">
            السؤال {currentIndex + 1} من {questions.length}
          </span>
          {currentQuestion.difficulty === "trap" && (
            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
              سؤال يفرز المتفوقين
            </span>
          )}
        </div>

        <h2 className="text-base sm:text-xl font-extrabold text-slate-900 leading-relaxed mb-4">
          {currentQuestion.text}
        </h2>

        <QuestionDiagram type={currentQuestion.diagram} />

        <div className="space-y-3 mt-4">
          {currentQuestion.options.map((opt, optIdx) => {
            const selected = answers[currentQuestion.id] === optIdx;
            const letters = ["أ", "ب", "ج", "د"];
            return (
              <button
                key={optIdx}
                type="button"
                onClick={() => {
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQuestion.id]: optIdx,
                  }));
                  if (advanceTimeoutRef.current) {
                    clearTimeout(advanceTimeoutRef.current);
                  }
                  if (currentIndex < questions.length - 1) {
                    advanceTimeoutRef.current = setTimeout(() => {
                      setCurrentIndex((prevIdx) =>
                        Math.min(questions.length - 1, prevIdx + 1)
                      );
                    }, 240);
                  }
                }}
                className={`w-full text-right p-4 rounded-2xl border-2 transition flex items-center gap-3 ${
                  selected
                  ? "border-[#58cc02] bg-[#f3ffe4] text-[#263528] shadow-[0_3px_0_#d8edc8] scale-[1.01]"
                    : "border-slate-200 hover:border-slate-300 bg-white text-slate-800"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl font-black text-sm flex items-center justify-center shrink-0 ${
                    selected
                      ? "bg-[#58cc02] text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {letters[optIdx] || optIdx + 1}
                </span>
                <span className="font-bold text-sm sm:text-base">{opt}</span>
              </button>
            );
          })}
        </div>

        {/* Navigation Footer */}
        <div className="mt-7 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
          >
            <ArrowRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          {currentIndex < questions.length - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
              }
              className="path-cta inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-sm font-extrabold"
            >
              <span>السؤال التالي</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRequestFinish}
              className="path-cta inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm sm:text-base font-black"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>تسليم الامتحان وإظهار الترتيب</span>
            </button>
          )}
        </div>
      </div>

      {/* Early Submit Bar if student answered enough or wants immediate diagnosis */}
      {currentIndex < questions.length - 1 && answeredCount >= 3 && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={handleRequestFinish}
            className="text-xs font-bold text-slate-500 hover:text-blue-700 underline"
          >
            إنهاء الامتحان الآن وإظهار التشخيص والترتيب ({answeredCount}/
            {questions.length} محلول)
          </button>
        </div>
      )}

      {/* Post-Exam Lead Capture Modal (High Conversion Gate) */}
      {showLeadGate && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <h3 className="text-xl font-black text-slate-900 mb-1.5">
              تم تصحيح امتحانك وكشف أضعف ٣ دروس!
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
              سجل بياناتك في ثانية عشان نحفظ نتيجتك ونظهر{" "}
              <strong>ترتيبك الحقيقي في محافظة {governorate}</strong> وخطة
              الإنقاذ.
            </p>

            <form onSubmit={handleManualGateSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اسمك (هيظهر في كارت الترتيب والتحدي)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="مثال: محمد أحمد"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 pr-9 text-sm font-bold focus:border-blue-600 focus:outline-none"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-3.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  رقم الواتساب (لحفظ حسابك وإرسال تقرير التطور)
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    dir="ltr"
                    placeholder="01012345678"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-right text-sm font-bold focus:border-blue-600 focus:outline-none"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                </div>
              </div>

              {gateError && (
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{gateError}</span>
                </div>
              )}

              <button
                type="submit"
                className="path-cta w-full py-3.5 rounded-xl font-black text-sm sm:text-base"
              >
                إظهار درجتي وترتيبي على المحافظة الآن
              </button>

              <div className="relative py-1 text-center">
                <span className="text-[11px] text-slate-400 bg-white px-2">
                  أو بضغطة واحدة
                </span>
              </div>

              <button
                type="button"
                onClick={handleQuickGoogleSign}
                className="w-full py-3 rounded-xl border-2 border-slate-200 hover:bg-slate-50 text-slate-800 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
              >
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>دخول سريع بحساب Google وإظهار النتيجة</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExamPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-600">
          جاري فتح الامتحان...
        </div>
      }
    >
      <ExamRunner />
    </Suspense>
  );
}
