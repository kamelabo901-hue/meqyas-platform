import { NextResponse } from "next/server";
import {
  dbAuthGoogle,
  dbAuthLogin,
  dbAuthRegister,
  dbCheckStudentVip,
  dbCreatePaymentRequest,
  dbGetAllAttempts,
  dbGetDuelSnapshot,
  dbGetFullAttemptById,
  dbGetPublicConfig,
  dbGetStudentReferralStats,
  dbRecordReferralIfEligible,
  dbRecoverStudentByPhone,
  dbRegisterContest,
  dbSaveAttempt,
  dbUpsertStudent,
  ServerContestRegistration,
} from "@/lib/serverDb";
import {
  ExamAttempt,
  PaymentRequest,
  StudentProfile,
} from "@/types/platform";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const fullAttemptId = searchParams.get("fullAttemptId") || "";
  if (fullAttemptId) {
    const attempt = await dbGetFullAttemptById(fullAttemptId);
    return NextResponse.json({ attempt });
  }

  const duelAttemptId = searchParams.get("duelAttemptId") || "";
  if (duelAttemptId) {
    const duel = await dbGetDuelSnapshot(duelAttemptId);
    return NextResponse.json({ duel });
  }

  const recoverPhone = searchParams.get("recoverPhone") || "";
  if (recoverPhone) {
    const pin = searchParams.get("pin") || "";
    const recovered = await dbRecoverStudentByPhone(recoverPhone, pin);
    return NextResponse.json(recovered);
  }

  const studentId = searchParams.get("studentId") || "";
  const phone = searchParams.get("phone") || "";
  const referralCode = searchParams.get("referralCode") || "";
  const sessionToken = searchParams.get("sessionToken") || "";

  const [config, attempts, vipCheck, referralStats] = await Promise.all([
    dbGetPublicConfig(),
    dbGetAllAttempts(),
    studentId || phone
      ? dbCheckStudentVip(studentId, phone, sessionToken)
      : Promise.resolve({ isPremium: false, sessionKicked: false }),
    studentId || phone || referralCode
      ? dbGetStudentReferralStats(studentId, phone, referralCode)
      : Promise.resolve({
          referralCode: "",
          successfulReferrals: 0,
          referredFriends: [],
        }),
  ]);

  const rankingAttempts = attempts.map((a) => ({
    id: a.id,
    studentName: a.studentName,
    governorate: a.governorate,
    stream: a.stream,
    subjectId: a.subjectId,
    score: a.score,
    total: a.total,
    timeTakenSeconds: a.timeTakenSeconds,
    answers: {},
    lessonBreakdown: [],
    weakestThreeLessonIds: [],
    createdAt: a.createdAt,
  }));

  return NextResponse.json({
    settings: config.settings,
    customQuestions: config.customQuestions,
    lessonOverrides: config.lessonOverrides,
    rankingAttempts,
    isPremium: vipCheck.isPremium,
    sessionKicked: vipCheck.sessionKicked,
    referralStats,
    storageMode: config.storageMode,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action:
        | "save_attempt"
        | "submit_payment"
        | "contest_register"
        | "auth_login"
        | "auth_register"
        | "auth_google";
      student?: StudentProfile;
      attempt?: ExamAttempt;
      payment?: PaymentRequest;
      contestRegistration?: ServerContestRegistration;
      auth?: {
        name?: string;
        phone?: string;
        pin?: string;
        email?: string;
        googleId?: string;
        governorate?: string;
        stream?: "science_bio" | "science_math";
      };
    };

    if (body.action === "auth_google" && body.auth) {
      const result = await dbAuthGoogle({
        email: body.auth.email || "",
        name: body.auth.name || "",
        googleId: body.auth.googleId || "",
        governorate: body.auth.governorate,
        stream: body.auth.stream,
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (body.action === "auth_login" && body.auth) {
      const result = await dbAuthLogin({
        phone: body.auth.phone || "",
        pin: body.auth.pin || "",
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 401 });
    }

    if (body.action === "auth_register" && body.auth) {
      const result = await dbAuthRegister({
        name: body.auth.name || "",
        phone: body.auth.phone || "",
        pin: body.auth.pin || "",
        governorate: body.auth.governorate || "القاهرة",
        stream: body.auth.stream || "science_bio",
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (body.action === "save_attempt") {
      let isPremium = false;
      let referralCredited = false;
      if (body.student) {
        isPremium = await dbUpsertStudent(body.student);
        if (body.student.referredBy) {
          referralCredited = await dbRecordReferralIfEligible({
            referrerCode: body.student.referredBy,
            refereeStudent: body.student,
          });
        }
      }
      if (body.attempt) {
        await dbSaveAttempt(body.attempt);
      }
      return NextResponse.json({ ok: true, isPremium, referralCredited });
    }

    if (body.action === "submit_payment" && body.payment) {
      if (body.student) {
        await dbUpsertStudent(body.student);
      }
      await dbCreatePaymentRequest(body.payment);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "contest_register" && body.contestRegistration) {
      const result = await dbRegisterContest(body.contestRegistration);
      return NextResponse.json(result, {
        status: result.ok ? 200 : result.duplicate ? 409 : 400,
      });
    }

    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "فشل الحفظ السحابي" }, { status: 500 });
  }
}
