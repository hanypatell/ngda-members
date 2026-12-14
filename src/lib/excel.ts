"use client";

import type { Child, Member } from "./types";
import { ALL_DEGREES, BLOOD_GROUPS, MEMBERSHIP_TYPES, PAYMENT_METHODS, SPECIALIZATIONS, STATUSES } from "./options";
import { FIELDS } from "./fields";

type NewMember = Omit<Member, "id" | "memberNo" | "history" | "createdAt" | "updatedAt">;

const CHILD_SLOTS = 4;

// Column order used by both the export and the import template.
const IMPORT_COLUMNS = [
  "Name",
  "Blood group",
  "Degree",
  "Specialization",
  "Registration no.",
  "Date of birth",
  "Date of joining",
  "Native place",
  "Taluka",
  "District",
  "Hospital / clinic address",
  "Residence address",
  "Mobile / WhatsApp",
  "Hospital phone",
  "Clinic phone",
  "Residence phone",
  "Email",
  "Spouse name",
  "Spouse blood group",
  "Spouse education",
  "Spouse address",
  ...Array.from({ length: CHILD_SLOTS }, (_, i) => [
    `Child ${i + 1} name`,
    `Child ${i + 1} sex (M/F)`,
    `Child ${i + 1} year of birth`,
    `Child ${i + 1} education`,
  ]).flat(),
  "Membership type",
  "Amount (Rs)",
  "Payment method",
  "Payment reference",
  "Payment date",
  "Receipt no.",
  "Status",
  "Private remarks",
];

async function newWorkbook() {
  const ExcelJS = (await import("exceljs")).default;
  return new ExcelJS.Workbook();
}

function styleHeader(row: { font?: unknown; eachCell: (fn: (c: { fill?: unknown; font?: unknown }) => void) => void }) {
  row.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB3261E" } };
  });
}

export async function exportMembers(members: Member[]): Promise<Blob> {
  const wb = await newWorkbook();
  const ws = wb.addWorksheet("Members");
  const cols = FIELDS.filter((f) => f.key !== "children");
  const header = [
    ...cols.map((f) => f.label),
    ...Array.from({ length: CHILD_SLOTS }, (_, i) => [
      `Child ${i + 1} name`,
      `Child ${i + 1} sex (M/F)`,
      `Child ${i + 1} year of birth`,
      `Child ${i + 1} education`,
    ]).flat(),
  ];
  ws.addRow(header);
  styleHeader(ws.getRow(1));
  for (const m of members) {
    const kids = Array.from({ length: CHILD_SLOTS }, (_, i) => {
      const c = m.children[i];
      return c ? [c.name, c.sex, c.birthYear, c.education] : ["", "", "", ""];
    }).flat();
    // Dates go out as YYYY-MM-DD so a re-import reads them back exactly.
    ws.addRow([
      ...cols.map((f) => (["dob", "joinDate", "paymentDate"].includes(f.key) ? (m[f.key as "dob"] ?? "") : f.get(m))),
      ...kids,
    ]);
  }
  ws.columns.forEach((c) => (c.width = 18));
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function importTemplate(): Promise<Blob> {
  const wb = await newWorkbook();
  const ws = wb.addWorksheet("Members");
  ws.addRow(IMPORT_COLUMNS);
  styleHeader(ws.getRow(1));
  ws.addRow([
    "Dr. Example Name", "B+", "MBBS, MD", "General Medicine", "G-12345", "1980-05-21", "2024-01-10",
    "Visnagar", "Visnagar", "Mehsana", "12, Shiv Complex, Adajan, Surat", "B-101, Sunrise Apts, Adajan, Surat",
    "9800000000", "", "0261-2600000", "", "example@example.com",
    "Spouse Name", "O+", "B.Com", "Same as member",
    "Child Name", "M", "2012", "Class 9", "", "", "", "", "", "", "", "", "", "", "", "",
    "Husband & Wife", 1500, "UPI", "UPI123456", "2024-01-10", "R-100", "Active", "",
  ]);
  ws.columns.forEach((c) => (c.width = 20));
  const help = wb.addWorksheet("Allowed values");
  help.addRow(["Field", "Allowed values"]);
  styleHeader(help.getRow(1));
  help.addRow(["Blood group", BLOOD_GROUPS.join(", ")]);
  help.addRow(["Degree (comma separated)", ALL_DEGREES.join(", ") + " (anything else is saved as Other)"]);
  help.addRow(["Specialization", SPECIALIZATIONS.join(", ") + " (anything else is saved as Other)"]);
  help.addRow(["Membership type", MEMBERSHIP_TYPES.map((t) => t.value).join(", ")]);
  help.addRow(["Payment method", PAYMENT_METHODS.join(", ")]);
  help.addRow(["Status", STATUSES.join(", ")]);
  help.addRow(["Dates", "YYYY-MM-DD, e.g. 2024-01-10"]);
  help.getColumn(1).width = 28;
  help.getColumn(2).width = 120;
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

function cellText(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as { text?: string; result?: unknown; richText?: { text: string }[]; hyperlink?: string };
    if (o.richText) return o.richText.map((r) => r.text).join("");
    if (o.text) return String(o.text);
    if (o.result != null) return cellText(o.result);
    return "";
  }
  return String(v).trim();
}

function toIsoDate(v: string): string {
  if (!v) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); // DD/MM/YYYY
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(v);
  return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function pick<T extends string>(value: string, allowed: readonly T[]): T | "" {
  const hit = allowed.find((a) => a.toLowerCase() === value.toLowerCase());
  return hit ?? "";
}

export interface ImportResult {
  rows: NewMember[];
  problems: string[];
}

export async function parseImport(file: File): Promise<ImportResult> {
  const wb = await newWorkbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) return { rows: [], problems: ["The file has no sheets."] };

  const headers: Record<string, number> = {};
  ws.getRow(1).eachCell((c, col) => (headers[cellText(c.value).toLowerCase()] = col));
  const has = (h: string) => headers[h.toLowerCase()] != null;
  if (!has("Name")) return { rows: [], problems: ['The first row must have the column headings, including "Name".'] };

  const rows: NewMember[] = [];
  const problems: string[] = [];

  ws.eachRow((row, n) => {
    if (n === 1) return;
    const get = (h: string) => (has(h) ? cellText(row.getCell(headers[h.toLowerCase()]).value) : "");
    const name = get("Name");
    if (!name) return;

    const degreeParts = get("Degree").split(/[,+/]/).map((d) => d.trim()).filter(Boolean);
    const known = degreeParts.map((d) => pick(d, ALL_DEGREES)).filter(Boolean) as string[];
    const unknown = degreeParts.filter((d) => !pick(d, ALL_DEGREES));
    const specRaw = get("Specialization");
    const spec = pick(specRaw, SPECIALIZATIONS);
    const type = pick(get("Membership type"), ["Single", "Husband & Wife"] as const);
    const method = pick(get("Payment method"), PAYMENT_METHODS);
    const status = pick(get("Status"), STATUSES) || "Active";
    const spouseAddr = get("Spouse address");

    const children: Child[] = [];
    for (let i = 1; i <= 8; i++) {
      const cn = get(`Child ${i} name`);
      if (!cn) continue;
      const sex = get(`Child ${i} sex (M/F)`).toUpperCase();
      children.push({
        name: cn,
        sex: sex === "M" || sex === "F" ? sex : "",
        birthYear: get(`Child ${i} year of birth`),
        education: get(`Child ${i} education`),
      });
    }

    const mobile = get("Mobile / WhatsApp").replace(/\D/g, "").slice(-10);
    if (mobile && mobile.length !== 10) problems.push(`Row ${n} (${name}): mobile number is not 10 digits.`);
    const amountRaw = get("Amount (Rs)").replace(/[^\d.]/g, "");

    rows.push({
      name,
      bloodGroup: pick(get("Blood group").toUpperCase(), BLOOD_GROUPS),
      degrees: unknown.length ? [...known, "Other"] : known,
      degreeOther: unknown.join(", "),
      specialization: spec || (specRaw ? "Other" : ""),
      specializationOther: spec ? "" : specRaw,
      regNo: get("Registration no."),
      dob: toIsoDate(get("Date of birth")),
      joinDate: toIsoDate(get("Date of joining")),
      nativePlace: get("Native place"),
      taluka: get("Taluka"),
      district: get("District"),
      clinicAddress: get("Hospital / clinic address"),
      residenceAddress: get("Residence address"),
      mobile,
      hospitalPhone: get("Hospital phone"),
      clinicPhone: get("Clinic phone"),
      residencePhone: get("Residence phone"),
      email: get("Email"),
      spouse: {
        name: get("Spouse name"),
        bloodGroup: pick(get("Spouse blood group").toUpperCase(), BLOOD_GROUPS),
        education: get("Spouse education"),
        sameAddress: !spouseAddr || /same as member/i.test(spouseAddr),
        address: /same as member/i.test(spouseAddr) ? "" : spouseAddr,
      },
      children,
      membershipType: type,
      amount: amountRaw ? Number(amountRaw) : type ? (type === "Single" ? 1000 : 1500) : "",
      paymentMethod: method || (get("Payment method") ? "Other" : ""),
      paymentRef: get("Payment reference"),
      paymentDate: toIsoDate(get("Payment date")),
      receiptNo: get("Receipt no."),
      status,
      remarks: get("Private remarks"),
      documents: {},
    });
  });

  return { rows, problems };
}
