import { z } from "zod";

const text = (label: string, min: number, max: number) => z.string().trim()
  .min(min, `${label} must contain at least ${min} characters.`)
  .max(max, `${label} must contain at most ${max} characters.`);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));
const password = z.string().min(8, "Password must contain at least 8 characters.").max(72, "Password must contain at most 72 characters.");
export const loginSchema = z.strictObject({ email, password });
export const registerSchema = loginSchema.extend({ name: text("Name", 2, 80) });
export const verifySchema = z.strictObject({ email, code: z.string().regex(/^\d{6}$/, "Enter the 6-digit verification code.") });
export const profileSchema = z.strictObject({ name: text("Name", 2, 80) });
export const passwordSchema = z.strictObject({ currentPassword: password, newPassword: password });
export const shippingSchema = z.strictObject({
  customerName: text("Recipient name", 2, 80),
  phone: z.string().trim().max(20).regex(/^\+?[0-9][0-9 ()-]{6,18}[0-9]$/, "Enter a valid phone number."),
  governorate: text("Governorate", 2, 50), city: text("City", 2, 60), address: text("Address", 8, 240),
});
export const savedAddressSchema = shippingSchema.extend({ label: text("Address label", 2, 30), isDefault: z.boolean().optional() });
export const checkoutSchema = z.strictObject({
  requestId: z.uuid(),
  items: z.array(z.strictObject({
    productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product."),
    size: text("Size", 1, 12), quantity: z.number().int().min(1).max(10),
  })).min(1, "Your bag is empty.").max(20, "A maximum of 20 lines is allowed per order."),
  shippingAddress: shippingSchema,
  paymentResult: z.enum(["success", "declined", "cash_on_delivery"]),
});
const image = z.string().max(500).regex(/^https:\/\/images\.unsplash\.com\/photo-[a-zA-Z0-9-]+(?:\?[^\s#]*)?$/, "Use a valid Unsplash photo URL.");
export const productSchema = z.strictObject({
  name: text("Product name", 2, 120), nameAr: text("Arabic product name", 2, 120),
  slug: z.string().max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens for the slug."),
  department: z.enum(["women", "men", "unisex"]),
  price: z.number().min(0).max(10000000).refine(value => Math.abs(value * 100 - Math.round(value * 100)) < 0.000001, "Price must have at most two decimal places."),
  image, images: z.array(image).max(8).refine(values => new Set(values).size === values.length, "Photo URLs must be unique.").optional(),
  category: z.enum(["electronics", "fashion", "home", "beauty", "sports", "accessories"]).optional(), subcategory: text("Subcategory", 2, 80).optional(), brand: text("Brand", 2, 80).optional(),
  featured: z.boolean().optional(), active: z.boolean().optional(),
  description: z.string().max(1000).optional(), descriptionAr: z.string().max(1000).optional(),
  variants: z.array(z.strictObject({ size: z.string().max(12).regex(/^[A-Z0-9-]+$/), stock: z.number().int().min(0).max(10000) }))
    .min(1).max(20).refine(values => new Set(values.map(value => value.size)).size === values.length, "Sizes must be unique."),
});

export class InputValidationError extends Error {
  constructor(public readonly issues: z.core.$ZodIssue[]) {
    super(issues.map(issue => `${issue.path.join(".") || "Form"}: ${issue.message}`).join(" "));
    this.name = "InputValidationError";
  }
}

// Validate at the shared request boundary so every form uses the same rules.
// Server DTO validation remains authoritative for requests from any client.
export function validateRequest(path: string, method: string, body: unknown): unknown {
  let schema: z.ZodType | undefined;
  if (method === "POST") {
    schema = ({
      "auth/login": loginSchema, "auth/register": registerSchema,
      "auth/verify-email": verifySchema, "auth/resend-code": z.strictObject({ email }),
      "account/password": passwordSchema, "account/addresses": savedAddressSchema,
      "orders/checkout": checkoutSchema, "orders/checkout/demo": checkoutSchema,
      "payments/stripe/checkout": checkoutSchema.omit({ paymentResult: true }),
      "admin/products": productSchema,
    } as Record<string, z.ZodType>)[path];
  } else if (method === "PATCH") {
    if (path === "account") schema = profileSchema;
    else if (/^account\/addresses\/[^/]+$/.test(path)) schema = savedAddressSchema;
    else if (/^admin\/products\/[^/]+$/.test(path)) schema = productSchema.partial();
    else if (/^admin\/orders\/[^/]+\/status$/.test(path)) schema = z.strictObject({ status: z.enum(["processing", "shipped", "delivered", "cancelled"]) });
  }
  if (!schema) return body;
  const result = schema.safeParse(body);
  if (!result.success) throw new InputValidationError(result.error.issues);
  return result.data;
}
