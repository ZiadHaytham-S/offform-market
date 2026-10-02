import { validateRequest } from "./validation";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const body = typeof options.body === "string"
    ? JSON.stringify(validateRequest(path, (options.method || "GET").toUpperCase(), JSON.parse(options.body)))
    : options.body;
  const response = await fetch(`/api/store/${path}`, {
    ...options,
    body,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(
      Array.isArray(data.message)
        ? data.message.join(". ")
        : data.message || "Something went wrong. Please try again.",
      response.status,
    );
  return data as T;
}
export function price(value: number) {
  return new Intl.NumberFormat("en-EG", {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 2,
  }).format(value);
}
