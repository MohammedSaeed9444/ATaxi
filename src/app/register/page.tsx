import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentDriver } from "@/lib/session";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = { title: "تسجيل سائق · تكسي A" };

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <Suspense>
        <SendSignedInCaptainHome searchParams={searchParams} />
      </Suspense>
      <h1 className="text-2xl font-bold">انضم إلى سائقي تكسي A</h1>
      <p className="mt-1 text-neutral-600">أدخل بياناتك الشخصية ومعلومات مركبتك. جميع الحقول مطلوبة.</p>
      <p className="mt-2 mb-8 text-sm text-neutral-600">
        لديك حساب؟{" "}
        <Link href="/account/login" className="font-semibold text-neutral-900 underline underline-offset-4">
          ادخل إلى حسابك
        </Link>
      </p>
      <RegisterForm />
    </main>
  );
}

/** The Android app opens on /register; a captain who already signed in goes to their account. */
async function SendSignedInCaptainHome({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  if ((await searchParams).new === "1") return null;
  if (await getCurrentDriver()) redirect("/account");
  return null;
}
