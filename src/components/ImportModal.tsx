"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import {
  DocumentDetail,
  MAX_IMPORT_FILE_BYTES,
  SUPPORTED_IMPORT_EXTENSIONS,
} from "@/lib/types";

interface ImportModalProps {
  onClose: () => void;
  onImported: (doc: DocumentDetail) => void;
}

export function ImportModal({ onClose, onImported }: ImportModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndSelect = (file: File | undefined) => {
    setError(null);
    if (!file) return;

    const lower = file.name.toLowerCase();
    const okExt = SUPPORTED_IMPORT_EXTENSIONS.some((ext) =>
      lower.endsWith(ext)
    );
    if (!okExt) {
      setSelectedFile(null);
      setError(
        `Unsupported file type. Please choose a ${SUPPORTED_IMPORT_EXTENSIONS.join(", ")} file.`
      );
      return;
    }
    if (file.size === 0) {
      setSelectedFile(null);
      setError("The selected file is empty.");
      return;
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setSelectedFile(null);
      setError("File exceeds the 5 MB upload limit.");
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Select a .txt, .md, or .docx file to import.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/documents/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Import failed. Please try another file.");
        return;
      }
      onImported(data.document);
    } catch {
      setError("Network error while uploading file.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !uploading) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="import-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Import file as new document
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Supported formats: <strong>.txt</strong>, <strong>.md</strong>,{" "}
              <strong>.docx</strong> (max 5 MB). Content is converted to an
              editable, sanitized document.
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close import dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            validateAndSelect(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
            dragging
              ? "border-blue-500 bg-blue-50/70"
              : "border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-slate-50"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.md,.docx"
            className="hidden"
            onChange={(e) => validateAndSelect(e.target.files?.[0])}
          />
          <FileUp className="h-8 w-8 text-blue-600" />
          {selectedFile ? (
            <>
              <p className="mt-2.5 text-sm font-semibold text-slate-900">
                {selectedFile.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {(selectedFile.size / 1024).toFixed(1)} KB — click to replace
              </p>
            </>
          ) : (
            <>
              <p className="mt-2.5 text-sm font-medium text-slate-800">
                Drop a file here or click to browse
              </p>
              <p className="mt-1 text-xs text-slate-500">
                .txt, .md, or .docx up to 5 MB
              </p>
            </>
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
            {uploading ? "Importing…" : "Import & Open"}
          </button>
        </div>
      </form>
    </div>
  );
}
