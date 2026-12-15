"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Flag,
  Phone,
  Play,
  Sparkles,
  Swords,
  User,
  X,
} from "lucide-react";
import { getSubjectMeta } from "@/data/curriculumIndex";
import { evaluateDiagnosticExam } from "@/lib/diagnosticEngine";
import {
  checkSubjectRetakeEligibility,
  claimFreeChapterForSubject,
  ExamScope,
  fetchDuelSnapshot,
  generateReferralCode,
  getAllLessons,
  getAllQuestions,
  getCurrentStudent,
  getDiagnosticQuestionsForSubject,
  getFreeChosenChapter,
  getIncomingReferralCode,
  getQuestionsForChapter,
  getQuestionsForDuel,
  getSessionToken,
  saveCurrentStudent,
  saveExamAttempt,
} from "@/lib/platformStore";
import {
  DuelSnapshot,
  ExamAttempt,
  Question,
  StreamType,
  SubjectId,
} from "@/types/platform";
import QuestionDiagram from "@/components/QuestionDiagram";
import MathOptionText from "@/components/MathOptionText";
import { awardXp, playCelebrationSound } from "@/lib/gamification";
import { recordMistakesBatch } from "@/lib/mistakesStore";
import {
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from "@/lib/phoneUtils";
import { trackEvent } from "@/lib/analytics";

function ExamRunner() {
  const params = useParams<{ subjectId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const subjectId = (params.subjectId || "physics") as SubjectId;
  const governorate = searchParams.get("gov") || "القاهرة";
  const stream = (searchParams.get("stream") || "science_bio") as StreamType;
  const scope = (searchParams.get("scope") || "full") as ExamScope;
  const chapterParam = searchParams.get("chapter") || "";
  const duelParamId = searchParams.get("duel") || "";

  const subjectMeta = getSubjectMeta(subjectId);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [duelSnap, setDuelSnap] = useState<DuelSnapshot | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [showLeadGate, setShowLeadGate] = useState(false);
  const [retakeGuard, setRetakeGuard] = useState<{
    blocked: boolean;
    reason?: "finish_first_station" | "upgrade_vip";
    latestAttemptId?: string;
  }>({ blocked: false });

  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [gateError, setGateError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const startTimeRef = useRef<number>(Date.now());
  const autoSubmittedRef = useRef<boolean>(false);
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftStorageKey = `meqyas_exam_draft_v1_${subjectId}_${scope}_${chapterParam}_${duelParamId}`;

  // Persist active exam answers, index, and timer deadline across page refreshes!
  useEffect(() => {
    if (typeof window === "undefined" || questions.length === 0) return;
    try {
      const deadlineMs = Date.now() + secondsLeft * 1000;
      window.sessionStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          questionIds: questions.map((q) => q.id),
          answers,
          currentIndex,
          deadlineMs,
          startTimeMs: startTimeRef.current,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [answers, currentIndex, draftStorageKey, questions, secondsLeft]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    trackEvent("exam_start", { subject: subjectId, scope });
    const existing = getCurrentStudent();
    if (existing) {
      setStudentName(existing.name);
      setStudentPhone(existing.phone);
    }

    // Attempt to restore an active in-progress exam after refresh/network drop
    if (typeof window !== "undefined") {
      try {
        const rawDraft = window.sessionStorage.getItem(draftStorageKey);
        if (rawDraft) {
          const draft = JSON.parse(rawDraft) as {
            questionIds?: string[];
            answers?: Record<string, number>;
            currentIndex?: number;
            deadlineMs?: number;
            startTimeMs?: number;
          };
          if (
            Array.isArray(draft.questionIds) &&
            draft.questionIds.length > 0 &&
            typeof draft.deadlineMs === "number" &&
            draft.deadlineMs > Date.now() + 5000
          ) {
            const pool = getAllQuestions(subjectId);
            const restoredQs = draft.questionIds
              .map((id) => pool.find((q) => q.id === id))
              .filter((q): q is Question => Boolean(q));
            if (restoredQs.length === draft.questionIds.length) {
              setRetakeGuard({ blocked: false });
              setQuestions(restoredQs);
              setAnswers(draft.answers || {});
              setCurrentIndex(
                Math.min(restoredQs.length - 1, Math.max(0, draft.currentIndex || 0))
              );
              setSecondsLeft(
                Math.max(5, Math.round((draft.deadlineMs - Date.now()) / 1000))
              );
              if (draft.startTimeMs) startTimeRef.current = draft.startTimeMs;
              return () => {
                if (advanceTimeoutRef.current)
                  clearTimeout(advanceTimeoutRef.current);
              };
            }
          }
        }
      } catch {
        // fall through to fresh exam load
      }
    }

    if (duelParamId) {
      setRetakeGuard({ blocked: false });
      fetchDuelSnapshot(duelParamId).then((snap) => {
        if (snap) {
          setDuelSnap(snap);
          setQuestions(getQuestionsForDuel(subjectId, snap.questionIds));
        } else {
          setQuestions(getDiagnosticQuestionsForSubject(subjectId, scope));
        }
      });
    } else if (chapterParam) {
      const freeChosen = getFreeChosenChapter(subjectId);
      if (!existing?.isPremium && freeChosen && freeChosen !== chapterParam) {
        setRetakeGuard({
          blocked: true,
          reason: "upgrade_vip",
        });
        return;
      }
      if (!existing?.isPremium && !freeChosen) {
        claimFreeChapterForSubject(subjectId, chapterParam);
      }
      setRetakeGuard({ blocked: false });
      const chQs = getQuestionsForChapter(subjectId, chapterParam);
      setQuestions(
        chQs.length > 0
          ? chQs
          : getDiagnosticQuestionsForSubject(subjectId, scope)
      );
    } else {
      const eligibility = checkSubjectRetakeEligibility(subjectId);
      if (!eligibility.allowed) {
        setRetakeGuard({
          blocked: true,
          reason: eligibility.reason,
          latestAttemptId: eligibility.latestAttemptId,
        });
        return;
      }
      setRetakeGuard({ blocked: false });
      setQuestions(getDiagnosticQuestionsForSubject(subjectId, scope));
    }

    return () => {
      if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    };
  }, [chapterParam, draftStorageKey, duelParamId, scope, subjectId]);

  const finalizeAndSaveAttempt = useCallback(
    async (name: string, phone: string) => {
      if (isSaving) return;
      setIsSaving(true);
      try {
        const existing = getCurrentStudent();
        const cleanPhone =
          normalizeEgyptianPhone(phone) || phone.trim() || existing?.phone || "";
        const studentId = existing?.id || `stu-${Date.now()}`;
        const profile = {
          ...(existing || {}),
          id: studentId,
          name: name.trim() || existing?.name || "طالب مِقياس",
          email: existing?.email || `${studentId}@meqyas.local`,
          phone: cleanPhone,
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
          duelAgainst: duelSnap || undefined,
          answers,
          lessonBreakdown: evaluation.lessonBreakdown,
          weakestThreeLessonIds: evaluation.weakestThreeLessonIds,
          createdAt: new Date().toISOString(),
        };

        // Save attempt (fire-and-forget cloud sync when skipping phone gate for instant navigation)
        if (phone.trim()) {
          await saveExamAttempt(attempt);
        } else {
          void saveExamAttempt(attempt);
        }

        // Automatically record wrong AND unanswered (skipped) questions in Mistakes Notebook
        const mistakeItems = questions
          .filter((q) => answers[q.id] !== q.correctIndex)
          .map((q) => {
            const isSkipped = answers[q.id] === undefined;
            return {
              questionId: q.id,
              subject: subjectId,
              lessonId: q.lessonId,
              chosenOption: isSkipped ? -1 : answers[q.id],
              correctOption: q.correctIndex,
              status: (isSkipped ? "skipped" : "wrong") as "skipped" | "wrong",
            };
          });
        recordMistakesBatch(mistakeItems);

        if (typeof window !== "undefined") {
          try {
            window.sessionStorage.removeItem(draftStorageKey);
          } catch {
            // ignore
          }
        }

        awardXp(100 + evaluation.score * 5);
        playCelebrationSound();
        trackEvent("exam_complete", {
          subject: subjectId,
          scope,
          score: evaluation.score,
          total: evaluation.total,
        });
        router.push(`/results/${attemptId}`);
      } finally {
        setIsSaving(false);
      }
    },
    [answers, duelSnap, governorate, isSaving, questions, router, stream, subjectId]
  );

  const handleRequestFinish = useCallback(() => {
    const existing = getCurrentStudent();
    const hasSession = Boolean(getSessionToken());
    const isSignedIn = Boolean(
      existing &&
        (hasSession ||
          existing.phone ||
          (existing.email && !existing.email.endsWith("@meqyas.local")))
    );
    if (isSignedIn && existing) {
      finalizeAndSaveAttempt(existing.name, existing.phone || "");
    } else {
      setShowLeadGate(true);
    }
  }, [finalizeAndSaveAttempt]);

  useEffect(() => {
    if (questions.length === 0 || showLeadGate) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            handleRequestFinish();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [handleRequestFinish, questions.length, showLeadGate]);

  const formattedTime = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [secondsLeft]);

  const answeredCount = Object.keys(answers).length;
  const currentQuestion = questions[currentIndex];
  const progressPct =
    questions.length > 0
      ? Math.round(((currentIndex + 1) / questions.length) * 100)
      : 0;

  const handleSkipGate = useCallback(() => {
    setGateError("");
    void finalizeAndSaveAttempt(studentName.trim() || "طالب مِقياس", "");
  }, [finalizeAndSaveAttempt, studentName]);

  useEffect(() => {
    if (!showLeadGate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleSkipGate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSkipGate, showLeadGate]);

  const handleManualGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (studentName.trim().length < 2) {
      setGateError("اكتب اسمك الأول عشان يظهر في خريطتك.");
      return;
    }
    if (!isValidEgyptianMobile(studentPhone)) {
      setGateError("اكتب رقم موبايل مصري صحيح (١١ رقم يبدأ بـ 01).");
      return;
    }
    setGateError("");
    void finalizeAndSaveAttempt(studentName, studentPhone);
  };

  if (retakeGuard.blocked) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center space-y-5">
        <div className="bg-white rounded-3xl p-6 border-2 border-slate-200 shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            {retakeGuard.reason === "finish_first_station" ? (
              <Play className="w-7 h-7 fill-current" />
            ) : (
              <Crown className="w-7 h-7" />
            )}
          </div>

          {retakeGuard.reason === "finish_first_station" ? (
            <>
              <h2 className="text-xl font-black text-slate-900">
                قِسنا مستواك في {subjectMeta?.name} خلاص! 🎯
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
                عشان متعيدش نفس المستوى على الفاضي — ادخل قفّل{" "}
                <strong>المحطة العلاجية الأولى مجاناً</strong> الأول، وأول ما
                تخلصها هيتفتحلك <strong>امتحان قياس التطور بأسئلة جديدة</strong>{" "}
                تشوف بيه فرق مستواك وترتيبك!
              </p>
              <Link
                href={
                  retakeGuard.latestAttemptId
                    ? `/results/${retakeGuard.latestAttemptId}`
                    : "/"
                }
                className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 transition"
              >
                <span>افتح مسار خطتي وابدأ المحطة ١</span>
              </Link>
            </>
          ) : (
            <>
              <h2 className="text-xl font-black text-slate-900">
                خلصت الامتحان المجاني وإعادة التطور في {subjectMeta?.name}! 🏆
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-semibold">
                اشترك في الباقة الكاملة لـ «مِقياس» (٤٩ ج.م شهرياً فقط!) عشان
                تفتح <strong>امتحانات متخصصة على كل باب لوحده</strong> وامتحانات
                شاملة غير محدودة لكل مواد شعبتك، أو امتحن مادة تانية مجاناً!
              </p>
              <div className="space-y-2.5">
                <Link
                  href="/subscribe"
                  className="w-full py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition"
                >
                  <Crown className="w-4 h-4" />
                  <span>اشترك VIP وافتح امتحانات بلا حدود</span>
                </Link>
                <Link
                  href="/"
                  className="block py-2.5 text-xs font-extrabold text-blue-600 hover:underline"
                >
                  أو اختار مادة تانية مجاناً
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center font-bold text-slate-500">
        بنجهزلك الأسئلة...
      </div>
    );
  }

  const isLastQuestion = currentIndex === questions.length - 1;

  return (
    <div className="max-w-lg mx-auto px-4 pt-5 pb-16 min-h-[calc(100vh-3.5rem)] flex flex-col">
      {/* Duolingo-style Clean Top Progress Bar */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/"
          aria-label="خروج"
          className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
        >
          <X className="w-5 h-5" />
        </Link>

        <div className="flex-1 h-4 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-l from-emerald-500 to-green-500 rounded-full transition-all duration-300"
            style={{ width: `${Math.max(5, progressPct)}%` }}
          />
        </div>

        <div
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-black text-xs shrink-0 ${
            secondsLeft <= 60
              ? "bg-rose-100 text-rose-700 animate-pulse"
              : "bg-slate-200/80 text-slate-700"
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span dir="ltr">{formattedTime}</span>
        </div>
      </div>

      {/* Question Meta */}
      {duelSnap && (
        <div className="mb-3 px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs font-black text-amber-950">
          <span className="inline-flex items-center gap-1.5">
            <Swords className="w-4 h-4 text-amber-600" />
            <span>مواجهة ضد {duelSnap.challengerName}</span>
          </span>
          <span>
            هدفه لكسره: {Math.min(duelSnap.total, duelSnap.score + 1)}/{duelSnap.total}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-extrabold text-slate-500">
          {subjectMeta?.name}
          {chapterParam ? ` (${chapterParam})` : ""} • سؤال {currentIndex + 1} من{" "}
          {questions.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setFlaggedIds((prev) => ({
                ...prev,
                [currentQuestion.id]: !prev[currentQuestion.id],
              }))
            }
            className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-lg border transition ${
              flaggedIds[currentQuestion.id]
                ? "bg-amber-100 text-amber-900 border-amber-300"
                : "bg-white text-slate-500 border-slate-200 hover:border-amber-300"
            }`}
          >
            <Flag className="w-3 h-3" />
            <span>
              {flaggedIds[currentQuestion.id] ? "مُعلّم للمراجعة" : "راجع لاحقاً"}
            </span>
          </button>

          {currentIndex > 0 && (
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>السابق</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact 2-Row Free-Navigation Question Grid (Zero Horizontal Scroll) */}
      <div className="grid grid-cols-10 gap-1.5 pb-2 mb-3">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = answers[q.id] !== undefined;
          const isFlagged = Boolean(flaggedIds[q.id]);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                if (advanceTimeoutRef.current) {
                  clearTimeout(advanceTimeoutRef.current);
                }
                setCurrentIndex(idx);
              }}
              aria-label={`سؤال ${idx + 1}`}
              className={`h-7 rounded-lg text-[11px] font-black border transition ${
                isCurrent
                  ? "bg-blue-600 text-white border-blue-700 ring-2 ring-blue-200"
                  : isFlagged
                  ? "bg-amber-100 text-amber-900 border-amber-400"
                  : isAnswered
                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                  : "bg-white text-slate-500 border-slate-200 hover:border-slate-400"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Question Text + Optional SVG Diagram */}
      <div
        className="flex-1"
        dir={subjectId === "english" ? "ltr" : "rtl"}
      >
        <h2
          className={`text-lg sm:text-xl font-black text-slate-900 leading-relaxed mb-3 ${
            subjectId === "english" ? "text-left" : "text-right"
          }`}
        >
          <MathOptionText text={currentQuestion.text} />
        </h2>

        <QuestionDiagram type={currentQuestion.diagram} imageUrl={currentQuestion.imageUrl} sourceLabel={currentQuestion.sourceLabel} />

        {/* Duolingo 3D Tactile Option Buttons (Auto-Advance on Tap) */}
        <div className="space-y-3 mt-5">
          {currentQuestion.options.map((opt, optIdx) => {
            const selected = answers[currentQuestion.id] === optIdx;
            const letters =
              subjectId === "english"
                ? ["A", "B", "C", "D"]
                : ["أ", "ب", "ج", "د"];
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
                    }, 230);
                  }
                }}
                className={`w-full p-4 rounded-2xl border-2 border-b-4 transition-all active:border-b-2 active:translate-y-0.5 flex items-center gap-3 ${
                  subjectId === "english" ? "text-left" : "text-right"
                } ${
                  selected
                    ? "border-blue-600 bg-blue-50 text-blue-950"
                    : "border-slate-200 hover:border-slate-300 bg-white text-slate-800"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl font-black text-sm flex items-center justify-center shrink-0 border ${
                    selected
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-slate-50 text-slate-500 border-slate-200"
                  }`}
                >
                  {letters[optIdx] || optIdx + 1}
                </span>
                <span className="font-bold text-sm sm:text-base leading-snug">
                  <MathOptionText text={opt} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Submit Button (appears clearly on last question or as quiet early finish) */}
      <div className="mt-8 pt-4">
        {isLastQuestion ? (
          <button
            type="button"
            disabled={isSaving}
            onClick={handleRequestFinish}
            className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-70 border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 text-white font-black text-base flex items-center justify-center gap-2 transition"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>
              {isSaving
                ? "جاري حفظ نتيجتك وترتيبك..."
                : "اظهر نتيجتي وخريطة دروسي الآن"}
            </span>
          </button>
        ) : answeredCount >= 5 ? (
          <button
            type="button"
            onClick={handleRequestFinish}
            className="w-full py-2.5 text-center text-xs font-bold text-slate-400 hover:text-slate-700"
          >
            تسليم بدري وإظهار التشخيص ({answeredCount}/{questions.length})
          </button>
        ) : null}
      </div>

      {/* Post-Exam Quick Save Modal (Optional — skippable via Skip, X, or Escape) */}
      {showLeadGate && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <button
              type="button"
              onClick={handleSkipGate}
              aria-label="إغلاق وعرض النتيجة فوراً"
              className="absolute left-4 top-4 p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4 mx-auto">
              <Sparkles className="w-7 h-7" />
            </div>

            <h3 className="text-xl font-black text-slate-900 text-center mb-1">
              عاش! خلصت القياس 🎉
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 text-center mb-5">
              سجّل اسمك ورقمك عشان تحفظ نتيجتك وترتيبك في{" "}
              <strong>{governorate}</strong> على أي جهاز — أو تخطّى وشوف
              نتيجتك فوراً.
            </p>

            <form onSubmit={handleManualGateSubmit} className="space-y-3">
              <div className="relative">
                <input
                  type="text"
                  placeholder="اسمك الأول (مثال: محمد)"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full rounded-2xl border-2 border-slate-200 px-3.5 py-3 pr-10 text-sm font-bold focus:border-emerald-500 focus:outline-none"
                />
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
              </div>

              <div className="relative">
                <input
                  type="tel"
                  dir="ltr"
                  placeholder="01012345678"
                  value={studentPhone}
                  onChange={(e) => setStudentPhone(e.target.value)}
                  className="w-full rounded-2xl border-2 border-slate-200 px-3.5 py-3 text-right text-sm font-bold focus:border-emerald-500 focus:outline-none"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>

              <div className="min-h-[38px] flex items-center">
                {gateError && (
                  <div className="w-full flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-2 rounded-xl">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{gateError}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-70 border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 text-white font-black text-base transition"
              >
                {isSaving
                  ? "جاري حفظ نتيجتك وترتيبك..."
                  : "احفظ وافتح نتيجتي الآن"}
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={handleSkipGate}
                className="w-full py-2.5 rounded-xl text-xs font-extrabold text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
              >
                تخطي الآن وعرض النتيجة فوراً ←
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
        <div className="p-12 text-center font-bold text-slate-500">...</div>
      }
    >
      <ExamRunner />
    </Suspense>
  );
}
