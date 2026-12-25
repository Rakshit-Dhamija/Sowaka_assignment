import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/bodoni-moda/opsz-italic.css";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import "./table.css";

export const metadata: Metadata = {
  title: "Bluff — Multiplayer Card Game",
  description:
    "Mobile-first, room-based multiplayer Bluff card game for workplace breaks and office-wide tournaments.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0c0809",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
