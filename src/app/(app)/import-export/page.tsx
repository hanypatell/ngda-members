"use client";

import { useState } from "react";
import { PageTitle } from "@/components/ui";
import { importMembers, useMembers } from "@/lib/store";
import { exportMembers, importTemplate, parseImport, type ImportResult } from "@/lib/excel";
import { downloadBlob } from "@/lib/files";

export default function ImportExportPage() {
  const members = useMembers();
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(file?: File) {
    if (!file) return;
    setMessage("");
    setBusy(true);
    try {
      setFileName(file.name);
      setResult(await parseImport(file));
    } catch {
      setResult({ rows: [], problems: ["This file could not be read. Please upload an Excel file (.xlsx)."] });
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if (!result?.rows.length) return;
    setBusy(true);
    try {
      const n = await importMembers(result.rows);
      setMessage(`${n} members imported.`);
      setResult(null);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle title="Import and export" sub="Back up all members to Excel, or add many members at once from an Excel sheet." />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold text-brand">Export to Excel (backup)</h2>
          <p className="mt-1 text-sm text-gray-600">
            Downloads every member&apos;s details as one Excel file. Download a fresh backup once a month and keep it safe.
          </p>
          <button
            className="btn-primary mt-4"
            onClick={async () => downloadBlob(await exportMembers(members), `NGDA-all-members-${new Date().toISOString().slice(0, 10)}.xlsx`)}
          >
            Download all {members.length} members
          </button>
          <p className="mt-3 text-xs text-gray-500">Photos and documents are not inside the Excel file.</p>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold text-brand">Import from Excel</h2>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-gray-600">
            <li>Download the template and fill one member per row.</li>
            <li>Upload the filled file and check the preview.</li>
            <li>Click Import. Photos and documents can be added afterwards on each member.</li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-outline" onClick={async () => downloadBlob(await importTemplate(), "NGDA-import-template.xlsx")}>
              Download template
            </button>
            <label className="btn-primary cursor-pointer">
              {busy ? "Reading…" : "Upload Excel file"}
              <input type="file" accept=".xlsx" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </div>
          {message ? <p className="mt-3 rounded-lg bg-gray-50 p-2 text-sm text-gray-800">{message}</p> : null}
        </section>
      </div>

      {result ? (
        <section className="card mt-6 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Preview: {fileName}</h2>
              <p className="text-sm text-gray-600">{result.rows.length} members found</p>
            </div>
            <div className="flex gap-2">
              <button className="btn-outline" onClick={() => setResult(null)}>Cancel</button>
              <button className="btn-primary" disabled={!result.rows.length || busy} onClick={confirmImport}>
                {busy ? "Importing…" : `Import ${result.rows.length} members`}
              </button>
            </div>
          </div>
          {result.problems.length ? (
            <ul className="mt-3 list-disc space-y-0.5 rounded-lg bg-accent-soft p-3 pl-8 text-sm text-accent-dark">
              {result.problems.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          ) : null}
          {result.rows.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b text-left text-xs uppercase text-gray-500">
                  <tr><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Degree</th><th className="py-2 pr-3">Mobile</th><th className="py-2 pr-3">District</th><th className="py-2">Membership</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {result.rows.slice(0, 50).map((r, i) => (
                    <tr key={i}>
                      <td className="py-1.5 pr-3">{r.name}</td>
                      <td className="py-1.5 pr-3">{[...r.degrees.filter((x) => x !== "Other"), r.degreeOther].filter(Boolean).join(", ")}</td>
                      <td className="py-1.5 pr-3">{r.mobile}</td>
                      <td className="py-1.5 pr-3">{r.district}</td>
                      <td className="py-1.5">{r.membershipType} {r.paymentMethod ? `· ${r.paymentMethod}` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {result.rows.length > 50 ? <p className="mt-2 text-xs text-gray-500">Showing the first 50 rows.</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
