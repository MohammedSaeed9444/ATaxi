import type { Metadata } from "next";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = { title: "تسجيل سائق · تكسي A" };

export default function RegisterPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">انضم إلى سائقي تكسي A</h1>
      <p className="mt-1 mb-8 text-neutral-600">
        أدخل بياناتك الشخصية ومعلومات مركبتك. جميع الحقول مطلوبة.
      </p>
      <RegisterForm />
    </main>
  );
}
