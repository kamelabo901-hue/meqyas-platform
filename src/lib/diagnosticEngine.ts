import {
  EGYPT_GOVERNORATES,
  GOVERNORATE_UNLOCK_THRESHOLD,
} from "@/data/egyptGovernorates";
import {
  ExamAttempt,
  Lesson,
  LessonDiagnosis,
  Question,
  SubjectId,
} from "@/types/platform";

export interface RankingResult {
  mode: "governorate" | "republic_fallback";
  governorate: string;
  rank: number;
  totalParticipants: number;
  percentile: number;
  governorateCurrentCount: number;
  remainingToUnlockGov: number;
}

// Deterministic normal-like cumulative distribution around mean score out of 20
function countHigherScoresInCohort(
  cohortSize: number,
  meanOutOf20: number,
  studentScoreOutOf20: number
): number {
  if (cohortSize <= 0) return 0;
  if (studentScoreOutOf20 >= 20) {
    return Math.max(0, Math.round(cohortSize * 0.015));
  }
  // Logistic S-curve approximation of exam score distribution
  const z = (studentScoreOutOf20 - meanOutOf20) / 2.65;
  const fractionBelowOrEqual = 1 / (1 + Math.exp(-z));
  const fractionStrictlyHigher = Math.max(0, Math.min(0.99, 1 - fractionBelowOrEqual));
  return Math.round(cohortSize * fractionStrictlyHigher);
}

export function evaluateDiagnosticExam(params: {
  subjectId: SubjectId;
  questions: Question[];
  lessons: Lesson[];
  answers: Record<string, number>;
}): {
  score: number;
  total: number;
  lessonBreakdown: LessonDiagnosis[];
  weakestThreeLessonIds: string[];
} {
  const { questions, lessons, answers } = params;
  let score = 0;

  const byLesson: Record<
    string,
    { correct: number; wrong: number; answered: number; total: number }
  > = {};
  for (const lesson of lessons) {
    byLesson[lesson.id] = { correct: 0, wrong: 0, answered: 0, total: 0 };
  }

  for (const q of questions) {
    if (!byLesson[q.lessonId]) {
      byLesson[q.lessonId] = { correct: 0, wrong: 0, answered: 0, total: 0 };
    }
    byLesson[q.lessonId].total += 1;
    const chosen = answers[q.id];
    if (chosen !== undefined) {
      byLesson[q.lessonId].answered += 1;
      if (chosen === q.correctIndex) {
        score += 1;
        byLesson[q.lessonId].correct += 1;
      } else {
        byLesson[q.lessonId].wrong += 1;
      }
    }
  }

  const lessonBreakdown: LessonDiagnosis[] = lessons
    .filter((l) => (byLesson[l.id]?.total ?? 0) > 0)
    .map((l) => {
      const stats = byLesson[l.id];
      const denom = stats.answered > 0 ? stats.answered : stats.total;
      const percentage =
        stats.answered > 0
          ? Math.round((stats.correct / denom) * 100)
          : 0;
      return {
        lessonId: l.id,
        lessonTitle: l.title,
        chapterTitle: l.chapterTitle,
        correct: stats.correct,
        total: stats.total,
        percentage,
      };
    });

  // Prioritize lessons with ACTUAL wrong answers first (don't rank unanswered questions ahead of real mistakes!)
  const sortedByWeakness = [...lessonBreakdown].sort((a, b) => {
    const aStats = byLesson[a.lessonId];
    const bStats = byLesson[b.lessonId];
    const aHasWrong = (aStats?.wrong ?? 0) > 0 ? 1 : 0;
    const bHasWrong = (bStats?.wrong ?? 0) > 0 ? 1 : 0;
    if (aHasWrong !== bHasWrong) return bHasWrong - aHasWrong;
    if ((bStats?.wrong ?? 0) !== (aStats?.wrong ?? 0)) {
      return (bStats?.wrong ?? 0) - (aStats?.wrong ?? 0);
    }
    return a.percentage - b.percentage;
  });

  const weakestThreeLessonIds = sortedByWeakness
    .slice(0, 3)
    .map((item) => item.lessonId);

  return {
    score,
    total: questions.length,
    lessonBreakdown,
    weakestThreeLessonIds,
  };
}

export function calculateRealRanking(params: {
  governorate: string;
  subjectId: SubjectId;
  score: number;
  total: number;
  storedAttempts: ExamAttempt[];
  useBenchmarkCohort: boolean;
}): RankingResult {
  const {
    governorate,
    subjectId,
    score,
    total,
    storedAttempts,
    useBenchmarkCohort,
  } = params;

  const normalizedOutOf20 = total > 0 ? (score / total) * 20 : 0;
  const activeSubKey =
    subjectId === "physics" || subjectId === "chemistry" || subjectId === "arabic"
      ? subjectId
      : "physics";

  // Deduplicate real attempts by unique student (best score per student) so retakes don't inflate participant count
  const uniqueBestByStudent = (list: ExamAttempt[]): ExamAttempt[] => {
    const byKey = new Map<string, ExamAttempt>();
    for (const a of list) {
      const key = (a.studentId || a.studentName || a.id).trim().toLowerCase();
      const prev = byKey.get(key);
      const aNorm = a.total > 0 ? a.score / a.total : 0;
      const pNorm = prev && prev.total > 0 ? prev.score / prev.total : -1;
      if (!prev || aNorm > pNorm) {
        byKey.set(key, a);
      }
    }
    return Array.from(byKey.values());
  };

  // Real attempts stored locally/in DB for this subject (unique students)
  const subjectAttempts = uniqueBestByStudent(
    storedAttempts.filter((a) => a.subjectId === subjectId)
  );
  const govRealAttempts = uniqueBestByStudent(
    storedAttempts.filter(
      (a) => a.subjectId === subjectId && a.governorate === governorate
    )
  );

  const govSeed =
    EGYPT_GOVERNORATES.find((g) => g.name === governorate) ??
    EGYPT_GOVERNORATES[0];

  const baseGovCount = useBenchmarkCohort
    ? govSeed.baseParticipants[activeSubKey]
    : 0;
  const totalGovCount = baseGovCount + Math.max(1, govRealAttempts.length);

  const realGovHigher = govRealAttempts.filter(
    (a) => (a.total > 0 ? (a.score / a.total) * 20 : 0) > normalizedOutOf20
  ).length;

  const seedGovHigher = useBenchmarkCohort
    ? countHigherScoresInCohort(
        baseGovCount,
        govSeed.meanScoreOutOf20,
        normalizedOutOf20
      )
    : 0;

  if (totalGovCount >= GOVERNORATE_UNLOCK_THRESHOLD) {
    const rank = Math.min(totalGovCount, 1 + realGovHigher + seedGovHigher);
    const percentile = Math.max(
      1,
      Math.round(((totalGovCount - rank + 1) / totalGovCount) * 100)
    );
    return {
      mode: "governorate",
      governorate,
      rank,
      totalParticipants: totalGovCount,
      percentile,
      governorateCurrentCount: totalGovCount,
      remainingToUnlockGov: 0,
    };
  }

  // Fallback to Republic-wide ranking when governorate has < 50 participants
  let republicBaseTotal = 0;
  let republicSeedHigher = 0;
  if (useBenchmarkCohort) {
    for (const g of EGYPT_GOVERNORATES) {
      const c = g.baseParticipants[activeSubKey];
      republicBaseTotal += c;
      republicSeedHigher += countHigherScoresInCohort(
        c,
        g.meanScoreOutOf20,
        normalizedOutOf20
      );
    }
  }

  const realRepublicHigher = subjectAttempts.filter(
    (a) => (a.total > 0 ? (a.score / a.total) * 20 : 0) > normalizedOutOf20
  ).length;

  const republicTotal =
    republicBaseTotal + Math.max(1, subjectAttempts.length);
  const rank = Math.min(
    republicTotal,
    1 + republicSeedHigher + realRepublicHigher
  );
  const percentile = Math.max(
    1,
    Math.round(((republicTotal - rank + 1) / republicTotal) * 100)
  );

  return {
    mode: "republic_fallback",
    governorate,
    rank,
    totalParticipants: republicTotal,
    percentile,
    governorateCurrentCount: totalGovCount,
    remainingToUnlockGov: Math.max(
      1,
      GOVERNORATE_UNLOCK_THRESHOLD - totalGovCount
    ),
  };
}
