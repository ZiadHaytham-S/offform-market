"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { X, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { api, price } from "@/lib/api";
import type { Product } from "@/lib/types";
import { useStore } from "./store-provider";

export function QuickCart({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { cart, quantity, locale } = useStore();
  const ar = locale === "ar";
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      modal.close();
      document.body.style.overflow = previous;
    };
  }, []);
  useEffect(() => {
    let active = true;
    api<Product[]>("products")
      .then((data) => {
        if (active) {
          setProducts(data);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  const lines = cart.map((line) => ({
    ...line,
    current: products?.find((p) => p._id === line.product._id),
  }));
  const subtotal = lines.reduce(
    (sum, line) =>
      sum + (line.current?.price ?? line.product.price) * line.quantity,
    0,
  );
  const shipping = subtotal >= 3500 || !cart.length ? 0 : 90;
  const invalid =
    products &&
    lines.some(
      (line) =>
        !line.current ||
        (line.current.variants.find((v) => v.size === line.size)?.stock || 0) <
          line.quantity,
    );
  return (
    <dialog
      className="quick-cart"
      ref={dialog}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            onClose();
        }
      }}
      aria-labelledby="quick-cart-title"
    >
      <div className="quick-cart__head">
        <div>
          <span className="eyebrow">
            {ar ? "اختياراتك" : "YOUR GOOD FINDS"}
          </span>
          <h2 id="quick-cart-title">
            {ar ? "سلة التسوق" : "Your shopping bag"}{" "}
            <small>
              ({cart.reduce((sum, line) => sum + line.quantity, 0)})
            </small>
          </h2>
        </div>
        <button
          type="button"
          className="icon-action"
          autoFocus
          onClick={onClose}
          aria-label={ar ? "إغلاق السلة" : "Close bag"}
        >
          <X />
        </button>
      </div>
      <div className="quick-cart__items">
        {!cart.length ? (
          <div className="quick-cart__empty">
            <ShoppingBag size={46} />
            <h3>
              {ar ? "السلة لسه فاضية" : "A little room for something good."}
            </h3>
            <p>
              {ar
                ? "اكتشف المنتجات وضيف اختياراتك."
                : "Explore the collections and save your next everyday favourite."}
            </p>
            <Link className="primary-button" href="/products" onClick={onClose}>
              {ar ? "تسوق الآن" : "Explore products"}
            </Link>
          </div>
        ) : (
          <>
            {!products && !error && (
              <p role="status">
                {ar
                  ? "بنراجع الأسعار والمخزون…"
                  : "Checking current prices and availability…"}
              </p>
            )}
            {error && (
              <div className="notice error" role="alert">
                {error}{" "}
                <button onClick={() => setRetry((value) => value + 1)}>
                  Retry
                </button>
              </div>
            )}
            {lines.map((line) => {
              const stock =
                line.current?.variants.find((v) => v.size === line.size)
                  ?.stock || 0;
              return (
                <article
                  className="quick-cart__line"
                  key={`${line.product._id}-${line.size}`}
                >
                  <Link
                    href={`/products/${line.product.slug}`}
                    onClick={onClose}
                  >
                    <Image
                      src={line.product.image}
                      alt={line.product.name}
                      width={76}
                      height={94}
                    />
                  </Link>
                  <div>
                    <Link
                      href={`/products/${line.product.slug}`}
                      onClick={onClose}
                    >
                      <h3>{ar ? line.product.nameAr : line.product.name}</h3>
                    </Link>
                    <small>
                      {ar ? "الخيار" : "Option"}: {line.size}
                    </small>
                    <strong>
                      {price(line.current?.price ?? line.product.price)}
                    </strong>
                    <div className="quantity-stepper">
                      <button
                        aria-label="Decrease quantity"
                        onClick={() =>
                          quantity(
                            line.product._id,
                            line.size,
                            line.quantity - 1,
                          )
                        }
                      >
                        <Minus size={14} />
                      </button>
                      <span aria-live="polite">{line.quantity}</span>
                      <button
                        aria-label="Increase quantity"
                        disabled={
                          !products || line.quantity >= Math.min(10, stock)
                        }
                        onClick={() =>
                          quantity(
                            line.product._id,
                            line.size,
                            line.quantity + 1,
                          )
                        }
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    {products && stock < line.quantity && (
                      <p className="error">
                        {ar
                          ? "الكمية غير متاحة، قللها أو احذف المنتج."
                          : "Quantity unavailable. Reduce it or remove this item."}
                      </p>
                    )}
                  </div>
                  <button
                    className="icon-action"
                    aria-label={`Remove ${line.product.name}`}
                    onClick={() => quantity(line.product._id, line.size, 0)}
                  >
                    <Trash2 size={17} />
                  </button>
                </article>
              );
            })}
          </>
        )}
      </div>
      {!!cart.length && (
        <div className="quick-cart__summary">
          <div className="summary-row">
            <span>{ar ? "المنتجات" : "Subtotal"}</span>
            <strong>{price(subtotal)}</strong>
          </div>
          <div className="summary-row">
            <span>{ar ? "التوصيل" : "Delivery"}</span>
            <span>{shipping ? price(shipping) : ar ? "مجاني" : "Free"}</span>
          </div>
          <div className="summary-row total">
            <span>{ar ? "الإجمالي" : "Total"}</span>
            <strong>{price(subtotal + shipping)}</strong>
          </div>
          {subtotal < 3500 && (
            <p>
              {ar
                ? "التوصيل مجاني للطلبات من ٣٥٠٠ جنيه."
                : `${price(3500 - subtotal)} away from free delivery.`}
            </p>
          )}
          {invalid && (
            <p className="error">
              {ar
                ? "راجع الكميات قبل الدفع."
                : "Review unavailable quantities before checkout."}
            </p>
          )}
          <Link className="primary-button" href="/checkout" onClick={onClose}>
            {ar ? "مراجعة السلة وإتمام الشراء" : "Review bag & checkout"} →
          </Link>
          <button className="text-button" onClick={onClose}>
            {ar ? "متابعة التسوق" : "Continue shopping"}
          </button>
        </div>
      )}
    </dialog>
  );
}
