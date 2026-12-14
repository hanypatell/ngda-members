"use client";
/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop */

import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import type { Member, Settings } from "./types";
import { FIELDS, type FieldDef } from "./fields";
import { DOCUMENTS } from "./options";
import { dataUrlToBytes } from "./files";
import { FormPage, Watermark } from "./pdfForm";

// Never break words with hyphens (e.g. "Medi-cine").
Font.registerHyphenationCallback((word) => [word]);

export type PdfLayout = "profile" | "directory" | "profileDocs";

export interface PdfOptions {
  layout: PdfLayout;
  fieldKeys: string[];
  includePhoto: boolean;
}

const RED = "#B3261E";
const INK = "#1F2328";
const GREY = "#5A6270";
const LINE = "#D9DCE1";

const s = StyleSheet.create({
  page: { paddingTop: 32, paddingBottom: 44, paddingHorizontal: 40, fontSize: 9.5, color: INK, fontFamily: "Helvetica" },
  header: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderBottomColor: RED, paddingBottom: 8, marginBottom: 10 },
  logo: { width: 40, height: 40, marginRight: 10, objectFit: "contain" },
  assoc: { fontSize: 15, fontFamily: "Helvetica-Bold", color: RED },
  assocSub: { fontSize: 9, color: GREY, marginTop: 2 },
  topRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  name: { fontSize: 17, fontFamily: "Helvetica-Bold" },
  code: { fontSize: 10, color: GREY, marginTop: 3 },
  photo: { width: 88, height: 108, objectFit: "cover", borderWidth: 1, borderColor: LINE },
  section: { marginTop: 7 },
  sectionTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", color: RED, marginBottom: 4, borderBottomWidth: 0.5, borderBottomColor: LINE, paddingBottom: 2 },
  row: { flexDirection: "row", paddingVertical: 1.6 },
  label: { width: 150, color: GREY },
  value: { flex: 1 },
  tHead: { flexDirection: "row", backgroundColor: "#F3E3E2", borderBottomWidth: 0.5, borderBottomColor: LINE },
  tRow: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: LINE },
  th: { padding: 4, fontFamily: "Helvetica-Bold", fontSize: 8.5 },
  td: { padding: 4, fontSize: 8.5 },
  footer: { position: "absolute", bottom: 22, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: GREY },
  docPage: { padding: 36, fontSize: 10, color: INK },
  docTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", color: RED, marginBottom: 8 },
  docImage: { maxHeight: 700, objectFit: "contain" },
});

const today = () => new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

function Header({ settings }: { settings: Settings }) {
  return (
    <View style={s.header}>
      {settings.logo?.data ? <Image style={s.logo} src={settings.logo.data} /> : null}
      <View>
        <Text style={s.assoc}>{settings.assocName}</Text>
        {settings.assocAddress ? <Text style={s.assocSub}>{settings.assocAddress}</Text> : null}
      </View>
    </View>
  );
}

function Footer() {
  return (
    <View style={s.footer} fixed>
      <Text>Downloaded on {today()}</Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

function DocImagePages({ m }: { m: Member }) {
  return (
    <>
      {DOCUMENTS.map((d) => {
        const f = m.documents[d.key];
        if (!f?.data || !f.type.startsWith("image/")) return null;
        return (
          <Page key={d.key} size="A4" style={s.docPage}>
            <Text style={s.docTitle}>
              {m.name} · {d.label}
            </Text>
            <Image style={s.docImage} src={f.data} />
            <Footer />
          </Page>
        );
      })}
    </>
  );
}

function DirectoryDoc({ members, fields, settings }: { members: Member[]; fields: FieldDef[]; settings: Settings }) {
  const wide = (k: string) => (/(Address|children)/i.test(k) ? 2.4 : k === "email" ? 1.8 : k === "name" ? 1.6 : 1);
  const landscape = fields.length > 5;
  return (
    <Document title="NGDA member directory">
      <Page size="A4" orientation={landscape ? "landscape" : "portrait"} style={s.page}>
        <Watermark src={settings.watermark} />
        <Header settings={settings} />
        <Text style={{ fontSize: 12, fontFamily: "Helvetica-Bold", marginBottom: 6 }}>
          Member directory · {members.length} member{members.length === 1 ? "" : "s"}
        </Text>
        <View style={s.tHead} fixed>
          <Text style={[s.th, { width: 22 }]}>#</Text>
          {fields.map((f) => (
            <Text key={f.key} style={[s.th, { flex: wide(f.key) }]}>
              {f.label}
            </Text>
          ))}
        </View>
        {members.map((m, i) => (
          <View key={m.id} style={s.tRow} wrap={false}>
            <Text style={[s.td, { width: 22 }]}>{i + 1}</Text>
            {fields.map((f) => (
              <Text key={f.key} style={[s.td, { flex: wide(f.key) }]}>
                {f.get(m)}
              </Text>
            ))}
          </View>
        ))}
        <Footer />
      </Page>
    </Document>
  );
}

export async function buildPdf(members: Member[], opts: PdfOptions, settings: Settings): Promise<Blob> {
  const fields = FIELDS.filter((f) => opts.fieldKeys.includes(f.key));

  if (opts.layout === "directory") {
    return pdf(<DirectoryDoc members={members} fields={fields} settings={settings} />).toBlob();
  }

  const withDocs = opts.layout === "profileDocs";
  const doc = (
    <Document title="NGDA member profiles">
      {members.map((m) => (
        <ProfileGroup key={m.id} m={m} fields={fields} includePhoto={opts.includePhoto} settings={settings} withDocs={withDocs} />
      ))}
    </Document>
  );
  const base = await pdf(doc).toBlob();
  if (!withDocs) return base;

  // Uploaded PDF documents are appended page by page after all profiles.
  const pdfDocs = members.flatMap((m) => DOCUMENTS.map((d) => m.documents[d.key]).filter((f) => f?.type === "application/pdf"));
  if (!pdfDocs.length) return base;
  const out = await PDFDocument.load(await base.arrayBuffer());
  for (const f of pdfDocs) {
    try {
      const src = await PDFDocument.load(await dataUrlToBytes(f!.data!), { ignoreEncryption: true });
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach((p) => out.addPage(p));
    } catch {
      // A damaged or locked PDF is skipped rather than stopping the whole download.
    }
  }
  const bytes = await out.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

function ProfileGroup(props: { m: Member; fields: FieldDef[]; includePhoto: boolean; settings: Settings; withDocs: boolean }) {
  return (
    <>
      <FormPage m={props.m} keys={props.fields.map((f) => f.key)} includePhoto={props.includePhoto} settings={props.settings} />
      {props.withDocs ? <DocImagePages m={props.m} /> : null}
    </>
  );
}
