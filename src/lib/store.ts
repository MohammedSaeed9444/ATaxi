import "server-only";
import { randomUUID } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { del, get, put } from "@vercel/blob";
import type { DriverInput, VehicleType } from "./validation";

/**
 * Storage:
 *   - Driver records → Neon Postgres (DATABASE_URL)
 *   - Driver photos  → private Vercel Blob store (BLOB_READ_WRITE_TOKEN), under drivers/<id>.<ext>
 * Both variables are set on the Vercel project; `vercel env pull` copies them into .env.local.
 */

export type DriverStatus = "pending" | "approved" | "rejected";

export type Driver = DriverInput & {
  id: string;
  photoFile: string;
  status: DriverStatus;
  createdAt: string;
  reviewedAt: string | null;
};

export const DRIVER_STATUSES: DriverStatus[] = ["pending", "approved", "rejected"];

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Created lazily so `next build` works even before DATABASE_URL exists.
let _sql: NeonQueryFunction<false, false> | null = null;
function sql() {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    _sql = neon(url);
  }
  return _sql;
}

// Create the table on first use in each server instance. Idempotent.
let schemaReady: Promise<unknown> | null = null;
function ensureSchema() {
  schemaReady ??= sql()`
    CREATE TABLE IF NOT EXISTS drivers (
      id               uuid PRIMARY KEY,
      first_name       text NOT NULL,
      father_name      text NOT NULL,
      grandfather_name text NOT NULL,
      phone            text NOT NULL CONSTRAINT drivers_phone_key UNIQUE,
      vehicle_make     text NOT NULL,
      vehicle_model    text NOT NULL,
      vehicle_year     integer NOT NULL,
      vehicle_color    text NOT NULL,
      plate_number     text NOT NULL CONSTRAINT drivers_plate_number_key UNIQUE,
      vehicle_type     text NOT NULL,
      photo_file       text NOT NULL,
      status           text NOT NULL DEFAULT 'pending',
      created_at       timestamptz NOT NULL DEFAULT now()
    )`
    .then(() => sql()`ALTER TABLE drivers ADD COLUMN IF NOT EXISTS reviewed_at timestamptz`)
    .catch((e) => {
    schemaReady = null; // retry on the next request
    throw e;
  });
  return schemaReady;
}

type Row = {
  id: string;
  first_name: string;
  father_name: string;
  grandfather_name: string;
  phone: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  vehicle_color: string;
  plate_number: string;
  vehicle_type: string;
  photo_file: string;
  status: string;
  created_at: string | Date;
  reviewed_at: string | Date | null;
};

function toDriver(r: Row): Driver {
  return {
    id: r.id,
    firstName: r.first_name,
    fatherName: r.father_name,
    grandfatherName: r.grandfather_name,
    phone: r.phone,
    vehicleMake: r.vehicle_make,
    vehicleModel: r.vehicle_model,
    vehicleYear: r.vehicle_year,
    vehicleColor: r.vehicle_color,
    plateNumber: r.plate_number,
    vehicleType: r.vehicle_type as VehicleType,
    photoFile: r.photo_file,
    status: r.status as DriverStatus,
    createdAt: new Date(r.created_at).toISOString(),
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
  };
}

export async function listDrivers(): Promise<Driver[]> {
  await ensureSchema();
  const rows = (await sql()`SELECT * FROM drivers ORDER BY created_at DESC`) as Row[];
  return rows.map(toDriver);
}

/** Approve, reject, or send a driver back to review. Returns false if the driver doesn't exist. */
export async function setDriverStatus(id: string, status: DriverStatus): Promise<boolean> {
  await ensureSchema();
  const rows = await sql()`
    UPDATE drivers
    SET status = ${status},
        reviewed_at = CASE WHEN ${status} = 'pending' THEN NULL ELSE now() END
    WHERE id = ${id}
    RETURNING id`;
  return rows.length > 0;
}

export class DuplicateError extends Error {
  constructor(public field: "phone" | "plateNumber", message: string) {
    super(message);
  }
}

const PHONE_TAKEN = "رقم الهاتف هذا مسجّل مسبقًا لسائق آخر";
const PLATE_TAKEN = "رقم اللوحة هذا مسجّل مسبقًا لمركبة أخرى";

export async function createDriver(input: DriverInput, photo: File): Promise<Driver> {
  await ensureSchema();

  // Cheap pre-check so we don't upload a photo for an obvious duplicate.
  const existing = (await sql()`
    SELECT phone, plate_number FROM drivers
    WHERE phone = ${input.phone} OR plate_number = ${input.plateNumber}
    LIMIT 1`) as Pick<Row, "phone" | "plate_number">[];
  if (existing[0]?.phone === input.phone) throw new DuplicateError("phone", PHONE_TAKEN);
  if (existing[0]) throw new DuplicateError("plateNumber", PLATE_TAKEN);

  const id = randomUUID();
  const photoFile = `${id}.${EXT[photo.type]}`;
  await put(`drivers/${photoFile}`, photo, {
    access: "private",
    contentType: photo.type,
    addRandomSuffix: false,
  });

  try {
    const rows = (await sql()`
      INSERT INTO drivers (
        id, first_name, father_name, grandfather_name, phone,
        vehicle_make, vehicle_model, vehicle_year, vehicle_color, plate_number, vehicle_type, photo_file
      ) VALUES (
        ${id}, ${input.firstName}, ${input.fatherName}, ${input.grandfatherName}, ${input.phone},
        ${input.vehicleMake}, ${input.vehicleModel}, ${input.vehicleYear}, ${input.vehicleColor},
        ${input.plateNumber}, ${input.vehicleType}, ${photoFile}
      ) RETURNING *`) as Row[];
    return toDriver(rows[0]);
  } catch (e) {
    // Don't leave an orphaned photo behind.
    await del(`drivers/${photoFile}`).catch(() => {});
    // A concurrent registration can still win the race; the unique constraints catch it.
    const err = e as { code?: string; constraint?: string };
    if (err.code === "23505") {
      if (err.constraint === "drivers_phone_key") throw new DuplicateError("phone", PHONE_TAKEN);
      throw new DuplicateError("plateNumber", PLATE_TAKEN);
    }
    throw e;
  }
}

export async function readPhoto(
  file: string,
): Promise<{ stream: ReadableStream<Uint8Array>; type: string } | null> {
  // Only accept names we generated: <uuid>.<ext>
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file)) return null;
  try {
    const res = await get(`drivers/${file}`, { access: "private" });
    if (!res || res.statusCode !== 200) return null;
    return { stream: res.stream, type: res.blob.contentType };
  } catch {
    return null;
  }
}
