# AI-Native Workflow Note — Ajaia Docs

## Tools Used

- **Antigravity (Gemini Helium)** — interactive architecture scoping, code generation, test authoring, build verification, and documentation drafting inside the workspace.

*(Update this list before submission if you use additional tools during recording or deployment, e.g., Vercel AI/CLI checks or manual review tools.)*

---

## Where AI Materially Sped Up Work

1. **Vertical-slice scaffolding & boilerplate:** Generated the Next.js 16 App Router configuration, Zod schemas, REST API handlers, and Tailwind v4 UI components in parallel, freeing time for UX polish and edge-case verification.
2. **Dual-backend repository implementation:** Quickly built the shared `DocumentStore` contract with both the PostgreSQL (`pg`) adapter and the mutex-serialized atomic local JSON store (`data/store.json`), keeping zero-config local evaluation aligned with durable cloud deployment.
3. **Automated verification:** Drafted focused Vitest suites for file-import validation, XSS sanitization, access-control boundaries (owner vs. editor vs. viewer vs. revoked), password hashing, and session token integrity.

---

## What Was Changed, Fixed, or Rejected

Engineering judgment stayed in the loop — several default/first-pass ideas were actively caught and changed:

1. **TipTap v2 → TipTap v3 + removing duplicate `Underline` extension:**
   - Rather than blindly installing TipTap v2 alongside React 19 (peer-dependency friction) and registering `@tiptap/extension-underline` twice, we checked the installed `@tiptap/starter-kit` v3.35.3 type definitions, confirmed `underline` is already bundled inside `StarterKit`, and removed the duplicate registration.
2. **Turbopack dynamic filesystem tracing warning:**
   - The first `next build` succeeded, but Turbopack warned that `fs.readFile(filePath)` in `src/lib/store.ts` would trace the entire project directory into serverless bundles. We scoped it cleanly with `/*turbopackIgnore: true*/` so production deployments stay small and fast.
3. **Cookie `Secure` flag on local `next start` vs. Vercel HTTPS:**
   - The initial cookie helper used `secure: process.env.NODE_ENV === "production"`, which would break HTTP clients hitting a local `npm run build && npm start` server on `http://localhost:3000`. We replaced it with protocol-aware detection (`x-forwarded-proto === "https"`, `https://` request URL, or `VERCEL === "1"`).
4. **Scoped out premature complexity:**
   - Rejected adding WebSockets/Yjs CRDT real-time sync, Supabase Auth lock-in, email invite SMTP setup, and PDF export during the core 4–6 hour build so that document editing, sanitization, file import, and role-based sharing could be solid end to end.
5. **Security hardening over naïve defaults:**
   - Added explicit server-side authorization checks on every route, `scrypt` per-user salted password hashing with `timingSafeEqual`, `.docx` ZIP magic-byte verification (`PK\x03\x04`), and `sanitize-html` allowlisting instead of trusting client-sent HTML or `.md`/`.docx` output.

---

## How Correctness, UX, and Reliability Were Verified

1. **Static type safety:** `npm run typecheck` (`tsc --noEmit`) passed cleanly with zero errors.
2. **Automated tests:** `npm test` (Vitest) passed all 9 unit/integration tests covering import parsing, XSS neutralization, persistence across store reloads, owner/editor/viewer/revoked authorization, password hashing, and session tampering/expiry.
3. **Production build:** `npm run build` compiled all App Router pages and API handlers cleanly with Next.js 16.5.3 (Turbopack).
4. **Runtime smoke checks:** Tested live HTTP flows (health check, login, create/update/reopen, viewer 403 rejection, share/revoke, `.md` import, delete) against the production build to confirm end-to-end behavior.
5. **Manual browser QA checklist (run before recording walkthrough):** Verify keyboard shortcuts (`Ctrl+S`), toolbar active states, viewer read-only banner, account switching (`Maya` → `Omar` → `Sara`), real `.docx` upload, and empty-title blur rollback.
