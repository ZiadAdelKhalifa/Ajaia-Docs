import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSessionToken, verifySessionToken } from "@/lib/session";
import { AppError, createFileStore } from "@/lib/store";

describe("file store persistence and access control", () => {
  let tmpDir: string;
  let storePath: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ajaia-docs-test-"));
    storePath = path.join(tmpDir, "store.json");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("persists document creation, editing, sanitization, and rename across reloads", async () => {
    const store1 = createFileStore(storePath);
    const created = await store1.createDocument({
      ownerId: "user-maya",
      title: "Architecture Draft",
      contentHtml: "<h1>Draft</h1><script>alert(1)</script><p><strong>Hello</strong></p>",
      sourceFilename: "draft.md",
    });

    expect(created.accessRole).toBe("owner");
    expect(created.contentHtml).not.toContain("<script>");
    expect(created.contentHtml).toContain("<strong>Hello</strong>");

    await store1.updateDocument({
      docId: created.id,
      userId: "user-maya",
      title: "Architecture Final",
      contentHtml: "<h1>Final</h1><ul><li><p>Shipped</p></li></ul>",
    });

    // Reload a brand-new store instance pointing at the same file.
    const store2 = createFileStore(storePath);
    const reopened = await store2.getDocumentForUser(created.id, "user-maya");

    expect(reopened).not.toBeNull();
    expect(reopened?.title).toBe("Architecture Final");
    expect(reopened?.contentHtml).toContain("<ul>");
    expect(reopened?.sourceFilename).toBe("draft.md");
  });

  it("enforces owner, editor, viewer, and revoked access boundaries", async () => {
    const store = createFileStore(storePath);
    const doc = await store.createDocument({
      ownerId: "user-maya",
      title: "Shared Plan",
      contentHtml: "<p>Initial</p>",
    });

    // Unshared user cannot read or edit.
    expect(await store.getDocumentForUser(doc.id, "user-omar")).toBeNull();
    await expect(
      store.updateDocument({
        docId: doc.id,
        userId: "user-omar",
        contentHtml: "<p>Unauthorized</p>",
      })
    ).rejects.toThrow(AppError);

    // Owner cannot share with self or unknown email.
    await expect(
      store.upsertShare({
        docId: doc.id,
        ownerId: "user-maya",
        targetEmail: "maya@ajaia.demo",
        permission: "editor",
      })
    ).rejects.toThrow(/already own/i);

    await expect(
      store.upsertShare({
        docId: doc.id,
        ownerId: "user-maya",
        targetEmail: "ghost@ajaia.demo",
        permission: "viewer",
      })
    ).rejects.toThrow(/no account/i);

    // Grant viewer access to Omar: can read, cannot edit or delete.
    await store.upsertShare({
      docId: doc.id,
      ownerId: "user-maya",
      targetEmail: "omar@ajaia.demo",
      permission: "viewer",
    });
    const viewerCopy = await store.getDocumentForUser(doc.id, "user-omar");
    expect(viewerCopy?.accessRole).toBe("viewer");

    await expect(
      store.updateDocument({
        docId: doc.id,
        userId: "user-omar",
        contentHtml: "<p>Blocked</p>",
      })
    ).rejects.toThrow(/read-only/i);

    // Upgrade Omar to editor: can edit, still cannot delete or manage shares.
    await store.upsertShare({
      docId: doc.id,
      ownerId: "user-maya",
      targetEmail: "omar@ajaia.demo",
      permission: "editor",
    });
    const updated = await store.updateDocument({
      docId: doc.id,
      userId: "user-omar",
      title: "Shared Plan v2",
    });
    expect(updated.title).toBe("Shared Plan v2");
    expect(updated.accessRole).toBe("editor");

    await expect(store.deleteDocument(doc.id, "user-omar")).rejects.toThrow(
      /owner/i
    );
    await expect(
      store.upsertShare({
        docId: doc.id,
        ownerId: "user-omar",
        targetEmail: "sara@ajaia.demo",
        permission: "viewer",
      })
    ).rejects.toThrow(/owner/i);

    // Revoke Omar's access: immediately gone.
    await store.revokeShare({
      docId: doc.id,
      ownerId: "user-maya",
      targetUserId: "user-omar",
    });
    expect(await store.getDocumentForUser(doc.id, "user-omar")).toBeNull();
  });
});

describe("auth crypto helpers", () => {
  it("hashes and verifies passwords with timing-safe comparison", () => {
    const hash = hashPassword("demo-password");
    expect(hash).not.toContain("demo-password");
    expect(verifyPassword("demo-password", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("signs, verifies, and rejects tampered or expired session tokens", () => {
    const secret = "test-secret-with-plenty-of-length-1234";
    const now = 1_700_000_000_000;
    const token = createSessionToken("user-maya", secret, now);

    expect(verifySessionToken(token, secret, now + 1000)?.userId).toBe(
      "user-maya"
    );
    expect(verifySessionToken(`${token}x`, secret, now + 1000)).toBeNull();
    expect(verifySessionToken(token, "other-secret-that-is-long", now)).toBeNull();
    expect(
      verifySessionToken(token, secret, now + 8 * 24 * 60 * 60 * 1000)
    ).toBeNull();
  });
});
