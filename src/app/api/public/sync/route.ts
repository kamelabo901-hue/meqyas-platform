import { NextResponse } from "next/server";
import {
  dbCheckStudentVip,
  dbCreatePaymentRequest,
  dbGetAllAttempts,
  dbGetPublicConfig,
  dbSaveAttempt,
  dbUpsertStudent,
} from "@/lib/serverDb";
import {
  ExamAttempt,
  PaymentRequest,
  StudentProfile,
} from "@/types/platform";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const studentId = searchParams.get("studentId") || "";
  const phone = searchParams.get("phone") || "";

  const [config, attempts, isPremium] = await Promise.all([
    dbGetPublicConfig(),
    dbGetAllAttempts(),
    studentId || phone
      ? dbCheckStudentVip(studentId, phone)
      : Promise.resolve(false),
  ]);

  // Return lightweight ranking metadata for all attempts + full config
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
    storageMode: config.storageMode,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action: "save_attempt" | "submit_payment";
      student?: StudentProfile;
      attempt?: ExamAttempt;
      payment?: PaymentRequest;
    };

    if (body.action === "save_attempt") {
      let isPremium = false;
      if (body.student) {
        isPremium = await dbUpsertStudent(body.student);
      }
      if (body.attempt) {
        await dbSaveAttempt(body.attempt);
      }
      return NextResponse.json({ ok: true, isPremium });
    }

    if (body.action === "submit_payment" && body.payment) {
      if (body.student) {
        await dbUpsertStudent(body.student);
      }
      await dbCreatePaymentRequest(body.payment);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "فشل الحفظ السحابي" }, { status: 500 });
  }
}
