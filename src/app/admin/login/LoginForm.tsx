"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { login, type LoginState } from "../actions";

export default function LoginForm() {
  const next = useSearchParams().get("next") ?? "/drivers";
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={formAction} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">كلمة المرور</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={!!state.error}
          className={`w-full rounded-lg border bg-white px-3 py-2 outline-none focus:ring-2 ${
            state.error ? "border-red-400 focus:ring-red-200" : "border-neutral-300 focus:border-yellow-500 focus:ring-yellow-200"
          }`}
        />
        {state.error && <p role="alert" className="mt-1 text-sm text-red-600">{state.error}</p>}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-neutral-900 py-2.5 font-semibold text-white hover:bg-neutral-700 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "جارٍ التحقق…" : "دخول"}
      </button>
    </form>
  );
}
