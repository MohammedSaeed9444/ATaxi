import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAdmin } from "@/lib/session";
import { logout } from "../admin/actions";
import { DRIVER_STATUSES, listDrivers, unreadForAdmin, type DriverStatus } from "@/lib/store";
import StatusButtons from "./StatusButtons";
import LoginCodeButton from "./LoginCodeButton";
import { STATUS_LABEL, STATUS_STYLE } from "@/components/status";
import { VEHICLE_TYPE_LABELS } from "@/lib/validation";

export const metadata: Metadata = {
  title: "السائقون المسجّلون · تكسي A",
  robots: { index: false, follow: false },
};

const TAB_LABEL: Record<DriverStatus, string> = {
  pending: "بانتظار الموافقة",
  approved: "المقبولون",
  rejected: "المرفوضون",
};

function parseTab(v: string | string[] | undefined): DriverStatus | "all" {
  return typeof v === "string" && DRIVER_STATUSES.includes(v as DriverStatus) ? (v as DriverStatus) : v === "all" ? "all" : "pending";
}

export default function DriversPage({ searchParams }: PageProps<"/drivers">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">السائقون المسجّلون</h1>
        <div className="flex items-center gap-2">
          <Suspense
            fallback={
              <Link href="/drivers/messages" className="rounded-lg border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-100">
                الرسائل
              </Link>
            }
          >
            <MessagesLink />
          </Suspense>
          <Link href="/register?new=1" className="rounded-lg bg-yellow-400 px-4 py-2 font-medium text-black hover:bg-yellow-300">
            + سائق جديد
          </Link>
          <form action={logout}>
            <button type="submit" className="rounded-lg border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-100">
              خروج
            </button>
          </form>
        </div>
      </div>
      <Suspense fallback={<p className="text-neutral-500">جارٍ تحميل السائقين…</p>}>
        <DriverList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function MessagesLink() {
  await connection();
  const unread = (await isAdmin()) ? await unreadForAdmin() : 0;
  return (
    <Link
      href="/drivers/messages"
      className="flex items-center gap-1.5 rounded-lg border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-100"
    >
      الرسائل
      {unread > 0 && <span className="rounded-full bg-yellow-400 px-1.5 text-xs font-bold text-black">{unread}</span>}
    </Link>
  );
}

async function DriverList({ searchParams }: { searchParams: PageProps<"/drivers">["searchParams"] }) {
  await connection(); // always read fresh data
  if (!(await isAdmin())) redirect("/admin/login?next=/drivers");
  const tab = parseTab((await searchParams).status);
  const all = await listDrivers();
  const count = (s: DriverStatus) => all.filter((d) => d.status === s).length;
  const drivers = tab === "all" ? all : all.filter((d) => d.status === tab);
  const tabs: { key: DriverStatus | "all"; label: string; n: number }[] = [
    ...DRIVER_STATUSES.map((s) => ({ key: s, label: TAB_LABEL[s], n: count(s) })),
    { key: "all", label: "الكل", n: all.length },
  ];

  return (
    <>
      <nav className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="تصفية حسب الحالة">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/drivers?status=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
              tab === t.key ? "bg-neutral-900 text-white" : "bg-white text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-100"
            }`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 text-xs ${tab === t.key ? "bg-white/20" : "bg-neutral-100"}`}>{t.n}</span>
          </Link>
        ))}
      </nav>
      {drivers.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-neutral-500 ring-1 ring-black/5">
          {tab === "pending" ? "لا توجد طلبات بانتظار الموافقة." : "لا يوجد سائقون في هذه القائمة."}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {drivers.map((d) => (
            <li key={d.id} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/photos/${d.photoFile}`}
                alt={`صورة ${d.firstName}`}
                className="h-20 w-20 shrink-0 rounded-full object-cover ring-1 ring-neutral-200"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-semibold">
                    {d.firstName} {d.fatherName} {d.grandfatherName}
                  </p>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[d.status]}`}>
                    {STATUS_LABEL[d.status]}
                  </span>
                </div>
                <p className="text-sm text-neutral-600" dir="ltr" style={{ textAlign: "right" }}>{d.phone}</p>
                <p className="mt-2 text-sm">
                  {d.vehicleYear} {d.vehicleMake} {d.vehicleModel} · {d.vehicleColor} · {VEHICLE_TYPE_LABELS[d.vehicleType] ?? d.vehicleType}
                </p>
                <p dir="auto" className="mt-1 inline-block rounded border border-neutral-300 px-2 py-0.5 font-mono text-sm">
                  {d.plateNumber}
                </p>
                <StatusButtons id={d.id} status={d.status} />
                <div className="mt-2 flex flex-wrap items-start gap-2">
                  <Link
                    href={`/drivers/messages/${d.id}`}
                    className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                  >
                    مراسلة
                  </Link>
                  <LoginCodeButton id={d.id} phone={d.phone} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
