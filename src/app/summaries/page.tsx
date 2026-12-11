"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Crown,
  KeyRound,
  Lock,
  Sparkles,
} from "lucide-react";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import {
  getAllLessons,
  getCurrentStudent,
  getStudentRewardEntitlements,
} from "@/lib/platformStore";
import { Lesson, SubjectId } from "@/types/platform";

function SummariesView() {
  const searchParams = useSearchParams();
  const initialSubject = (searchParams.get("subject") || "physics") as SubjectId;

  const [subjectId, setSubjectId] = useState<SubjectId>(
    ["physics", "chemistry", "arabic"].includes(initialSubject)
      ? initialSubject
      : "physics"
  );
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [unlockedCount, setUnlockedCount] = useState(1);

  useEffect(() => {
    setLessons(getAllLessons(subjectId));
    const ent = getStudentRewardEntitlements(getCurrentStudent());
    setIsPremium(ent.isPremium);
    setUnlockedCount(ent.unlockedSummariesPerSubject);
  }, [subjectId]);

  const activeSubjects = SUBJECTS_META.filter((s) => s.available);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
            <BookOpen className="w-3.5 h-3.5" />
            كروت الخلاصة والتريكات (ضد التسريب)
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            تلخيصات المنهج وأفخاخ امتحانات الوزارة
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            مش ملازم دشّ — كل درس متلخص في: القانون الصافي + أشهر فخ + مفتاح
            الحل في ١٠ ثواني.
          </p>
        </div>

        {!isPremium && (
          <Link
            href="/subscribe"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm shrink-0 shadow-lg transition"
          >
            <Crown className="w-4 h-4 text-amber-400" />
            <span>فتح كل الملخصات والامتحانات</span>
          </Link>
        )}
      </div>

      {/* Subject Tabs */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
        {activeSubjects.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSubjectId(s.id)}
            className={`px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm border-2 transition shrink-0 ${
              subjectId === s.id
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {/* Lesson Summary Cards */}
      <div className="space-y-5 no-copy-summary">
        {lessons.map((lesson, idx) => {
          const isUnlocked = idx < unlockedCount || isPremium;

          return (
            <div
              key={lesson.id}
              className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm relative overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <span className="text-xs font-bold text-slate-400">
                    {lesson.chapterTitle}
                  </span>
                  <h2 className="text-lg font-black text-slate-900">
                    {idx + 1}. {lesson.title}
                  </h2>
                </div>
                {idx === 0 && !isPremium ? (
                  <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                    عينة مجانية مفتوحة
                  </span>
                ) : isPremium ? (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
                    <Crown className="w-3.5 h-3.5" />
                    مفتوح في باقتك
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-slate-100 text-slate-600 px-3 py-1 rounded-full">
                    <Lock className="w-3.5 h-3.5" />
                    للمشتركين فقط
                  </span>
                )}
              </div>

              {isUnlocked ? (
                <div className="space-y-4">
                  {lesson.summaryCards.map((card) => (
                    <div
                      key={card.id}
                      className="grid grid-cols-1 md:grid-cols-3 gap-3"
                    >
                      <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200">
                        <div className="flex items-center gap-1.5 text-xs font-black text-blue-800 mb-1.5">
                          <Sparkles className="w-4 h-4" />
                          <span>الخلاصة والقانون ({card.title})</span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                          {card.rule}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200">
                        <div className="flex items-center gap-1.5 text-xs font-black text-rose-800 mb-1.5">
                          <AlertTriangle className="w-4 h-4" />
                          <span>أشهر فخ في الامتحان</span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                          {card.examTrap}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200">
                        <div className="flex items-center gap-1.5 text-xs font-black text-amber-900 mb-1.5">
                          <KeyRound className="w-4 h-4" />
                          <span>مفتاح الحل في ١٠ ثواني</span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                          {card.quickKey}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center">
                  <Lock className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="font-extrabold text-sm text-slate-800 mb-1">
                    كروت القوانين وأفخاخ الامتحان لدرس «{lesson.title}» مقفولة
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    اشترك في باقة مِقياس لفتح جميع ملخصات الفيزياء والكيمياء
                    والعربي + امتحانات علاجية بلا حدود.
                  </p>
                  <Link
                    href="/subscribe"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm transition"
                  >
                    <Crown className="w-4 h-4 text-amber-300" />
                    <span>تفعيل الباقة الكاملة الآن</span>
                  </Link>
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
          جاري تحميل الملخصات...
        </div>
      }
    >
      <SummariesView />
    </Suspense>
  );
}
