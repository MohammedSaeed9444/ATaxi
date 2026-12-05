export const VEHICLE_TYPES = ["Sedan", "Hatchback", "SUV", "Van", "Minibus"] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

/** Arabic display labels; the English keys are what gets stored. */
export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  Sedan: "سيدان",
  Hatchback: "هاتشباك",
  SUV: "دفع رباعي",
  Van: "فان",
  Minibus: "ميني باص",
};

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type DriverInput = {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  phone: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
  vehicleColor: string;
  plateNumber: string;
  vehicleType: VehicleType;
};

export type FieldErrors = Partial<Record<keyof DriverInput | "photo" | "password" | "passwordConfirm", string>>;

export const MIN_PASSWORD_LENGTH = 6;

/** The password a captain chooses at registration (checked separately from the driver data). */
export function parsePassword(fd: FormData): { password?: string; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const password = fd.get("password");
  const confirm = fd.get("passwordConfirm");
  if (typeof password !== "string" || password.length === 0) errors.password = "كلمة المرور مطلوبة";
  else if (password.length < MIN_PASSWORD_LENGTH)
    errors.password = `كلمة المرور يجب أن تكون ${MIN_PASSWORD_LENGTH} أحرف أو أرقام على الأقل`;
  else if (password.length > 64) errors.password = "كلمة المرور طويلة جدًا";
  else if (confirm !== password) errors.passwordConfirm = "كلمتا المرور غير متطابقتين";
  return Object.keys(errors).length ? { errors } : { password: password as string, errors };
}

// Letters (any script, incl. Arabic), spaces, apostrophes and hyphens.
const NAME_RE = /^[\p{L}][\p{L}\p{M}' -]{1,39}$/u;

/** Strip spaces/dashes/brackets and convert Arabic-Indic digits to ASCII. */
export function normalizePhone(raw: string): string {
  const ascii = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  return ascii.replace(/[\s\-().]/g, "");
}

export function normalizePlate(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toUpperCase();
}

function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
}

export function parseDriverForm(fd: FormData): {
  data?: DriverInput;
  errors: FieldErrors;
} {
  const errors: FieldErrors = {};
  const currentYear = new Date().getFullYear();

  const firstName = str(fd, "firstName");
  const fatherName = str(fd, "fatherName");
  const grandfatherName = str(fd, "grandfatherName");
  for (const [key, value, label] of [
    ["firstName", firstName, "الاسم الأول"],
    ["fatherName", fatherName, "اسم الأب"],
    ["grandfatherName", grandfatherName, "اسم الجد"],
  ] as const) {
    if (!value) errors[key] = `${label} مطلوب`;
    else if (!NAME_RE.test(value)) errors[key] = `${label} يجب أن يكون من 2 إلى 40 حرفًا`;
  }

  const phone = normalizePhone(str(fd, "phone"));
  if (!phone) errors.phone = "رقم الهاتف مطلوب";
  else if (!/^\+?\d{8,15}$/.test(phone)) errors.phone = "أدخل رقم هاتف صحيحًا (من 8 إلى 15 رقمًا)";

  const vehicleMake = str(fd, "vehicleMake");
  if (!vehicleMake) errors.vehicleMake = "الشركة المصنّعة مطلوبة";
  else if (vehicleMake.length > 30) errors.vehicleMake = "النص طويل جدًا";

  const vehicleModel = str(fd, "vehicleModel");
  if (!vehicleModel) errors.vehicleModel = "الطراز مطلوب";
  else if (vehicleModel.length > 30) errors.vehicleModel = "النص طويل جدًا";

  const yearRaw = str(fd, "vehicleYear");
  const vehicleYear = Number(yearRaw);
  if (!yearRaw) errors.vehicleYear = "سنة الصنع مطلوبة";
  else if (!Number.isInteger(vehicleYear) || vehicleYear < 1990 || vehicleYear > currentYear + 1)
    errors.vehicleYear = `سنة الصنع يجب أن تكون بين 1990 و ${currentYear + 1}`;

  const vehicleColor = str(fd, "vehicleColor");
  if (!vehicleColor) errors.vehicleColor = "اللون مطلوب";
  else if (vehicleColor.length > 20) errors.vehicleColor = "النص طويل جدًا";

  const plateNumber = normalizePlate(str(fd, "plateNumber"));
  if (!plateNumber) errors.plateNumber = "رقم اللوحة مطلوب";
  else if (!/^[\p{L}\p{N} -]{2,15}$/u.test(plateNumber))
    errors.plateNumber = "رقم اللوحة يقبل الحروف والأرقام والمسافات والشرطات فقط";

  const vehicleType = str(fd, "vehicleType") as VehicleType;
  if (!VEHICLE_TYPES.includes(vehicleType)) errors.vehicleType = "اختر نوع المركبة";

  const photo = fd.get("photo");
  if (!(photo instanceof File) || photo.size === 0) errors.photo = "صورة السائق مطلوبة";
  else if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(photo.type))
    errors.photo = "يجب أن تكون الصورة بصيغة JPEG أو PNG أو WebP";
  else if (photo.size > MAX_PHOTO_BYTES) errors.photo = "يجب ألا يتجاوز حجم الصورة 5 ميغابايت";

  if (Object.keys(errors).length > 0) return { errors };

  return {
    errors,
    data: {
      firstName,
      fatherName,
      grandfatherName,
      phone,
      vehicleMake,
      vehicleModel,
      vehicleYear,
      vehicleColor,
      plateNumber,
      vehicleType,
    },
  };
}
