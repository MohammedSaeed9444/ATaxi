import type { Message, MessageSender } from "@/lib/store";
import { formatDateTime } from "./format";

/** A conversation, drawn from the point of view of `me` (their messages on the start side). */
export default function ChatThread({
  messages,
  me,
  emptyText,
}: {
  messages: Message[];
  me: MessageSender;
  emptyText: string;
}) {
  if (messages.length === 0) {
    return <p className="py-10 text-center text-sm text-neutral-500">{emptyText}</p>;
  }
  return (
    <ol className="space-y-3" aria-label="الرسائل">
      {messages.map((m) => {
        const mine = m.sender === me;
        return (
          <li key={m.id} className={`flex ${mine ? "justify-start" : "justify-end"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 shadow-sm ${
                mine ? "rounded-ss-sm bg-yellow-300 text-black" : "rounded-se-sm bg-white text-neutral-900 ring-1 ring-black/5"
              }`}
            >
              {!mine && (
                <p className="mb-0.5 text-xs font-semibold text-neutral-500">
                  {m.sender === "admin" ? "فريق الدعم" : "الكابتن"}
                </p>
              )}
              <p dir="auto" className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-1 text-[11px] ${mine ? "text-black/60" : "text-neutral-400"}`}>
                {formatDateTime(m.createdAt)}
                {mine && m.readAt && " · تمت القراءة"}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
