"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { api } from "@/lib/api";
import { categories, photo } from "@/lib/catalog";
import { MarketHeader, MarketFooter } from "./market-header";
type Taxonomy = {
  categories: { slug: string; count: number }[];
  brands: { name: string; count: number; image?: string }[];
  subcategories: {
    name: string;
    category: string;
    count: number;
    image?: string;
  }[];
};
export function CatalogDirectory({
  kind,
}: {
  kind: "categories" | "brands" | "subcategories";
}) {
  const [data, setData] = useState<Taxonomy | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api<Taxonomy>("products/catalog/taxonomy")
      .then((data) => {
        if (active) setData(data);
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="market-site">
      <MarketHeader />
      <main className="market-container directory-page">
        <div className="breadcrumbs">
          <Link href="/">Home</Link> / {kind}
        </div>
        <span className="market-kicker">MORE WAYS TO DISCOVER</span>
        <h1>
          {kind === "categories"
            ? "Something for every day."
            : kind === "brands"
              ? "Meet your next favourite brand."
              : "Find exactly your thing."}
        </h1>
        <p>
          Explore the collections, discover the details, and make them yours.
        </p>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {!data && !error && <p role="status">Loading collections…</p>}
        {data &&
          (kind === "categories" ? (
            <div className="directory-categories">
              {categories.map((c) => (
                <Link key={c.slug} href={`/products?category=${c.slug}`}>
                  <div style={{ background: c.color }}>
                    <Image
                      src={photo(c.photo)}
                      alt={c.name}
                      fill
                      sizes="(max-width:700px) 100vw, 33vw"
                    />
                  </div>
                  <h2>
                    {c.name}
                    <ArrowUpRight />
                  </h2>
                  <p>
                    {data.categories.find((item) => item.slug === c.slug)
                      ?.count || 0}{" "}
                    products to explore
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="directory-brands visual-brand-directory">
              {(kind === "brands" ? data.brands : data.subcategories).map(
                (item) => (
                  <Link
                    key={
                      "category" in item
                        ? `${item.category}-${item.name}`
                        : item.name
                    }
                    href={`/products?${"category" in item ? `category=${item.category}&subcategory=${encodeURIComponent(item.name)}` : `brand=${encodeURIComponent(item.name)}`}`}
                  >
                    {item.image && (
                      <div className="brand-cover">
                        <Image
                          src={item.image}
                          alt={`${item.name} collection`}
                          fill
                          sizes="(max-width:700px) 90vw, 30vw"
                        />
                        <span>{item.name}</span>
                      </div>
                    )}
                    {!item.image && (
                      <span className="brand-monogram">
                        {item.name.slice(0, 1)}
                      </span>
                    )}
                    <h2>{item.name}</h2>
                    <p>
                      {"category" in item ? `${item.category} · ` : ""}
                      {item.count} products
                    </p>
                    <ArrowUpRight size={20} />
                  </Link>
                ),
              )}
            </div>
          ))}
      </main>
      <MarketFooter />
    </div>
  );
}
