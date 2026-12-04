import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAdmin } from "@/lib/session";
import { logout } from "../admin/actions";
import { listDrivers, type DriverStatus } from "@/lib/store";
import { VEHICLE_TYPE_LABELS } from "@/lib/validation";

export const metadata: Metadata = {
  title: "السائقون المسجّلون · تكسي A",
  robots: { index: false, follow: false },
};

const STATUS_STYLE: Record<DriverStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

const STATUS_LABEL: Record<DriverStatus, string> = {
  pending: "قيد المراجعة",
  approved: "مقبول",
  rejected: "مرفوض",
};

export default function DriversPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">السائقون المسجّلون</h1>
        <div className="flex items-center gap-2">
          <Link href="/register" className="rounded-lg bg-yellow-400 px-4 py-2 font-medium text-black hover:bg-yellow-300">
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
        <DriverList />
      </Suspense>
    </main>
  );
}

async function DriverList() {
  await connection(); // always read fresh data
  if (!(await isAdmin())) redirect("/admin/login?next=/drivers");
  const drivers = await listDrivers();

  return (
    <>
      <p className="mb-4 text-neutral-600">العدد الكلي: {drivers.length}</p>
      {drivers.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-neutral-500 ring-1 ring-black/5">
          لا يوجد سائقون مسجّلون حتى الآن.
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
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
