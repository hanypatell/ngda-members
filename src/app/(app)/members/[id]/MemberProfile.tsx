"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { restoreMember, softDelete, useAllMembers } from "@/lib/store";
import { DOCUMENTS, formatDate, memberCode, missingDocs } from "@/lib/options";
import { FIELDS, FIELD_GROUPS } from "@/lib/fields";
import { downloadBlob, fileBlob, sizeLabel, useFileUrl } from "@/lib/files";
import type { StoredFile } from "@/lib/types";
import { Avatar, Modal, StatusChip } from "@/components/ui";
import PdfDialog from "@/components/PdfDialog";

export default function MemberProfile({ id }: { id: string }) {
  const router = useRouter();
  const m = useAllMembers().find((x) => x.id === id);
  const [pdf, setPdf] = useState(false);
  const [view, setView] = useState<{ label: string; file: StoredFile } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(fn: () => Promise<unknown>) {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (!m) {
    return (
      <div className="card p-8 text-center text-sm text-gray-600">
        Member not found. <Link href="/members" className="text-brand hover:underline">Back to members</Link>
      </div>
    );
  }

  const missing = missingDocs(m);
  const groups = [...FIELD_GROUPS, "Private" as const].filter((g) => g !== "Children").map((g) => ({
    group: g,
    rows: FIELDS.filter((f) => f.group === g && !["name", "memberId", "status"].includes(f.key))
      .map((f) => [f.label, f.get(m)] as const)
      .filter(([, v]) => v),
  }));

  return (
    <>
      <Link href="/members" className="mb-4 inline-block text-sm text-gray-600 hover:text-brand">← All members</Link>

      {m.deletedAt ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent-soft p-3 text-sm text-accent-dark">
          This member is in the trash since {formatDate(m.deletedAt)}.
          <button className="btn-outline" disabled={busy} onClick={() => run(() => restoreMember(m.id))}>Restore</button>
        </div>
      ) : null}

      <div className="card mb-6 flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        <Avatar m={m} size={96} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{m.name}</h1>
            <StatusChip status={m.status} />
          </div>
          <p className="mt-1 text-sm text-gray-500">{memberCode(m)} · Joined {formatDate(m.joinDate) || "–"}</p>
          {m.mobile ? <p className="mt-1 text-sm tabular-nums text-gray-700">{m.mobile}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {m.mobile ? (
            <>
              <a className="btn-outline" href={`tel:${m.mobile}`}>Call</a>
              <a className="btn-outline" href={`https://wa.me/91${m.mobile}`} target="_blank" rel="noreferrer">WhatsApp</a>
            </>
          ) : null}
          <button className="btn-outline" onClick={() => setPdf(true)}>Download PDF</button>
          <Link className="btn-primary" href={`/members/${m.id}/edit`}>Edit</Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {groups.map(({ group, rows }) =>
            rows.length ? (
              <section key={group} className="card p-5">
                <h2 className="mb-3 font-semibold text-brand">{group === "Spouse" ? "Family: spouse" : group === "Private" ? "Private remarks (never on PDFs)" : group}</h2>
                <dl className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {rows.map(([label, value]) => (
                    <div key={label} className={/address|remarks/i.test(label) ? "sm:col-span-2" : ""}>
                      <dt className="text-xs text-gray-500">{label}</dt>
                      <dd className="whitespace-pre-line text-sm text-gray-900">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null,
          )}

          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-brand">Family: children</h2>
            {m.children.length === 0 ? (
              <p className="text-sm text-gray-500">No children added.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-gray-500">
                    <tr><th className="py-1.5 pr-3">Name</th><th className="py-1.5 pr-3">Sex</th><th className="py-1.5 pr-3">Year of birth</th><th className="py-1.5">Education</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {m.children.map((c, i) => (
                      <tr key={i}><td className="py-1.5 pr-3">{c.name}</td><td className="py-1.5 pr-3">{c.sex}</td><td className="py-1.5 pr-3">{c.birthYear}</td><td className="py-1.5">{c.education}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-brand">Documents</h2>
            {missing.length ? <p className="mb-3 rounded-lg bg-accent-soft p-2 text-xs text-accent-dark">Missing: {missing.join(", ")}</p> : null}
            <ul className="space-y-2">
              {DOCUMENTS.map((d) => {
                const f = m.documents[d.key];
                return (
                  <li key={d.key} className="flex items-center justify-between gap-2 text-sm">
                    <span className={f ? "text-gray-900" : "text-gray-400"}>{d.label}</span>
                    {f ? (
                      <span className="flex gap-1">
                        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setView({ label: d.label, file: f })}>View</button>
                        <button
                          className="btn-ghost px-2 py-1 text-xs"
                          onClick={() => run(async () => downloadBlob(await fileBlob(f), `${m.name.replace(/[^\w]+/g, "-")}-${d.key}.${f.type === "application/pdf" ? "pdf" : "jpg"}`))}
                        >
                          Download
                        </button>
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">Not uploaded</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-brand">Change history</h2>
            <ol className="space-y-2.5">
              {m.history.slice(0, 12).map((h, i) => (
                <li key={i} className="text-sm">
                  <span className="block text-gray-900">{h.action}</span>
                  <span className="block text-xs text-gray-500">
                    {new Date(h.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {!m.deletedAt ? (
            <button className="btn-danger w-full" onClick={() => setConfirmDelete(true)}>Move to trash</button>
          ) : null}
        </div>
      </div>

      {error ? <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      {pdf ? <PdfDialog members={[m]} onClose={() => setPdf(false)} /> : null}

      {view ? (
        <Modal title={`${m.name} · ${view.label}`} onClose={() => setView(null)} wide>
          <p className="mb-2 text-xs text-gray-500">{view.file.name} {sizeLabel(view.file) ? `· ${sizeLabel(view.file)}` : ""}</p>
          <DocView file={view.file} title={view.label} />
        </Modal>
      ) : null}

      {confirmDelete ? (
        <Modal title="Move to trash?" onClose={() => setConfirmDelete(false)}>
          <p className="text-sm text-gray-700">
            {m.name} will be moved to the trash. You can restore them from Settings for 90 days.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-outline" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button
              className="btn-primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await softDelete(m.id);
                  router.push("/members");
                })
              }
            >
              Move to trash
            </button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

function DocView({ file, title }: { file: StoredFile; title: string }) {
  const url = useFileUrl(file);
  if (!url) return <p className="text-sm text-gray-500">Opening…</p>;
  if (file.type === "application/pdf") return <iframe src={url} title={title} className="h-[70vh] w-full rounded border" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={title} className="mx-auto max-h-[70vh] rounded border" />;
}
