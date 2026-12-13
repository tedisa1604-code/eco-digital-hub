import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Eco Digital Hub — Connecting African Talent with Global Opportunities", template: "%s · Eco Digital Hub" },
  description: "Discover skilled professionals, find meaningful projects, and grow your business through one trusted digital marketplace.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#087C69" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="min-h-screen">{children}</body></html>;
}
