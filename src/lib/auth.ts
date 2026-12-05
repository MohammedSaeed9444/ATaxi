/**
 * Single-admin authentication.
 *
 * The admin password lives in the ADMIN_PASSWORD environment variable. After a correct
 * password, the browser gets an httpOnly cookie holding "<expiry>.<signature>", signed with
 * a key derived from ADMIN_PASSWORD. Changing the password therefore signs everyone out.
 *
 * Uses Web Crypto only, so it runs in proxy.ts as well as in pages and route handlers.
 */

export const SESSION_COOKIE = "ataxi_admin";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days, in seconds

const enc = new TextEncoder();

function b64url(buf: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function signingKey(password: string) {
  const material = await crypto.subtle.digest("SHA-256", enc.encode(`ataxi-admin-session:${password}`));
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function sign(payload: string, password: string) {
  return b64url(await crypto.subtle.sign("HMAC", await signingKey(password), enc.encode(payload)));
}

/** Constant-time string comparison. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function adminPassword(): string | null {
  const p = process.env.ADMIN_PASSWORD;
  return p && p.length >= 8 ? p : null;
}

export function isAuthConfigured(): boolean {
  return adminPassword() !== null;
}

/** Compare a submitted password with ADMIN_PASSWORD without leaking timing. */
export async function checkPassword(submitted: string): Promise<boolean> {
  const real = adminPassword();
  if (!real) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(submitted)),
    crypto.subtle.digest("SHA-256", enc.encode(real)),
  ]);
  return safeEqual(b64url(a), b64url(b));
}

export async function createSessionToken(): Promise<string> {
  const real = adminPassword();
  if (!real) throw new Error("ADMIN_PASSWORD is not set");
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  return `${exp}.${await sign(String(exp), real)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  const real = adminPassword();
  if (!real || !token) return false;
  const dot = token.indexOf(".");
  if (dot < 1) return false;
  const exp = token.slice(0, dot);
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(token.slice(dot + 1), await sign(exp, real));
}

/** Only allow redirects back to a path on this site. */
export function safeNextPath(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
    ? next
    : "/drivers";
}

/* ------------------------------------------------------------------ */
/* Captain (driver) sessions                                           */
/* ------------------------------------------------------------------ */

/**
 * A captain's browser holds "<driverId>.<issuedAt>.<expiry>.<signature>". The key is derived
 * from ADMIN_PASSWORD with a different label from the admin key, so one token can never be
 * used as the other. Pages also compare issuedAt with the time the captain's password was last
 * set, so a password reset signs the captain out of other devices.
 */
export const DRIVER_COOKIE = "ataxi_driver";
export const DRIVER_SESSION_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

async function driverKey(password: string) {
  const material = await crypto.subtle.digest("SHA-256", enc.encode(`ataxi-driver-session:${password}`));
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function signDriver(payload: string, password: string) {
  return b64url(await crypto.subtle.sign("HMAC", await driverKey(password), enc.encode(payload)));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function createDriverToken(driverId: string): Promise<string> {
  const real = adminPassword();
  if (!real) throw new Error("ADMIN_PASSWORD is not set");
  const iat = Math.floor(Date.now() / 1000);
  const payload = `${driverId}.${iat}.${iat + DRIVER_SESSION_MAX_AGE}`;
  return `${payload}.${await signDriver(payload, real)}`;
}

/** Returns the captain's id and the token's issue time (seconds), or null. */
export async function verifyDriverToken(
  token: string | undefined,
): Promise<{ driverId: string; issuedAt: number } | null> {
  const real = adminPassword();
  if (!real || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [driverId, iat, exp, sig] = parts;
  if (!UUID_RE.test(driverId) || !/^\d+$/.test(iat) || !/^\d+$/.test(exp)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  if (!safeEqual(sig, await signDriver(`${driverId}.${iat}.${exp}`, real))) return null;
  return { driverId, issuedAt: Number(iat) };
}
