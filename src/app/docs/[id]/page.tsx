import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { EditorClient } from "@/components/EditorClient";
import { getCurrentUser } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

interface DocumentPageProps {
  params: Promise<{ id: string }>;
}

export default async function DocumentPage({ params }: DocumentPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const store = getStore();
  const document = await store.getDocumentForUser(id, user.id);

  if (!document) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-200 text-slate-600">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Document unavailable
        </h1>
        <p className="mt-1.5 max-w-sm text-sm text-slate-500">
          This document does not exist, was deleted, or has not been shared with{" "}
          <strong>{user.email}</strong>.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to documents
        </Link>
      </div>
    );
  }

  const directory = await store.listUsers();

  return (
    <EditorClient
      user={user}
      initialDocument={document}
      directory={directory}
    />
  );
}
