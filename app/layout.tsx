import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shreyas.AI — Save More Money | Sarvam AI Hackathon",
  description:
    "Conversational & Voice-Enabled Multi-Vendor Price Comparison across Amazon, Flipkart, Ajio, and BigBasket powered by Sarvam 105B, Saaras v4, and Bulbul v4 Flash.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
