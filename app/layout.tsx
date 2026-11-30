import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Shell } from "@/components/shell";
import { pageAccess } from "@/lib/auth/access";
import { publicOrigin } from "@/lib/http/origin";
import "./globals.css";

const sans = Outfit({ subsets: ["latin"], variable: "--font-sans" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const origin = publicOrigin();

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: { default: "Intelligent risk management", template: "%s · Marlow" },
  description: "Reviews project updates, scores emerging risks, and keeps a living register for Marlow Atelier.",
  applicationName: "Marlow Atelier",
  openGraph: {
    title: "Intelligent risk management",
    description: "Reviews project updates, scores emerging risks, and keeps a living register for Marlow Atelier.",
    siteName: "Marlow Atelier",
    type: "website",
    url: origin,
  },
  twitter: {
    card: "summary_large_image",
    title: "Intelligent risk management",
    description: "Reviews project updates, scores emerging risks, and keeps a living register for Marlow Atelier.",
  },
  robots: { index: true, follow: true },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const access = await pageAccess();
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <Shell access={access}>{children}</Shell>
      </body>
    </html>
  );
}
