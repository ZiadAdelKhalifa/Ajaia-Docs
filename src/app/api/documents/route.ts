import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { getStore } from "@/lib/store";
import { createDocumentSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const documents = await getStore().listDocumentsForUser(user.id);
    return NextResponse.json({
      documents,
      storageMode: getStore().mode,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const raw = await req.json().catch(() => ({}));
    const body = createDocumentSchema.parse(raw);

    const document = await getStore().createDocument({
      ownerId: user.id,
      title: body.title ?? "Untitled Document",
      contentHtml: body.contentHtml ?? "<p></p>",
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
