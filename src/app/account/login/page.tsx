import type { Metadata } from "next";
import Link from "next/link";
import DriverLoginForm from "./DriverLoginForm";

export const metadata: Metadata = { title: "دخول الكابتن · تكسي A" };

export default function DriverLoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold">دخول الكابتن</h1>
      <p className="mt-1 mb-6 text-neutral-600">ادخل برقم هاتفك وكلمة المرور التي اخترتها عند التسجيل.</p>
      <DriverLoginForm />
      <p className="mt-6 text-center text-sm text-neutral-600">
        ليس لديك حساب؟{" "}
        <Link href="/register" className="font-semibold text-neutral-900 underline underline-offset-4">
          سجّل كابتن جديد
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-neutral-500">
        نسيت كلمة المرور؟ اطلب من إدارة تكسي A رمز دخول جديد.
      </p>
    </main>
  );
}
