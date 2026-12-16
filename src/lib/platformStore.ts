"use client";

import { BASE_LESSONS, BASE_QUESTIONS } from "@/data/curriculumIndex";
import { normalizeEgyptianPhone } from "@/lib/phoneUtils";
import { signOutSupabaseBrowser } from "@/lib/supabaseBrowser";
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
  SESSION_TOKEN: "meqyas_session_token_v1",
  FREE_CHAPTERS: "meqyas_free_chapters_v1",
};

export interface AdminSettings {
  vodafoneCashNumber: string;
  instapayAddress: string;
  supportWhatsapp: string;
  monthlyPriceEgp: number;
  termPriceEgp: number;
  useBenchmarkCohort: boolean;
}

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  vodafoneCashNumber: "01033667940",
  instapayAddress:
    "https://ipn.eg/S/mohamed.mohamed667940/instapay/5BHoCN",
  supportWhatsapp: "01033667940",
  monthlyPriceEgp: 49,
  termPriceEgp: 129,
  useBenchmarkCohort: true,
};

const DEFAULT_SETTINGS = DEFAULT_ADMIN_SETTINGS;

function sanitizeClientSettings(raw?: Partial<AdminSettings> | null): AdminSettings {
  const merged: AdminSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw || {}),
  };
  if (
    !merged.vodafoneCashNumber ||
    merged.vodafoneCashNumber === "01000000000"
  ) {
    merged.vodafoneCashNumber = DEFAULT_SETTINGS.vodafoneCashNumber;
  }
  if (
    !merged.instapayAddress ||
    merged.instapayAddress === "meqyas@instapay"
  ) {
    merged.instapayAddress = DEFAULT_SETTINGS.instapayAddress;
  }
  if (!merged.supportWhatsapp || merged.supportWhatsapp === "01000000000") {
    merged.supportWhatsapp = DEFAULT_SETTINGS.supportWhatsapp;
  }
  if (merged.monthlyPriceEgp === 75) {
    merged.monthlyPriceEgp = DEFAULT_SETTINGS.monthlyPriceEgp;
  }
  if (merged.termPriceEgp === 199) {
    merged.termPriceEgp = DEFAULT_SETTINGS.termPriceEgp;
  }
  return merged;
}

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
    // 1 friend unlocks Station 2 as a taste; Station 3 + Chapter Deep-Dive Exams stay exclusive VIP value!
    unlockedWeakLessonsCount: isPremium ? 3 : referrals >= 1 ? 2 : 1,
    freePracticeRoundsLimit: isPremium ? 9999 : referrals >= 1 ? 2 : 1,
    unlockedSummariesPerSubject: isPremium ? 999 : 2,
    earnedSevenDayVip: referrals >= 5,
  };
}

export function getSessionToken(): string {
  return safeRead<string>(KEYS.SESSION_TOKEN, "");
}

export function saveSessionToken(token: string): void {
  safeWrite(KEYS.SESSION_TOKEN, token);
}

export function getFreeChosenChapter(subjectId: SubjectId): string | null {
  const map = safeRead<Record<string, string>>(KEYS.FREE_CHAPTERS, {});
  return map[subjectId] || null;
}

export function claimFreeChapterForSubject(
  subjectId: SubjectId,
  chapterTitle: string
): void {
  if (!chapterTitle) return;
  const map = safeRead<Record<string, string>>(KEYS.FREE_CHAPTERS, {});
  if (!map[subjectId]) {
    map[subjectId] = chapterTitle;
    safeWrite(KEYS.FREE_CHAPTERS, map);
  }
}

export function logoutCurrentStudent(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEYS.STUDENT);
    window.localStorage.removeItem(KEYS.SESSION_TOKEN);
    window.localStorage.removeItem(KEYS.ATTEMPTS);
    window.localStorage.removeItem(KEYS.REFERRED_FRIENDS);
    window.localStorage.removeItem(KEYS.FREE_CHAPTERS);
    window.localStorage.removeItem("meqyas_gamification_v1");
    window.localStorage.removeItem("meqyas_study_plan_v1");
    window.localStorage.removeItem("meqyas_mistakes_v1");
    void signOutSupabaseBrowser();
    window.dispatchEvent(new Event("meqyas-auth-change"));
    window.dispatchEvent(new Event("meqyas-gami-update"));
  } catch {
    // ignore
  }
}

export async function completeGoogleLogin(params: {
  email: string;
  name: string;
  googleId: string;
  accessToken: string;
}): Promise<{ ok: boolean; error?: string; student?: StudentProfile }> {
  if (typeof window === "undefined") return { ok: false };
  try {
    const existingLocal = getCurrentStudent();
    const res = await fetch("/api/public/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "auth_google",
        auth: {
          email: params.email,
          name: params.name,
          googleId: params.googleId,
          accessToken: params.accessToken,
          governorate: existingLocal?.governorate || "القاهرة",
          stream: existingLocal?.stream || "science_bio",
        },
      }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      student?: StudentProfile;
      attempts?: ExamAttempt[];
      sessionToken?: string;
    };
    if (!data.ok || !data.student) {
      return { ok: false, error: data.error || "تعذر إكمال الدخول بجوجل." };
    }
    const stu: StudentProfile = {
      ...data.student,
      referralCode:
        data.student.referralCode || generateReferralCode(data.student.id),
    };
    saveCurrentStudent(stu);
    if (data.sessionToken) saveSessionToken(data.sessionToken);
    if (Array.isArray(data.attempts) && data.attempts.length > 0) {
      const existing = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
      const seen = new Set(data.attempts.map((a) => a.id));
      safeWrite(KEYS.ATTEMPTS, [
        ...data.attempts,
        ...existing.filter((a) => !seen.has(a.id)),
      ]);
    }
    window.dispatchEvent(new Event("meqyas-auth-change"));
    return { ok: true, student: stu };
  } catch {
    return { ok: false, error: "مشكلة في الاتصال — حاول تاني." };
  }
}

export async function loginWithPhonePin(
  phone: string,
  pin: string
): Promise<{ ok: boolean; error?: string; student?: StudentProfile }> {
  if (typeof window === "undefined") return { ok: false };
  try {
    const res = await fetch("/api/public/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "auth_login",
        auth: { phone, pin },
      }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      student?: StudentProfile;
      attempts?: ExamAttempt[];
      sessionToken?: string;
    };
    if (!data.ok || !data.student) {
      return { ok: false, error: data.error || "تعذر تسجيل الدخول." };
    }
    const stu: StudentProfile = {
      ...data.student,
      referralCode:
        data.student.referralCode || generateReferralCode(data.student.id),
    };
    saveCurrentStudent(stu);
    if (data.sessionToken) saveSessionToken(data.sessionToken);
    if (Array.isArray(data.attempts) && data.attempts.length > 0) {
      const existing = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
      const seen = new Set(data.attempts.map((a) => a.id));
      safeWrite(KEYS.ATTEMPTS, [
        ...data.attempts,
        ...existing.filter((a) => !seen.has(a.id)),
      ]);
    }
    window.dispatchEvent(new Event("meqyas-auth-change"));
    return { ok: true, student: stu };
  } catch {
    return { ok: false, error: "مشكلة في الاتصال — حاول تاني." };
  }
}

export async function registerWithPhonePin(params: {
  name: string;
  phone: string;
  pin: string;
  governorate: string;
  stream: "science_bio" | "science_math";
}): Promise<{ ok: boolean; error?: string; student?: StudentProfile }> {
  if (typeof window === "undefined") return { ok: false };
  try {
    const res = await fetch("/api/public/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "auth_register",
        auth: params,
      }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      student?: StudentProfile;
      sessionToken?: string;
    };
    if (!data.ok || !data.student) {
      return { ok: false, error: data.error || "تعذر إنشاء الحساب." };
    }
    const stu: StudentProfile = {
      ...data.student,
      referralCode:
        data.student.referralCode || generateReferralCode(data.student.id),
    };
    saveCurrentStudent(stu);
    if (data.sessionToken) saveSessionToken(data.sessionToken);
    window.dispatchEvent(new Event("meqyas-auth-change"));
    return { ok: true, student: stu };
  } catch {
    return { ok: false, error: "مشكلة في الاتصال — حاول تاني." };
  }
}

export async function syncWithCloudServer(): Promise<{
  isPremium: boolean;
  sessionKicked?: boolean;
  trialUsed?: boolean;
  successfulReferrals: number;
  storageMode: "supabase" | "local";
} | null> {
  if (typeof window === "undefined") return null;
  try {
    const stu = getCurrentStudent();
    const sessionToken = getSessionToken();
    const qs = new URLSearchParams();
    if (stu?.id) qs.set("studentId", stu.id);
    if (stu?.phone) qs.set("phone", stu.phone);
    if (stu?.referralCode) qs.set("referralCode", stu.referralCode);
    if (sessionToken) qs.set("sessionToken", sessionToken);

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
      sessionKicked?: boolean;
      trialUsed?: boolean;
      referralStats?: {
        referralCode: string;
        successfulReferrals: number;
        referredFriends: Array<{ name: string; createdAt: string }>;
        vipExpiresAt?: string;
      };
      storageMode: "supabase" | "local";
    };

    if (data.sessionKicked && stu) {
      logoutCurrentStudent();
      window.dispatchEvent(new Event("meqyas-session-kicked"));
      return {
        isPremium: false,
        sessionKicked: true,
        successfulReferrals: 0,
        storageMode: data.storageMode,
      };
    }

    if (data.settings) safeWrite(KEYS.SETTINGS, sanitizeClientSettings(data.settings));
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
      const serverAuthoritativeVip =
        stu.id === "stu-admin-test"
          ? Boolean(stu.isPremium || data.isPremium)
          : Boolean(data.isPremium);
      const nextStu: StudentProfile = {
        ...stu,
        isPremium: serverAuthoritativeVip,
        referralCode:
          data.referralStats?.referralCode ||
          stu.referralCode ||
          generateReferralCode(stu.id),
        successfulReferrals: syncedReferrals,
        vipExpiresAt: data.referralStats?.vipExpiresAt || stu.vipExpiresAt,
        trialUsed: Boolean(data.trialUsed || stu.trialUsed),
      };
      saveCurrentStudent(nextStu);
    }

    return {
      isPremium: data.isPremium,
      trialUsed: Boolean(data.trialUsed || stu?.trialUsed),
      successfulReferrals: syncedReferrals,
      storageMode: data.storageMode,
    };
  } catch {
    return null;
  }
}

export function getAdminSettings(): AdminSettings {
  return sanitizeClientSettings(
    safeRead<Partial<AdminSettings>>(KEYS.SETTINGS, {})
  );
}

export function saveAdminSettings(settings: AdminSettings): void {
  safeWrite(KEYS.SETTINGS, sanitizeClientSettings(settings));
}

export function getCurrentStudent(): StudentProfile | null {
  return safeRead<StudentProfile | null>(KEYS.STUDENT, null);
}

export function saveCurrentStudent(student: StudentProfile): void {
  const cleanPhone =
    normalizeEgyptianPhone(student.phone) || student.phone.trim();
  safeWrite(KEYS.STUDENT, { ...student, phone: cleanPhone });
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

export function saveExamAttempt(attempt: ExamAttempt): Promise<void> {
  const all = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
  const idx = all.findIndex((a) => a.id === attempt.id);
  if (idx >= 0) {
    all[idx] = attempt;
  } else {
    all.unshift(attempt);
  }
  safeWrite(KEYS.ATTEMPTS, all);

  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  const student = getCurrentStudent() || undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);

  return fetch("/api/public/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    signal: controller.signal,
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
    .catch(() => {})
    .finally(() => {
      clearTimeout(timer);
    });
}

export async function fetchFullAttemptById(
  attemptId: string
): Promise<ExamAttempt | null> {
  const local = getAttemptById(attemptId);
  if (local) return local;
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(
      `/api/public/sync?fullAttemptId=${encodeURIComponent(attemptId)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { attempt: ExamAttempt | null };
    if (data.attempt) {
      const existing = safeRead<ExamAttempt[]>(KEYS.ATTEMPTS, []);
      if (!existing.some((a) => a.id === data.attempt!.id)) {
        safeWrite(KEYS.ATTEMPTS, [data.attempt, ...existing]);
      }
      return data.attempt;
    }
    return null;
  } catch {
    return null;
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

export async function recoverAccountByPhone(
  phone: string,
  pin?: string
): Promise<{
  ok: boolean;
  requiresPin?: boolean;
  student?: StudentProfile;
}> {
  if (typeof window === "undefined") return { ok: false };
  const cleanPhone = normalizeEgyptianPhone(phone) || phone.trim();
  const pinQs = pin?.trim() ? `&pin=${encodeURIComponent(pin.trim())}` : "";
  // Fast local check first if same device
  const localStu = getCurrentStudent();
  if (
    localStu &&
    cleanPhone &&
    normalizeEgyptianPhone(localStu.phone) === cleanPhone
  ) {
    if (localStu.pin && localStu.pin !== (pin?.trim() || "")) {
      return { ok: false, requiresPin: true };
    }
    try {
      const res = await fetch(
        `/api/public/sync?recoverPhone=${encodeURIComponent(cleanPhone)}${pinQs}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          student: StudentProfile | null;
          attempts: ExamAttempt[];
          requiresPin?: boolean;
        };
        if (data.requiresPin) return { ok: false, requiresPin: true };
        if (data.student) {
          saveCurrentStudent({
            ...localStu,
            ...data.student,
            isPremium: Boolean(localStu.isPremium || data.student.isPremium),
          });
        }
      }
    } catch {
      // Keep local profile if network slow
    }
    return { ok: true, student: getCurrentStudent() || localStu };
  }

  try {
    const res = await fetch(
      `/api/public/sync?recoverPhone=${encodeURIComponent(cleanPhone)}${pinQs}`,
      { cache: "no-store" }
    );
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      student: StudentProfile | null;
      attempts: ExamAttempt[];
      requiresPin?: boolean;
    };
    if (data.requiresPin) return { ok: false, requiresPin: true };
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

export function getSubjectChapters(
  subjectId: SubjectId
): Array<{ chapterTitle: string; lessonCount: number; questionCount: number }> {
  const lessons = getAllLessons(subjectId);
  const questions = getAllQuestions(subjectId);
  const map = new Map<
    string,
    { chapterTitle: string; lessonIds: Set<string> }
  >();
  for (const l of lessons) {
    const entry = map.get(l.chapterTitle) || {
      chapterTitle: l.chapterTitle,
      lessonIds: new Set<string>(),
    };
    entry.lessonIds.add(l.id);
    map.set(l.chapterTitle, entry);
  }
  return Array.from(map.values()).map((entry) => ({
    chapterTitle: entry.chapterTitle,
    lessonCount: entry.lessonIds.size,
    questionCount: questions.filter((q) => entry.lessonIds.has(q.lessonId))
      .length,
  }));
}

export function getQuestionsForChapter(
  subjectId: SubjectId,
  chapterTitle: string
): Question[] {
  const lessons = getAllLessons(subjectId).filter(
    (l) => l.chapterTitle === chapterTitle
  );
  const lessonIds = new Set(lessons.map((l) => l.id));
  const pool = getAllQuestions(subjectId).filter((q) =>
    lessonIds.has(q.lessonId)
  );
  return shuffleQuestions(pool).slice(0, 20);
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

export function submitPaymentRequest(req: PaymentRequest): Promise<void> {
  const cleanReq: PaymentRequest = {
    ...req,
    phone: normalizeEgyptianPhone(req.phone) || req.phone.trim(),
  };
  const all = getPaymentRequests();
  all.unshift(cleanReq);
  safeWrite(KEYS.PAYMENTS, all);

  if (typeof window !== "undefined") {
    const student = getCurrentStudent() || undefined;
    return fetch("/api/public/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        action: "submit_payment",
        student,
        payment: cleanReq,
      }),
    })
      .then(() => {})
      .catch(() => {});
  }
  return Promise.resolve();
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
