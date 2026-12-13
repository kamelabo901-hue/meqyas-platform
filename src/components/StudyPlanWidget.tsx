"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Crown,
  FastForward,
  Lock,
  MessageCircle,
  Settings2,
  Share2,
  X,
} from "lucide-react";
import {
  ARABIC_WEEKDAYS,
  DailyMinutesOption,
  formatStudyPlanForWhatsapp,
  generateSevenDayPlan,
  getDefaultWeekdays,
  loadSavedStudyPlan,
  saveStudyPlan,
  shiftIncompleteTasksOneDay,
  StudyPlan,
} from "@/lib/studyPlanEngine";
import { getActiveMistakes } from "@/lib/mistakesStore";
import {
  getAllLessons,
  getCurrentStudent,
  getMyAttempts,
} from "@/lib/platformStore";

interface Props {
  focusAttemptId?: string;
}

export default function StudyPlanWidget({ focusAttemptId }: Props) {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [dailyMinutes, setDailyMinutes] = useState<DailyMinutesOption>(30);
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>(
    getDefaultWeekdays()
  );
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedPlan, setCopiedPlan] = useState(false);
  const [shiftToast, setShiftToast] = useState(false);

  useEffect(() => {
    const stu = getCurrentStudent();
    setIsPremium(Boolean(stu?.isPremium));
    setStudentName(stu?.name || "");
    const existing = loadSavedStudyPlan();
    if (existing) {
      setPlan(existing);
      setDailyMinutes(existing.prefs.dailyMinutes);
      setSelectedWeekdays(existing.prefs.selectedWeekdays);
    }
  }, []);

  const handleGenerate = () => {
    const attempts = getMyAttempts();
    if (attempts.length === 0) return;
    const lessons = getAllLessons();
    const mistakes = getActiveMistakes();
    const mistakeLessonIds = new Set(mistakes.map((m) => m.lessonId));

    const nextPlan = generateSevenDayPlan({
      attempts,
      lessons,
      mistakeLessonIds,
      prefs: {
        dailyMinutes,
        selectedWeekdays:
          selectedWeekdays.length > 0
            ? selectedWeekdays
            : getDefaultWeekdays(),
      },
      isPremium,
      focusAttemptId,
    });
    saveStudyPlan(nextPlan);
    setPlan(nextPlan);
    setShowSetup(false);
    setConfirmRegen(false);
  };

  const toggleWeekday = (wd: number) => {
    setSelectedWeekdays((prev) => {
      if (prev.includes(wd)) {
        if (prev.length === 1) return prev; // Keep at least 1 day selected
        return prev.filter((x) => x !== wd);
      }
      return [...prev, wd].sort((a, b) => a - b);
    });
  };

  const toggleTaskDone = (dayIdx: number, taskId: string) => {
    if (!plan) return;
    const next: StudyPlan = {
      ...plan,
      days: plan.days.map((d, idx) =>
        idx !== dayIdx
          ? d
          : {
              ...d,
              tasks: d.tasks.map((t) =>
                t.id === taskId ? { ...t, completed: !t.completed } : t
              ),
            }
      ),
    };
    saveStudyPlan(next);
    setPlan(next);
  };

  const handleShiftOneDay = () => {
    if (!plan) return;
    const shifted = shiftIncompleteTasksOneDay(plan);
    saveStudyPlan(shifted);
    setPlan(shifted);
    setShiftToast(true);
    setTimeout(() => setShiftToast(false), 3000);
  };

  const progress = useMemo(() => {
    if (!plan) return { done: 0, total: 0, pct: 0 };
    let done = 0;
    let total = 0;
    for (const d of plan.days) {
      for (const t of d.tasks) {
        total++;
        if (t.completed) done++;
      }
    }
    return {
      done,
      total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [plan]);

  const shareText = useMemo(() => {
    if (!plan) return "";
    return formatStudyPlanForWhatsapp(plan, studentName, isPremium);
  }, [isPremium, plan, studentName]);

  return (
    <section className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-indigo-200 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
              جدول مذاكرة مرن • بدون ضغط
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
              خطة إنقاذ ٧ أيام
            </h2>
          </div>
        </div>

        {plan && !showSetup && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-1 text-xs font-black bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة / نسخ (واتساب)</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmRegen(true)}
              className="inline-flex items-center gap-1 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl transition"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>تعديل الجدول</span>
            </button>
          </div>
        )}
      </div>

      {/* Confirm Regenerate Banner */}
      {confirmRegen && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-950">
            إعادة توليد الخطة هتغيّر توزيع المهام حسب التفضيلات الجديدة — متأكد؟
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmRegen(false);
                setShowSetup(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-black"
            >
              أيوة، عدّل
            </button>
            <button
              type="button"
              onClick={() => setConfirmRegen(false)}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-600"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* 2-Question Setup Panel */}
      {(!plan || showSetup) && (
        <div className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div>
            <p className="text-xs font-black text-slate-800 mb-2">
              ١. وقت المراجعة اليومي المناسب ليك:
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { v: 30, label: "٣٠ دقيقة", sub: "١–٢ مهمة/يوم" },
                  { v: 60, label: "ساعة", sub: "٢–٣ مهام/يوم" },
                  { v: 120, label: "ساعتين", sub: "٣–٤ مهام/يوم" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setDailyMinutes(opt.v)}
                  className={`p-3 rounded-xl border-2 text-center transition ${
                    dailyMinutes === opt.v
                      ? "border-indigo-600 bg-indigo-50 text-indigo-950"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  <p className="font-black text-xs sm:text-sm">{opt.label}</p>
                  <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                    {opt.sub}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-black text-slate-800 mb-2">
              ٢. الأيام المناسبة ليك في الأسبوع:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ARABIC_WEEKDAYS.map((label, idx) => {
                const active = selectedWeekdays.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleWeekday(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border-2 transition ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-indigo-800 bg-indigo-50 border border-indigo-200 px-3 py-2 rounded-xl">
            <span>✓ اليوم ١ و ٢ مفتوحان مجاناً بالكامل لمادة واحدة</span>
            <span className="text-amber-800">الأيام ٣ إلى ٧ + دمج المواد (VIP)</span>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-b-4 border-indigo-800 active:border-b-0 active:translate-y-0.5 text-white font-black text-sm flex items-center justify-center gap-2 transition"
          >
            <CalendarDays className="w-4 h-4" />
            <span>
              {plan
                ? "إعادة توليد خطة الـ ٧ أيام"
                : "اعملّي خطة إنقاذ ٧ أيام على مقاسي"}
            </span>
          </button>
        </div>
      )}

      {/* Active 7-Day Plan View */}
      {plan && !showSetup && (
        <div className="space-y-4">
          {/* Progress Bar + Delay Shift Action */}
          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
              <span className="text-indigo-950">
                تم إنجاز {progress.done} من {progress.total} مهمة ({progress.pct}
                %)
              </span>
              <span className="text-indigo-700">
                {plan.mergedAllSubjects
                  ? "جدول مدمج لكل موادك (VIP)"
                  : "خطة مادة واحدة"}
              </span>
            </div>
            <div className="h-3 w-full bg-white rounded-full overflow-hidden border border-indigo-200">
              <div
                className="h-full bg-gradient-to-l from-emerald-500 to-indigo-600 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, progress.pct)}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleShiftOneDay}
                className="inline-flex items-center gap-1.5 text-xs font-black bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-3.5 py-2 rounded-xl transition"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>اتأخرت النهاردة ← رحّل الجدول يوم</span>
              </button>

              {shiftToast && (
                <span className="text-xs font-extrabold text-emerald-700">
                  ✓ اترحّلت المهام المتبقية يوم واحد بهدوء بدون ضغط!
                </span>
              )}
            </div>
          </div>

          {/* Days List */}
          <div className="space-y-3">
            {plan.days.map((day, dayIdx) => {
              const isLocked = !isPremium && day.dayNumber > 2;
              const isLastDay = day.dayNumber === plan.days.length;

              return (
                <div
                  key={`${day.dayNumber}-${day.dateISO}`}
                  className={`rounded-2xl border-2 p-4 relative overflow-hidden ${
                    isLocked
                      ? "bg-slate-50 border-slate-200"
                      : isLastDay
                      ? "bg-amber-50/60 border-amber-300"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                          isLastDay
                            ? "bg-amber-400 text-slate-950"
                            : isLocked
                            ? "bg-slate-200 text-slate-600"
                            : "bg-indigo-600 text-white"
                        }`}
                      >
                        اليوم {day.dayNumber}
                      </span>
                      <span className="text-xs font-extrabold text-slate-700">
                        {day.weekdayLabel} •{" "}
                        <span dir="ltr">{day.dateISO}</span>
                      </span>
                    </div>

                    {isLocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                        <Lock className="w-3 h-3" />
                        VIP
                      </span>
                    )}
                  </div>

                  {isLocked ? (
                    <div className="space-y-2.5">
                      <div className="space-y-1.5 opacity-55 select-none pointer-events-none">
                        {day.tasks.map((t) => (
                          <div
                            key={t.id}
                            className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 flex items-start justify-between gap-2"
                          >
                            <span className="line-clamp-2 leading-snug">{t.title}</span>
                            <span className="text-[11px] shrink-0">
                              {t.durationMinutes} د
                            </span>
                          </div>
                        ))}
                      </div>
                      {day.dayNumber === 3 && (
                        <Link
                          href="/subscribe?reason=plan"
                          className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
                        >
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                          <span>
                            افتح باقي أيام الخطة (٣ إلى {plan.days.length}) + دمج كل مواد شعبتك (٤٩ ج/شهر)
                          </span>
                        </Link>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {day.tasks.map((t) => (
                        <div
                          key={t.id}
                          className={`p-3 rounded-xl border flex items-start justify-between gap-3 transition ${
                            t.completed
                              ? "bg-emerald-50/70 border-emerald-200"
                              : "bg-slate-50/70 border-slate-200"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleTaskDone(dayIdx, t.id)}
                            aria-label={t.title}
                            className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition ${
                              t.completed
                                ? "bg-emerald-600 border-emerald-600 text-white"
                                : "bg-white border-slate-300"
                            }`}
                          >
                            {t.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>

                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-xs sm:text-sm font-extrabold leading-snug ${
                                t.completed
                                  ? "line-through text-slate-400"
                                  : "text-slate-900"
                              }`}
                            >
                              {t.title}
                            </p>
                            <p className="text-[11px] text-slate-500 font-semibold mt-0.5 flex items-center gap-2">
                              <span>{t.subtitle}</span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-0.5">
                                <Clock className="w-3 h-3" />
                                {t.durationMinutes} د
                              </span>
                            </p>
                          </div>

                          <Link
                            href={t.href}
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-600 hover:text-white border border-slate-200 text-[11px] font-black text-indigo-700 transition"
                          >
                            <span>ابدأ</span>
                            <ArrowLeft className="w-3 h-3" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Share / Copy Preview Modal */}
      {showShareModal && plan && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                معاينة خطة الـ ٧ أيام قبل المشاركة
              </h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 max-h-64 overflow-y-auto leading-relaxed">
              {shareText}
            </pre>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(shareText);
                  setCopiedPlan(true);
                  setTimeout(() => setCopiedPlan(false), 2500);
                }}
                className="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4" />
                <span>{copiedPlan ? "تم النسخ ✓" : "نسخ النص"}</span>
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>فتح في واتساب</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
