"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { MAX_PHOTO_BYTES, VEHICLE_TYPE_LABELS, VEHICLE_TYPES, type FieldErrors } from "@/lib/validation";
import { registerDriver, type RegisterState } from "./actions";

const initial: RegisterState = { ok: false };
const currentYear = new Date().getFullYear();

export default function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerDriver, initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  if (state.ok) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700">✓</div>
        <h2 className="text-xl font-semibold">تم إرسال طلب التسجيل</h2>
        <p className="mt-2 text-neutral-600">
          طلبك قيد المراجعة. سنتواصل معك على رقم الهاتف الذي أدخلته.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-50"
          >
            تسجيل سائق آخر
          </button>
          <Link href="/drivers" className="rounded-lg bg-yellow-400 px-4 py-2 font-medium text-black hover:bg-yellow-300">
            عرض السائقين
          </Link>
        </div>
      </div>
    );
  }

  const errors: FieldErrors = { ...state.errors, ...(photoError ? { photo: photoError } : {}) };

  function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPhotoError(null);
    if (!file) return setPreview(null);
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("يجب ألا يتجاوز حجم الصورة 5 ميغابايت");
      e.target.value = "";
      return setPreview(null);
    }
    setPreview(URL.createObjectURL(file));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Submit manually so the form keeps its values if the server returns errors.
    e.preventDefault();
    if (photoError) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
      {state.message && !state.ok && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          {state.message}
        </div>
      )}

      <Section title="صورة السائق">
        <div className="flex items-center gap-5">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-100 ring-1 ring-neutral-200">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="صورة السائق المختارة" className="h-full w-full object-cover" />
            ) : (
              <svg viewBox="0 0 24 24" className="h-12 w-12 text-neutral-400" fill="currentColor" aria-hidden>
                <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" />
              </svg>
            )}
          </div>
          <div className="space-y-1">
            <label className="inline-block cursor-pointer rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700">
              {preview ? "تغيير الصورة" : "رفع صورة"}
              <input
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="user"
                className="sr-only"
                onChange={onPhotoChange}
                aria-invalid={!!errors.photo}
              />
            </label>
            <p className="text-xs text-neutral-500">صورة واضحة للوجه من الأمام. بصيغة JPEG أو PNG أو WebP، بحد أقصى 5 ميغابايت.</p>
            <FieldError msg={errors.photo} />
          </div>
        </div>
      </Section>

      <Section title="الاسم الثلاثي">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="الاسم الأول" name="firstName" errors={errors} autoComplete="given-name" />
          <Field label="اسم الأب" name="fatherName" errors={errors} />
          <Field label="اسم الجد" name="grandfatherName" errors={errors} />
        </div>
      </Section>

      <Section title="معلومات التواصل">
        <Field
          label="رقم الهاتف"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+964 770 123 4567"
          dir="ltr"
          style={{ textAlign: "right" }}
          errors={errors}
        />
      </Section>

      <Section title="معلومات المركبة">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الشركة المصنّعة" name="vehicleMake" placeholder="تويوتا" errors={errors} />
          <Field label="الطراز" name="vehicleModel" placeholder="كورولا" errors={errors} />
          <Field
            label="سنة الصنع"
            name="vehicleYear"
            type="number"
            inputMode="numeric"
            min={1990}
            max={currentYear + 1}
            placeholder={String(currentYear - 3)}
            errors={errors}
          />
          <Field label="اللون" name="vehicleColor" placeholder="أبيض" errors={errors} />
          <Field label="رقم اللوحة" name="plateNumber" placeholder="12345 ب" dir="auto" errors={errors} />
          <div>
            <label htmlFor="vehicleType" className="mb-1 block text-sm font-medium">نوع المركبة</label>
            <select
              id="vehicleType"
              name="vehicleType"
              defaultValue=""
              aria-invalid={!!errors.vehicleType}
              className={inputClass(!!errors.vehicleType)}
            >
              <option value="" disabled>اختر…</option>
              {VEHICLE_TYPES.map((t) => (
                <option key={t} value={t}>{VEHICLE_TYPE_LABELS[t]}</option>
              ))}
            </select>
            <FieldError msg={errors.vehicleType} />
          </div>
        </div>
      </Section>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-yellow-400 py-3 text-base font-semibold text-black shadow-sm hover:bg-yellow-300 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "جارٍ الإرسال…" : "التسجيل كسائق"}
      </button>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <legend className="sr-only">{title}</legend>
      <h2 className="mb-4 text-sm font-semibold text-neutral-500">{title}</h2>
      {children}
    </fieldset>
  );
}

function inputClass(invalid: boolean) {
  return `w-full rounded-lg border bg-white px-3 py-2 outline-none focus:ring-2 ${
    invalid ? "border-red-400 focus:ring-red-200" : "border-neutral-300 focus:border-yellow-500 focus:ring-yellow-200"
  }`;
}

function Field({
  label,
  name,
  errors,
  ...rest
}: { label: string; name: keyof FieldErrors; errors: FieldErrors } & React.InputHTMLAttributes<HTMLInputElement>) {
  const err = errors[name];
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">{label}</label>
      <input id={name} name={name} aria-invalid={!!err} className={inputClass(!!err)} {...rest} />
      <FieldError msg={err} />
    </div>
  );
}

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1 text-sm text-red-600">{msg}</p> : null;
}
