"use client";

import { useActionState } from "react";
import { createLoginCode, type LoginCodeState } from "./actions";

/** Creates a new login code for a captain and shows it once. */
export default function LoginCodeButton({ id, phone }: { id: string; phone: string }) {
  const [state, formAction, pending] = useActionState<LoginCodeState, FormData>(createLoginCode, {});

  if (state.code) {
    return (
      <div className="mt-3 rounded-lg bg-yellow-50 p-3 text-sm ring-1 ring-yellow-200">
        <p>
          رمز الدخول الجديد: <strong dir="ltr" className="font-mono text-base tracking-widest select-all">{state.code}</strong>
        </p>
        <p className="mt-1 text-xs text-neutral-600">
          أعطه للكابتن ليدخل برقم <span dir="ltr">{phone}</span> وهذا الرمز. لن يظهر الرمز مرة أخرى.
        </p>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm("إنشاء رمز دخول جديد لهذا الكابتن؟ ستتوقف كلمة المرور القديمة عن العمل.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-60"
      >
        {pending ? "…" : "رمز دخول جديد"}
      </button>
      {state.error && <p role="alert" className="mt-1 text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
