"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isIdleExpired, logout, touch, useSession } from "@/lib/auth";
import { ensureLoaded, useLoadState, useSettings } from "@/lib/store";
import { Logo } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/members", label: "Members", icon: "M16 14a4 4 0 10-8 0M12 10a3 3 0 100-6 3 3 0 000 6zM4 20h16" },
  { href: "/members/new", label: "Add member", icon: "M12 5v14M5 12h14" },
  { href: "/import-export", label: "Import / export", icon: "M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3" },
  { href: "/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM4 12h2m12 0h2M12 4v2m0 12v2" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const load = useLoadState();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (session) void ensureLoaded();
  }, [session, router]);

  // Keep the session alive while the user is active; log out after 30 idle minutes.
  useEffect(() => {
    const onActive = () => touch();
    const check = setInterval(async () => {
      if (isIdleExpired()) {
        await logout();
        router.replace("/login?idle=1");
      }
    }, 60_000);
    window.addEventListener("click", onActive);
    window.addEventListener("keydown", onActive);
    return () => {
      clearInterval(check);
      window.removeEventListener("click", onActive);
      window.removeEventListener("keydown", onActive);
    };
  }, [router]);

  if (!session) return <div className="p-10 text-sm text-gray-500">Loading…</div>;

  const doLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const active = (href: string) =>
    href === "/members" ? path === "/members" || (/^\/members\/(?!new)/.test(path)) : path.startsWith(href);

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
            active(n.href) ? "bg-brand-soft text-brand" : "text-gray-700 hover:bg-gray-100"
          }`}
        >
          <Icon d={n.icon} />
          {n.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen md:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-gray-200 bg-white p-4 md:flex md:sticky md:top-0 md:h-screen">
        <Brand />
        <div className="mt-6 flex-1">{nav}</div>
        <Account email={session.user.email ?? ""} onLogout={doLogout} />
      </aside>

      {/* Top bar (mobile) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3 md:hidden">
        <Brand />
        <button className="btn-ghost" onClick={() => setOpen((o) => !o)} aria-label="Menu">
          <Icon d="M4 6h16M4 12h16M4 18h16" />
        </button>
      </header>
      {open ? (
        <div className="border-b border-gray-200 bg-white p-4 md:hidden">
          {nav}
          <div className="mt-4">
            <Account email={session.user.email ?? ""} onLogout={doLogout} />
          </div>
        </div>
      ) : null}

      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-6xl p-4 md:p-8">
          {load.status === "error" ? (
            <div className="card p-8 text-center">
              <p className="text-sm text-red-700">{load.error}</p>
              <button className="btn-primary mt-4" onClick={() => void ensureLoaded()}>Try again</button>
            </div>
          ) : load.status !== "ready" ? (
            <p className="p-6 text-sm text-gray-500">Loading members…</p>
          ) : (
            children
          )}
        </div>
      </main>
    </div>
  );
}

function Brand() {
  const settings = useSettings();
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <Logo src={settings.logo?.data} size={36} />
      <span className="leading-tight">
        <span className="block text-sm font-bold text-brand">NGDA Members</span>
        <span className="block text-xs text-gray-500">Surat</span>
      </span>
    </Link>
  );
}

function Account({ email, onLogout }: { email: string; onLogout: () => void }) {
  return (
    <div className="border-t border-gray-200 pt-3">
      <p className="truncate text-xs text-gray-500" title={email}>{email}</p>
      <button className="btn-ghost mt-1 -ml-3" onClick={onLogout}>Log out</button>
    </div>
  );
}
