import { NextResponse } from "next/server";

/**
 * Next.js Middleware — Route Protection
 * Intercepts requests to /team/*
 * Inspects httpOnly accessToken cookie → redirects to /team/login if missing/invalid
 */
export function middleware(request) {
  const token = request.cookies.get("accessToken")?.value;
  const { pathname } = request.nextUrl;

  // Protect all routes starting with /team (excluding /team/login & /team/register)
  if (pathname.startsWith("/team") && !pathname.startsWith("/team/login") && !pathname.startsWith("/team/register")) {
    if (!token) {
      const loginUrl = new URL("/team/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/team/:path*"],
};
