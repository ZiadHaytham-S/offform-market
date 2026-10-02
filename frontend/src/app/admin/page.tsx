"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, price } from "@/lib/api";
import type { Order, Product, User } from "@/lib/types";
import { ShopShell } from "@/components/shop-shell";

const transitions: Record<string, string[]> = {
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
};
export default function Admin() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [authorized, setAuthorized] = useState(false);
  const [tab, setTab] = useState<"products" | "orders">("orders");
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const refresh = useCallback(async () => {
    const [catalog, history] = await Promise.all([
      api<Product[]>("admin/products"),
      api<Order[]>("admin/orders"),
    ]);
    setProducts(catalog);
    setOrders(history);
  }, []);
  useEffect(() => {
    let active = true;
    api<User>("auth/me")
      .then(async (user) => {
        if (!active) return;
        if (user.role !== "admin") {
          setError("This area is available to store administrators only.");
          return;
        }
        await refresh();
        if (active) setAuthorized(true);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401)
          router.replace("/login?next=admin");
        else setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [refresh, router]);
  async function mutate(path: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(path, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      await refresh();
      setNotice("Changes saved.");
      setEditing(null);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) || "").trim();
    const variants = value("variants")
      .split(",")
      .map((pair) => {
        const [size, stock] = pair.trim().split(":");
        return { size: size.trim(), stock: Number(stock) };
      });
    if (
      variants.some(
        (v) => !v.size || !Number.isInteger(v.stock) || v.stock < 0,
      ) ||
      new Set(variants.map((v) => v.size)).size !== variants.length
    ) {
      setError(
        "Use unique sizes and whole stock counts, for example S:8, M:12, L:7.",
      );
      return;
    }
    const payload = {
      name: value("name"),
      nameAr: value("nameAr"),
      slug: value("slug"),
      department: value("department"),
      category: value("category"),
      subcategory: value("subcategory"),
      brand: value("brand"),
      featured: form.get("featured") === "on",
      price: Number(value("price")),
      image: value("image"),
      images: [
        ...new Set(
          value("images")
            .split(/\r?\n/)
            .map((url) => url.trim())
            .filter(Boolean),
        ),
      ],
      description: value("description"),
      descriptionAr: value("descriptionAr"),
      variants,
      active: form.get("active") === "on",
    };
    void mutate(
      `admin/products${editing && editing !== "new" ? `/${editing._id}` : ""}`,
      editing === "new" ? "POST" : "PATCH",
      payload,
    );
  }
  const product = editing && editing !== "new" ? editing : null;
  return (
    <ShopShell
      title="Behind the collection."
      eyebrow="OFFFORM / STORE MANAGEMENT"
    >
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {!authorized ? (
        !error && <p role="status">Opening the dashboard…</p>
      ) : (
        <>
          <div className="stats-grid">
            <div>
              <span>Orders</span>
              <strong>{orders.length}</strong>
            </div>
            <div>
              <span>Active pieces</span>
              <strong>{products.filter((p) => p.active).length}</strong>
            </div>
            <div>
              <span>Completed sales</span>
              <strong>
                {price(
                  orders
                    .filter((o) => o.status === "delivered")
                    .reduce((sum, o) => sum + o.total, 0),
                )}
              </strong>
            </div>
            <div>
              <span>Low stock sizes</span>
              <strong>
                {products
                  .filter((p) => p.active)
                  .reduce(
                    (sum, p) =>
                      sum + p.variants.filter((v) => v.stock < 5).length,
                    0,
                  )}
              </strong>
            </div>
          </div>
          <div className="account-bar">
            <div className="segmented-control">
              <button
                className={`segment ${tab === "orders" ? "segment--active" : ""}`}
                onClick={() => setTab("orders")}
              >
                Orders
              </button>
              <button
                className={`segment ${tab === "products" ? "segment--active" : ""}`}
                onClick={() => setTab("products")}
              >
                Products
              </button>
            </div>
            {tab === "products" && (
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => {
                  setEditing("new");
                  setError("");
                }}
              >
                Add a piece +
              </button>
            )}
          </div>
          {tab === "orders" ? (
            <div className="order-list">
              {!orders.length && (
                <p className="empty-state">New orders will appear here.</p>
              )}
              {orders.map((order) => (
                <article key={order._id} className="order-card">
                  <div className="order-heading">
                    <div>
                      <p className="eyebrow">
                        {order._id.slice(-8).toUpperCase()} /{" "}
                        {new Date(order.createdAt).toLocaleDateString("en-GB")}
                      </p>
                      <h2>{order.shippingAddress.customerName}</h2>
                    </div>
                    <span className={`status status--${order.status}`}>
                      {order.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p>
                    {order.shippingAddress.address},{" "}
                    {order.shippingAddress.city},{" "}
                    {order.shippingAddress.governorate}
                  </p>
                  <p>{order.shippingAddress.phone}</p>
                  {order.items.map((item, index) => (
                    <div key={index} className="summary-row">
                      <span>
                        {item.name} · {item.size} × {item.quantity}
                      </span>
                      <span>{price(item.unitPrice * item.quantity)}</span>
                    </div>
                  ))}
                  <div className="summary-row total">
                    <span>
                      {order.paymentMethod.replaceAll("_", " ")} /{" "}
                      {order.paymentStatus}
                      {order.isTest && " / DEMO ORDER"}
                    </span>
                    <strong>{price(order.total)}</strong>
                  </div>
                  <div className="action-row">
                    {(transitions[order.status] || []).map((status) => (
                      <button
                        className="secondary-button"
                        disabled={busy}
                        key={status}
                        onClick={() => {
                          if (
                            status !== "cancelled" ||
                            window.confirm(
                              "Cancel this order and return its reserved stock?",
                            )
                          )
                            void mutate(
                              `admin/orders/${order._id}/status`,
                              "PATCH",
                              { status },
                            );
                        }}
                      >
                        {status === "cancelled"
                          ? "Cancel & restore stock"
                          : `Mark ${status}`}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <>
              {editing && (
                <form
                  className="form-card product-editor"
                  key={product?._id || "new"}
                  onSubmit={save}
                >
                  <div className="order-heading">
                    <h2>{product ? "Edit piece" : "New piece"}</h2>
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy}
                      onClick={() => setEditing(null)}
                    >
                      Close
                    </button>
                  </div>
                  <fieldset className="form-fields" disabled={busy}>
                    <div className="form-row">
                      <label>
                        Category
                        <select
                          name="category"
                          defaultValue={product?.category || "fashion"}
                        >
                          <option value="electronics">electronics</option>
                          <option value="fashion">fashion</option>
                          <option value="home">home</option>
                          <option value="beauty">beauty</option>
                          <option value="sports">sports</option>
                          <option value="accessories">accessories</option>
                        </select>
                      </label>
                      <label>
                        Subcategory
                        <input
                          name="subcategory"
                          required
                          minLength={2}
                          maxLength={80}
                          defaultValue={product?.subcategory || "Essentials"}
                        />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Brand
                        <input
                          name="brand"
                          required
                          minLength={2}
                          maxLength={80}
                          defaultValue={product?.brand || "OFFFORM"}
                        />
                      </label>
                      <label className="checkbox-label">
                        <input
                          name="featured"
                          type="checkbox"
                          defaultChecked={product?.featured || false}
                        />
                        Featured on homepage
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Name
                        <input
                          name="name"
                          defaultValue={product?.name}
                          required
                          minLength={2}
                          maxLength={120}
                        />
                      </label>
                      <label>
                        Arabic name
                        <input
                          name="nameAr"
                          dir="rtl"
                          defaultValue={product?.nameAr}
                          required
                          minLength={2}
                          maxLength={120}
                        />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        URL slug
                        <input
                          name="slug"
                          pattern="[a-z0-9]+(-[a-z0-9]+)*"
                          defaultValue={product?.slug}
                          required
                          maxLength={140}
                          placeholder="boxy-cotton-tee"
                        />
                      </label>
                      <label>
                        Department
                        <select
                          name="department"
                          defaultValue={product?.department || "unisex"}
                        >
                          <option value="women">Women</option>
                          <option value="men">Men</option>
                          <option value="unisex">All customers</option>
                        </select>
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Price (EGP)
                        <input
                          name="price"
                          type="number"
                          min="0"
                          max="10000000"
                          step="0.01"
                          defaultValue={product?.price}
                          required
                        />
                      </label>
                      <label>
                        Sizes and stock
                        <input
                          name="variants"
                          defaultValue={
                            product?.variants
                              .map((v) => `${v.size}:${v.stock}`)
                              .join(", ") || "S:8, M:12, L:7"
                          }
                          required
                        />
                      </label>
                    </div>
                    <label>
                      Unsplash image URL
                      <input
                        name="image"
                        type="url"
                        defaultValue={product?.image}
                        required
                        placeholder="https://images.unsplash.com/photo-…"
                      />
                    </label>
                    <label>
                      Additional product photos (up to 8)
                      <textarea
                        name="images"
                        rows={4}
                        defaultValue={product?.images?.join("\n") || ""}
                        placeholder="One Unsplash image URL per line"
                      />
                      <small>
                        Use photos of the same product. The main image is shown
                        first; the gallery cycles automatically.
                      </small>
                    </label>
                    <div className="form-row">
                      <label>
                        Description
                        <textarea
                          name="description"
                          maxLength={1000}
                          defaultValue={product?.description}
                        />
                      </label>
                      <label>
                        Arabic description
                        <textarea
                          name="descriptionAr"
                          dir="rtl"
                          maxLength={1000}
                          defaultValue={product?.descriptionAr}
                        />
                      </label>
                    </div>
                    <label className="checkbox-label">
                      <input
                        name="active"
                        type="checkbox"
                        defaultChecked={product?.active ?? true}
                      />
                      Visible in the collection
                    </label>
                    <button className="primary-button" disabled={busy}>
                      {busy ? "Saving…" : "Save piece"}
                    </button>
                  </fieldset>
                </form>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Piece</th>
                      <th>Price</th>
                      <th>Stock by size</th>
                      <th>Visibility</th>
                      <th>Manage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p._id}>
                        <td>
                          <strong>{p.name}</strong>
                          <br />
                          <small>{p.slug}</small>
                        </td>
                        <td>{price(p.price)}</td>
                        <td>
                          {p.variants
                            .map((v) => `${v.size}: ${v.stock}`)
                            .join(" · ")}
                        </td>
                        <td>{p.active ? "Live" : "Archived"}</td>
                        <td>
                          <div className="action-row">
                            <button
                              className="text-button"
                              disabled={busy}
                              onClick={() => setEditing(p)}
                            >
                              Edit
                            </button>
                            {p.active && (
                              <button
                                className="text-button"
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Archive ${p.name}? Existing orders are kept.`,
                                    )
                                  )
                                    void mutate(
                                      `admin/products/${p._id}`,
                                      "DELETE",
                                    );
                                }}
                              >
                                Archive
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </ShopShell>
  );
}
