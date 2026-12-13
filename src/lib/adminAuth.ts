import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "meqyas_admin_session";
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function getExpectedPassword(): string | null {
  if (process.env.ADMIN_PASSWORD) {
    return process.env.ADMIN_PASSWORD;
  }
  // Never allow a hardcoded default password in production!
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return "meqyas2027";
}

function getSigningSecret(): string | null {
  const pw = getExpectedPassword();
  if (process.env.ADMIN_SESSION_SECRET) {
    return process.env.ADMIN_SESSION_SECRET;
  }
  if (!pw) return null;
  return `meqyas-hmac-${pw}-secret-v2`;
}

export function createAdminToken(): string {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("ADMIN_PASSWORD is not configured in production.");
  }
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `admin_v2.${exp}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyPasswordInput(input: string): boolean {
  const expected = getExpectedPassword();
  if (!expected || !input) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const secret = getSigningSecret();
  if (!secret) return false;

  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "admin_v2") return false;

  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp <= Date.now()) return false;

  const payload = `${parts[0]}.${parts[1]}`;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  const a = Buffer.from(parts[2]);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
