import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { htmlToSnippet, sanitizeDocumentHtml } from "./sanitize";
import { buildSeedData, SeedData } from "./seed";
import {
  DocumentAccessRole,
  DocumentDetail,
  DocumentSummary,
  PublicUser,
  ShareDetail,
  SharePermission,
  ShareRecord,
  StoredDocument,
  StoredUser,
  toPublicUser,
} from "./types";

export class AppError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

export interface DocumentStore {
  mode: "postgres" | "file";
  listUsers(): Promise<PublicUser[]>;
  getUserById(id: string): Promise<StoredUser | null>;
  getUserByEmail(email: string): Promise<StoredUser | null>;
  createUser(input: {
    name: string;
    email: string;
    roleTitle?: string;
    passwordHash: string;
  }): Promise<StoredUser>;
  listDocumentsForUser(userId: string): Promise<DocumentSummary[]>;
  getDocumentForUser(
    docId: string,
    userId: string
  ): Promise<DocumentDetail | null>;
  createDocument(input: {
    ownerId: string;
    title: string;
    contentHtml: string;
    sourceFilename?: string | null;
  }): Promise<DocumentDetail>;
  updateDocument(input: {
    docId: string;
    userId: string;
    title?: string;
    contentHtml?: string;
  }): Promise<DocumentDetail>;
  deleteDocument(docId: string, userId: string): Promise<void>;
  upsertShare(input: {
    docId: string;
    ownerId: string;
    targetEmail: string;
    permission: SharePermission;
  }): Promise<ShareDetail[]>;
  revokeShare(input: {
    docId: string;
    ownerId: string;
    targetUserId: string;
  }): Promise<ShareDetail[]>;
}

const AVATAR_COLORS = ["#2563EB", "#0D9488", "#D97706", "#7C3AED", "#DB2777"];

function pickAvatarColor(email: string): string {
  let sum = 0;
  for (let i = 0; i < email.length; i += 1) {
    sum += email.charCodeAt(i);
  }
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

/**
 * Atomic JSON file-backed store used automatically when DATABASE_URL is unset.
 * Ensures zero-config local evaluation and deterministic automated testing on any Node LTS.
 */
export function createFileStore(customFilePath?: string): DocumentStore {
  const filePath =
    customFilePath ||
    process.env.LOCAL_STORE_PATH ||
    path.join(process.cwd(), "data", "store.json");

  let mutex: Promise<void> = Promise.resolve();

  const withLock = async <T>(fn: () => Promise<T>): Promise<T> => {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prev = mutex;
    mutex = prev.then(() => next);
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  };

  const readState = async (): Promise<SeedData> => {
    try {
      const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, "utf8");
      const parsed = JSON.parse(raw) as SeedData;
      if (
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.documents) &&
        Array.isArray(parsed.shares)
      ) {
        return parsed;
      }
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
    const seeded = buildSeedData();
    await writeState(seeded);
    return seeded;
  };

  const writeState = async (state: SeedData): Promise<void> => {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), "utf8");
    await fs.rename(tmpPath, filePath);
  };

  const buildDetail = (
    state: SeedData,
    doc: StoredDocument,
    accessRole: DocumentAccessRole
  ): DocumentDetail => {
    const owner = state.users.find((u) => u.id === doc.ownerId);
    if (!owner) {
      throw new AppError("Document owner not found.", 500);
    }
    const shares: ShareDetail[] = state.shares
      .filter((s) => s.documentId === doc.id)
      .map((s) => {
        const user = state.users.find((u) => u.id === s.userId);
        return user ? { ...s, user: toPublicUser(user) } : null;
      })
      .filter((s): s is ShareDetail => s !== null)
      .sort((a, b) => a.user.name.localeCompare(b.user.name));

    return {
      id: doc.id,
      title: doc.title,
      snippet: htmlToSnippet(doc.contentHtml),
      contentHtml: doc.contentHtml,
      ownerId: doc.ownerId,
      owner: toPublicUser(owner),
      accessRole,
      sourceFilename: doc.sourceFilename,
      shareCount: shares.length,
      shares,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  };

  const resolveRole = (
    state: SeedData,
    doc: StoredDocument,
    userId: string
  ): DocumentAccessRole | null => {
    if (doc.ownerId === userId) return "owner";
    const share = state.shares.find(
      (s) => s.documentId === doc.id && s.userId === userId
    );
    return share ? share.permission : null;
  };

  return {
    mode: "file",

    async listUsers() {
      return withLock(async () => {
        const state = await readState();
        return state.users
          .map(toPublicUser)
          .sort((a, b) => a.name.localeCompare(b.name));
      });
    },

    async getUserById(id) {
      return withLock(async () => {
        const state = await readState();
        return state.users.find((u) => u.id === id) ?? null;
      });
    },

    async getUserByEmail(email) {
      return withLock(async () => {
        const state = await readState();
        const normalized = email.trim().toLowerCase();
        return (
          state.users.find((u) => u.email.toLowerCase() === normalized) ?? null
        );
      });
    },

    async createUser({ name, email, roleTitle, passwordHash }) {
      return withLock(async () => {
        const state = await readState();
        const normalized = email.trim().toLowerCase();
        if (state.users.some((u) => u.email.toLowerCase() === normalized)) {
          throw new AppError("An account with this email already exists.", 409);
        }
        const user: StoredUser = {
          id: makeId("user"),
          name: name.trim(),
          email: normalized,
          roleTitle: roleTitle?.trim() || "Team Member",
          passwordHash,
          avatarColor: pickAvatarColor(normalized),
          createdAt: new Date().toISOString(),
        };
        state.users.push(user);
        await writeState(state);
        return user;
      });
    },

    async listDocumentsForUser(userId) {
      return withLock(async () => {
        const state = await readState();
        const userById = new Map(state.users.map((u) => [u.id, u]));
        const items: DocumentSummary[] = [];

        for (const doc of state.documents) {
          const role = resolveRole(state, doc, userId);
          if (!role) continue;
          const owner = userById.get(doc.ownerId);
          if (!owner) continue;
          const shareCount = state.shares.filter(
            (s) => s.documentId === doc.id
          ).length;

          items.push({
            id: doc.id,
            title: doc.title,
            snippet: htmlToSnippet(doc.contentHtml),
            ownerId: doc.ownerId,
            owner: toPublicUser(owner),
            accessRole: role,
            sourceFilename: doc.sourceFilename,
            shareCount,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
          });
        }

        return items.sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
    },

    async getDocumentForUser(docId, userId) {
      return withLock(async () => {
        const state = await readState();
        const doc = state.documents.find((d) => d.id === docId);
        if (!doc) return null;
        const role = resolveRole(state, doc, userId);
        if (!role) return null;
        return buildDetail(state, doc, role);
      });
    },

    async createDocument({ ownerId, title, contentHtml, sourceFilename }) {
      return withLock(async () => {
        const state = await readState();
        const now = new Date().toISOString();
        const doc: StoredDocument = {
          id: makeId("doc"),
          ownerId,
          title: title.trim() || "Untitled Document",
          contentHtml: sanitizeDocumentHtml(contentHtml) || "<p></p>",
          sourceFilename: sourceFilename ?? null,
          createdAt: now,
          updatedAt: now,
        };
        state.documents.push(doc);
        await writeState(state);
        return buildDetail(state, doc, "owner");
      });
    },

    async updateDocument({ docId, userId, title, contentHtml }) {
      return withLock(async () => {
        const state = await readState();
        const doc = state.documents.find((d) => d.id === docId);
        if (!doc) {
          throw new AppError("Document not found.", 404);
        }
        const role = resolveRole(state, doc, userId);
        if (!role) {
          throw new AppError("You do not have access to this document.", 403);
        }
        if (role === "viewer") {
          throw new AppError(
            "Viewers have read-only access and cannot edit this document.",
            403
          );
        }
        if (title !== undefined) {
          doc.title = title.trim();
        }
        if (contentHtml !== undefined) {
          doc.contentHtml = sanitizeDocumentHtml(contentHtml) || "<p></p>";
        }
        doc.updatedAt = new Date().toISOString();
        await writeState(state);
        return buildDetail(state, doc, role);
      });
    },

    async deleteDocument(docId, userId) {
      return withLock(async () => {
        const state = await readState();
        const index = state.documents.findIndex((d) => d.id === docId);
        if (index === -1) {
          throw new AppError("Document not found.", 404);
        }
        const doc = state.documents[index];
        if (doc.ownerId !== userId) {
          throw new AppError("Only the document owner can delete it.", 403);
        }
        state.documents.splice(index, 1);
        state.shares = state.shares.filter((s) => s.documentId !== docId);
        await writeState(state);
      });
    },

    async upsertShare({ docId, ownerId, targetEmail, permission }) {
      return withLock(async () => {
        const state = await readState();
        const doc = state.documents.find((d) => d.id === docId);
        if (!doc) {
          throw new AppError("Document not found.", 404);
        }
        if (doc.ownerId !== ownerId) {
          throw new AppError("Only the document owner can manage sharing.", 403);
        }
        const normalized = targetEmail.trim().toLowerCase();
        const target = state.users.find(
          (u) => u.email.toLowerCase() === normalized
        );
        if (!target) {
          throw new AppError(
            `No account found for ${normalized}. Ask them to sign up first or pick a seeded teammate.`,
            404
          );
        }
        if (target.id === ownerId) {
          throw new AppError("You already own this document.", 400);
        }

        const existing = state.shares.find(
          (s) => s.documentId === docId && s.userId === target.id
        );
        if (existing) {
          existing.permission = permission;
        } else {
          const share: ShareRecord = {
            id: makeId("share"),
            documentId: docId,
            userId: target.id,
            permission,
            createdAt: new Date().toISOString(),
          };
          state.shares.push(share);
        }
        await writeState(state);
        return buildDetail(state, doc, "owner").shares;
      });
    },

    async revokeShare({ docId, ownerId, targetUserId }) {
      return withLock(async () => {
        const state = await readState();
        const doc = state.documents.find((d) => d.id === docId);
        if (!doc) {
          throw new AppError("Document not found.", 404);
        }
        if (doc.ownerId !== ownerId) {
          throw new AppError("Only the document owner can manage sharing.", 403);
        }
        const before = state.shares.length;
        state.shares = state.shares.filter(
          (s) => !(s.documentId === docId && s.userId === targetUserId)
        );
        if (state.shares.length === before) {
          throw new AppError("Share entry not found.", 404);
        }
        await writeState(state);
        return buildDetail(state, doc, "owner").shares;
      });
    },
  };
}

/**
 * PostgreSQL-backed store (Supabase Postgres / Neon / any Postgres 14+).
 * Activated automatically whenever DATABASE_URL is configured.
 */
function createPostgresStore(connectionString: string): DocumentStore {
  const needsSsl =
    process.env.DATABASE_SSL === "true" ||
    (!connectionString.includes("localhost") &&
      !connectionString.includes("127.0.0.1"));

  const pool = new Pool({
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    max: 5,
  });

  let initPromise: Promise<void> | null = null;

  const ensureInitialized = async (): Promise<void> => {
    if (!initPromise) {
      initPromise = (async () => {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            role_title TEXT NOT NULL DEFAULT 'Team Member',
            password_hash TEXT NOT NULL,
            avatar_color TEXT NOT NULL DEFAULT '#2563EB',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            content_html TEXT NOT NULL DEFAULT '',
            source_filename TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE INDEX IF NOT EXISTS idx_documents_owner_id ON documents(owner_id);
          CREATE INDEX IF NOT EXISTS idx_documents_updated_at ON documents(updated_at DESC);

          CREATE TABLE IF NOT EXISTS document_shares (
            id TEXT PRIMARY KEY,
            document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            permission TEXT NOT NULL CHECK (permission IN ('viewer', 'editor')),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (document_id, user_id)
          );

          CREATE INDEX IF NOT EXISTS idx_document_shares_user_id ON document_shares(user_id);
          CREATE INDEX IF NOT EXISTS idx_document_shares_document_id ON document_shares(document_id);
        `);

        const { rows } = await pool.query<{ count: string }>(
          "SELECT COUNT(*)::text AS count FROM users"
        );
        if (Number(rows[0]?.count ?? 0) === 0) {
          const seeded = buildSeedData();
          for (const u of seeded.users) {
            await pool.query(
              `INSERT INTO users (id, name, email, role_title, password_hash, avatar_color, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`,
              [
                u.id,
                u.name,
                u.email,
                u.roleTitle,
                u.passwordHash,
                u.avatarColor,
                u.createdAt,
              ]
            );
          }
          for (const d of seeded.documents) {
            await pool.query(
              `INSERT INTO documents (id, owner_id, title, content_html, source_filename, created_at, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`,
              [
                d.id,
                d.ownerId,
                d.title,
                d.contentHtml,
                d.sourceFilename,
                d.createdAt,
                d.updatedAt,
              ]
            );
          }
          for (const s of seeded.shares) {
            await pool.query(
              `INSERT INTO document_shares (id, document_id, user_id, permission, created_at)
               VALUES ($1, $2, $3, $4, $5) ON CONFLICT (document_id, user_id) DO NOTHING`,
              [s.id, s.documentId, s.userId, s.permission, s.createdAt]
            );
          }
        }
      })().catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    return initPromise;
  };

  type UserRow = {
    id: string;
    name: string;
    email: string;
    role_title: string;
    password_hash: string;
    avatar_color: string;
    created_at: Date | string;
  };

  const mapUser = (row: UserRow): StoredUser => ({
    id: row.id,
    name: row.name,
    email: row.email,
    roleTitle: row.role_title,
    passwordHash: row.password_hash,
    avatarColor: row.avatar_color,
    createdAt: new Date(row.created_at).toISOString(),
  });

  const mapPublicUser = (row: {
    owner_id?: string;
    id?: string;
    owner_name?: string;
    name?: string;
    owner_email?: string;
    email?: string;
    owner_role_title?: string;
    role_title?: string;
    owner_avatar_color?: string;
    avatar_color?: string;
    owner_created_at?: Date | string;
    created_at?: Date | string;
  }): PublicUser => ({
    id: (row.owner_id ?? row.id) as string,
    name: (row.owner_name ?? row.name) as string,
    email: (row.owner_email ?? row.email) as string,
    roleTitle: (row.owner_role_title ?? row.role_title) as string,
    avatarColor: (row.owner_avatar_color ?? row.avatar_color) as string,
    createdAt: new Date((row.owner_created_at ?? row.created_at) as string | Date).toISOString(),
  });

  const listSharesForDoc = async (docId: string): Promise<ShareDetail[]> => {
    const res = await pool.query(
      `SELECT s.id, s.document_id, s.user_id, s.permission, s.created_at,
              u.name, u.email, u.role_title, u.avatar_color, u.created_at AS user_created_at
       FROM document_shares s
       JOIN users u ON u.id = s.user_id
       WHERE s.document_id = $1
       ORDER BY u.name ASC`,
      [docId]
    );
    return res.rows.map((r) => ({
      id: r.id,
      documentId: r.document_id,
      userId: r.user_id,
      permission: r.permission as SharePermission,
      createdAt: new Date(r.created_at).toISOString(),
      user: {
        id: r.user_id,
        name: r.name,
        email: r.email,
        roleTitle: r.role_title,
        avatarColor: r.avatar_color,
        createdAt: new Date(r.user_created_at).toISOString(),
      },
    }));
  };

  const loadDocumentDetail = async (
    docId: string,
    userId: string
  ): Promise<DocumentDetail | null> => {
    const res = await pool.query(
      `SELECT d.id, d.owner_id, d.title, d.content_html, d.source_filename, d.created_at, d.updated_at,
              u.name AS owner_name, u.email AS owner_email, u.role_title AS owner_role_title,
              u.avatar_color AS owner_avatar_color, u.created_at AS owner_created_at,
              s.permission AS share_permission
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $2
       WHERE d.id = $1 AND (d.owner_id = $2 OR s.user_id IS NOT NULL)`,
      [docId, userId]
    );
    const row = res.rows[0];
    if (!row) return null;

    const shares = await listSharesForDoc(docId);
    const accessRole: DocumentAccessRole =
      row.owner_id === userId ? "owner" : (row.share_permission as SharePermission);

    return {
      id: row.id,
      title: row.title,
      snippet: htmlToSnippet(row.content_html),
      contentHtml: row.content_html,
      ownerId: row.owner_id,
      owner: mapPublicUser(row),
      accessRole,
      sourceFilename: row.source_filename,
      shareCount: shares.length,
      shares,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  };

  return {
    mode: "postgres",

    async listUsers() {
      await ensureInitialized();
      const res = await pool.query<UserRow>(
        "SELECT * FROM users ORDER BY name ASC"
      );
      return res.rows.map((r) => toPublicUser(mapUser(r)));
    },

    async getUserById(id) {
      await ensureInitialized();
      const res = await pool.query<UserRow>(
        "SELECT * FROM users WHERE id = $1",
        [id]
      );
      return res.rows[0] ? mapUser(res.rows[0]) : null;
    },

    async getUserByEmail(email) {
      await ensureInitialized();
      const res = await pool.query<UserRow>(
        "SELECT * FROM users WHERE LOWER(email) = LOWER($1)",
        [email.trim()]
      );
      return res.rows[0] ? mapUser(res.rows[0]) : null;
    },

    async createUser({ name, email, roleTitle, passwordHash }) {
      await ensureInitialized();
      const normalized = email.trim().toLowerCase();
      try {
        const res = await pool.query<UserRow>(
          `INSERT INTO users (id, name, email, role_title, password_hash, avatar_color)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING *`,
          [
            makeId("user"),
            name.trim(),
            normalized,
            roleTitle?.trim() || "Team Member",
            passwordHash,
            pickAvatarColor(normalized),
          ]
        );
        return mapUser(res.rows[0]);
      } catch (err) {
        if ((err as { code?: string }).code === "23505") {
          throw new AppError("An account with this email already exists.", 409);
        }
        throw err;
      }
    },

    async listDocumentsForUser(userId) {
      await ensureInitialized();
      const res = await pool.query(
        `SELECT d.id, d.owner_id, d.title, d.content_html, d.source_filename, d.created_at, d.updated_at,
                u.name AS owner_name, u.email AS owner_email, u.role_title AS owner_role_title,
                u.avatar_color AS owner_avatar_color, u.created_at AS owner_created_at,
                s.permission AS share_permission,
                (SELECT COUNT(*)::int FROM document_shares sc WHERE sc.document_id = d.id) AS share_count
         FROM documents d
         JOIN users u ON u.id = d.owner_id
         LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $1
         WHERE d.owner_id = $1 OR s.user_id IS NOT NULL
         ORDER BY d.updated_at DESC`,
        [userId]
      );

      return res.rows.map((row) => ({
        id: row.id,
        title: row.title,
        snippet: htmlToSnippet(row.content_html),
        ownerId: row.owner_id,
        owner: mapPublicUser(row),
        accessRole:
          row.owner_id === userId
            ? "owner"
            : (row.share_permission as SharePermission),
        sourceFilename: row.source_filename,
        shareCount: row.share_count,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
      }));
    },

    async getDocumentForUser(docId, userId) {
      await ensureInitialized();
      return loadDocumentDetail(docId, userId);
    },

    async createDocument({ ownerId, title, contentHtml, sourceFilename }) {
      await ensureInitialized();
      const id = makeId("doc");
      const cleaned = sanitizeDocumentHtml(contentHtml) || "<p></p>";
      await pool.query(
        `INSERT INTO documents (id, owner_id, title, content_html, source_filename)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          id,
          ownerId,
          title.trim() || "Untitled Document",
          cleaned,
          sourceFilename ?? null,
        ]
      );
      const created = await loadDocumentDetail(id, ownerId);
      if (!created) throw new AppError("Failed to create document.", 500);
      return created;
    },

    async updateDocument({ docId, userId, title, contentHtml }) {
      await ensureInitialized();
      const existing = await loadDocumentDetail(docId, userId);
      if (!existing) {
        const existsRes = await pool.query(
          "SELECT 1 FROM documents WHERE id = $1",
          [docId]
        );
        if (existsRes.rows.length === 0) {
          throw new AppError("Document not found.", 404);
        }
        throw new AppError("You do not have access to this document.", 403);
      }
      if (existing.accessRole === "viewer") {
        throw new AppError(
          "Viewers have read-only access and cannot edit this document.",
          403
        );
      }

      const nextTitle = title !== undefined ? title.trim() : existing.title;
      const nextHtml =
        contentHtml !== undefined
          ? sanitizeDocumentHtml(contentHtml) || "<p></p>"
          : existing.contentHtml;

      await pool.query(
        `UPDATE documents SET title = $1, content_html = $2, updated_at = NOW() WHERE id = $3`,
        [nextTitle, nextHtml, docId]
      );
      const updated = await loadDocumentDetail(docId, userId);
      if (!updated) throw new AppError("Document not found.", 404);
      return updated;
    },

    async deleteDocument(docId, userId) {
      await ensureInitialized();
      const res = await pool.query<{ owner_id: string }>(
        "SELECT owner_id FROM documents WHERE id = $1",
        [docId]
      );
      if (res.rows.length === 0) {
        throw new AppError("Document not found.", 404);
      }
      if (res.rows[0].owner_id !== userId) {
        throw new AppError("Only the document owner can delete it.", 403);
      }
      await pool.query("DELETE FROM documents WHERE id = $1", [docId]);
    },

    async upsertShare({ docId, ownerId, targetEmail, permission }) {
      await ensureInitialized();
      const docRes = await pool.query<{ owner_id: string }>(
        "SELECT owner_id FROM documents WHERE id = $1",
        [docId]
      );
      if (docRes.rows.length === 0) {
        throw new AppError("Document not found.", 404);
      }
      if (docRes.rows[0].owner_id !== ownerId) {
        throw new AppError("Only the document owner can manage sharing.", 403);
      }
      const normalized = targetEmail.trim().toLowerCase();
      const userRes = await pool.query<{ id: string }>(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
        [normalized]
      );
      if (userRes.rows.length === 0) {
        throw new AppError(
          `No account found for ${normalized}. Ask them to sign up first or pick a seeded teammate.`,
          404
        );
      }
      const targetUserId = userRes.rows[0].id;
      if (targetUserId === ownerId) {
        throw new AppError("You already own this document.", 400);
      }
      await pool.query(
        `INSERT INTO document_shares (id, document_id, user_id, permission)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (document_id, user_id)
         DO UPDATE SET permission = EXCLUDED.permission`,
        [makeId("share"), docId, targetUserId, permission]
      );
      return listSharesForDoc(docId);
    },

    async revokeShare({ docId, ownerId, targetUserId }) {
      await ensureInitialized();
      const docRes = await pool.query<{ owner_id: string }>(
        "SELECT owner_id FROM documents WHERE id = $1",
        [docId]
      );
      if (docRes.rows.length === 0) {
        throw new AppError("Document not found.", 404);
      }
      if (docRes.rows[0].owner_id !== ownerId) {
        throw new AppError("Only the document owner can manage sharing.", 403);
      }
      const deleted = await pool.query(
        "DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2",
        [docId, targetUserId]
      );
      if (deleted.rowCount === 0) {
        throw new AppError("Share entry not found.", 404);
      }
      return listSharesForDoc(docId);
    },
  };
}

const globalForStore = globalThis as unknown as {
  __ajaiaStore?: DocumentStore;
};

export function getStore(): DocumentStore {
  if (!globalForStore.__ajaiaStore) {
    // Fallback to lowercase database_url when Vercel env var was created without uppercase casing.
    const databaseUrl = (
      process.env.DATABASE_URL || process.env.database_url
    )?.trim();
    globalForStore.__ajaiaStore = databaseUrl
      ? createPostgresStore(databaseUrl)
      : createFileStore();
  }
  return globalForStore.__ajaiaStore;
}
