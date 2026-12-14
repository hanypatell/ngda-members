"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useMembers } from "@/lib/store";
import {
  ALL_DEGREES,
  BLOOD_GROUPS,
  MEMBERSHIP_TYPES,
  PAYMENT_METHODS,
  SPECIALIZATIONS,
  STATUSES,
  degreeText,
  memberCode,
  missingDocs,
  specializationText,
} from "@/lib/options";
import type { Member } from "@/lib/types";
import { Avatar, PageTitle, StatusChip } from "@/components/ui";
import PdfDialog from "@/components/PdfDialog";
import { exportMembers } from "@/lib/excel";
import { downloadBlob } from "@/lib/files";

type SortKey = "name" | "memberNo" | "joinDate";

const FILTER_KEYS = ["district", "taluka", "native", "blood", "degree", "spec", "type", "method", "status", "missing"] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

export default function MemberList() {
  const members = useMembers();
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<FilterKey, string>>(() => {
    const init = {} as Record<FilterKey, string>;
    FILTER_KEYS.forEach((k) => (init[k] = params.get(k) ?? ""));
    return init;
  });
  const [includeSpouse, setIncludeSpouse] = useState(false);
  const [sort, setSort] = useState<SortKey>("memberNo");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(() => FILTER_KEYS.some((k) => params.get(k)));
  const [pdfFor, setPdfFor] = useState<Member[] | null>(null);

  const distinct = (fn: (m: Member) => string) =>
    Array.from(new Set(members.map(fn).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const districts = useMemo(() => distinct((m) => m.district), [members]); // eslint-disable-line react-hooks/exhaustive-deps
  const talukas = useMemo(() => distinct((m) => m.taluka), [members]); // eslint-disable-line react-hooks/exhaustive-deps
  const natives = useMemo(() => distinct((m) => m.nativePlace), [members]); // eslint-disable-line react-hooks/exhaustive-deps

  const setFilter = (k: FilterKey, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    if (params.get(k)) router.replace("/members"); // drop links from the dashboard once changed
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    const out = members.filter((m) => {
      if (needle) {
        const hay = [m.name, memberCode(m), m.email, m.regNo].join(" ").toLowerCase();
        const phoneHit = digits.length >= 3 && [m.mobile, m.clinicPhone, m.hospitalPhone, m.residencePhone].some((p) => p.replace(/\D/g, "").includes(digits));
        if (!hay.includes(needle) && !phoneHit) return false;
      }
      const f = filters;
      if (f.district && m.district !== f.district) return false;
      if (f.taluka && m.taluka !== f.taluka) return false;
      if (f.native && m.nativePlace !== f.native) return false;
      if (f.blood && m.bloodGroup !== f.blood && !(includeSpouse && m.spouse.bloodGroup === f.blood)) return false;
      if (f.degree && !(m.degrees.includes(f.degree) || (f.degree === "Other" && m.degrees.includes("Other")))) return false;
      if (f.spec && m.specialization !== f.spec) return false;
      if (f.type && m.membershipType !== f.type) return false;
      if (f.method && m.paymentMethod !== f.method) return false;
      if (f.status && m.status !== f.status) return false;
      if (f.missing && missingDocs(m).length === 0) return false;
      return true;
    });
    out.sort((a, b) =>
      sort === "name"
        ? a.name.replace(/^dr\.?\s*/i, "").localeCompare(b.name.replace(/^dr\.?\s*/i, ""))
        : sort === "joinDate"
          ? (b.joinDate || "").localeCompare(a.joinDate || "")
          : a.memberNo - b.memberNo,
    );
    return out;
  }, [members, q, filters, includeSpouse, sort]);

  const activeFilterCount = FILTER_KEYS.filter((k) => filters[k]).length;
  const selectedMembers = members.filter((m) => selected.has(m.id));
  const allFilteredSelected = filtered.length > 0 && filtered.every((m) => selected.has(m.id));

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAllFiltered = () =>
    setSelected((s) => {
      const n = new Set(s);
      if (allFilteredSelected) filtered.forEach((m) => n.delete(m.id));
      else filtered.forEach((m) => n.add(m.id));
      return n;
    });

  async function excel(list: Member[]) {
    const blob = await exportMembers(list);
    downloadBlob(blob, `NGDA-members-${list.length}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  return (
    <>
      <PageTitle
        title="Members"
        sub={`${filtered.length} of ${members.length} members shown`}
        actions={<Link href="/members/new" className="btn-primary">+ Add member</Link>}
      />

      <div className="card mb-4 p-3">
        <div className="flex flex-wrap gap-2">
          <input
            className="input min-w-0 flex-1 basis-60"
            placeholder="Search name, member ID, mobile, email or reg. no."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button className="btn-outline" onClick={() => setShowFilters((s) => !s)}>
            Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
          </button>
          <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort">
            <option value="memberNo">Sort: Member ID</option>
            <option value="name">Sort: Name</option>
            <option value="joinDate">Sort: Newest joined</option>
          </select>
        </div>

        {showFilters ? (
          <div className="mt-3 grid gap-3 border-t border-gray-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select label="District" value={filters.district} onChange={(v) => setFilter("district", v)} options={districts} />
            <Select label="Taluka" value={filters.taluka} onChange={(v) => setFilter("taluka", v)} options={talukas} />
            <Select label="Native place" value={filters.native} onChange={(v) => setFilter("native", v)} options={natives} />
            <div>
              <Select label="Blood group" value={filters.blood} onChange={(v) => setFilter("blood", v)} options={BLOOD_GROUPS} />
              <label className="mt-1 flex items-center gap-1.5 text-xs text-gray-600">
                <input type="checkbox" checked={includeSpouse} onChange={(e) => setIncludeSpouse(e.target.checked)} />
                Include spouses
              </label>
            </div>
            <Select label="Degree" value={filters.degree} onChange={(v) => setFilter("degree", v)} options={[...ALL_DEGREES, "Other"]} />
            <Select label="Specialization" value={filters.spec} onChange={(v) => setFilter("spec", v)} options={SPECIALIZATIONS} />
            <Select label="Membership type" value={filters.type} onChange={(v) => setFilter("type", v)} options={MEMBERSHIP_TYPES.map((t) => t.value)} />
            <Select label="Payment method" value={filters.method} onChange={(v) => setFilter("method", v)} options={PAYMENT_METHODS} />
            <Select label="Status" value={filters.status} onChange={(v) => setFilter("status", v)} options={STATUSES} />
            <div>
              <span className="label">Documents</span>
              <label className="flex h-[38px] items-center gap-2 text-sm">
                <input type="checkbox" checked={!!filters.missing} onChange={(e) => setFilter("missing", e.target.checked ? "1" : "")} />
                Only members with missing documents
              </label>
            </div>
            {activeFilterCount ? (
              <div className="flex items-end">
                <button
                  className="btn-ghost text-brand"
                  onClick={() => {
                    setFilters(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])) as Record<FilterKey, string>);
                    router.replace("/members");
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Selection bar */}
      <div
        className={`sticky top-[57px] z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-sm md:top-2 ${
          selected.size ? "border-brand/30 bg-brand-soft" : "border-gray-200 bg-white"
        }`}
      >
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} />
          Select all {filtered.length} shown
        </label>
        <span className="text-gray-600">· {selected.size} selected</span>
        <div className="ml-auto flex flex-wrap gap-2">
          {selected.size ? (
            <button className="btn-ghost" onClick={() => setSelected(new Set())}>Clear</button>
          ) : null}
          <button className="btn-outline" disabled={!selected.size} onClick={() => excel(selectedMembers)}>Export Excel</button>
          <button className="btn-primary" disabled={!selected.size} onClick={() => setPdfFor(selectedMembers)}>Download PDF</button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray-500">No members match. Try a different search or clear the filters.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="w-10 px-3 py-2.5" />
                <th className="px-3 py-2.5">Member</th>
                <th className="px-3 py-2.5">Degree</th>
                <th className="px-3 py-2.5">Specialization</th>
                <th className="px-3 py-2.5">Mobile</th>
                <th className="px-3 py-2.5">District</th>
                <th className="px-3 py-2.5">Blood</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((m) => (
                <tr key={m.id} className={selected.has(m.id) ? "bg-brand-soft/60" : "hover:bg-gray-50"}>
                  <td className="px-3 py-2">
                    <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggle(m.id)} aria-label={`Select ${m.name}`} />
                  </td>
                  <td className="px-3 py-2">
                    <Link href={`/members/${m.id}`} className="flex items-center gap-3">
                      <Avatar m={m} size={34} />
                      <span>
                        <span className="block font-medium text-gray-900 hover:text-brand">{m.name}</span>
                        <span className="block text-xs text-gray-500">{memberCode(m)}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-gray-700">{degreeText(m)}</td>
                  <td className="px-3 py-2 text-gray-700">{specializationText(m)}</td>
                  <td className="px-3 py-2 tabular-nums text-gray-700">{m.mobile}</td>
                  <td className="px-3 py-2 text-gray-700">{m.district}</td>
                  <td className="px-3 py-2">
                    <span className="chip bg-red-50 text-red-700">{m.bloodGroup || "–"}</span>
                    {includeSpouse && filters.blood && m.spouse.bloodGroup === filters.blood && m.bloodGroup !== filters.blood ? (
                      <span className="ml-1 text-xs text-gray-500">(spouse)</span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2"><StatusChip status={m.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pdfFor ? <PdfDialog members={pdfFor} onClose={() => setPdfFor(null)} /> : null}
    </>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly string[] }) {
  return (
    <div>
      <label className="label">{label}</label>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </div>
  );
}
