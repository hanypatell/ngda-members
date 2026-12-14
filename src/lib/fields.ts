import type { Member } from "./types";
import { DOCUMENTS, degreeText, formatDate, memberCode, specializationText } from "./options";

export type FieldGroup =
  | "Basic"
  | "Native place"
  | "Addresses"
  | "Contact"
  | "Spouse"
  | "Children"
  | "Membership"
  | "Private";

export interface FieldDef {
  key: string;
  label: string;
  group: FieldGroup;
  get: (m: Member) => string;
}

const spouseAddress = (m: Member) =>
  m.spouse.name ? (m.spouse.sameAddress ? "Same as member" : m.spouse.address) : "";

export const FIELDS: FieldDef[] = [
  { key: "memberId", label: "Member ID", group: "Basic", get: memberCode },
  { key: "name", label: "Name", group: "Basic", get: (m) => m.name },
  { key: "bloodGroup", label: "Blood group", group: "Basic", get: (m) => m.bloodGroup },
  { key: "degree", label: "Degree", group: "Basic", get: degreeText },
  { key: "specialization", label: "Specialization", group: "Basic", get: specializationText },
  { key: "regNo", label: "Registration no.", group: "Basic", get: (m) => m.regNo },
  { key: "dob", label: "Date of birth", group: "Basic", get: (m) => formatDate(m.dob) },
  { key: "joinDate", label: "Date of joining", group: "Basic", get: (m) => formatDate(m.joinDate) },
  { key: "status", label: "Status", group: "Basic", get: (m) => m.status },

  { key: "nativePlace", label: "Native place", group: "Native place", get: (m) => m.nativePlace },
  { key: "taluka", label: "Taluka", group: "Native place", get: (m) => m.taluka },
  { key: "district", label: "District", group: "Native place", get: (m) => m.district },

  { key: "clinicAddress", label: "Hospital / clinic address", group: "Addresses", get: (m) => m.clinicAddress },
  { key: "residenceAddress", label: "Residence address", group: "Addresses", get: (m) => m.residenceAddress },

  { key: "mobile", label: "Mobile / WhatsApp", group: "Contact", get: (m) => m.mobile },
  { key: "hospitalPhone", label: "Hospital phone", group: "Contact", get: (m) => m.hospitalPhone },
  { key: "clinicPhone", label: "Clinic phone", group: "Contact", get: (m) => m.clinicPhone },
  { key: "residencePhone", label: "Residence phone", group: "Contact", get: (m) => m.residencePhone },
  { key: "email", label: "Email", group: "Contact", get: (m) => m.email },

  { key: "spouseName", label: "Spouse name", group: "Spouse", get: (m) => m.spouse.name },
  { key: "spouseBlood", label: "Spouse blood group", group: "Spouse", get: (m) => m.spouse.bloodGroup },
  { key: "spouseEducation", label: "Spouse education", group: "Spouse", get: (m) => m.spouse.education },
  { key: "spouseAddress", label: "Spouse address", group: "Spouse", get: spouseAddress },

  {
    key: "children",
    label: "Children",
    group: "Children",
    get: (m) =>
      m.children
        .map((c) => [c.name, c.sex, c.birthYear, c.education].filter(Boolean).join(" / "))
        .join("; "),
  },

  { key: "membershipType", label: "Membership type", group: "Membership", get: (m) => m.membershipType },
  { key: "amount", label: "Amount (Rs)", group: "Membership", get: (m) => (m.amount === "" ? "" : String(m.amount)) },
  { key: "paymentMethod", label: "Payment method", group: "Membership", get: (m) => m.paymentMethod },
  { key: "paymentRef", label: "Payment reference", group: "Membership", get: (m) => m.paymentRef },
  { key: "paymentDate", label: "Payment date", group: "Membership", get: (m) => formatDate(m.paymentDate) },
  { key: "receiptNo", label: "Receipt no.", group: "Membership", get: (m) => m.receiptNo },

  {
    key: "documents",
    label: "Documents submitted",
    group: "Membership",
    get: (m) => [m.photo ? "Photo" : "", ...DOCUMENTS.filter((d) => m.documents[d.key]).map((d) => d.label)].filter(Boolean).join(", "),
  },

  { key: "remarks", label: "Private remarks", group: "Private", get: (m) => m.remarks },
];

export const FIELD_GROUPS: FieldGroup[] = [
  "Basic",
  "Native place",
  "Addresses",
  "Contact",
  "Spouse",
  "Children",
  "Membership",
];

export const PRESETS: { id: string; label: string; keys: string[] }[] = [
  {
    id: "public",
    label: "Public contact",
    keys: ["name", "degree", "specialization", "clinicAddress", "clinicPhone"],
  },
  {
    id: "full",
    label: "Full profile",
    keys: FIELDS.filter((f) => f.group !== "Private").map((f) => f.key),
  },
  {
    id: "blood",
    label: "Blood donor list",
    keys: ["name", "bloodGroup", "mobile", "district"],
  },
];
