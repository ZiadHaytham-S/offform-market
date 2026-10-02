import { api } from "./api";
import type { Product } from "./types";
let cached: Promise<Product[]> | undefined;
let expires = 0;
export function browseCatalog() {
  if (!cached || Date.now() >= expires) {
    expires = Date.now() + 60000;
    cached = api<Product[]>("products").catch((error) => {
      cached = undefined;
      throw error;
    });
  }
  return cached;
}
