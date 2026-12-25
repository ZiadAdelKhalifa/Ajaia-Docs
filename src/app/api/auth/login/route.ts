import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/http";
import { verifyPassword } from "@/lib/password";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/session";
import { AppError, getStore } from "@/lib/store";
import { toPublicUser } from "@/lib/types";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await req.json());
    const user = await getStore().getUserByEmail(body.email);

    if (!user || !verifyPassword(body.password, user.passwordHash)) {
      throw new AppError("Invalid email or password.", 401);
    }

    const token = createSessionToken(user.id);
    const res = NextResponse.json({ user: toPublicUser(user) });
    res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(req));
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
