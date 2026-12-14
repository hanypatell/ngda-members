"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useMembers } from "@/lib/store";
import { BLOOD_GROUPS, degreeText, formatDate, memberCode, missingDocs } from "@/lib/options";
import { Avatar } from "@/components/ui";

export default function Dashboard() {
  const members = useMembers();

  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = members.filter((m) => {
      const d = new Date(m.joinDate || m.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
    const thisYear = members.filter((m) => new Date(m.joinDate || m.createdAt).getFullYear() === now.getFullYear()).length;
    const byDistrict = Object.entries(
      members.reduce<Record<string, number>>((acc, m) => {
        const k = m.district || "Not given";
        acc[k] = (acc[k] ?? 0) + 1;
        return acc;
      }, {}),
    ).sort((a, b) => b[1] - a[1]);
    const byBlood = BLOOD_GROUPS.map((g) => [g, members.filter((m) => m.bloodGroup === g).length] as const);
    const missing = members.filter((m) => missingDocs(m).length > 0);
    const recent = [...members].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    return {
      total: members.length,
      active: members.filter((m) => m.status === "Active").length,
      inactive: members.filter((m) => m.status !== "Active").length,
      thisMonth,
      thisYear,
      byDistrict,
      byBlood,
      missing,
      recent,
    };
  }, [members]);

  const maxDistrict = Math.max(1, ...stats.byDistrict.map(([, n]) => n));
  const maxBlood = Math.max(1, ...stats.byBlood.map(([, n]) => n));

  return (
    <>
      {/* Welcome banner */}
      <section className="relative mb-6 overflow-hidden rounded-3xl bg-navy p-6 text-white md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-brand-light/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{greeting()}</p>
            <h1 className="mt-2 text-3xl font-semibold md:text-4xl">NGDA member records</h1>
            <p className="mt-2 max-w-lg text-sm text-white/70">
              {stats.total} doctors of North Gujarat Doctors&apos; Association, Surat, in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/members/new" className="btn bg-accent font-semibold text-navy hover:bg-[#ffbd6d]">+ Add member</Link>
            <Link href="/members" className="btn bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20">Find a member</Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total members" value={stats.total} tone="teal" icon="M16 14a4 4 0 10-8 0M12 10a3 3 0 100-6 3 3 0 000 6zM4 20h16" />
        <Stat label="Active" value={stats.active} hint={`${stats.inactive} inactive or deceased`} tone="navy" icon="M5 13l4 4L19 7" />
        <Stat label="Joined this month" value={stats.thisMonth} tone="orange" icon="M8 7V3m8 4V3M4 11h16M5 5h14v15H5z" />
        <Stat label="Joined this year" value={stats.thisYear} tone="rose" icon="M3 17l6-6 4 4 8-8M15 7h6v6" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold text-navy">Members by district</h2>
          <ul className="space-y-2.5">
            {stats.byDistrict.map(([d, n]) => (
              <li key={d}>
                <Link href={`/members?district=${encodeURIComponent(d)}`} className="group grid grid-cols-[110px_1fr_32px] items-center gap-3 text-sm">
                  <span className="truncate text-gray-700 group-hover:text-brand">{d}</span>
                  <span className="h-2.5 rounded-full bg-gray-100">
                    <span className="block h-2.5 rounded-full bg-gradient-to-r from-brand to-brand-light" style={{ width: `${(n / maxDistrict) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-gray-600">{n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold text-navy">Members by blood group</h2>
          <div className="flex h-40 items-end gap-2">
            {stats.byBlood.map(([g, n]) => (
              <Link key={g} href={`/members?blood=${encodeURIComponent(g)}`} className="group flex flex-1 flex-col items-center gap-1">
                <span className="text-xs tabular-nums text-gray-600">{n}</span>
                <span className="w-full rounded-t-lg bg-rose group-hover:bg-[#b97d80]" style={{ height: `${Math.max(4, (n / maxBlood) * 112)}px` }} />
                <span className="text-xs font-medium text-gray-700">{g}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-navy">Missing photo or documents</h2>
            <span className="chip bg-accent-soft text-accent-dark">{stats.missing.length}</span>
          </div>
          {stats.missing.length === 0 ? (
            <p className="text-sm text-gray-500">Every member has a photo and all documents.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {stats.missing.slice(0, 6).map((m) => (
                <li key={m.id}>
                  <Link href={`/members/${m.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-brand">
                    <span className="truncate">{m.name}</span>
                    <span className="shrink-0 text-xs text-gray-500">{missingDocs(m).length} missing</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {stats.missing.length > 6 ? (
            <Link href="/members?missing=1" className="mt-2 inline-block text-sm text-brand hover:underline">
              See all {stats.missing.length}
            </Link>
          ) : null}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-lg font-semibold text-navy">Recently added</h2>
          <ul className="divide-y divide-gray-100">
            {stats.recent.map((m) => (
              <li key={m.id}>
                <Link href={`/members/${m.id}`} className="flex items-center gap-3 py-2 hover:text-brand">
                  <Avatar m={m} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{m.name}</span>
                    <span className="block truncate text-xs text-gray-500">
                      {memberCode(m)} · {degreeText(m)}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-gray-500">{formatDate(m.joinDate || m.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

const TONES = {
  teal: "bg-brand-soft text-brand-deep",
  navy: "bg-navy/10 text-navy",
  orange: "bg-accent-soft text-accent-dark",
  rose: "bg-rose-soft text-[#8b5e60]",
} as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Stat({ label, value, hint, tone, icon }: { label: string; value: number; hint?: string; tone: keyof typeof TONES; icon: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-gray-600">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${TONES[tone]}`}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d={icon} />
          </svg>
        </span>
      </div>
      <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-navy">{value}</p>
      {hint ? <p className="mt-1 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
}
