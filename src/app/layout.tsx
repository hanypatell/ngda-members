import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";

const body = DM_Sans({ variable: "--font-body", subsets: ["latin"] });
const heading = Fraunces({ variable: "--font-heading", subsets: ["latin"], weight: ["500", "600", "700"] });

export const viewport: Viewport = { themeColor: "#082f43" };

export const metadata: Metadata = {
  title: "NGDA Members",
  description: "Member records of North Gujarat Doctors' Association, Surat",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${body.variable} ${heading.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
