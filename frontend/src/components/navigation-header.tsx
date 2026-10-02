"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  ShoppingBag,
  Heart,
  UserRound,
  Menu,
  X,
  ArrowRight,
  ChevronDown,
  LogOut,
  Package,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { api, ApiError, price } from "@/lib/api";
import { browseCatalog } from "@/lib/catalog-client";
import { categories } from "@/lib/catalog";
import type { Product, User } from "@/lib/types";
import { useStore } from "./store-provider";
import { QuickCart } from "./quick-cart";

export function MarketHeader() {
  const { cart, favorites, locale, setLocale } = useStore();
  const ar = locale === "ar";
  const router = useRouter();
  const header = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(false);
  const [bag, setBag] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [products, setProducts] = useState<Product[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selected, setSelected] = useState(-1);
  const matches =
    query.trim().length >= 2
      ? (products || [])
          .filter((p) =>
            `${p.name} ${p.nameAr} ${p.brand} ${p.subcategory}`
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
          )
          .slice(0, 5)
      : [];
  function loadCatalog() {
    void browseCatalog()
      .then((data) => {
        setProducts(data);
        setCatalogError(false);
      })
      .catch(() => setCatalogError(true));
  }
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) {
        setAccountOpen(false);
        setSearchOpen(false);
        header.current?.querySelectorAll("details").forEach((detail) => {
          detail.open = false;
        });
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        setSearchOpen(false);
        setMobile(false);
        header.current?.querySelectorAll("details").forEach((detail) => {
          detail.open = false;
        });
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  async function toggleAccount() {
    if (accountOpen) {
      setAccountOpen(false);
      return;
    }
    setSearchOpen(false);
    setAccountOpen(true);
    setAccountLoading(true);
    setAccountError("");
    try {
      setUser(await api<User>("auth/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setUser(null);
      else setAccountError((e as Error).message);
    } finally {
      setAccountLoading(false);
    }
  }
  async function logout() {
    setAccountLoading(true);
    try {
      await api("auth/logout", { method: "POST" });
      setUser(null);
      setAccountOpen(false);
      router.replace("/login");
      router.refresh();
    } catch (e) {
      setAccountError((e as Error).message);
    } finally {
      setAccountLoading(false);
    }
  }
  function closeLinks(event: React.MouseEvent) {
    if ((event.target as HTMLElement).closest("a")) {
      setAccountOpen(false);
      setSearchOpen(false);
      setMobile(false);
      header.current?.querySelectorAll("details").forEach((detail) => {
        detail.open = false;
      });
    }
  }
  return (
    <>
      <div className="market-top">
        <span>
          {ar
            ? "اختيارات يومية. في مكان واحد."
            : "Everyday finds. One thoughtfully curated place."}
        </span>
        <Link href="/help">
          {ar ? "الشحن والمساعدة" : "Delivery & help"} <ArrowRight size={12} />
        </Link>
      </div>
      <header
        className="market-header enhanced-header"
        ref={header}
        onClick={closeLinks}
      >
        <div className="market-header-main">
          <Link href="/" className="market-logo">
            <span className="logo-symbol">O</span>
            <span>
              OFFFORM<small>MARKET</small>
            </span>
          </Link>
          <div
            className="search-wrap"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                setSearchOpen(false);
            }}
          >
            <form
              className="market-search"
              action="/products"
              onSubmit={(e) => {
                if (selected >= 0 && matches[selected]) {
                  e.preventDefault();
                  router.push(`/products/${matches[selected].slug}`);
                }
                setSearchOpen(false);
              }}
            >
              <Search size={19} />
              <input
                name="q"
                value={query}
                autoComplete="off"
                role="combobox"
                aria-controls="header-search-results"
                aria-expanded={searchOpen && query.trim().length >= 2}
                aria-autocomplete="list"
                aria-activedescendant={
                  selected >= 0 ? `search-option-${selected}` : undefined
                }
                aria-label={ar ? "ابحث عن منتج" : "Search products"}
                placeholder={
                  ar
                    ? "بتدور على إيه النهارده؟"
                    : "Search products, brands and more…"
                }
                onFocus={() => {
                  setSearchOpen(true);
                  loadCatalog();
                }}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelected(-1);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelected((value) =>
                      e.key === "ArrowDown"
                        ? Math.min(matches.length - 1, value + 1)
                        : Math.max(-1, value - 1),
                    );
                  }
                }}
              />
              <button>{ar ? "بحث" : "Search"}</button>
            </form>
            {searchOpen && query.trim().length >= 2 && (
              <div className="search-suggestions">
                <div
                  id="header-search-results"
                  role="listbox"
                  aria-label="Suggested products"
                >
                  {!products && !catalogError && (
                    <p role="status">
                      {ar ? "جارٍ البحث…" : "Finding your next favourite…"}
                    </p>
                  )}
                  {catalogError && (
                    <p>
                      {ar
                        ? "الاقتراحات غير متاحة. اضغط بحث لعرض النتائج."
                        : "Suggestions unavailable. Search to browse results."}
                    </p>
                  )}
                  {products && !matches.length && (
                    <p>
                      {ar
                        ? "لا توجد نتائج مطابقة. جرّب كلمة أخرى."
                        : "No matches yet. Try another name or brand."}
                    </p>
                  )}
                  {matches.map((product, i) => (
                    <Link
                      id={`search-option-${i}`}
                      role="option"
                      aria-selected={selected === i}
                      key={product._id}
                      href={`/products/${product.slug}`}
                    >
                      <Image
                        src={product.image}
                        alt=""
                        width={48}
                        height={54}
                      />
                      <span>
                        <strong>{ar ? product.nameAr : product.name}</strong>
                        <small>
                          {product.brand} · {product.subcategory}
                        </small>
                      </span>
                      <b>{price(product.price)}</b>
                    </Link>
                  ))}
                </div>
                <Link
                  className="search-view-all"
                  href={`/products?q=${encodeURIComponent(query.trim())}`}
                >
                  {ar ? "عرض كل النتائج" : "View all results"}{" "}
                  <ArrowRight size={15} />
                </Link>
              </div>
            )}
          </div>
          <div className="market-actions">
            <button
              className="locale-button"
              onClick={() => setLocale(ar ? "en" : "ar")}
            >
              {ar ? "EN" : "عربي"}
            </button>
            <div className="account-popover-wrap">
              <button
                className="icon-action"
                aria-label={ar ? "حسابي" : "My account"}
                aria-expanded={accountOpen}
                aria-controls="quick-account"
                onClick={() => void toggleAccount()}
              >
                <UserRound size={21} />
              </button>
              {accountOpen && (
                <section
                  className="account-popover"
                  id="quick-account"
                  aria-label="Quick account"
                >
                  {accountLoading ? (
                    <p role="status">
                      {ar ? "جارٍ فتح حسابك…" : "Opening your account…"}
                    </p>
                  ) : accountError ? (
                    <p className="error" role="alert">
                      {accountError}
                    </p>
                  ) : user ? (
                    <>
                      <div className="account-popover__intro">
                        <span className="account-avatar">
                          {(user.name || user.email).slice(0, 1).toUpperCase()}
                        </span>
                        <div>
                          <strong>
                            {user.name || (ar ? "أهلاً بيك" : "Welcome back")}
                          </strong>
                          <small>{user.email}</small>
                        </div>
                      </div>
                      <Link href="/account">
                        <UserRound size={17} />
                        {ar ? "ملخص الحساب" : "Account overview"}
                      </Link>
                      <Link href="/account?tab=orders">
                        <Package size={17} />
                        {ar ? "طلباتي" : "My orders"}
                      </Link>
                      <Link href="/account?tab=addresses">
                        <MapPin size={17} />
                        {ar ? "عناويني" : "My addresses"}
                      </Link>
                      <Link href="/account?tab=security">
                        <ShieldCheck size={17} />
                        {ar ? "الأمان" : "Account security"}
                      </Link>
                      {user.role === "admin" && (
                        <Link href="/admin">
                          {ar ? "إدارة المتجر" : "Store administration"}
                        </Link>
                      )}
                      <button onClick={() => void logout()}>
                        <LogOut size={17} />
                        {ar ? "تسجيل الخروج" : "Sign out"}
                      </button>
                    </>
                  ) : (
                    <>
                      <h3>
                        {ar
                          ? "أهلاً بيك في OFFFORM"
                          : "Your everyday, made easier."}
                      </h3>
                      <p>
                        {ar
                          ? "تابع طلباتك واحفظ عناوينك من حسابك."
                          : "Track orders, save addresses and make checkout faster."}
                      </p>
                      <Link className="primary-button" href="/login">
                        {ar
                          ? "تسجيل الدخول أو إنشاء حساب"
                          : "Sign in / Create account"}
                      </Link>
                    </>
                  )}
                </section>
              )}
            </div>
            <Link
              href="/products?saved=1"
              aria-label={ar ? "المفضلة" : "Saved products"}
            >
              <Heart size={21} />
              {favorites.length > 0 && <b>{favorites.length}</b>}
            </Link>
            <button
              className="icon-action bag-trigger"
              aria-label={ar ? "فتح سلة التسوق" : "Open shopping bag"}
              aria-haspopup="dialog"
              onClick={() => {
                setBag(true);
                setAccountOpen(false);
                setSearchOpen(false);
              }}
            >
              <ShoppingBag size={21} />
              <b>{cart.reduce((sum, line) => sum + line.quantity, 0)}</b>
            </button>
            <button
              className="market-menu-toggle"
              aria-label="Toggle navigation"
              aria-expanded={mobile}
              aria-controls="shop-navigation"
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <nav
          id="shop-navigation"
          className={`market-nav ${mobile ? "is-open" : ""}`}
          aria-label="Shop navigation"
        >
          <Link className="all-categories" href="/products">
            {ar ? "كل المنتجات" : "All products"}
          </Link>
          {categories.map((category) => (
            <details
              className="category-menu"
              key={category.slug}
              onToggle={(event) => {
                if (event.currentTarget.open) {
                  loadCatalog();
                  header.current
                    ?.querySelectorAll("details")
                    .forEach((other) => {
                      if (other !== event.currentTarget) other.open = false;
                    });
                }
              }}
            >
              <summary>
                {ar ? category.ar : category.name}
                <ChevronDown size={13} />
              </summary>
              <div className="category-menu__panel">
                <span className="eyebrow">
                  {ar ? category.ar : category.name}
                </span>
                <Link
                  className="category-menu__all"
                  href={`/products?category=${category.slug}`}
                >
                  {ar
                    ? "تسوق كل القسم"
                    : `Shop all ${category.name.toLowerCase()}`}{" "}
                  <ArrowRight size={15} />
                </Link>
                {products ? (
                  [
                    ...new Set(
                      products
                        .filter((p) => p.category === category.slug)
                        .map((p) => p.subcategory),
                    ),
                  ].map((subcategory) => (
                    <Link
                      key={subcategory}
                      href={`/products?category=${category.slug}&subcategory=${encodeURIComponent(subcategory)}`}
                    >
                      {subcategory}
                    </Link>
                  ))
                ) : (
                  <p>
                    {catalogError
                      ? ar
                        ? "افتح القسم لعرض المنتجات."
                        : "Open the category to browse products."
                      : ar
                        ? "جارٍ التحميل…"
                        : "Loading collections…"}
                  </p>
                )}
              </div>
            </details>
          ))}
        </nav>
      </header>
      {bag && <QuickCart onClose={() => setBag(false)} />}
    </>
  );
}
