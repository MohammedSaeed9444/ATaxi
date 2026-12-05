import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import type { Driver } from "./store";

/**
 * RD support platform: captains chat with the support team through RD's chat window.
 * This server proves to RD who the captain is with a short-lived token signed by the
 * app's signing key, so agents see the captain's real name and phone number.
 *
 * RD_WIDGET_KEY    the app's widget key (public; it is also sent to the browser)
 * RD_SIGNING_KID   the signing key's ID (kid_…)
 * RD_SIGNING_SECRET the signing secret (sk_live_…); server only, never in the browser
 */
export const RD_URL = "https://support-platform-hpmm.onrender.com";

const TOKEN_LIFETIME_S = 300; // RD accepts at most 10 minutes

export function rdWidgetKey(): string | null {
  return process.env.RD_WIDGET_KEY || null;
}

/** True when all three settings are present; until then the old support chat is used. */
export function rdConfigured(): boolean {
  return !!(process.env.RD_WIDGET_KEY && process.env.RD_SIGNING_KID && process.env.RD_SIGNING_SECRET);
}

const b64url = (data: string | Buffer) => Buffer.from(data).toString("base64url");

export function createRdIdentityToken(driver: Driver): string {
  const widgetKey = process.env.RD_WIDGET_KEY;
  const kid = process.env.RD_SIGNING_KID;
  const secret = process.env.RD_SIGNING_SECRET;
  if (!widgetKey || !kid || !secret) throw new Error("RD is not configured");

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT", kid };
  const payload = {
    sub: driver.id,
    aud: widgetKey,
    iat: now,
    exp: now + TOKEN_LIFETIME_S,
    jti: randomUUID(),
    name: [driver.firstName, driver.fatherName, driver.grandfatherName].filter(Boolean).join(" "),
    // Shown to agents as contact properties.
    attrs: {
      phone: driver.phone,
      plateNumber: driver.plateNumber,
      vehicle: `${driver.vehicleMake} ${driver.vehicleModel} ${driver.vehicleYear}`,
      vehicleColor: driver.vehicleColor,
      registrationStatus: driver.status,
    },
  };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const signature = createHmac("sha256", secret).update(unsigned).digest("base64url");
  return `${unsigned}.${signature}`;
}
