import { NextResponse, type NextRequest } from "next/server";

/**
 * Lets a page run only the scripts Next.js itself put there, so that text from
 * a player could never run as code even if a page forgot to escape it. Next.js
 * reads the nonce from the request header and adds it to its own scripts.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""; // React's error details
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "style-src 'self' 'unsafe-inline'", // the rings are placed with style attributes
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // The practice sites in /lab send a stricter policy of their own.
  matcher: "/((?!_next/static|lab/).*)",
};
