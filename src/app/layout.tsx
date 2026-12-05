import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/features/locale/LocaleProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Demid Travkov | Personal website",
  description: "Personal website of Demid Travkov.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
