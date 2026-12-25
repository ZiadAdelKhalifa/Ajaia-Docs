"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  CheckCircle2,
  Eye,
  FileUp,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Redo2,
  Save,
  Share2,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import {
  DocumentDetail,
  MAX_TITLE_LENGTH,
  PublicUser,
  ShareDetail,
} from "@/lib/types";
import { AccountMenu } from "./AccountMenu";
import { Avatar } from "./Avatar";
import { RoleBadge } from "./RoleBadge";
import { ShareModal } from "./ShareModal";

type SaveState = "saved" | "dirty" | "saving" | "error";

interface EditorClientProps {
  user: PublicUser;
  initialDocument: DocumentDetail;
  directory: PublicUser[];
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function EditorClient({
  user,
  initialDocument,
  directory,
}: EditorClientProps) {
  const router = useRouter();
  const isOwner = initialDocument.accessRole === "owner";
  const canEdit = initialDocument.accessRole !== "viewer";

  const [title, setTitle] = useState(initialDocument.title);
  const [shares, setShares] = useState<ShareDetail[]>(initialDocument.shares);
  const [showShare, setShowShare] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [, setToolbarTick] = useState(0);

  const lastSavedRef = useRef({
    title: initialDocument.title,
    contentHtml: initialDocument.contentHtml,
  });
  const latestRef = useRef({
    title: initialDocument.title,
    contentHtml: initialDocument.contentHtml,
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);

  const persistNow = useCallback(async () => {
    if (!canEdit) return;

    const candidateTitle = latestRef.current.title.trim();
    const candidateHtml = latestRef.current.contentHtml;

    if (!candidateTitle) {
      setSaveState("error");
      setSaveError("Document title cannot be empty.");
      return;
    }

    if (
      candidateTitle === lastSavedRef.current.title &&
      candidateHtml === lastSavedRef.current.contentHtml
    ) {
      setSaveState("saved");
      setSaveError(null);
      return;
    }

    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }

    inFlightRef.current = true;
    setSaveState("saving");
    setSaveError(null);

    try {
      const res = await fetch(`/api/documents/${initialDocument.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: candidateTitle,
          contentHtml: candidateHtml,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSaveState("error");
        setSaveError(data.error || "Could not save changes.");
        return;
      }

      lastSavedRef.current = {
        title: data.document.title,
        contentHtml: data.document.contentHtml,
      };
      setSaveState("saved");
      setSaveError(null);
    } catch {
      setSaveState("error");
      setSaveError("Network error while saving. Your edits are still here.");
    } finally {
      inFlightRef.current = false;
      if (queuedRef.current) {
        queuedRef.current = false;
        void persistNow();
      }
    }
  }, [canEdit, initialDocument.id]);

  const scheduleSave = useCallback(() => {
    if (!canEdit) return;
    setSaveState("dirty");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void persistNow();
    }, 900);
  }, [canEdit, persistNow]);

  const editor = useEditor({
    immediatelyRender: false,
    editable: canEdit,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: canEdit
          ? "Start writing your document…"
          : "This document is empty.",
      }),
    ],
    content: initialDocument.contentHtml,
    editorProps: {
      attributes: {
        class: "ajaia-editor",
        spellcheck: "true",
      },
    },
    onCreate: ({ editor: e }) => {
      setWordCount(countWords(e.getText()));
    },
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML();
      latestRef.current.contentHtml = html;
      setWordCount(countWords(e.getText()));
      if (canEdit) {
        scheduleSave();
      }
    },
    onSelectionUpdate: () => {
      setToolbarTick((t) => t + 1);
    },
    onTransaction: () => {
      setToolbarTick((t) => t + 1);
    },
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState === "dirty" || saveState === "saving") {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  useEffect(() => {
    if (!canEdit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (timerRef.current) clearTimeout(timerRef.current);
        void persistNow();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, persistNow]);

  const handleTitleChange = (value: string) => {
    setTitle(value);
    latestRef.current.title = value;
    scheduleSave();
  };

  const handleTitleBlur = () => {
    if (!canEdit) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setTitle(lastSavedRef.current.title);
      latestRef.current.title = lastSavedRef.current.title;
      setSaveError("Title cannot be empty — reverted to last saved name.");
      return;
    }
    if (trimmed !== title) {
      setTitle(trimmed);
      latestRef.current.title = trimmed;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    void persistNow();
  };

  const handleDelete = async () => {
    if (!isOwner) return;
    const confirmed = window.confirm(
      `Delete "${title}"? This removes it for all collaborators.`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/documents/${initialDocument.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSaveError(data.error || "Could not delete document.");
        setDeleting(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setSaveError("Network error while deleting document.");
      setDeleting(false);
    }
  };

  const currentHeadingValue = () => {
    if (!editor) return "p";
    if (editor.isActive("heading", { level: 1 })) return "h1";
    if (editor.isActive("heading", { level: 2 })) return "h2";
    if (editor.isActive("heading", { level: 3 })) return "h3";
    return "p";
  };

  const applyTextStyle = (value: string) => {
    if (!editor || !canEdit) return;
    const chain = editor.chain().focus();
    if (value === "p") {
      chain.setParagraph().run();
    } else if (value === "h1") {
      chain.toggleHeading({ level: 1 }).run();
    } else if (value === "h2") {
      chain.toggleHeading({ level: 2 }).run();
    } else if (value === "h3") {
      chain.toggleHeading({ level: 3 }).run();
    }
  };

  const toolbarBtnClass = (active: boolean) =>
    `inline-flex h-8 w-8 items-center justify-center rounded-md transition ${
      active
        ? "bg-blue-100 text-blue-700"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    } disabled:cursor-not-allowed disabled:opacity-40`;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top workspace header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              title="Back to documents"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Docs</span>
            </Link>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {canEdit ? (
                  <input
                    type="text"
                    value={title}
                    maxLength={MAX_TITLE_LENGTH}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    onBlur={handleTitleBlur}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    aria-label="Document title"
                    className="w-full max-w-md truncate rounded-md border border-transparent px-1.5 py-0.5 text-base font-semibold text-slate-900 outline-none transition hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                ) : (
                  <h1 className="truncate px-1 text-base font-semibold text-slate-900">
                    {title}
                  </h1>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 px-1.5 text-xs text-slate-500">
                <RoleBadge role={initialDocument.accessRole} compact />
                {initialDocument.accessRole !== "owner" && (
                  <span className="hidden sm:inline">
                    by {initialDocument.owner.name}
                  </span>
                )}
                {initialDocument.sourceFilename && (
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                    <FileUp className="h-2.5 w-2.5" />
                    Imported: {initialDocument.sourceFilename}
                  </span>
                )}
                {canEdit && (
                  <span className="inline-flex items-center gap-1 font-medium">
                    {saveState === "saving" && (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
                        <span className="text-blue-600">Saving…</span>
                      </>
                    )}
                    {saveState === "dirty" && (
                      <span className="text-amber-600">Unsaved changes</span>
                    )}
                    {saveState === "saved" && (
                      <>
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        <span className="text-emerald-700">Saved</span>
                      </>
                    )}
                    {saveState === "error" && (
                      <>
                        <AlertCircle className="h-3 w-3 text-rose-600" />
                        <span className="text-rose-600">Save failed</span>
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  if (timerRef.current) clearTimeout(timerRef.current);
                  void persistNow();
                }}
                disabled={saveState === "saving" || saveState === "saved"}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:inline-flex"
              >
                <Save className="h-4 w-4" />
                Save
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowShare(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">Share</span>
              {shares.length > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 text-[11px] font-semibold">
                  {shares.length}
                </span>
              )}
            </button>

            {isOwner && (
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="hidden rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 md:inline-flex"
                title="Delete document"
                aria-label="Delete document"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}

            <AccountMenu user={user} />
          </div>
        </div>

        {/* Formatting toolbar or read-only banner */}
        {canEdit ? (
          <div className="border-t border-slate-100 bg-slate-50/80">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-1.5 sm:px-6">
              <button
                type="button"
                onClick={() => editor?.chain().focus().undo().run()}
                disabled={!editor?.can().undo()}
                className={toolbarBtnClass(false)}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().redo().run()}
                disabled={!editor?.can().redo()}
                className={toolbarBtnClass(false)}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
              >
                <Redo2 className="h-4 w-4" />
              </button>

              <span className="mx-1.5 h-5 w-px bg-slate-200" />

              <select
                value={currentHeadingValue()}
                onChange={(e) => applyTextStyle(e.target.value)}
                aria-label="Text style"
                className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="p">Normal text</option>
                <option value="h1">Heading 1</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
              </select>

              <span className="mx-1.5 h-5 w-px bg-slate-200" />

              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleBold().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("bold")))}
                title="Bold (Ctrl+B)"
                aria-label="Bold"
                aria-pressed={Boolean(editor?.isActive("bold"))}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                className={toolbarBtnClass(Boolean(editor?.isActive("italic")))}
                title="Italic (Ctrl+I)"
                aria-label="Italic"
                aria-pressed={Boolean(editor?.isActive("italic"))}
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
                className={toolbarBtnClass(
                  Boolean(editor?.isActive("underline"))
                )}
                title="Underline (Ctrl+U)"
                aria-label="Underline"
                aria-pressed={Boolean(editor?.isActive("underline"))}
              >
                <UnderlineIcon className="h-4 w-4" />
              </button>

              <span className="mx-1.5 h-5 w-px bg-slate-200" />

              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
                className={toolbarBtnClass(
                  Boolean(editor?.isActive("bulletList"))
                )}
                title="Bulleted list"
                aria-label="Bulleted list"
                aria-pressed={Boolean(editor?.isActive("bulletList"))}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                className={toolbarBtnClass(
                  Boolean(editor?.isActive("orderedList"))
                )}
                title="Numbered list"
                aria-label="Numbered list"
                aria-pressed={Boolean(editor?.isActive("orderedList"))}
              >
                <ListOrdered className="h-4 w-4" />
              </button>

              <div className="ml-auto hidden items-center gap-1.5 text-xs text-slate-400 md:flex">
                <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
                {shares.length > 0 && (
                  <div className="ml-2 flex -space-x-1.5">
                    {shares.slice(0, 3).map((s) => (
                      <Avatar
                        key={s.id}
                        name={s.user.name}
                        color={s.user.avatarColor}
                        size="sm"
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="border-t border-amber-200 bg-amber-50">
            <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-xs font-medium text-amber-900 sm:px-6">
              <Eye className="h-4 w-4 shrink-0" />
              <span>
                You have read-only viewer access to this document. Ask{" "}
                <strong>{initialDocument.owner.name}</strong> to grant editor
                access to make changes.
              </span>
            </div>
          </div>
        )}
      </header>

      {saveError && (
        <div className="mx-auto mt-4 w-full max-w-[816px] px-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            <span>{saveError}</span>
            <button
              type="button"
              onClick={() => void persistNow()}
              className="shrink-0 rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Paper editing surface */}
      <main className="mx-auto w-full max-w-[864px] flex-1 px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-10 shadow-xs sm:px-14 sm:py-14">
          <EditorContent editor={editor} />
        </div>
        <p className="mt-4 text-center text-xs text-slate-400">
          {wordCount} {wordCount === 1 ? "word" : "words"}
          {canEdit ? " · Changes autosave automatically (or press Ctrl+S)" : ""}
        </p>
      </main>

      {showShare && (
        <ShareModal
          documentId={initialDocument.id}
          documentTitle={title}
          owner={initialDocument.owner}
          isOwner={isOwner}
          shares={shares}
          directory={directory}
          onClose={() => setShowShare(false)}
          onSharesChange={setShares}
        />
      )}
    </div>
  );
}
