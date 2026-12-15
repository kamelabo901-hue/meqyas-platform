"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  ExternalLink,
  FlaskConical,
  Gift,
  KeyRound,
  Play,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import {
  getAllLessons,
  getAllQuestions,
  getAttemptById,
  getCurrentStudent,
  getRemedialQuestionsForLesson,
  getStudentRewardEntitlements,
  saveExamAttempt,
  syncWithCloudServer,
} from "@/lib/platformStore";
import { loadSavedStudyPlan, saveStudyPlan } from "@/lib/studyPlanEngine";
import { trackEvent } from "@/lib/analytics";
import { Lesson, Question } from "@/types/platform";
import QuestionDiagram from "@/components/QuestionDiagram";
import BidiText from "@/components/BidiText";
import {
  awardXp,
  getStudentRankTitle,
  playCelebrationSound,
  playCorrectSound,
  playWrongSound,
} from "@/lib/gamification";
import { recordMistakesBatch } from "@/lib/mistakesStore";

function formatSeconds(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

type StationStep = "video" | "lab" | "quiz" | "done";

function RemedialContent() {
  const params = useParams<{ lessonId: string }>();
  const searchParams = useSearchParams();
  const lessonId = params.lessonId;
  const attemptId = searchParams.get("attemptId") || "";

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [workedExample, setWorkedExample] = useState<Question | null>(null);
  const [showShortVideo, setShowShortVideo] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [isRouteLocked, setIsRouteLocked] = useState(false);

  // Duolingo Step-by-Step Station State
  const [step, setStep] = useState<StationStep>("video");
  const [labChoice, setLabChoice] = useState<number | null>(null);
  const [phetLoaded, setPhetLoaded] = useState(false);
  // Instant Native Wire Lab Sliders (for phys-l1 zero-wait visual intuition!)
  const [wireLengthMult, setWireLengthMult] = useState(1);
  const [wireRadiusMult, setWireRadiusMult] = useState(1);
  const [wireStretchedMode, setWireStretchedMode] = useState(false);

  // Duolingo One-by-One Instant Feedback Quiz State
  const [qIdx, setQIdx] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [comboStreak, setComboStreak] = useState(0);
  const [earnedSessionXp, setEarnedSessionXp] = useState(0);
  const [rankTitle, setRankTitle] = useState("بداية البطل 🎯");

  useEffect(() => {
    const found = getAllLessons().find((l) => l.id === lessonId) || null;
    setLesson(found);
    const allRemedial = getRemedialQuestionsForLesson(lessonId);
    const lessonDiagnostic = getAllQuestions().filter(
      (q) => q.lessonId === lessonId && q.phase === "diagnostic"
    );
    // Keep 5 full remedial questions in the quiz whenever >= 5 exist in the lesson bank!
    if (allRemedial.length >= 6) {
      setWorkedExample(allRemedial[0]);
      setQuestions(allRemedial.slice(1, 6));
    } else if (allRemedial.length === 5) {
      setWorkedExample(lessonDiagnostic[0] || allRemedial[0]);
      setQuestions(allRemedial);
    } else {
      setWorkedExample(lessonDiagnostic[0] || allRemedial[0] || null);
      setQuestions(allRemedial);
    }
    setShowShortVideo(false);
    setPhetLoaded(false);
    trackEvent("remedial_start", { lesson_id: lessonId });
    const stu = getCurrentStudent();
    const ent = getStudentRewardEntitlements(stu);
    const applyLockCheck = (premiumFlag: boolean, unlockedCount: number) => {
      setIsPremium(premiumFlag);
      if (!premiumFlag && found) {
        let allowed = false;
        if (attemptId) {
          const att = getAttemptById(attemptId);
          if (att) {
            const weakIdx = att.weakestThreeLessonIds.indexOf(found.id);
            if (weakIdx >= 0 && weakIdx < unlockedCount) {
              allowed = true;
            }
          }
        }
        if (!allowed) {
          const subjectLessons = getAllLessons(found.subjectId);
          const subjIdx = subjectLessons.findIndex((l) => l.id === found.id);
          if (!attemptId && subjIdx >= 0 && subjIdx < 2) {
            allowed = true;
          }
        }
        setIsRouteLocked(!allowed);
      } else {
        setIsRouteLocked(false);
      }
    };

    applyLockCheck(ent.isPremium, ent.unlockedWeakLessonsCount);

    // Server-authoritative VIP check: revokes any client-side localStorage tampering immediately
    let active = true;
    syncWithCloudServer().then((res) => {
      if (!active || !res) return;
      const freshEnt = getStudentRewardEntitlements(getCurrentStudent());
      applyLockCheck(Boolean(res.isPremium), freshEnt.unlockedWeakLessonsCount);
    });
    return () => {
      active = false;
    };
  }, [attemptId, lessonId]);

  if (isRouteLocked && lesson) {
    return (
      <div className="max-w-md mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-amber-300 shadow-lg space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Crown className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-black text-slate-900">
            المحطة العلاجية دي مقفولة للـ VIP 🔒
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-semibold leading-relaxed">
            درس «<strong>{lesson.title}</strong>» ضمن المحطات المتقدمة في خطتك.
            اشترك VIP (٤٩ ج/شهر) لفتح كل المحطات العلاجية وأبواب الـ ٦ مواد، أو
            ادعُ صديقاً لفتح المحطة ٢ لمادة واحدة.
          </p>
          <div className="space-y-2.5 pt-1">
            <Link
              href={`/subscribe?reason=station&attemptId=${attemptId}`}
              className="w-full py-3.5 rounded-2xl bg-slate-900 hover:bg-blue-700 text-white font-black text-sm flex items-center justify-center gap-2 transition"
            >
              <Crown className="w-4 h-4 text-amber-400" />
              <span>اشترك VIP الآن (٤٩ ج/شهر)</span>
            </Link>
            <Link
              href="/rewards"
              className="block py-2 text-xs font-extrabold text-indigo-700 hover:underline"
            >
              أو افتح المحطة ٢ لمادة واحدة بدعوة صديق 🎁
            </Link>
            <Link
              href={attemptId ? `/results/${attemptId}` : "/"}
              className="block py-1 text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              العودة لخطتي
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <p className="font-bold text-slate-600 mb-4">لم يتم العثور على الدرس.</p>
        <Link
          href="/"
          className="px-5 py-3 rounded-2xl bg-blue-600 text-white font-black text-sm"
        >
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  const backHref = attemptId ? `/results/${attemptId}` : "/summaries";
  const currentQ = questions[qIdx];

  const progressPct =
    step === "video"
      ? 22
      : step === "lab"
      ? 45
      : step === "quiz"
      ? 50 + Math.round(((qIdx + (chosenOpt !== null ? 1 : 0)) / Math.max(1, questions.length)) * 45)
      : 100;

  const handleSelectQuizOption = (optIdx: number) => {
    if (chosenOpt !== null || !currentQ) return;
    setChosenOpt(optIdx);
    if (optIdx === currentQ.correctIndex) {
      playCorrectSound();
      setCorrectCount((c) => c + 1);
      setComboStreak((s) => s + 1);
      const gain = 15 + (comboStreak >= 2 ? 5 : 0);
      awardXp(gain);
      setEarnedSessionXp((x) => x + gain);
    } else {
      playWrongSound();
      setComboStreak(0);
      if (lesson) {
        recordMistakesBatch([
          {
            questionId: currentQ.id,
            subject: lesson.subjectId,
            lessonId: lesson.id,
            chosenOption: optIdx,
            correctOption: currentQ.correctIndex,
          },
        ]);
      }
    }
  };

  const handleNextQuizStep = () => {
    if (qIdx < questions.length - 1) {
      setQIdx((i) => i + 1);
      setChosenOpt(null);
      return;
    }

    // Finished all remedial questions! Save progress & celebrate
    const finalScore = correctCount;
    if (attemptId) {
      const attempt = getAttemptById(attemptId);
      if (attempt) {
        const updatedBreakdown = attempt.lessonBreakdown.map((lb) => {
          if (lb.lessonId !== lesson.id) return lb;
          const newPct =
            questions.length > 0
              ? Math.max(
                  lb.percentage,
                  Math.round((finalScore / questions.length) * 100)
                )
              : lb.percentage;
          return {
            ...lb,
            percentage: newPct,
            remedialCompleted: true,
            remedialScore: finalScore,
            remedialTotal: questions.length,
          };
        });
        // Keep original diagnostic score 100% honest (no artificial bonus inflation!)
        saveExamAttempt({
          ...attempt,
          lessonBreakdown: updatedBreakdown,
        });
      }
    }
    const updatedGami = awardXp(80);
    setEarnedSessionXp((x) => x + 80);
    setRankTitle(getStudentRankTitle(updatedGami.xp));
    playCelebrationSound();

    // Auto-sync completion of this lesson's tasks in the 7-day study plan!
    const savedPlan = loadSavedStudyPlan();
    if (savedPlan) {
      let changed = false;
      const nextDays = savedPlan.days.map((d) => ({
        ...d,
        tasks: d.tasks.map((t) => {
          if (
            t.lessonId === lesson.id &&
            (t.type === "summary_video" || t.type === "lab_quiz") &&
            !t.completed
          ) {
            changed = true;
            return { ...t, completed: true };
          }
          return t;
        }),
      }));
      if (changed) {
        saveStudyPlan({ ...savedPlan, days: nextDays });
      }
    }

    trackEvent("remedial_complete", {
      lesson_id: lesson.id,
      score: finalScore,
      total: questions.length,
    });
    setStep("done");
  };

  // Strictly cap every rescue video clip to 4 minutes (240s) so students never face boring 4-hour lectures!
  const cappedEndSeconds = Math.min(
    lesson.endSeconds,
    lesson.startSeconds + 240
  );
  const clipMinutes = Math.max(
    1,
    Math.round((cappedEndSeconds - lesson.startSeconds) / 60)
  );
  const embedYoutubeUrl = `https://www.youtube.com/embed/${lesson.youtubeId}?start=${lesson.startSeconds}&end=${cappedEndSeconds}&rel=0`;
  const directYoutubeUrl = `https://www.youtube.com/watch?v=${lesson.youtubeId}&t=${lesson.startSeconds}s`;
  const summaryCards = lesson.summaryCards;

  return (
    <div className="max-w-lg mx-auto px-4 pt-5 pb-20 min-h-[calc(100vh-3.5rem)] flex flex-col">
      {/* Duolingo Station Progress Bar */}
      <div className="flex items-center gap-3 mb-5">
        <Link
          href={backHref}
          aria-label="العودة للمسار"
          className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
        >
          <X className="w-5 h-5" />
        </Link>

        <div className="flex-1 h-4 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-l from-emerald-500 to-green-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <span className="text-xs font-black text-emerald-700 shrink-0">
          {step === "video"
            ? "١ / ٣"
            : step === "lab"
            ? "٢ / ٣"
            : step === "quiz"
            ? "٣ / ٣"
            : "تم ✓"}
        </span>
      </div>

      {/* STEP 1: Rich Bite-Sized Micro-Lesson (2-Min Cards + Worked Example + Optional 4-Min Video) */}
      {step === "video" && (
        <div className="flex-1 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-black bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                خطوة ١: افهم الدرس في دقيقتين (بدون رغي)
              </span>
              <h1 className="text-xl font-black text-slate-900 mt-1.5">
                {lesson.title}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">{lesson.shortDesc}</p>
            </div>

            {/* Rich Study Cards (Core Rule + Exam Trap + 10-Second Key) */}
            {summaryCards.map((card) => (
              <div key={card.id} className="space-y-2.5">
                <div className="p-4 rounded-2xl bg-blue-50/80 border-2 border-blue-200">
                  <p className="text-xs font-black text-blue-900 mb-1.5">
                    📘 القاعدة بالخلاصة ({card.title}):
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                    <BidiText text={card.rule} />
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-rose-50/80 border-2 border-rose-200">
                  <p className="text-xs font-black text-rose-800 flex items-center gap-1.5 mb-1">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>أشهر فخ في امتحان الوزارة:</span>
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                    <BidiText text={card.examTrap} />
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200">
                  <p className="text-xs font-black text-amber-900 flex items-center gap-1.5 mb-1">
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>الزتونة (مفتاح الحل في ١٠ ثواني):</span>
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                    <BidiText text={card.quickKey} />
                  </p>
                </div>
              </div>
            ))}

            {/* Step-by-Step Worked Example right before testing */}
            {workedExample && (
              <div className="p-4 rounded-2xl bg-white border-2 border-slate-200 shadow-sm space-y-2.5">
                <span className="inline-block text-[11px] font-black bg-slate-900 text-white px-2.5 py-0.5 rounded-full">
                  ✍️ مثال محلول خطوة بخطوة
                </span>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 leading-relaxed">
                  <BidiText text={workedExample.text} />
                </p>
                <QuestionDiagram type={workedExample.diagram} imageUrl={workedExample.imageUrl} sourceLabel={workedExample.sourceLabel} />
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                  <p className="font-black text-emerald-800">
                    ✓ الإجابة الصحيحة:{" "}
                    <BidiText
                      text={workedExample.options[workedExample.correctIndex]}
                    />
                  </p>
                  <p className="font-bold text-slate-700 leading-relaxed">
                    💡 طريقة الحل: <BidiText text={workedExample.explanation} />
                  </p>
                </div>
              </div>
            )}

            {/* Collapsible 4-Minute Rescue Video Clip (No 4-hour intimidation!) */}
            <div className="rounded-2xl border-2 border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setShowShortVideo((v) => !v)}
                className="w-full p-3.5 flex items-center justify-between gap-2 text-right hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-black text-slate-900">
                      {showShortVideo
                        ? "إخفاء مقطع الفيديو"
                        : `لسه محتاج فيديو؟ شغّل مقطع إنقاذ (${clipMinutes} دقايق فقط)`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {lesson.teacherName} • مقصوص بالظبط من{" "}
                      {formatSeconds(lesson.startSeconds)} إلى{" "}
                      {formatSeconds(cappedEndSeconds)}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-black bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full shrink-0">
                  {clipMinutes} د
                </span>
              </button>

              {showShortVideo && (
                <div className="p-3 pt-0 space-y-2">
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900">
                    <iframe
                      src={embedYoutubeUrl}
                      title={lesson.videoTitle}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>المقطع هيقف تلقائياً بعد {clipMinutes} دقايق عشان متضيعش وقتك.</span>
                    <a
                      href={directYoutubeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline"
                    >
                      <span>يوتيوب</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (lesson.phetUrl || lesson.arabicLab) {
                setStep("lab");
              } else {
                setStep("quiz");
              }
            }}
            className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 text-white font-black text-base flex items-center justify-center gap-2 transition"
          >
            <span>
              {lesson.phetUrl || lesson.arabicLab
                ? "فهمت الخلاصة، يلا أجرب بإيدي"
                : `جاهز للتحدي (${questions.length} أسئلة)`}
            </span>
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* STEP 2: Interactive PhET Simulation OR Arabic Lab */}
      {step === "lab" && (
        <div className="flex-1 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-black bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full">
                {lesson.phetUrl ? (
                  <FlaskConical className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                خطوة ٢: جرّب الفكرة بإيدك
              </span>
              <h2 className="text-xl font-black text-slate-900 mt-1.5">
                {lesson.phetUrl
                  ? "معمل المحاكاة التفاعلي (PhET)"
                  : "تطبيق سريع قبل التحدي"}
              </h2>
            </div>

            {lesson.phetUrl && (
              <>
                {lesson.phetTip && (
                  <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-950 leading-relaxed">
                    🧪 {lesson.phetTip}
                  </div>
                )}

                {/* Instant Native Interactive Wire Simulator for Physics L1 (0ms load even on slow data!) */}
                {lesson.id === "phys-l1" && (() => {
                  const rMult = wireStretchedMode
                    ? 1 / Math.sqrt(wireLengthMult)
                    : wireRadiusMult;
                  const resFactor = wireStretchedMode
                    ? wireLengthMult * wireLengthMult
                    : wireLengthMult / (wireRadiusMult * wireRadiusMult);
                  const resDisplay =
                    Math.abs(resFactor - Math.round(resFactor)) < 0.01
                      ? `${Math.round(resFactor)} R`
                      : `${resFactor.toFixed(2)} R`;

                  return (
                    <div className="p-4 rounded-2xl bg-white border-2 border-blue-200 space-y-3 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-blue-900">
                          ⚡ محاكي السلك الفوري (R = ρ·L / πr²)
                        </span>
                        <button
                          type="button"
                          onClick={() => setWireStretchedMode((v) => !v)}
                          className={`text-[11px] font-black px-2.5 py-1 rounded-full border transition ${
                            wireStretchedMode
                              ? "bg-rose-600 text-white border-rose-600"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {wireStretchedMode
                            ? "وضع: سُحب السلك (ثبوت الحجم) ✓"
                            : "جرب وضع (سُحب السلك)"}
                        </button>
                      </div>

                      {/* Visual Dynamic Copper Wire */}
                      <div className="h-20 rounded-xl bg-slate-900 flex items-center justify-center px-4 overflow-hidden">
                        <div
                          className="rounded-full bg-gradient-to-b from-amber-300 via-orange-500 to-amber-700 transition-all duration-200 shadow-lg"
                          style={{
                            width: `${Math.min(100, Math.max(22, wireLengthMult * 33))}%`,
                            height: `${Math.min(54, Math.max(8, rMult * 22))}px`,
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-extrabold text-slate-700 mb-1">
                            الطول (L): {wireLengthMult}×
                          </label>
                          <input
                            type="range"
                            min={0.5}
                            max={3}
                            step={0.5}
                            value={wireLengthMult}
                            onChange={(e) =>
                              setWireLengthMult(Number(e.target.value))
                            }
                            className="w-full accent-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block font-extrabold text-slate-700 mb-1">
                            نصف القطر (r):{" "}
                            {wireStretchedMode
                              ? `${rMult.toFixed(2)}× (تلقائي)`
                              : `${wireRadiusMult}×`}
                          </label>
                          <input
                            type="range"
                            min={0.5}
                            max={2}
                            step={0.5}
                            disabled={wireStretchedMode}
                            value={wireRadiusMult}
                            onChange={(e) =>
                              setWireRadiusMult(Number(e.target.value))
                            }
                            className="w-full accent-emerald-600 disabled:opacity-40"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between bg-blue-50 px-3 py-2 rounded-xl text-xs font-black text-blue-950">
                        <span>المقاومة الجديدة للسلك:</span>
                        <span className="text-base text-blue-700" dir="ltr">
                          {resDisplay}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                <div className="relative w-full h-[380px] rounded-2xl overflow-hidden bg-slate-900 border-2 border-slate-200">
                  {!phetLoaded && (
                    <div className="absolute inset-0 z-10 bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center space-y-3">
                      <div className="w-9 h-9 rounded-full border-4 border-indigo-400 border-t-transparent animate-spin" />
                      <p className="text-xs sm:text-sm font-black">
                        جاري تشغيل معمل المحاكاة التفاعلي (PhET)...
                      </p>
                      <p className="text-[11px] text-slate-400 max-w-xs">
                        بيفتح في ثواني باللغة العربية — ولو النت بطيء تقدر تفتحه في شاشة كاملة أو تكمل للتحدي تحت.
                      </p>
                      <a
                        href={lesson.phetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black transition"
                      >
                        <span>فتح المحاكاة في شاشة كاملة</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                  <iframe
                    src={lesson.phetUrl}
                    title={`PhET - ${lesson.title}`}
                    onLoad={() => setPhetLoaded(true)}
                    className="w-full h-full border-0"
                    allow="fullscreen"
                    allowFullScreen
                  />
                </div>

                <div className="flex justify-end">
                  <a
                    href={lesson.phetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-700 hover:underline"
                  >
                    <span>تكبير المعمل في نافذة مستقلة</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </>
            )}

            {lesson.arabicLab && (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 text-center">
                  <p className="text-base font-black text-slate-900">
                    «<BidiText text={lesson.arabicLab.sentence} />»
                  </p>
                  <span className="inline-block mt-2 text-xs font-extrabold bg-amber-200 text-amber-950 px-3 py-0.5 rounded-full">
                    (<BidiText text={lesson.arabicLab.targetWord} />)
                  </span>
                </div>

                <p className="font-extrabold text-sm text-slate-800">
                  <BidiText text={lesson.arabicLab.question} />
                </p>

                <div className="space-y-2.5">
                  {lesson.arabicLab.options.map((opt, idx) => {
                    const isRight = idx === lesson.arabicLab!.correctIndex;
                    const isChosen = labChoice === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLabChoice(idx)}
                        className={`w-full p-3.5 rounded-2xl border-2 border-b-4 text-right text-sm font-bold transition ${
                          labChoice === null
                            ? "border-slate-200 bg-white hover:border-amber-400"
                            : isRight
                            ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                            : isChosen
                            ? "border-rose-400 bg-rose-50 text-rose-950"
                            : "border-slate-100 opacity-50"
                        }`}
                      >
                        <BidiText text={opt} />
                      </button>
                    );
                  })}
                </div>

                {labChoice !== null && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-950 leading-relaxed">
                    💡 <BidiText text={lesson.arabicLab.hint} />
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setStep("quiz")}
            className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 text-white font-black text-base flex items-center justify-center gap-2 transition"
          >
            <span>جاهز للتحدي ({questions.length} أسئلة)</span>
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* STEP 3: Duolingo One-by-One Instant Feedback Quiz */}
      {step === "quiz" && currentQ && (
        <div className="flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1 text-[11px] font-black bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                تحدي تقفيل الدرس • سؤال {qIdx + 1} من {questions.length}
              </span>
              {comboStreak >= 2 && (
                <span className="text-[11px] font-black bg-orange-100 text-orange-700 px-2.5 py-0.5 rounded-full animate-bounce">
                  🔥 {comboStreak} صح ورا بعض!
                </span>
              )}
            </div>

            <h2 className="text-lg font-black text-slate-900 leading-relaxed mb-3">
              <BidiText text={currentQ.text} />
            </h2>

            <QuestionDiagram type={currentQ.diagram} imageUrl={currentQ.imageUrl} sourceLabel={currentQ.sourceLabel} />

            <div className="space-y-3 mt-4">
              {currentQ.options.map((opt, optIdx) => {
                const isChosen = chosenOpt === optIdx;
                const isCorrect = currentQ.correctIndex === optIdx;

                let cls =
                  "border-slate-200 bg-white text-slate-800 hover:border-blue-400";
                if (chosenOpt !== null && isCorrect) {
                  cls = "border-emerald-500 bg-emerald-50 text-emerald-950";
                } else if (chosenOpt !== null && isChosen && !isCorrect) {
                  cls = "border-rose-500 bg-rose-50 text-rose-950";
                } else if (chosenOpt !== null) {
                  cls = "border-slate-100 bg-white text-slate-400 opacity-60";
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    disabled={chosenOpt !== null}
                    onClick={() => handleSelectQuizOption(optIdx)}
                    className={`w-full text-right p-4 rounded-2xl border-2 border-b-4 font-bold text-sm sm:text-base flex items-center justify-between transition ${cls}`}
                  >
                    <span>
                      <BidiText text={opt} />
                    </span>
                    {chosenOpt !== null && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    )}
                    {chosenOpt !== null && isChosen && !isCorrect && (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Instant Duolingo Bottom Feedback Drawer */}
          {chosenOpt !== null && (
            <div
              className={`mt-6 rounded-3xl p-4 border-2 ${
                chosenOpt === currentQ.correctIndex
                  ? "bg-emerald-50 border-emerald-300"
                  : "bg-rose-50 border-rose-300"
              }`}
            >
              <p
                className={`font-black text-base mb-1 ${
                  chosenOpt === currentQ.correctIndex
                    ? "text-emerald-800"
                    : "text-rose-800"
                }`}
              >
                {chosenOpt === currentQ.correctIndex
                  ? "عاش يا بطل! إجابة صح ✅"
                  : "خلي بالك من الفخ! 💡"}
              </p>
              <p className="text-xs font-bold text-slate-700 leading-relaxed mb-4">
                <BidiText text={currentQ.explanation} />
              </p>
              <button
                type="button"
                onClick={handleNextQuizStep}
                className={`w-full py-3.5 rounded-2xl border-b-4 active:border-b-0 active:translate-y-0.5 text-white font-black text-base transition ${
                  chosenOpt === currentQ.correctIndex
                    ? "bg-emerald-500 hover:bg-emerald-600 border-emerald-700"
                    : "bg-rose-500 hover:bg-rose-600 border-rose-700"
                }`}
              >
                {qIdx < questions.length - 1 ? "السؤال اللي بعده" : "إنهاء المحطة"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 4: Duolingo Celebration & Subscription Pull */}
      {step === "done" && (
        <div className="flex-1 flex flex-col justify-center text-center py-6 space-y-6">
          <div className="w-20 h-20 rounded-full bg-amber-400 border-b-4 border-amber-600 text-slate-950 flex items-center justify-center mx-auto shadow-xl">
            <Trophy className="w-10 h-10" />
          </div>

          <div>
            <h2 className="text-2xl font-black text-slate-900">
              قفّلت المحطة بنجاح! 🎉
            </h2>
            <p className="text-base font-extrabold text-emerald-600 mt-1">
              جبت {correctCount} من {questions.length} — دلوقتي تقدر تعيد القياس وتقيس تطورك الفعلي!
            </p>
            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="text-xs font-black bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
                ⚡ +{earnedSessionXp} XP
              </span>
              <span className="text-xs font-black bg-indigo-100 text-indigo-900 px-3 py-1 rounded-full">
                رتبتك: {rankTitle}
              </span>
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-3xl p-5 text-right space-y-4">
            <p className="text-sm leading-relaxed font-bold text-slate-200">
              شوفت في ١٠ دقايق بس الدرس بقى سهل إزاي؟{" "}
              <strong className="text-amber-300">
                اشتراك «مِقياس» (٤٩ ج.م شهرياً فقط — بضمان استرداد ١٠٠٪ خلال ٤٨ ساعة)
              </strong>{" "}
              بيفتحلك امتحانات متخصصة على كل باب لوحده + المحطة التانية والتالتة
              + ملخصات التريكات لكل مواد شعبتك!
            </p>

            {isPremium ? (
              <Link
                href={backHref}
                className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 text-white font-black text-base flex items-center justify-center gap-2"
              >
                <span>كمّل للمحطة الجاية في خطتك</span>
                <ArrowLeft className="w-5 h-5" />
              </Link>
            ) : (
              <div className="space-y-2.5">
                <Link
                  href={
                    attemptId
                      ? `/subscribe?attemptId=${attemptId}`
                      : "/subscribe"
                  }
                  className="w-full py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-950 font-black text-base flex items-center justify-center gap-2 transition"
                >
                  <Crown className="w-5 h-5" />
                  <span>اشترك معانا وافتح المحطة ٢ الآن</span>
                </Link>

                <Link
                  href="/rewards"
                  className="w-full py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Gift className="w-4 h-4 text-amber-300" />
                  <span>أو افتح المحطة ٢ لمادة واحدة بدعوة صديق</span>
                </Link>
              </div>
            )}
          </div>

          <Link
            href={backHref}
            className="text-xs font-bold text-slate-500 hover:text-slate-900 underline"
          >
            العودة لخريطة خطتي
          </Link>
        </div>
      )}
    </div>
  );
}

export default function RemedialPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-500">...</div>
      }
    >
      <RemedialContent />
    </Suspense>
  );
}
