import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { isAdmin } from "@/lib/session";
import { getDriver, listMessages, markMessagesRead, MAX_MESSAGE_LENGTH } from "@/lib/store";
import ChatThread from "@/components/ChatThread";
import ChatComposer from "@/components/ChatComposer";
import AutoRefresh from "@/components/AutoRefresh";
import { STATUS_LABEL, STATUS_STYLE } from "@/components/status";
import { sendAdminMessage } from "../../actions";

export const metadata: Metadata = { title: "محادثة كابتن · تكسي A", robots: { index: false, follow: false } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default function ConversationPage({ params }: PageProps<"/drivers/messages/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6">
      <Suspense fallback={<p className="text-neutral-500">جارٍ تحميل المحادثة…</p>}>
        <Conversation params={params} />
      </Suspense>
    </main>
  );
}

async function Conversation({ params }: { params: PageProps<"/drivers/messages/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  if (!(await isAdmin())) redirect(`/admin/login?next=/drivers/messages/${id}`);
  if (!UUID_RE.test(id)) notFound();
  const driver = await getDriver(id);
  if (!driver) notFound();
  await markMessagesRead(id, "admin");
  const messages = await listMessages(id);

  return (
    <>
      <AutoRefresh />
      <div className="mb-4 flex items-center gap-3">
        <Link href="/drivers/messages" className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100">
          › كل الرسائل
        </Link>
      </div>
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/photos/${driver.photoFile}`} alt="" className="h-12 w-12 rounded-full object-cover ring-1 ring-neutral-200" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold">
            {driver.firstName} {driver.fatherName} {driver.grandfatherName}
          </h1>
          <p className="text-sm text-neutral-600" dir="ltr" style={{ textAlign: "right" }}>{driver.phone}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[driver.status]}`}>
          {STATUS_LABEL[driver.status]}
        </span>
      </div>
      <div className="flex-1 rounded-2xl bg-neutral-100 p-4">
        <ChatThread messages={messages} me="admin" emptyText="لا توجد رسائل مع هذا الكابتن بعد." />
      </div>
      <div className="sticky bottom-0 -mx-4 mt-4 bg-neutral-50/95 px-4 py-3 backdrop-blur">
        <ChatComposer
          action={sendAdminMessage}
          hidden={{ driverId: driver.id }}
          placeholder="اكتب ردك للكابتن…"
          maxLength={MAX_MESSAGE_LENGTH}
        />
      </div>
    </>
  );
}
