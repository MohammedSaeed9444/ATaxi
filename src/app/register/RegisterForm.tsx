"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { VEHICLE_TYPE_LABELS, VEHICLE_TYPES, type FieldErrors } from "@/lib/validation";
import { registerDriver, type RegisterState } from "./actions";

const initial: RegisterState = { ok: false };
const currentYear = new Date().getFullYear();

// Phone cameras produce 3–10 MB photos; the server accepts at most ~4 MB per request.
// We shrink photos on the device before sending them.
const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const MAX_SIDE = 1280;

async function shrinkPhoto(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("encode failed");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

export default function RegisterForm() {
  const [state, setState] = useState<RegisterState>(initial);
  const [pending, startTransition] = useTransition();
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  // After a failed submit, bring the first problem into view (the user is usually at the bottom).
  useEffect(() => {
    if (state.ok || (!state.message && !state.errors)) return;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (first) {
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      first.focus({ preventScroll: true });
    }
  }, [state]);

  // Registered and signed in: go to the new account page.
  useEffect(() => {
    if (state.ok) router.replace("/account");
  }, [state.ok, router]);

  if (state.ok) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700">✓</div>
        <h2 className="text-xl font-semibold">تم إنشاء حسابك</h2>
        <p className="mt-2 text-neutral-600">جارٍ فتح حسابك…</p>
        <a href="/account" className="mt-6 inline-block rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white">
          الذهاب إلى حسابي
        </a>
      </div>
    );
  }

  const errors: FieldErrors = { ...state.errors, ...(photoError ? { photo: photoError } : {}) };
  const errorCount = Object.keys(errors).length;

  async function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPhotoError(null);
    setPhoto(null);
    setPreview(null);
    if (!file) return;
    if (file.size > MAX_ORIGINAL_BYTES) {
      setPhotoError("الصورة كبيرة جدًا. اختر صورة أخرى.");
      e.target.value = "";
      return;
    }
    setPreparingPhoto(true);
    try {
      const small = await shrinkPhoto(file);
      setPhoto(small);
      setPreview(URL.createObjectURL(small));
    } catch {
      // Couldn't decode it in the browser: send the original if it is small enough.
      if (file.size <= MAX_UPLOAD_BYTES && ["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setPhoto(file);
        setPreview(URL.createObjectURL(file));
      } else {
        setPhotoError("تعذّرت قراءة هذه الصورة. التقط صورة جديدة أو اختر صورة بصيغة JPEG أو PNG.");
        e.target.value = "";
      }
    } finally {
      setPreparingPhoto(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Submit manually so the form keeps its values if the server returns errors.
    e.preventDefault();
    if (photoError || preparingPhoto) return;
    const fd = new FormData(e.currentTarget);
    fd.delete("photo");
    if (photo) fd.set("photo", photo, photo.name);
    startTransition(async () => {
      try {
        setState(await registerDriver(state, fd));
      } catch {
        setState({
          ok: false,
          message: "تعذّر إرسال الطلب. تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.",
        });
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">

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
                accept="image/*"
                className="sr-only"
                onChange={onPhotoChange}
                aria-invalid={!!errors.photo}
              />
            </label>
            <p className="text-xs text-neutral-500">صورة واضحة للوجه من الأمام. يمكنك التقاطها بالكاميرا أو اختيارها من المعرض.</p>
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

      <Section title="كلمة المرور">
        <p className="-mt-2 mb-4 text-xs text-neutral-500">
          ستدخل بها إلى حسابك مع رقم هاتفك. ستة أحرف أو أرقام على الأقل.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="كلمة المرور" name="password" type="password" autoComplete="new-password" minLength={6} errors={errors} />
          <Field label="تأكيد كلمة المرور" name="passwordConfirm" type="password" autoComplete="new-password" errors={errors} />
        </div>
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

      {(state.message || errorCount > 0) && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          {state.message ?? "يرجى تصحيح الحقول المحددة باللون الأحمر."}
        </div>
      )}

      <button
        type="submit"
        disabled={pending || preparingPhoto}
        className="w-full rounded-xl bg-yellow-400 py-3 text-base font-semibold text-black shadow-sm hover:bg-yellow-300 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "جارٍ الإرسال…" : preparingPhoto ? "جارٍ تجهيز الصورة…" : "التسجيل كسائق"}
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
