import assert from "node:assert/strict";

// Read-only smoke check. OTP and orders are covered by isolated backend tests.
const origin = (process.env.SMOKE_ORIGIN || "http://localhost:3000").replace(/\/$/, "");
const base = `${origin}/api/store/`;
for (const route of ["/", "/products", "/categories", "/brands", "/subcategories", "/login", "/account", "/checkout", "/admin", "/help"]) {
  assert.equal((await fetch(origin + route)).status, 200, route);
}
async function read(path) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  return response.json();
}
const products = await read("products");
assert.ok(products.length > 0);
assert.equal((await fetch(`${origin}/products/${products[0].slug}`)).status, 200);
const taxonomy = await read("products/catalog/taxonomy");
assert.ok(taxonomy.categories.length > 0);
assert.ok(taxonomy.brands.length > 0);
assert.ok(taxonomy.brands.every(brand => typeof brand.image === 'string'));
const options = await read("orders/options");
assert.ok(["catalog", "cod", "demo", "portfolio", "stripe_test"].includes(options.mode));
for (const path of ["auth/me", "account", "orders/mine", "admin/products", "admin/orders"]) {
  assert.equal((await fetch(base + path)).status, 401, path);
}
const blocked = await fetch(base + "auth/login", {
  method: "POST",
  headers: { Origin: "https://untrusted.example", "Content-Type": "application/json" },
  body: "{}",
});
assert.equal(blocked.status, 403);
console.log(`PASS: page routes, ${products.length} products, taxonomy, checkout options and access protection. No accounts, emails or orders created.`);
