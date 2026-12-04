import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { DriverInput } from "./validation";

/**
 * Simple file-based store for local development:
 *   data/drivers.json  – driver records
 *   data/photos/       – uploaded driver photos
 * Swap this module for a real database + object storage before production.
 */

export type DriverStatus = "pending" | "approved" | "rejected";

export type Driver = DriverInput & {
  id: string;
  photoFile: string;
  status: DriverStatus;
  createdAt: string;
};

const DATA_DIR = path.join(process.cwd(), "data");
const PHOTO_DIR = path.join(DATA_DIR, "photos");
const DB_FILE = path.join(DATA_DIR, "drivers.json");

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Serialize writes within this process so concurrent registrations don't clobber each other.
let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => {});
  return next;
}

async function readAll(): Promise<Driver[]> {
  try {
    return JSON.parse(await readFile(DB_FILE, "utf8")) as Driver[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

async function writeAll(drivers: Driver[]) {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(drivers, null, 2), "utf8");
  await rename(tmp, DB_FILE);
}

export async function listDrivers(): Promise<Driver[]> {
  const all = await readAll();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export class DuplicateError extends Error {
  constructor(public field: "phone" | "plateNumber", message: string) {
    super(message);
  }
}

export function createDriver(input: DriverInput, photo: File): Promise<Driver> {
  return serialized(async () => {
    const drivers = await readAll();
    if (drivers.some((d) => d.phone === input.phone))
      throw new DuplicateError("phone", "رقم الهاتف هذا مسجّل مسبقًا لسائق آخر");
    if (drivers.some((d) => d.plateNumber === input.plateNumber))
      throw new DuplicateError("plateNumber", "رقم اللوحة هذا مسجّل مسبقًا لمركبة أخرى");

    const id = randomUUID();
    const photoFile = `${id}.${EXT[photo.type]}`;
    await mkdir(PHOTO_DIR, { recursive: true });
    await writeFile(path.join(PHOTO_DIR, photoFile), Buffer.from(await photo.arrayBuffer()));

    const driver: Driver = {
      ...input,
      id,
      photoFile,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    await writeAll([...drivers, driver]);
    return driver;
  });
}

export async function readPhoto(file: string): Promise<{ data: Buffer; type: string } | null> {
  // Only accept names we generated: <uuid>.<ext>
  const m = /^[0-9a-f-]{36}\.(jpg|png|webp)$/.exec(file);
  if (!m) return null;
  try {
    const data = await readFile(path.join(PHOTO_DIR, file));
    const type = m[1] === "jpg" ? "image/jpeg" : `image/${m[1]}`;
    return { data, type };
  } catch {
    return null;
  }
}
