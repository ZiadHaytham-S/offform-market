"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, price } from "@/lib/api";
import type { Product } from "@/lib/types";
import { ShopShell } from "./shop-shell";
import { useStore } from "./store-provider";
import { ProductGallery } from "./product-gallery";

export function ProductDetail({ slug }: { slug: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [size, setSize] = useState("");
  const [added, setAdded] = useState(false);
  const { add, locale, favorites, toggleFavorite } = useStore();
  useEffect(() => {
    let active = true;
    api<Product>(`products/${encodeURIComponent(slug)}`)
      .then((value) => {
        if (active) {
          setProduct(value);
          setSize(value.variants.find((v) => v.stock > 0)?.size || "");
        }
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [slug]);
  return (
    <ShopShell
      title={
        product
          ? locale === "ar"
            ? product.nameAr
            : product.name
          : "The collection"
      }
    >
      {error ? (
        <p className="notice error" role="alert">
          {error} <Link href="/">Back to collection</Link>
        </p>
      ) : !product ? (
        <p role="status">Loading your piece…</p>
      ) : (
        <div className="detail-layout">
          <ProductGallery
            key={product._id}
            product={product}
            arabic={locale === "ar"}
          />
          <div className="detail-copy">
            <p className="eyebrow">
              {product.brand || "OFFFORM"} /{" "}
              {product.subcategory || product.category}
            </p>
            <h2>{price(product.price)}</h2>
            <p>
              {locale === "ar" ? product.descriptionAr : product.description}
            </p>
            <fieldset className="size-options">
              <legend>Choose your option</legend>
              {product.variants.map((v) => (
                <button
                  type="button"
                  key={v.size}
                  disabled={!v.stock}
                  aria-pressed={size === v.size}
                  onClick={() => {
                    setSize(v.size);
                    setAdded(false);
                  }}
                >
                  {v.size}
                  {!v.stock && " — sold out"}
                </button>
              ))}
            </fieldset>
            <p className="muted">
              {size
                ? `${product.variants.find((v) => v.size === size)?.stock} available in ${size}`
                : "This piece is currently sold out."}
            </p>
            <button
              className="primary-button"
              disabled={!size}
              onClick={() => {
                add(product, size);
                setAdded(true);
              }}
            >
              Add to bag
            </button>
            <button
              className="secondary-button"
              onClick={() => toggleFavorite(product._id)}
            >
              {favorites.includes(product._id)
                ? "Saved ♥"
                : "Save to favourites ♡"}
            </button>
            {added && (
              <p className="notice" role="status">
                Your bag is updated.{" "}
                <Link href="/checkout">View bag & checkout ↗</Link>
              </p>
            )}
            <div className="detail-note">
              Delivery EGP 90. Complimentary delivery from EGP 3,500.
              <br />
              Follow your order from your account after checkout.
            </div>
          </div>
        </div>
      )}
    </ShopShell>
  );
}
