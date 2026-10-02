"use client";
import type { ReactNode } from "react";
import { MarketHeader, MarketFooter } from "./market-header";
export function ShopShell({
  title,
  eyebrow = "OFFFORM MARKET / YOUR EVERYDAY",
  children,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
}) {
  return (
    <div className="market-site">
      <MarketHeader />
      <main className="commerce-page">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {children}
      </main>
      <MarketFooter />
    </div>
  );
}
