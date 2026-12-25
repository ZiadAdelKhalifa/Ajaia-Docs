import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { ImportValidationError, parseImportedFile } from "@/lib/import-file";
import { getStore } from "@/lib/store";
import { MAX_IMPORT_FILE_BYTES } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new ImportValidationError("Please attach a file using the 'file' field.");
    }

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      throw new ImportValidationError(
        "File exceeds the 5 MB upload limit. Please upload a smaller document.",
        413
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseImportedFile(file.name, buffer);

    const document = await getStore().createDocument({
      ownerId: user.id,
      title: parsed.title,
      contentHtml: parsed.contentHtml,
      sourceFilename: parsed.sourceFilename,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
