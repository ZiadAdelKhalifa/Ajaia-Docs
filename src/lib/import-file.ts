import path from "node:path";
import mammoth from "mammoth";
import { marked } from "marked";
import { escapeHtml, sanitizeDocumentHtml } from "./sanitize";
import {
  MAX_CONTENT_HTML_LENGTH,
  MAX_IMPORT_FILE_BYTES,
  MAX_TITLE_LENGTH,
  SUPPORTED_IMPORT_EXTENSIONS,
} from "./types";

export class ImportValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ImportValidationError";
    this.status = status;
  }
}

export interface ImportedDocumentPayload {
  title: string;
  contentHtml: string;
  sourceFilename: string;
}

const DOCX_ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];

function deriveTitleFromFilename(filename: string): string {
  const baseName = path.basename(filename).replace(/\.[^.]+$/, "");
  const cleaned = baseName
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const title = cleaned || "Imported Document";
  return title.slice(0, MAX_TITLE_LENGTH);
}

function textToHtml(rawText: string): string {
  const normalized = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return "<p></p>";
  }
  const paragraphs = normalized.split(/\n{2,}/);
  return paragraphs
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

function isZipBuffer(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  return DOCX_ZIP_MAGIC.every((byte, idx) => buffer[idx] === byte);
}

export async function parseImportedFile(
  filename: string,
  buffer: Buffer
): Promise<ImportedDocumentPayload> {
  const safeName = path.basename((filename || "").trim());
  if (!safeName) {
    throw new ImportValidationError("Please choose a file to import.");
  }

  const ext = path.extname(safeName).toLowerCase();
  if (
    !(SUPPORTED_IMPORT_EXTENSIONS as readonly string[]).includes(ext)
  ) {
    throw new ImportValidationError(
      `Unsupported file type "${ext || "unknown"}". Supported formats: ${SUPPORTED_IMPORT_EXTENSIONS.join(", ")}.`
    );
  }

  if (buffer.length === 0) {
    throw new ImportValidationError("The uploaded file is empty.");
  }

  if (buffer.length > MAX_IMPORT_FILE_BYTES) {
    throw new ImportValidationError(
      "File exceeds the 5 MB upload limit. Please upload a smaller document.",
      413
    );
  }

  let rawHtml = "";

  if (ext === ".txt") {
    rawHtml = textToHtml(buffer.toString("utf8"));
  } else if (ext === ".md") {
    const markdown = buffer.toString("utf8").replace(/^\uFEFF/, "");
    const parsed = marked.parse(markdown, {
      async: false,
      gfm: true,
      breaks: true,
    });
    rawHtml = typeof parsed === "string" ? parsed : "";
  } else if (ext === ".docx") {
    if (!isZipBuffer(buffer)) {
      throw new ImportValidationError(
        "This file does not appear to be a valid .docx document."
      );
    }
    try {
      const result = await mammoth.convertToHtml({ buffer });
      rawHtml = result.value || "";
    } catch {
      throw new ImportValidationError(
        "Could not read the .docx file. Make sure it is a valid, unencrypted Word document."
      );
    }
  }

  const sanitized = sanitizeDocumentHtml(rawHtml) || "<p></p>";
  if (sanitized.length > MAX_CONTENT_HTML_LENGTH) {
    throw new ImportValidationError(
      "Imported document content is too large to open in the editor (limit: 500 KB HTML).",
      413
    );
  }

  return {
    title: deriveTitleFromFilename(safeName),
    contentHtml: sanitized,
    sourceFilename: safeName.slice(0, MAX_TITLE_LENGTH),
  };
}
