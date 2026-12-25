"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Database,
  FilePlus2,
  FileText,
  FileUp,
  Loader2,
  Search,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/format";
import { DocumentSummary, PublicUser } from "@/lib/types";
import { AccountMenu } from "./AccountMenu";
import { Avatar } from "./Avatar";
import { ImportModal } from "./ImportModal";
import { RoleBadge } from "./RoleBadge";

type FilterTab = "all" | "owned" | "shared";

interface DashboardClientProps {
  user: PublicUser;
  initialDocuments: DocumentSummary[];
  storageMode: "postgres" | "file";
}

export function DashboardClient({
  user,
  initialDocuments,
  storageMode,
}: DashboardClientProps) {
  const router = useRouter();
  const [documents, setDocuments] = useState(initialDocuments);
  const [tab, setTab] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const owned = documents.filter((d) => d.accessRole === "owner").length;
    return {
      all: documents.length,
      owned,
      shared: documents.length - owned,
    };
  }, [documents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (tab === "owned" && doc.accessRole !== "owner") return false;
      if (tab === "shared" && doc.accessRole === "owner") return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.owner.name.toLowerCase().includes(q) ||
        doc.snippet.toLowerCase().includes(q)
      );
    });
  }, [documents, tab, query]);

  const handleCreate = async () => {
    setBannerError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Document",
          contentHtml: "<p></p>",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || "Failed to create document.");
        return;
      }
      router.push(`/docs/${data.document.id}`);
    } catch {
      setBannerError("Network error while creating document.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (doc: DocumentSummary) => {
    const confirmed = window.confirm(
      `Delete "${doc.title}"? This removes it for you and anyone it is shared with.`
    );
    if (!confirmed) return;

    setBannerError(null);
    setDeletingId(doc.id);
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error || "Could not delete document.");
        return;
      }
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
    } catch {
      setBannerError("Network error while deleting document.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                Ajaia Docs
              </span>
              <span className="ml-2 hidden items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 sm:inline-flex">
                <Database className="h-2.5 w-2.5" />
                {storageMode === "postgres" ? "PostgreSQL" : "Local Store"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FilePlus2 className="h-4 w-4" />
              )}
              <span>New doc</span>
            </button>
            <AccountMenu user={user} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Documents
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Signed in as <strong className="text-slate-700">{user.name}</strong>{" "}
              · Import <code className="rounded bg-slate-200/60 px-1 py-0.5 text-xs">.txt</code>,{" "}
              <code className="rounded bg-slate-200/60 px-1 py-0.5 text-xs">.md</code>, or{" "}
              <code className="rounded bg-slate-200/60 px-1 py-0.5 text-xs">.docx</code> files directly into editable docs.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documents…"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          {(
            [
              { id: "all", label: "All documents", count: counts.all },
              { id: "owned", label: "Owned by me", count: counts.owned },
              { id: "shared", label: "Shared with me", count: counts.shared },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {item.id === "shared" && <Users className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        {bannerError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {bannerError}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              {query.trim()
                ? "No matching documents"
                : tab === "shared"
                  ? "No documents shared with you yet"
                  : "No documents yet"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {query.trim()
                ? "Try a different search query or switch filters."
                : tab === "shared"
                  ? "Switch demo accounts from the top-right menu to share a doc with yourself."
                  : "Create a blank document or import a .txt, .md, or .docx file to get started."}
            </p>
            {tab !== "shared" && !query.trim() && (
              <div className="mt-5 flex justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCreate()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <FilePlus2 className="h-4 w-4" />
                  New document
                </button>
                <button
                  type="button"
                  onClick={() => setShowImport(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileUp className="h-4 w-4" />
                  Import file
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((doc) => (
              <article
                key={doc.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-sm"
              >
                <Link href={`/docs/${doc.id}`} className="block flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <RoleBadge role={doc.accessRole} />
                    {doc.shareCount > 0 && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-400"
                        title={`Shared with ${doc.shareCount} ${doc.shareCount === 1 ? "person" : "people"}`}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        {doc.shareCount}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 line-clamp-1 text-base font-semibold text-slate-900 group-hover:text-blue-700">
                    {doc.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-500">
                    {doc.snippet}
                  </p>
                  {doc.sourceFilename && (
                    <p className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      <FileUp className="h-3 w-3" />
                      {doc.sourceFilename}
                    </p>
                  )}
                </Link>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar
                      name={doc.owner.name}
                      color={doc.owner.avatarColor}
                      size="sm"
                    />
                    <div className="min-w-0 text-xs">
                      <p className="truncate font-medium text-slate-700">
                        {doc.accessRole === "owner" ? "You" : doc.owner.name}
                      </p>
                      <p className="text-slate-400">
                        Updated {formatRelativeTime(doc.updatedAt)}
                      </p>
                    </div>
                  </div>

                  {doc.accessRole === "owner" && (
                    <button
                      type="button"
                      disabled={deletingId === doc.id}
                      onClick={() => void handleDelete(doc)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      title="Delete document"
                      aria-label={`Delete ${doc.title}`}
                    >
                      {deletingId === doc.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={(doc) => {
            setShowImport(false);
            router.push(`/docs/${doc.id}`);
          }}
        />
      )}
    </div>
  );
}
