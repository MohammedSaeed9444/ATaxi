import { getCurrentDriver } from "@/lib/session";
import { createRdIdentityToken, rdConfigured } from "@/lib/rd";

// RD's chat window asks for this when it starts: a short-lived token naming the
// signed-in captain. POST only, and same-site cookies, so other sites cannot get one.
export async function POST() {
  const noStore = { "Cache-Control": "no-store" };
  if (!rdConfigured()) return Response.json({ error: "support_chat_not_configured" }, { status: 503, headers: noStore });
  const driver = await getCurrentDriver();
  if (!driver) return Response.json({ error: "not_signed_in" }, { status: 401, headers: noStore });
  return Response.json({ token: createRdIdentityToken(driver) }, { headers: noStore });
}
