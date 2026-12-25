import { getSessionUserId } from "./session";
import { AppError, getStore } from "./store";
import { PublicUser, toPublicUser } from "./types";

export async function getCurrentUser(): Promise<PublicUser | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const user = await getStore().getUserById(userId);
  return user ? toPublicUser(user) : null;
}

export async function requireCurrentUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AppError("Please sign in to continue.", 401);
  }
  return user;
}
