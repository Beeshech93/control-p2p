import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FX & Profit Calculator",
  description: "Automatic profit & loss calculator for all currencies and P2P pairs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-[#f5f5f2] text-zinc-900">
        {children}
      </body>
    </html>
  );
}
