"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { api, ApiError, price } from "@/lib/api";
import type { Order, Product, AccountProfile } from "@/lib/types";
import { ShopShell } from "@/components/shop-shell";
import { useStore } from "@/components/store-provider";

export default function Checkout() {
  const { cart, ready, quantity, clear } = useStore();
  const [user, setUser] = useState<AccountProfile | null>(null);
  const [selectedAddress, setSelectedAddress] = useState("");
  const [checked, setChecked] = useState(false);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [result, setResult] = useState<Order | null>(null);
  const [options, setOptions] = useState<{
    mode: string;
    available: boolean;
    paymentMethods: string[];
  }>({ mode: "catalog", available: false, paymentMethods: [] });
  const inFlight = useRef(false);
  const pendingCheckout = useRef<{ payload: string; requestId: string } | null>(
    null,
  );
  useEffect(() => {
    let active = true;
    Promise.all([
      api<AccountProfile>("account").catch((error) => {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }),
      api<Product[]>("products"),
      api<{ mode: string; available: boolean; paymentMethods: string[] }>(
        "orders/options",
      ),
    ])
      .then(([account, products, settings]) => {
        if (active) {
          setUser(account);
          setSelectedAddress(account?.defaultAddressId || "");
          setCatalog(products);
          setOptions(settings);
        }
      })
      .catch((error) => {
        if (active) setError(error.message);
      })
      .finally(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const lines = cart.map((line) => ({
    ...line,
    current: catalog.find((product) => product._id === line.product._id),
  }));
  const invalid = lines.some(
    (line) =>
      !line.current ||
      (line.current.variants.find((v) => v.size === line.size)?.stock || 0) <
        line.quantity,
  );
  const subtotal = lines.reduce(
    (sum, line) =>
      sum + (line.current?.price ?? line.product.price) * line.quantity,
    0,
  );
  const shipping = subtotal >= 3500 ? 0 : 90;
  const savedAddress = user?.addresses.find(
    (address) => address.id === selectedAddress,
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      items: cart.map((line) => ({
        productId: line.product._id,
        size: line.size,
        quantity: line.quantity,
      })),
      shippingAddress: Object.fromEntries(
        ["customerName", "phone", "governorate", "city", "address"].map(
          (key) => [key, String(form.get(key) || "").trim()],
        ),
      ),
      paymentResult:
        paymentMethod === "stripe_card" ? "stripe_card" : paymentMethod === "demo_card"
          ? form.get("testResult")
          : "cash_on_delivery",
    };
    try {
      const serialized = JSON.stringify(payload);
      let pending = pendingCheckout.current;
      try {
        pending =
          JSON.parse(sessionStorage.getItem("offform-checkout") || "null") ||
          pending;
      } catch {
        /* Recover from stale browser data. */
      }
      const requestId =
        pending?.payload === serialized
          ? pending.requestId
          : crypto.randomUUID();
      pendingCheckout.current = { payload: serialized, requestId };
      try {
        sessionStorage.setItem(
          "offform-checkout",
          JSON.stringify(pendingCheckout.current),
        );
      } catch {
        /* In-memory retries still work if browser storage is blocked. */
      }
      if (paymentMethod === "stripe_card") {
        const checkout = await api<{ url: string; orderId: string }>("payments/stripe/checkout", {
          method: "POST",
          body: JSON.stringify({ items: payload.items, shippingAddress: payload.shippingAddress, requestId }),
        });
        const destination = new URL(checkout.url);
        if (destination.protocol !== "https:" || destination.hostname !== "checkout.stripe.com")
          throw new Error("Invalid payment destination.");
        window.location.assign(destination.href);
        return;
      }
      const order = await api<Order>("orders/checkout", {
        method: "POST",
        body: JSON.stringify({ ...payload, requestId }),
      });
      pendingCheckout.current = null;
      try {
        sessionStorage.removeItem("offform-checkout");
      } catch {
        /* Storage may be blocked. */
      }
      setResult(order);
      if (order.paymentStatus !== "declined") clear();
    } catch (error) {
      setError((error as Error).message);
      if (error instanceof ApiError && error.status === 401) setUser(null);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <ShopShell title="A few good choices." eyebrow="YOUR BAG / CHECKOUT">
      {["demo", "portfolio", "stripe_test"].includes(options.mode) && (
        <p className="notice">
          Portfolio demo: no real money is charged and no products are shipped.
        </p>
      )}
      {checked && !options.available && (
        <p className="notice">
          Ordering is not open yet. Your saved bag will be here when the store
          opens.
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {!ready || !checked ? (
        <p role="status">Preparing your bag…</p>
      ) : result ? (
        <section className="form-card success-card">
          <p className="eyebrow">ORDER {result._id.slice(-8).toUpperCase()}</p>
          {result.isTest && (
            <p className="notice">
              Demo order saved. No real money was charged and no delivery will
              take place.
            </p>
          )}
          <h2>
            {result.paymentStatus === "declined"
              ? "Demo payment declined."
              : "Your order is confirmed."}
          </h2>
          <p>
            {result.paymentStatus === "declined"
              ? "No stock was reserved. Your bag is saved so you can try another payment option."
              : "Your pieces are reserved. You can follow the order in your account."}
          </p>
          <p>{price(result.total)}</p>
          <Link className="primary-button" href="/account">
            View my orders ↗
          </Link>
          {result.paymentStatus === "declined" && (
            <button
              className="secondary-button"
              onClick={() => setResult(null)}
            >
              Try again
            </button>
          )}
        </section>
      ) : !cart.length ? (
        <section className="empty-state">
          <h2>Your bag has room for something good.</h2>
          <Link className="primary-button" href="/products">
            Explore the collection ↗
          </Link>
        </section>
      ) : (
        <div className="checkout-layout">
          <section className="form-card">
            <h2>Your pieces</h2>
            {lines.map(({ product, current, size, quantity: count }) => (
              <article className="checkout-item" key={`${product._id}-${size}`}>
                <Image
                  src={product.image}
                  alt={product.name}
                  width={80}
                  height={100}
                />
                <div>
                  <Link href={`/products/${product.slug}`}>
                    <h3>{product.name}</h3>
                  </Link>
                  <p>
                    Size {size} · {price(current?.price ?? product.price)}
                  </p>
                  <label>
                    Quantity
                    <input
                      aria-label={`Quantity for ${product.name}, ${size}`}
                      type="number"
                      min={1}
                      max={Math.min(
                        10,
                        current?.variants.find((v) => v.size === size)?.stock ||
                          1,
                      )}
                      value={count}
                      disabled={busy}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isInteger(value) && value > 0)
                          quantity(product._id, size, value);
                      }}
                    />
                  </label>
                  {(!current ||
                    (current.variants.find((v) => v.size === size)?.stock ||
                      0) < count) && (
                    <p className="error">
                      This quantity is unavailable. Reduce or remove this piece.
                    </p>
                  )}
                  <button
                    type="button"
                    className="text-button"
                    disabled={busy}
                    onClick={() => quantity(product._id, size, 0)}
                  >
                    Remove
                  </button>
                </div>
                <strong>
                  {price((current?.price ?? product.price) * count)}
                </strong>
              </article>
            ))}
            <div className="summary-row">
              <span>Subtotal</span>
              <strong>{price(subtotal)}</strong>
            </div>
            <div className="summary-row">
              <span>Delivery</span>
              <strong>{shipping ? price(shipping) : "On us"}</strong>
            </div>
            <div className="summary-row total">
              <span>Total</span>
              <strong>{price(subtotal + shipping)}</strong>
            </div>
            <small>
              Prices and availability are checked again when you place your
              order.
            </small>
          </section>
          {!user ? (
            <section className="form-card">
              <h2>Make it yours.</h2>
              <p>
                Sign in or create an account to place your order. Your bag will
                be waiting.
              </p>
              <Link className="primary-button" href="/login?next=checkout">
                Continue to sign in ↗
              </Link>
            </section>
          ) : (
            <form className="form-card" onSubmit={submit}>
              <h2>Delivery details</h2>
              {user.addresses.length > 0 ? (
                <label className="saved-address-picker">
                  Use a saved address
                  <select
                    value={selectedAddress}
                    disabled={busy}
                    onChange={(event) => setSelectedAddress(event.target.value)}
                  >
                    <option value="">Enter a different address</option>
                    {user.addresses.map((address) => (
                      <option key={address.id} value={address.id}>
                        {address.label} — {address.city}
                        {address.id === user.defaultAddressId
                          ? " (default)"
                          : ""}
                      </option>
                    ))}
                  </select>
                  <small>
                    You can edit the delivery details below for this order.
                  </small>
                </label>
              ) : (
                <p className="notice">
                  Save your usual addresses in{" "}
                  <Link href="/account?tab=addresses">your address book</Link>{" "}
                  for faster checkout.
                </p>
              )}
              <fieldset
                key={selectedAddress}
                disabled={busy}
                className="form-fields"
              >
                <label>
                  Full name
                  <input
                    name="customerName"
                    defaultValue={savedAddress?.customerName || user.name}
                    required
                    minLength={2}
                    maxLength={80}
                    autoComplete="name"
                  />
                </label>
                <label>
                  Phone number
                  <input
                    name="phone"
                    defaultValue={savedAddress?.phone || ""}
                    type="tel"
                    autoComplete="tel"
                    required
                    pattern="[+]?[0-9][0-9 \-]{6,18}[0-9]"
                    maxLength={20}
                    placeholder="01012345678"
                  />
                </label>
                <div className="form-row">
                  <label>
                    Governorate
                    <input
                      name="governorate"
                      defaultValue={savedAddress?.governorate || ""}
                      required
                      minLength={2}
                      maxLength={50}
                      autoComplete="address-level1"
                    />
                  </label>
                  <label>
                    City
                    <input
                      name="city"
                      defaultValue={savedAddress?.city || ""}
                      required
                      minLength={2}
                      maxLength={60}
                      autoComplete="address-level2"
                    />
                  </label>
                </div>
                <label>
                  Street, building and apartment
                  <textarea
                    name="address"
                    defaultValue={savedAddress?.address || ""}
                    required
                    minLength={8}
                    maxLength={240}
                    autoComplete="street-address"
                  />
                </label>
                <label>
                  Payment option
                  <select
                    name="paymentResult"
                    value={paymentMethod}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                  >
                    <option value="cash_on_delivery">Cash on delivery</option>
                    {options.paymentMethods.includes("stripe_card") && (
                      <option value="stripe_card">Visa / Mastercard (Stripe Sandbox)</option>
                    )}
                    {["demo", "portfolio"].includes(options.mode) && (
                      <option value="demo_card">
                        Visa / Mastercard (simulation)
                      </option>
                    )}
                  </select>
                </label>
                {paymentMethod === "stripe_card" && (
                  <p className="notice">You will continue to Stripe Sandbox. Use test card 4242 4242 4242 4242, a future expiry date and any 3-digit CVC. No real money is charged.</p>
                )}
                {paymentMethod === "demo_card" && (
                  <section
                    className="payment-preview"
                    aria-label="Card payment simulator"
                  >
                    <div className="payment-preview__card">
                      <span>OFFFORM / TEST CARD</span>
                      <strong>4242 4242 4242 4242</strong>
                      <span>DEMO CUSTOMER ? 12/30</span>
                    </div>
                    <p>
                      This is a card simulator. No bank connection, no charge,
                      and no real card details needed.
                    </p>
                    <label>
                      Try a payment scenario
                      <select name="testResult" defaultValue="success">
                        <option value="success">Payment approved</option>
                        <option value="declined">Payment declined</option>
                      </select>
                    </label>
                  </section>
                )}
                <button
                  className="primary-button"
                  disabled={invalid || busy || !options.available}
                >
                  {busy
                    ? "Placing your order…"
                    : `${paymentMethod === "stripe_card" ? "Continue to Stripe" : paymentMethod === "demo_card" ? "Simulate card payment" : "Place order"} · ${price(subtotal + shipping)}`}
                </button>
              </fieldset>
            </form>
          )}
        </div>
      )}
    </ShopShell>
  );
}
