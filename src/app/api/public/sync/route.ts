import { NextResponse } from "next/server";
import {
  dbActivateFreeTrial,
  dbAuthGoogle,
  dbAuthLogin,
  dbAuthRegister,
  dbCheckStudentVip,
  dbCreatePaymentRequest,
  dbGetAllAttempts,
  dbGetContestRegistrations,
  dbGetDuelSnapshot,
  dbGetFullAttemptById,
  dbGetPublicConfig,
  dbGetReviews,
  dbGetStudentReferralStats,
  dbRecordReferralIfEligible,
  dbRecoverStudentByPhone,
  dbRedeemPromoCode,
  dbRegisterContest,
  dbSaveAttempt,
  dbSubmitReview,
  dbUpsertStudent,
  ServerContestRegistration,
  verifySupabaseGoogleToken,
} from "@/lib/serverDb";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rateLimit";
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
    const ip = getClientIp(req);
    const rate = checkRateLimit(`recover:${ip}`, 5, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          student: null,
          attempts: [],
          error: "محاولات كثيرة — استنى ١٥ دقيقة وجرّب تاني.",
        },
        { status: 429 }
      );
    }
    const pin = searchParams.get("pin") || "";
    const recovered = await dbRecoverStudentByPhone(recoverPhone, pin);
    if (recovered.student) resetRateLimit(`recover:${ip}`);
    return NextResponse.json(recovered);
  }

  const studentId = searchParams.get("studentId") || "";
  const phone = searchParams.get("phone") || "";
  const referralCode = searchParams.get("referralCode") || "";
  const sessionToken = searchParams.get("sessionToken") || "";

  const [
    config,
    attempts,
    vipCheck,
    referralStats,
    approvedReviews,
    contestRegs,
  ] = await Promise.all([
    dbGetPublicConfig(),
    dbGetAllAttempts(),
    studentId || phone
      ? dbCheckStudentVip(studentId, phone, sessionToken)
      : Promise.resolve({ isPremium: false, sessionKicked: false, trialUsed: false }),
    studentId || phone || referralCode
      ? dbGetStudentReferralStats(studentId, phone, referralCode)
      : Promise.resolve({
          referralCode: "",
          successfulReferrals: 0,
          referredFriends: [],
        }),
    dbGetReviews(true),
    dbGetContestRegistrations(),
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
    trialUsed: Boolean(vipCheck.trialUsed),
    referralStats,
    approvedReviews,
    contestRegisteredCount: contestRegs.length,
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
        | "auth_google"
        | "redeem_promo"
        | "activate_trial"
        | "submit_review";
      student?: StudentProfile;
      attempt?: ExamAttempt;
      payment?: PaymentRequest;
      contestRegistration?: ServerContestRegistration;
      promo?: {
        code?: string;
        studentId?: string;
        phone?: string;
        email?: string;
        sessionToken?: string;
      };
      review?: {
        studentName?: string;
        governorate?: string;
        stream?: string;
        rating?: number;
        comment?: string;
      };
      auth?: {
        name?: string;
        phone?: string;
        pin?: string;
        email?: string;
        googleId?: string;
        accessToken?: string;
        governorate?: string;
        stream?: "science_bio" | "science_math";
      };
    };

    const ip = getClientIp(req);

    if (body.action === "auth_google" && body.auth) {
      // Strictly verify the Supabase OAuth JWT on the server — never trust client email/googleId!
      const verified = await verifySupabaseGoogleToken(
        body.auth.accessToken || ""
      );
      if (!verified.ok || !verified.email || !verified.googleId) {
        return NextResponse.json(
          { ok: false, error: "تعذر التحقق من جلسة جوجل — سجّل دخول مرة أخرى." },
          { status: 401 }
        );
      }
      const result = await dbAuthGoogle({
        email: verified.email,
        name: verified.name || body.auth.name || "",
        googleId: verified.googleId,
        governorate: body.auth.governorate,
        stream: body.auth.stream,
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (body.action === "auth_login" && body.auth) {
      const rateKey = `login:${ip}`;
      const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          {
            ok: false,
            error: `محاولات دخول كثيرة فاشلة — استنى ${Math.ceil(
              limit.retryAfterSeconds / 60
            )} دقيقة وجرّب تاني.`,
          },
          { status: 429 }
        );
      }
      const result = await dbAuthLogin({
        phone: body.auth.phone || "",
        pin: body.auth.pin || "",
      });
      if (result.ok) resetRateLimit(rateKey);
      return NextResponse.json(result, { status: result.ok ? 200 : 401 });
    }

    if (body.action === "auth_register" && body.auth) {
      const rateKey = `register:${ip}`;
      const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          {
            ok: false,
            error: "محاولات تسجيل كثيرة — استنى شوية وجرّب تاني.",
          },
          { status: 429 }
        );
      }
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

    if (body.action === "redeem_promo" && body.promo) {
      const rateKey = `promo:${ip}`;
      const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { ok: false, error: "محاولات كثيرة — استنى شوية وجرّب تاني." },
          { status: 429 }
        );
      }
      const result = await dbRedeemPromoCode({
        code: body.promo.code || "",
        studentId: body.promo.studentId || "",
        phone: body.promo.phone,
        email: body.promo.email,
        sessionToken: body.promo.sessionToken,
      });
      if (result.ok) resetRateLimit(rateKey);
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (body.action === "activate_trial" && body.promo) {
      const rateKey = `trial:${ip}`;
      const limit = checkRateLimit(rateKey, 3, 60 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { ok: false, error: "محاولات كثيرة — استنى شوية وجرّب تاني." },
          { status: 429 }
        );
      }
      const result = await dbActivateFreeTrial({
        studentId: body.promo.studentId || "",
        phone: body.promo.phone,
        email: body.promo.email,
        sessionToken: body.promo.sessionToken,
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (body.action === "submit_review" && body.review) {
      const rateKey = `review:${ip}`;
      const limit = checkRateLimit(rateKey, 3, 60 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { ok: false, error: "تم استلام تقييمك مسبقاً — شكراً لك!" },
          { status: 429 }
        );
      }
      const result = await dbSubmitReview({
        studentName: body.review.studentName || "",
        governorate: body.review.governorate || "القاهرة",
        stream: body.review.stream || "science_bio",
        rating: body.review.rating || 5,
        comment: body.review.comment || "",
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "فشل الحفظ السحابي" }, { status: 500 });
  }
}
