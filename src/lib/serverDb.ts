import fs from "fs";
import path from "path";
import crypto from "crypto";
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
import {
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from "@/lib/phoneUtils";

export interface ServerSettings {
  vodafoneCashNumber: string;
  instapayAddress: string;
  supportWhatsapp: string;
  monthlyPriceEgp: number;
  termPriceEgp: number;
  useBenchmarkCohort: boolean;
}

export const DEFAULT_SERVER_SETTINGS: ServerSettings = {
  vodafoneCashNumber: "01033667940",
  instapayAddress:
    "https://ipn.eg/S/mohamed.mohamed667940/instapay/5BHoCN",
  supportWhatsapp: "01033667940",
  monthlyPriceEgp: 49,
  termPriceEgp: 129,
  useBenchmarkCohort: true,
};

export function sanitizeServerSettings(
  raw?: Partial<ServerSettings> | null
): ServerSettings {
  const merged: ServerSettings = {
    ...DEFAULT_SERVER_SETTINGS,
    ...(raw || {}),
  };
  if (
    !merged.vodafoneCashNumber ||
    merged.vodafoneCashNumber === "01000000000"
  ) {
    merged.vodafoneCashNumber = DEFAULT_SERVER_SETTINGS.vodafoneCashNumber;
  }
  if (
    !merged.instapayAddress ||
    merged.instapayAddress === "meqyas@instapay"
  ) {
    merged.instapayAddress = DEFAULT_SERVER_SETTINGS.instapayAddress;
  }
  if (!merged.supportWhatsapp || merged.supportWhatsapp === "01000000000") {
    merged.supportWhatsapp = DEFAULT_SERVER_SETTINGS.supportWhatsapp;
  }
  if (merged.monthlyPriceEgp === 75) {
    merged.monthlyPriceEgp = DEFAULT_SERVER_SETTINGS.monthlyPriceEgp;
  }
  if (merged.termPriceEgp === 199) {
    merged.termPriceEgp = DEFAULT_SERVER_SETTINGS.termPriceEgp;
  }
  return merged;
}

export interface ServerContestRegistration {
  contestId: string;
  fullName: string;
  phone: string;
  stream: string;
  governorate: string;
  registeredAt: string;
}

export interface ServerPromoCode {
  code: string;
  label: string;
  durationDays: number;
  maxUses: number;
  usedByIds: string[];
  active: boolean;
  createdAt: string;
}

export interface ServerStudentReview {
  id: string;
  studentName: string;
  governorate: string;
  stream: string;
  rating: number;
  comment: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

interface LocalDbShape {
  students: StudentProfile[];
  referrals: ReferralRecord[];
  attempts: ExamAttempt[];
  payments: PaymentRequest[];
  contestRegistrations: ServerContestRegistration[];
  promoCodes: ServerPromoCode[];
  reviews: ServerStudentReview[];
  settings: ServerSettings;
  customQuestions: Question[];
  lessonOverrides: Record<string, Partial<Lesson>>;
}

const DEFAULT_LOCAL_DB: LocalDbShape = {
  students: [],
  referrals: [],
  attempts: [],
  payments: [],
  contestRegistrations: [],
  promoCodes: [],
  reviews: [],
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
const CLOUD_FALLBACK_BUCKET = "meqyas-cloud-db";
const CLOUD_FALLBACK_KEY = "state-v1.json";
let bucketEnsured = false;

const TEST_ACCOUNT_NAMES_RE = /تجريبي|اختبار كيو|^طالب$|^طالب مِقياس$|QA/i;
const TEST_PHONES = new Set(["01000000000", "01000000127"]);

function isTestRecord(name?: string, phone?: string): boolean {
  if (phone && TEST_PHONES.has(normalizeEgyptianPhone(phone))) return true;
  if (name && TEST_ACCOUNT_NAMES_RE.test(name.trim())) return true;
  return false;
}

function normalizeDbShape(parsed?: Partial<LocalDbShape> | null): LocalDbShape {
  return {
    students: (parsed?.students || [])
      .filter((s) => !isTestRecord(s.name, s.phone))
      .map((s) => ({
        ...s,
        phone: normalizeEgyptianPhone(s.phone) || s.phone,
      })),
    referrals: (parsed?.referrals || []).map((r) => ({
      ...r,
      refereePhone: normalizeEgyptianPhone(r.refereePhone) || r.refereePhone,
    })),
    attempts: (parsed?.attempts || []).filter(
      (a) => !isTestRecord(a.studentName)
    ),
    payments: (parsed?.payments || []).map((p) => ({
      ...p,
      phone: normalizeEgyptianPhone(p.phone) || p.phone,
    })),
    contestRegistrations: (parsed?.contestRegistrations || []).map((c) => ({
      ...c,
      phone: normalizeEgyptianPhone(c.phone) || c.phone,
    })),
    promoCodes: parsed?.promoCodes || [],
    reviews: parsed?.reviews || [],
    settings: sanitizeServerSettings(parsed?.settings),
    customQuestions: parsed?.customQuestions || [],
    lessonOverrides: parsed?.lessonOverrides || {},
  };
}

function readLocalDb(): LocalDbShape {
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      return structuredClone(DEFAULT_LOCAL_DB);
    }
    const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
    return normalizeDbShape(JSON.parse(raw) as Partial<LocalDbShape>);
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
    // Ignore read-only serverless fs error
  }
}

async function ensureCloudFallbackBucket(sb: SupabaseClient): Promise<void> {
  if (bucketEnsured) return;
  try {
    await sb.storage.createBucket(CLOUD_FALLBACK_BUCKET, {
      public: false,
    });
  } catch {
    // Already exists
  }
  bucketEnsured = true;
}

/**
 * Automatic cloud backup store in Supabase Storage when Postgres tables return 42501
 * (missing GRANT TO service_role) so production Vercel persistence NEVER drops a single student!
 */
async function readCloudStore(sb: SupabaseClient): Promise<LocalDbShape> {
  try {
    await ensureCloudFallbackBucket(sb);
    const { data: signed } = await sb.storage
      .from(CLOUD_FALLBACK_BUCKET)
      .createSignedUrl(CLOUD_FALLBACK_KEY, 60);

    if (signed?.signedUrl) {
      const sep = signed.signedUrl.includes("?") ? "&" : "?";
      const res = await fetch(`${signed.signedUrl}${sep}cb=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const parsed = (await res.json()) as Partial<LocalDbShape>;
        return normalizeDbShape(parsed);
      }
    }

    const { data } = await sb.storage
      .from(CLOUD_FALLBACK_BUCKET)
      .download(CLOUD_FALLBACK_KEY);
    if (!data) return readLocalDb();
    const text = await data.text();
    return normalizeDbShape(JSON.parse(text) as Partial<LocalDbShape>);
  } catch {
    return readLocalDb();
  }
}

async function writeCloudStore(
  sb: SupabaseClient,
  db: LocalDbShape
): Promise<void> {
  try {
    await ensureCloudFallbackBucket(sb);
    const payload = Buffer.from(JSON.stringify(db), "utf8");
    await sb.storage
      .from(CLOUD_FALLBACK_BUCKET)
      .upload(CLOUD_FALLBACK_KEY, payload, {
        contentType: "application/json",
        cacheControl: "0",
        upsert: true,
      });
  } catch {
    writeLocalDb(db);
  }
}

async function readFallbackDb(sb: SupabaseClient | null): Promise<LocalDbShape> {
  if (sb) return readCloudStore(sb);
  return readLocalDb();
}

async function writeFallbackDb(
  sb: SupabaseClient | null,
  db: LocalDbShape
): Promise<void> {
  if (sb) {
    await writeCloudStore(sb, db);
    return;
  }
  writeLocalDb(db);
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
    const { data, error } = await sb
      .from("platform_config")
      .select("key, value")
      .in("key", ["settings", "customQuestions", "lessonOverrides"]);

    if (!error && data) {
      const map: Record<string, unknown> = {};
      for (const row of data) {
        map[row.key] = row.value;
      }

      return {
        settings: sanitizeServerSettings(
          (map.settings as Partial<ServerSettings>) || {}
        ),
        customQuestions: (map.customQuestions as Question[]) || [],
        lessonOverrides:
          (map.lessonOverrides as Record<string, Partial<Lesson>>) || {},
        storageMode: "supabase",
      };
    }

    const cloud = await readCloudStore(sb);
    return {
      settings: sanitizeServerSettings(cloud.settings),
      customQuestions: cloud.customQuestions,
      lessonOverrides: cloud.lessonOverrides,
      storageMode: "supabase",
    };
  }

  const local = readLocalDb();
  return {
    settings: sanitizeServerSettings(local.settings),
    customQuestions: local.customQuestions,
    lessonOverrides: local.lessonOverrides,
    storageMode: "local",
  };
}

export async function dbSaveSettings(settings: ServerSettings): Promise<void> {
  const cleanSettings = sanitizeServerSettings(settings);
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("platform_config").upsert({
      key: "settings",
      value: cleanSettings,
      updated_at: new Date().toISOString(),
    });
    if (!error) return;
  }
  const db = await readFallbackDb(sb);
  db.settings = cleanSettings;
  await writeFallbackDb(sb, db);
}

export async function dbAddCustomQuestions(
  newQuestions: Question[]
): Promise<number> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error: selErr } = await sb
      .from("platform_config")
      .select("value")
      .eq("key", "customQuestions")
      .maybeSingle();
    if (!selErr) {
      const existing = ((data?.value as Question[]) || []).concat(newQuestions);
      const { error: upErr } = await sb.from("platform_config").upsert({
        key: "customQuestions",
        value: existing,
        updated_at: new Date().toISOString(),
      });
      if (!upErr) return existing.length;
    }
  }
  const db = await readFallbackDb(sb);
  db.customQuestions.push(...newQuestions);
  await writeFallbackDb(sb, db);
  return db.customQuestions.length;
}

export async function dbSaveLessonOverride(
  lessonId: string,
  patch: Partial<Lesson>
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error: selErr } = await sb
      .from("platform_config")
      .select("value")
      .eq("key", "lessonOverrides")
      .maybeSingle();
    if (!selErr) {
      const existing =
        (data?.value as Record<string, Partial<Lesson>>) || {};
      existing[lessonId] = { ...(existing[lessonId] || {}), ...patch };
      const { error: upErr } = await sb.from("platform_config").upsert({
        key: "lessonOverrides",
        value: existing,
        updated_at: new Date().toISOString(),
      });
      if (!upErr) return;
    }
  }
  const db = await readFallbackDb(sb);
  db.lessonOverrides[lessonId] = {
    ...(db.lessonOverrides[lessonId] || {}),
    ...patch,
  };
  await writeFallbackDb(sb, db);
}

function sanitizeFilterToken(raw: string): string {
  return (raw || "").trim().replace(/[^A-Za-z0-9_-]/g, "");
}

function isVipStillActive(
  isPremium?: boolean | null,
  vipExpiresAt?: string | null
): boolean {
  if (!isPremium) return false;
  if (!vipExpiresAt) return true;
  const expMs = new Date(vipExpiresAt).getTime();
  return !Number.isNaN(expMs) && expMs > Date.now();
}

function inferPlanDays(planName?: string | null): number {
  const text = (planName || "").trim();
  if (/٣|3|90/.test(text)) return 90;
  return 30;
}

function computeExtendedVipExpiry(
  currentExpiresAt: string | null | undefined,
  durationDays: number
): string {
  const nowMs = Date.now();
  const currentExpMs = currentExpiresAt
    ? new Date(currentExpiresAt).getTime()
    : 0;
  const baseMs =
    !Number.isNaN(currentExpMs) && currentExpMs > nowMs ? currentExpMs : nowMs;
  return new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
}

interface PgStudentRow {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  governorate: string;
  stream: string;
  is_premium: boolean;
  pin_hash?: string | null;
  active_session_token?: string | null;
  referral_code?: string | null;
  referred_by?: string | null;
  successful_referrals?: number | null;
  vip_expires_at?: string | null;
  trial_used?: boolean | null;
  created_at: string;
}

function mapPgStudentToProfile(row: PgStudentRow): StudentProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email || "",
    phone: normalizeEgyptianPhone(row.phone) || row.phone,
    governorate: row.governorate,
    stream: row.stream === "science_math" ? "science_math" : "science_bio",
    isPremium: isVipStillActive(row.is_premium, row.vip_expires_at),
    pin: row.pin_hash ? "****" : undefined,
    referralCode: row.referral_code || undefined,
    referredBy: row.referred_by || undefined,
    successfulReferrals: row.successful_referrals || 0,
    vipExpiresAt: row.vip_expires_at || undefined,
    trialUsed: Boolean(row.trial_used),
    createdAt: row.created_at,
  };
}

interface PgAttemptRow {
  id: string;
  student_id?: string | null;
  student_name: string;
  governorate: string;
  stream: string;
  subject_id: string;
  score: number;
  total: number;
  time_taken_seconds: number;
  question_ids?: string[] | null;
  answers?: Record<string, number> | null;
  weakest_three_lesson_ids?: string[] | null;
  lesson_breakdown?: ExamAttempt["lessonBreakdown"] | null;
  created_at: string;
}

function mapPgAttemptToExamAttempt(row: PgAttemptRow): ExamAttempt {
  return {
    id: row.id,
    studentId: row.student_id || undefined,
    studentName: row.student_name,
    governorate: row.governorate,
    stream: row.stream === "science_math" ? "science_math" : "science_bio",
    subjectId: row.subject_id as ExamAttempt["subjectId"],
    score: row.score,
    total: row.total,
    timeTakenSeconds: row.time_taken_seconds,
    questionIds: row.question_ids || [],
    answers: row.answers || {},
    weakestThreeLessonIds: row.weakest_three_lesson_ids || [],
    lessonBreakdown: row.lesson_breakdown || [],
    createdAt: row.created_at,
  };
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function verifyPinHash(inputPin: string, storedPin?: string): boolean {
  if (!storedPin || !/^\d{4}$/.test(inputPin)) return false;
  if (storedPin.startsWith("scrypt$")) {
    const parts = storedPin.split("$");
    if (parts.length !== 3) return false;
    const [, salt, storedHex] = parts;
    const derivedHex = crypto.scryptSync(inputPin, salt, 32).toString("hex");
    const a = Buffer.from(derivedHex, "hex");
    const b = Buffer.from(storedHex, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const a = Buffer.from(inputPin);
  const b = Buffer.from(storedPin);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function verifySupabaseGoogleToken(accessToken: string): Promise<{
  ok: boolean;
  email?: string;
  googleId?: string;
  name?: string;
}> {
  const token = (accessToken || "").trim();
  if (!token) return { ok: false };
  const sb = getSupabaseAdmin();
  if (!sb) return { ok: false };
  try {
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data.user?.email) return { ok: false };
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    const fullName =
      (typeof meta.full_name === "string" && meta.full_name) ||
      (typeof meta.name === "string" && meta.name) ||
      data.user.email.split("@")[0];
    return {
      ok: true,
      email: data.user.email.toLowerCase(),
      googleId: data.user.id,
      name: fullName,
    };
  } catch {
    return { ok: false };
  }
}

// --- Students & VIP Check ---
export async function dbUpsertStudent(
  rawStudent: StudentProfile
): Promise<boolean> {
  const cleanPhone =
    normalizeEgyptianPhone(rawStudent.phone) || rawStudent.phone.trim();
  const incomingRawPin =
    rawStudent.pin && /^\d{4}$/.test(rawStudent.pin.trim())
      ? rawStudent.pin.trim()
      : undefined;
  const student: StudentProfile = {
    ...rawStudent,
    phone: cleanPhone,
    // Never trust client-supplied isPremium or raw PIN strings
    isPremium: false,
    pin: undefined,
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const safeId = sanitizeFilterToken(student.id);
    const safePhone = sanitizeFilterToken(cleanPhone);
    const orParts: string[] = [];
    if (safeId) orParts.push(`id.eq.${safeId}`);
    if (safePhone) orParts.push(`phone.eq.${safePhone}`);

    const { data: existingByPhone, error: checkErr } =
      orParts.length > 0
        ? await sb
          .from("students")
          .select(
            "id, is_premium, vip_expires_at, pin_hash, active_session_token, trial_used, referral_code, successful_referrals"
          )
          .or(orParts.join(","))
          .limit(2)
        : { data: null, error: null };

    if (!checkErr) {
      // Strictly trust server DB is_premium & expiration (never client payload!)
      const primary = existingByPhone?.[0];
      const alreadyVip = Boolean(
        existingByPhone?.some((r) =>
          isVipStillActive(r.is_premium, r.vip_expires_at)
        )
      );
      const targetId = primary?.id || student.id;
      const nextPinHash =
        primary?.pin_hash || (incomingRawPin ? hashPin(incomingRawPin) : null);

      const { error: upErr } = await sb.from("students").upsert({
        id: targetId,
        name: student.name,
        email: student.email,
        phone: cleanPhone,
        governorate: student.governorate,
        stream: student.stream,
        is_premium: alreadyVip,
        pin_hash: nextPinHash,
        active_session_token: primary?.active_session_token || null,
        trial_used: Boolean(primary?.trial_used),
        referral_code: primary?.referral_code || student.referralCode || null,
        referred_by: student.referredBy || null,
        successful_referrals: primary?.successful_referrals || 0,
        vip_expires_at: primary?.vip_expires_at || null,
      });

      if (!upErr) return alreadyVip;
    }
  }

  const db = await readFallbackDb(sb);
  const existing = db.students.find(
    (s) =>
      s.id === student.id ||
      (cleanPhone && normalizeEgyptianPhone(s.phone) === cleanPhone)
  );
  const approvedPay = cleanPhone
    ? db.payments.some(
      (p) =>
        normalizeEgyptianPhone(p.phone) === cleanPhone &&
        p.status === "approved"
    )
    : false;
  // Strictly server-authoritative VIP flag (respecting expiration when set)
  const hasExpiredVip = Boolean(
    existing?.vipExpiresAt && !isVipStillActive(true, existing.vipExpiresAt)
  );
  const alreadyVip = Boolean(
    isVipStillActive(existing?.isPremium, existing?.vipExpiresAt) ||
    (!hasExpiredVip && approvedPay)
  );
  if (existing) {
    const nextPin =
      existing.pin || (incomingRawPin ? hashPin(incomingRawPin) : undefined);
    Object.assign(existing, student, {
      id: existing.id,
      phone: cleanPhone || existing.phone,
      isPremium: alreadyVip,
      pin: nextPin,
      activeSessionToken: existing.activeSessionToken,
      referralCode: existing.referralCode || student.referralCode,
      successfulReferrals: existing.successfulReferrals || 0,
      vipExpiresAt: existing.vipExpiresAt,
    });
  } else {
    db.students.unshift({
      ...student,
      phone: cleanPhone,
      isPremium: alreadyVip,
      pin: incomingRawPin ? hashPin(incomingRawPin) : undefined,
      successfulReferrals: 0,
    });
  }
  await writeFallbackDb(sb, db);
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
  const cleanPhone =
    normalizeEgyptianPhone(params.refereeStudent.phone) ||
    params.refereeStudent.phone.trim();
  const referee = { ...params.refereeStudent, phone: cleanPhone };

  if (!code || !referee.phone) return false;
  if (referee.referralCode && referee.referralCode.toUpperCase() === code) {
    return false;
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: referrer, error: refLookupErr } = await sb
      .from("students")
      .select("id, phone, successful_referrals, is_premium")
      .eq("referral_code", code)
      .maybeSingle();

    if (!refLookupErr) {
      if (
        !referrer ||
        normalizeEgyptianPhone(referrer.phone) === cleanPhone ||
        referrer.id === referee.id
      ) {
        return false;
      }

      const { error } = await sb.from("referrals").insert({
        id: `ref-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        referrer_code: code,
        referee_student_id: referee.id,
        referee_name: referee.name,
        referee_phone: cleanPhone,
      });
      if (error) return false;

      const { count } = await sb
        .from("referrals")
        .select("*", { count: "exact", head: true })
        .eq("referrer_code", code);

      const newCount = count ?? (referrer.successful_referrals || 0) + 1;
      await sb
        .from("students")
        .update({ successful_referrals: newCount })
        .eq("id", referrer.id);
      return true;
    }
  }

  const db = await readFallbackDb(sb);
  const referrer = db.students.find(
    (s) => s.referralCode?.toUpperCase() === code
  );
  if (
    !referrer ||
    normalizeEgyptianPhone(referrer.phone) === cleanPhone ||
    referrer.id === referee.id
  ) {
    return false;
  }

  const alreadyCredited = db.referrals.some(
    (r) =>
      r.referrerCode.toUpperCase() === code &&
      normalizeEgyptianPhone(r.refereePhone) === cleanPhone
  );
  if (alreadyCredited) return false;

  db.referrals.unshift({
    id: `ref-${Date.now()}`,
    referrerCode: code,
    refereeStudentId: referee.id,
    refereeName: referee.name,
    refereePhone: cleanPhone,
    createdAt: new Date().toISOString(),
  });

  const newCount = db.referrals.filter(
    (r) => r.referrerCode.toUpperCase() === code
  ).length;
  referrer.successfulReferrals = newCount;
  await writeFallbackDb(sb, db);
  return true;
}

export async function dbGetStudentReferralStats(
  studentId: string,
  rawPhone: string,
  referralCode: string
): Promise<StudentReferralStats> {
  const phone = normalizeEgyptianPhone(rawPhone) || rawPhone.trim();
  const sb = getSupabaseAdmin();
  if (sb) {
    const filters: string[] = [];
    const safeId = sanitizeFilterToken(studentId);
    const safePhone = sanitizeFilterToken(phone);
    const safeRef = sanitizeFilterToken(referralCode);
    if (safeId) filters.push(`id.eq.${safeId}`);
    if (safePhone) filters.push(`phone.eq.${safePhone}`);
    if (safeRef) filters.push(`referral_code.eq.${safeRef}`);

    let resolvedCode = referralCode;
    let vipExpiresAt: string | undefined;
    let pgOk = true;

    if (filters.length > 0) {
      const { data: stu, error } = await sb
        .from("students")
        .select("referral_code, vip_expires_at")
        .or(filters.join(","))
        .limit(1)
        .maybeSingle();
      if (error) {
        pgOk = false;
      } else {
        if (stu?.referral_code) resolvedCode = stu.referral_code;
        if (stu?.vip_expires_at) vipExpiresAt = stu.vip_expires_at;
      }
    }

    if (pgOk) {
      if (!resolvedCode) {
        return {
          referralCode: "",
          successfulReferrals: 0,
          referredFriends: [],
          vipExpiresAt,
        };
      }

      const { data: refs, error: refErr } = await sb
        .from("referrals")
        .select("referee_name, created_at")
        .eq("referrer_code", resolvedCode)
        .order("created_at", { ascending: false });

      if (!refErr) {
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
    }
  }

  const db = await readFallbackDb(sb);
  const stu = db.students.find(
    (s) =>
      (studentId && s.id === studentId) ||
      (phone && normalizeEgyptianPhone(s.phone) === phone) ||
      (referralCode && s.referralCode === referralCode)
  );
  const resolvedCode = stu?.referralCode || referralCode || "";
  if (!resolvedCode) {
    return {
      referralCode: "",
      successfulReferrals: 0,
      referredFriends: [],
      vipExpiresAt: stu?.vipExpiresAt,
    };
  }
  const refs = db.referrals.filter(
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

export async function dbRecoverStudentByPhone(
  rawPhone: string,
  pin?: string
): Promise<{
  student: StudentProfile | null;
  attempts: ExamAttempt[];
  requiresPin?: boolean;
  error?: string;
}> {
  const clean = normalizeEgyptianPhone(rawPhone) || rawPhone.trim();
  const cleanPin = pin?.trim() || "";
  if (!clean || !isValidEgyptianMobile(clean)) {
    return { student: null, attempts: [] };
  }
  // STRICT SECURITY RULE: Nobody can ever enter or recover an account with just a phone number!
  if (!/^\d{4}$/.test(cleanPin)) {
    return {
      student: null,
      attempts: [],
      requiresPin: true,
      error:
        "لحماية حسابك، ممنوع الدخول برقم الموبايل فقط — اكتب الكود السري (٤ أرقام) أو سجّل بحساب جوجل.",
    };
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: stuRow, error: stuErr } = await sb
      .from("students")
      .select("*")
      .eq("phone", clean)
      .limit(1)
      .maybeSingle();

    if (!stuErr && stuRow) {
      const pgStu = stuRow as PgStudentRow;
      if (!pgStu.pin_hash) {
        return {
          student: null,
          attempts: [],
          requiresPin: true,
          error:
            "الحساب ده ملوش كود سري — لحماية حسابك ممنوع الدخول برقم الموبايل فقط. سجّل دخول بحساب جوجل أو تواصل مع الدعم 01033667940.",
        };
      }
      if (!verifyPinHash(cleanPin, pgStu.pin_hash)) {
        return {
          student: null,
          attempts: [],
          requiresPin: true,
          error: "الكود السري غير صحيح.",
        };
      }
      if (!pgStu.pin_hash.startsWith("scrypt$")) {
        await sb
          .from("students")
          .update({ pin_hash: hashPin(cleanPin) })
          .eq("id", pgStu.id);
      }
      const attempts = await fetchPgAttemptsForStudent(
        sb,
        pgStu.id,
        pgStu.name,
        pgStu.governorate
      );
      return {
        student: mapPgStudentToProfile(pgStu),
        attempts,
      };
    }
  }

  const db = await readFallbackDb(sb);
  const stu = db.students.find(
    (s) => normalizeEgyptianPhone(s.phone) === clean
  );
  const approvedPay = db.payments.find(
    (p) =>
      normalizeEgyptianPhone(p.phone) === clean && p.status === "approved"
  );
  if (!stu) {
    return { student: null, attempts: [] };
  }

  if (!stu.pin) {
    return {
      student: null,
      attempts: [],
      requiresPin: true,
      error:
        "الحساب ده ملوش كود سري — لحماية حسابك ممنوع الدخول برقم الموبايل فقط. سجّل دخول بحساب جوجل أو تواصل مع الدعم 01033667940.",
    };
  }

  if (!verifyPinHash(cleanPin, stu.pin)) {
    return {
      student: null,
      attempts: [],
      requiresPin: true,
      error: "الكود السري غير صحيح.",
    };
  }

  if (!stu.pin.startsWith("scrypt$")) {
    stu.pin = hashPin(cleanPin);
    await writeFallbackDb(sb, db);
  }

  const { pin: _hidden, ...safeStu } = stu;
  void _hidden;
  const hasExpiredVip = Boolean(
    stu.vipExpiresAt && !isVipStillActive(true, stu.vipExpiresAt)
  );
  const student: StudentProfile = {
    ...safeStu,
    phone: clean,
    pin: "****",
    isPremium: Boolean(
      isVipStillActive(stu.isPremium, stu.vipExpiresAt) ||
      (!hasExpiredVip && approvedPay)
    ),
  };

  const attempts = db.attempts.filter(
    (a) =>
      a.studentId === student.id ||
      (a.studentName === student.name && a.governorate === student.governorate)
  );
  return { student, attempts };
}

async function fetchPgAttemptsForStudent(
  sb: SupabaseClient,
  studentId: string,
  studentName: string,
  governorate: string
): Promise<ExamAttempt[]> {
  const safeId = sanitizeFilterToken(studentId);
  const { data, error } = safeId
    ? await sb
      .from("exam_attempts")
      .select("*")
      .eq("student_id", safeId)
      .order("created_at", { ascending: false })
      .limit(100)
    : { data: null, error: null };

  if (!error && data && data.length > 0) {
    return data.map((row) => mapPgAttemptToExamAttempt(row as PgAttemptRow));
  }

  const { data: byName } = await sb
    .from("exam_attempts")
    .select("*")
    .eq("student_name", studentName)
    .eq("governorate", governorate)
    .order("created_at", { ascending: false })
    .limit(100);

  return (byName || []).map((row) =>
    mapPgAttemptToExamAttempt(row as PgAttemptRow)
  );
}

export async function dbCheckStudentVip(
  studentId: string,
  rawPhone: string,
  clientSessionToken?: string
): Promise<{ isPremium: boolean; sessionKicked: boolean; trialUsed?: boolean }> {
  const phone = normalizeEgyptianPhone(rawPhone) || rawPhone.trim();
  const safeId = sanitizeFilterToken(studentId);
  const safePhone = sanitizeFilterToken(phone);
  const sb = getSupabaseAdmin();

  if (sb && (safeId || safePhone)) {
    const filters: string[] = [];
    if (safeId) filters.push(`id.eq.${safeId}`);
    if (safePhone) filters.push(`phone.eq.${safePhone}`);

    const { data: stuRows, error: stuErr } = await sb
      .from("students")
      .select("is_premium, vip_expires_at, active_session_token, trial_used")
      .or(filters.join(","));

    if (!stuErr && stuRows && stuRows.length > 0) {
      const trialUsed = stuRows.some((r) => Boolean(r.trial_used));
      const sessionKicked = Boolean(
        clientSessionToken &&
        stuRows.some(
          (r) =>
            r.active_session_token &&
            r.active_session_token !== clientSessionToken
        )
      );

      if (stuRows.some((r) => isVipStillActive(r.is_premium, r.vip_expires_at))) {
        return { isPremium: !sessionKicked, sessionKicked, trialUsed };
      }

      const hasExpiredVip = stuRows.some(
        (r) => r.vip_expires_at && !isVipStillActive(true, r.vip_expires_at)
      );
      if (!hasExpiredVip && phone) {
        const { data: payRows } = await sb
          .from("payment_requests")
          .select("status")
          .eq("phone", phone)
          .eq("status", "approved")
          .limit(1);
        if (payRows && payRows.length > 0) {
          return { isPremium: !sessionKicked, sessionKicked, trialUsed };
        }
      }
      return { isPremium: false, sessionKicked, trialUsed };
    }
  }

  let sessionKicked = false;
  const fallbackDb = await readFallbackDb(sb);
  const trackedStu = fallbackDb.students.find(
    (s) =>
      (studentId && s.id === studentId) ||
      (phone && normalizeEgyptianPhone(s.phone) === phone)
  );
  const trialUsed = Boolean(trackedStu?.trialUsed);
  if (
    trackedStu?.activeSessionToken &&
    clientSessionToken &&
    trackedStu.activeSessionToken !== clientSessionToken
  ) {
    sessionKicked = true;
  }

  const stuVip = fallbackDb.students.some(
    (s) =>
      isVipStillActive(s.isPremium, s.vipExpiresAt) &&
      ((studentId && s.id === studentId) ||
        (phone && normalizeEgyptianPhone(s.phone) === phone))
  );
  if (stuVip) return { isPremium: !sessionKicked, sessionKicked, trialUsed };

  const hasExpiredFallbackVip = Boolean(
    trackedStu?.vipExpiresAt &&
    !isVipStillActive(true, trackedStu.vipExpiresAt)
  );
  if (hasExpiredFallbackVip) {
    return { isPremium: false, sessionKicked, trialUsed };
  }

  const payVip = fallbackDb.payments.some(
    (p) =>
      p.status === "approved" &&
      ((studentId && p.studentId === studentId) ||
        (phone && normalizeEgyptianPhone(p.phone) === phone))
  );
  return { isPremium: payVip && !sessionKicked, sessionKicked, trialUsed };
}

// --- Attempts ---
export async function dbSaveAttempt(attempt: ExamAttempt): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("exam_attempts").upsert({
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
    if (!error) return;
  }

  const db = await readFallbackDb(sb);
  const idx = db.attempts.findIndex((a) => a.id === attempt.id);
  if (idx >= 0) {
    db.attempts[idx] = attempt;
  } else {
    db.attempts.unshift(attempt);
  }
  await writeFallbackDb(sb, db);
}

export async function dbGetFullAttemptById(
  attemptId: string
): Promise<ExamAttempt | null> {
  const clean = attemptId.trim();
  if (!clean) return null;

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: row, error } = await sb
      .from("exam_attempts")
      .select("*")
      .eq("id", clean)
      .maybeSingle();

    if (!error) {
      if (!row) return null;
      return mapPgAttemptToExamAttempt(row as PgAttemptRow);
    }
  }

  const db = await readFallbackDb(sb);
  return db.attempts.find((a) => a.id === clean) || null;
}

export async function dbGetDuelSnapshot(
  attemptId: string
): Promise<DuelSnapshot | null> {
  const found = await dbGetFullAttemptById(attemptId);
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
    const { data, error } = await sb
      .from("exam_attempts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (!error && data) {
      return data
        .filter((row) => !isTestRecord(row.student_name))
        .map((row) => mapPgAttemptToExamAttempt(row as PgAttemptRow));
    }
  }

  const db = await readFallbackDb(sb);
  return db.attempts;
}

// --- Payment Requests ---
export async function dbCreatePaymentRequest(
  rawReq: PaymentRequest
): Promise<void> {
  const cleanPhone =
    normalizeEgyptianPhone(rawReq.phone) || rawReq.phone.trim();
  const req: PaymentRequest = { ...rawReq, phone: cleanPhone };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("payment_requests").insert({
      id: req.id,
      student_id: req.studentId,
      student_name: req.studentName,
      phone: cleanPhone,
      governorate: req.governorate,
      method: req.method,
      sender_reference: req.senderReference,
      plan_name: req.planName,
      amount_egp: req.amountEgp,
      status: req.status,
      created_at: req.createdAt,
    });
    if (!error) return;
  }

  const db = await readFallbackDb(sb);
  db.payments.unshift(req);
  await writeFallbackDb(sb, db);
}

export async function dbGetPayments(): Promise<PaymentRequest[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("payment_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (!error && data) {
      return data
        .filter((row) => !isTestRecord(row.student_name))
        .map((row) => ({
          id: row.id,
          studentId: row.student_id,
          studentName: row.student_name,
          phone: normalizeEgyptianPhone(row.phone) || row.phone,
          governorate: row.governorate,
          method: row.method,
          senderReference: row.sender_reference,
          planName: row.plan_name,
          amountEgp: Number(row.amount_egp),
          status: row.status,
          createdAt: row.created_at,
        }));
    }
  }

  const db = await readFallbackDb(sb);
  return db.payments;
}

export async function dbUpdatePaymentStatus(
  paymentId: string,
  status: "approved" | "rejected"
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: updated, error } = await sb
      .from("payment_requests")
      .update({ status })
      .eq("id", paymentId)
      .select("student_id, student_name, phone, governorate, plan_name")
      .maybeSingle();

    if (!error) {
      if (updated && status === "approved") {
        const cleanPhone =
          normalizeEgyptianPhone(updated.phone) || updated.phone;
        const safeId = sanitizeFilterToken(updated.student_id);
        const safePhone = sanitizeFilterToken(cleanPhone);
        const orFilters: string[] = [];
        if (safeId) orFilters.push(`id.eq.${safeId}`);
        if (safePhone) orFilters.push(`phone.eq.${safePhone}`);

        const { data: existingStu } =
          orFilters.length > 0
            ? await sb
              .from("students")
              .select(
                "id, stream, email, vip_expires_at, pin_hash, active_session_token, trial_used, referral_code"
              )
              .or(orFilters.join(","))
              .limit(1)
              .maybeSingle()
            : { data: null };

        const durationDays = inferPlanDays(updated.plan_name);
        const nextExpiry = computeExtendedVipExpiry(
          existingStu?.vip_expires_at,
          durationDays
        );

        await sb.from("students").upsert({
          id: existingStu?.id || updated.student_id,
          name: updated.student_name,
          email: existingStu?.email || null,
          phone: cleanPhone,
          governorate: updated.governorate,
          stream: existingStu?.stream || "science_bio",
          is_premium: true,
          vip_expires_at: nextExpiry,
          pin_hash: existingStu?.pin_hash || null,
          active_session_token: existingStu?.active_session_token || null,
          trial_used: Boolean(existingStu?.trial_used),
          referral_code: existingStu?.referral_code || null,
        });
      }
      return;
    }
  }

  const db = await readFallbackDb(sb);
  const target = db.payments.find((p) => p.id === paymentId);
  if (target) {
    target.status = status;
    const cleanPhone = normalizeEgyptianPhone(target.phone) || target.phone;
    if (status === "approved") {
      const durationDays = inferPlanDays(target.planName);
      const stu = db.students.find(
        (s) =>
          s.id === target.studentId ||
          normalizeEgyptianPhone(s.phone) === cleanPhone
      );
      if (stu) {
        stu.isPremium = true;
        stu.vipExpiresAt = computeExtendedVipExpiry(
          stu.vipExpiresAt,
          durationDays
        );
      } else {
        db.students.unshift({
          id: target.studentId,
          name: target.studentName,
          email: "",
          phone: cleanPhone,
          governorate: target.governorate,
          stream: "science_bio",
          isPremium: true,
          vipExpiresAt: computeExtendedVipExpiry(null, durationDays),
          createdAt: new Date().toISOString(),
        });
      }
    }
    await writeFallbackDb(sb, db);
  }
}

// --- Server-Side Contest Deduplication ---
export async function dbGetContestRegistrations(): Promise<
  ServerContestRegistration[]
> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("contest_registrations")
      .select("*")
      .order("registered_at", { ascending: false })
      .limit(2000);
    if (!error && data) {
      return data.map((row) => ({
        contestId: row.contest_id,
        fullName: row.full_name,
        phone: normalizeEgyptianPhone(row.phone) || row.phone,
        stream: row.stream,
        governorate: row.governorate,
        registeredAt: row.registered_at,
      }));
    }
  }
  const db = await readFallbackDb(sb);
  return db.contestRegistrations || [];
}

export async function dbRegisterContest(
  reg: ServerContestRegistration
): Promise<{
  ok: boolean;
  duplicate?: boolean;
  existing?: ServerContestRegistration;
}> {
  const cleanPhone = normalizeEgyptianPhone(reg.phone);
  if (!cleanPhone || !isValidEgyptianMobile(cleanPhone)) {
    return { ok: false };
  }
  const record: ServerContestRegistration = {
    ...reg,
    phone: cleanPhone,
  };
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("contest_registrations").insert({
      id: `creg-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
      contest_id: record.contestId,
      full_name: record.fullName,
      phone: cleanPhone,
      stream: record.stream || "science_bio",
      governorate: record.governorate,
      registered_at: record.registeredAt || new Date().toISOString(),
    });
    if (!error) {
      return { ok: true, existing: record };
    }
    if (error.code === "23505") {
      const { data: dupRow } = await sb
        .from("contest_registrations")
        .select("*")
        .eq("contest_id", record.contestId)
        .eq("phone", cleanPhone)
        .maybeSingle();
      return {
        ok: false,
        duplicate: true,
        existing: dupRow
          ? {
            contestId: dupRow.contest_id,
            fullName: dupRow.full_name,
            phone: dupRow.phone,
            stream: dupRow.stream,
            governorate: dupRow.governorate,
            registeredAt: dupRow.registered_at,
          }
          : record,
      };
    }
  }

  const db = await readFallbackDb(sb);
  const existing = db.contestRegistrations.find(
    (r) =>
      r.contestId === reg.contestId &&
      normalizeEgyptianPhone(r.phone) === cleanPhone
  );
  if (existing) {
    return { ok: false, duplicate: true, existing };
  }
  db.contestRegistrations.unshift(record);
  await writeFallbackDb(sb, db);
  return { ok: true, existing: record };
}

// --- Secure Account Auth (Phone + 4-Digit PIN + Single Active Device Session) ---
function createSessionToken(): string {
  return `sess-${crypto.randomBytes(16).toString("hex")}`;
}

export async function dbAuthLogin(params: {
  phone: string;
  pin: string;
}): Promise<{
  ok: boolean;
  error?: string;
  needsPinSetup?: boolean;
  student?: StudentProfile;
  attempts?: ExamAttempt[];
  sessionToken?: string;
}> {
  const cleanPhone = normalizeEgyptianPhone(params.phone);
  const cleanPin = (params.pin || "").trim();
  if (!cleanPhone || !isValidEgyptianMobile(cleanPhone)) {
    return {
      ok: false,
      error: "اكتب رقم موبايل مصري حقيقي وصحيح (١١ رقم يبدأ بـ 01).",
    };
  }
  if (!/^\d{4}$/.test(cleanPin)) {
    return { ok: false, error: "اكتب الكود السري المكون من ٤ أرقام." };
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: pgRow, error: pgErr } = await sb
      .from("students")
      .select("*")
      .eq("phone", cleanPhone)
      .limit(1)
      .maybeSingle();

    if (!pgErr && pgRow) {
      const pgStu = pgRow as PgStudentRow;
      if (!pgStu.pin_hash) {
        return {
          ok: false,
          error:
            "الحساب ده ملوش كود سري — لحماية حسابك ممنوع الدخول برقم الموبايل فقط. سجّل بحساب جوجل أو تواصل مع الدعم 01033667940.",
        };
      }
      if (!verifyPinHash(cleanPin, pgStu.pin_hash)) {
        return { ok: false, error: "الكود السري غير صحيح — جرّب تاني." };
      }

      const sessionToken = createSessionToken();
      const nextPinHash = pgStu.pin_hash.startsWith("scrypt$")
        ? pgStu.pin_hash
        : hashPin(cleanPin);

      let nextIsPremium = isVipStillActive(pgStu.is_premium, pgStu.vip_expires_at);
      const hasExpiredVip = Boolean(
        pgStu.vip_expires_at && !isVipStillActive(true, pgStu.vip_expires_at)
      );
      if (!nextIsPremium && !hasExpiredVip) {
        const { data: payRows } = await sb
          .from("payment_requests")
          .select("status")
          .eq("phone", cleanPhone)
          .eq("status", "approved")
          .limit(1);
        if (payRows && payRows.length > 0) nextIsPremium = true;
      }

      const { error: updErr } = await sb
        .from("students")
        .update({
          pin_hash: nextPinHash,
          is_premium: nextIsPremium,
          active_session_token: sessionToken,
        })
        .eq("id", pgStu.id);

      if (!updErr) {
        const attempts = await fetchPgAttemptsForStudent(
          sb,
          pgStu.id,
          pgStu.name,
          pgStu.governorate
        );
        return {
          ok: true,
          student: mapPgStudentToProfile({
            ...pgStu,
            pin_hash: nextPinHash,
            is_premium: nextIsPremium,
          }),
          attempts,
          sessionToken,
        };
      }
    }
  }

  const db = await readFallbackDb(sb);
  const stu = db.students.find(
    (s) => normalizeEgyptianPhone(s.phone) === cleanPhone
  );
  const approvedPay = db.payments.find(
    (p) =>
      normalizeEgyptianPhone(p.phone) === cleanPhone && p.status === "approved"
  );

  if (!stu) {
    return {
      ok: false,
      error: "ملقيناش حساب مسجل بالرقم ده — اختار «إنشاء حساب جديد» أو سجّل بحساب جوجل.",
    };
  }

  // STRICT SECURITY RULE: Never allow login or auto-PIN binding on a PIN-less account!
  if (!stu.pin) {
    return {
      ok: false,
      error:
        "الحساب ده ملوش كود سري — لحماية حسابك ممنوع الدخول برقم الموبايل فقط. سجّل بحساب جوجل أو تواصل مع الدعم 01033667940.",
    };
  }

  if (!verifyPinHash(cleanPin, stu.pin)) {
    return { ok: false, error: "الكود السري غير صحيح — جرّب تاني." };
  }

  const sessionToken = createSessionToken();
  if (!stu.pin.startsWith("scrypt$")) {
    stu.pin = hashPin(cleanPin);
  }
  const hasExpiredVip = Boolean(
    stu.vipExpiresAt && !isVipStillActive(true, stu.vipExpiresAt)
  );
  stu.isPremium = Boolean(
    isVipStillActive(stu.isPremium, stu.vipExpiresAt) ||
    (!hasExpiredVip && approvedPay)
  );
  stu.activeSessionToken = sessionToken;
  await writeFallbackDb(sb, db);

  const attempts = db.attempts.filter(
    (a) =>
      a.studentId === stu.id ||
      (a.studentName === stu.name && a.governorate === stu.governorate)
  );
  const { pin: _hiddenPin, ...safeStudent } = stu;
  void _hiddenPin;
  return {
    ok: true,
    student: { ...safeStudent, pin: "****" },
    attempts,
    sessionToken,
  };
}

export async function dbAuthRegister(params: {
  name: string;
  phone: string;
  pin: string;
  governorate: string;
  stream: "science_bio" | "science_math";
}): Promise<{
  ok: boolean;
  error?: string;
  student?: StudentProfile;
  sessionToken?: string;
}> {
  const cleanName = params.name.trim();
  const cleanPhone = normalizeEgyptianPhone(params.phone);
  const cleanPin = (params.pin || "").trim();

  if (cleanName.length < 2) {
    return { ok: false, error: "اكتب اسمك (حرفين على الأقل)." };
  }
  if (!cleanPhone || !isValidEgyptianMobile(cleanPhone)) {
    return {
      ok: false,
      error: "اكتب رقم موبايل مصري حقيقي وصحيح (١١ رقم يبدأ بـ 01).",
    };
  }
  if (!/^\d{4}$/.test(cleanPin)) {
    return { ok: false, error: "اختار كود سري من ٤ أرقام لحماية حسابك." };
  }

  const sb = getSupabaseAdmin();
  const sessionToken = createSessionToken();
  const hashedPin = hashPin(cleanPin);
  const nowIso = new Date().toISOString();

  if (sb) {
    const { data: existingPg, error: pgCheckErr } = await sb
      .from("students")
      .select("id, pin_hash")
      .eq("phone", cleanPhone)
      .limit(1)
      .maybeSingle();

    if (!pgCheckErr) {
      if (existingPg) {
        return {
          ok: false,
          error: existingPg.pin_hash
            ? "الرقم ده مسجّل بالفعل بكود سري — ادخل من تبويب «تسجيل الدخول»."
            : "الرقم ده مرتبط بحساب موجود بالفعل — لحماية حسابك سجّل بحساب جوجل أو تواصل مع الدعم 01033667940.",
        };
      }

      const { data: payRows } = await sb
        .from("payment_requests")
        .select("status")
        .eq("phone", cleanPhone)
        .eq("status", "approved")
        .limit(1);
      const approvedPay = Boolean(payRows && payRows.length > 0);
      const newId = `stu-${Date.now()}`;

      const { error: insErr } = await sb.from("students").insert({
        id: newId,
        name: cleanName,
        email: `${newId}@meqyas.local`,
        phone: cleanPhone,
        governorate: params.governorate,
        stream: params.stream,
        is_premium: approvedPay,
        pin_hash: hashedPin,
        active_session_token: sessionToken,
        created_at: nowIso,
      });

      if (!insErr) {
        return {
          ok: true,
          student: {
            id: newId,
            name: cleanName,
            email: `${newId}@meqyas.local`,
            phone: cleanPhone,
            governorate: params.governorate,
            stream: params.stream,
            isPremium: approvedPay,
            pin: "****",
            createdAt: nowIso,
          },
          sessionToken,
        };
      }
    }
  }

  const db = await readFallbackDb(sb);
  const existing = db.students.find(
    (s) => normalizeEgyptianPhone(s.phone) === cleanPhone
  );
  if (existing) {
    return {
      ok: false,
      error: existing.pin
        ? "الرقم ده مسجّل بالفعل بكود سري — ادخل من تبويب «تسجيل الدخول»."
        : "الرقم ده مرتبط بحساب موجود بالفعل — لحماية حسابك سجّل بحساب جوجل أو تواصل مع الدعم 01033667940.",
    };
  }

  const approvedPay = db.payments.some(
    (p) =>
      normalizeEgyptianPhone(p.phone) === cleanPhone && p.status === "approved"
  );

  const newStu: StudentProfile = {
    id: `stu-${Date.now()}`,
    name: cleanName,
    email: `stu-${Date.now()}@meqyas.local`,
    phone: cleanPhone,
    governorate: params.governorate,
    stream: params.stream,
    isPremium: approvedPay,
    pin: hashedPin,
    activeSessionToken: sessionToken,
    createdAt: nowIso,
  };
  db.students.unshift(newStu);
  await writeFallbackDb(sb, db);

  return {
    ok: true,
    student: { ...newStu, pin: "****" },
    sessionToken,
  };
}

export async function dbAuthGoogle(params: {
  email: string;
  name: string;
  googleId: string;
  governorate?: string;
  stream?: "science_bio" | "science_math";
}): Promise<{
  ok: boolean;
  error?: string;
  student?: StudentProfile;
  attempts?: ExamAttempt[];
  sessionToken?: string;
}> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { ok: false, error: "بريد جوجل غير صالح." };
  }
  const cleanName = params.name.trim() || cleanEmail.split("@")[0];
  const sb = getSupabaseAdmin();
  const sessionToken = createSessionToken();

  if (sb) {
    const { data: pgRow, error: pgErr } = await sb
      .from("students")
      .select("*")
      .ilike("email", cleanEmail)
      .limit(1)
      .maybeSingle();

    if (!pgErr) {
      if (pgRow) {
        const pgStu = pgRow as PgStudentRow;
        const nextName = pgStu.name || cleanName;
        let nextIsPremium = isVipStillActive(
          pgStu.is_premium,
          pgStu.vip_expires_at
        );
        const hasExpiredVip = Boolean(
          pgStu.vip_expires_at && !isVipStillActive(true, pgStu.vip_expires_at)
        );
        const cleanPhone = normalizeEgyptianPhone(pgStu.phone);
        if (!nextIsPremium && !hasExpiredVip && cleanPhone) {
          const { data: payRows } = await sb
            .from("payment_requests")
            .select("status")
            .eq("phone", cleanPhone)
            .eq("status", "approved")
            .limit(1);
          if (payRows && payRows.length > 0) nextIsPremium = true;
        }

        const { error: updErr } = await sb
          .from("students")
          .update({
            name: nextName,
            is_premium: nextIsPremium,
            active_session_token: sessionToken,
          })
          .eq("id", pgStu.id);

        if (!updErr) {
          const attempts = await fetchPgAttemptsForStudent(
            sb,
            pgStu.id,
            nextName,
            pgStu.governorate
          );
          return {
            ok: true,
            student: mapPgStudentToProfile({
              ...pgStu,
              name: nextName,
              is_premium: nextIsPremium,
            }),
            attempts,
            sessionToken,
          };
        }
      } else {
        const newId = `gstu-${params.googleId.slice(0, 12) || Date.now()}`;
        const nowIso = new Date().toISOString();
        const gov = params.governorate || "القاهرة";
        const stream = params.stream || "science_bio";
        const { error: insErr } = await sb.from("students").insert({
          id: newId,
          name: cleanName,
          email: cleanEmail,
          phone: "",
          governorate: gov,
          stream,
          is_premium: false,
          active_session_token: sessionToken,
          created_at: nowIso,
        });
        if (!insErr) {
          return {
            ok: true,
            student: {
              id: newId,
              name: cleanName,
              email: cleanEmail,
              phone: "",
              governorate: gov,
              stream,
              isPremium: false,
              createdAt: nowIso,
            },
            attempts: [],
            sessionToken,
          };
        }
      }
    }
  }

  const db = await readFallbackDb(sb);
  const existing = db.students.find(
    (s) => s.email && s.email.trim().toLowerCase() === cleanEmail
  );

  if (existing) {
    existing.name = existing.name || cleanName;
    existing.activeSessionToken = sessionToken;
    const approvedPay = existing.phone
      ? db.payments.some(
        (p) =>
          normalizeEgyptianPhone(p.phone) ===
          normalizeEgyptianPhone(existing.phone) &&
          p.status === "approved"
      )
      : false;
    const hasExpiredVip = Boolean(
      existing.vipExpiresAt && !isVipStillActive(true, existing.vipExpiresAt)
    );
    existing.isPremium = Boolean(
      isVipStillActive(existing.isPremium, existing.vipExpiresAt) ||
      (!hasExpiredVip && approvedPay)
    );
    await writeFallbackDb(sb, db);

    const attempts = db.attempts.filter((a) => a.studentId === existing.id);
    const { pin: _p, ...safe } = existing;
    void _p;
    return {
      ok: true,
      student: { ...safe, pin: existing.pin ? "****" : undefined },
      attempts,
      sessionToken,
    };
  }

  const newStu: StudentProfile = {
    id: `gstu-${params.googleId.slice(0, 12) || Date.now()}`,
    name: cleanName,
    email: cleanEmail,
    phone: "",
    governorate: params.governorate || "القاهرة",
    stream: params.stream || "science_bio",
    isPremium: false,
    activeSessionToken: sessionToken,
    createdAt: new Date().toISOString(),
  };
  db.students.unshift(newStu);
  await writeFallbackDb(sb, db);

  return {
    ok: true,
    student: newStu,
    attempts: [],
    sessionToken,
  };
}

// --- Beta VIP Promo Codes ---
export async function dbGetPromoCodes(): Promise<ServerPromoCode[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("promo_codes")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) {
      return data.map((row) => ({
        code: row.code,
        label: row.label,
        durationDays: Number(row.duration_days),
        maxUses: Number(row.max_uses),
        usedByIds: Array.isArray(row.used_by_ids) ? row.used_by_ids : [],
        active: Boolean(row.active),
        createdAt: row.created_at,
      }));
    }
  }
  const db = await readFallbackDb(sb);
  return db.promoCodes || [];
}

export async function dbCreatePromoCode(params: {
  code: string;
  label: string;
  durationDays: number;
  maxUses: number;
}): Promise<{ ok: boolean; error?: string; promo?: ServerPromoCode }> {
  const cleanCode = params.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (cleanCode.length < 4) {
    return { ok: false, error: "الكود لازم يكون ٤ حروف/أرقام على الأقل." };
  }
  const promo: ServerPromoCode = {
    code: cleanCode,
    label: params.label.trim() || "دعوة Beta VIP",
    durationDays: Math.max(1, Math.min(365, Number(params.durationDays) || 30)),
    maxUses: Math.max(1, Math.min(5000, Number(params.maxUses) || 50)),
    usedByIds: [],
    active: true,
    createdAt: new Date().toISOString(),
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("promo_codes").insert({
      code: promo.code,
      label: promo.label,
      duration_days: promo.durationDays,
      max_uses: promo.maxUses,
      used_by_ids: [],
      active: true,
      created_at: promo.createdAt,
    });
    if (!error) return { ok: true, promo };
    if (error.code === "23505") {
      return { ok: false, error: "الكود ده موجود بالفعل." };
    }
  }

  const db = await readFallbackDb(sb);
  if (db.promoCodes.some((p) => p.code === cleanCode)) {
    return { ok: false, error: "الكود ده موجود بالفعل." };
  }
  db.promoCodes.unshift(promo);
  await writeFallbackDb(sb, db);
  return { ok: true, promo };
}

export async function dbTogglePromoCode(code: string, active: boolean): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb
      .from("promo_codes")
      .update({ active })
      .eq("code", cleanCode);
    if (!error) return;
  }
  const db = await readFallbackDb(sb);
  const target = db.promoCodes.find((p) => p.code === cleanCode);
  if (target) {
    target.active = active;
    await writeFallbackDb(sb, db);
  }
}

export async function dbRedeemPromoCode(params: {
  code: string;
  studentId: string;
  phone?: string;
  email?: string;
  sessionToken?: string;
}): Promise<{ ok: boolean; error?: string; vipExpiresAt?: string }> {
  const cleanCode = (params.code || "").trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, error: "اكتب كود التفعيل أولاً." };
  }

  const cleanPhone = params.phone ? normalizeEgyptianPhone(params.phone) : "";
  const cleanEmail = (params.email || "").trim().toLowerCase();
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data: promoRow, error: promoErr } = await sb
      .from("promo_codes")
      .select("*")
      .eq("code", cleanCode)
      .maybeSingle();

    if (!promoErr) {
      if (!promoRow || !promoRow.active) {
        return { ok: false, error: "كود التفعيل غير صحيح أو غير مفعّل." };
      }
      const usedByIds: string[] = Array.isArray(promoRow.used_by_ids)
        ? promoRow.used_by_ids
        : [];
      if (usedByIds.length >= Number(promoRow.max_uses)) {
        return { ok: false, error: "عذراً، الكود ده وصل للحد الأقصى من الاستخدام." };
      }

      const safeId = sanitizeFilterToken(params.studentId);
      const safePhone = sanitizeFilterToken(cleanPhone);
      let pgStu: PgStudentRow | null = null;
      if (safeId || safePhone) {
        const filters: string[] = [];
        if (safeId) filters.push(`id.eq.${safeId}`);
        if (safePhone) filters.push(`phone.eq.${safePhone}`);
        const { data } = await sb
          .from("students")
          .select("*")
          .or(filters.join(","))
          .limit(1)
          .maybeSingle();
        if (data) pgStu = data as PgStudentRow;
      }
      if (!pgStu && cleanEmail && !cleanEmail.endsWith("@meqyas.local")) {
        const { data } = await sb
          .from("students")
          .select("*")
          .ilike("email", cleanEmail)
          .limit(1)
          .maybeSingle();
        if (data) pgStu = data as PgStudentRow;
      }

      if (pgStu) {
        if (
          pgStu.active_session_token &&
          params.sessionToken &&
          pgStu.active_session_token !== params.sessionToken
        ) {
          return { ok: false, error: "انتهت جلستك — سجّل دخول مرة أخرى." };
        }
        if (usedByIds.includes(pgStu.id)) {
          return { ok: false, error: "استخدمت الكود ده على حسابك بالفعل!" };
        }

        const newExp = computeExtendedVipExpiry(
          pgStu.vip_expires_at,
          Number(promoRow.duration_days) || 30
        );
        const { error: stuUpdErr } = await sb
          .from("students")
          .update({ is_premium: true, vip_expires_at: newExp })
          .eq("id", pgStu.id);
        if (stuUpdErr) {
          return { ok: false, error: "تعذر تحديث اشتراك الحساب — حاول تاني." };
        }
        await sb
          .from("promo_codes")
          .update({ used_by_ids: [...usedByIds, pgStu.id] })
          .eq("code", cleanCode);
        return { ok: true, vipExpiresAt: newExp };
      }
      return {
        ok: false,
        error: "سجّل دخولك أولاً (بجوجل أو برقمك + الكود السري) عشان نفعّل الـ VIP على حسابك.",
      };
    }
  }

  const db = await readFallbackDb(sb);
  const promo = db.promoCodes.find((p) => p.code === cleanCode && p.active);
  if (!promo) {
    return { ok: false, error: "كود التفعيل غير صحيح أو غير مفعّل." };
  }
  if (promo.usedByIds.length >= promo.maxUses) {
    return { ok: false, error: "عذراً، الكود ده وصل للحد الأقصى من الاستخدام." };
  }

  const stu = db.students.find(
    (s) =>
      (params.studentId && s.id === params.studentId) ||
      (cleanPhone && normalizeEgyptianPhone(s.phone) === cleanPhone) ||
      (cleanEmail &&
        !cleanEmail.endsWith("@meqyas.local") &&
        s.email?.toLowerCase() === cleanEmail)
  );
  if (!stu) {
    return {
      ok: false,
      error: "سجّل دخولك أولاً (بجوجل أو برقمك + الكود السري) عشان نفعّل الـ VIP على حسابك.",
    };
  }
  if (
    stu.activeSessionToken &&
    params.sessionToken &&
    stu.activeSessionToken !== params.sessionToken
  ) {
    return { ok: false, error: "انتهت جلستك — سجّل دخول مرة أخرى." };
  }
  if (promo.usedByIds.includes(stu.id)) {
    return { ok: false, error: "استخدمت الكود ده على حسابك بالفعل!" };
  }

  const newExp = computeExtendedVipExpiry(stu.vipExpiresAt, promo.durationDays);

  stu.isPremium = true;
  stu.vipExpiresAt = newExp;
  promo.usedByIds.push(stu.id);
  await writeFallbackDb(sb, db);

  if (sb) {
    await sb
      .from("students")
      .update({ is_premium: true, vip_expires_at: newExp })
      .eq("id", stu.id);
  }
  return { ok: true, vipExpiresAt: newExp };
}

// --- Real Verified Student Reviews ---
export async function dbGetReviews(
  onlyApproved = false
): Promise<ServerStudentReview[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    let query = sb
      .from("student_reviews")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (onlyApproved) {
      query = query.eq("status", "approved");
    }
    const { data, error } = await query;
    if (!error && data) {
      return data.map((row) => ({
        id: row.id,
        studentName: row.student_name,
        governorate: row.governorate,
        stream: row.stream,
        rating: Number(row.rating),
        comment: row.comment,
        status: row.status as ServerStudentReview["status"],
        createdAt: row.created_at,
      }));
    }
  }
  const db = await readFallbackDb(sb);
  const all = db.reviews || [];
  return onlyApproved ? all.filter((r) => r.status === "approved") : all;
}

export async function dbSubmitReview(params: {
  studentName: string;
  governorate: string;
  stream: string;
  rating: number;
  comment: string;
}): Promise<{ ok: boolean; error?: string }> {
  const name = params.studentName.trim();
  const comment = params.comment.trim();
  const rating = Math.max(1, Math.min(5, Math.round(Number(params.rating) || 5)));
  if (name.length < 2 || comment.length < 10) {
    return {
      ok: false,
      error: "اكتب اسمك ورأيك بوضوح (١٠ حروف على الأقل).",
    };
  }
  const review: ServerStudentReview = {
    id: `rev-${Date.now()}`,
    studentName: name.slice(0, 60),
    governorate: (params.governorate || "القاهرة").slice(0, 40),
    stream: params.stream === "science_math" ? "علمي رياضة" : "علمي علوم",
    rating,
    comment: comment.slice(0, 320),
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("student_reviews").insert({
      id: review.id,
      student_name: review.studentName,
      governorate: review.governorate,
      stream: review.stream,
      rating: review.rating,
      comment: review.comment,
      status: review.status,
      created_at: review.createdAt,
    });
    if (!error) return { ok: true };
  }

  const db = await readFallbackDb(sb);
  db.reviews.unshift(review);
  await writeFallbackDb(sb, db);
  return { ok: true };
}

export async function dbUpdateReviewStatus(
  reviewId: string,
  status: "approved" | "rejected"
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb
      .from("student_reviews")
      .update({ status })
      .eq("id", reviewId);
    if (!error) return;
  }
  const db = await readFallbackDb(sb);
  const target = db.reviews.find((r) => r.id === reviewId);
  if (target) {
    target.status = status;
    await writeFallbackDb(sb, db);
  }
}

// --- 24-Hour Free VIP Trial (1-Time Per Verified Student Account) ---
export async function dbActivateFreeTrial(params: {
  studentId: string;
  phone?: string;
  email?: string;
  sessionToken?: string;
}): Promise<{ ok: boolean; error?: string; vipExpiresAt?: string }> {
  const cleanPhone = params.phone ? normalizeEgyptianPhone(params.phone) : "";
  const cleanEmail = (params.email || "").trim().toLowerCase();
  const safeId = sanitizeFilterToken(params.studentId);
  const safePhone = sanitizeFilterToken(cleanPhone);

  const sb = getSupabaseAdmin();
  if (sb && (safeId || safePhone || (cleanEmail && !cleanEmail.endsWith("@meqyas.local")))) {
    let pgStu: PgStudentRow | null = null;
    let pgOk = true;
    if (safeId || safePhone) {
      const filters: string[] = [];
      if (safeId) filters.push(`id.eq.${safeId}`);
      if (safePhone) filters.push(`phone.eq.${safePhone}`);
      const { data, error } = await sb
        .from("students")
        .select("*")
        .or(filters.join(","))
        .limit(1)
        .maybeSingle();
      if (error) pgOk = false;
      else if (data) pgStu = data as PgStudentRow;
    }
    if (pgOk && !pgStu && cleanEmail && !cleanEmail.endsWith("@meqyas.local")) {
      const { data, error } = await sb
        .from("students")
        .select("*")
        .ilike("email", cleanEmail)
        .limit(1)
        .maybeSingle();
      if (error) pgOk = false;
      else if (data) pgStu = data as PgStudentRow;
    }

    if (pgOk && pgStu) {
      if (
        pgStu.active_session_token &&
        params.sessionToken &&
        pgStu.active_session_token !== params.sessionToken
      ) {
        return { ok: false, error: "انتهت جلستك — سجّل دخول مرة أخرى." };
      }
      if (isVipStillActive(pgStu.is_premium, pgStu.vip_expires_at)) {
        return {
          ok: false,
          error: "حسابك مفعل VIP بالفعل!",
        };
      }
      if (pgStu.trial_used) {
        return {
          ok: false,
          error: "استخدمت التجربة المجانية ٢٤ ساعة على حسابك من قبل.",
        };
      }

      const newExp = computeExtendedVipExpiry(null, 1);
      const { error: updErr } = await sb
        .from("students")
        .update({
          is_premium: true,
          vip_expires_at: newExp,
          trial_used: true,
        })
        .eq("id", pgStu.id);

      if (!updErr) {
        return { ok: true, vipExpiresAt: newExp };
      }
    }
  }

  const db = await readFallbackDb(sb);
  const stu = db.students.find(
    (s) =>
      (params.studentId && s.id === params.studentId) ||
      (cleanPhone && normalizeEgyptianPhone(s.phone) === cleanPhone) ||
      (cleanEmail &&
        !cleanEmail.endsWith("@meqyas.local") &&
        s.email?.toLowerCase() === cleanEmail)
  );
  if (!stu) {
    return {
      ok: false,
      error: "سجّل دخولك أولاً (بجوجل أو برقمك + الكود السري) لتفعيل الـ ٢٤ ساعة مجاناً.",
    };
  }
  if (
    stu.activeSessionToken &&
    params.sessionToken &&
    stu.activeSessionToken !== params.sessionToken
  ) {
    return { ok: false, error: "انتهت جلستك — سجّل دخول مرة أخرى." };
  }
  if (isVipStillActive(stu.isPremium, stu.vipExpiresAt)) {
    return { ok: false, error: "حسابك مفعل VIP بالفعل!" };
  }
  if (stu.trialUsed) {
    return {
      ok: false,
      error: "استخدمت التجربة المجانية ٢٤ ساعة على حسابك من قبل.",
    };
  }

  const newExp = computeExtendedVipExpiry(null, 1);
  stu.isPremium = true;
  stu.vipExpiresAt = newExp;
  stu.trialUsed = true;
  await writeFallbackDb(sb, db);
  return { ok: true, vipExpiresAt: newExp };
}
