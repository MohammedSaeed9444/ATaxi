"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/session";
import { generateLoginCode, hashPassword } from "@/lib/password";
import {
  addMessage,
  DRIVER_STATUSES,
  getDriver,
  MAX_MESSAGE_LENGTH,
  setDriverPassword,
  setDriverStatus,
  type DriverStatus,
} from "@/lib/store";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Approve / reject / return-to-review a driver. Admin only. */
export async function updateDriverStatus(formData: FormData) {
  // Server Actions can be called directly, so check the session here too.
  // If the session ended (e.g. signed out in another tab), send the admin to the login page.
  if (!(await isAdmin())) redirect("/admin/login?next=/drivers");

  const id = formData.get("id");
  const status = formData.get("status");
  if (typeof id !== "string" || !UUID_RE.test(id)) throw new Error("Invalid driver id");
  if (typeof status !== "string" || !DRIVER_STATUSES.includes(status as DriverStatus)) {
    throw new Error("Invalid status");
  }

  await setDriverStatus(id, status as DriverStatus);
  revalidatePath("/drivers");
}

/** A reply from the admin team in a captain's support conversation. */
export async function sendAdminMessage(
  _prev: { error?: string; sentAt?: number },
  formData: FormData,
): Promise<{ error?: string; sentAt?: number }> {
  if (!(await isAdmin())) redirect("/admin/login?next=/drivers/messages");
  const id = formData.get("driverId");
  if (typeof id !== "string" || !UUID_RE.test(id)) return { error: "سائق غير معروف." };
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "اكتب الرد أولًا." };
  if (body.length > MAX_MESSAGE_LENGTH) return { error: `الرسالة أطول من ${MAX_MESSAGE_LENGTH} حرف.` };
  if (!(await getDriver(id))) return { error: "هذا السائق لم يعد موجودًا." };
  await addMessage(id, "admin", body);
  revalidatePath(`/drivers/messages/${id}`);
  return { sentAt: Date.now() };
}

export type LoginCodeState = { code?: string; error?: string };

/**
 * Gives a captain a new 8-digit password (for captains who registered before passwords
 * existed, or who forgot theirs). Shown once to the admin; signs the captain out elsewhere.
 */
export async function createLoginCode(_prev: LoginCodeState, formData: FormData): Promise<LoginCodeState> {
  if (!(await isAdmin())) redirect("/admin/login?next=/drivers");
  const id = formData.get("id");
  if (typeof id !== "string" || !UUID_RE.test(id)) return { error: "سائق غير معروف." };
  const code = generateLoginCode();
  if (!(await setDriverPassword(id, await hashPassword(code)))) return { error: "هذا السائق لم يعد موجودًا." };
  return { code };
}
