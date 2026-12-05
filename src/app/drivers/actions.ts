"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/session";
import { DRIVER_STATUSES, setDriverStatus, type DriverStatus } from "@/lib/store";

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
