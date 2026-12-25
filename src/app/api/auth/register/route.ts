import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/session";
import { getStore } from "@/lib/store";
import { toPublicUser } from "@/lib/types";
import { registerSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = registerSchema.parse(await req.json());
    const user = await getStore().createUser({
      name: body.name,
      email: body.email,
      passwordHash: hashPassword(body.password),
      roleTitle: "Collaborator",
    });

    const token = createSessionToken(user.id);
    const res = NextResponse.json(
      { user: toPublicUser(user) },
      { status: 201 }
    );
    res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(req));
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
