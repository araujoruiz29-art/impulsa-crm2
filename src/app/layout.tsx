import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "impulsa CRM · Plataforma Multiempresa · Ventas, Proformas, WhatsApp e IA",
  description:
    "Impulsa CRM multiempresa: clientes, embudo Kanban, facturas proforma PDF, correo corporativo SMTP/IMAP, Meta Cloud API, audios y Agente de IA.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "impulsa CRM",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/brand/impulsa-symbol.svg",
    apple: "/brand/impulsa-symbol.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#1e1046",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
