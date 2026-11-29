import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Providers } from "@/components/providers";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
});

const body = Outfit({
  variable: "--font-body",
  subsets: ["latin"],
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
    // default = opaque system bar; content still uses viewport-fit=cover + safe-area padding
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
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
  themeColor: "#0f2e1f",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--garden-deep)] font-[family-name:var(--font-body)]">
        <Providers>{children}</Providers>
        <PwaRegister />
      </body>
    </html>
  );
}
