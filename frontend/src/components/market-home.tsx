"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Truck,
  ShieldCheck,
  PackageCheck,
  Headphones,
  Shirt,
  Lamp,
  Sparkles,
  Dumbbell,
  Watch,
} from "lucide-react";
import { api } from "@/lib/api";
import { categories, photo } from "@/lib/catalog";
import type { Product } from "@/lib/types";
import { MarketHeader, MarketFooter } from "./market-header";
import { MarketCard } from "./market-card";
import { useStore } from "./store-provider";
const icons = [Headphones, Shirt, Lamp, Sparkles, Dumbbell, Watch];
export function MarketHome() {
  const { locale } = useStore();
  const ar = locale === "ar";
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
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
  const brands = [...new Set(products.map((p) => p.brand || "OFFFORM"))];
  const section = (
    title: string,
    eyebrow: string,
    selected: Product[],
    href: string,
  ) => (
    <section className="market-section">
      <div className="market-section-heading">
        <div>
          <span className="market-kicker">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        <Link href={href}>
          {ar ? "شوف الكل" : "View all"} <ArrowRight size={17} />
        </Link>
      </div>
      <div className="market-grid">
        {selected.map((product) => (
          <MarketCard key={product._id} product={product} />
        ))}
      </div>
    </section>
  );
  return (
    <div className="market-site">
      <MarketHeader />
      <main className="market-container">
        <section className="market-hero">
          <div className="market-hero-main">
            <Image
              src={photo("photo-1505740420928-5e560c06d30e", 1400)}
              alt="Yellow headphones on a warm yellow background"
              fill
              priority
              sizes="(max-width:800px) 100vw, 65vw"
            />
            <div className="market-hero-copy">
              <span className="market-kicker">THE EVERYDAY EDIT / 2026</span>
              <h1>
                {ar
                  ? "كل اللي بتحبه.\nفي مكان واحد."
                  : "Good finds.\nGreat everyday."}
              </h1>
              <p>
                {ar
                  ? "إلكترونيات، أزياء، ومنتجات لبيتك. اكتشف اختيارات تناسب يومك."
                  : "Fresh tech, effortless style and little things that make a home. Find your next favourite."}
              </p>
              <Link href="/products" className="market-cta">
                {ar ? "تسوق المنتجات" : "Explore the collection"}
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>
          <div className="market-hero-side">
            <Link href="/products?category=fashion" className="market-promo">
              <Image
                src={photo("photo-1434389677669-e08b4cac3105")}
                alt="A selection of comfortable knitwear"
                fill
                sizes="35vw"
              />
              <div>
                <span>YOUR NEXT EVERYDAY</span>
                <h2>{ar ? "ستايل على مزاجك" : "Wear it your way."}</h2>
                <span>
                  Explore fashion <ArrowRight size={15} />
                </span>
              </div>
            </Link>
            <Link
              href="/products?category=home"
              className="market-promo market-promo-home"
            >
              <Image
                src={photo("photo-1493663284031-b7e3aefcae8e")}
                alt="A bright contemporary living room"
                fill
                sizes="35vw"
              />
              <div>
                <span>A LITTLE HOME UPGRADE</span>
                <h2>{ar ? "تفاصيل تفرق" : "Make room for better."}</h2>
                <span>
                  Shop home <ArrowRight size={15} />
                </span>
              </div>
            </Link>
          </div>
        </section>
        <div className="market-benefits">
          <div>
            <Truck />
            <span>
              <strong>{ar ? "شحن داخل مصر" : "Delivery across Egypt"}</strong>
              <small>EGP 90 · free from EGP 3,500</small>
            </span>
          </div>
          <div>
            <ShieldCheck />
            <span>
              <strong>{ar ? "حسابك محمي" : "Verified account access"}</strong>
              <small>Email confirmation at registration</small>
            </span>
          </div>
          <div>
            <PackageCheck />
            <span>
              <strong>{ar ? "تابع طلبك" : "Stay up to date"}</strong>
              <small>Follow every order in your account</small>
            </span>
          </div>
        </div>
        <section className="market-section">
          <div className="market-section-heading">
            <div>
              <span className="market-kicker">FIND YOUR SOMETHING</span>
              <h2>
                {ar ? "تسوق حسب القسم" : "A world of everyday essentials."}
              </h2>
            </div>
            <Link href="/categories">
              All categories <ArrowRight size={17} />
            </Link>
          </div>
          <div className="category-tiles">
            {categories.map((category, index) => {
              const Icon = icons[index];
              return (
                <Link
                  href={`/products?category=${category.slug}`}
                  key={category.slug}
                  style={{ background: category.color }}
                >
                  <Icon size={29} />
                  <strong>{ar ? category.ar : category.name}</strong>
                  <small>
                    {
                      products.filter(
                        (p) => (p.category || "fashion") === category.slug,
                      ).length
                    }{" "}
                    products <ArrowRight size={13} />
                  </small>
                </Link>
              );
            })}
          </div>
        </section>
        {error && (
          <p role="alert" className="notice error">
            {error}{" "}
            <button onClick={() => window.location.reload()}>Try again</button>
          </p>
        )}
        {loading && (
          <div
            className="market-grid"
            aria-label="Loading products"
            role="status"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <div className="product-skeleton" key={i} />
            ))}
          </div>
        )}
        {!loading && !error && (
          <>
            {section(
              ar ? "اختيارات تستاهل تشوفها" : "Discover your next favourite.",
              "CURATED FOR YOU",
              products.filter((p) => p.featured).slice(0, 8),
              "/products",
            )}
            <section className="market-brand-strip">
              <span className="market-kicker">MEET THE COLLECTIONS</span>
              <div>
                {brands.map((brand) => (
                  <Link
                    key={brand}
                    href={`/products?brand=${encodeURIComponent(brand)}`}
                  >
                    <Image
                      src={
                        products.find(
                          (product) => (product.brand || "OFFFORM") === brand,
                        )!.image
                      }
                      alt={`${brand} collection`}
                      width={64}
                      height={64}
                    />
                    <span>{brand}</span>
                    <ArrowRight size={15} />
                  </Link>
                ))}
              </div>
              <Link className="brand-view" href="/brands">
                Explore all brands ↗
              </Link>
            </section>
            {section(
              ar ? "تكنولوجيا تناسب يومك" : "Plug into something good.",
              "TECH & AUDIO",
              products.filter((p) => p.category === "electronics").slice(0, 4),
              "/products?category=electronics",
            )}
            <section className="market-editorial">
              <div>
                <span className="market-kicker">
                  SMALL CHANGES. BIG FEELING.
                </span>
                <h2>
                  {ar ? "خلي بيتك شبهك." : "Your space.\nA little more you."}
                </h2>
                <p>Thoughtful details for the place you call home.</p>
                <Link href="/products?category=home" className="market-cta">
                  Find your home essentials <ArrowRight size={17} />
                </Link>
              </div>
              <Image
                src={photo("photo-1493663284031-b7e3aefcae8e", 1200)}
                alt="Light filled living room"
                width={800}
                height={500}
              />
            </section>
            {section(
              ar ? "جدد ستايلك" : "Fresh looks, easy choices.",
              "STYLE & ACCESSORIES",
              products
                .filter(
                  (p) =>
                    p.category === "fashion" || p.category === "accessories",
                )
                .slice(0, 8),
              "/products?category=fashion",
            )}
            {section(
              ar ? "لصحتك وروتينك" : "A little time for yourself.",
              "CARE & MOVEMENT",
              products
                .filter(
                  (p) => p.category === "beauty" || p.category === "sports",
                )
                .slice(0, 4),
              "/products?category=beauty",
            )}
          </>
        )}
      </main>
      <MarketFooter />
    </div>
  );
}
