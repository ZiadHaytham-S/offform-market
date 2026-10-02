"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { api } from "@/lib/api";
import { categories } from "@/lib/catalog";
import type { Product } from "@/lib/types";
import { MarketHeader, MarketFooter } from "./market-header";
import { MarketCard } from "./market-card";
import { useStore } from "./store-provider";
export type CatalogParams = {
  category?: string;
  brand?: string;
  subcategory?: string;
  q?: string;
  saved?: string;
  sort?: string;
};
export function Catalogue({ initial = {} }: { initial?: CatalogParams }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState(initial.category || "");
  const [brand, setBrand] = useState(initial.brand || "");
  const [subcategory, setSubcategory] = useState(initial.subcategory || "");
  const [query, setQuery] = useState(initial.q || "");
  const [sort, setSort] = useState(initial.sort || "featured");
  const [maxPrice, setMaxPrice] = useState("");
  const [stockOnly, setStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { favorites, locale } = useStore();
  const ar = locale === "ar";
  useEffect(() => {
    let active = true;
    api<Product[]>("products")
      .then((data) => {
        if (active) setProducts(data);
      })
      .catch((error) => {
        if (active) setError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const filtered = useMemo(
    () =>
      products
        .filter(
          (p) =>
            (!category || (p.category || "fashion") === category) &&
            (!brand || (p.brand || "OFFFORM") === brand) &&
            (!subcategory || p.subcategory === subcategory) &&
            (!initial.saved || favorites.includes(p._id)) &&
            (!maxPrice || p.price <= Number(maxPrice)) &&
            (!stockOnly || p.variants.some((v) => v.stock > 0)) &&
            `${p.name} ${p.nameAr} ${p.brand} ${p.subcategory}`
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "price-asc"
            ? a.price - b.price
            : sort === "price-desc"
              ? b.price - a.price
              : sort === "name"
                ? a.name.localeCompare(b.name)
                : sort === "featured"
                  ? Number(b.featured) - Number(a.featured)
                  : 0,
        ),
    [
      products,
      category,
      brand,
      subcategory,
      initial.saved,
      favorites,
      maxPrice,
      stockOnly,
      query,
      sort,
    ],
  );
  const brands = [...new Set(products.map((p) => p.brand || "OFFFORM"))].sort();
  const subs = [
    ...new Set(
      products
        .filter((p) => !category || p.category === category)
        .map((p) => p.subcategory || "Essentials"),
    ),
  ].sort();
  const pages = Math.max(1, Math.ceil(filtered.length / 12));
  const current = Math.min(page, pages);
  function reset() {
    setCategory("");
    setBrand("");
    setSubcategory("");
    setQuery("");
    setMaxPrice("");
    setStockOnly(false);
    setPage(1);
  }
  return (
    <div className="market-site">
      <MarketHeader />
      <main className="market-container catalogue-page">
        <div className="breadcrumbs">
          <Link href="/">Home</Link> /{" "}
          <span>{initial.saved ? "Saved products" : "Shop"}</span>
        </div>
        <div className="catalogue-title">
          <div>
            <span className="market-kicker">FIND YOUR EVERYDAY FAVOURITE</span>
            <h1>
              {initial.saved
                ? ar
                  ? "منتجاتك المفضلة"
                  : "Your saved finds."
                : category
                  ? categories.find((c) => c.slug === category)?.[
                      ar ? "ar" : "name"
                    ] || category
                  : ar
                    ? "كل المنتجات"
                    : "The whole collection."}
            </h1>
            <p>
              {ar
                ? "اختيارات لكل يوم، في مكان واحد."
                : "Explore the details. Find what feels like you."}
            </p>
          </div>
          <span className="catalogue-count">
            {filtered.length} {ar ? "منتج" : "products"}
          </span>
        </div>
        <div className="catalogue-layout">
          <aside
            className={`catalogue-filters ${filtersOpen ? "is-open" : ""}`}
          >
            <div className="filter-heading">
              <h2>
                <SlidersHorizontal size={17} /> Filters
              </h2>
              <button onClick={reset}>Reset</button>
            </div>
            <fieldset>
              <legend>Categories</legend>
              <label className={!category ? "selected" : ""}>
                <input
                  type="radio"
                  checked={!category}
                  onChange={() => {
                    setCategory("");
                    setSubcategory("");
                    setPage(1);
                  }}
                />
                All products <span>{products.length}</span>
              </label>
              {categories.map((c) => (
                <label
                  className={category === c.slug ? "selected" : ""}
                  key={c.slug}
                >
                  <input
                    type="radio"
                    checked={category === c.slug}
                    onChange={() => {
                      setCategory(c.slug);
                      setSubcategory("");
                      setPage(1);
                    }}
                  />
                  {ar ? c.ar : c.name}
                  <span>
                    {
                      products.filter(
                        (p) => (p.category || "fashion") === c.slug,
                      ).length
                    }
                  </span>
                </label>
              ))}
            </fieldset>
            <label className="filter-field">
              Brand
              <select
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All brands</option>
                {brands.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              Subcategory
              <select
                value={subcategory}
                onChange={(e) => {
                  setSubcategory(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All subcategories</option>
                {subs.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              Maximum price (EGP)
              <input
                type="number"
                min={0}
                value={maxPrice}
                placeholder="Any price"
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="stock-filter">
              <input
                type="checkbox"
                checked={stockOnly}
                onChange={(e) => {
                  setStockOnly(e.target.checked);
                  setPage(1);
                }}
              />
              In stock only
            </label>
          </aside>
          <section className="catalogue-results">
            <div className="catalogue-toolbar">
              <button
                className="filter-toggle"
                onClick={() => setFiltersOpen(!filtersOpen)}
              >
                <SlidersHorizontal size={16} />
                Filters
              </button>
              <label className="catalogue-search">
                <Search size={17} />
                <input
                  value={query}
                  aria-label="Search within products"
                  placeholder="Search this collection…"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
                {query && (
                  <button
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
              <label className="sort-control">
                Sort by
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="featured">Featured</option>
                  <option value="newest">Newest</option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                  <option value="name">Name: A–Z</option>
                </select>
              </label>
            </div>
            {error ? (
              <p className="notice error" role="alert">
                {error}{" "}
                <button onClick={() => window.location.reload()}>
                  Try again
                </button>
              </p>
            ) : loading ? (
              <div
                className="market-grid"
                role="status"
                aria-label="Loading catalogue"
              >
                {Array.from({ length: 8 }, (_, i) => (
                  <div className="product-skeleton" key={i} />
                ))}
              </div>
            ) : !filtered.length ? (
              <div className="empty-state">
                <h2>No products found.</h2>
                <p>Try a different search or clear your filters.</p>
                <button className="primary-button" onClick={reset}>
                  Clear filters
                </button>
                {initial.saved && (
                  <Link href="/products">Browse all products</Link>
                )}
              </div>
            ) : (
              <>
                <div className="market-grid catalogue-grid">
                  {filtered.slice((current - 1) * 12, current * 12).map((p) => (
                    <MarketCard key={p._id} product={p} />
                  ))}
                </div>
                <div className="pagination">
                  <span>
                    Showing {(current - 1) * 12 + 1}–
                    {Math.min(current * 12, filtered.length)} of{" "}
                    {filtered.length}
                  </span>
                  <div>
                    {Array.from({ length: pages }, (_, index) => (
                      <button
                        key={index}
                        aria-current={
                          current === index + 1 ? "page" : undefined
                        }
                        onClick={() => {
                          setPage(index + 1);
                          window.scrollTo({ top: 200, behavior: "smooth" });
                        }}
                      >
                        {index + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
      <MarketFooter />
    </div>
  );
}
