"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Crown,
  FlaskConical,
  Gift,
  KeyRound,
  Lock,
  PlayCircle,
  Sparkles,
  Video,
} from "lucide-react";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  getAllLessons,
  getCurrentStudent,
  getStudentRewardEntitlements,
  syncWithCloudServer,
} from "@/lib/platformStore";
import { Lesson, SubjectId } from "@/types/platform";
import BidiText from "@/components/BidiText";

function formatSeconds(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function SummariesView() {
  const searchParams = useSearchParams();
  const initialSubject = (searchParams.get("subject") || "physics") as SubjectId;

  const [subjectId, setSubjectId] = useState<SubjectId>(
    ["physics", "chemistry", "arabic", "english", "biology", "math"].includes(
      initialSubject
    )
      ? initialSubject
      : "physics"
  );
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [unlockedCount, setUnlockedCount] = useState(2);
  const [openVideoLessonId, setOpenVideoLessonId] = useState<string | null>(null);

  useEffect(() => {
    const ls = getAllLessons(subjectId);
    setLessons(ls);
    const ent = getStudentRewardEntitlements(getCurrentStudent());
    setIsPremium(ent.isPremium);
    // Allow first 2 lessons per subject as rich free preview (Video + PhET + Notes!)
    setUnlockedCount(Math.max(2, ent.unlockedSummariesPerSubject));
    setOpenVideoLessonId(null);

    // Server-authoritative VIP check against localStorage tampering
    let active = true;
    syncWithCloudServer().then((res) => {
      if (!active || !res) return;
      const freshEnt = getStudentRewardEntitlements(getCurrentStudent());
      setIsPremium(Boolean(res.isPremium));
      setUnlockedCount(Math.max(2, freshEnt.unlockedSummariesPerSubject));
    });
    return () => {
      active = false;
    };
  }, [subjectId]);

  const activeSubjects = SUBJECTS_META.filter((s) => s.available);

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 py-6 sm:py-8 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
            <BookOpen className="w-3.5 h-3.5" />
            مكتبة الفيديوهات والمذكرات ومحاكاة PhET
          </span>
          <h1 className="text-xl sm:text-3xl font-black text-slate-900 mt-2">
            فيديوهات المدرسين + مذكرات التريكات والقوانين
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            مكتبة شاملة لـ ٥ مواد لكل شعبة (علمي علوم أو علمي رياضة — ٦ مواد إجمالاً بالمنصة):
            مذكرة القوانين وأفخاخ الوزارة + معمل PhET التفاعلي + مقطع فيديو إنقاذ مقصوص لكل درس.
          </p>
        </div>

        {!isPremium && (
          <Link
            href="/subscribe"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm shrink-0 shadow-lg transition whitespace-nowrap"
          >
            <Crown className="w-4 h-4 text-amber-400" />
            <span>فتح كل دروس المنصة ({getAllLessons().length} درس) — VIP</span>
          </Link>
        )}
      </div>

      {/* Subject Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 mb-6">
        {activeSubjects.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSubjectId(s.id)}
            className={`py-2.5 px-2 rounded-xl font-black text-xs sm:text-sm border-2 transition ${
              subjectId === s.id
                ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {/* Lesson Cards (Video + Notes + PhET + Mini-Exam) */}
      <div className="space-y-5 no-copy-summary">
        {lessons.map((lesson, idx) => {
          const isUnlocked = idx < unlockedCount || isPremium;
          const isVideoOpen = openVideoLessonId === lesson.id;

          return (
            <div
              key={lesson.id}
              className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-sm relative overflow-hidden"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-slate-400 block">
                    {lesson.chapterTitle}
                  </span>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                    {idx + 1}. {lesson.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lesson.teacherName}
                  </p>
                </div>

                {isPremium ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full shrink-0">
                    <Crown className="w-3.5 h-3.5" />
                    مفتوح VIP
                  </span>
                ) : isUnlocked ? (
                  <span className="text-[11px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full shrink-0">
                    عينة مجانية مفتوحة
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    للمشتركين
                  </span>
                )}
              </div>

              {isUnlocked ? (
                <div className="space-y-4">
                  {/* Action Bar: Toggle Video + Open Full Remedial / PhET */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenVideoLessonId(isVideoOpen ? null : lesson.id)
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition ${
                        isVideoOpen
                          ? "bg-rose-600 text-white"
                          : "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                      }`}
                    >
                      <Video className="w-4 h-4" />
                      <span>
                        {isVideoOpen
                          ? "إخفاء مقطع الإنقاذ"
                          : `تشغيل مقطع الإنقاذ (${formatSeconds(
                              lesson.startSeconds
                            )} - ${formatSeconds(
                              Math.min(lesson.endSeconds, lesson.startSeconds + 240)
                            )})`}
                      </span>
                    </button>

                    <Link
                      href={`/remedial/${lesson.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-black transition"
                    >
                      {lesson.phetUrl ? (
                        <FlaskConical className="w-4 h-4" />
                      ) : (
                        <PlayCircle className="w-4 h-4" />
                      )}
                      <span>
                        {lesson.phetUrl
                          ? "معمل PhET + امتحان الدرس"
                          : subjectId === "arabic"
                          ? "مختبر العربي + امتحان الدرس"
                          : subjectId === "english"
                          ? "تطبيق إنجليزي + امتحان الدرس"
                          : "تطبيق تفاعلي + امتحان الدرس"}
                      </span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {/* Embedded Official Short 4-Min Rescue Clip */}
                  {isVideoOpen && (
                    <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                      <iframe
                        src={`https://www.youtube.com/embed/${lesson.youtubeId}?start=${lesson.startSeconds}&end=${Math.min(lesson.endSeconds, lesson.startSeconds + 240)}&rel=0`}
                        title={lesson.videoTitle}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  )}

                  {/* Summary / Notes Cards */}
                  {lesson.summaryCards.map((card) => (
                    <div
                      key={card.id}
                      className="grid grid-cols-1 md:grid-cols-3 gap-3"
                    >
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-blue-50/70 border border-blue-200">
                        <div className="flex items-center gap-1.5 text-xs font-black text-blue-800 mb-1.5">
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span>مذكرة الخلاصة ({card.title})</span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                          <BidiText text={card.rule} />
                        </p>
                      </div>

                      <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50/70 border border-rose-200">
                        <div className="flex items-center gap-1.5 text-xs font-black text-rose-800 mb-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>أشهر فخ في الامتحان</span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                          <BidiText text={card.examTrap} />
                        </p>
                      </div>

                      <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/80 border border-amber-200">
                        <div className="flex items-center gap-1.5 text-xs font-black text-amber-900 mb-1.5">
                          <KeyRound className="w-4 h-4 shrink-0" />
                          <span>مفتاح الحل في ١٠ ثواني</span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                          <BidiText text={card.quickKey} />
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-5 text-center">
                  <Lock className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                  <p className="font-extrabold text-xs sm:text-sm text-slate-800 mb-1">
                    فيديو الشرح ومذكرة التريكات لدرس «{lesson.title}» مقفولة
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    اشترك معانا (أقل من تمن حصة درس واحد) أو ادعُ صحابك وافتح
                    كل الفيديوهات والمذكرات!
                  </p>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                    <Link
                      href="/subscribe"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs transition"
                    >
                      <Crown className="w-4 h-4 text-amber-300" />
                      <span>اشترك معانا وافتح الكل</span>
                    </Link>
                    <Link
                      href="/rewards"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-black text-xs transition"
                    >
                      <Gift className="w-4 h-4" />
                      <span>أو افتحها مجاناً بدعوة صحابك</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SummariesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-bold text-slate-600">
          جاري تحميل الفيديوهات والمذكرات...
        </div>
      }
    >
      <SummariesView />
    </Suspense>
  );
}
