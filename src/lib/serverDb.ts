import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  DuelSnapshot,
  ExamAttempt,
  Lesson,
  PaymentRequest,
  Question,
  ReferralRecord,
  StudentProfile,
} from "@/types/platform";

export interface ServerSettings {
  vodafoneCashNumber: string;
  instapayAddress: string;
  monthlyPriceEgp: number;
  termPriceEgp: number;
  useBenchmarkCohort: boolean;
}

export const DEFAULT_SERVER_SETTINGS: ServerSettings = {
  vodafoneCashNumber: "01000000000",
  instapayAddress: "meqyas@instapay",
  monthlyPriceEgp: 75,
  termPriceEgp: 199,
  useBenchmarkCohort: true,
};

interface LocalDbShape {
  students: StudentProfile[];
  referrals: ReferralRecord[];
  attempts: ExamAttempt[];
  payments: PaymentRequest[];
  settings: ServerSettings;
  customQuestions: Question[];
  lessonOverrides: Record<string, Partial<Lesson>>;
}

const DEFAULT_LOCAL_DB: LocalDbShape = {
  students: [],
  referrals: [],
  attempts: [],
  payments: [],
  settings: DEFAULT_SERVER_SETTINGS,
  customQuestions: [],
  lessonOverrides: {},
};

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes("YOUR_PROJECT_ID")) return null;
  return createClient(url, key, {
    auth: { persistSession: false },
  });
}

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "local-db.json");

function readLocalDb(): LocalDbShape {
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      return structuredClone(DEFAULT_LOCAL_DB);
    }
    const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDbShape>;
    return {
      students: parsed.students || [],
      referrals: parsed.referrals || [],
      attempts: parsed.attempts || [],
      payments: parsed.payments || [],
      settings: { ...DEFAULT_SERVER_SETTINGS, ...(parsed.settings || {}) },
      customQuestions: parsed.customQuestions || [],
      lessonOverrides: parsed.lessonOverrides || {},
    };
  } catch {
    return structuredClone(DEFAULT_LOCAL_DB);
  }
}

function writeLocalDb(db: LocalDbShape): void {
  try {
    const dir = path.dirname(LOCAL_DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // On read-only serverless without Supabase configured, ignore fs write
  }
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseAdmin() !== null;
}

// --- Public Config (Settings + Custom Questions + Lesson Overrides) ---
export async function dbGetPublicConfig(): Promise<{
  settings: ServerSettings;
  customQuestions: Question[];
  lessonOverrides: Record<string, Partial<Lesson>>;
  storageMode: "supabase" | "local";
}> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("platform_config")
      .select("key, value")
      .in("key", ["settings", "customQuestions", "lessonOverrides"]);

    const map: Record<string, unknown> = {};
    for (const row of data || []) {
      map[row.key] = row.value;
    }

    return {
      settings: {
        ...DEFAULT_SERVER_SETTINGS,
        ...((map.settings as Partial<ServerSettings>) || {}),
      },
      customQuestions: (map.customQuestions as Question[]) || [],
      lessonOverrides:
        (map.lessonOverrides as Record<string, Partial<Lesson>>) || {},
      storageMode: "supabase",
    };
  }

  const local = readLocalDb();
  return {
    settings: local.settings,
    customQuestions: local.customQuestions,
    lessonOverrides: local.lessonOverrides,
    storageMode: "local",
  };
}

export async function dbSaveSettings(settings: ServerSettings): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from("platform_config").upsert({
      key: "settings",
      value: settings,
      updated_at: new Date().toISOString(),
    });
    return;
  }
  const local = readLocalDb();
  local.settings = settings;
  writeLocalDb(local);
}

export async function dbAddCustomQuestions(
  newQuestions: Question[]
): Promise<number> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("platform_config")
      .select("value")
      .eq("key", "customQuestions")
      .maybeSingle();
    const existing = ((data?.value as Question[]) || []).concat(newQuestions);
    await sb.from("platform_config").upsert({
      key: "customQuestions",
      value: existing,
      updated_at: new Date().toISOString(),
    });
    return existing.length;
  }
  const local = readLocalDb();
  local.customQuestions.push(...newQuestions);
  writeLocalDb(local);
  return local.customQuestions.length;
}

export async function dbSaveLessonOverride(
  lessonId: string,
  patch: Partial<Lesson>
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("platform_config")
      .select("value")
      .eq("key", "lessonOverrides")
      .maybeSingle();
    const existing =
      (data?.value as Record<string, Partial<Lesson>>) || {};
    existing[lessonId] = { ...(existing[lessonId] || {}), ...patch };
    await sb.from("platform_config").upsert({
      key: "lessonOverrides",
      value: existing,
      updated_at: new Date().toISOString(),
    });
    return;
  }
  const local = readLocalDb();
  local.lessonOverrides[lessonId] = {
    ...(local.lessonOverrides[lessonId] || {}),
    ...patch,
  };
  writeLocalDb(local);
}

// --- Students & VIP Check ---
export async function dbUpsertStudent(student: StudentProfile): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (sb) {
    // Preserve existing premium status if already approved!
    const { data: existingByPhone } = await sb
      .from("students")
      .select("is_premium")
      .or(`id.eq.${student.id},phone.eq.${student.phone}`)
      .limit(1);

    const alreadyVip =
      existingByPhone?.some((r) => r.is_premium) || student.isPremium;

    await sb.from("students").upsert({
      id: student.id,
      name: student.name,
      email: student.email,
      phone: student.phone,
      governorate: student.governorate,
      stream: student.stream,
      is_premium: alreadyVip,
      referral_code: student.referralCode || null,
      referred_by: student.referredBy || null,
    });
    return alreadyVip;
  }

  const local = readLocalDb();
  const existing = local.students.find(
    (s) => s.id === student.id || (student.phone && s.phone === student.phone)
  );
  const alreadyVip = existing?.isPremium || student.isPremium || false;
  if (existing) {
    Object.assign(existing, student, {
      isPremium: alreadyVip,
      referralCode: existing.referralCode || student.referralCode,
      successfulReferrals: existing.successfulReferrals || 0,
      vipExpiresAt: existing.vipExpiresAt || student.vipExpiresAt,
    });
  } else {
    local.students.unshift({
      ...student,
      isPremium: alreadyVip,
      successfulReferrals: 0,
    });
  }
  writeLocalDb(local);
  return alreadyVip;
}

export interface StudentReferralStats {
  referralCode: string;
  successfulReferrals: number;
  referredFriends: Array<{ name: string; createdAt: string }>;
  vipExpiresAt?: string;
}

export async function dbRecordReferralIfEligible(params: {
  referrerCode?: string;
  refereeStudent: StudentProfile;
}): Promise<boolean> {
  const code = params.referrerCode?.trim().toUpperCase();
  const referee = params.refereeStudent;
  if (!code || !referee.phone) return false;
  // Block obvious self-referral by code
  if (referee.referralCode && referee.referralCode.toUpperCase() === code) {
    return false;
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    // Verify referrer exists and isn't the same phone number
    const { data: referrer } = await sb
      .from("students")
      .select("id, phone, successful_referrals, is_premium")
      .eq("referral_code", code)
      .maybeSingle();

    if (!referrer || referrer.phone === referee.phone || referrer.id === referee.id) {
      return false;
    }

    const { error } = await sb.from("referrals").insert({
      id: `ref-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      referrer_code: code,
      referee_student_id: referee.id,
      referee_name: referee.name,
      referee_phone: referee.phone,
    });
    if (error) return false; // Duplicate (unique referrer_code + referee_phone)

    const { count } = await sb
      .from("referrals")
      .select("*", { count: "exact", head: true })
      .eq("referrer_code", code);

    const newCount = count ?? (referrer.successful_referrals || 0) + 1;
    const patch: Record<string, unknown> = {
      successful_referrals: newCount,
    };
    if (newCount >= 5 && !referrer.is_premium) {
      patch.is_premium = true;
      patch.vip_expires_at = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      ).toISOString();
    }
    await sb.from("students").update(patch).eq("id", referrer.id);
    return true;
  }

  // Local server DB mode
  const local = readLocalDb();
  const referrer = local.students.find(
    (s) => s.referralCode?.toUpperCase() === code
  );
  if (!referrer || referrer.phone === referee.phone || referrer.id === referee.id) {
    return false;
  }

  const alreadyCredited = local.referrals.some(
    (r) =>
      r.referrerCode.toUpperCase() === code && r.refereePhone === referee.phone
  );
  if (alreadyCredited) return false;

  local.referrals.unshift({
    id: `ref-${Date.now()}`,
    referrerCode: code,
    refereeStudentId: referee.id,
    refereeName: referee.name,
    refereePhone: referee.phone,
    createdAt: new Date().toISOString(),
  });

  const newCount = local.referrals.filter(
    (r) => r.referrerCode.toUpperCase() === code
  ).length;
  referrer.successfulReferrals = newCount;
  if (newCount >= 5 && !referrer.isPremium) {
    referrer.isPremium = true;
    referrer.vipExpiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();
  }
  writeLocalDb(local);
  return true;
}

export async function dbGetStudentReferralStats(
  studentId: string,
  phone: string,
  referralCode: string
): Promise<StudentReferralStats> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const filters: string[] = [];
    if (studentId) filters.push(`id.eq.${studentId}`);
    if (phone) filters.push(`phone.eq.${phone}`);
    if (referralCode) filters.push(`referral_code.eq.${referralCode}`);

    let resolvedCode = referralCode;
    let vipExpiresAt: string | undefined;

    if (filters.length > 0) {
      const { data: stu } = await sb
        .from("students")
        .select("referral_code, vip_expires_at")
        .or(filters.join(","))
        .limit(1)
        .maybeSingle();
      if (stu?.referral_code) resolvedCode = stu.referral_code;
      if (stu?.vip_expires_at) vipExpiresAt = stu.vip_expires_at;
    }

    if (!resolvedCode) {
      return { referralCode: "", successfulReferrals: 0, referredFriends: [] };
    }

    const { data: refs } = await sb
      .from("referrals")
      .select("referee_name, created_at")
      .eq("referrer_code", resolvedCode)
      .order("created_at", { ascending: false });

    const friends = (refs || []).map((r) => ({
      name: r.referee_name,
      createdAt: r.created_at,
    }));

    return {
      referralCode: resolvedCode,
      successfulReferrals: friends.length,
      referredFriends: friends,
      vipExpiresAt,
    };
  }

  const local = readLocalDb();
  const stu = local.students.find(
    (s) =>
      (studentId && s.id === studentId) ||
      (phone && s.phone === phone) ||
      (referralCode && s.referralCode === referralCode)
  );
  const resolvedCode = stu?.referralCode || referralCode || "";
  if (!resolvedCode) {
    return { referralCode: "", successfulReferrals: 0, referredFriends: [] };
  }
  const refs = local.referrals.filter(
    (r) => r.referrerCode.toUpperCase() === resolvedCode.toUpperCase()
  );
  return {
    referralCode: resolvedCode,
    successfulReferrals: refs.length,
    referredFriends: refs.map((r) => ({
      name: r.refereeName,
      createdAt: r.createdAt,
    })),
    vipExpiresAt: stu?.vipExpiresAt,
  };
}

export async function dbRecoverStudentByPhone(phone: string): Promise<{
  student: StudentProfile | null;
  attempts: ExamAttempt[];
}> {
  const clean = phone.trim();
  if (!clean) return { student: null, attempts: [] };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: stuRow } = await sb
      .from("students")
      .select("*")
      .eq("phone", clean)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: payRows } = await sb
      .from("payment_requests")
      .select("*")
      .eq("phone", clean)
      .eq("status", "approved")
      .limit(1);

    const approvedPay = payRows?.[0];
    if (!stuRow && !approvedPay) {
      return { student: null, attempts: [] };
    }

    const student: StudentProfile = stuRow
      ? {
          id: stuRow.id,
          name: stuRow.name,
          email: stuRow.email || "",
          phone: stuRow.phone,
          governorate: stuRow.governorate,
          stream: stuRow.stream || "science_bio",
          isPremium: Boolean(stuRow.is_premium || approvedPay),
          referralCode: stuRow.referral_code || undefined,
          referredBy: stuRow.referred_by || undefined,
          successfulReferrals: stuRow.successful_referrals || 0,
          vipExpiresAt: stuRow.vip_expires_at || undefined,
          createdAt: stuRow.created_at,
        }
      : {
          id: approvedPay.student_id,
          name: approvedPay.student_name,
          email: "",
          phone: approvedPay.phone,
          governorate: approvedPay.governorate,
          stream: "science_bio",
          isPremium: true,
          createdAt: approvedPay.created_at,
        };

    const { data: attRows } = await sb
      .from("exam_attempts")
      .select("*")
      .eq("student_id", student.id)
      .order("created_at", { ascending: false })
      .limit(30);

    const attempts: ExamAttempt[] = (attRows || []).map((row) => ({
      id: row.id,
      studentId: row.student_id || undefined,
      studentName: row.student_name,
      governorate: row.governorate,
      stream: row.stream,
      subjectId: row.subject_id,
      score: row.score,
      total: row.total,
      timeTakenSeconds: row.time_taken_seconds,
      questionIds: row.question_ids || [],
      answers: row.answers || {},
      weakestThreeLessonIds: row.weakest_three_lesson_ids || [],
      lessonBreakdown: row.lesson_breakdown || [],
      createdAt: row.created_at,
    }));

    return { student, attempts };
  }

  const local = readLocalDb();
  const stu = local.students.find((s) => s.phone === clean);
  const approvedPay = local.payments.find(
    (p) => p.phone === clean && p.status === "approved"
  );
  if (!stu && !approvedPay) {
    return { student: null, attempts: [] };
  }

  const student: StudentProfile = stu
    ? { ...stu, isPremium: Boolean(stu.isPremium || approvedPay) }
    : {
        id: approvedPay!.studentId,
        name: approvedPay!.studentName,
        email: "",
        phone: approvedPay!.phone,
        governorate: approvedPay!.governorate,
        stream: "science_bio",
        isPremium: true,
        createdAt: approvedPay!.createdAt,
      };

  const attempts = local.attempts.filter((a) => a.studentId === student.id);
  return { student, attempts };
}

export async function dbCheckStudentVip(
  studentId: string,
  phone: string
): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const filters: string[] = [];
    if (studentId) filters.push(`id.eq.${studentId}`);
    if (phone) filters.push(`phone.eq.${phone}`);
    if (filters.length === 0) return false;

    const { data: stuRows } = await sb
      .from("students")
      .select("is_premium")
      .or(filters.join(","));
    if (stuRows?.some((r) => r.is_premium)) return true;

    if (phone) {
      const { data: payRows } = await sb
        .from("payment_requests")
        .select("status")
        .eq("phone", phone)
        .eq("status", "approved")
        .limit(1);
      if (payRows && payRows.length > 0) return true;
    }
    return false;
  }

  const local = readLocalDb();
  const stuVip = local.students.some(
    (s) =>
      s.isPremium &&
      ((studentId && s.id === studentId) || (phone && s.phone === phone))
  );
  if (stuVip) return true;
  return local.payments.some(
    (p) =>
      p.status === "approved" &&
      ((studentId && p.studentId === studentId) || (phone && p.phone === phone))
  );
}

// --- Attempts ---
export async function dbSaveAttempt(attempt: ExamAttempt): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from("exam_attempts").upsert({
      id: attempt.id,
      student_id: attempt.studentId || null,
      student_name: attempt.studentName,
      governorate: attempt.governorate,
      stream: attempt.stream,
      subject_id: attempt.subjectId,
      score: attempt.score,
      total: attempt.total,
      time_taken_seconds: attempt.timeTakenSeconds,
      question_ids: attempt.questionIds || [],
      answers: attempt.answers,
      weakest_three_lesson_ids: attempt.weakestThreeLessonIds,
      lesson_breakdown: attempt.lessonBreakdown,
      created_at: attempt.createdAt,
    });
    return;
  }

  const local = readLocalDb();
  const idx = local.attempts.findIndex((a) => a.id === attempt.id);
  if (idx >= 0) {
    local.attempts[idx] = attempt;
  } else {
    local.attempts.unshift(attempt);
  }
  writeLocalDb(local);
}

export async function dbGetDuelSnapshot(
  attemptId: string
): Promise<DuelSnapshot | null> {
  const clean = attemptId.trim();
  if (!clean) return null;

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: row } = await sb
      .from("exam_attempts")
      .select(
        "id, student_name, governorate, subject_id, score, total, time_taken_seconds, question_ids"
      )
      .eq("id", clean)
      .maybeSingle();

    if (!row) return null;
    return {
      attemptId: row.id,
      challengerName: row.student_name,
      governorate: row.governorate,
      subjectId: row.subject_id,
      score: row.score,
      total: row.total,
      timeTakenSeconds: row.time_taken_seconds,
      questionIds: row.question_ids || [],
    };
  }

  const local = readLocalDb();
  const found = local.attempts.find((a) => a.id === clean);
  if (!found) return null;
  return {
    attemptId: found.id,
    challengerName: found.studentName,
    governorate: found.governorate,
    subjectId: found.subjectId,
    score: found.score,
    total: found.total,
    timeTakenSeconds: found.timeTakenSeconds,
    questionIds: found.questionIds || [],
  };
}

export async function dbGetAllAttempts(): Promise<ExamAttempt[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("exam_attempts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);

    return (data || []).map((row) => ({
      id: row.id,
      studentId: row.student_id || undefined,
      studentName: row.student_name,
      governorate: row.governorate,
      stream: row.stream,
      subjectId: row.subject_id,
      score: row.score,
      total: row.total,
      timeTakenSeconds: row.time_taken_seconds,
      questionIds: row.question_ids || [],
      answers: row.answers || {},
      weakestThreeLessonIds: row.weakest_three_lesson_ids || [],
      lessonBreakdown: row.lesson_breakdown || [],
      createdAt: row.created_at,
    }));
  }

  return readLocalDb().attempts;
}

// --- Payment Requests ---
export async function dbCreatePaymentRequest(
  req: PaymentRequest
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from("payment_requests").insert({
      id: req.id,
      student_id: req.studentId,
      student_name: req.studentName,
      phone: req.phone,
      governorate: req.governorate,
      method: req.method,
      sender_reference: req.senderReference,
      plan_name: req.planName,
      amount_egp: req.amountEgp,
      status: req.status,
      created_at: req.createdAt,
    });
    return;
  }

  const local = readLocalDb();
  local.payments.unshift(req);
  writeLocalDb(local);
}

export async function dbGetPayments(): Promise<PaymentRequest[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("payment_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    return (data || []).map((row) => ({
      id: row.id,
      studentId: row.student_id,
      studentName: row.student_name,
      phone: row.phone,
      governorate: row.governorate,
      method: row.method,
      senderReference: row.sender_reference,
      planName: row.plan_name,
      amountEgp: Number(row.amount_egp),
      status: row.status,
      createdAt: row.created_at,
    }));
  }

  return readLocalDb().payments;
}

export async function dbUpdatePaymentStatus(
  paymentId: string,
  status: "approved" | "rejected"
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: updated } = await sb
      .from("payment_requests")
      .update({ status })
      .eq("id", paymentId)
      .select("student_id, student_name, phone, governorate")
      .maybeSingle();

    if (updated && status === "approved") {
      await sb.from("students").upsert({
        id: updated.student_id,
        name: updated.student_name,
        phone: updated.phone,
        governorate: updated.governorate,
        stream: "science_bio",
        is_premium: true,
      });
    }
    return;
  }

  const local = readLocalDb();
  const target = local.payments.find((p) => p.id === paymentId);
  if (target) {
    target.status = status;
    if (status === "approved") {
      const stu = local.students.find(
        (s) => s.id === target.studentId || s.phone === target.phone
      );
      if (stu) {
        stu.isPremium = true;
      } else {
        local.students.unshift({
          id: target.studentId,
          name: target.studentName,
          email: "",
          phone: target.phone,
          governorate: target.governorate,
          stream: "science_bio",
          isPremium: true,
          createdAt: new Date().toISOString(),
        });
      }
    }
    writeLocalDb(local);
  }
}
