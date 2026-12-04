import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "دخول المشرف · تكسي A",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold">دخول المشرف</h1>
      <p className="mt-1 mb-6 text-neutral-600">هذه الصفحة مخصصة لإدارة تكسي A.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
