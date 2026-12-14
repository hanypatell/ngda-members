export type Sex = "M" | "F" | "";

export interface Child {
  name: string;
  sex: Sex;
  birthYear: string;
  education: string;
}

export interface Spouse {
  name: string;
  bloodGroup: string;
  education: string;
  address: string;
  sameAddress: boolean;
}

export type DocKey = "degree" | "registration" | "address" | "identity";

export interface StoredFile {
  name: string;
  type: string; // mime type
  size?: number; // bytes
  path?: string; // location in the private storage bucket (saved files)
  data?: string; // data URL (a new upload not saved yet, or the small PDF logo)
}

export interface HistoryEntry {
  at: string; // ISO date-time
  action: string;
}

export interface Member {
  id: string;
  memberNo: number;
  name: string;
  bloodGroup: string;
  degrees: string[];
  degreeOther: string;
  specialization: string;
  specializationOther: string;
  regNo: string;
  dob: string;
  joinDate: string;

  nativePlace: string;
  taluka: string;
  district: string;

  clinicAddress: string;
  residenceAddress: string;

  mobile: string;
  hospitalPhone: string;
  clinicPhone: string;
  residencePhone: string;
  email: string;

  spouse: Spouse;
  children: Child[];

  membershipType: "" | "Single" | "Husband & Wife";
  amount: number | "";
  paymentMethod: string;
  paymentRef: string;
  paymentDate: string;
  receiptNo: string;

  status: "Active" | "Inactive" | "Deceased";
  remarks: string;

  photo?: StoredFile;
  spousePhoto?: StoredFile;
  documents: Partial<Record<DocKey, StoredFile>>;

  history: HistoryEntry[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Settings {
  assocName: string;
  assocAddress: string;
  logo?: StoredFile;
  /** Faint logo printed in the middle of PDF pages (data URL). Only used while making a PDF, never saved. */
  watermark?: string;
}
