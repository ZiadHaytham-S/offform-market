"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, price } from "@/lib/api";
import type { Order } from "@/lib/types";
import { ShopShell } from "@/components/shop-shell";
import { useStore } from "@/components/store-provider";

export default function StripeResult() {
  const { clear } = useStore();
  const clearRef = useRef(clear);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { clearRef.current = clear; }, [clear]);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let count = 0;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("order") || "";
    async function check() {
      try {
        if (!/^[a-f0-9]{24}$/.test(id)) throw new Error("Invalid order reference.");
        const cancel = params.get("cancelled") === "1" && count === 0;
        const next = await api<Order>(`payments/stripe/orders/${id}${cancel ? "/cancel" : ""}`, cancel ? { method: "POST" } : {});
        if (!active) return;
        setOrder(next); setError("");
        if (next.paymentStatus === "succeeded" || next.status === "payment_failed") {
          try { sessionStorage.removeItem("offform-checkout"); } catch { /* Storage is optional. */ }
          if (next.paymentStatus === "succeeded") clearRef.current();
        } else if (++count < 15) timer = setTimeout(() => { void check(); }, 2000);
      } catch (error) { if (active) setError((error as Error).message); }
    }
    void check();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [attempt]);
  const paid = order?.paymentStatus === "succeeded";
  const failed = order?.status === "payment_failed";
  return <ShopShell title="Your payment" eyebrow="STRIPE SANDBOX">
    <section className="form-card">
      <p className="notice">Test payment only. No real money is charged.</p>
      {error ? <p role="alert" className="notice error">{error}</p> : <>
        <h2>{paid ? "Your test payment succeeded." : failed ? "Payment cancelled or session expired." : "Checking payment status…"}</h2>
        <p role="status">{paid ? "Your order is confirmed." : failed ? "Your bag is saved. You can try again." : "Your order will be confirmed when Stripe verifies the payment. You can also check it in your account."}</p>
        {order && <p>Order {order._id.slice(-8).toUpperCase()} · {price(order.total)}</p>}
      </>}
      {!paid && !failed && <button className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Check again</button>}
      <Link className="primary-button" href={failed ? "/checkout" : "/account"}>{failed ? "Return to checkout" : "View my orders"}</Link>
    </section>
  </ShopShell>;
}
