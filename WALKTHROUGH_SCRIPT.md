# Walkthrough Video Script (3–5 minutes)

Target: ~4 minutes, calm pace, screen-share the live deployed URL.

---

## 0:00 – 0:30 | Intro & Product Scope
- "Hi, I'm Ziad. This is **Ajaia Docs**, a lightweight collaborative document editor I built in a 4–6 hour timebox for the Ajaia assignment."
- "Instead of trying to clone all of Google Docs, I focused deeply on five things: clean rich-text editing, safe file import, real server-enforced sharing, persistent storage, and zero-friction reviewer testing."

## 0:30 – 1:45 | Core User Flow (Edit, Format, Persist)
- Start on `/login` → click **Maya Lin** (1-click demo access; mention password `demo-password` and Sign Up tab).
- Show the **Document Library**: **All / Owned by me / Shared with me** tabs, clear `Owned` vs `Shared · Editor` / `Shared · Viewer` badges, search bar.
- Click **New doc**, rename inline to `Weekly Sync Notes`, test **Heading 1**, **Bold**, **Italic**, **Underline**, **Bulleted list**, and **Numbered list**.
- Point to the live `Saving…` → `Saved` indicator (mention 900 ms debounced autosave + `Ctrl+S`), then **hard-refresh** to prove persistence and formatting survive reload.

## 1:45 – 2:20 | File Upload / Import
- Return to Docs → click **Import**.
- Point out clearly stated supported types: **`.txt`, `.md`, `.docx` (max 5 MB)**.
- Upload a small `.md` (or `.docx`) file → show it opens immediately as an editable document tagged `Imported: <filename>` with headings/lists preserved.
- Briefly mention server-side validation: extension check, 5 MB limit, `.docx` ZIP magic-byte verification, and `sanitize-html` XSS stripping.

## 2:20 – 3:10 | Sharing & Role Enforcement
- Open **Q1 Product Roadmap** (owned by Maya) → open the **Share** modal.
- Show owner + collaborators (`Omar` as Editor, `Sara` as Viewer) and demonstrate changing a role or revoking/adding someone.
- Use the top-right **Switch demo account** menu to switch to **Sara** → open **Q1 Product Roadmap** → show the **read-only viewer banner** and disabled editing (enforced server-side with HTTP `403`, not just hidden UI).
- Switch to **Omar** → edit the document briefly to show `Editor` access works, while delete & share-management remain owner-only.

## 3:10 – 4:15 | Architecture, Deprioritized Scope & AI Workflow
- Briefly show the repo structure (`src/lib/store.ts`, `src/lib/import-file.ts`, `tests/`):
  - **Dual persistence:** PostgreSQL (`pg`) on Vercel + Supabase in production, atomic `data/store.json` locally so reviewers need zero external setup.
  - **Intentionally deprioritized:** Real-time cursors/CRDTs, inline comments, version history, and PDF export — saved for the next iteration so core reliability came first.
  - **AI-Native Workflow:** Used AI to scaffold the vertical slice, dual store, and Vitest suite quickly; manually caught and fixed TipTap v3 duplicate `Underline` registration, Turbopack's dynamic `fs.readFile` tracing warning, and protocol-aware `Secure` cookies for local HTTP vs. Vercel HTTPS.
- Close by mentioning `npm test` (9/9 passing), `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, and `SUBMISSION.md`.
