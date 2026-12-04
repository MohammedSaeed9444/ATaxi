"use server";

import { revalidatePath } from "next/cache";
import { createDriver, DuplicateError } from "@/lib/store";
import { parseDriverForm, type FieldErrors } from "@/lib/validation";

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
  const { data, errors } = parseDriverForm(formData);
  if (!data) {
    return { ok: false, errors, message: "يرجى تصحيح الحقول المحددة باللون الأحمر." };
  }

  try {
    const driver = await createDriver(data, formData.get("photo") as File);
    revalidatePath("/drivers");
    return { ok: true, driverId: driver.id };
  } catch (e) {
    if (e instanceof DuplicateError) {
      return { ok: false, errors: { [e.field]: e.message }, message: e.message };
    }
    console.error("registerDriver failed", e);
    return { ok: false, message: "حدث خطأ ما. يرجى المحاولة مرة أخرى." };
  }
}
