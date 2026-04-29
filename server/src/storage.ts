import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Каталог SQLite `app.db` и прочих данных приложения */
export const DATA_DIR = join(__dirname, "..", "data");

/** Файлы сырого видео и превью (байты на диске; учёт и метаданные — в SQLite) */
export const UPLOADS_DIR = join(__dirname, "..", "uploads");

export async function ensureDirs(): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await mkdir(UPLOADS_DIR, { recursive: true });
}
