"use client";

import { BASE_LESSONS, BASE_QUESTIONS } from "@/data/curriculumIndex";
import {
  DuelSnapshot,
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
  INCOMING_REF: "meqyas_incoming_ref_v1",
  REFERRED_FRIENDS: "meqyas_referred_friends_v1",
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

export function generateReferralCode(seed?: string): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const base = seed || `${Date.now()}-${Math.random()}`;
  let hash = 0;
  for (let i = 0; i < base.length; i++) {
    hash = (hash * 31 + base.charCodeAt(i)) >>> 0;
  }
  for (let i = 0; i < 5; i++) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    code += chars[hash % chars.length];
  }
  return `MQ-${code}`;
}

export function captureIncomingReferralCode(code: string): void {
  const clean = code.trim().toUpperCase();
  if (!clean || !clean.startsWith("MQ-")) return;
  safeWrite(KEYS.INCOMING_REF, clean);
}

export function getIncomingReferralCode(): string | null {
  return safeRead<string | null>(KEYS.INCOMING_REF, null);
}

export function getReferredFriends(): Array<{ name: string; createdAt: string }> {
  return safeRead<Array<{ name: string; createdAt: string }>>(
    KEYS.REFERRED_FRIENDS,
    []
  );
}

export function getStudentRewardEntitlements(student: StudentProfile | null) {
  const isPremium = student?.isPremium ?? false;
  const referrals = student?.successfulReferrals ?? 0;
  return {
    isPremium,
    referrals,
    unlockedWeakLessonsCount: isPremium
      ? 3
      : referrals >= 3
      ? 3
      : referrals >= 1
      ? 2
      : 1,
    freePracticeRoundsLimit: isPremium ? 9999 : referrals >= 1 ? 3 : 1,
    unlockedSummariesPerSubject: isPremium ? 999 : referrals >= 3 ? 3 : 1,
    earnedSevenDayVip: referrals >= 5,
  };
}

export async function syncWithCloudServer(): Promise<{
  isPremium: boolean;
  successfulReferrals: number;
  storageMode: "supabase" | "local";
} | null> {
  if (typeof window === "undefined") return null;
  try {
    const stu = getCurrentStudent();
    const qs = new URLSearchParams();
    if (stu?.id) qs.set("studentId", stu.id);
    if (stu?.phone) qs.set("phone", stu.phone);
    if (stu?.referralCode) qs.set("referralCode", stu.referralCode);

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
      referralStats?: {
        referralCode: string;
        successfulReferrals: number;
        referredFriends: Array<{ name: string; createdAt: string }>;
        vipExpiresAt?: string;
      };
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
    if (data.referralStats?.referredFriends) {
      safeWrite(KEYS.REFERRED_FRIENDS, data.referralStats.referredFriends);
    }
    const syncedReferrals = data.referralStats?.successfulReferrals ?? 0;
    if (stu) {
      const nextStu: StudentProfile = {
        ...stu,
        isPremium: Boolean(stu.isPremium || data.isPremium),
        referralCode:
          data.referralStats?.referralCode ||
          stu.referralCode ||
          generateReferralCode(stu.id),
        successfulReferrals: syncedReferrals,
        vipExpiresAt: data.referralStats?.vipExpiresAt || stu.vipExpiresAt,
      };
      saveCurrentStudent(nextStu);
    }

    return {
      isPremium: data.isPremium,
      successfulReferrals: syncedReferrals,
      storageMode: data.storageMode,
    };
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

export async function fetchDuelSnapshot(
  attemptId: string
): Promise<DuelSnapshot | null> {
  const local = getAttemptById(attemptId);
  if (local) {
    return {
      attemptId: local.id,
      challengerName: local.studentName,
      governorate: local.governorate,
      subjectId: local.subjectId,
      score: local.score,
      total: local.total,
      timeTakenSeconds: local.timeTakenSeconds,
      questionIds: local.questionIds || [],
    };
  }
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(
      `/api/public/sync?duelAttemptId=${encodeURIComponent(attemptId)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { duel: DuelSnapshot | null };
    return data.duel || null;
  } catch {
    return null;
  }
}

export function getQuestionsForDuel(
  subjectId: SubjectId,
  questionIds: string[]
): Question[] {
  const pool = getAllQuestions(subjectId);
  if (questionIds.length > 0) {
    const exact = questionIds
      .map((id) => pool.find((q) => q.id === id))
      .filter((q): q is Question => Boolean(q));
    if (exact.length >= 10) return exact;
  }
  return getDiagnosticQuestionsForSubject(subjectId, "full");
}

export async function recoverAccountByPhone(phone: string): Promise<{
  ok: boolean;
  student?: StudentProfile;
}> {
  if (typeof window === "undefined") return { ok: false };
  try {
    const res = await fetch(
      `/api/public/sync?recoverPhone=${encodeURIComponent(phone.trim())}`,
      { cache: "no-store" }
    );
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      student: StudentProfile | null;
      attempts: ExamAttempt[];
    };
    if (!data.student) return { ok: false };

    const stu: StudentProfile = {
      ...data.student,
      referralCode:
        data.student.referralCode || generateReferralCode(data.student.id),
    };
    saveCurrentStudent(stu);

    if (Array.isArray(data.attempts) && data.attempts.length > 0) {
      const existing = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
      const seen = new Set(data.attempts.map((a) => a.id));
      const merged = [
        ...data.attempts,
        ...existing.filter((a) => !seen.has(a.id)),
      ];
      safeWrite(KEYS.ATTEMPTS, merged);
    }
    await syncWithCloudServer();
    return { ok: true, student: getCurrentStudent() || stu };
  } catch {
    return { ok: false };
  }
}

export function checkSubjectRetakeEligibility(subjectId: SubjectId): {
  allowed: boolean;
  reason?: "finish_first_station" | "upgrade_vip";
  latestAttemptId?: string;
} {
  const stu = getCurrentStudent();
  if (stu?.isPremium) return { allowed: true };

  const mySubjectAttempts = getMyAttempts().filter(
    (a) => a.subjectId === subjectId
  );
  if (mySubjectAttempts.length === 0) {
    return { allowed: true };
  }

  const latest = mySubjectAttempts[0];
  const finishedAnyStation = latest.lessonBreakdown.some((b) =>
    Boolean(b.remedialCompleted)
  );

  // Free tier gets 1 initial diagnostic + 1 free progress retake AFTER completing Station 1!
  if (mySubjectAttempts.length === 1) {
    if (finishedAnyStation) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "finish_first_station",
      latestAttemptId: latest.id,
    };
  }

  return {
    allowed: false,
    reason: "upgrade_vip",
    latestAttemptId: latest.id,
  };
}

function shuffleQuestions(arr: Question[]): Question[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export type ExamScope = "part1" | "full";

export function getDiagnosticQuestionsForSubject(
  subjectId: SubjectId,
  scope: ExamScope = "full"
): Question[] {
  const lessons = getAllLessons(subjectId);
  const myPrevSubjectAttempts = getMyAttempts().filter(
    (a) => a.subjectId === subjectId
  );
  const isRetake = myPrevSubjectAttempts.length > 0;

  // Collect previously seen question IDs so retakes serve fresh questions!
  const seenIds = new Set<string>();
  for (const att of myPrevSubjectAttempts) {
    for (const qid of att.questionIds || []) seenIds.add(qid);
    for (const qid of Object.keys(att.answers || {})) seenIds.add(qid);
  }

  // On first attempt use curated diagnostic questions; on retake draw from full subject pool prioritizing unseen!
  const fullPool = getAllQuestions(subjectId);
  const targetLessons =
    scope === "part1" && lessons.length > 5 ? lessons.slice(0, 5) : lessons;
  const perLesson = Math.max(1, Math.floor(20 / Math.max(1, targetLessons.length)));

  const picked: Question[] = [];
  for (const lesson of targetLessons) {
    const lessonQuestions = fullPool.filter((q) => q.lessonId === lesson.id);
    const unseen = shuffleQuestions(
      lessonQuestions.filter((q) => !seenIds.has(q.id))
    );
    const seen = shuffleQuestions(
      lessonQuestions.filter(
        (q) => seenIds.has(q.id) && (isRetake || q.phase === "diagnostic")
      )
    );
    const ordered = isRetake
      ? [...unseen, ...seen]
      : [
          ...shuffleQuestions(
            lessonQuestions.filter((q) => q.phase === "diagnostic")
          ),
          ...unseen,
        ];
    picked.push(...ordered.slice(0, perLesson));
  }

  if (picked.length < 20) {
    const pickedIds = new Set(picked.map((q) => q.id));
    const extras = shuffleQuestions(
      fullPool.filter((q) => !pickedIds.has(q.id))
    );
    for (const q of extras) {
      picked.push(q);
      if (picked.length === 20) break;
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
