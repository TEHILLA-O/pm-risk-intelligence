import { NextResponse, type NextRequest } from "next/server";

const MAX_BODY_BYTES = 64 * 1024;

export function middleware(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") return NextResponse.next();
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) {
    return NextResponse.json({ error: "File uploads are not accepted." }, { status: 415 });
  }
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "That request is too large." }, { status: 413 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*"] };
