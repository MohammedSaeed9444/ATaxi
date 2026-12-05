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
    .then(() => sql()`ALTER TABLE drivers ADD COLUMN IF NOT EXISTS password_hash text`)
    .then(() => sql()`ALTER TABLE drivers ADD COLUMN IF NOT EXISTS password_set_at timestamptz`)
    .then(() => sql()`
      CREATE TABLE IF NOT EXISTS messages (
        id         bigserial PRIMARY KEY,
        driver_id  uuid NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
        sender     text NOT NULL CHECK (sender IN ('driver', 'admin')),
        body       text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        read_at    timestamptz
      )`)
    .then(() => sql()`CREATE INDEX IF NOT EXISTS messages_driver_created_idx ON messages (driver_id, created_at)`)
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
  password_hash?: string | null;
  password_set_at?: string | Date | null;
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

export async function getDriver(id: string): Promise<Driver | null> {
  await ensureSchema();
  const rows = (await sql()`SELECT * FROM drivers WHERE id = ${id}`) as Row[];
  return rows[0] ? toDriver(rows[0]) : null;
}

/** The driver plus the time their password was last set (for session checks). */
export async function getDriverForSession(
  id: string,
): Promise<{ driver: Driver; passwordSetAt: number | null } | null> {
  await ensureSchema();
  const rows = (await sql()`SELECT * FROM drivers WHERE id = ${id}`) as Row[];
  if (!rows[0]) return null;
  const setAt = rows[0].password_set_at;
  return { driver: toDriver(rows[0]), passwordSetAt: setAt ? new Date(setAt).getTime() : null };
}

export async function findLoginByPhone(phone: string): Promise<{ id: string; passwordHash: string | null } | null> {
  await ensureSchema();
  const rows = (await sql()`SELECT id, password_hash FROM drivers WHERE phone = ${phone}`) as Pick<
    Row,
    "id" | "password_hash"
  >[];
  return rows[0] ? { id: rows[0].id, passwordHash: rows[0].password_hash ?? null } : null;
}

export async function setDriverPassword(id: string, passwordHash: string): Promise<boolean> {
  await ensureSchema();
  const rows = await sql()`
    UPDATE drivers SET password_hash = ${passwordHash}, password_set_at = now()
    WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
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

const PHONE_TAKEN = "رقم الهاتف هذا مسجّل مسبقًا. إذا كان رقمك، ادخل إلى حسابك من «حسابي».";
const PLATE_TAKEN = "رقم اللوحة هذا مسجّل مسبقًا لمركبة أخرى";

export async function createDriver(input: DriverInput, photo: File, passwordHash: string): Promise<Driver> {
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
        vehicle_make, vehicle_model, vehicle_year, vehicle_color, plate_number, vehicle_type, photo_file,
        password_hash, password_set_at
      ) VALUES (
        ${id}, ${input.firstName}, ${input.fatherName}, ${input.grandfatherName}, ${input.phone},
        ${input.vehicleMake}, ${input.vehicleModel}, ${input.vehicleYear}, ${input.vehicleColor},
        ${input.plateNumber}, ${input.vehicleType}, ${photoFile},
        ${passwordHash}, now()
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

/* ------------------------------------------------------------------ */
/* Support messages between a captain and the admin team               */
/* ------------------------------------------------------------------ */

export type MessageSender = "driver" | "admin";

export type Message = {
  id: string;
  sender: MessageSender;
  body: string;
  createdAt: string;
  readAt: string | null;
};

type MessageRow = {
  id: string | number;
  sender: string;
  body: string;
  created_at: string | Date;
  read_at: string | Date | null;
};

function toMessage(r: MessageRow): Message {
  return {
    id: String(r.id),
    sender: r.sender as MessageSender,
    body: r.body,
    createdAt: new Date(r.created_at).toISOString(),
    readAt: r.read_at ? new Date(r.read_at).toISOString() : null,
  };
}

export const MAX_MESSAGE_LENGTH = 1000;

export async function listMessages(driverId: string): Promise<Message[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT id, sender, body, created_at, read_at FROM messages
    WHERE driver_id = ${driverId} ORDER BY created_at, id`) as MessageRow[];
  return rows.map(toMessage);
}

export async function addMessage(driverId: string, sender: MessageSender, body: string): Promise<void> {
  await ensureSchema();
  await sql()`INSERT INTO messages (driver_id, sender, body) VALUES (${driverId}, ${sender}, ${body})`;
}

/** Mark the other side's messages in this conversation as read by `reader`. */
export async function markMessagesRead(driverId: string, reader: MessageSender): Promise<void> {
  await ensureSchema();
  const from = reader === "admin" ? "driver" : "admin";
  await sql()`
    UPDATE messages SET read_at = now()
    WHERE driver_id = ${driverId} AND sender = ${from} AND read_at IS NULL`;
}

/** Number of messages from the admin team the captain hasn't read yet. */
export async function unreadForDriver(driverId: string): Promise<number> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT count(*)::int AS n FROM messages
    WHERE driver_id = ${driverId} AND sender = 'admin' AND read_at IS NULL`) as { n: number }[];
  return rows[0]?.n ?? 0;
}

export type Conversation = {
  driver: Pick<Driver, "id" | "firstName" | "fatherName" | "grandfatherName" | "phone" | "photoFile" | "status">;
  lastBody: string;
  lastSender: MessageSender;
  lastAt: string;
  unread: number;
};

/** Every captain who has messages, newest conversation first. */
export async function listConversations(): Promise<Conversation[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT d.id, d.first_name, d.father_name, d.grandfather_name, d.phone, d.photo_file, d.status,
           last.body AS last_body, last.sender AS last_sender, last.created_at AS last_at,
           (SELECT count(*)::int FROM messages u
             WHERE u.driver_id = d.id AND u.sender = 'driver' AND u.read_at IS NULL) AS unread
    FROM drivers d
    JOIN LATERAL (
      SELECT body, sender, created_at FROM messages m
      WHERE m.driver_id = d.id ORDER BY created_at DESC, id DESC LIMIT 1
    ) last ON true
    ORDER BY last.created_at DESC`) as (Pick<
    Row,
    "id" | "first_name" | "father_name" | "grandfather_name" | "phone" | "photo_file" | "status"
  > & { last_body: string; last_sender: string; last_at: string | Date; unread: number })[];
  return rows.map((r) => ({
    driver: {
      id: r.id,
      firstName: r.first_name,
      fatherName: r.father_name,
      grandfatherName: r.grandfather_name,
      phone: r.phone,
      photoFile: r.photo_file,
      status: r.status as DriverStatus,
    },
    lastBody: r.last_body,
    lastSender: r.last_sender as MessageSender,
    lastAt: new Date(r.last_at).toISOString(),
    unread: r.unread,
  }));
}

/** Messages from captains that no admin has read yet. */
export async function unreadForAdmin(): Promise<number> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT count(*)::int AS n FROM messages WHERE sender = 'driver' AND read_at IS NULL`) as { n: number }[];
  return rows[0]?.n ?? 0;
}
