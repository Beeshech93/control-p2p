import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "P2P CONTROL HTG — Gestión Financiera Binance P2P",
  description:
    "Plataforma privada de control financiero, inventario USDT y contabilidad en HTG para operaciones Binance P2P.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="font-sans antialiased bg-[#060b16] text-slate-100">
        {children}
      </body>
    </html>
  );
}
