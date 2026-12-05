"use client";

import { useActionState, useEffect, useRef } from "react";

type SendState = { error?: string; sentAt?: number };

/** Message box + send button. `hidden` adds hidden fields (e.g. the captain's id for admins). */
export default function ChatComposer({
  action,
  hidden,
  placeholder,
  maxLength,
}: {
  action: (prev: SendState, fd: FormData) => Promise<SendState>;
  hidden?: Record<string, string>;
  placeholder: string;
  maxLength: number;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the box after a successful send.
  useEffect(() => {
    if (state.sentAt) formRef.current?.reset();
  }, [state.sentAt]);

  return (
    <form ref={formRef} action={formAction} className="space-y-2">
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="flex items-end gap-2">
        <label htmlFor="chat-body" className="sr-only">الرسالة</label>
        <textarea
          id="chat-body"
          name="body"
          rows={2}
          required
          maxLength={maxLength}
          placeholder={placeholder}
          dir="auto"
          onKeyDown={(e) => {
            // Ctrl/Cmd+Enter sends.
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit();
          }}
          className="min-h-11 flex-1 resize-y rounded-xl border border-neutral-300 bg-white px-3 py-2 outline-none focus:border-yellow-500 focus:ring-2 focus:ring-yellow-200"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-11 shrink-0 rounded-xl bg-neutral-900 px-5 font-semibold text-white hover:bg-neutral-700 disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "…" : "إرسال"}
        </button>
      </div>
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
