"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Crown,
  ExternalLink,
  FlaskConical,
  Play,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  getAllLessons,
  getAttemptById,
  getCurrentStudent,
  getRemedialQuestionsForLesson,
  saveExamAttempt,
} from "@/lib/platformStore";
import { Lesson, Question } from "@/types/platform";
import QuestionDiagram from "@/components/QuestionDiagram";

function formatSeconds(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function RemedialContent() {
  const params = useParams<{ lessonId: string }>();
  const searchParams = useSearchParams();
  const lessonId = params.lessonId;
  const attemptId = searchParams.get("attemptId") || "";

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [labChoice, setLabChoice] = useState<number | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [isPremium, setIsPremium] = useState(false);

  useEffect(() => {
    const found = getAllLessons().find((l) => l.id === lessonId) || null;
    setLesson(found);
    setQuestions(getRemedialQuestionsForLesson(lessonId));
    setIsPremium(getCurrentStudent()?.isPremium ?? false);
  }, [lessonId]);

  if (!lesson) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="font-bold text-slate-600 mb-4">لم يتم العثور على الدرس.</p>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm"
        >
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  const handleQuizSubmit = () => {
    let correct = 0;
    for (const q of questions) {
      if (quizAnswers[q.id] === q.correctIndex) correct += 1;
    }
    setQuizScore(correct);
    setQuizSubmitted(true);

    // Update attempt progress if linked to an attempt!
    if (attemptId) {
      const attempt = getAttemptById(attemptId);
      if (attempt) {
        const updatedBreakdown = attempt.lessonBreakdown.map((lb) => {
          if (lb.lessonId !== lesson.id) return lb;
          const newPct =
            questions.length > 0
              ? Math.max(lb.percentage, Math.round((correct / questions.length) * 100))
              : lb.percentage;
          return {
            ...lb,
            percentage: newPct,
            remedialCompleted: true,
            remedialScore: correct,
            remedialTotal: questions.length,
          };
        });
        // Boost overall score slightly if remedial improved mastery
        const bonus = correct >= Math.ceil(questions.length * 0.66) ? 2 : 1;
        saveExamAttempt({
          ...attempt,
          score: Math.min(attempt.total, attempt.score + bonus),
          lessonBreakdown: updatedBreakdown,
        });
      }
    }
  };

  const embedYoutubeUrl = `https://www.youtube.com/embed/${lesson.youtubeId}?start=${lesson.startSeconds}&end=${lesson.endSeconds}&rel=0`;
  const directYoutubeUrl = `https://www.youtube.com/watch?v=${lesson.youtubeId}&t=${lesson.startSeconds}s`;

  return (
    <div className="max-w-4xl mx-auto px-4 py-7 pb-20 space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between gap-2">
        {attemptId ? (
          <Link
            href={`/results/${attemptId}`}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-600 hover:text-blue-700"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة لتقرير التشخيص وترتيب المحافظة</span>
          </Link>
        ) : (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-600 hover:text-blue-700"
          >
            <ArrowRight className="w-4 h-4" />
            <span>الرئيسية</span>
          </Link>
        )}

        <span className="text-xs font-bold bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-200">
          خطة العلاج السريع • الخطوة ٤
        </span>
      </div>

      {/* Lesson Header */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <span className="text-xs font-bold text-slate-500">
          {lesson.chapterTitle}
        </span>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 mb-2">
          علاج درس: {lesson.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">{lesson.shortDesc}</p>
      </div>

      {/* Step 4A: Official Timestamped Teacher Video */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <Play className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base text-slate-900">
                ١. مقطع الإنقاذ المحدد بالوقت ({lesson.teacherName})
              </h2>
              <p className="text-xs text-slate-500">{lesson.videoTitle}</p>
            </div>
          </div>

          <span className="text-xs font-extrabold bg-rose-50 text-rose-700 px-3 py-1 rounded-full border border-rose-200">
            من الدقيقة {formatSeconds(lesson.startSeconds)} إلى{" "}
            {formatSeconds(lesson.endSeconds)} فقط
          </span>
        </div>

        <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
          <iframe
            src={embedYoutubeUrl}
            title={lesson.videoTitle}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span>توفير للوقت: متتفرجش على المحاضرة كاملة، ركز في المقطع ده بس.</span>
          <a
            href={directYoutubeUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline"
          >
            <span>فتح في يوتيوب</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Step 4B: Interactive PhET Simulation (Physics / Chemistry) OR Arabic Grammar Lab */}
      {lesson.phetUrl && (
        <div className="bg-white rounded-3xl p-6 border-2 border-indigo-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <FlaskConical className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-black text-base text-slate-900">
                  ٢. معمل المحاكاة التفاعلي (PhET) — جرب بإيدك!
                </h2>
                <p className="text-xs text-slate-500">
                  افهم الفكرة عملياً في دقيقة عشان مستحيل تنساها في اللجنة
                </p>
              </div>
            </div>
            <a
              href={lesson.phetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-full hover:bg-indigo-100"
            >
              <span>ملء الشاشة</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {lesson.phetTip && (
            <div className="mb-4 p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs sm:text-sm font-bold text-indigo-950">
              🧪 تجربة مطلوبة منك: {lesson.phetTip}
            </div>
          )}

          <div className="w-full h-[380px] sm:h-[460px] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
            <iframe
              src={lesson.phetUrl}
              title={`PhET - ${lesson.title}`}
              className="w-full h-full"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {lesson.arabicLab && (
        <div className="bg-white rounded-3xl p-6 border-2 border-amber-200 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base text-slate-900">
                ٢. مختبر التطبيق السريع قبل الامتحان الثاني
              </h2>
              <p className="text-xs text-slate-500">
                طبّق القاعدة بإيدك على المثال ده الأول
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-center mb-4">
            <p className="text-base sm:text-lg font-black text-slate-900">
              «{lesson.arabicLab.sentence}»
            </p>
            <span className="inline-block mt-2 text-xs font-extrabold bg-amber-200/70 text-amber-950 px-3 py-0.5 rounded-full">
              الكلمة المستهدفة: ({lesson.arabicLab.targetWord})
            </span>
          </div>

          <p className="font-bold text-sm text-slate-800 mb-3">
            {lesson.arabicLab.question}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {lesson.arabicLab.options.map((opt, idx) => {
              const isChosen = labChoice === idx;
              const isRight = idx === lesson.arabicLab!.correctIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setLabChoice(idx)}
                  className={`p-3 rounded-xl border-2 text-right text-xs sm:text-sm font-bold transition ${
                    labChoice === null
                      ? "border-slate-200 hover:border-amber-400"
                      : isRight
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                      : isChosen
                      ? "border-rose-400 bg-rose-50 text-rose-900"
                      : "border-slate-100 opacity-60"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {labChoice !== null && (
            <div className="mt-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 leading-relaxed">
              💡 القاعدة الذهبية: {lesson.arabicLab.hint}
            </div>
          )}
        </div>
      )}

      {/* Step 4C: Second Targeted Exam on this Weak Lesson */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-blue-200 shadow-sm">
        <div className="mb-5">
          <span className="text-xs font-extrabold bg-blue-50 text-blue-700 px-3 py-1 rounded-full">
            ٣. الامتحان الثاني (تأكيد الفهم ورفع ترتيبك)
          </span>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-2">
            حِل الـ {questions.length} أسئلة دول على «{lesson.title}» عشان تثبت
            إنك قفلت الثغرة!
          </h2>
        </div>

        <div className="space-y-6">
          {questions.map((q, qIdx) => (
            <div
              key={q.id}
              className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200"
            >
              <p className="font-extrabold text-sm sm:text-base text-slate-900 mb-3">
                {qIdx + 1}. {q.text}
              </p>
              <QuestionDiagram type={q.diagram} />

              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const chosen = quizAnswers[q.id] === optIdx;
                  const isCorrect = q.correctIndex === optIdx;

                  let style =
                    "border-slate-200 bg-white hover:border-blue-400 text-slate-800";
                  if (!quizSubmitted && chosen) {
                    style = "border-blue-600 bg-blue-50 text-blue-950";
                  } else if (quizSubmitted && isCorrect) {
                    style = "border-emerald-500 bg-emerald-50 text-emerald-950";
                  } else if (quizSubmitted && chosen && !isCorrect) {
                    style = "border-rose-400 bg-rose-50 text-rose-950";
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={quizSubmitted}
                      onClick={() =>
                        setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`w-full text-right p-3.5 rounded-xl border-2 text-xs sm:text-sm font-bold transition flex items-center justify-between ${style}`}
                    >
                      <span>{opt}</span>
                      {quizSubmitted && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {quizSubmitted && chosen && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {quizSubmitted && (
                <p className="mt-3 text-xs font-semibold text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                  💡 التفسير: {q.explanation}
                </p>
              )}
            </div>
          ))}
        </div>

        {!quizSubmitted ? (
          <button
            type="button"
            disabled={Object.keys(quizAnswers).length < questions.length}
            onClick={handleQuizSubmit}
            className="mt-6 w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-black text-sm sm:text-base shadow-lg shadow-blue-600/20 transition"
          >
            {Object.keys(quizAnswers).length < questions.length
              ? `جاوب على كل الأسئلة (${Object.keys(quizAnswers).length}/${
                  questions.length
                })`
              : "تصحيح امتحان الإنقاذ وتحديث ترتيبي"}
          </button>
        ) : (
          /* Aha! Moment + Step 5 Paywall Bridge */
          <div className="mt-6 rounded-3xl p-6 bg-gradient-to-br from-slate-900 to-indigo-950 text-white">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-black">
                  عاش يا بطل! جبت {quizScore} من {questions.length} في امتحان
                  الإنقاذ
                </h3>
                <p className="text-xs sm:text-sm text-emerald-300 font-bold">
                  مستواك في الدرس ده ارتفع لـ{" "}
                  {Math.round((quizScore / Math.max(1, questions.length)) * 100)}
                  % وتم تحديث ترتيبك على المحافظة!
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-5">
              شوفت في ١٠ دقايق بس مستواك نط إزاي؟{" "}
              <strong className="text-amber-300">
                لو اشتركت معانا في الباقة الكاملة لـ «مِقياس»
              </strong>
              ، هنعمل نفس النقلة دي في باقي الدروس اللي واقع فيها + نفتحلك
              تلخيصات أفخاخ الامتحانات وامتحانات ذكية بلا حدود لحد ما تقفّل
              المادة وتلحق أعلى كلية في تنسيقك!
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href={`/summaries?subject=${lesson.subjectId}`}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm transition"
              >
                <BookOpen className="w-4 h-4" />
                <span>الخطوة ٥: افتح تلخيصات وتريكات المنهج</span>
              </Link>

              {attemptId ? (
                <Link
                  href={
                    isPremium
                      ? `/results/${attemptId}`
                      : `/subscribe?attemptId=${attemptId}`
                  }
                  className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm transition"
                >
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>
                    {isPremium
                      ? "العودة لعلاج الدرس التالي"
                      : "افتح باقي الدروس والامتحانات اللا نهائية"}
                  </span>
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RemedialPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-600">
          جاري تحميل خطة العلاج...
        </div>
      }
    >
      <RemedialContent />
    </Suspense>
  );
}
