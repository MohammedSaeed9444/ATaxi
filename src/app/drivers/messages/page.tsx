import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAdmin } from "@/lib/session";
import { listConversations } from "@/lib/store";
import { formatDateTime } from "@/components/format";
import AutoRefresh from "@/components/AutoRefresh";
import { RD_URL, rdConfigured } from "@/lib/rd";

export const metadata: Metadata = { title: "رسائل الكباتن · تكسي A", robots: { index: false, follow: false } };

export default function MessagesPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">رسائل الكباتن</h1>
        <Link href="/drivers" className="rounded-lg border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-100">
          السائقون
        </Link>
      </div>
      <Suspense fallback={<p className="text-neutral-500">جارٍ تحميل الرسائل…</p>}>
        <Inbox />
      </Suspense>
    </main>
  );
}

async function Inbox() {
  await connection();
  if (!(await isAdmin())) redirect("/admin/login?next=/drivers/messages");
  const conversations = await listConversations();
  const notice = rdConfigured() ? (
    <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
      رسائل الكباتن الجديدة تصل الآن إلى صندوق الدعم في RD:{" "}
      <a className="font-medium underline" href={`${RD_URL}/inbox`} target="_blank" rel="noreferrer">فتح صندوق RD</a>.
      هذه الصفحة تعرض الرسائل السابقة فقط.
    </p>
  ) : null;

  if (conversations.length === 0) {
    return (
      <>
        {notice}
        <div className="rounded-2xl bg-white p-10 text-center text-neutral-500 ring-1 ring-black/5">
          لم يراسل أي كابتن الدعم بعد.
          <AutoRefresh seconds={20} />
        </div>
      </>
    );
  }

  return (
    <>
    {notice}
    <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <AutoRefresh seconds={20} />
      {conversations.map((c) => (
        <li key={c.driver.id}>
          <Link href={`/drivers/messages/${c.driver.id}`} className="flex items-center gap-3 p-4 hover:bg-neutral-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/photos/${c.driver.photoFile}`}
              alt=""
              className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-neutral-200"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className={`truncate ${c.unread ? "font-bold" : "font-semibold"}`}>
                  {c.driver.firstName} {c.driver.fatherName} {c.driver.grandfatherName}
                </p>
                <span className="shrink-0 text-xs text-neutral-400">{formatDateTime(c.lastAt)}</span>
              </div>
              <p className={`truncate text-sm ${c.unread ? "text-neutral-900" : "text-neutral-500"}`} dir="auto">
                {c.lastSender === "admin" && "أنت: "}
                {c.lastBody}
              </p>
            </div>
            {c.unread > 0 && (
              <span className="shrink-0 rounded-full bg-yellow-400 px-2 py-0.5 text-xs font-bold text-black">{c.unread}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
    </>
  );
}
