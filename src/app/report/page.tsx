"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  LineChart,
  Lock,
  MapPin,
  Share2,
  Trophy,
} from "lucide-react";
import { SUBJECTS_META } from "@/data/subjectsMeta";
import CollegeForecastCard from "@/components/CollegeForecastCard";
import { calculateRealRanking } from "@/lib/diagnosticEngine";
import {
  getAdminSettings,
  getAllAttempts,
  getCurrentStudent,
  getMyAttempts,
} from "@/lib/platformStore";
import { ExamAttempt, StudentProfile } from "@/types/platform";

export default function ProgressReportPage() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [myAttempts, setMyAttempts] = useState<ExamAttempt[]>([]);
  const [allAttempts, setAllAttempts] = useState<ExamAttempt[]>([]);
  const [useBenchmark, setUseBenchmark] = useState(true);
  const [copiedParentMsg, setCopiedParentMsg] = useState(false);

  useEffect(() => {
    setStudent(getCurrentStudent());
    setMyAttempts(getMyAttempts());
    setAllAttempts(getAllAttempts());
    setUseBenchmark(getAdminSettings().useBenchmarkCohort);
  }, []);

  const isPremium = student?.isPremium ?? false;
  const attempts = myAttempts;
  const currentStream = student?.stream || attempts[0]?.stream || "science_bio";
  const activeSubjects = SUBJECTS_META.filter(
    (s) => s.available && s.streams.includes(currentStream)
  );

  if (attempts.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm">
          <LineChart className="w-12 h-12 text-blue-600 mx-auto mb-3" />
          <h1 className="text-xl font-black text-slate-900 mb-2">
            لسه مفيش تقرير مسجل ليك
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mb-6">
            ادخل أول امتحان تشخيصي مجاني (١٥ دقيقة) وهنبني لك خريطة مستواك
            وترتيبك في محافظتك في كل مادة.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white font-black text-sm"
          >
            <span>ابدأ أول امتحان تشخيصي الآن</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const latestBySubject = activeSubjects.map((subj) => {
    const subAttempts = attempts.filter((a) => a.subjectId === subj.id);
    const latest = subAttempts[0] || null;
    const rankInfo = latest
      ? calculateRealRanking({
          governorate: latest.governorate,
          subjectId: subj.id,
          score: latest.score,
          total: latest.total,
          storedAttempts: allAttempts,
          useBenchmarkCohort: useBenchmark,
        })
      : null;
    return { subj, latest, count: subAttempts.length, rankInfo };
  });

  const handleCopyParentReport = async () => {
    const stuName = student?.name || attempts[0].studentName;
    const gov = student?.governorate || attempts[0].governorate;
    const lines = [
      `📊 تقرير مستوى الطالب (${stuName}) على منصة «مِقياس» — محافظة ${gov}:`,
    ];
    for (const item of latestBySubject) {
      if (!item.latest || !item.rankInfo) continue;
      const pct = Math.round((item.latest.score / item.latest.total) * 100);
      lines.push(
        `• ${item.subj.name}: ${item.latest.score}/${item.latest.total} (${pct}%) — المركز #${item.rankInfo.rank} من ${item.rankInfo.totalParticipants} طالب.`
      );
    }
    lines.push("تم تحديد الدروس التي تحتاج تقوية وخطة علاجها على المنصة.");
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedParentMsg(true);
    setTimeout(() => setCopiedParentMsg(false), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-20 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/10 text-emerald-300 px-3 py-1 rounded-full">
            <MapPin className="w-3.5 h-3.5" />
            تقرير التطور والترتيب • محافظة{" "}
            {student?.governorate || attempts[0].governorate}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            ملف مستوى: {student?.name || attempts[0].studentName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            إجمالي الاختبارات التشخيصية المحلولة: {attempts.length} اختبار
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyParentReport}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shrink-0 transition"
        >
          <Share2 className="w-4 h-4" />
          <span>
            {copiedParentMsg
              ? "تم نسخ تقرير ولي الأمر!"
              : "نسخ التقرير لولي الأمر (واتساب)"}
          </span>
        </button>
      </div>

      {/* Overall Transparent Average across latest attempt of each tested subject */}
      {(() => {
        const testedLatest = latestBySubject
          .map((item) => item.latest)
          .filter((a): a is ExamAttempt => Boolean(a));
        const totalScore = testedLatest.reduce((s, a) => s + a.score, 0);
        const totalPossible = testedLatest.reduce((s, a) => s + a.total, 0);
        return (
          <CollegeForecastCard
            score={totalScore}
            total={totalPossible}
            stream={currentStream}
            studentName={student?.name || attempts[0].studentName}
            isPremium={isPremium}
            testedSubjectsCount={testedLatest.length}
            totalStreamSubjects={activeSubjects.length}
          />
        );
      })()}

      {/* Subject-by-Subject Radar Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {latestBySubject.map(({ subj, latest, rankInfo }) => (
          <div
            key={subj.id}
            className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-black text-lg text-slate-900">{subj.name}</h2>
                {latest ? (
                  <span className="text-xs font-black bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full">
                    {Math.round((latest.score / latest.total) * 100)}%
                  </span>
                ) : (
                  <span className="text-xs font-bold bg-slate-100 text-slate-500 px-2.5 py-0.5 rounded-full">
                    لم يُختبر بعد
                  </span>
                )}
              </div>

              {latest && rankInfo ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>
                        المركز #{rankInfo.rank} من {rankInfo.totalParticipants}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      آخر درجة: {latest.score} من {latest.total}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-extrabold text-slate-500 mb-1.5">
                      حالة أضعف ٣ دروس:
                    </p>
                    <div className="space-y-1.5">
                      {latest.weakestThreeLessonIds.map((lid) => {
                        const lb = latest.lessonBreakdown.find(
                          (b) => b.lessonId === lid
                        );
                        if (!lb) return null;
                        return (
                          <div
                            key={lid}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="truncate font-semibold text-slate-700 max-w-[175px]">
                              {lb.lessonTitle}
                            </span>
                            {lb.remedialCompleted ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3 h-3" />
                                تم علاجه
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                                <AlertTriangle className="w-3 h-3" />
                                يحتاج علاج
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed py-4">
                  لسه ممتحنتش تشخيص {subj.name}. ادخل الامتحان المجاني (١٥ دقيقة)
                  عشان تكمل خريطة مستواك.
                </p>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100">
              {latest ? (
                <Link
                  href={`/results/${latest.id}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-bold text-xs transition"
                >
                  <span>فتح تفاصيل التشخيص والعلاج</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <Link
                  href={`/?subject=${subj.id}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition"
                >
                  <span>ابدأ تشخيص {subj.name}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Detailed Weekly Trend & Exam History (VIP Feature) */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-black text-base sm:text-lg text-slate-900">
            سجل تطور الامتحانات التفصيلي وتوصيات الأسبوع
          </h2>
          {!isPremium && (
            <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full">
              <Crown className="w-3.5 h-3.5" />
              ميزة VIP
            </span>
          )}
        </div>

        {isPremium ? (
          <div className="space-y-3">
            {attempts.map((a) => {
              const meta = SUBJECTS_META.find((s) => s.id === a.subjectId);
              return (
                <Link
                  key={a.id}
                  href={`/results/${a.id}`}
                  className="p-4 rounded-2xl bg-slate-50 hover:bg-blue-50/50 border border-slate-200 flex items-center justify-between transition"
                >
                  <div>
                    <p className="font-black text-sm text-slate-900">
                      امتحان تشخيص {meta?.name} • محافظة {a.governorate}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      الوقت المستغرق: {Math.max(1, Math.round(a.timeTakenSeconds / 60))}{" "}
                      دقيقة • أضعف الدروس المكتشفة: {a.weakestThreeLessonIds.length}
                    </p>
                  </div>
                  <span className="font-black text-base text-blue-700">
                    {a.score}/{a.total}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center">
            <Lock className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            <p className="font-extrabold text-sm text-slate-800 mb-1">
              سجل تتبع الترتيب الأسبوعي وخطة المذاكرة التفصيلية مقفول
            </p>
            <p className="text-xs text-slate-500 mb-4">
              اشترك في الباقة الكاملة لمتابعة تطور ترتيبك أسبوع بأسبوع مع فتح كل
              الملخصات والامتحانات الذكية.
            </p>
            <Link
              href="/subscribe"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm"
            >
              <Crown className="w-4 h-4 text-amber-300" />
              <span>تفعيل الباقة الكاملة</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
