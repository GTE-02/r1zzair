import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import "./globals.css";

const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat", display: "swap" });

export const metadata: Metadata = {
  title: "R1zz Air - Fly the best airline on Roblox",
  description: "Book R1zz Air flights, earn R1zz Points and check in at the gate in the R1zz Air Roblox game.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f0053", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
