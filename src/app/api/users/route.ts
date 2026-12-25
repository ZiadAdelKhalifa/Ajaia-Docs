import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { getStore } from "@/lib/store";

export async function GET() {
  try {
    await requireCurrentUser();
    const users = await getStore().listUsers();
    return NextResponse.json({ users });
  } catch (err) {
    return handleApiError(err);
  }
}
