"use client";

import { createClient, SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowser(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || url.includes("YOUR_PROJECT_ID")) return null;

  browserClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return browserClient;
}

export async function startGoogleSignIn(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const sb = getSupabaseBrowser();
  if (!sb) {
    return {
      ok: false,
      error: "تسجيل الدخول بجوجل غير مفعّل في إعدادات البيئة حالياً.",
    };
  }
  try {
    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) {
      return {
        ok: false,
        error: "تعذر فتح تسجيل الدخول بجوجل — تأكد من تفعيل Google Provider في Supabase.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "مشكلة في الاتصال بجوجل — حاول تاني أو ادخل برقم الموبايل.",
    };
  }
}

export async function signOutSupabaseBrowser(): Promise<void> {
  const sb = getSupabaseBrowser();
  if (!sb) return;
  try {
    await sb.auth.signOut();
  } catch {
    // ignore
  }
}
