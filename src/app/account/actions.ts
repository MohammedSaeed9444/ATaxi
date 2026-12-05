"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { DRIVER_COOKIE } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { getCurrentDriver, startDriverSession } from "@/lib/session";
import { addMessage, findLoginByPhone, MAX_MESSAGE_LENGTH } from "@/lib/store";
import { normalizePhone } from "@/lib/validation";

export type DriverLoginState = { error?: string; phone?: string };

export async function driverLogin(_prev: DriverLoginState, formData: FormData): Promise<DriverLoginState> {
  const phoneRaw = formData.get("phone");
  const password = formData.get("password");
  const phone = typeof phoneRaw === "string" ? normalizePhone(phoneRaw.trim()) : "";
  if (!phone || typeof password !== "string" || !password) {
    return { error: "أدخل رقم الهاتف وكلمة المرور.", phone };
  }

  const login = await findLoginByPhone(phone);
  if (login && !login.passwordHash) {
    return {
      error: "لم يتم تعيين كلمة مرور لحسابك بعد. تواصل مع إدارة تكسي A لتحصل على رمز دخول.",
      phone,
    };
  }
  if (!login || !(await verifyPassword(password, login.passwordHash))) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    return { error: "رقم الهاتف أو كلمة المرور غير صحيحة.", phone };
  }

  await startDriverSession(login.id);
  redirect("/account");
}

export async function driverLogout() {
  (await cookies()).delete(DRIVER_COOKIE);
  redirect("/account/login");
}

export type SendState = { error?: string; sentAt?: number };

export async function sendSupportMessage(_prev: SendState, formData: FormData): Promise<SendState> {
  const driver = await getCurrentDriver();
  if (!driver) redirect("/account/login");
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "اكتب رسالتك أولًا." };
  if (body.length > MAX_MESSAGE_LENGTH) return { error: `الرسالة أطول من ${MAX_MESSAGE_LENGTH} حرف.` };
  await addMessage(driver.id, "driver", body);
  revalidatePath("/account/support");
  return { sentAt: Date.now() };
}
