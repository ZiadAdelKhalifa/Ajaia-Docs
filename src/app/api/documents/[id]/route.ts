import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { AppError, getStore } from "@/lib/store";
import { updateDocumentSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, context: RouteContext) {
  try {
    const user = await requireCurrentUser();
    const { id } = await context.params;
    const document = await getStore().getDocumentForUser(id, user.id);

    if (!document) {
      throw new AppError("Document not found or you do not have access.", 404);
    }

    return NextResponse.json({ document });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  try {
    const user = await requireCurrentUser();
    const { id } = await context.params;
    const body = updateDocumentSchema.parse(await req.json());

    const document = await getStore().updateDocument({
      docId: id,
      userId: user.id,
      title: body.title,
      contentHtml: body.contentHtml,
    });

    return NextResponse.json({ document });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  try {
    const user = await requireCurrentUser();
    const { id } = await context.params;
    await getStore().deleteDocument(id, user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
