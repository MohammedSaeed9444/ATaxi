"use server";

import { revalidatePath } from "next/cache";
import { createDriver, DuplicateError } from "@/lib/store";
import { hashPassword } from "@/lib/password";
import { parseDriverForm, parsePassword, type FieldErrors } from "@/lib/validation";
import { startDriverSession } from "@/lib/session";

export type RegisterState = {
  ok: boolean;
  message?: string;
  errors?: FieldErrors;
  driverId?: string;
};

export async function registerDriver(
  _prev: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const { data, errors: driverErrors } = parseDriverForm(formData);
  const { password, errors: passwordErrors } = parsePassword(formData);
  const errors = { ...driverErrors, ...passwordErrors };
  if (!data || !password) {
    return { ok: false, errors, message: "يرجى تصحيح الحقول المحددة باللون الأحمر." };
  }

  try {
    const driver = await createDriver(data, formData.get("photo") as File, await hashPassword(password));
    revalidatePath("/drivers");
    // Sign the new captain in so they land on their account page.
    await startDriverSession(driver.id);
    return { ok: true, driverId: driver.id };
  } catch (e) {
    if (e instanceof DuplicateError) {
      return { ok: false, errors: { [e.field]: e.message }, message: e.message };
    }
    console.error("registerDriver failed", e);
    return { ok: false, message: "حدث خطأ ما. يرجى المحاولة مرة أخرى." };
  }
}
