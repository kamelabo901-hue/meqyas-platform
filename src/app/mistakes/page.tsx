"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  Crown,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  getActiveMistakes,
  getMasteredMistakes,
  markMistakeMastered,
  SavedMistake,
} from "@/lib/mistakesStore";
import {
  getAllQuestions,
  getCurrentStudent,
  getMyAttempts,
  getStudentRewardEntitlements,
  syncWithCloudServer,
} from "@/lib/platformStore";
import { Question, SubjectId } from "@/types/platform";
import BidiText from "@/components/BidiText";
import QuestionDiagram from "@/components/QuestionDiagram";
import {
  awardXp,
  playCorrectSound,
  playWrongSound,
} from "@/lib/gamification";

const FREE_MISTAKES_LIMIT = 5;

function MistakesNotebookContent() {
  const searchParams = useSearchParams();
  const initialSubj = (searchParams.get("subject") || "all") as
    | SubjectId
    | "all";

  const [filterSubject, setFilterSubject] = useState<SubjectId | "all">(
    initialSubj
  );
  const [activeTab, setActiveTab] = useState<"active" | "mastered">("active");
  const [activeMistakes, setActiveMistakes] = useState<SavedMistake[]>([]);
  const [masteredMistakes, setMasteredMistakes] = useState<SavedMistake[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [unlockedLessonIds, setUnlockedLessonIds] = useState<Set<string>>(
    new Set()
  );

  // Quick Self-Test Quiz Mode from Saved Mistakes
  const [quizMode, setQuizMode] = useState<"off" | "mistakes" | "similar">("off");
  const [quizItems, setQuizItems] = useState<
    Array<{ mistake: SavedMistake; question: Question }>
  >([]);
  const [qIdx, setQIdx] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<number | null>(null);
  const [masteredInSession, setMasteredInSession] = useState(0);

  const reload = () => {
    setActiveMistakes(getActiveMistakes());
    setMasteredMistakes(getMasteredMistakes());
    const stu = getCurrentStudent();
    const ent = getStudentRewardEntitlements(stu);
    setIsPremium(ent.isPremium);
    const unlocked = new Set<string>();
    const attempts = getMyAttempts();
    for (const att of attempts) {
      att.weakestThreeLessonIds
        .slice(0, ent.unlockedWeakLessonsCount)
        .forEach((id) => unlocked.add(id));
    }
    setUnlockedLessonIds(unlocked);
  };

  useEffect(() => {
    reload();
    let active = true;
    syncWithCloudServer().then((res) => {
      if (!active || !res) return;
      reload();
    });
    return () => {
      active = false;
    };
  }, []);

  const allQuestionsMap = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of getAllQuestions()) {
      map.set(q.id, q);
    }
    return map;
  }, []);

  const filteredActive = useMemo(() => {
    return activeMistakes
      .filter((m) => filterSubject === "all" || m.subject === filterSubject)
      .map((m) => ({ mistake: m, question: allQuestionsMap.get(m.questionId) }))
      .filter(
        (x): x is { mistake: SavedMistake; question: Question } =>
          Boolean(x.question)
      );
  }, [activeMistakes, allQuestionsMap, filterSubject]);

  const filteredMastered = useMemo(() => {
    return masteredMistakes
      .filter((m) => filterSubject === "all" || m.subject === filterSubject)
      .map((m) => ({ mistake: m, question: allQuestionsMap.get(m.questionId) }))
      .filter(
        (x): x is { mistake: SavedMistake; question: Question } =>
          Boolean(x.question)
      );
  }, [allQuestionsMap, filterSubject, masteredMistakes]);

  const remainingFreeSlots = Math.max(
    0,
    FREE_MISTAKES_LIMIT - masteredMistakes.length
  );
  // Apply free quota GLOBALLY across all subjects BEFORE filtering by subject tab (no tab bypass!)
  const globalAllowedIds = useMemo(() => {
    if (isPremium) return null;
    return new Set(
      activeMistakes.slice(0, remainingFreeSlots).map((m) => m.questionId)
    );
  }, [activeMistakes, isPremium, remainingFreeSlots]);

  const visibleActive = isPremium
    ? filteredActive
    : filteredActive.filter((item) =>
        globalAllowedIds?.has(item.mistake.questionId)
      );
  const lockedCount = isPremium
    ? 0
    : Math.max(0, filteredActive.length - visibleActive.length);

  // Smart "Similar New Questions" pool: pulls UNSEEN questions from the SAME weak lessons (not repeating the same question!)
  const similarNewItems = useMemo(() => {
    const weakLessonIds = new Set(visibleActive.map((v) => v.mistake.lessonId));
    if (weakLessonIds.size === 0) return [];
    const seenIds = new Set([
      ...activeMistakes.map((m) => m.questionId),
      ...masteredMistakes.map((m) => m.questionId),
    ]);
    const pool = getAllQuestions().filter(
      (q) =>
        weakLessonIds.has(q.lessonId) &&
        !seenIds.has(q.id) &&
        (filterSubject === "all" || q.subjectId === filterSubject)
    );
    const limit = isPremium ? 15 : 5;
    return pool.slice(0, limit).map((q) => ({
      mistake: {
        questionId: q.id,
        subject: q.subjectId,
        lessonId: q.lessonId,
        chosenOption: -1,
        correctOption: q.correctIndex,
        createdAt: new Date().toISOString(),
      } as SavedMistake,
      question: q,
    }));
  }, [activeMistakes, filterSubject, isPremium, masteredMistakes, visibleActive]);

  const startMistakesQuiz = () => {
    if (visibleActive.length === 0) return;
    setQuizItems(visibleActive.slice(0, 15));
    setQIdx(0);
    setChosenOpt(null);
    setMasteredInSession(0);
    setQuizMode("mistakes");
  };

  const startSimilarConceptsQuiz = () => {
    if (similarNewItems.length === 0) return;
    setQuizItems(similarNewItems);
    setQIdx(0);
    setChosenOpt(null);
    setMasteredInSession(0);
    setQuizMode("similar");
  };

  const currentQuizItem = quizItems[qIdx];

  const handleSelectQuizOpt = (optIdx: number) => {
    if (chosenOpt !== null || !currentQuizItem) return;
    setChosenOpt(optIdx);
    if (optIdx === currentQuizItem.question.correctIndex) {
      playCorrectSound();
      if (quizMode === "mistakes") {
        markMistakeMastered(currentQuizItem.mistake.questionId);
      }
      setMasteredInSession((n) => n + 1);
      awardXp(15);
    } else {
      playWrongSound();
    }
  };

  const handleNextQuiz = () => {
    if (qIdx < quizItems.length - 1) {
      setQIdx((i) => i + 1);
      setChosenOpt(null);
    } else {
      setQuizMode("off");
      reload();
    }
  };

  if (quizMode !== "off" && currentQuizItem) {
    const q = currentQuizItem.question;
    return (
      <div className="max-w-lg mx-auto px-4 py-6 pb-20 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full">
            {quizMode === "similar"
              ? "أسئلة جديدة على نفس أفكار أخطائك"
              : "امتحان من أخطائك"}{" "}
            • سؤال {qIdx + 1} من {quizItems.length}
          </span>
          <button
            type="button"
            onClick={() => {
              setQuizMode("off");
              reload();
            }}
            className="text-xs font-bold text-slate-500 hover:text-slate-800"
          >
            خروج للدفتر
          </button>
        </div>

        <div className="bg-white rounded-3xl p-5 border-2 border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base sm:text-lg font-black text-slate-900 leading-relaxed">
            <BidiText text={q.text} />
          </h2>
          <QuestionDiagram type={q.diagram} imageUrl={q.imageUrl} sourceLabel={q.sourceLabel} />

          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const isRight = idx === q.correctIndex;
              const isPicked = chosenOpt === idx;
              let cls =
                "border-slate-200 bg-white text-slate-800 hover:border-blue-400";
              if (chosenOpt !== null && isRight) {
                cls = "border-emerald-500 bg-emerald-50 text-emerald-950";
              } else if (chosenOpt !== null && isPicked && !isRight) {
                cls = "border-rose-500 bg-rose-50 text-rose-950";
              } else if (chosenOpt !== null) {
                cls = "border-slate-100 opacity-55";
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={chosenOpt !== null}
                  onClick={() => handleSelectQuizOpt(idx)}
                  className={`w-full text-right p-3.5 rounded-2xl border-2 border-b-4 font-bold text-sm flex items-center justify-between transition ${cls}`}
                >
                  <span>
                    <BidiText text={opt} />
                  </span>
                  {chosenOpt !== null && isRight && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {chosenOpt !== null && isPicked && !isRight && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {chosenOpt !== null && (
            <div
              className={`p-4 rounded-2xl border-2 space-y-2 ${
                chosenOpt === q.correctIndex
                  ? "bg-emerald-50 border-emerald-300"
                  : "bg-rose-50 border-rose-300"
              }`}
            >
              <p className="text-sm font-black text-slate-900">
                {chosenOpt === q.correctIndex
                  ? "✓ ممتاز! تم نقل السؤال لقائمة «تم إتقانه»"
                  : "لسه محتاج تثبيت — هيفضل محفوظ في دفترك لحد ما تتقنه"}
              </p>
              <p className="text-xs font-bold text-slate-700 leading-relaxed">
                💡 <BidiText text={q.explanation} />
              </p>
              <button
                type="button"
                onClick={handleNextQuiz}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-black text-sm transition"
              >
                {qIdx < quizItems.length - 1
                  ? "السؤال اللي بعده"
                  : `إنهاء التدريب (أتقنت ${masteredInSession} سؤال)`}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-20 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-rose-950 via-slate-900 to-slate-900 text-white rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-black bg-rose-500/20 text-rose-200 border border-rose-400/30 px-3 py-1 rounded-full">
            <BookMarked className="w-3.5 h-3.5" />
            دفتر أخطائي التلقائي
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            كل سؤال غلطت فيه.. محفوظ هنا لحد ما تقفّله
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            نشط حالياً: <strong>{activeMistakes.length}</strong> خطأ • تم
            إتقانه: <strong>{masteredMistakes.length}</strong> سؤال
          </p>
        </div>

        {visibleActive.length > 0 && (
          <div className="flex flex-col gap-2 shrink-0">
            <button
              type="button"
              onClick={startMistakesQuiz}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 text-slate-950 font-black text-xs sm:text-sm transition whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>امتحن نفسك في أخطائك ({visibleActive.length})</span>
            </button>
            {similarNewItems.length > 0 && (
              <button
                type="button"
                onClick={startSimilarConceptsQuiz}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-950 font-black text-xs transition whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  أسئلة جديدة على نفس الأفكار ({similarNewItems.length})
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Subject Filter + Active/Mastered Tabs */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterSubject("all")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black border-2 transition ${
              filterSubject === "all"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            كل المواد
          </button>
          {SUBJECTS_META.filter((s) => s.available).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setFilterSubject(s.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black border-2 transition ${
                filterSubject === s.id
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("active")}
            className={`py-2.5 rounded-xl text-xs font-black border-2 transition ${
              activeTab === "active"
                ? "border-rose-500 bg-rose-50 text-rose-900"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            أخطاء نشطة ({filteredActive.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("mastered")}
            className={`py-2.5 rounded-xl text-xs font-black border-2 transition ${
              activeTab === "mastered"
                ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            تم إتقانها ✓ ({filteredMastered.length})
          </button>
        </div>
      </div>

      {/* List */}
      {activeTab === "active" ? (
        visibleActive.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
            <Sparkles className="w-10 h-10 text-emerald-500 mx-auto" />
            <h2 className="text-lg font-black text-slate-900">
              دفترك نظيف تماماً! 🎉
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              أي سؤال هتغلط فيه في أي امتحان شامل أو باب متخصص هيتحفظ هنا
              تلقائياً عشان تتدرب عليه.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-black text-xs"
            >
              <span>ابدأ قياس جديد</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleActive.map(({ mistake, question }) => {
              const subjName =
                SUBJECTS_META.find((s) => s.id === mistake.subject)?.name || "";
              const isSkipped =
                mistake.status === "skipped" || mistake.chosenOption < 0;
              const isLessonUnlocked =
                isPremium || unlockedLessonIds.has(mistake.lessonId);
              return (
                <div
                  key={mistake.questionId}
                  className="bg-white rounded-2xl p-4 sm:p-5 border-2 border-slate-200 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-black">
                    <div className="flex items-center gap-1.5">
                      <span className="bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full">
                        {subjName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          isSkipped
                            ? "bg-amber-100 text-amber-900"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {isSkipped ? "متروك بدون إجابة" : "إجابة خاطئة"}
                      </span>
                    </div>
                    {isLessonUnlocked ? (
                      <Link
                        href={`/remedial/${mistake.lessonId}`}
                        className="text-blue-700 hover:underline whitespace-nowrap"
                      >
                        افتح المحطة العلاجية للدرس ↗
                      </Link>
                    ) : (
                      <Link
                        href="/subscribe?reason=remedial"
                        className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full hover:bg-amber-100 whitespace-nowrap"
                      >
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>المحطة العلاجية (VIP)</span>
                      </Link>
                    )}
                  </div>

                  <p className="font-black text-sm sm:text-base text-slate-900 leading-relaxed">
                    <BidiText text={question.text} />
                  </p>

                  <div className="space-y-1 text-xs">
                    <p
                      className={`font-bold flex items-start gap-1.5 ${
                        isSkipped ? "text-amber-800" : "text-rose-700"
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        {isSkipped ? "حالة السؤال: " : "إجابتك السابقة: "}
                        <BidiText
                          text={
                            isSkipped
                              ? "متروك بدون إجابة"
                              : question.options[mistake.chosenOption] ||
                                "لم تُجب"
                          }
                        />
                      </span>
                    </p>
                    <p className="text-emerald-700 font-extrabold flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        الإجابة الصحيحة:{" "}
                        <BidiText
                          text={question.options[question.correctIndex]}
                        />
                      </span>
                    </p>
                    <p className="text-slate-700 bg-slate-50 p-2.5 rounded-xl font-semibold leading-relaxed">
                      💡 <BidiText text={question.explanation} />
                    </p>
                  </div>
                </div>
              );
            })}

            {lockedCount > 0 && (
              <div className="rounded-3xl bg-slate-900 text-white p-6 text-center space-y-3">
                <Lock className="w-7 h-7 text-amber-400 mx-auto" />
                <h3 className="text-base font-black">
                  فيه {lockedCount} خطأ إضافي محفوظ في دفترك
                </h3>
                <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                  في الحساب المجاني بتشوف وتتدرّب على أول ٥ أخطاء فقط. اشترك VIP
                  (٤٩ ج/شهر) لفتح دفتر أخطائك بالكامل وتدريب غير محدود عليها!
                </p>
                <Link
                  href="/subscribe?reason=mistakes"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition"
                >
                  <Crown className="w-4 h-4" />
                  <span>فتح دفتر أخطائي بالكامل (VIP)</span>
                </Link>
              </div>
            )}
          </div>
        )
      ) : filteredMastered.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-xs font-bold text-slate-500">
          اضغط «امتحن نفسك في أخطائك» فوق، وكل سؤال هتجاوبه صح هيتنقل هنا فوراً!
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMastered.map(({ mistake, question }) => (
            <div
              key={mistake.questionId}
              className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-200 space-y-1.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>تم إتقانه</span>
              </div>
              <p className="font-bold text-sm text-slate-900">
                <BidiText text={question.text} />
              </p>
              <p className="text-xs font-bold text-emerald-700">
                الإجابة الصح:{" "}
                <BidiText text={question.options[question.correctIndex]} />
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="text-center pt-2">
        <Link
          href="/report"
          className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>العودة لتقريري الشامل</span>
        </Link>
      </div>
    </div>
  );
}

export default function MistakesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-500">
          جاري تحميل دفتر أخطائك...
        </div>
      }
    >
      <MistakesNotebookContent />
    </Suspense>
  );
}
