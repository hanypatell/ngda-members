"use client";
/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop */

// Member profile PDF laid out like NGDA's paper membership form:
// title with photo boxes, "Label:- ______" lines, the same sections, plus the new fields.

import { Image, Page, Path, Polygon, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { Member, Settings } from "./types";
import { DOCUMENTS, degreeText, formatDate, memberCode, specializationText } from "./options";

const RED = "#C0141B";
const INK = "#111111";
const PEN = "#1B3A8C"; // answers printed in blue, like a filled-in form
const RULE = "#555555";

const s = StyleSheet.create({
  page: { paddingTop: 26, paddingBottom: 40, paddingHorizontal: 42, fontSize: 10.5, color: INK, fontFamily: "Helvetica" },
  top: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
  photoBox: { width: 78, height: 96, borderWidth: 1, borderColor: "#999", alignItems: "center", justifyContent: "center" },
  photo: { width: 78, height: 96, objectFit: "cover" },
  photoHint: { fontSize: 7.5, color: "#999", textAlign: "center" },
  titleWrap: { flex: 1, alignItems: "center", paddingTop: 0, paddingHorizontal: 6 },
  logo: { width: 118, height: 118, objectFit: "contain", borderRadius: 59 },
  title: { fontSize: 14.5, fontFamily: "Helvetica-Bold", color: RED, textDecoration: "underline", textAlign: "center", letterSpacing: 0.3 },
  city: { fontSize: 15, fontFamily: "Helvetica-Bold", color: RED, textDecoration: "underline", marginTop: 6 },
  meta: { fontSize: 8.5, color: "#444", marginTop: 6 },
  row: { flexDirection: "row", alignItems: "flex-end", marginTop: 7.5 },
  item: { flexDirection: "row", alignItems: "flex-end" },
  label: { fontSize: 10.5 },
  blank: { flex: 1, borderBottomWidth: 0.8, borderBottomColor: RULE, borderBottomStyle: "dashed", minHeight: 13, paddingLeft: 4, paddingBottom: 1 },
  value: { fontSize: 10.5, color: PEN },
  heading: { flexDirection: "row", alignItems: "center", marginTop: 11 },
  headingText: { fontSize: 11, fontFamily: "Helvetica-Bold", marginLeft: 5 },
  indent: { marginLeft: 22 },
  num: { width: 22, fontSize: 10.5 },
  bulletDot: { width: 12, fontSize: 10.5 },
  childHead: { flexDirection: "row", marginTop: 9 },
  childHeadText: { fontSize: 10, fontFamily: "Helvetica-Bold" },
  box: { width: 9, height: 9, borderWidth: 0.8, borderColor: INK, marginRight: 4, alignItems: "center", justifyContent: "center" },
  footer: { position: "absolute", bottom: 18, left: 42, right: 42, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: "#777" },
});

function Pointer() {
  return (
    <Svg width={12} height={9} viewBox="0 0 12 9">
      <Polygon points="0,1.5 7,1.5 7,0 12,4.5 7,9 7,7.5 0,7.5" fill={RED} />
    </Svg>
  );
}

function Tick() {
  return (
    <Svg width={8} height={8} viewBox="0 0 8 8">
      <Path d="M1 4.2 L3.2 6.4 L7 1.6" stroke={PEN} strokeWidth={1.4} fill="none" />
    </Svg>
  );
}

function CheckBox({ on, label }: { on: boolean; label: string }) {
  return (
    <View style={[s.item, { marginRight: 14, alignItems: "center" }]}>
      <View style={s.box}>{on ? <Tick /> : null}</View>
      <Text style={{ fontSize: 10 }}>{label}</Text>
    </View>
  );
}

/** "Label:- ______value______" */
function Blank({ label, value, flex = 1, sep = ":-" }: { label: string; value: string; flex?: number; sep?: string }) {
  return (
    <View style={[s.item, { flex, marginRight: 10 }]}>
      <Text style={s.label}>
        {label}
        {sep}
      </Text>
      <View style={s.blank}>
        <Text style={s.value}>{value}</Text>
      </View>
    </View>
  );
}

function Heading({ text }: { text: string }) {
  return (
    <View style={s.heading} wrap={false}>
      <Pointer />
      <Text style={s.headingText}>{text}</Text>
    </View>
  );
}

function PhotoBox({ file, hint }: { file?: { data?: string }; hint: string }) {
  return (
    <View style={s.photoBox}>
      {file?.data ? <Image style={s.photo} src={file.data} /> : <Text style={s.photoHint}>{hint}</Text>}
    </View>
  );
}

type RowItem = [key: string, el: React.ReactElement<{ flex?: number }>];

/** A row is printed only if at least one of its fields is ticked in the field picker. */
function Row({ items, on }: { items: RowItem[]; on: (k: string) => boolean }) {
  const shown = items.filter(([k]) => on(k));
  if (!shown.length) return null;
  return (
    <View style={s.row} wrap={false}>
      {shown.map(([k, el]) => (
        <View key={k} style={{ flex: el.props.flex ?? 1, flexDirection: "row" }}>
          {el}
        </View>
      ))}
    </View>
  );
}

export function FormPage({
  m,
  keys,
  includePhoto,
  settings,
  onPage,
}: {
  m: Member;
  keys: string[];
  includePhoto: boolean;
  settings: Settings;
  /** Called with each page number this form lands on; page numbers are then printed later. */
  onPage?: (pageNumber: number) => void;
}) {
  const on = (k: string) => keys.includes(k);
  const hasSpouse = !!m.spouse.name;
  const spouseAddr = hasSpouse ? (m.spouse.sameAddress ? m.residenceAddress : m.spouse.address) : "";
  // Right-hand box: the spouse's photo only when one was uploaded (both are doctors / members); otherwise blank.
  const showSpousePhoto = includePhoto && on("spouseName") && !!m.spousePhoto;
  let n = 0; // numbering of (1) (2) (3) under Address
  const childRows = Math.max(2, m.children.length);
  const anyAddress = on("clinicAddress") || on("residenceAddress");
  const anyPhone = ["hospitalPhone", "clinicPhone", "residencePhone", "mobile", "email"].some(on);
  const anyFamily = ["spouseName", "spouseBlood", "spouseEducation", "spouseAddress", "children"].some(on);
  const anyFees = ["membershipType", "amount", "paymentMethod", "paymentRef", "paymentDate", "receiptNo"].some(on);

  return (
    <Page size="A4" style={s.page}>
      <Watermark src={settings.watermark} />
      {/* Doctor's photo on the left; spouse's photo (if both are doctors) on the right, otherwise blank */}
      <View style={s.top}>
        {includePhoto ? <PhotoBox file={m.photo} hint="Passport size photo" /> : null}
        <View style={[s.titleWrap, settings.logo?.data ? {} : { paddingTop: 14 }]}>
          {settings.logo?.data ? (
            // The round logo already carries the association's name, so it replaces the title text.
            <Image style={s.logo} src={settings.logo.data} />
          ) : (
            <>
              <Text style={s.title}>{settings.assocName.toUpperCase()}</Text>
              {settings.assocAddress ? <Text style={s.city}>{settings.assocAddress.toUpperCase()}</Text> : null}
            </>
          )}
          {on("memberId") || on("joinDate") ? (
            <Text style={s.meta}>
              {on("memberId") ? `Member ID: ${memberCode(m)}` : ""}
              {on("memberId") && on("joinDate") && m.joinDate ? "     " : ""}
              {on("joinDate") && m.joinDate ? `Date of joining: ${formatDate(m.joinDate)}` : ""}
            </Text>
          ) : null}
        </View>
        {includePhoto ? (
          showSpousePhoto ? <PhotoBox file={m.spousePhoto} hint="Spouse photo" /> : <View style={{ width: 78 }} />
        ) : null}
      </View>

      <Row on={on} items={[["name", <Blank key="n" label="Name" value={m.name} />]]} />
      <Row
        on={on}
        items={[
          ["bloodGroup", <Blank key="b" label="Blood group" value={m.bloodGroup} />],
          ["dob", <Blank key="d" label="Date of birth" value={formatDate(m.dob)} />],
        ]}
      />
      <Row on={on} items={[["degree", <Blank key="g" label="Degree" value={degreeText(m)} />]]} />
      <Row
        on={on}
        items={[
          ["specialization", <Blank key="sp" label="Specialization" value={specializationText(m)} />],
          ["regNo", <Blank key="r" label="Registration no." value={m.regNo} />],
        ]}
      />
      <Row
        on={on}
        items={[
          ["nativePlace", <Blank key="np" label="Native place" value={m.nativePlace} flex={1.3} />],
          ["taluka", <Blank key="t" label="Taluka " value={m.taluka} />],
          ["district", <Blank key="ds" label="District" value={m.district} />],
        ]}
      />

      {anyAddress || anyPhone ? <Heading text="Address:-" /> : null}
      {on("clinicAddress") ? (
        <View style={[s.row, s.indent]} wrap={false}>
          <Text style={s.num}>({++n})</Text>
          <Blank label="Hospital/clinic address" value={m.clinicAddress} />
        </View>
      ) : null}
      {on("residenceAddress") ? (
        <View style={[s.row, s.indent]} wrap={false}>
          <Text style={s.num}>({++n})</Text>
          <Blank label="Resident address" value={m.residenceAddress} />
        </View>
      ) : null}
      {anyPhone ? (
        <View style={[s.row, s.indent]} wrap={false}>
          <Text style={s.num}>({++n})</Text>
          <Text style={s.label}>Phones:-</Text>
        </View>
      ) : null}
      {anyPhone ? (
        <View style={{ marginLeft: 56 }}>
          {(
            [
              ["mobile", "Mobile / WhatsApp", m.mobile],
              ["hospitalPhone", "Hospital", m.hospitalPhone],
              ["clinicPhone", "Clinic", m.clinicPhone],
              ["residencePhone", "Residence", m.residencePhone],
              ["email", "Email", m.email],
            ] as const
          )
            .filter(([k]) => on(k))
            .map(([k, label, value]) => (
              <View key={k} style={[s.row, { marginTop: 5, width: "78%" }]} wrap={false}>
                <Text style={s.bulletDot}>•</Text>
                <Blank label={label} value={value} sep="-" />
              </View>
            ))}
        </View>
      ) : null}

      {anyFamily ? <Heading text="Family Detail" /> : null}
      <Row on={on} items={[["spouseName", <Blank key="sn" label="SPOUSE  Name" value={m.spouse.name} />]]} />
      <View style={{ marginLeft: 50 }}>
        <Row
          on={on}
          items={[
            ["spouseBlood", <Blank key="sb" label="Blood group" value={m.spouse.bloodGroup} />],
            ["spouseEducation", <Blank key="se" label="Education" value={m.spouse.education} flex={1.4} />],
          ]}
        />
        <Row on={on} items={[["spouseAddress", <Blank key="sa" label="Address" value={spouseAddr} />]]} />
      </View>

      {on("children") ? (
        <View wrap={false}>
          <View style={s.childHead}>
            <Text style={[s.childHeadText, { width: 70 }]}>CHILDREN:-</Text>
            <Text style={[s.childHeadText, { flex: 3 }]}>Name</Text>
            <Text style={[s.childHeadText, { flex: 1.1, textAlign: "center" }]}>sex- M/F</Text>
            <Text style={[s.childHeadText, { flex: 1.4, textAlign: "center" }]}>year of birth</Text>
            <Text style={[s.childHeadText, { flex: 2, textAlign: "center" }]}>education</Text>
          </View>
          {Array.from({ length: childRows }, (_, i) => {
            const c = m.children[i];
            return (
              <View key={i} style={[s.row, { marginTop: 6 }]}>
                <Text style={{ width: 70, paddingLeft: 26, fontSize: 10.5 }}>({i + 1})</Text>
                <View style={[s.blank, { flex: 3, marginRight: 10 }]}><Text style={s.value}>{c?.name ?? ""}</Text></View>
                <View style={[s.blank, { flex: 1.1, marginRight: 10 }]}><Text style={[s.value, { textAlign: "center" }]}>{c?.sex ?? ""}</Text></View>
                <View style={[s.blank, { flex: 1.4, marginRight: 10 }]}><Text style={[s.value, { textAlign: "center" }]}>{c?.birthYear ?? ""}</Text></View>
                <View style={[s.blank, { flex: 2 }]}><Text style={[s.value, { textAlign: "center" }]}>{c?.education ?? ""}</Text></View>
              </View>
            );
          })}
        </View>
      ) : null}

      {anyFees ? (
        <View wrap={false}>
          <View style={[s.heading, { marginTop: 12 }]}>
            <Pointer />
            <Text style={s.headingText}>Fees:</Text>
            {on("membershipType") || on("amount") ? (
              <View style={{ flexDirection: "row", marginLeft: 10 }}>
                <CheckBox on={m.membershipType === "Single"} label="Single 1000 Rs" />
                <CheckBox on={m.membershipType === "Husband & Wife"} label="Husband and wife – 1500 Rs" />
                {on("amount") && m.amount !== "" && m.amount !== 1000 && m.amount !== 1500 ? (
                  <Text style={[s.value, { fontSize: 10 }]}>Paid: {m.amount} Rs</Text>
                ) : null}
              </View>
            ) : null}
          </View>
          <View style={s.indent}>
            <Row
              on={on}
              items={[
                ["paymentMethod", <Blank key="pm" label="Payment method" value={m.paymentMethod} />],
                ["paymentRef", <Blank key="pr" label="Reference no." value={m.paymentRef} flex={1.2} />],
              ]}
            />
            <Row
              on={on}
              items={[
                ["paymentDate", <Blank key="pd" label="Payment date" value={formatDate(m.paymentDate)} />],
                ["receiptNo", <Blank key="rn" label="Receipt no." value={m.receiptNo} flex={1.2} />],
              ]}
            />
          </View>
        </View>
      ) : null}

      {on("documents") ? (
      <View wrap={false}>
        <View style={[s.heading, { marginTop: 12 }]}>
          <Pointer />
          <Text style={s.headingText}>Documents :</Text>
        </View>
        <View style={[s.indent, { flexDirection: "row", flexWrap: "wrap", marginTop: 6 }]}>
          <View style={{ width: "33%", marginBottom: 5 }}><CheckBox on={!!m.photo} label="Passport size photo" /></View>
          {DOCUMENTS.map((d) => (
            <View key={d.key} style={{ width: "33%", marginBottom: 5 }}>
              <CheckBox on={!!m.documents[d.key]} label={d.label} />
            </View>
          ))}
        </View>
      </View>
      ) : null}

      {on("status") && m.status !== "Active" ? (
        <Text style={{ marginTop: 6, fontSize: 9.5, color: "#444" }}>Membership status: {m.status}</Text>
      ) : null}

      <View style={s.footer} fixed>
        <Text>Downloaded on {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</Text>
        <PageNo onPage={onPage} />
      </View>
    </Page>
  );
}

/** Faint logo in the middle of the page, behind the text. Put it first inside <Page>. */
export function Watermark({ src }: { src?: string }) {
  if (!src) return null;
  return (
    <View fixed style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
      <Image src={src} style={{ width: 340, height: 340 }} />
    </View>
  );
}

/**
 * "Page x of y" – or, when onPage is given, an empty marker that reports which page it is on.
 * The final page numbers are then stamped after member documents are put in place.
 */
export function PageNo({ onPage }: { onPage?: (pageNumber: number) => void }) {
  return (
    <Text
      render={({ pageNumber, totalPages }) => {
        if (!onPage) return `Page ${pageNumber} of ${totalPages}`;
        onPage(pageNumber);
        return " ";
      }}
    />
  );
}
