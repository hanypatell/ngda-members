import type { DocKey, Member } from "./types";

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export const DEGREE_GROUPS: { group: string; options: string[] }[] = [
  { group: "Modern medicine", options: ["MBBS", "MD", "MS", "DNB", "DM", "MCh"] },
  { group: "Diplomas", options: ["DGO", "DCH", "D.Ortho", "DA", "DOMS", "DPM", "DMRD", "DMRE", "DTCD", "Other diploma"] },
  { group: "Ayurveda", options: ["BAMS", "MD (Ayurveda)"] },
  { group: "Homeopathy", options: ["BHMS", "DHMS", "MD (Homeopathy)"] },
  { group: "Unani", options: ["BUMS"] },
  { group: "Dental", options: ["BDS", "MDS"] },
  { group: "Physiotherapy", options: ["BPT", "MPT"] },
];

export const ALL_DEGREES = DEGREE_GROUPS.flatMap((g) => g.options);

export const SPECIALIZATIONS = [
  "General Practice",
  "General Medicine",
  "General Surgery",
  "Obstetrics & Gynaecology",
  "Paediatrics",
  "Orthopaedics",
  "Ophthalmology",
  "ENT",
  "Dermatology",
  "Psychiatry",
  "Anaesthesiology",
  "Radiology",
  "Pathology",
  "Cardiology",
  "Neurology",
  "Neurosurgery",
  "Nephrology",
  "Urology",
  "Gastroenterology",
  "Pulmonology",
  "Oncology",
  "Endocrinology",
  "Plastic Surgery",
  "Dentistry",
  "Ayurveda",
  "Homeopathy",
  "Physiotherapy",
  "Preventive & Social Medicine",
  "Public Health",
  "Medical Laboratory Technology",
  "Naturopathy & Yoga",
  "Other",
];

export const MEMBERSHIP_TYPES: { value: Member["membershipType"]; label: string; amount: number }[] = [
  { value: "Single", label: "Single (Rs 1000)", amount: 1000 },
  { value: "Husband & Wife", label: "Husband & Wife (Rs 1500)", amount: 1500 },
];

export const PAYMENT_METHODS = ["Cash", "UPI", "Cheque", "Bank transfer", "Other"];

export const STATUSES: Member["status"][] = ["Active", "Inactive", "Deceased"];

export const DOCUMENTS: { key: DocKey; label: string }[] = [
  { key: "degree", label: "Degree certificate" },
  { key: "registration", label: "Registration certificate" },
  { key: "address", label: "Address proof" },
  { key: "identity", label: "Identity proof" },
];

export function degreeText(m: Member): string {
  const list = m.degrees.filter((d) => d !== "Other");
  if (m.degrees.includes("Other") && m.degreeOther.trim()) list.push(m.degreeOther.trim());
  return list.join(", ");
}

export function specializationText(m: Member): string {
  if (m.specialization === "Other") return m.specializationOther.trim() || "Other";
  return m.specialization;
}

export function memberCode(m: Pick<Member, "memberNo">): string {
  return `NGDA-${String(m.memberNo).padStart(4, "0")}`;
}

export function initials(name: string): string {
  return name
    .replace(/^dr\.?\s*/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function missingDocs(m: Member): string[] {
  const out: string[] = [];
  if (!m.photo) out.push("Photo");
  for (const d of DOCUMENTS) if (!m.documents[d.key]) out.push(d.label);
  return out;
}
