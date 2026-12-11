import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "overlayscrollbars/overlayscrollbars.css";
import "./globals.css";
import { RoleProvider } from "@/components/RoleContext";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SIG-IPERC UNAJ | Sistema Integrado de Gestión y Seguridad Universitaria",
  description:
    "Plataforma institucional de Identificación de Peligros, Evaluación de Riesgos y Controles (R.M. 050-2013-TR / Ley N° 29783 / ISO 45001) para la Universidad Nacional de Juliaca.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-overlayscrollbars-initialize="">
      <body
        data-overlayscrollbars-initialize=""
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-slate-50 text-slate-900`}
      >
        <SmoothScrollProvider />
        <RoleProvider>{children}</RoleProvider>
      </body>
    </html>
  );
}
