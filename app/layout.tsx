import type { Metadata } from "next";
import { Battambang, Cormorant_Garamond, Moul } from "next/font/google";
import "./globals.css";
import ThemeProvider from "@/components/ThemeProvider";

const moul = Moul({ variable: "--font-moul", weight: "400", subsets: ["khmer"] });
const battambang = Battambang({ variable: "--font-battambang", weight: ["400", "700"], subsets: ["khmer", "latin"] });
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", weight: ["500", "600", "700"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Kheng Chetra — Web Developer",
  description: "Web Developer from Cambodia",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${moul.variable} ${battambang.variable} ${cormorant.variable}`}>
      <body className={`${battambang.className} bg-[#0c0805] text-[#f3e6cc] antialiased`}>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}