import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Providers } from "@/components/providers";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
  preload: true,
  // Drop variable axes — smaller font payload on mobile PWA.
  weight: ["500", "600", "700"],
});

const body = Outfit({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
  preload: true,
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  applicationName: "Garden Ops",
  title: {
    default: "Garden Restaurant · Ops",
    template: "%s · Garden Restaurant",
  },
  description:
    "Garden Restaurant cafe ops — Owner, Staff, Kitchen, Cashier. Sales, stock, attendance, billing. Kathmandu demo.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Garden Ops",
    // Content draws under status bar; we paint solid paper via safe-area (no frosted theme).
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/v2/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/v2/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/v2/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  // Must match header paper — dark theme-color frosts the iOS status bar green.
  themeColor: "#f2f5ef",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f2f5ef] font-[family-name:var(--font-body)]">
        <Providers>{children}</Providers>
        <PwaRegister />
      </body>
    </html>
  );
}
