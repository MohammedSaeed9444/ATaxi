import "server-only";
import { cookies } from "next/headers";
import {
  createDriverToken,
  DRIVER_COOKIE,
  DRIVER_SESSION_MAX_AGE,
  SESSION_COOKIE,
  verifyDriverToken,
  verifySessionToken,
} from "./auth";
import { getDriverForSession, type Driver } from "./store";

/** True when the current request carries a valid admin session cookie. */
export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

/** The signed-in captain, or null. Sessions issued before the last password change don't count. */
export async function getCurrentDriver(): Promise<Driver | null> {
  const store = await cookies();
  const session = await verifyDriverToken(store.get(DRIVER_COOKIE)?.value);
  if (!session) return null;
  const found = await getDriverForSession(session.driverId);
  if (!found) return null;
  if (found.passwordSetAt !== null && Math.floor(found.passwordSetAt / 1000) > session.issuedAt) return null;
  return found.driver;
}

/**
 * Puts the captain's session cookie on the response. Server-only on purpose: it must never be
 * exported from a "use server" file, where the browser could call it with any id.
 */
export async function startDriverSession(driverId: string) {
  (await cookies()).set(DRIVER_COOKIE, await createDriverToken(driverId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DRIVER_SESSION_MAX_AGE,
  });
}
