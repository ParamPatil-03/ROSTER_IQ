import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Instrument_Serif,
} from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ROSTER-IQ | Rule-driven Operations Scheduling & Team Eligibility Resolver",
  description:
    "Operations roster management, coverage validation, and conflict resolution for multi-brand D2C teams.",
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "ROSTER-IQ | Datastraw Ops",
    description:
      "Deterministic monthly roster scheduling, coverage validation, and conflict resolution.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} ${bricolage.variable} ${instrumentSerif.variable}`}
    >
      <body className="bg-[var(--bg-app)] text-[var(--text-primary)] font-sans antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
