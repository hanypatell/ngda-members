"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useMembers } from "@/lib/store";
import { BLOOD_GROUPS, degreeText, formatDate, memberCode, missingDocs } from "@/lib/options";
import { Avatar, PageTitle } from "@/components/ui";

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
      <PageTitle
        title="Dashboard"
        sub="Overview of all NGDA member records"
        actions={<Link href="/members/new" className="btn-primary">+ Add member</Link>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total members" value={stats.total} />
        <Stat label="Active" value={stats.active} hint={`${stats.inactive} inactive or deceased`} />
        <Stat label="Joined this month" value={stats.thisMonth} />
        <Stat label="Joined this year" value={stats.thisYear} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Members by district</h2>
          <ul className="space-y-2.5">
            {stats.byDistrict.map(([d, n]) => (
              <li key={d}>
                <Link href={`/members?district=${encodeURIComponent(d)}`} className="group grid grid-cols-[110px_1fr_32px] items-center gap-3 text-sm">
                  <span className="truncate text-gray-700 group-hover:text-brand">{d}</span>
                  <span className="h-2.5 rounded-full bg-gray-100">
                    <span className="block h-2.5 rounded-full bg-brand" style={{ width: `${(n / maxDistrict) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-gray-600">{n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Members by blood group</h2>
          <div className="flex h-40 items-end gap-2">
            {stats.byBlood.map(([g, n]) => (
              <Link key={g} href={`/members?blood=${encodeURIComponent(g)}`} className="group flex flex-1 flex-col items-center gap-1">
                <span className="text-xs tabular-nums text-gray-600">{n}</span>
                <span className="w-full rounded-t-md bg-brand/80 group-hover:bg-brand" style={{ height: `${Math.max(4, (n / maxBlood) * 112)}px` }} />
                <span className="text-xs font-medium text-gray-700">{g}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Missing photo or documents</h2>
            <span className="chip bg-amber-50 text-amber-800">{stats.missing.length}</span>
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
          <h2 className="mb-3 font-semibold">Recently added</h2>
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

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-gray-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
}
