import { NextResponse } from "next/server";
import {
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

  const [config, attempts, isPremium, referralStats] = await Promise.all([
    dbGetPublicConfig(),
    dbGetAllAttempts(),
    studentId || phone
      ? dbCheckStudentVip(studentId, phone)
      : Promise.resolve(false),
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
    isPremium,
    referralStats,
    storageMode: config.storageMode,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action: "save_attempt" | "submit_payment" | "contest_register";
      student?: StudentProfile;
      attempt?: ExamAttempt;
      payment?: PaymentRequest;
      contestRegistration?: ServerContestRegistration;
    };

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
