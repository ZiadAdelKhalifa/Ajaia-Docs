import { describe, expect, it } from "vitest";
import { ImportValidationError, parseImportedFile } from "@/lib/import-file";
import { MAX_IMPORT_FILE_BYTES } from "@/lib/types";

describe("parseImportedFile", () => {
  it("converts plain text paragraphs and escapes HTML tags", async () => {
    const buffer = Buffer.from(
      "First line\nSecond line\n\n<script>alert('xss')</script> & safe text",
      "utf8"
    );
    const result = await parseImportedFile("meeting_notes.txt", buffer);

    expect(result.title).toBe("meeting notes");
    expect(result.sourceFilename).toBe("meeting_notes.txt");
    expect(result.contentHtml).toContain("<p>First line<br />Second line</p>");
    expect(result.contentHtml).not.toContain("<script>");
    expect(result.contentHtml).toContain("&lt;script&gt;");
    expect(result.contentHtml).toContain("&amp; safe text");
  });

  it("converts Markdown structure and strips unsafe HTML", async () => {
    const md = [
      "# Project Brief",
      "",
      "Some **bold** and *italic* text.",
      "",
      "- Item one",
      "- Item two",
      "",
      '<img src="x" onerror="alert(1)" />',
    ].join("\n");

    const result = await parseImportedFile("project-brief.md", Buffer.from(md));
    expect(result.title).toBe("project brief");
    expect(result.contentHtml).toContain("<h1>Project Brief</h1>");
    expect(result.contentHtml).toContain("<strong>bold</strong>");
    expect(result.contentHtml).toContain("<em>italic</em>");
    expect(result.contentHtml).toContain("<ul>");
    expect(result.contentHtml).not.toContain("onerror");
    expect(result.contentHtml).not.toContain("<img");
  });

  it("rejects unsupported file extensions", async () => {
    await expect(
      parseImportedFile("payload.exe", Buffer.from("binary"))
    ).rejects.toThrow(ImportValidationError);
  });

  it("rejects empty files and oversized files", async () => {
    await expect(
      parseImportedFile("empty.txt", Buffer.alloc(0))
    ).rejects.toThrow(/empty/i);

    await expect(
      parseImportedFile("huge.txt", Buffer.alloc(MAX_IMPORT_FILE_BYTES + 1, "a"))
    ).rejects.toThrow(/5 MB/i);
  });

  it("rejects a disguised non-zip .docx file cleanly", async () => {
    await expect(
      parseImportedFile("fake.docx", Buffer.from("not a zip archive"))
    ).rejects.toThrow(/valid \.docx/i);
  });
});
