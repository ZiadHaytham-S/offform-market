"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Heart, ArrowUpRight } from "lucide-react";
import { price } from "@/lib/api";
import type { Product } from "@/lib/types";
import { useStore } from "./store-provider";
export function MarketCard({ product }: { product: Product }) {
  const { favorites, toggleFavorite, locale, add, cart, ready } = useStore();
  const [selectedSize, setSelectedSize] = useState("");
  const [added, setAdded] = useState(false);
  const size = product.variants.length === 1 ? product.variants[0].size : selectedSize;
  const stock = product.variants.find((variant) => variant.size === size)?.stock || 0;
  const count = cart.find((line) => line.product._id === product._id && line.size === size)?.quantity || 0;
  const atLimit = !!size && count >= Math.min(10, stock);
  const available = product.variants.some((v) => v.stock > 0);
  return (
    <article className="market-card">
      <div className="market-card-image">
        <Link href={`/products/${product.slug}`}>
          <Image
            src={product.image}
            alt={locale === "ar" ? product.nameAr : product.name}
            fill
            sizes="(max-width: 600px) 50vw, (max-width: 1000px) 33vw, 25vw"
          />
        </Link>
        {!available ? (
          <span className="market-badge">Sold out</span>
        ) : (
          product.featured && <span className="market-badge">OUR PICK</span>
        )}
        <button
          className="market-save"
          aria-label={`Save ${product.name}`}
          aria-pressed={favorites.includes(product._id)}
          onClick={() => toggleFavorite(product._id)}
        >
          <Heart
            size={17}
            fill={favorites.includes(product._id) ? "currentColor" : "none"}
          />
        </button>
      </div>
      <div className="market-card-body">
        <span className="market-card-brand">
          {product.brand || "OFFFORM"} · {product.subcategory || "Essentials"}
        </span>
        <Link href={`/products/${product.slug}`}>
          <h3>{locale === "ar" ? product.nameAr : product.name}</h3>
        </Link>
        <div className="market-card-bottom">
          <strong>{price(product.price)}</strong>
          <Link
            href={`/products/${product.slug}`}
            className="market-card-open"
            aria-label={`View ${product.name}`}
          >
            <ArrowUpRight size={18} />
          </Link>
        </div>
        <span className={`stock-label ${!available ? "unavailable" : ""}`}>
          {available
            ? locale === "ar"
              ? "متاح الآن"
              : "In stock"
            : locale === "ar"
              ? "غير متاح حاليًا"
              : "Currently unavailable"}
        </span>
        <div className="market-card-purchase">
          {available && product.variants.length > 1 && (
            <label>
              {locale === "ar" ? "اختار المقاس" : "Choose an option"}
              <select
                aria-label={`${locale === "ar" ? "مقاس" : "Option for"} ${locale === "ar" ? product.nameAr : product.name}`}
                value={selectedSize}
                onChange={(event) => { setSelectedSize(event.target.value); setAdded(false); }}
              >
                <option value="">{locale === "ar" ? "اختار المقاس" : "Select an option"}</option>
                {product.variants.map((variant) => (
                  <option key={variant.size} value={variant.size} disabled={!variant.stock}>
                    {variant.size}{!variant.stock ? (locale === "ar" ? " — نفد المخزون" : " — Sold out") : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            className="market-card-add"
            disabled={!ready || !available || !size || !stock || atLimit}
            onClick={() => { add(product, size); setAdded(true); }}
          >
            {!available ? (locale === "ar" ? "نفد المخزون" : "Sold out") : atLimit
              ? (locale === "ar" ? "وصلت للحد المتاح" : "Limit reached")
              : (locale === "ar" ? "أضف للسلة" : "Add to bag")}
          </button>
          <span className="market-card-added" role="status">
            {added ? (locale === "ar" ? "تمت الإضافة للسلة" : "Added to your bag") : ""}
          </span>
        </div>
      </div>
    </article>
  );
}
