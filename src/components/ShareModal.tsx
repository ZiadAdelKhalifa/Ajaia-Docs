"use client";

import { useState } from "react";
import { Loader2, Trash2, UserPlus, X } from "lucide-react";
import {
  PublicUser,
  ShareDetail,
  SharePermission,
} from "@/lib/types";
import { Avatar } from "./Avatar";

interface ShareModalProps {
  documentId: string;
  documentTitle: string;
  owner: PublicUser;
  isOwner: boolean;
  shares: ShareDetail[];
  directory: PublicUser[];
  onClose: () => void;
  onSharesChange: (shares: ShareDetail[]) => void;
}

export function ShareModal({
  documentId,
  documentTitle,
  owner,
  isOwner,
  shares,
  directory,
  onClose,
  onSharesChange,
}: ShareModalProps) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<SharePermission>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sharedEmails = new Set(shares.map((s) => s.user.email.toLowerCase()));
  const suggestions = directory.filter(
    (u) =>
      u.id !== owner.id && !sharedEmails.has(u.email.toLowerCase())
  );

  const grantAccess = async (targetEmail: string, role: SharePermission) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail.trim(), permission: role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update sharing permissions.");
        return;
      }
      onSharesChange(data.shares);
      setEmail("");
    } catch {
      setError("Network error while sharing document.");
    } finally {
      setBusy(false);
    }
  };

  const revokeAccess = async (userId: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(
        `/api/documents/${documentId}/shares?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not remove access.");
        return;
      }
      onSharesChange(data.shares);
    } catch {
      setError("Network error while removing access.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="share-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Share document
            </h2>
            <p className="mt-0.5 truncate text-sm text-slate-500">
              {documentTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close share dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isOwner ? (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!email.trim()) {
                setError("Enter or choose a teammate email.");
                return;
              }
              void grantAccess(email, permission);
            }}
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@ajaia.demo"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                disabled={busy}
              />
              <select
                value={permission}
                onChange={(e) =>
                  setPermission(e.target.value as SharePermission)
                }
                aria-label="Access level"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                disabled={busy}
              >
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Share
              </button>
            </div>

            {suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400">Quick add:</span>
                {suggestions.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    disabled={busy}
                    onClick={() => setEmail(u.email)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Avatar name={u.name} color={u.avatarColor} size="sm" />
                    {u.name}
                  </button>
                ))}
              </div>
            )}
          </form>
        ) : (
          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            Only the document owner (<strong>{owner.name}</strong>) can grant or
            remove access.
          </p>
        )}

        {error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            People with access
          </h3>
          <ul className="mt-2.5 divide-y divide-slate-100">
            <li className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={owner.name} color={owner.avatarColor} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {owner.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {owner.email}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                Owner
              </span>
            </li>

            {shares.map((share) => (
              <li
                key={share.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar
                    name={share.user.name}
                    color={share.user.avatarColor}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {share.user.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {share.user.email}
                    </p>
                  </div>
                </div>

                {isOwner ? (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={share.permission}
                      disabled={busy}
                      onChange={(e) =>
                        void grantAccess(
                          share.user.email,
                          e.target.value as SharePermission
                        )
                      }
                      aria-label={`Permission for ${share.user.name}`}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-blue-500"
                    >
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void revokeAccess(share.userId)}
                      className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      title={`Remove ${share.user.name}`}
                      aria-label={`Remove ${share.user.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-600">
                    {share.permission}
                  </span>
                )}
              </li>
            ))}

            {shares.length === 0 && (
              <li className="py-4 text-center text-xs text-slate-400">
                Not shared with anyone yet.
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
