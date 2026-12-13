import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminToken,
  isAdminAuthenticated,
  verifyPasswordInput,
} from "@/lib/adminAuth";
import { isSupabaseConfigured } from "@/lib/serverDb";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rateLimit";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({
    authenticated,
    storageMode: isSupabaseConfigured() ? "supabase" : "local",
    usingDefaultPassword: !process.env.ADMIN_PASSWORD,
  });
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rateKey = `admin-login:${ip}`;
    const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `محاولات كثيرة فاشلة — استنى ${Math.ceil(
            limit.retryAfterSeconds / 60
          )} دقيقة وجرّب تاني.`,
        },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { password?: string };
    const password = body.password || "";

    if (!verifyPasswordInput(password)) {
      return NextResponse.json(
        { error: "كلمة السر غير صحيحة" },
        { status: 401 }
      );
    }

    resetRateLimit(rateKey);
    const token = createAdminToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14, // 14 days
    });
    return res;
  } catch {
    return NextResponse.json({ error: "خطأ في الطلب" }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
