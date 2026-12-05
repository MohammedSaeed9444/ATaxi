"use client";

import { useFormStatus } from "react-dom";
import type { DriverStatus } from "@/lib/store";
import { updateDriverStatus } from "./actions";

const BUTTONS: Record<DriverStatus, { label: string; className: string }> = {
  approved: { label: "قبول", className: "bg-green-600 text-white hover:bg-green-700" },
  rejected: { label: "رفض", className: "bg-red-600 text-white hover:bg-red-700" },
  pending: { label: "إعادة للمراجعة", className: "border border-neutral-300 text-neutral-700 hover:bg-neutral-100" },
};

function Submit({ status }: { status: DriverStatus }) {
  const { pending } = useFormStatus();
  const b = BUTTONS[status];
  return (
    <button
      type="submit"
      name="status"
      value={status}
      disabled={pending}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold disabled:cursor-wait disabled:opacity-60 ${b.className}`}
    >
      {pending ? "…" : b.label}
    </button>
  );
}

/** The review buttons for one driver, depending on their current status. */
export default function StatusButtons({ id, status }: { id: string; status: DriverStatus }) {
  const actions: DriverStatus[] =
    status === "pending" ? ["approved", "rejected"] : status === "approved" ? ["rejected", "pending"] : ["approved", "pending"];
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {actions.map((s) => (
        <form key={s} action={updateDriverStatus}>
          <input type="hidden" name="id" value={id} />
          <Submit status={s} />
        </form>
      ))}
    </div>
  );
}
