import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import {
  dbAddCustomQuestions,
  dbCreatePromoCode,
  dbGetAllAttempts,
  dbGetContestRegistrations,
  dbGetPayments,
  dbGetPromoCodes,
  dbGetPublicConfig,
  dbGetReviews,
  dbSaveLessonOverride,
  dbSaveSettings,
  dbTogglePromoCode,
  dbUpdatePaymentStatus,
  dbUpdateReviewStatus,
  ServerSettings,
} from "@/lib/serverDb";
import { Lesson, Question } from "@/types/platform";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const [payments, attempts, config, contestRegistrations, promoCodes, reviews] =
    await Promise.all([
      dbGetPayments(),
      dbGetAllAttempts(),
      dbGetPublicConfig(),
      dbGetContestRegistrations(),
      dbGetPromoCodes(),
      dbGetReviews(false),
    ]);

  return NextResponse.json({
    payments,
    attempts,
    contestRegistrations,
    promoCodes,
    reviews,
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
      promo?: { code: string; label: string; durationDays: number; maxUses: number };
      promoCode?: string;
      promoActive?: boolean;
      reviewId?: string;
      reviewStatus?: "approved" | "rejected";
    };

    if (body.action === "create_promo" && body.promo) {
      const res = await dbCreatePromoCode(body.promo);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    if (
      body.action === "toggle_promo" &&
      body.promoCode &&
      typeof body.promoActive === "boolean"
    ) {
      await dbTogglePromoCode(body.promoCode, body.promoActive);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_review" && body.reviewId && body.reviewStatus) {
      await dbUpdateReviewStatus(body.reviewId, body.reviewStatus);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_payment" && body.paymentId && body.status) {
      await dbUpdatePaymentStatus(body.paymentId, body.status);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "save_settings" && body.settings) {
      await dbSaveSettings(body.settings);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "add_questions" && Array.isArray(body.questions)) {
      // Only allow safe image sources (site-relative path or https URL)
      const cleaned = body.questions.map((q) => {
        const safeImage =
          typeof q.imageUrl === "string" && /^(\/(?!\/)|https:\/\/)/.test(q.imageUrl)
            ? q.imageUrl
            : undefined;
        return {
          ...q,
          imageUrl: safeImage,
          sourceLabel:
            typeof q.sourceLabel === "string"
              ? q.sourceLabel.slice(0, 80)
              : undefined,
        };
      });
      const totalCustom = await dbAddCustomQuestions(cleaned);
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
