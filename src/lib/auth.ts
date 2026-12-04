// Edge-compatible Web Crypto HMAC-SHA256 session helper (Multi-Tenant SaaS)

export const SESSION_COOKIE = "impulsa_session";

export type SessionRole = "SUPERADMIN" | "PLATFORM_ADMIN" | "OWNER" | "AGENT";

export interface AuthSession {
  userId: string;
  email: string;
  role: SessionRole;
}

const LOCAL_DEV_SECRET_PLACEHOLDER = "impulsa-crm-local-secret-change-in-prod-2026";
const LOCAL_DEV_ADMIN_PASSWORD = "Impulsa2026!";

export function getAuthConfig() {
  const isVercelProduction = process.env.VERCEL_ENV === "production";
  const rawSecret = (process.env.CRM_AUTH_SECRET || "").trim();

  if (isVercelProduction) {
    if (!rawSecret || rawSecret === LOCAL_DEV_SECRET_PLACEHOLDER) {
      throw new Error(
        "CRM_AUTH_SECRET must be configured with a strong non-placeholder secret in production."
      );
    }
  }

  return {
    adminEmail: (process.env.CRM_ADMIN_EMAIL || "admin@impulsacrm.com").trim().toLowerCase(),
    adminPassword: isVercelProduction
      ? process.env.CRM_ADMIN_PASSWORD || ""
      : process.env.CRM_ADMIN_PASSWORD || LOCAL_DEV_ADMIN_PASSWORD,
    platformAdminEmail: (process.env.CRM_PLATFORM_ADMIN_EMAIL || "").trim().toLowerCase(),
    platformAdminPassword: process.env.CRM_PLATFORM_ADMIN_PASSWORD || "",
    secret: rawSecret || LOCAL_DEV_SECRET_PLACEHOLDER,
  };
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const SESSION_EPOCH = "v2";

export async function createSessionToken(
  email: string,
  userId = "superadmin",
  role: SessionRole = "SUPERADMIN"
): Promise<string> {
  const { secret } = getAuthConfig();
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 14; // 14 days
  const cleanEmail = email.trim().toLowerCase();
  const payload = `${userId}|${cleanEmail}|${role}|${exp}`;
  const sig = await hmacSign(`${SESSION_EPOCH}:${payload}`, secret);
  return `${payload}|${sig}`;
}

export async function verifySessionToken(token: string | undefined): Promise<AuthSession | null> {
  if (!token) return null;
  const parts = token.split("|");
  if (parts.length !== 5) return null;

  const { secret } = getAuthConfig();

  // Multi-tenant format: userId|email|role|exp|sig (signed with v2 epoch to revoke legacy sessions)
  const [userId, email, roleRaw, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!userId || !email || !Number.isFinite(exp) || Date.now() > exp) return null;
  const role: SessionRole =
    roleRaw === "SUPERADMIN"
      ? "SUPERADMIN"
      : roleRaw === "PLATFORM_ADMIN"
      ? "PLATFORM_ADMIN"
      : roleRaw === "AGENT"
      ? "AGENT"
      : "OWNER";
  const expected = await hmacSign(`${SESSION_EPOCH}:${userId}|${email}|${role}|${expStr}`, secret);
  if (sig.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) {
    diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (diff !== 0) return null;
  return { userId, email, role };
}
