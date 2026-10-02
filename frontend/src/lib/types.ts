export type Product = {
  category: string;
  subcategory: string;
  brand: string;
  featured: boolean;
  _id: string;
  slug: string;
  name: string;
  nameAr: string;
  department: "women" | "men" | "unisex";
  price: number;
  image: string;
  images?: string[];
  description: string;
  descriptionAr: string;
  active: boolean;
  variants: { size: string; stock: number }[];
};
export type CartLine = { product: Product; size: string; quantity: number };
export type User = {
  userId: string;
  email: string;
  role: "customer" | "admin";
  name?: string;
};
export type SavedAddress = {
  id: string;
  label: string;
  customerName: string;
  phone: string;
  governorate: string;
  city: string;
  address: string;
};
export type AccountProfile = User & {
  emailVerifiedAt: string;
  addresses: SavedAddress[];
  defaultAddressId: string | null;
};
export type Order = {
  isTest?: boolean;
  _id: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  items: {
    productId: string;
    name: string;
    size: string;
    quantity: number;
    unitPrice: number;
  }[];
  shippingAddress: {
    customerName: string;
    phone: string;
    governorate: string;
    city: string;
    address: string;
  };
};
