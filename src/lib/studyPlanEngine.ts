import { ExamAttempt, Lesson, SubjectId } from "@/types/platform";
import { SUBJECTS_META } from "@/data/subjectsMeta";

export type DailyMinutesOption = 30 | 60 | 120;

export interface StudyPlanPrefs {
  dailyMinutes: DailyMinutesOption;
  selectedWeekdays: number[]; // 0 (الأحد) .. 6 (السبت)
}

export interface StudyPlanTask {
  id: string;
  title: string;
  subtitle: string;
  type: "summary_video" | "lab_quiz" | "mistakes" | "retest";
  durationMinutes: number;
  subjectId: SubjectId;
  lessonId?: string;
  href: string;
  completed: boolean;
}

export interface StudyPlanDay {
  dayNumber: number; // 1..7
  dateISO: string; // YYYY-MM-DD
  weekdayIndex: number; // 0..6
  weekdayLabel: string;
  tasks: StudyPlanTask[];
}

export interface StudyPlan {
  id: string;
  createdAt: string;
  prefs: StudyPlanPrefs;
  mergedAllSubjects: boolean;
  primarySubjectId: SubjectId;
  days: StudyPlanDay[];
}

export const ARABIC_WEEKDAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

const PLAN_STORAGE_KEY = "meqyas_study_plan_v1";

function toDateISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getDefaultWeekdays(): number[] {
  return [0, 1, 2, 3, 4, 5, 6];
}

export function buildScheduledDates(
  startDate: Date,
  selectedWeekdays: number[],
  count: number
): Array<{ dateISO: string; weekdayIndex: number; weekdayLabel: string }> {
  const allowed =
    selectedWeekdays.length > 0 ? selectedWeekdays : getDefaultWeekdays();
  const dates: Array<{
    dateISO: string;
    weekdayIndex: number;
    weekdayLabel: string;
  }> = [];
  const cursor = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate()
  );

  let guard = 0;
  while (dates.length < count && guard < 60) {
    const wd = cursor.getDay();
    if (allowed.includes(wd)) {
      dates.push({
        dateISO: toDateISO(cursor),
        weekdayIndex: wd,
        weekdayLabel: ARABIC_WEEKDAYS[wd],
      });
    }
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }
  return dates;
}

export function generateSevenDayPlan(params: {
  attempts: ExamAttempt[];
  lessons: Lesson[];
  mistakeLessonIds: Set<string>;
  prefs: StudyPlanPrefs;
  isPremium: boolean;
  focusAttemptId?: string;
  startDate?: Date;
}): StudyPlan {
  const {
    attempts,
    lessons,
    mistakeLessonIds,
    prefs,
    isPremium,
    focusAttemptId,
    startDate = new Date(),
  } = params;

  const sortedAttempts = [...attempts].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Free tier plans around 1 subject (focused attempt or latest); VIP merges all tested subjects!
  const focusAttempt =
    (focusAttemptId
      ? sortedAttempts.find((a) => a.id === focusAttemptId)
      : null) || sortedAttempts[0];

  const primarySubjectId: SubjectId = focusAttempt?.subjectId || "physics";

  // Pick latest attempt per subject (VIP) or single attempt (Free)
  const targetAttempts: ExamAttempt[] = [];
  if (isPremium) {
    const seenSubj = new Set<SubjectId>();
    for (const att of sortedAttempts) {
      if (!seenSubj.has(att.subjectId)) {
        seenSubj.add(att.subjectId);
        targetAttempts.push(att);
      }
    }
  } else if (focusAttempt) {
    targetAttempts.push(focusAttempt);
  }

  // Collect weak lessons sorted from lowest percentage to highest
  const weakItems: Array<{
    lessonId: string;
    lessonTitle: string;
    subjectId: SubjectId;
    attemptId: string;
    percentage: number;
    hasPhet: boolean;
  }> = [];

  for (const att of targetAttempts) {
    const sortedBreakdown = [...att.lessonBreakdown].sort(
      (a, b) => a.percentage - b.percentage
    );
    for (const lb of sortedBreakdown.slice(0, isPremium ? 4 : 3)) {
      const lessonMeta = lessons.find((l) => l.id === lb.lessonId);
      weakItems.push({
        lessonId: lb.lessonId,
        lessonTitle: lb.lessonTitle,
        subjectId: att.subjectId,
        attemptId: att.id,
        percentage: lb.percentage,
        hasPhet: Boolean(lessonMeta?.phetUrl),
      });
    }
  }

  weakItems.sort((a, b) => a.percentage - b.percentage);

  // Convert each weak lesson into crisp 10-20 minute micro-tasks
  const taskPool: StudyPlanTask[] = [];
  weakItems.forEach((item, idx) => {
    const subjName =
      SUBJECTS_META.find((s) => s.id === item.subjectId)?.name || item.subjectId;
    const remedialHref = `/remedial/${item.lessonId}?attemptId=${item.attemptId}`;

    taskPool.push({
      id: `task-sv-${item.lessonId}-${idx}`,
      title: `ملخص وفخاخ الوزارة + فيديو ٤ دقايق: ${item.lessonTitle}`,
      subtitle: `${subjName} • خطوة الفهم السريع`,
      type: "summary_video",
      durationMinutes: 15,
      subjectId: item.subjectId,
      lessonId: item.lessonId,
      href: remedialHref,
      completed: false,
    });

    taskPool.push({
      id: `task-lq-${item.lessonId}-${idx}`,
      title: item.hasPhet
        ? `محاكاة PhET + التحدي البعدي: ${item.lessonTitle}`
        : `التطبيق التفاعلي + التحدي البعدي: ${item.lessonTitle}`,
      subtitle: `${subjName} • تثبيت الفكرة بالحل`,
      type: "lab_quiz",
      durationMinutes: 15,
      subjectId: item.subjectId,
      lessonId: item.lessonId,
      href: remedialHref,
      completed: false,
    });

    if (mistakeLessonIds.has(item.lessonId)) {
      taskPool.push({
        id: `task-mk-${item.lessonId}-${idx}`,
        title: `مراجعة أخطائك المحفوظة في: ${item.lessonTitle}`,
        subtitle: `${subjName} • دفتر أخطائي`,
        type: "mistakes",
        durationMinutes: 10,
        subjectId: item.subjectId,
        lessonId: item.lessonId,
        href: `/mistakes?subject=${item.subjectId}`,
        completed: false,
      });
    }
  });

  // Capacity per day (Days 1..6): 30m -> 1-2, 60m -> 2-3, 120m -> 3-4
  // For free users, ensure Days 1 & 2 ONLY contain Station 1 (unlocked) + mistakes/review so Day 2 NEVER links to a locked VIP station!
  const firstLessonId = weakItems[0]?.lessonId;
  const freeDay12Tasks = !isPremium
    ? taskPool.filter((t) => t.lessonId === firstLessonId || t.type === "mistakes")
    : [];
  const vipLaterTasks = !isPremium
    ? taskPool.filter((t) => t.lessonId !== firstLessonId && t.type !== "mistakes")
    : [];
  const orderedPool = isPremium ? taskPool : [...freeDay12Tasks, ...vipLaterTasks];

  const maxPerDay =
    prefs.dailyMinutes === 30 ? 2 : prefs.dailyMinutes === 60 ? 3 : 4;
  const minPerDay =
    prefs.dailyMinutes === 30 ? 1 : prefs.dailyMinutes === 60 ? 2 : 3;

  const dates = buildScheduledDates(startDate, prefs.selectedWeekdays, 7);
  const days: StudyPlanDay[] = [];

  let cursor = 0;
  for (let d = 0; d < 6; d++) {
    let slice: StudyPlanTask[] = [];
    if (!isPremium && d < 2) {
      // Days 1 & 2 for free users: draw strictly from freeDay12Tasks (Station 1 + mistakes)
      const remFree = freeDay12Tasks.length - cursor;
      const takeFree =
        d === 0
          ? Math.min(maxPerDay, Math.max(1, Math.ceil(remFree / 2)))
          : Math.min(maxPerDay, Math.max(0, remFree));
      slice = freeDay12Tasks.slice(cursor, cursor + takeFree);
      cursor += slice.length;
      if (d === 1) {
        // Advance cursor to start of vipLaterTasks for Day 3+
        cursor = freeDay12Tasks.length;
      }
    } else {
      const remainingDays = 6 - d;
      const remainingTasks = orderedPool.length - cursor;
      const ideal = Math.ceil(remainingTasks / remainingDays);
      const take = Math.max(
        remainingTasks > 0 ? Math.min(minPerDay, remainingTasks) : 0,
        Math.min(maxPerDay, ideal)
      );
      slice = orderedPool.slice(cursor, cursor + take);
      cursor += slice.length;
    }

    // If pool ran out for later days, add focused mistake review / practice review
    if (slice.length === 0) {
      const subjName =
        SUBJECTS_META.find((s) => s.id === primarySubjectId)?.name ||
        primarySubjectId;
      slice.push({
        id: `task-rev-d${d + 1}`,
        title:
          d % 2 === 0
            ? `مراجعة دفتر أخطائك المحفوظة (${subjName})`
            : `مراجعة سريعة على بطاقات «الزتونة» (${subjName})`,
        subtitle: "تثبيت الفخاخ قبل إعادة القياس",
        type: d % 2 === 0 ? "mistakes" : "summary_video",
        durationMinutes: 15,
        subjectId: primarySubjectId,
        href:
          d % 2 === 0
            ? `/mistakes?subject=${primarySubjectId}`
            : `/summaries?subject=${primarySubjectId}`,
        completed: false,
      });
    }

    days.push({
      dayNumber: d + 1,
      dateISO: dates[d].dateISO,
      weekdayIndex: dates[d].weekdayIndex,
      weekdayLabel: dates[d].weekdayLabel,
      tasks: slice,
    });
  }

  // Day 7 is ALWAYS the targeted re-measurement exam!
  const gov = focusAttempt?.governorate || "القاهرة";
  const stream = focusAttempt?.stream || "science_bio";
  const retestHref = `/exam/${primarySubjectId}?gov=${encodeURIComponent(
    gov
  )}&stream=${encodeURIComponent(stream)}&scope=full`;

  days.push({
    dayNumber: 7,
    dateISO: dates[6].dateISO,
    weekdayIndex: dates[6].weekdayIndex,
    weekdayLabel: dates[6].weekdayLabel,
    tasks: [
      {
        id: `task-retest-day7`,
        title: "إعادة قياس سريعة على الدروس المستهدفة",
        subtitle: "اختبار ٢٠ سؤال جديد لقياس تطورك الفعلي بعد خطة الـ ٧ أيام",
        type: "retest",
        durationMinutes: 15,
        subjectId: primarySubjectId,
        href: retestHref,
        completed: false,
      },
    ],
  });

  return {
    id: `plan-${Date.now()}`,
    createdAt: new Date().toISOString(),
    prefs,
    mergedAllSubjects: isPremium && targetAttempts.length > 1,
    primarySubjectId,
    days,
  };
}

/**
 * Shifts ONLY incomplete tasks forward by 1 scheduled day slot (preserving all completed tasks in place!).
 */
export function shiftIncompleteTasksOneDay(plan: StudyPlan): StudyPlan {
  const allowed =
    plan.prefs.selectedWeekdays.length > 0
      ? plan.prefs.selectedWeekdays
      : getDefaultWeekdays();

  // Compute the next valid scheduled date after the current last day
  const lastDayDate = new Date(plan.days[plan.days.length - 1].dateISO + "T00:00:00");
  const nextCursor = new Date(lastDayDate);
  nextCursor.setDate(nextCursor.getDate() + 1);
  const nextDates = buildScheduledDates(nextCursor, allowed, 1);
  const extraDate = nextDates[0];

  const newDays: StudyPlanDay[] = plan.days.map((d) => ({
    ...d,
    tasks: d.tasks.filter((t) => t.completed),
  }));

  // Carry incomplete tasks from day i -> day i + 1
  const overflowTasks: StudyPlanTask[] = [];
  for (let i = 0; i < plan.days.length; i++) {
    const incomplete = plan.days[i].tasks.filter((t) => !t.completed);
    if (incomplete.length === 0) continue;
    if (i + 1 < newDays.length) {
      newDays[i + 1].tasks = [...incomplete, ...newDays[i + 1].tasks];
    } else {
      overflowTasks.push(...incomplete);
    }
  }

  // If Day 7 had incomplete tasks (like the final retest), append an 8th/shifted slot or keep at end with updated date
  if (overflowTasks.length > 0) {
    // Drop leading empty days that have zero tasks so total schedule stays compact, or shift dates cleanly
    newDays.push({
      dayNumber: newDays.length + 1,
      dateISO: extraDate.dateISO,
      weekdayIndex: extraDate.weekdayIndex,
      weekdayLabel: extraDate.weekdayLabel,
      tasks: overflowTasks,
    });
  }

  // Remove any leading day that became completely empty (no completed & no incomplete tasks)
  while (newDays.length > 7 && newDays[0].tasks.length === 0) {
    newDays.shift();
  }

  // Re-number days 1..N
  const renumbered = newDays.map((d, idx) => ({
    ...d,
    dayNumber: idx + 1,
  }));

  return {
    ...plan,
    days: renumbered,
  };
}

export function formatStudyPlanForWhatsapp(
  plan: StudyPlan,
  studentName?: string,
  isPremium: boolean = false
): string {
  const lines: string[] = [
    `📅 خطة إنقاذ ٧ أيام${studentName ? ` لـ ${studentName}` : ""} على منصة «مِقياس»:`,
    `⏱️ وقت المراجعة اليومي: ${
      plan.prefs.dailyMinutes === 30
        ? "٣٠ دقيقة"
        : plan.prefs.dailyMinutes === 60
        ? "ساعة"
        : "ساعتين"
    }`,
    "",
  ];
  const visibleDays = isPremium
    ? plan.days
    : plan.days.filter((d) => d.dayNumber <= 2);

  for (const day of visibleDays) {
    lines.push(`▪️ اليوم ${day.dayNumber} (${day.weekdayLabel} ${day.dateISO}):`);
    for (const t of day.tasks) {
      lines.push(`  ${t.completed ? "✅" : "⬜"} ${t.title} (${t.durationMinutes} د)`);
    }
  }

  if (!isPremium && plan.days.length > 2) {
    lines.push("");
    lines.push(
      `🔒 باقي أيام الخطة (اليوم ٣ إلى ${plan.days.length}) متاحة لمشتركي VIP على مِقياس.`
    );
  }

  lines.push("");
  lines.push("مِقياس ٣ ثانوي — مش بتشرح، بتقيس.");
  return lines.join("\n");
}

export function loadSavedStudyPlan(): StudyPlan | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StudyPlan;
  } catch {
    return null;
  }
}

export function saveStudyPlan(plan: StudyPlan): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // ignore
  }
}
