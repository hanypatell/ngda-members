"use client";

// Data store backed by Supabase. All members (about 250) are loaded once after
// login and kept in memory, so search and filters are instant.

import { useSyncExternalStore } from "react";
import type { DocKey, HistoryEntry, Member, Settings, StoredFile } from "./types";
import { BUCKET, supabase } from "./supabase";
import { prefetchSignedUrls } from "./files";

const TRASH_DAYS = 90;

const DEFAULT_SETTINGS: Settings = {
  assocName: "North Gujarat Doctors' Association",
  assocAddress: "Surat",
};

export type NewMember = Omit<Member, "id" | "memberNo" | "history" | "createdAt" | "updatedAt" | "deletedAt">;

type LoadState = { status: "idle" | "loading" | "ready" | "error"; error?: string };

let members: Member[] = [];
let settings: Settings = DEFAULT_SETTINGS;
let loadState: LoadState = { status: "idle" };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function fail(what: string, error: { message?: string } | null): never {
  const msg = error?.message ?? "";
  if (/fetch|network/i.test(msg)) throw new Error(`${what}: no internet connection. Please try again.`);
  throw new Error(`${what}. ${msg}`.trim());
}

// ---------- row mapping (database columns use snake_case) ----------

type Row = Record<string, unknown>;

const dateOrNull = (v: string) => (v ? v : null);

function fromRow(r: Row): Member {
  const str = (k: string) => (r[k] as string | null) ?? "";
  return {
    id: r.id as string,
    memberNo: Number(r.member_no),
    name: str("name"),
    bloodGroup: str("blood_group"),
    degrees: (r.degrees as string[]) ?? [],
    degreeOther: str("degree_other"),
    specialization: str("specialization"),
    specializationOther: str("specialization_other"),
    regNo: str("reg_no"),
    dob: str("dob"),
    joinDate: str("join_date"),
    nativePlace: str("native_place"),
    taluka: str("taluka"),
    district: str("district"),
    clinicAddress: str("clinic_address"),
    residenceAddress: str("residence_address"),
    mobile: str("mobile"),
    hospitalPhone: str("hospital_phone"),
    clinicPhone: str("clinic_phone"),
    residencePhone: str("residence_phone"),
    email: str("email"),
    spouse: { name: "", bloodGroup: "", education: "", address: "", sameAddress: true, ...((r.spouse as object) ?? {}) },
    children: (r.children as Member["children"]) ?? [],
    membershipType: str("membership_type") as Member["membershipType"],
    amount: r.amount == null ? "" : Number(r.amount),
    paymentMethod: str("payment_method"),
    paymentRef: str("payment_ref"),
    paymentDate: str("payment_date"),
    receiptNo: str("receipt_no"),
    status: (str("status") || "Active") as Member["status"],
    remarks: str("remarks"),
    photo: (r.photo as StoredFile | null) ?? undefined,
    spousePhoto: (r.spouse_photo as StoredFile | null) ?? undefined,
    documents: (r.documents as Member["documents"]) ?? {},
    history: (r.history as HistoryEntry[]) ?? [],
    createdAt: str("created_at"),
    updatedAt: str("updated_at"),
    deletedAt: (r.deleted_at as string | null) ?? undefined,
  };
}

function toRow(m: NewMember): Row {
  return {
    name: m.name,
    blood_group: m.bloodGroup,
    degrees: m.degrees,
    degree_other: m.degreeOther,
    specialization: m.specialization,
    specialization_other: m.specializationOther,
    reg_no: m.regNo,
    dob: dateOrNull(m.dob),
    join_date: dateOrNull(m.joinDate),
    native_place: m.nativePlace,
    taluka: m.taluka,
    district: m.district,
    clinic_address: m.clinicAddress,
    residence_address: m.residenceAddress,
    mobile: m.mobile,
    hospital_phone: m.hospitalPhone,
    clinic_phone: m.clinicPhone,
    residence_phone: m.residencePhone,
    email: m.email,
    spouse: m.spouse,
    children: m.children,
    membership_type: m.membershipType,
    amount: m.amount === "" ? null : m.amount,
    payment_method: m.paymentMethod,
    payment_ref: m.paymentRef,
    payment_date: dateOrNull(m.paymentDate),
    receipt_no: m.receiptNo,
    status: m.status,
    remarks: m.remarks,
    photo: m.photo ?? null,
    spouse_photo: m.spousePhoto ?? null,
    documents: m.documents,
  };
}

// ---------- files ----------

const savedFile = (f: StoredFile): StoredFile => ({ name: f.name, type: f.type, size: f.size, path: f.path });

async function uploadIfNew(memberId: string, slot: string, f?: StoredFile): Promise<StoredFile | undefined> {
  if (!f) return undefined;
  if (!f.data) return savedFile(f); // already in storage
  const ext = f.type === "application/pdf" ? "pdf" : "jpg";
  const path = `${memberId}/${slot}-${Date.now()}.${ext}`;
  const body = await (await fetch(f.data)).blob();
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: f.type, upsert: false });
  if (error) fail(`Could not upload ${f.name}`, error);
  return { name: f.name, type: f.type, size: f.size ?? body.size, path };
}

async function saveFiles(memberId: string, data: NewMember): Promise<NewMember> {
  const documents: Partial<Record<DocKey, StoredFile>> = {};
  for (const [k, f] of Object.entries(data.documents) as [DocKey, StoredFile][]) {
    const saved = await uploadIfNew(memberId, k, f);
    if (saved) documents[k] = saved;
  }
  return {
    ...data,
    photo: await uploadIfNew(memberId, "photo", data.photo),
    spousePhoto: await uploadIfNew(memberId, "spouse-photo", data.spousePhoto),
    documents,
  };
}

function filePaths(m: Pick<Member, "photo" | "spousePhoto" | "documents">): string[] {
  return [m.photo, m.spousePhoto, ...Object.values(m.documents)].map((f) => f?.path).filter((p): p is string => !!p);
}

async function removeFiles(paths: string[]) {
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}

// ---------- loading ----------

export function ensureLoaded(): Promise<void> {
  if (loadState.status === "ready") return Promise.resolve();
  if (loading) return loading;
  loadState = { status: "loading" };
  emit();
  loading = (async () => {
    try {
      const [mRes, sRes] = await Promise.all([
        supabase.from("members").select("*").order("member_no"),
        supabase.from("settings").select("*").eq("id", 1).maybeSingle(),
      ]);
      if (mRes.error) fail("Could not load members", mRes.error);
      members = (mRes.data ?? []).map(fromRow);
      if (sRes.data) {
        settings = {
          assocName: sRes.data.assoc_name,
          assocAddress: sRes.data.assoc_address,
          logo: sRes.data.logo ?? undefined,
        };
      }
      loadState = { status: "ready" };
      emit();
      purgeOldTrash().catch(() => {});
      prefetchSignedUrls(members.map((m) => m.photo?.path).filter((p): p is string => !!p)).catch(() => {});
    } catch (e) {
      loadState = { status: "error", error: e instanceof Error ? e.message : "Could not load members." };
      emit();
    } finally {
      loading = null;
    }
  })();
  return loading;
}

export function resetStore() {
  members = [];
  settings = DEFAULT_SETTINGS;
  loadState = { status: "idle" };
  emit();
}

async function purgeOldTrash() {
  const cutoff = Date.now() - TRASH_DAYS * 864e5;
  for (const m of members.filter((x) => x.deletedAt && new Date(x.deletedAt).getTime() < cutoff)) {
    await purgeMember(m.id);
  }
}

// ---------- hooks ----------

export function useLoadState(): LoadState {
  return useSyncExternalStore(subscribe, () => loadState, () => loadState);
}

const EMPTY: Member[] = [];
export function useAllMembers(): Member[] {
  return useSyncExternalStore(subscribe, () => members, () => EMPTY);
}

export function useMembers(): Member[] {
  return useAllMembers().filter((m) => !m.deletedAt);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, () => settings, () => DEFAULT_SETTINGS);
}

export function getSettings(): Settings {
  return settings;
}

export function getMember(id: string): Member | undefined {
  return members.find((m) => m.id === id);
}

// ---------- changes ----------

const stamp = (action: string): HistoryEntry => ({ at: new Date().toISOString(), action });

function replaceLocal(m: Member) {
  members = members.some((x) => x.id === m.id) ? members.map((x) => (x.id === m.id ? m : x)) : [...members, m];
  members.sort((a, b) => a.memberNo - b.memberNo);
  emit();
}

export async function createMember(data: NewMember): Promise<Member> {
  const id = crypto.randomUUID();
  const withFiles = await saveFiles(id, data);
  const { data: row, error } = await supabase
    .from("members")
    .insert({ ...toRow(withFiles), id, history: [stamp("Member added")] })
    .select()
    .single();
  if (error) {
    await removeFiles(filePaths(withFiles as Member));
    fail("Could not save the member", error);
  }
  const m = fromRow(row);
  replaceLocal(m);
  return m;
}

export async function updateMember(id: string, data: NewMember, changed: string[]) {
  const before = getMember(id);
  if (!before) throw new Error("This member no longer exists.");
  const withFiles = await saveFiles(id, data);
  const action = changed.length ? `Edited: ${changed.join(", ")}` : "Saved (no changes)";
  const { data: row, error } = await supabase
    .from("members")
    .update({ ...toRow(withFiles), history: [stamp(action), ...before.history], updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) fail("Could not save the changes", error);
  const after = fromRow(row);
  // Delete files that were removed or replaced.
  const keep = new Set(filePaths(after));
  await removeFiles(filePaths(before).filter((p) => !keep.has(p))).catch(() => {});
  replaceLocal(after);
}

async function patch(id: string, values: Row, action: string) {
  const before = getMember(id);
  if (!before) return;
  const { data: row, error } = await supabase
    .from("members")
    .update({ ...values, history: [stamp(action), ...before.history] })
    .eq("id", id)
    .select()
    .single();
  if (error) fail("Could not save", error);
  replaceLocal(fromRow(row));
}

export function softDelete(id: string) {
  return patch(id, { deleted_at: new Date().toISOString() }, "Moved to trash");
}

export function restoreMember(id: string) {
  return patch(id, { deleted_at: null }, "Restored from trash");
}

export async function purgeMember(id: string) {
  const m = getMember(id);
  const { error } = await supabase.from("members").delete().eq("id", id);
  if (error) fail("Could not delete", error);
  if (m) await removeFiles(filePaths(m)).catch(() => {});
  members = members.filter((x) => x.id !== id);
  emit();
}

export async function importMembers(rows: NewMember[]): Promise<number> {
  let added = 0;
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100).map((r) => ({ ...toRow(r), history: [stamp("Imported from Excel")] }));
    const { data, error } = await supabase.from("members").insert(chunk).select();
    if (error) fail(`Imported ${added} members, then stopped`, error);
    data.map(fromRow).forEach((m) => members.push(m));
    added += data.length;
    members.sort((a, b) => a.memberNo - b.memberNo);
    members = [...members];
    emit();
  }
  return added;
}

export async function saveSettings(next: Settings) {
  const { error } = await supabase
    .from("settings")
    .upsert({ id: 1, assoc_name: next.assocName, assoc_address: next.assocAddress, logo: next.logo ?? null });
  if (error) fail("Could not save settings", error);
  settings = next;
  emit();
}
