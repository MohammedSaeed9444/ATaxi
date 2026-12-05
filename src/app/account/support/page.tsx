import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentDriver } from "@/lib/session";
import { listMessages, markMessagesRead, MAX_MESSAGE_LENGTH } from "@/lib/store";
import ChatThread from "@/components/ChatThread";
import ChatComposer from "@/components/ChatComposer";
import AutoRefresh from "@/components/AutoRefresh";
import { sendSupportMessage } from "../actions";
import RdSupportChat from "@/components/RdSupportChat";
import { RD_URL, rdConfigured, rdWidgetKey } from "@/lib/rd";

export const metadata: Metadata = { title: "الدعم الفني · تكسي A", robots: { index: false, follow: false } };

export default function SupportPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">الدعم الفني</h1>
          <p className="text-sm text-neutral-600">اكتب سؤالك أو مشكلتك وسيرد عليك فريق تكسي A هنا.</p>
        </div>
        <Link href="/account" className="shrink-0 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100">
          حسابي
        </Link>
      </div>
      <Suspense fallback={<p className="text-neutral-500">جارٍ تحميل الرسائل…</p>}>
        <Conversation />
      </Suspense>
    </main>
  );
}

async function Conversation() {
  await connection();
  const driver = await getCurrentDriver();
  if (!driver) redirect("/account/login");
  await markMessagesRead(driver.id, "driver");
  const messages = await listMessages(driver.id);

  // Support now runs on RD. Earlier messages stay readable below the new chat.
  if (rdConfigured()) {
    return (
      <>
        <RdSupportChat rdUrl={RD_URL} widgetKey={rdWidgetKey()!} />
        {messages.length > 0 && (
          <details className="mt-4 rounded-2xl border border-neutral-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium">الرسائل السابقة ({messages.length})</summary>
            <div className="mt-3">
              <ChatThread messages={messages} me="driver" emptyText="" />
            </div>
          </details>
        )}
      </>
    );
  }

  return (
    <>
      <AutoRefresh />
      <div className="flex-1 rounded-2xl bg-neutral-100 p-4">
        <ChatThread messages={messages} me="driver" emptyText="لا توجد رسائل بعد. ابدأ المحادثة بكتابة رسالتك." />
      </div>
      <div className="sticky bottom-0 -mx-4 mt-4 bg-neutral-50/95 px-4 py-3 backdrop-blur">
        <ChatComposer action={sendSupportMessage} placeholder="اكتب رسالتك…" maxLength={MAX_MESSAGE_LENGTH} />
      </div>
    </>
  );
}
