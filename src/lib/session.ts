import crypto from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "ajaia_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// shortcut: dev fallback secret keeps local eval zero-config; set SESSION_SECRET in production.
const DEV_FALLBACK_SECRET = "ajaia-docs-local-dev-secret-change-in-production";

let warnedMissingSecret = false;

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[ajaia-docs] SESSION_SECRET is unset or shorter than 16 chars; falling back to default secret."
    );
  }
  return configured || DEV_FALLBACK_SECRET;
}

interface SessionPayload {
  userId: string;
  exp: number;
}

function sign(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(
  userId: string,
  secret = getSessionSecret(),
  nowMs = Date.now()
): string {
  const payload: SessionPayload = {
    userId,
    exp: Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  return `${encoded}.${sign(encoded, secret)}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret = getSessionSecret(),
  nowMs = Date.now()
): SessionPayload | null {
  if (!token) return null;
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0) return null;

  const encoded = token.slice(0, dotIndex);
  const signature = token.slice(dotIndex + 1);
  if (!encoded || !signature) return null;

  const expectedSig = sign(encoded, secret);
  const actualBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (actualBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || typeof parsed.exp !== "number") return null;
    if (parsed.exp <= Math.floor(nowMs / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(req?: Request) {
  const forwardedProto = req?.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const isHttps =
    forwardedProto === "https" ||
    Boolean(req?.url?.startsWith("https://")) ||
    process.env.VERCEL === "1";

  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function getSessionUserId(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token)?.userId ?? null;
}
