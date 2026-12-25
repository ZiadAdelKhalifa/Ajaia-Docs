import { Crown, Eye, Pencil } from "lucide-react";
import { DocumentAccessRole } from "@/lib/types";

interface RoleBadgeProps {
  role: DocumentAccessRole;
  compact?: boolean;
}

export function RoleBadge({ role, compact = false }: RoleBadgeProps) {
  if (role === "owner") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-200">
        <Crown className="h-3 w-3" />
        Owned
      </span>
    );
  }

  if (role === "editor") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
        <Pencil className="h-3 w-3" />
        {compact ? "Editor" : "Shared · Editor"}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
      <Eye className="h-3 w-3" />
      {compact ? "Viewer" : "Shared · Viewer"}
    </span>
  );
}
