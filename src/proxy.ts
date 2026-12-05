import { NextResponse, type NextRequest } from "next/server";
import { DRIVER_COOKIE, SESSION_COOKIE, verifyDriverToken, verifySessionToken } from "@/lib/auth";

// First line of defence for signed-in areas. The pages, actions and route handlers check
// the session again themselves, so this is not the only check.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isAdmin = () => verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  const isDriver = async () => (await verifyDriverToken(request.cookies.get(DRIVER_COOKIE)?.value)) !== null;

  // Captain area.
  if (pathname === "/account" || pathname.startsWith("/account/")) {
    if (pathname === "/account/login" || (await isDriver())) return NextResponse.next();
    const login = new URL("/account/login", request.url);
    return NextResponse.redirect(login);
  }

  // Photos: admins see all; a captain may see only their own (checked in the route).
  if (pathname.startsWith("/api/")) {
    if ((await isAdmin()) || (pathname.startsWith("/api/photos/") && (await isDriver()))) {
      return NextResponse.next();
    }
    return new NextResponse("Unauthorized", { status: 401 });
  }

  // Admin area.
  if (await isAdmin()) return NextResponse.next();
  const login = new URL("/admin/login", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/drivers/:path*", "/api/photos/:path*", "/account/:path*"],
};
