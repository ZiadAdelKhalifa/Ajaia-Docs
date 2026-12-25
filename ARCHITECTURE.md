# Architecture Note — Ajaia Docs

## Goal & Prioritization

Under a 4–6 hour timebox, trying to rebuild Google Docs yields shallow, fragile features. I prioritized a **coherent, trustworthy vertical slice** across all five evaluation pillars:

1. **Responsive editing that feels reliable** — TipTap v3 (ProseMirror-based) instead of raw `contentEditable`, with debounced autosave, `Ctrl+S`, explicit save-state UI, dirty-tab guard, and queued in-flight saves so fast typing never drops the newest edit.
2. **Safe, product-relevant file import** — Turning `.txt`, `.md`, and `.docx` files directly into editable documents is more useful in a docs workflow than passive binary attachments. Every format runs through strict server-side validation and HTML sanitization.
3. **Real server-enforced sharing semantics** — Owner vs. Editor vs. Viewer roles, enforced in API/store logic (never UI-only), paired with 1-click demo account switching so reviewers can validate sharing flows in seconds.
4. **Frictionless persistence (local + cloud)** — One repository interface (`DocumentStore`) backed by PostgreSQL (`pg`) when `DATABASE_URL` is present and an atomic mutex-serialized JSON file (`data/store.json`) locally. Reviewers can run the app with zero external setup while production deployments on Vercel + Supabase get durable Postgres storage.
5. **Security fundamentals** — `scrypt` per-user salted password hashes with `timingSafeEqual`, HMAC-SHA256 signed `HttpOnly` cookies (auto-setting `Secure` over HTTPS/Vercel while working on local HTTP), Zod input validation, and `sanitize-html` allowlisting on both import and save.

---

## System Overview

```text
Browser (Next.js App Router + React 19 + Tailwind CSS v4)
 ├── /login                 Demo switcher + email/password Sign In & Sign Up
 ├── /                      Document library (All / Owned / Shared tabs, Search, Import modal)
 └── /docs/[id]             TipTap v3 rich-text editor, toolbar, save status, Share modal
          │
          ▼  JSON / multipart FormData (HttpOnly HMAC session cookie)
Next.js Route Handlers (/api/**)
 ├── /api/auth/{login,register,logout,me}
 ├── /api/users
 ├── /api/documents                 GET (owned+shared list), POST (create)
 ├── /api/documents/import          POST (.txt/.md/.docx -> sanitized HTML doc)
 ├── /api/documents/[id]            GET, PATCH (owner|editor), DELETE (owner)
 ├── /api/documents/[id]/shares     POST (upsert), DELETE (revoke) — owner only
 └── /api/health                    Storage mode + liveness
          │
          ▼  DocumentStore interface (src/lib/store.ts)
 ├── PostgreSQL via `pg`            (when DATABASE_URL is set — Supabase / Neon)
 └── Atomic JSON file store         (fallback at data/store.json for zero-config local dev)
```

---

## Data Model

Three relational entities (identical semantics in both Postgres and local file store):

- **`users`**: `id`, `name`, `email` (unique, case-insensitive lookup), `role_title`, `password_hash` (`salt:scryptHex`), `avatar_color`, `created_at`.
- **`documents`**: `id`, `owner_id` (FK → `users.id`), `title`, `content_html` (sanitized allowlist HTML), `source_filename` (nullable, set on import), `created_at`, `updated_at`.
- **`document_shares`**: `id`, `document_id` (FK → `documents.id` cascade), `user_id` (FK → `users.id` cascade), `permission` (`'viewer' | 'editor'`), `created_at`, `UNIQUE(document_id, user_id)`.

---

## Key Decisions & Tradeoffs

| Decision | Chosen | Tradeoff Accepted |
|---|---|---|
| **Editor** | TipTap v3 (`StarterKit` + `Placeholder`) | Slightly larger bundle than a `<textarea>`, but gives clean ProseMirror document semantics, undo/redo, active toolbar state, and built-in `underline` support on React 19. |
| **HTML storage** | Allowlisted sanitized HTML (`sanitize-html`) | Simpler than storing ProseMirror JSON + converting on import; trade-off is no collaborative CRDT ops yet. Server sanitization eliminates stored XSS. |
| **Dual storage backend** | `pg` (Postgres) + atomic JSON file store | Maintains two small adapter implementations (~150 lines each) in exchange for zero-config local runs *and* durable serverless Postgres persistence in production. |
| **Auth** | Custom `scrypt` + HMAC cookie session | Avoids locking local reviewers into a Supabase Auth project or paid email verification while still modeling realistic authentication and server-side RBAC. |
| **File import** | `.txt`, `.md` (`marked`), `.docx` (`mammoth`) | Explicitly checks extensions, size (5 MB), non-empty content, and `.docx` ZIP magic bytes (`PK\x03\x04`). Excludes PDF/images to avoid fragile OCR/storage infrastructure. |

---

## What Was Intentionally Deprioritized

- **Real-time multi-user cursors / live sync** (WebSockets + Yjs/CRDTs would consume most of the timebox without improving core single-author editing reliability).
- **Comments & suggestion mode** (high schema + UX surface area).
- **Version history / snapshots** (clear next milestone once core editing stabilizes).
- **PDF / DOCX export** (optional stretch).
- **Email invites for non-existing users** (sharing currently requires an existing seeded or newly signed-up account, keeping reviewer flows self-contained without SMTP dependencies).
- **Rate limiting & CSRF token headers** (mitigated partially via `SameSite=Lax` cookies; production hardening would add middleware rate limiting).

---

## Next 2–4 Hours Roadmap

1. **Unify persistence with Drizzle ORM + migrations** targeting Supabase Postgres (and add optional Row-Level Security policies).
2. **Document Version History** — append-only snapshot table on save + diff/restore drawer.
3. **Export to Markdown / Print-friendly PDF** directly from the editor header.
4. **Playwright E2E tests** covering login → create → format → reload persistence → share → viewer read-only enforcement.
5. **Optimistic concurrency control** (`updatedAt` / `version` column check on `PATCH`) to warn when two editors overwrite each other.
