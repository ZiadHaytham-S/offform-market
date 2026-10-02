"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  UserRound,
  MapPin,
  ShieldCheck,
  Heart,
  LogOut,
  ArrowUpRight,
  Plus,
  Check,
  Pencil,
  Trash2,
} from "lucide-react";
import { api, ApiError, price } from "@/lib/api";
import { browseCatalog } from "@/lib/catalog-client";
import type { AccountProfile, Order, Product, SavedAddress } from "@/lib/types";
import { ShopShell } from "./shop-shell";
import { useStore } from "./store-provider";
import { MarketCard } from "./market-card";

const tabs = [
  {
    id: "overview",
    name: "Overview",
    ar: "ملخص الحساب",
    icon: LayoutDashboard,
  },
  { id: "orders", name: "My orders", ar: "طلباتي", icon: Package },
  { id: "profile", name: "Personal details", ar: "بياناتي", icon: UserRound },
  { id: "addresses", name: "Address book", ar: "عناويني", icon: MapPin },
  { id: "security", name: "Security", ar: "الأمان", icon: ShieldCheck },
  { id: "saved", name: "Saved products", ar: "المفضلة", icon: Heart },
];

function OrderCard({ order, ar }: { order: Order; ar: boolean }) {
  const progress = ["confirmed", "processing", "shipped", "delivered"];
  const step = progress.indexOf(order.status);
  return (
    <article className="account-order">
      <div className="order-heading">
        <div>
          <p className="eyebrow">
            {ar ? "طلب" : "ORDER"} #{order._id.slice(-8).toUpperCase()}
          </p>
          <time dateTime={order.createdAt}>
            {new Date(order.createdAt).toLocaleDateString(
              ar ? "ar-EG" : "en-GB",
            )}
          </time>
        </div>
        <span className={`status status--${order.status}`}>
          {order.status.replaceAll("_", " ")}
        </span>
      </div>
      <p>{order.items.map((item) => item.name).join(" · ")}</p>
      <div className="summary-row">
        <span>
          {order.items.reduce((sum, item) => sum + item.quantity, 0)}{" "}
          {ar ? "منتج" : "items"}
        </span>
        <strong>{price(order.total)}</strong>
      </div>
      {order.isTest && (
        <span className="test-order-label">
          {ar
            ? "طلب تجريبي — بدون دفع أو شحن حقيقي"
            : "Demo order — no real payment or shipment"}
        </span>
      )}
      <details className="order-details">
        <summary>
          {ar ? "التفاصيل وتتبع الطلب" : "Order details & progress"}{" "}
          <ChevronMark />
        </summary>
        <div>
          {step >= 0 && (
            <ol
              className="order-progress"
              aria-label={ar ? "مراحل الطلب" : "Order progress"}
            >
              {progress.map((status, i) => (
                <li
                  key={status}
                  className={i <= step ? "is-complete" : ""}
                  aria-current={i === step ? "step" : undefined}
                >
                  <span>{i < step ? <Check size={12} /> : i + 1}</span>
                  {status}
                </li>
              ))}
            </ol>
          )}
          {order.items.map((item, i) => (
            <div className="summary-row" key={i}>
              <span>
                {item.name} / {item.size} × {item.quantity}
              </span>
              <strong>{price(item.unitPrice * item.quantity)}</strong>
            </div>
          ))}
          <div className="summary-row">
            <span>{ar ? "التوصيل" : "Delivery"}</span>
            <span>{price(order.shippingFee)}</span>
          </div>
          <div className="order-detail-grid">
            <section>
              <h4>{ar ? "عنوان التوصيل" : "Delivery address"}</h4>
              <p>
                {order.shippingAddress.customerName}
                <br />
                {order.shippingAddress.address}
                <br />
                {order.shippingAddress.city},{" "}
                {order.shippingAddress.governorate}
                <br />
                {order.shippingAddress.phone}
              </p>
            </section>
            <section>
              <h4>{ar ? "الدفع" : "Payment"}</h4>
              <p>
                {order.paymentMethod.replaceAll("_", " ")}
                <br />
                {order.paymentStatus}
              </p>
              <Link href="/help">
                {ar ? "المساعدة ومعلومات المتجر" : "Help & store information"}
              </Link>
            </section>
          </div>
        </div>
      </details>
    </article>
  );
}
function ChevronMark() {
  return <span aria-hidden="true">⌄</span>;
}

export function AccountDashboard({ tab }: { tab: string }) {
  const activeTab = tabs.some((item) => item.id === tab) ? tab : "overview";
  const { locale, favorites } = useStore();
  const ar = locale === "ar";
  const router = useRouter();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [orderQuery, setOrderQuery] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  useEffect(() => {
    let active = true;
    Promise.all([api<AccountProfile>("account"), api<Order[]>("orders/mine")])
      .then(([user, history]) => {
        if (active) {
          setProfile(user);
          setOrders(history);
          setError("");
        }
      })
      .catch((e) => {
        if (!active) return;
        if (e instanceof ApiError && e.status === 401) router.replace("/login");
        else setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router, retry]);
  useEffect(() => {
    if (activeTab !== "saved") return;
    let active = true;
    browseCatalog()
      .then((data) => {
        if (active) setProducts(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [activeTab, retry]);
  async function update(path: string, method: string, body?: unknown) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await api<AccountProfile>(path, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      setProfile(next);
      setEditing(null);
      setDeleting(null);
      setNotice(ar ? "تم حفظ التغييرات." : "Your changes are saved.");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace("/login");
      else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await api("auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    if (form.get("newPassword") !== form.get("confirmation")) {
      setError(
        ar ? "كلمتا المرور غير متطابقتين." : "New passwords do not match.",
      );
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api("account/password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: form.get("currentPassword"),
          newPassword: form.get("newPassword"),
        }),
      });
      router.replace("/login?passwordChanged=1");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(
      ["label", "customerName", "phone", "governorate", "city", "address"].map(
        (key) => [key, String(form.get(key) || "").trim()],
      ),
    );
    void update(
      `account/addresses${editing && editing !== "new" ? `/${editing.id}` : ""}`,
      editing === "new" ? "POST" : "PATCH",
      { ...body, isDefault: form.get("isDefault") === "on" },
    );
  }
  const current = editing && editing !== "new" ? editing : null;
  const defaultAddress = profile?.addresses.find(
    (address) => address.id === profile.defaultAddressId,
  );
  const filteredOrders = orders.filter(
    (order) =>
      (orderStatus === "all" || order.status === orderStatus) &&
      `${order._id} ${order.items.map((item) => item.name).join(" ")}`
        .toLowerCase()
        .includes(orderQuery.toLowerCase().trim()),
  );
  return (
    <ShopShell
      title={
        ar ? "حسابك، كل حاجة في مكان واحد." : "Your account. All in one place."
      }
      eyebrow={ar ? "OFFFORM / حسابي" : "OFFFORM / MY ACCOUNT"}
    >
      {error && (
        <p className="notice error" role="alert">
          {error}{" "}
          <button
            className="text-button"
            onClick={() => setRetry((value) => value + 1)}
          >
            {ar ? "إعادة المحاولة" : "Retry"}
          </button>
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {loading ? (
        <div className="account-loading" role="status">
          {ar ? "بنجهز حسابك…" : "Getting your account ready…"}
        </div>
      ) : (
        profile && (
          <div className="account-layout">
            <aside className="account-sidebar">
              <div className="account-identity">
                <span className="account-avatar">
                  {(profile.name || profile.email).slice(0, 1).toUpperCase()}
                </span>
                <h2>{profile.name}</h2>
                <p>{profile.email}</p>
                <span className="verified-label">
                  <ShieldCheck size={14} />
                  {ar ? "بريد مؤكد" : "Verified account"}
                </span>
              </div>
              <nav aria-label="Account sections">
                {tabs.map((item) => (
                  <Link
                    key={item.id}
                    aria-current={activeTab === item.id ? "page" : undefined}
                    href={`/account?tab=${item.id}`}
                    onClick={() => {
                      setNotice("");
                      setError("");
                    }}
                  >
                    <item.icon size={18} />
                    {ar ? item.ar : item.name}
                    {item.id === "saved" && <small>{favorites.length}</small>}
                  </Link>
                ))}
              </nav>
              {profile.role === "admin" && (
                <Link className="account-admin-link" href="/admin">
                  {ar ? "إدارة المتجر" : "Manage the store"}{" "}
                  <ArrowUpRight size={15} />
                </Link>
              )}
              <button
                className="account-signout"
                disabled={busy}
                onClick={() => void logout()}
              >
                <LogOut size={17} />
                {ar ? "تسجيل الخروج" : "Sign out"}
              </button>
            </aside>
            <div className="account-content">
              {activeTab === "overview" && (
                <>
                  <section className="account-welcome">
                    <span className="eyebrow">
                      {ar ? "مساحتك الشخصية" : "YOUR EVERYDAY, ORGANIZED"}
                    </span>
                    <h2>
                      {ar
                        ? `أهلاً، ${profile.name?.split(" ")[0] || ""}`
                        : `Welcome back, ${profile.name?.split(" ")[0] || "you"}.`}
                    </h2>
                    <p>
                      {ar
                        ? "تابع طلباتك، احفظ عناوينك، وكمل تسوقك بسهولة."
                        : "Follow your orders, keep your details up to date and pick up where you left off."}
                    </p>
                    <Link href="/products">
                      {ar ? "اكتشف المنتجات" : "Find something you love"}{" "}
                      <ArrowUpRight size={17} />
                    </Link>
                  </section>
                  <div className="account-stats">
                    <Link href="/account?tab=orders">
                      <Package />
                      <strong>{orders.length}</strong>
                      <span>{ar ? "الطلبات" : "Total orders"}</span>
                    </Link>
                    <Link href="/account?tab=orders">
                      <ShoppingIcon />
                      <strong>
                        {
                          orders.filter((o) =>
                            ["confirmed", "processing", "shipped"].includes(
                              o.status,
                            ),
                          ).length
                        }
                      </strong>
                      <span>{ar ? "طلبات جارية" : "In progress"}</span>
                    </Link>
                    <Link href="/account?tab=saved">
                      <Heart />
                      <strong>{favorites.length}</strong>
                      <span>{ar ? "المفضلة" : "Saved favourites"}</span>
                    </Link>
                  </div>
                  <section className="account-section">
                    <div className="account-section-heading">
                      <h2>{ar ? "آخر طلب" : "Your latest order"}</h2>
                      <Link href="/account?tab=orders">
                        {ar ? "كل الطلبات" : "View all"}
                      </Link>
                    </div>
                    {orders[0] ? (
                      <OrderCard order={orders[0]} ar={ar} />
                    ) : (
                      <div className="account-empty">
                        <Package size={35} />
                        <h3>
                          {ar
                            ? "لسه معندكش طلبات"
                            : "Your first find is waiting."}
                        </h3>
                        <p>
                          {ar
                            ? "لما تعمل طلب هتتابع تفاصيله هنا."
                            : "Your order details and progress will appear here."}
                        </p>
                        <Link href="/products" className="secondary-button">
                          {ar ? "تسوق الآن" : "Start exploring"}
                        </Link>
                      </div>
                    )}
                  </section>
                  <div className="account-overview-grid">
                    <section className="account-section">
                      <MapPin />
                      <h3>{ar ? "عنوانك الافتراضي" : "Your go-to address"}</h3>
                      {defaultAddress ? (
                        <p>
                          {defaultAddress.label}
                          <br />
                          {defaultAddress.address}
                          <br />
                          {defaultAddress.city}, {defaultAddress.governorate}
                        </p>
                      ) : (
                        <p>
                          {ar
                            ? "احفظ عنوانك لتسريع إتمام الشراء."
                            : "Save an address for a quicker checkout next time."}
                        </p>
                      )}
                      <Link href="/account?tab=addresses">
                        {ar ? "إدارة العناوين" : "Manage addresses"} →
                      </Link>
                    </section>
                    <section className="account-section">
                      <ShieldCheck />
                      <h3>{ar ? "حسابك آمن" : "Your account essentials"}</h3>
                      <p>
                        {ar
                          ? "بريدك مؤكد. تقدر تحدث بياناتك وكلمة المرور في أي وقت."
                          : "Your email is verified. Keep your profile and password up to date."}
                      </p>
                      <Link href="/account?tab=security">
                        {ar ? "إعدادات الأمان" : "Review security"} →
                      </Link>
                    </section>
                  </div>
                </>
              )}
              {activeTab === "orders" && (
                <section className="account-section">
                  <div className="account-section-heading">
                    <div>
                      <h2>{ar ? "طلباتي" : "My orders"}</h2>
                      <p>
                        {ar
                          ? "التفاصيل والحالة لكل طلب."
                          : "Every order, with its details and latest status."}
                      </p>
                    </div>
                    <Package />
                  </div>
                  <div className="account-order-filters">
                    <input
                      value={orderQuery}
                      onChange={(e) => setOrderQuery(e.target.value)}
                      aria-label="Search orders"
                      placeholder={
                        ar
                          ? "ابحث برقم الطلب أو المنتج"
                          : "Search by order number or product"
                      }
                    />
                    <select
                      aria-label="Filter order status"
                      value={orderStatus}
                      onChange={(e) => setOrderStatus(e.target.value)}
                    >
                      <option value="all">
                        {ar ? "كل الحالات" : "All statuses"}
                      </option>
                      {[
                        "confirmed",
                        "processing",
                        "shipped",
                        "delivered",
                        "cancelled",
                        "payment_failed",
                      ].map((status) => (
                        <option key={status} value={status}>
                          {status.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="order-list">
                    {filteredOrders.map((order) => (
                      <OrderCard key={order._id} order={order} ar={ar} />
                    ))}
                    {!filteredOrders.length && (
                      <div className="account-empty">
                        <Package />
                        <p>
                          {ar
                            ? "لا توجد طلبات مطابقة."
                            : "No orders match this view."}
                        </p>
                        <Link href="/products">
                          {ar ? "تصفح المنتجات" : "Explore products"}
                        </Link>
                      </div>
                    )}
                  </div>
                </section>
              )}
              {activeTab === "profile" && (
                <section className="account-section">
                  <h2>{ar ? "بياناتي الشخصية" : "Personal details"}</h2>
                  <p>
                    {ar
                      ? "خلي بياناتك محدثة لتجربة شراء أسهل."
                      : "A few details to make every visit feel more like you."}
                  </p>
                  <form
                    className="account-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void update("account", "PATCH", {
                        name: String(
                          new FormData(e.currentTarget).get("name") || "",
                        ).trim(),
                      });
                    }}
                  >
                    <fieldset disabled={busy}>
                      <label>
                        {ar ? "الاسم" : "Full name"}
                        <input
                          name="name"
                          required
                          minLength={2}
                          maxLength={80}
                          defaultValue={profile.name}
                          autoComplete="name"
                        />
                      </label>
                      <label>
                        {ar ? "البريد الإلكتروني" : "Email address"}
                        <input value={profile.email} readOnly type="email" />
                      </label>
                      <p className="muted">
                        {ar
                          ? "البريد مؤكد وغير قابل للتعديل من هنا."
                          : "Your verified email is read-only to protect account access."}
                      </p>
                      <button className="primary-button">
                        {busy
                          ? ar
                            ? "جارٍ الحفظ…"
                            : "Saving…"
                          : ar
                            ? "حفظ التغييرات"
                            : "Save changes"}
                      </button>
                    </fieldset>
                  </form>
                </section>
              )}
              {activeTab === "addresses" && (
                <section className="account-section">
                  <div className="account-section-heading">
                    <div>
                      <h2>{ar ? "عناويني" : "Address book"}</h2>
                      <p>
                        {ar
                          ? "احفظ حتى ١٠ عناوين، واختار عنوانك الافتراضي."
                          : "Save up to 10 addresses and choose your usual delivery spot."}
                      </p>
                    </div>
                    <button
                      className="secondary-button"
                      disabled={busy || profile.addresses.length >= 10}
                      onClick={() => {
                        setEditing("new");
                        setError("");
                      }}
                    >
                      <Plus size={16} />
                      {ar ? "عنوان جديد" : "Add address"}
                    </button>
                  </div>
                  {editing && (
                    <form
                      key={current?.id || "new"}
                      className="account-form address-editor"
                      onSubmit={saveAddress}
                    >
                      <h3>
                        {current
                          ? ar
                            ? "تعديل العنوان"
                            : "Edit address"
                          : ar
                            ? "عنوان جديد"
                            : "New address"}
                      </h3>
                      <fieldset disabled={busy}>
                        <label>
                          {ar ? "اسم العنوان" : "Address label"}
                          <input
                            name="label"
                            required
                            minLength={2}
                            maxLength={30}
                            defaultValue={current?.label}
                            placeholder={ar ? "البيت أو الشغل" : "Home or Work"}
                          />
                        </label>
                        <label>
                          {ar ? "اسم المستلم" : "Recipient name"}
                          <input
                            name="customerName"
                            required
                            minLength={2}
                            maxLength={80}
                            defaultValue={current?.customerName || profile.name}
                            autoComplete="name"
                          />
                        </label>
                        <label>
                          {ar ? "رقم الهاتف" : "Phone number"}
                          <input
                            name="phone"
                            type="tel"
                            required
                            pattern="[+]?[0-9][0-9 ()\-]{6,18}[0-9]"
                            maxLength={20}
                            defaultValue={current?.phone}
                            autoComplete="tel"
                          />
                        </label>
                        <div className="form-row">
                          <label>
                            {ar ? "المحافظة" : "Governorate"}
                            <input
                              name="governorate"
                              required
                              minLength={2}
                              maxLength={50}
                              defaultValue={current?.governorate}
                              autoComplete="address-level1"
                            />
                          </label>
                          <label>
                            {ar ? "المدينة" : "City"}
                            <input
                              name="city"
                              required
                              minLength={2}
                              maxLength={60}
                              defaultValue={current?.city}
                              autoComplete="address-level2"
                            />
                          </label>
                        </div>
                        <label>
                          {ar
                            ? "الشارع والمبنى والشقة"
                            : "Street, building and apartment"}
                          <textarea
                            name="address"
                            required
                            minLength={8}
                            maxLength={240}
                            defaultValue={current?.address}
                            autoComplete="street-address"
                          />
                        </label>
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            name="isDefault"
                            defaultChecked={
                              !profile.addresses.length ||
                              current?.id === profile.defaultAddressId
                            }
                          />
                          {ar
                            ? "العنوان الافتراضي"
                            : "Use as my default address"}
                        </label>
                        <div className="action-row">
                          <button className="primary-button">
                            {busy
                              ? "Saving…"
                              : ar
                                ? "حفظ العنوان"
                                : "Save address"}
                          </button>
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => setEditing(null)}
                          >
                            {ar ? "إلغاء" : "Cancel"}
                          </button>
                        </div>
                      </fieldset>
                    </form>
                  )}
                  <div className="address-grid">
                    {profile.addresses.map((address) => (
                      <article className="address-card" key={address.id}>
                        <div className="account-section-heading">
                          <h3>
                            <MapPin size={17} /> {address.label}
                          </h3>
                          {address.id === profile.defaultAddressId && (
                            <span className="verified-label">
                              {ar ? "افتراضي" : "Default"}
                            </span>
                          )}
                        </div>
                        <strong>{address.customerName}</strong>
                        <p>
                          {address.address}
                          <br />
                          {address.city}, {address.governorate}
                          <br />
                          {address.phone}
                        </p>
                        <div className="action-row">
                          <button
                            className="text-button"
                            disabled={busy}
                            onClick={() => setEditing(address)}
                          >
                            <Pencil size={14} />
                            {ar ? "تعديل" : "Edit"}
                          </button>
                          {address.id !== profile.defaultAddressId && (
                            <button
                              className="text-button"
                              disabled={busy}
                              onClick={() =>
                                void update(
                                  `account/addresses/${address.id}/default`,
                                  "POST",
                                )
                              }
                            >
                              {ar ? "جعله الافتراضي" : "Make default"}
                            </button>
                          )}
                          <button
                            className="text-button"
                            disabled={busy}
                            onClick={() => setDeleting(address.id)}
                          >
                            <Trash2 size={14} />
                            {ar ? "حذف" : "Remove"}
                          </button>
                        </div>
                        {deleting === address.id && (
                          <div className="notice">
                            <p>
                              {ar
                                ? "تحذف العنوان المحفوظ؟ الطلبات السابقة لن تتغير."
                                : "Remove this saved address? Previous orders stay unchanged."}
                            </p>
                            <button
                              disabled={busy}
                              onClick={() =>
                                void update(
                                  `account/addresses/${address.id}`,
                                  "DELETE",
                                )
                              }
                            >
                              {ar ? "تأكيد الحذف" : "Confirm removal"}
                            </button>{" "}
                            <button
                              disabled={busy}
                              onClick={() => setDeleting(null)}
                            >
                              {ar ? "تراجع" : "Keep address"}
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                  {!profile.addresses.length && !editing && (
                    <div className="account-empty">
                      <MapPin size={34} />
                      <h3>
                        {ar
                          ? "البيت، الشغل، أو مكانك المفضل."
                          : "Home, work, or your favourite place."}
                      </h3>
                      <p>
                        {ar
                          ? "أضف أول عنوان علشان تختاره بسهولة عند الشراء."
                          : "Add your first address to select it at checkout."}
                      </p>
                    </div>
                  )}
                </section>
              )}
              {activeTab === "security" && (
                <section className="account-section">
                  <ShieldCheck size={30} />
                  <h2>{ar ? "أمان الحساب" : "Keep your account secure."}</h2>
                  <p>
                    {ar
                      ? "استخدم كلمة مرور مختلفة. تغييرها هيسجل خروجك من كل الأجهزة."
                      : "Choose a unique password. Changing it signs you out on every device, including this one."}
                  </p>
                  <form className="account-form" onSubmit={password}>
                    <fieldset disabled={busy}>
                      <label>
                        {ar ? "كلمة المرور الحالية" : "Current password"}
                        <input
                          type="password"
                          name="currentPassword"
                          required
                          minLength={8}
                          maxLength={72}
                          autoComplete="current-password"
                        />
                      </label>
                      <label>
                        {ar ? "كلمة المرور الجديدة" : "New password"}
                        <input
                          type="password"
                          name="newPassword"
                          required
                          minLength={8}
                          maxLength={72}
                          autoComplete="new-password"
                        />
                      </label>
                      <label>
                        {ar ? "تأكيد كلمة المرور" : "Confirm new password"}
                        <input
                          type="password"
                          name="confirmation"
                          required
                          minLength={8}
                          maxLength={72}
                          autoComplete="new-password"
                        />
                      </label>
                      <small>
                        {ar
                          ? "٨ أحرف على الأقل."
                          : "Use at least 8 characters."}
                      </small>
                      <button className="primary-button">
                        {busy
                          ? ar
                            ? "جارٍ التحديث…"
                            : "Updating…"
                          : ar
                            ? "تحديث كلمة المرور"
                            : "Update password"}
                      </button>
                    </fieldset>
                  </form>
                </section>
              )}
              {activeTab === "saved" && (
                <section className="account-section">
                  <h2>{ar ? "المنتجات المفضلة" : "Your saved favourites."}</h2>
                  <p>
                    {ar
                      ? "المفضلة محفوظة على المتصفح الحالي."
                      : "Your favourites are saved on this browser."}
                  </p>
                  {!products ? (
                    <p role="status">
                      {ar ? "جارٍ التحميل…" : "Loading your favourites…"}
                    </p>
                  ) : (
                    <div className="market-grid account-saved-grid">
                      {products
                        .filter((p) => favorites.includes(p._id))
                        .map((product) => (
                          <MarketCard key={product._id} product={product} />
                        ))}
                    </div>
                  )}
                  {products &&
                    !products.some((p) => favorites.includes(p._id)) && (
                      <div className="account-empty">
                        <Heart size={36} />
                        <p>
                          {ar
                            ? "احفظ المنتجات اللي عجبتك علشان ترجع لها بسهولة."
                            : "Tap a heart while browsing to keep your favourite finds here."}
                        </p>
                        <Link className="secondary-button" href="/products">
                          {ar ? "اكتشف المنتجات" : "Discover products"}
                        </Link>
                      </div>
                    )}
                </section>
              )}
            </div>
          </div>
        )
      )}
    </ShopShell>
  );
}
function ShoppingIcon() {
  return <Package />;
}
