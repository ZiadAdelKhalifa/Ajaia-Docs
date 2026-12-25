import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { AppError, getStore } from "@/lib/store";
import { shareDocumentSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  try {
    const user = await requireCurrentUser();
    const { id } = await context.params;
    const body = shareDocumentSchema.parse(await req.json());

    const shares = await getStore().upsertShare({
      docId: id,
      ownerId: user.id,
      targetEmail: body.email,
      permission: body.permission,
    });

    return NextResponse.json({ shares });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  try {
    const user = await requireCurrentUser();
    const { id } = await context.params;
    const url = new URL(req.url);
    const targetUserId = url.searchParams.get("userId")?.trim();

    if (!targetUserId) {
      throw new AppError("Query parameter 'userId' is required.", 400);
    }

    const shares = await getStore().revokeShare({
      docId: id,
      ownerId: user.id,
      targetUserId,
    });

    return NextResponse.json({ shares });
  } catch (err) {
    return handleApiError(err);
  }
}
