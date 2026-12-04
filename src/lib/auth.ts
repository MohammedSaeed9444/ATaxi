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
