"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  RefreshCw,
  Repeat,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  getAllAttempts,
  getAllLessons,
  getAllQuestions,
  getCurrentStudent,
  getStudentRewardEntitlements,
} from "@/lib/platformStore";
import { Lesson, Question, SubjectId } from "@/types/platform";
import QuestionDiagram from "@/components/QuestionDiagram";

const PRACTICE_COUNT_KEY = "meqyas_free_practice_rounds_v1";

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function UnlimitedPracticePage() {
  const [subjectId, setSubjectId] = useState<SubjectId>("physics");
  const [focusMode, setFocusMode] = useState<"weaknesses" | "lesson" | "all">(
    "weaknesses"
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [questionLimit, setQuestionLimit] = useState<5 | 10 | 15>(5);

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [weakLessonIds, setWeakLessonIds] = useState<string[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [freeRoundsLimit, setFreeRoundsLimit] = useState(1);
  const [freeRoundsUsed, setFreeRoundsUsed] = useState(0);

  // Active Quiz Session
  const [activeQuestions, setActiveQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const stu = getCurrentStudent();
    const ent = getStudentRewardEntitlements(stu);
    setIsPremium(ent.isPremium);
    setFreeRoundsLimit(ent.freePracticeRoundsLimit);

    const ls = getAllLessons(subjectId);
    setLessons(ls);
    if (ls[0]) setSelectedLessonId(ls[0].id);

    const attempts = getAllAttempts().filter((a) => a.subjectId === subjectId);
    if (attempts.length > 0) {
      setWeakLessonIds(attempts[0].weakestThreeLessonIds);
    } else {
      setWeakLessonIds(ls.slice(0, 2).map((l) => l.id));
    }

    if (typeof window !== "undefined") {
      const used = Number(
        window.localStorage.getItem(PRACTICE_COUNT_KEY) || "0"
      );
      setFreeRoundsUsed(used);
    }
  }, [subjectId]);

  const lockedByPaywall =
    !isPremium && (freeRoundsUsed >= freeRoundsLimit || questionLimit > 5);

  const generateAdaptiveExam = () => {
    if (lockedByPaywall) return;
    const pool = getAllQuestions(subjectId);
    let filtered = pool;

    if (focusMode === "weaknesses" && weakLessonIds.length > 0) {
      filtered = pool.filter((q) => weakLessonIds.includes(q.lessonId));
    } else if (focusMode === "lesson" && selectedLessonId) {
      filtered = pool.filter((q) => q.lessonId === selectedLessonId);
    }

    if (filtered.length === 0) filtered = pool;

    const picked = shuffleArray(filtered).slice(0, questionLimit);
    setActiveQuestions(picked);
    setAnswers({});
    setSubmitted(false);
  };

  const handleFinishRound = () => {
    setSubmitted(true);
    if (!isPremium && typeof window !== "undefined") {
      const next = freeRoundsUsed + 1;
      setFreeRoundsUsed(next);
      window.localStorage.setItem(PRACTICE_COUNT_KEY, String(next));
    }
  };

  const score = useMemo(() => {
    if (!submitted) return 0;
    return activeQuestions.reduce(
      (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
  }, [activeQuestions, answers, submitted]);

  const activeSubjects = SUBJECTS_META.filter((s) => s.available);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-black bg-blue-100 text-blue-800 px-3 py-1 rounded-full">
            <Repeat className="w-3.5 h-3.5" />
            مولّد الامتحانات الذكية غير المحدودة
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            امتحانات علاجية متغيرة على نقط ضعفك
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            بدل ما تحل عشوائي — المولّد بيسحب أسئلة مركزة على الـ ٣ دروس اللي
            وقعت فيهم لحد ما تقفلهم ١٠٠٪.
          </p>
        </div>

        {!isPremium && (
          <span className="text-xs font-extrabold bg-amber-50 text-amber-900 border border-amber-300 px-3.5 py-2 rounded-2xl shrink-0">
            جولات مجانية متبقية ({Math.max(0, freeRoundsLimit - freeRoundsUsed)} من{" "}
            {freeRoundsLimit})
          </span>
        )}
      </div>

      {/* Generator Config Box */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm mb-6 space-y-5">
        {/* 1. Subject */}
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-2">
            ١. اختار المادة
          </label>
          <div className="flex gap-2 overflow-x-auto">
            {activeSubjects.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSubjectId(s.id);
                  setActiveQuestions([]);
                }}
                className={`px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm border-2 transition shrink-0 ${
                  subjectId === s.id
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Target Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setFocusMode("weaknesses")}
            className={`p-3.5 rounded-2xl border-2 text-right transition ${
              focusMode === "weaknesses"
                ? "border-rose-500 bg-rose-50/60"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center gap-1.5 font-black text-xs sm:text-sm text-slate-900">
              <Target className="w-4 h-4 text-rose-600" />
              <span>استهداف نقط ضعفي تلقائياً</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              يركز فقط على الدروس اللي نقصت فيها في التشخيص
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFocusMode("lesson")}
            className={`p-3.5 rounded-2xl border-2 text-right transition ${
              focusMode === "lesson"
                ? "border-blue-600 bg-blue-50/60"
                : "border-slate-200"
            }`}
          >
            <div className="font-black text-xs sm:text-sm text-slate-900">
              درس محدد باختيارك
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              تصفية الأسئلة على درس واحد بعينه
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFocusMode("all")}
            className={`p-3.5 rounded-2xl border-2 text-right transition ${
              focusMode === "all"
                ? "border-indigo-600 bg-indigo-50/60"
                : "border-slate-200"
            }`}
          >
            <div className="font-black text-xs sm:text-sm text-slate-900">
              مراجعة شاملة عشوائية
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              خليط متوازن من كل دروس المادة
            </p>
          </button>
        </div>

        {focusMode === "lesson" && (
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              اختار الدرس
            </label>
            <select
              value={selectedLessonId}
              onChange={(e) => setSelectedLessonId(e.target.value)}
              className="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-xs sm:text-sm font-bold"
            >
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* 3. Question Count */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600">
              عدد الأسئلة:
            </span>
            {([5, 10, 15] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setQuestionLimit(cnt)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black border-2 flex items-center gap-1 ${
                  questionLimit === cnt
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 text-slate-700"
                }`}
              >
                <span>{cnt} أسئلة</span>
                {cnt > 5 && !isPremium && (
                  <Lock className="w-3 h-3 text-amber-400" />
                )}
              </button>
            ))}
          </div>

          {lockedByPaywall ? (
            <Link
              href="/subscribe"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs sm:text-sm transition"
            >
              <Crown className="w-4 h-4" />
              <span>افتح امتحانات ذكية بلا حدود (VIP)</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={generateAdaptiveExam}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow-md shadow-blue-600/20 transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>توليد امتحان ذكي الآن</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Generated Exam */}
      {activeQuestions.length > 0 && (
        <div className="bg-white rounded-3xl p-6 border-2 border-blue-200 shadow-sm space-y-5">
          {activeQuestions.map((q, idx) => (
            <div
              key={q.id}
              className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200"
            >
              <p className="font-extrabold text-sm sm:text-base text-slate-900 mb-3">
                {idx + 1}. {q.text}
              </p>
              <QuestionDiagram type={q.diagram} imageUrl={q.imageUrl} sourceLabel={q.sourceLabel} />

              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const chosen = answers[q.id] === optIdx;
                  const isCorrect = q.correctIndex === optIdx;
                  let cls =
                    "border-slate-200 bg-white hover:border-blue-400 text-slate-800";
                  if (!submitted && chosen)
                    cls = "border-blue-600 bg-blue-50 text-blue-950";
                  if (submitted && isCorrect)
                    cls = "border-emerald-500 bg-emerald-50 text-emerald-950";
                  if (submitted && chosen && !isCorrect)
                    cls = "border-rose-400 bg-rose-50 text-rose-950";

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`w-full text-right p-3.5 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-between transition ${cls}`}
                    >
                      <span>{opt}</span>
                      {submitted && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {submitted && chosen && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <p className="mt-3 text-xs font-semibold text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                  💡 {q.explanation}
                </p>
              )}
            </div>
          ))}

          {!submitted ? (
            <button
              type="button"
              disabled={Object.keys(answers).length < activeQuestions.length}
              onClick={handleFinishRound}
              className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-black text-sm sm:text-base transition"
            >
              تصحيح الجولة وإظهار الشرح ({Object.keys(answers).length}/
              {activeQuestions.length})
            </button>
          ) : (
            <div className="p-6 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Trophy className="w-8 h-8 text-amber-400 shrink-0" />
                <div>
                  <h3 className="font-black text-base sm:text-lg">
                    نتيجة الجولة: {score} من {activeQuestions.length}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {isPremium
                      ? "تقدر تولد جولة جديدة فوراً بأسئلة مختلفة!"
                      : "خلصت جولتك التجريبية — فعل VIP لفتح جولات لا نهائية في الـ ٣ مواد."}
                  </p>
                </div>
              </div>

              {isPremium ? (
                <button
                  type="button"
                  onClick={generateAdaptiveExam}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm shrink-0"
                >
                  توليد جولة جديدة فوراً
                </button>
              ) : (
                <Link
                  href="/subscribe"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shrink-0"
                >
                  <Flame className="w-4 h-4" />
                  <span>فتح الامتحانات غير المحدودة</span>
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
