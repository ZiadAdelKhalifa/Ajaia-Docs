import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { getStore } from "@/lib/store";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return NextResponse.json({
      user,
      storageMode: getStore().mode,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
