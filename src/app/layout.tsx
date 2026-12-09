import type { Metadata, Viewport } from "next";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/outfit/800.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { GlobalMusicProvider } from "@/components/GlobalMusicProvider";

export const metadata: Metadata = {
  title: "Jesse Pratt Ministries | Official Platform",
  description:
    "Official digital platform for Liberian gospel minister Jesse Pratt — Concert 2026 tickets, music, gallery, community, and ministry operations.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Jesse Pratt",
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "any" },
      { url: "/icons/favicon-32x32.png?v=2", type: "image/png", sizes: "32x32" },
      { url: "/icons/icon-192.png?v=2", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico?v=2",
    apple: "/icons/apple-touch-icon.png?v=2",
  },
};

export const viewport: Viewport = {
  themeColor: "#021024",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="overflow-x-clip">
      <body className="min-h-screen overflow-x-clip bg-[#F2F5F9] text-[#021024] antialiased">
        <GlobalMusicProvider>
          <Navbar />
          <main className="overflow-x-clip">{children}</main>
          <PwaInstallPrompt />
        </GlobalMusicProvider>
      </body>
    </html>
  );
}
