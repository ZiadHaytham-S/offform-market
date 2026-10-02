import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const allowed =
  /^(auth\/(login|register|verify-email|resend-code|me|logout)|products(?:\/(?:catalog\/taxonomy|[a-z0-9-]+))?|orders\/(mine|options|checkout(?:\/demo)?)|admin\/(products(?:\/[a-f0-9]{24})?|orders(?:\/[a-f0-9]{24}\/status)?))$/;

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  const accountAllowed =
    /^account(?:\/password|\/addresses(?:\/[a-f0-9-]{36}(?:\/default)?)?)?$/.test(
      path,
    );
  const stripeAllowed = /^payments\/stripe\/(checkout|orders\/[a-f0-9]{24}(?:\/cancel)?)$/.test(path);
  if (!allowed.test(path) && !accountAllowed && !stripeAllowed)
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  if (
    request.method !== "GET" &&
    request.headers.get("origin") !== request.nextUrl.origin
  ) {
    return NextResponse.json(
      { message: "Invalid request origin" },
      { status: 403 },
    );
  }
  const jar = await cookies();
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 2,
  };
  if (path === "auth/logout" && request.method === "POST") {
    jar.set("offform_session", "", { ...cookieOptions, maxAge: 0 });
    return NextResponse.json({ ok: true });
  }
  const token = jar.get("offform_session")?.value;
  try {
    const upstream = await fetch(
      `${process.env.API_URL || "http://localhost:3001/api"}/${path}${request.nextUrl.search}`,
      {
        method: request.method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: request.method === "GET" ? undefined : await request.text(),
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      },
    );
    const data = await upstream.json();
    if (upstream.ok && path === "account/password") {
      jar.set("offform_session", "", { ...cookieOptions, maxAge: 0 });
    }
    if (
      upstream.ok &&
      typeof data.accessToken === "string" &&
      (path === "auth/login" || path === "auth/verify-email")
    ) {
      jar.set("offform_session", data.accessToken, cookieOptions);
      return NextResponse.json(
        { user: data.user },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (upstream.status === 401)
      jar.set("offform_session", "", { ...cookieOptions, maxAge: 0 });
    return NextResponse.json(data, {
      status: upstream.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      {
        message:
          "The store is temporarily unavailable. Please try again shortly.",
      },
      { status: 503 },
    );
  }
}
export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE };
