"use client";

import { useState } from "react";
import type { Member, Settings } from "@/lib/types";
import { FIELDS, FIELD_GROUPS, PRESETS } from "@/lib/fields";
import { getSettings } from "@/lib/store";
import { downloadBlob, fileAsDataUrl } from "@/lib/files";
import type { DocKey, StoredFile } from "@/lib/types";
import type { PdfLayout } from "@/lib/pdf";
import { Modal } from "./ui";

const LAYOUTS: { id: PdfLayout; title: string; text: string }[] = [
  { id: "profile", title: "Member profile", text: "Same layout as the NGDA paper form, one page per member, with photos" },
  { id: "directory", title: "Directory", text: "One table, one row per member, chosen columns only" },
  { id: "profileDocs", title: "Profile with documents", text: "Form page followed by the member's document copies" },
];

/** Photos and documents are fetched from private storage so they can be placed inside the PDF. */
async function withFileData(members: Member[], layout: PdfLayout, includePhoto: boolean): Promise<Member[]> {
  const load = async (f?: StoredFile) => (f ? { ...f, data: await fileAsDataUrl(f) } : undefined);
  return Promise.all(
    members.map(async (m) => {
      const out: Member = { ...m };
      if (includePhoto && layout !== "directory") {
        out.photo = await load(m.photo);
        out.spousePhoto = await load(m.spousePhoto);
      }
      if (layout === "profileDocs") {
        const docs: Partial<Record<DocKey, StoredFile>> = {};
        for (const [k, f] of Object.entries(m.documents) as [DocKey, StoredFile][]) docs[k] = await load(f);
        out.documents = docs;
      }
      return out;
    }),
  );
}

export default function PdfDialog({ members, onClose }: { members: Member[]; onClose: () => void }) {
  const [layout, setLayout] = useState<PdfLayout>(members.length > 1 ? "directory" : "profile");
  const [keys, setKeys] = useState<string[]>(PRESETS[0].keys);
  const [includePhoto, setIncludePhoto] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = (k: string) => setKeys((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const toggleGroup = (g: string, on: boolean) => {
    const groupKeys = FIELDS.filter((f) => f.group === g).map((f) => f.key);
    setKeys((ks) => (on ? Array.from(new Set([...ks, ...groupKeys])) : ks.filter((k) => !groupKeys.includes(k))));
  };

  async function download() {
    setError("");
    if (!keys.length) return setError("Tick at least one field.");
    setBusy(true);
    try {
      const { buildPdf } = await import("@/lib/pdf");
      // Keep the order of fields as listed, not the order they were ticked.
      const ordered = FIELDS.map((f) => f.key).filter((k) => keys.includes(k));
      const ready = await withFileData(members, layout, includePhoto);
      const blob = await buildPdf(ready, { layout, fieldKeys: ordered, includePhoto }, await settingsWithLogo());
      const stamp = new Date().toISOString().slice(0, 10);
      const name =
        members.length === 1
          ? `${members[0].name.replace(/[^\w]+/g, "-")}-${stamp}.pdf`
          : `NGDA-${layout === "directory" ? "directory" : "profiles"}-${members.length}-members-${stamp}.pdf`;
      downloadBlob(blob, name);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The PDF could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Download PDF · ${members.length} member${members.length === 1 ? "" : "s"}`} onClose={onClose} wide>
      <h3 className="mb-2 text-sm font-semibold text-gray-800">1. Layout</h3>
      <div className="grid gap-2 sm:grid-cols-3">
        {LAYOUTS.map((l) => (
          <label
            key={l.id}
            className={`cursor-pointer rounded-lg border p-3 text-sm ${layout === l.id ? "border-brand bg-brand-soft" : "border-gray-200 hover:bg-gray-50"}`}
          >
            <input type="radio" name="layout" className="sr-only" checked={layout === l.id} onChange={() => setLayout(l.id)} />
            <span className="block font-medium">{l.title}</span>
            <span className="mt-0.5 block text-xs text-gray-600">{l.text}</span>
          </label>
        ))}
      </div>

      <h3 className="mb-2 mt-5 text-sm font-semibold text-gray-800">2. Fields to include</h3>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-gray-500">Presets:</span>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => setKeys(p.keys)}>
            {p.label}
          </button>
        ))}
        <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setKeys([])}>Clear all</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELD_GROUPS.map((g) => {
          const groupFields = FIELDS.filter((f) => f.group === g);
          const allOn = groupFields.every((f) => keys.includes(f.key));
          return (
            <fieldset key={g} className="rounded-lg border border-gray-200 p-3">
              <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={allOn} onChange={(e) => toggleGroup(g, e.target.checked)} />
                  {g}
                </label>
              </legend>
              <div className="grid grid-cols-1 gap-1">
                {groupFields.map((f) => (
                  <label key={f.key} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={keys.includes(f.key)} onChange={() => toggle(f.key)} />
                    {f.label}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      {layout !== "directory" ? (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={includePhoto} onChange={(e) => setIncludePhoto(e.target.checked)} />
          Include photo
        </label>
      ) : null}
      {layout === "directory" && keys.length > 8 ? (
        <p className="mt-3 text-xs text-amber-700">Tip: a directory reads best with 8 columns or fewer.</p>
      ) : null}

      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={download} disabled={busy}>
          {busy ? "Creating PDF…" : "Download PDF"}
        </button>
      </div>
    </Modal>
  );
}

/** Settings for the PDF; uses the built-in NGDA logo when none was uploaded in Settings. */
async function settingsWithLogo(): Promise<Settings> {
  const settings: Settings = { ...getSettings() };
  if (!settings.logo?.data) {
    const data = await publicFileAsDataUrl("/logo-print.png");
    if (data) settings.logo = { name: "logo.png", type: "image/png", data };
  }
  settings.watermark = await publicFileAsDataUrl("/logo-watermark.png");
  return settings;
}

/** A file from the app's public folder as a data URL; undefined if it can't be loaded (the PDF is still made). */
async function publicFileAsDataUrl(path: string): Promise<string | undefined> {
  try {
    const res = await fetch(path);
    if (!res.ok) return undefined;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}
