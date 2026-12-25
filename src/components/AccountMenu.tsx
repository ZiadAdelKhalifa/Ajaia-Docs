"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, RefreshCw } from "lucide-react";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, PublicUser } from "@/lib/types";
import { Avatar } from "./Avatar";

interface AccountMenuProps {
  user: PublicUser;
}

export function AccountMenu({ user }: AccountMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleSwitchDemo = async (email: string) => {
    setSwitching(email);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: DEMO_PASSWORD }),
      });
      if (res.ok) {
        setOpen(false);
        window.location.href = "/";
      }
    } finally {
      setSwitching(null);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-left text-sm transition hover:border-slate-300 hover:bg-slate-50"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar name={user.name} color={user.avatarColor} size="sm" />
        <span className="hidden max-w-[120px] truncate font-medium text-slate-800 sm:inline">
          {user.name}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div
          className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
          role="menu"
        >
          <div className="border-b border-slate-100 px-2.5 py-2">
            <p className="text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
              {user.roleTitle}
            </p>
          </div>

          <div className="border-b border-slate-100 py-1.5">
            <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Switch demo account
            </p>
            {DEMO_ACCOUNTS.filter(
              (acc) => acc.email !== user.email.toLowerCase()
            ).map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={switching !== null}
                onClick={() => handleSwitchDemo(acc.email)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <Avatar name={acc.name} color={acc.avatarColor} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-900">
                    {acc.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {acc.roleTitle}
                  </p>
                </div>
                {switching === acc.email && (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-600" />
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
