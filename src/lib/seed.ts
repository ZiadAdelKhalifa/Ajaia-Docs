import { hashPassword } from "./password";
import {
  DEMO_PASSWORD,
  ShareRecord,
  StoredDocument,
  StoredUser,
} from "./types";

export interface SeedData {
  users: StoredUser[];
  documents: StoredDocument[];
  shares: ShareRecord[];
}

export function buildSeedData(): SeedData {
  const baseTime = new Date("2026-12-24T10:00:00.000Z").getTime();
  const iso = (offsetMinutes: number) =>
    new Date(baseTime + offsetMinutes * 60_000).toISOString();

  const users: StoredUser[] = [
    {
      id: "user-maya",
      name: "Maya Lin",
      email: "maya@ajaia.demo",
      roleTitle: "Product Lead",
      passwordHash: hashPassword(DEMO_PASSWORD),
      avatarColor: "#2563EB",
      createdAt: iso(0),
    },
    {
      id: "user-omar",
      name: "Omar Hassan",
      email: "omar@ajaia.demo",
      roleTitle: "Software Engineer",
      passwordHash: hashPassword(DEMO_PASSWORD),
      avatarColor: "#0D9488",
      createdAt: iso(1),
    },
    {
      id: "user-sara",
      name: "Sara Khalil",
      email: "sara@ajaia.demo",
      roleTitle: "Product Designer",
      passwordHash: hashPassword(DEMO_PASSWORD),
      avatarColor: "#D97706",
      createdAt: iso(2),
    },
  ];

  const documents: StoredDocument[] = [
    {
      id: "doc-roadmap",
      ownerId: "user-maya",
      title: "Q1 Product Roadmap",
      contentHtml: [
        "<h1>Q1 Product Roadmap</h1>",
        "<p>This document aligns engineering, design, and product on our <strong>top three priorities</strong> for the upcoming quarter.</p>",
        "<h2>Core Objectives</h2>",
        "<ul>",
        "<li><p><strong>Fast document workflows:</strong> sub-second autosave with clear save-state feedback.</p></li>",
        "<li><p><em>Frictionless onboarding:</em> import existing <u>.txt</u>, <u>.md</u>, and <u>.docx</u> notes in one click.</p></li>",
        "<li><p>Clear ownership and lightweight sharing across product squads.</p></li>",
        "</ul>",
        "<h2>Rollout Plan</h2>",
        "<ol>",
        "<li><p>Ship internal alpha to 3 product pods.</p></li>",
        "<li><p>Gather usability feedback on toolbar clarity and sharing modal.</p></li>",
        "<li><p>Add version history and inline comments in Q2.</p></li>",
        "</ol>",
      ].join(""),
      sourceFilename: null,
      createdAt: iso(10),
      updatedAt: iso(180),
    },
    {
      id: "doc-kickoff",
      ownerId: "user-maya",
      title: "Sprint Kickoff Notes",
      contentHtml: [
        "<h1>Sprint 14 Kickoff</h1>",
        "<p>Private draft before Friday&apos;s team sync.</p>",
        "<h2>Open Questions</h2>",
        "<ul>",
        "<li><p>Should imported Markdown preserve horizontal rules?</p></li>",
        "<li><p>Do viewers need a quick request-edit-access button?</p></li>",
        "</ul>",
      ].join(""),
      sourceFilename: null,
      createdAt: iso(25),
      updatedAt: iso(120),
    },
    {
      id: "doc-api-checklist",
      ownerId: "user-omar",
      title: "API Design Checklist",
      contentHtml: [
        "<h1>API Design Checklist</h1>",
        "<p>Review every new route against these <strong>minimum guardrails</strong> before merging:</p>",
        "<ol>",
        "<li><p>Validate request payloads with explicit size and type bounds.</p></li>",
        "<li><p>Enforce ownership and share permissions server-side (never trust UI state).</p></li>",
        "<li><p>Sanitize user-supplied and imported HTML before persistence.</p></li>",
        "<li><p>Return clear, actionable <u>4xx error messages</u> without leaking stack traces.</p></li>",
        "</ol>",
      ].join(""),
      sourceFilename: "api-checklist.md",
      createdAt: iso(40),
      updatedAt: iso(220),
    },
    {
      id: "doc-ux-spec",
      ownerId: "user-sara",
      title: "Editor UX Spec",
      contentHtml: [
        "<h1>Editor UX Spec</h1>",
        "<p>Focus on a calm, distraction-free writing surface inspired by modern workspace tools.</p>",
        "<ul>",
        "<li><p>Comfortable reading width around <strong>816px</strong> with generous paper margins.</p></li>",
        "<li><p>Explicit status pills for <em>Saved</em>, <em>Saving…</em>, and <em>Viewer (read-only)</em>.</p></li>",
        "<li><p>High-contrast Owned vs. Shared badges in the document library.</p></li>",
        "</ul>",
      ].join(""),
      sourceFilename: null,
      createdAt: iso(55),
      updatedAt: iso(95),
    },
  ];

  const shares: ShareRecord[] = [
    {
      id: "share-roadmap-omar",
      documentId: "doc-roadmap",
      userId: "user-omar",
      permission: "editor",
      createdAt: iso(30),
    },
    {
      id: "share-roadmap-sara",
      documentId: "doc-roadmap",
      userId: "user-sara",
      permission: "viewer",
      createdAt: iso(35),
    },
    {
      id: "share-api-maya",
      documentId: "doc-api-checklist",
      userId: "user-maya",
      permission: "viewer",
      createdAt: iso(60),
    },
  ];

  return { users, documents, shares };
}
