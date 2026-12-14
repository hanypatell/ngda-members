"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Child, DocKey, Member, StoredFile } from "@/lib/types";
import {
  BLOOD_GROUPS,
  DEGREE_GROUPS,
  DOCUMENTS,
  MEMBERSHIP_TYPES,
  PAYMENT_METHODS,
  SPECIALIZATIONS,
  STATUSES,
  memberCode,
} from "@/lib/options";
import { createMember, updateMember, useMembers } from "@/lib/store";
import { prepareDocument, preparePhoto, sizeLabel, useFileUrl } from "@/lib/files";
import { FIELDS } from "@/lib/fields";

type FormData = Omit<Member, "id" | "memberNo" | "history" | "createdAt" | "updatedAt" | "deletedAt">;

export function emptyMember(): FormData {
  return {
    name: "",
    bloodGroup: "",
    degrees: [],
    degreeOther: "",
    specialization: "",
    specializationOther: "",
    regNo: "",
    dob: "",
    joinDate: new Date().toISOString().slice(0, 10),
    nativePlace: "",
    taluka: "",
    district: "",
    clinicAddress: "",
    residenceAddress: "",
    mobile: "",
    hospitalPhone: "",
    clinicPhone: "",
    residencePhone: "",
    email: "",
    spouse: { name: "", bloodGroup: "", education: "", address: "", sameAddress: true },
    children: [],
    membershipType: "",
    amount: "",
    paymentMethod: "",
    paymentRef: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    receiptNo: "",
    status: "Active",
    remarks: "",
    documents: {},
  };
}

const REF_LABEL: Record<string, string> = {
  UPI: "UPI transaction ID",
  Cheque: "Cheque number",
  "Bank transfer": "Bank reference (NEFT/IMPS)",
  Other: "Reference / details",
};

export default function MemberForm({ existing }: { existing?: Member }) {
  const router = useRouter();
  const all = useMembers();
  const [d, setD] = useState<FormData>(() => {
    if (!existing) return emptyMember();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, memberNo, history, createdAt, updatedAt, deletedAt, ...rest } = existing;
    return structuredClone(rest);
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormData>(k: K, v: FormData[K]) => setD((p) => ({ ...p, [k]: v }));
  const setSpouse = (k: keyof FormData["spouse"], v: string | boolean) => setD((p) => ({ ...p, spouse: { ...p.spouse, [k]: v } }));
  const setChild = (i: number, k: keyof Child, v: string) =>
    setD((p) => ({ ...p, children: p.children.map((c, j) => (j === i ? { ...c, [k]: v } : c)) }));

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!d.name.trim()) e.name = "Name is required.";
    if (!d.degrees.length) e.degrees = "Tick at least one degree.";
    if (d.degrees.includes("Other") && !d.degreeOther.trim()) e.degreeOther = "Type the other degree.";
    if (d.specialization === "Other" && !d.specializationOther.trim()) e.specializationOther = "Type the specialization.";
    // Members imported from the old list may not have these; they are required for new members.
    const isNew = !existing;
    if ((isNew || d.mobile) && !/^\d{10}$/.test(d.mobile)) e.mobile = "Enter a 10-digit mobile number.";
    if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) e.email = "This email address does not look right.";
    if (isNew && !d.membershipType) e.membershipType = "Choose a membership type.";
    if (isNew && !d.paymentMethod) e.paymentMethod = "Choose how the fee was paid.";
    const others = all.filter((m) => m.id !== existing?.id);
    const dupMobile = d.mobile && others.find((m) => m.mobile === d.mobile);
    if (dupMobile) e.mobile = `This mobile number is already saved for ${dupMobile.name} (${memberCode(dupMobile)}).`;
    const dupReg = d.regNo.trim() && others.find((m) => m.regNo.trim().toLowerCase() === d.regNo.trim().toLowerCase());
    if (dupReg) e.regNo = `This registration number is already saved for ${dupReg.name} (${memberCode(dupReg)}).`;
    d.children.forEach((c, i) => {
      if (c.birthYear && !/^(19|20)\d{2}$/.test(c.birthYear)) e[`child${i}`] = "Year of birth should look like 2012.";
    });
    return e;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => document.querySelector("[data-error='true']")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    const clean: FormData = {
      ...d,
      name: d.name.trim(),
      children: d.children.filter((c) => c.name.trim()),
      degreeOther: d.degrees.includes("Other") ? d.degreeOther.trim() : "",
      specializationOther: d.specialization === "Other" ? d.specializationOther.trim() : "",
      paymentRef: d.paymentMethod === "Cash" ? "" : d.paymentRef,
    };
    setSaving(true);
    setUploadError("");
    try {
      if (existing) {
        await updateMember(existing.id, clean, changedLabels(existing, clean));
        router.push(`/members/${existing.id}`);
      } else {
        const m = await createMember(clean);
        router.push(`/members/${m.id}`);
      }
    } catch (err) {
      setSaving(false);
      setUploadError(err instanceof Error ? err.message : "Could not save. Please try again.");
    }
  }

  async function onPhoto(file?: File) {
    if (!file) return;
    setUploadError("");
    try {
      set("photo", await preparePhoto(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  async function onSpousePhoto(file?: File) {
    if (!file) return;
    setUploadError("");
    try {
      set("spousePhoto", await preparePhoto(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  async function onDoc(key: DocKey, file?: File) {
    if (!file) return;
    setUploadError("");
    try {
      const f = await prepareDocument(file);
      setD((p) => ({ ...p, documents: { ...p.documents, [key]: f } }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  const refLabel = REF_LABEL[d.paymentMethod];

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <Section title="Basic details">
        <div className="flex flex-col gap-5 sm:flex-row">
          <PhotoInput photo={d.photo} onPick={onPhoto} onRemove={() => set("photo", undefined)} />
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <Field label="Name *" error={errors.name} className="sm:col-span-2">
              <input className="input" value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Dr. Full Name" />
            </Field>
            <Field label="Blood group">
              <select className="input" value={d.bloodGroup} onChange={(e) => set("bloodGroup", e.target.value)}>
                <option value="">Select</option>
                {BLOOD_GROUPS.map((b) => <option key={b}>{b}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select className="input" value={d.status} onChange={(e) => set("status", e.target.value as Member["status"])}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Medical Council registration no." error={errors.regNo}>
              <input className="input" value={d.regNo} onChange={(e) => set("regNo", e.target.value)} />
            </Field>
            <Field label="Date of birth">
              <input className="input" type="date" value={d.dob} onChange={(e) => set("dob", e.target.value)} />
            </Field>
            <Field label="Date of joining NGDA">
              <input className="input" type="date" value={d.joinDate} onChange={(e) => set("joinDate", e.target.value)} />
            </Field>
          </div>
        </div>

        <Field label="Degree * (tick one or more)" error={errors.degrees} className="mt-5">
          <div className="grid gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
            {DEGREE_GROUPS.map((g) => (
              <div key={g.group}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{g.group}</p>
                {g.options.map((o) => (
                  <label key={o} className="flex items-center gap-2 py-0.5 text-sm">
                    <input
                      type="checkbox"
                      checked={d.degrees.includes(o)}
                      onChange={(e) => set("degrees", e.target.checked ? [...d.degrees, o] : d.degrees.filter((x) => x !== o))}
                    />
                    {o}
                  </label>
                ))}
              </div>
            ))}
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Anything else</p>
              <label className="flex items-center gap-2 py-0.5 text-sm">
                <input
                  type="checkbox"
                  checked={d.degrees.includes("Other")}
                  onChange={(e) => set("degrees", e.target.checked ? [...d.degrees, "Other"] : d.degrees.filter((x) => x !== "Other"))}
                />
                Other
              </label>
              {d.degrees.includes("Other") ? (
                <div data-error={!!errors.degreeOther}>
                  <input className="input mt-1" placeholder="Type degree" value={d.degreeOther} onChange={(e) => set("degreeOther", e.target.value)} />
                  {errors.degreeOther ? <p className="mt-1 text-xs text-red-700">{errors.degreeOther}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        </Field>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Specialization">
            <select className="input" value={d.specialization} onChange={(e) => set("specialization", e.target.value)}>
              <option value="">Select</option>
              {SPECIALIZATIONS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          {d.specialization === "Other" ? (
            <Field label="Type specialization *" error={errors.specializationOther}>
              <input className="input" value={d.specializationOther} onChange={(e) => set("specializationOther", e.target.value)} />
            </Field>
          ) : null}
        </div>
      </Section>

      <Section title="Native place">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Native place"><input className="input" value={d.nativePlace} onChange={(e) => set("nativePlace", e.target.value)} /></Field>
          <Field label="Taluka"><input className="input" value={d.taluka} onChange={(e) => set("taluka", e.target.value)} /></Field>
          <Field label="District"><input className="input" list="districts" value={d.district} onChange={(e) => set("district", e.target.value)} /></Field>
          <datalist id="districts">
            {["Mehsana", "Patan", "Banaskantha", "Sabarkantha", "Aravalli", "Gandhinagar", "Ahmedabad"].map((x) => <option key={x} value={x} />)}
          </datalist>
        </div>
      </Section>

      <Section title="Address">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Hospital / clinic address">
            <textarea className="input min-h-20" value={d.clinicAddress} onChange={(e) => set("clinicAddress", e.target.value)} />
          </Field>
          <Field label="Residence address">
            <textarea className="input min-h-20" value={d.residenceAddress} onChange={(e) => set("residenceAddress", e.target.value)} />
          </Field>
        </div>
      </Section>

      <Section title="Phones and email">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Mobile / WhatsApp *" error={errors.mobile}>
            <input
              className="input"
              inputMode="numeric"
              maxLength={10}
              value={d.mobile}
              onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))}
              placeholder="10 digits"
            />
          </Field>
          <Field label="Hospital phone"><input className="input" value={d.hospitalPhone} onChange={(e) => set("hospitalPhone", e.target.value)} /></Field>
          <Field label="Clinic phone"><input className="input" value={d.clinicPhone} onChange={(e) => set("clinicPhone", e.target.value)} /></Field>
          <Field label="Residence phone"><input className="input" value={d.residencePhone} onChange={(e) => set("residencePhone", e.target.value)} /></Field>
          <Field label="Email" error={errors.email} className="sm:col-span-2">
            <input className="input" type="email" value={d.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
        </div>
      </Section>

      <Section title="Family: spouse">
        <div className="flex flex-col gap-5 sm:flex-row">
        <PhotoInput photo={d.spousePhoto} onPick={onSpousePhoto} onRemove={() => set("spousePhoto", undefined)} hint="Spouse photo (for Husband & Wife membership)" />
        <div className="flex-1">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Spouse name"><input className="input" value={d.spouse.name} onChange={(e) => setSpouse("name", e.target.value)} /></Field>
          <Field label="Blood group">
            <select className="input" value={d.spouse.bloodGroup} onChange={(e) => setSpouse("bloodGroup", e.target.value)}>
              <option value="">Select</option>
              {BLOOD_GROUPS.map((b) => <option key={b}>{b}</option>)}
            </select>
          </Field>
          <Field label="Education"><input className="input" value={d.spouse.education} onChange={(e) => setSpouse("education", e.target.value)} /></Field>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={d.spouse.sameAddress} onChange={(e) => setSpouse("sameAddress", e.target.checked)} />
          Spouse address is the same as the member&apos;s residence address
        </label>
        {!d.spouse.sameAddress ? (
          <Field label="Spouse address" className="mt-3">
            <textarea className="input min-h-16" value={d.spouse.address} onChange={(e) => setSpouse("address", e.target.value)} />
          </Field>
        ) : null}
        </div>
        </div>
      </Section>

      <Section title="Family: children">
        {d.children.length === 0 ? <p className="mb-3 text-sm text-gray-500">No children added.</p> : null}
        <div className="space-y-3">
          {d.children.map((c, i) => (
            <div key={i} className="grid items-end gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-[2fr_90px_120px_2fr_auto]" data-error={!!errors[`child${i}`]}>
              <Field label={`Child ${i + 1} name`}><input className="input" value={c.name} onChange={(e) => setChild(i, "name", e.target.value)} /></Field>
              <Field label="Sex">
                <select className="input" value={c.sex} onChange={(e) => setChild(i, "sex", e.target.value)}>
                  <option value="">–</option>
                  <option value="M">M</option>
                  <option value="F">F</option>
                </select>
              </Field>
              <Field label="Year of birth" error={errors[`child${i}`]}>
                <input className="input" inputMode="numeric" maxLength={4} value={c.birthYear} onChange={(e) => setChild(i, "birthYear", e.target.value.replace(/\D/g, ""))} />
              </Field>
              <Field label="Education"><input className="input" value={c.education} onChange={(e) => setChild(i, "education", e.target.value)} /></Field>
              <button type="button" className="btn-ghost text-red-700" onClick={() => set("children", d.children.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn-outline mt-3"
          onClick={() => set("children", [...d.children, { name: "", sex: "", birthYear: "", education: "" }])}
        >
          + Add child
        </button>
      </Section>

      <Section title="Membership and payment (one-time fee)">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Membership type *" error={errors.membershipType}>
            <select
              className="input"
              value={d.membershipType}
              onChange={(e) => {
                const t = MEMBERSHIP_TYPES.find((x) => x.value === e.target.value);
                setD((p) => ({ ...p, membershipType: (t?.value ?? "") as Member["membershipType"], amount: t ? t.amount : "" }));
              }}
            >
              <option value="">Select</option>
              {MEMBERSHIP_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Amount paid (Rs)">
            <input
              className="input"
              inputMode="numeric"
              value={d.amount}
              onChange={(e) => set("amount", e.target.value === "" ? "" : Number(e.target.value.replace(/\D/g, "")))}
            />
          </Field>
          <Field label="Payment method *" error={errors.paymentMethod}>
            <select className="input" value={d.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)}>
              <option value="">Select</option>
              {PAYMENT_METHODS.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          {refLabel ? (
            <Field label={refLabel}><input className="input" value={d.paymentRef} onChange={(e) => set("paymentRef", e.target.value)} /></Field>
          ) : null}
          <Field label="Payment date"><input className="input" type="date" value={d.paymentDate} onChange={(e) => set("paymentDate", e.target.value)} /></Field>
          <Field label="Receipt no."><input className="input" value={d.receiptNo} onChange={(e) => set("receiptNo", e.target.value)} /></Field>
        </div>
      </Section>

      <Section title="Documents">
        <p className="mb-3 text-sm text-gray-500">
          Photos of documents are shrunk automatically before saving. PDFs must be under 1 MB.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {DOCUMENTS.map((doc) => (
            <DocInput
              key={doc.key}
              label={doc.label}
              file={d.documents[doc.key]}
              onPick={(f) => onDoc(doc.key, f)}
              onRemove={() => setD((p) => { const n = { ...p.documents }; delete n[doc.key]; return { ...p, documents: n }; })}
            />
          ))}
        </div>
      </Section>

      <Section title="Private remarks">
        <textarea
          className="input min-h-20"
          value={d.remarks}
          onChange={(e) => set("remarks", e.target.value)}
          placeholder="Only you can see this. It is never printed on PDFs."
        />
      </Section>

      {uploadError ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{uploadError}</p> : null}
      {Object.keys(errors).length ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Please fix the fields marked in red.</p>
      ) : null}

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <button type="button" className="btn-outline" onClick={() => router.back()}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Saving…" : existing ? "Save changes" : "Save member"}</button>
      </div>
    </form>
  );
}

function changedLabels(before: Member, after: FormData): string[] {
  const out = FIELDS.filter((f) => {
    const merged = { ...before, ...after } as Member;
    return f.get(before) !== f.get(merged);
  }).map((f) => f.label);
  const id = (f?: StoredFile) => f?.data ?? f?.path ?? "";
  if (id(before.photo) !== id(after.photo)) out.push("Photo");
  if (id(before.spousePhoto) !== id(after.spousePhoto)) out.push("Spouse photo");
  for (const d of DOCUMENTS) if (id(before.documents[d.key]) !== id(after.documents[d.key])) out.push(d.label);
  return out;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-base font-semibold text-brand">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, error, className = "", children }: { label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className} data-error={!!error}>
      <label className="label">{label}</label>
      <div className={error ? "[&_.input]:border-red-400" : ""}>{children}</div>
      {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

function PhotoInput({ photo, onPick, onRemove, hint = "Passport-size photo" }: { photo?: StoredFile; onPick: (f?: File) => void; onRemove: () => void; hint?: string }) {
  const url = useFileUrl(photo);
  return (
    <div className="flex w-36 shrink-0 flex-col items-center gap-2">
      <div className="grid h-44 w-36 place-items-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
        {photo && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Member photo" className="h-full w-full object-cover" />
        ) : (
          <span className="px-3 text-center text-xs text-gray-500">{hint}</span>
        )}
      </div>
      <label className="btn-outline w-full cursor-pointer text-xs">
        {photo ? "Change photo" : "Upload photo"}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onPick(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {photo ? (
        <button type="button" className="text-xs text-red-700 hover:underline" onClick={onRemove}>Remove</button>
      ) : null}
    </div>
  );
}

function DocInput({ label, file, onPick, onRemove }: { label: string; file?: StoredFile; onPick: (f?: File) => void; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-gray-200 p-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xs font-bold ${file ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-400"}`}>
        {file ? (file.type === "application/pdf" ? "PDF" : "IMG") : "–"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        <p className="truncate text-xs text-gray-500">{file ? `${file.name}${sizeLabel(file) ? ` · ${sizeLabel(file)}` : ""}${file.data ? " · not saved yet" : ""}` : "Not uploaded"}</p>
      </div>
      <label className="btn-outline cursor-pointer px-2.5 py-1.5 text-xs">
        {file ? "Replace" : "Upload"}
        <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => { onPick(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {file ? (
        <button type="button" className="text-xs text-red-700 hover:underline" onClick={onRemove}>Remove</button>
      ) : null}
    </div>
  );
}
