"use client";
import Link from "next/link";
export { MarketHeader } from "./navigation-header";
export function MarketFooter() {
  return (
    <footer className="market-footer">
      <div className="market-footer-grid">
        <div>
          <Link href="/" className="market-logo">
            <span className="logo-symbol">O</span>
            <span>
              OFFFORM<small>MARKET</small>
            </span>
          </Link>
          <p>
            Good finds for every part of your day.
            <br />
            Tech, style, home and everything in between.
          </p>
        </div>
        <div>
          <h3>Explore</h3>
          <Link href="/products">All products</Link>
          <Link href="/categories">Categories</Link>
          <Link href="/brands">Our brands</Link>
          <Link href="/subcategories">Shop by interest</Link>
        </div>
        <div>
          <h3>Your account</h3>
          <Link href="/login">Sign in / Register</Link>
          <Link href="/account">Track your orders</Link>
          <Link href="/products?saved=1">Saved products</Link>
          <Link href="/checkout">Shopping bag</Link>
        </div>
        <div>
          <h3>Here to help</h3>
          <Link href="/help">Delivery & store information</Link>
          <p>
            EGP · Egypt
            <br />
            Email-verified accounts
            <br />
            Secure account access
          </p>
        </div>
      </div>
      <div className="market-footer-bottom">
        <span>© {new Date().getFullYear()} OFFFORM Market</span>
        <span>Thoughtfully selected. Easy to discover.</span>
      </div>
    </footer>
  );
}
