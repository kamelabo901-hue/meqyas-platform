import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import {
  dbAddCustomQuestions,
  dbGetAllAttempts,
  dbGetContestRegistrations,
  dbGetPayments,
  dbGetPublicConfig,
  dbSaveLessonOverride,
  dbSaveSettings,
  dbUpdatePaymentStatus,
  ServerSettings,
} from "@/lib/serverDb";
import { Lesson, Question } from "@/types/platform";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const [payments, attempts, config, contestRegistrations] = await Promise.all([
    dbGetPayments(),
    dbGetAllAttempts(),
    dbGetPublicConfig(),
    dbGetContestRegistrations(),
  ]);

  return NextResponse.json({
    payments,
    attempts,
    contestRegistrations,
    settings: config.settings,
    customQuestionsCount: config.customQuestions.length,
    storageMode: config.storageMode,
  });
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action: string;
      paymentId?: string;
      status?: "approved" | "rejected";
      settings?: ServerSettings;
      questions?: Question[];
      lessonId?: string;
      patch?: Partial<Lesson>;
    };

    if (body.action === "update_payment" && body.paymentId && body.status) {
      await dbUpdatePaymentStatus(body.paymentId, body.status);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "save_settings" && body.settings) {
      await dbSaveSettings(body.settings);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "add_questions" && Array.isArray(body.questions)) {
      const totalCustom = await dbAddCustomQuestions(body.questions);
      return NextResponse.json({ ok: true, totalCustom });
    }

    if (body.action === "save_lesson_override" && body.lessonId && body.patch) {
      await dbSaveLessonOverride(body.lessonId, body.patch);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "إجراء غير معروف" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "فشل تنفيذ العملية" }, { status: 500 });
  }
}
