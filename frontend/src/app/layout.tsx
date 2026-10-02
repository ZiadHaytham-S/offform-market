import type { Metadata } from "next";
import "./globals.css";
import "./market.css";
import "./account-navigation.css";
import { StoreProvider } from "@/components/store-provider";

export const metadata: Metadata = {
  title: "OFFFORM Market — Everyday finds, thoughtfully selected",
  description:
    "Shop electronics, fashion, home essentials, beauty, sports and accessories. Discover your next everyday favourite at OFFFORM Market.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
