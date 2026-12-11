"use client";

import { BASE_LESSONS, BASE_QUESTIONS } from "@/data/curriculumIndex";
import {
  ExamAttempt,
  Lesson,
  PaymentRequest,
  Question,
  StudentProfile,
  SubjectId,
} from "@/types/platform";

const KEYS = {
  STUDENT: "meqyas_student_v1",
  ATTEMPTS: "meqyas_attempts_v1",
  CLOUD_ATTEMPTS: "meqyas_cloud_attempts_v1",
  PAYMENTS: "meqyas_payments_v1",
  CUSTOM_QUESTIONS: "meqyas_custom_questions_v1",
  LESSON_OVERRIDES: "meqyas_lesson_overrides_v1",
  SETTINGS: "meqyas_admin_settings_v1",
};

export interface AdminSettings {
  vodafoneCashNumber: string;
  instapayAddress: string;
  monthlyPriceEgp: number;
  termPriceEgp: number;
  useBenchmarkCohort: boolean;
}

const DEFAULT_SETTINGS: AdminSettings = {
  vodafoneCashNumber: "01000000000",
  instapayAddress: "meqyas@instapay",
  monthlyPriceEgp: 75,
  termPriceEgp: 199,
  useBenchmarkCohort: true,
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export async function syncWithCloudServer(): Promise<{
  isPremium: boolean;
  storageMode: "supabase" | "local";
} | null> {
  if (typeof window === "undefined") return null;
  try {
    const stu = getCurrentStudent();
    const qs = new URLSearchParams();
    if (stu?.id) qs.set("studentId", stu.id);
    if (stu?.phone) qs.set("phone", stu.phone);

    const res = await fetch(`/api/public/sync?${qs.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      settings: AdminSettings;
      customQuestions: Question[];
      lessonOverrides: Record<string, Partial<Lesson>>;
      rankingAttempts: ExamAttempt[];
      isPremium: boolean;
      storageMode: "supabase" | "local";
    };

    if (data.settings) safeWrite(KEYS.SETTINGS, data.settings);
    if (Array.isArray(data.customQuestions)) {
      safeWrite(KEYS.CUSTOM_QUESTIONS, data.customQuestions);
    }
    if (data.lessonOverrides) {
      safeWrite(KEYS.LESSON_OVERRIDES, data.lessonOverrides);
    }
    if (Array.isArray(data.rankingAttempts)) {
      safeWrite(KEYS.CLOUD_ATTEMPTS, data.rankingAttempts);
    }
    if (stu && data.isPremium && !stu.isPremium) {
      saveCurrentStudent({ ...stu, isPremium: true });
    }

    return { isPremium: data.isPremium, storageMode: data.storageMode };
  } catch {
    return null;
  }
}

export function getAdminSettings(): AdminSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...safeRead<Partial<AdminSettings>>(KEYS.SETTINGS, {}),
  };
}

export function saveAdminSettings(settings: AdminSettings): void {
  safeWrite(KEYS.SETTINGS, settings);
}

export function getCurrentStudent(): StudentProfile | null {
  return safeRead<StudentProfile | null>(KEYS.STUDENT, null);
}

export function saveCurrentStudent(student: StudentProfile): void {
  safeWrite(KEYS.STUDENT, student);
}

export function getAllAttempts(): ExamAttempt[] {
  const local = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
  const cloud = safeRead<ExamAttempt[]>(KEYS.CLOUD_ATTEMPTS, []);
  const seen = new Set(local.map((a) => a.id));
  const merged = [...local];
  for (const c of cloud) {
    if (!seen.has(c.id)) {
      merged.push(c);
      seen.add(c.id);
    }
  }
  return merged;
}

export function getMyAttempts(): ExamAttempt[] {
  return safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
}

export function getAttemptById(id: string): ExamAttempt | null {
  const local = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
  return local.find((a) => a.id === id) ?? null;
}

export function saveExamAttempt(attempt: ExamAttempt): void {
  const all = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
  const idx = all.findIndex((a) => a.id === attempt.id);
  if (idx >= 0) {
    all[idx] = attempt;
  } else {
    all.unshift(attempt);
  }
  safeWrite(KEYS.ATTEMPTS, all);

  // Cloud sync in background
  if (typeof window !== "undefined") {
    const student = getCurrentStudent() || undefined;
    fetch("/api/public/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_attempt",
        student,
        attempt,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.isPremium && student && !student.isPremium) {
          saveCurrentStudent({ ...student, isPremium: true });
        }
      })
      .catch(() => {});
  }
}

export function getAllLessons(subjectId?: SubjectId): Lesson[] {
  const overrides = safeRead<Record<string, Partial<Lesson>>>(
    KEYS.LESSON_OVERRIDES,
    {}
  );
  const merged = BASE_LESSONS.map((lesson) =>
    overrides[lesson.id] ? { ...lesson, ...overrides[lesson.id] } : lesson
  );
  return subjectId ? merged.filter((l) => l.subjectId === subjectId) : merged;
}

export function saveLessonOverride(
  lessonId: string,
  patch: Partial<Lesson>
): void {
  const overrides = safeRead<Record<string, Partial<Lesson>>>(
    KEYS.LESSON_OVERRIDES,
    {}
  );
  overrides[lessonId] = { ...(overrides[lessonId] ?? {}), ...patch };
  safeWrite(KEYS.LESSON_OVERRIDES, overrides);
}

export function getAllQuestions(subjectId?: SubjectId): Question[] {
  const custom = safeRead<Question[]>(KEYS.CUSTOM_QUESTIONS, []);
  const combined = [...BASE_QUESTIONS, ...custom];
  return subjectId
    ? combined.filter((q) => q.subjectId === subjectId)
    : combined;
}

export function addCustomQuestions(newQuestions: Question[]): void {
  const existing = safeRead<Question[]>(KEYS.CUSTOM_QUESTIONS, []);
  safeWrite(KEYS.CUSTOM_QUESTIONS, [...existing, ...newQuestions]);
}

export type ExamScope = "part1" | "full";

export function getDiagnosticQuestionsForSubject(
  subjectId: SubjectId,
  scope: ExamScope = "full"
): Question[] {
  const lessons = getAllLessons(subjectId);
  const allDiag = getAllQuestions(subjectId).filter(
    (q) => q.phase === "diagnostic"
  );

  if (scope === "part1" || lessons.length <= 5) {
    const firstFiveIds = new Set(lessons.slice(0, 5).map((l) => l.id));
    return allDiag.filter((q) => firstFiveIds.has(q.lessonId)).slice(0, 20);
  }

  const picked: Question[] = [];
  const perLesson = Math.max(1, Math.floor(20 / lessons.length));
  for (const lesson of lessons) {
    const lqs = allDiag.filter((q) => q.lessonId === lesson.id);
    picked.push(...lqs.slice(0, perLesson));
  }
  if (picked.length < 20) {
    const pickedIds = new Set(picked.map((q) => q.id));
    for (const q of allDiag) {
      if (!pickedIds.has(q.id)) {
        picked.push(q);
        if (picked.length === 20) break;
      }
    }
  }
  return picked.slice(0, 20);
}

export function getRemedialQuestionsForLesson(lessonId: string): Question[] {
  const all = getAllQuestions();
  const remedial = all.filter(
    (q) => q.lessonId === lessonId && q.phase === "remedial"
  );
  if (remedial.length > 0) return remedial;
  return all.filter((q) => q.lessonId === lessonId).slice(0, 4);
}

export function getPaymentRequests(): PaymentRequest[] {
  return safeRead<PaymentRequest[]>(KEYS.PAYMENTS, []);
}

export function submitPaymentRequest(req: PaymentRequest): void {
  const all = getPaymentRequests();
  all.unshift(req);
  safeWrite(KEYS.PAYMENTS, all);

  if (typeof window !== "undefined") {
    const student = getCurrentStudent() || undefined;
    fetch("/api/public/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_payment",
        student,
        payment: req,
      }),
    }).catch(() => {});
  }
}

export function updatePaymentRequestStatus(
  paymentId: string,
  status: "approved" | "rejected"
): void {
  const all = getPaymentRequests();
  const target = all.find((p) => p.id === paymentId);
  if (target) {
    target.status = status;
    safeWrite(KEYS.PAYMENTS, all);
  }
}
