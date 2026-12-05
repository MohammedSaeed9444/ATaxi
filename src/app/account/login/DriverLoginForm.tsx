"use client";

import { useActionState } from "react";
import { driverLogin, type DriverLoginState } from "../actions";

const input =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 outline-none focus:border-yellow-500 focus:ring-2 focus:ring-yellow-200";

export default function DriverLoginForm() {
  const [state, formAction, pending] = useActionState<DriverLoginState, FormData>(driverLogin, {});
  return (
    <form action={formAction} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
      <div>
        <label htmlFor="phone" className="mb-1 block text-sm font-medium">رقم الهاتف</label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          defaultValue={state.phone}
          placeholder="+964 770 123 4567"
          dir="ltr"
          style={{ textAlign: "right" }}
          className={input}
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">كلمة المرور</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-yellow-400 py-2.5 font-semibold text-black hover:bg-yellow-300 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "جارٍ الدخول…" : "دخول"}
      </button>
    </form>
  );
}
