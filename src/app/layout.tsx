import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { RobloxLinkModal } from "@/components/RobloxLinkModal";
import { RobloxSessionProvider } from "@/components/RobloxSessionProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "R1zzair | Roblox Flagship Airlines & In-Game Check-In",
  description:
    "Link your Roblox account, book Economy, Business, or First Class flights, confirm Robux passes, and present your Passport to the Ticket Person in-game.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#060913] bg-aviation-grid text-slate-100 flex flex-col">
        <RobloxSessionProvider>
          <Navbar />
          <RobloxLinkModal />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-900 bg-slate-950/70 py-6 text-center text-xs text-slate-500">
            R1zzair Virtual Aviation · Powered by Next.js, Supabase &amp; Roblox
            HttpService
          </footer>
        </RobloxSessionProvider>
      </body>
    </html>
  );
}
