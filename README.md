# Ajaia Docs

A lightweight collaborative document editor inspired by Google Docs, built for the **Ajaia AI-Native Full Stack Developer Assignment**.

The focus is depth on core product workflows rather than recreating every Google Docs feature: clean rich-text editing, safe file import, clear ownership and role-based sharing, persistent storage, and fast reviewer ergonomics.

---

## Features

- **Document Creation & Rich-Text Editing** (TipTap v3)
  - Create, inline-rename, edit, autosave (900 ms debounce + `Ctrl+S`/`Cmd+S`), reopen, and delete documents.
  - Formatting toolbar: **Undo/Redo**, **Normal / Heading 1 / Heading 2 / Heading 3**, **Bold**, **Italic**, **Underline**, **Bulleted List**, and **Numbered List**.
  - Explicit save-state feedback (`Saved`, `Unsaved changes`, `Saving…`, `Save failed` with retry) and `beforeunload` guard for unsaved edits.
- **File Upload & Import**
  - Supported formats: **`.txt`**, **`.md`**, and **`.docx`** (max **5 MB** per file; empty files and invalid/disguised `.docx` files are rejected cleanly).
  - Uploaded files are converted server-side into a **new editable document**, sanitized against XSS (`sanitize-html`), and tagged with the source filename.
- **Sharing & Access Control**
  - Every document has an explicit **Owner** and optional collaborator shares (`editor` or `viewer`).
  - Document library clearly separates **All documents**, **Owned by me**, and **Shared with me**, with high-contrast badges (`Owned`, `Shared · Editor`, `Shared · Viewer`).
  - Owners can share by selecting a teammate or typing an email, switch roles (`Editor` ↔ `Viewer`), or revoke access.
  - Permissions are enforced **server-side** on every route: viewers get `403` on edits and a read-only editor UI; only owners can delete or manage shares.
- **Persistence**
  - **Production (Vercel + Supabase / Neon):** Set `DATABASE_URL` to use PostgreSQL via `pg`. Tables and demo seed data initialize automatically (see [`supabase/schema.sql`](./supabase/schema.sql)).
  - **Zero-config local dev:** If `DATABASE_URL` is unset, the app uses an atomic JSON file store at `data/store.json` (serialized with an in-process async mutex), so reviewers can run the app immediately with no external accounts or keys.

---

## Demo Accounts

All seeded accounts share the password **`demo-password`** (and can be switched in one click from the login screen or the top-right account menu):

| Name | Email | Role | Password |
|---|---|---|---|
| Maya Lin | `maya@ajaia.demo` | Product Lead | `demo-password` |
| Omar Hassan | `omar@ajaia.demo` | Software Engineer | `demo-password` |
| Sara Khalil | `sara@ajaia.demo` | Product Designer | `demo-password` |

**Quick sharing demo:**
1. Sign in as **Maya Lin** and open **Q1 Product Roadmap** (owned by Maya, shared with Omar as `Editor` and Sara as `Viewer`).
2. Use the top-right account menu to switch to **Sara Khalil** → open **Q1 Product Roadmap** to confirm read-only Viewer mode.
3. Switch to **Omar Hassan** → open **Q1 Product Roadmap** to edit, save, refresh, and confirm persistence (and notice Omar cannot delete or manage shares).

You can also create a brand-new account using the **Create account** tab on `/login`.

---

## Local Setup & Run

**Requirements:** Node.js 18+ (tested on Node v26.15.1) and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. No `.env` file is required for local development.

> **PowerShell note on Windows:** If script execution policy blocks `npm`, use `npm.cmd` (e.g., `npm.cmd install`, `npm.cmd run dev`).

### Optional Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local` if connecting to PostgreSQL:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production | PostgreSQL connection string (Supabase Postgres / Neon). Leave unset locally for `data/store.json`. |
| `SESSION_SECRET` | Production | Random 32+ byte secret for signing HMAC-SHA256 session cookies (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). |
| `DATABASE_SSL` | Optional | Set to `true` if a local Postgres host requires SSL. |

---

## Quality Checks & Tests

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest automated suite (9 tests)
npm run build       # Production build (Next.js 16 Turbopack)
```

Test coverage (`tests/`):
- `tests/import-file.test.ts` — `.txt` paragraph conversion & HTML escaping, `.md` formatting & XSS stripping, unsupported extensions, empty/oversized files, and disguised non-zip `.docx` rejection.
- `tests/store-and-auth.test.ts` — persistence across store reloads, HTML sanitization, owner/editor/viewer/revoked access boundaries, self-share & unknown-user errors, `scrypt` password hashing, and HMAC session signing/tamper/expiry verification.

---

## Deploying to Vercel + Supabase (Free Tier)

1. Push this repo to GitHub.
2. Create a free project on [Supabase](https://supabase.com) (or [Neon](https://neon.tech)) and copy its pooled PostgreSQL `DATABASE_URL`.
   - Tables and seeded demo users auto-initialize on the first request. Optionally, you can run `supabase/schema.sql` in the SQL Editor ahead of time.
3. Import the GitHub repo in [Vercel](https://vercel.com) (free Hobby plan).
4. Add environment variables in Vercel Project Settings:
   - `DATABASE_URL` = your Supabase/Neon pooled connection string
   - `SESSION_SECRET` = a strong random hex string
5. Deploy and verify `GET /api/health` returns `{"ok": true, "storageMode": "postgres", ...}`.

---

## Supported File Types & Limits

- **Import formats:** `.txt` (UTF-8 plain text), `.md` (GitHub-flavored Markdown via `marked`), `.docx` (Word documents via `mammoth`, verified with ZIP magic bytes).
- **Limits:** 5 MB max upload, 160-character titles, 500 KB max sanitized HTML per document.
- **Not supported (intentionally out of scope):** PDF import, embedded images/tables inside `.docx`, real-time multi-cursor editing, inline comments, and version history. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for rationale.
