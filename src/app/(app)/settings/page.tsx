"use client";

import Link from "next/link";
import { useState } from "react";
import { Modal, PageTitle } from "@/components/ui";
import { purgeMember, restoreMember, saveSettings, useAllMembers, useSettings } from "@/lib/store";
import { compressImage } from "@/lib/files";
import { formatDate, memberCode } from "@/lib/options";

export default function SettingsPage() {
  const settings = useSettings();
  const all = useAllMembers();
  const trash = all.filter((m) => m.deletedAt).sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
  const [name, setName] = useState(settings.assocName);
  const [address, setAddress] = useState(settings.assocAddress);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [purgeId, setPurgeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  function save() {
    return run(async () => {
      await saveSettings({ ...settings, assocName: name.trim() || settings.assocName, assocAddress: address.trim() });
      setSaved("Saved.");
      setTimeout(() => setSaved(""), 2000);
    });
  }

  async function onLogo(file?: File) {
    if (!file) return;
    setError("");
    await run(async () => {
      const logo = await compressImage(file, 300, 0.85);
      await saveSettings({ ...settings, logo });
    });
  }

  const purgeTarget = trash.find((m) => m.id === purgeId);

  return (
    <>
      <PageTitle title="Settings" />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold text-brand">Association details (printed on PDFs)</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="label">Association name</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label">Address line</label>
              <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div>
              <span className="label">Logo</span>
              <div className="flex items-center gap-3">
                <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
                  {settings.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={settings.logo.data ?? ""} alt="Logo" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-gray-400">None</span>
                  )}
                </div>
                <label className="btn-outline cursor-pointer">
                  {settings.logo ? "Change logo" : "Upload logo"}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onLogo(e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {settings.logo ? (
                  <button className="text-sm text-red-700 hover:underline" onClick={() => run(() => saveSettings({ ...settings, logo: undefined }))}>Remove</button>
                ) : null}
              </div>
            </div>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            <div className="flex items-center gap-3">
              <button className="btn-primary" onClick={save} disabled={busy}>Save details</button>
              {saved ? <span className="text-sm text-green-700">{saved}</span> : null}
            </div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold text-brand">Trash</h2>
          <p className="mt-1 text-sm text-gray-600">Deleted members stay here for 90 days, then are removed for good.</p>
          {trash.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">The trash is empty.</p>
          ) : (
            <ul className="mt-3 divide-y divide-gray-100">
              {trash.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <Link href={`/members/${m.id}`} className="min-w-0">
                    <span className="block truncate text-sm font-medium hover:text-brand">{m.name}</span>
                    <span className="block text-xs text-gray-500">{memberCode(m)} · deleted {formatDate(m.deletedAt!)}</span>
                  </Link>
                  <span className="flex gap-2">
                    <button className="btn-outline px-2.5 py-1 text-xs" disabled={busy} onClick={() => run(() => restoreMember(m.id))}>Restore</button>
                    <button className="btn-danger px-2.5 py-1 text-xs" onClick={() => setPurgeId(m.id)}>Delete forever</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

      </div>

      {purgeTarget ? (
        <Modal title="Delete forever?" onClose={() => setPurgeId(null)}>
          <p className="text-sm text-gray-700">{purgeTarget.name} and their documents will be removed for good. This cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-outline" onClick={() => setPurgeId(null)}>Cancel</button>
            <button className="btn-primary" disabled={busy} onClick={() => run(async () => { await purgeMember(purgeTarget.id); setPurgeId(null); })}>Delete forever</button>
          </div>
        </Modal>
      ) : null}

    </>
  );
}
