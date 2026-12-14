"use client";

import { useState } from "react";
import { initials } from "@/lib/options";
import { useFileUrl } from "@/lib/files";
import type { Member } from "@/lib/types";

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold text-navy">{title}</h1>
        {sub ? <p className="mt-1.5 text-sm text-gray-600">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Avatar({ m, size = 40 }: { m: Pick<Member, "name" | "photo">; size?: number }) {
  const url = useFileUrl(m.photo);
  if (m.photo && url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand-deep"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials(m.name)}
    </span>
  );
}

export function StatusChip({ status }: { status: Member["status"] }) {
  const cls =
    status === "Active" ? "bg-green-50 text-green-700" : status === "Inactive" ? "bg-gray-100 text-gray-600" : "bg-slate-200 text-slate-700";
  return <span className={`chip ${cls}`}>{status}</span>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-200 bg-white px-5 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button className="btn-ghost px-2" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/** Association logo: the logo uploaded in Settings, else /logo.png, else "NG". */
export function Logo({ src, size = 36 }: { src?: string; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = src || "/logo.png";
  if (failed === url) {
    return (
      <span
        className="grid shrink-0 place-items-center rounded-lg bg-brand font-bold text-white"
        style={{ width: size, height: size, fontSize: size * 0.38 }}
      >
        NG
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt="NGDA logo"
      width={size}
      height={size}
      className="shrink-0 rounded-lg object-contain"
      style={{ width: size, height: size }}
      onError={() => setFailed(url)}
    />
  );
}
