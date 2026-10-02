import { ShopShell } from "@/components/shop-shell";
export default function Help() {
  return (
    <ShopShell title="A little help, right here.">
      <div className="form-card">
        <h2>Delivery</h2>
        <p>
          Delivery is EGP 90, or free for orders of EGP 3,500 or more. The final
          delivery cost is shown at checkout. Available payment and ordering
          options depend on the store configuration.
        </p>
        <h2>Your account</h2>
        <p>
          Registration requires a six-digit code sent to your email. Codes
          expire after 10 minutes. Check your spam folder, and wait 60 seconds
          before requesting another code. You can track orders from your
          account.
        </p>
        <h2>Product information</h2>
        <p>
          Choose the product option and check availability on its detail page.
          Stock and prices are checked again when an order is placed.
        </p>
        <h2>Privacy</h2>
        <p>
          The store saves your account details and order information in its
          database. Passwords and verification codes are stored as secure
          hashes. Your bag, saved products and language preference are stored in
          your browser.
        </p>
      </div>
    </ShopShell>
  );
}
