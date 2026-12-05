import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentDriver } from "@/lib/session";
import { unreadForDriver, type DriverStatus } from "@/lib/store";
import { VEHICLE_TYPE_LABELS } from "@/lib/validation";
import { formatDate } from "@/components/format";
import { STATUS_LABEL, STATUS_STYLE } from "@/components/status";
import { driverLogout } from "./actions";

export const metadata: Metadata = { title: "حسابي · تكسي A", robots: { index: false, follow: false } };

const STATUS_CARD: Record<DriverStatus, { title: string; text: string; className: string }> = {
  pending: {
    title: "طلبك قيد المراجعة",
    text: "يراجع فريق تكسي A بياناتك الآن. ستظهر النتيجة هنا، ويمكنك مراسلة الدعم إن كان لديك سؤال.",
    className: "bg-amber-50 ring-amber-200 text-amber-900",
  },
  approved: {
    title: "تمت الموافقة على حسابك 🎉",
    text: "أهلًا بك كابتن في تكسي A. حسابك مفعّل.",
    className: "bg-green-50 ring-green-200 text-green-900",
  },
  rejected: {
    title: "لم تتم الموافقة على طلبك",
    text: "راسل فريق الدعم لمعرفة السبب وما يمكنك فعله.",
    className: "bg-red-50 ring-red-200 text-red-900",
  },
};

export default function AccountPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Suspense fallback={<p className="text-neutral-500">جارٍ تحميل حسابك…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  await connection();
  const d = await getCurrentDriver();
  if (!d) redirect("/account/login");
  const unread = await unreadForDriver(d.id);
  const card = STATUS_CARD[d.status];

  return (
    <div className="space-y-5">
      <section className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/photos/${d.photoFile}`}
          alt="صورتك"
          className="h-20 w-20 shrink-0 rounded-full object-cover ring-1 ring-neutral-200"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-neutral-500">مرحبًا كابتن</p>
          <h1 className="truncate text-xl font-bold">
            {d.firstName} {d.fatherName} {d.grandfatherName}
          </h1>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[d.status]}`}>
            {STATUS_LABEL[d.status]}
          </span>
        </div>
      </section>

      <section role="status" className={`rounded-2xl p-5 ring-1 ${card.className}`}>
        <h2 className="font-semibold">{card.title}</h2>
        <p className="mt-1 text-sm opacity-90">{card.text}</p>
      </section>

      <Link
        href="/account/support"
        className="flex items-center justify-between gap-3 rounded-2xl bg-neutral-900 p-5 text-white shadow-sm hover:bg-neutral-800"
      >
        <span className="flex items-center gap-3">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-yellow-400" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
          </svg>
          <span>
            <span className="block font-semibold">الدعم الفني</span>
            <span className="block text-sm text-neutral-300">راسل فريق تكسي A</span>
          </span>
        </span>
        {unread > 0 ? (
          <span className="rounded-full bg-yellow-400 px-2.5 py-0.5 text-sm font-bold text-black">
            {unread} جديدة
          </span>
        ) : (
          <span aria-hidden className="text-xl text-neutral-400">‹</span>
        )}
      </Link>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
        <h2 className="mb-3 text-sm font-semibold text-neutral-500">معلومات الحساب</h2>
        <dl className="divide-y divide-neutral-100 text-sm">
          <Row label="رقم الهاتف"><span dir="ltr">{d.phone}</span></Row>
          <Row label="المركبة">{d.vehicleMake} {d.vehicleModel} · {d.vehicleYear}</Row>
          <Row label="اللون">{d.vehicleColor}</Row>
          <Row label="النوع">{VEHICLE_TYPE_LABELS[d.vehicleType] ?? d.vehicleType}</Row>
          <Row label="رقم اللوحة">
            <span dir="auto" className="rounded border border-neutral-300 px-2 py-0.5 font-mono">{d.plateNumber}</span>
          </Row>
          <Row label="تاريخ التسجيل">{formatDate(d.createdAt)}</Row>
        </dl>
        <p className="mt-3 text-xs text-neutral-500">لتعديل أي معلومة، راسل الدعم الفني.</p>
      </section>

      <form action={driverLogout}>
        <button type="submit" className="w-full rounded-xl border border-neutral-300 py-2.5 font-medium text-neutral-700 hover:bg-neutral-100">
          تسجيل الخروج
        </button>
      </form>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="text-end font-medium">{children}</dd>
    </div>
  );
}
