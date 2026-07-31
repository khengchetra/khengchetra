import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ThemeProvider from "@/components/ThemeProvider";
import { SoundProvider } from "@/components/SoundManager";

const inter = Inter({ subsets: ["latin"] });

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
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-[#030305] text-white antialiased`}>
        <ThemeProvider>
          <SoundProvider>{children}</SoundProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}