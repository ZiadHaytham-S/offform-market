import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { checkoutSchema, productSchema, registerSchema, validateRequest } from "@/lib/validation";

afterEach(() => vi.unstubAllGlobals());

describe("Request validation", () => {
  it("normalizes email and names without changing passwords", () => {
    expect(registerSchema.parse({ name: "  Customer  ", email: " USER@example.com ", password: " secret123 " }))
      .toEqual({ name: "Customer", email: "user@example.com", password: " secret123 " });
  });
  it.each([
    { name: "  ", email: "a@example.com", password: "password123" },
    { name: "Customer", email: "invalid", password: "password123" },
    { name: "Customer", email: "a@example.com", password: "short" },
    { name: "Customer", email: "a@example.com", password: "password123", role: "admin" },
  ])("rejects invalid registration and injected fields", body => {
    expect(registerSchema.safeParse(body).success).toBe(false);
  });
  it("prevents invalid form requests from reaching the network", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    await expect(api("account", { method: "PATCH", body: JSON.stringify({ name: "  " }) })).rejects.toThrow("Name");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("sends the normalized valid payload", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }); vi.stubGlobal("fetch", fetch);
    await api("auth/login", { method: "POST", body: JSON.stringify({ email: " USER@example.com ", password: "password123" }) });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ email: "user@example.com", password: "password123" });
  });
  it("rejects invalid addresses, OTPs, and admin statuses", () => {
    expect(() => validateRequest("account/addresses/id", "PATCH", { label: "Home", phone: "abc" })).toThrow();
    expect(() => validateRequest("auth/verify-email", "POST", { email: "a@example.com", code: "12345a" })).toThrow();
    expect(() => validateRequest("admin/orders/id/status", "PATCH", { status: "paid" })).toThrow();
  });
  const checkout = {
    requestId: "c5e58f3c-0774-4fd7-b780-415cc5f249fe",
    items: [{ productId: "a".repeat(24), size: "ONE", quantity: 1 }],
    shippingAddress: { customerName: "Customer", phone: "01012345678", governorate: "Cairo", city: "Nasr City", address: "10 Test Street" },
    paymentResult: "cash_on_delivery",
  };
  it("accepts valid checkout and rejects manipulated quantities and totals", () => {
    expect(checkoutSchema.safeParse(checkout).success).toBe(true);
    for (const quantity of [0, -1, 1.5, 11]) {
      expect(checkoutSchema.safeParse({ ...checkout, items: [{ ...checkout.items[0], quantity }] }).success).toBe(false);
    }
    expect(checkoutSchema.safeParse({ ...checkout, total: 1 }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...checkout, items: [] }).success).toBe(false);
  });
  it("validates product patches including stock and price precision", () => {
    const schema = productSchema.partial();
    expect(schema.safeParse({ price: 19.99 }).success).toBe(true);
    expect(schema.safeParse({ price: 19.999 }).success).toBe(false);
    expect(schema.safeParse({ variants: [{ size: "S", stock: -1 }] }).success).toBe(false);
    expect(schema.safeParse({ variants: [{ size: "S", stock: 1 }, { size: "S", stock: 2 }] }).success).toBe(false);
  });
});
