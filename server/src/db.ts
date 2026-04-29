import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import { readFile, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { VideoRecord } from "./types.js";
import { VIDEO_CATEGORY_SLUGS } from "./videoCategories.js";

/**
 * Каталог роликов и связанные данные (теги, голоса, комментарии, история и т.д.) — в SQLite (`app.db`).
 * Сами видеофайлы и превью лежат на диске в `uploads/`; в таблице `videos` хранится имя файла (`filename`).
 */
const LEGACY_USER_ID = "00000000-0000-4000-8000-000000000001";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) throw new Error("Database not initialized");
  return db;
}

export const legacyUserId = LEGACY_USER_ID;

export function initDb(dataDir: string): void {
  const path = join(dataDir, "app.db");
  const d = new Database(path);
  d.pragma("journal_mode = WAL");
  d.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      duration_seconds REAL,
      thumb_filename TEXT,
      view_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      qualities_json TEXT
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL COLLATE NOCASE
    );

    CREATE TABLE IF NOT EXISTS video_tags (
      video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (video_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS playlist_items (
      playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      PRIMARY KEY (playlist_id, video_id)
    );

    CREATE TABLE IF NOT EXISTS video_votes (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      value INTEGER NOT NULL CHECK (value IN (-1, 1)),
      PRIMARY KEY (user_id, video_id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      subscriber_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (subscriber_id, channel_id),
      CHECK (subscriber_id != channel_id)
    );

    CREATE TABLE IF NOT EXISTS watch_history (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      position_seconds REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, video_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT,
      read_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_videos_user ON videos(user_id);
    CREATE INDEX IF NOT EXISTS idx_videos_created ON videos(created_at);
    CREATE INDEX IF NOT EXISTS idx_videos_views ON videos(view_count DESC);
    CREATE INDEX IF NOT EXISTS idx_comments_video ON comments(video_id, created_at DESC);
  `);
  d.prepare(`UPDATE users SET display_name = '' WHERE display_name = 'Импорт'`).run();
  db = d;
}

/** У каждого ролика должна быть одна из известных категорий; иначе добавляем тег по кругу. */
export function ensureEveryVideoHasCategory(): void {
  const d = getDb();
  const slugs = [...VIDEO_CATEGORY_SLUGS];
  const insTag = d.prepare(`INSERT OR IGNORE INTO tags (name) VALUES (?)`);
  for (const slug of slugs) {
    insTag.run(slug);
  }

  const placeholders = slugs.map(() => "?").join(",");
  const rows = d
    .prepare(
      `SELECT v.id FROM videos v
       WHERE NOT EXISTS (
         SELECT 1 FROM video_tags vt
         JOIN tags t ON t.id = vt.tag_id
         WHERE vt.video_id = v.id AND lower(t.name) IN (${placeholders})
       )`
    )
    .all(...slugs) as { id: string }[];

  const tagId = d.prepare(`SELECT id FROM tags WHERE name = ?`);
  const link = d.prepare(`INSERT OR IGNORE INTO video_tags (video_id, tag_id) VALUES (?, ?)`);
  let rot = 0;
  for (const row of rows) {
    const slug = slugs[rot % slugs.length]!;
    rot++;
    const tid = (tagId.get(slug) as { id: number } | undefined)?.id;
    if (tid != null) link.run(row.id, tid);
  }
}

/** Однократный импорт из устаревшего `videos.json` в SQLite, если БД ещё пустая. */
export async function migrateFromVideosJsonIfNeeded(
  dataDir: string,
  jsonPath: string
): Promise<void> {
  const d = getDb();
  const n = d.prepare("SELECT COUNT(*) as c FROM videos").get() as { c: number };
  if (n.c > 0) return;
  if (!existsSync(jsonPath)) return;
  const raw = await readFile(jsonPath, "utf-8");
  let list: VideoRecord[] = [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) list = parsed as VideoRecord[];
  } catch {
    return;
  }
  if (list.length === 0) return;

  const insUser = d.prepare(`
    INSERT OR IGNORE INTO users (id, email, password_hash, display_name, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  insUser.run(
    LEGACY_USER_ID,
    "legacy@import.local",
    bcrypt.hashSync("import", 10),
    "",
    new Date().toISOString()
  );

  const insV = d.prepare(`
    INSERT INTO videos (id, user_id, title, filename, mime_type, size_bytes, duration_seconds, thumb_filename, view_count, created_at, qualities_json)
    VALUES (@id, @user_id, @title, @filename, @mime_type, @size_bytes, @duration_seconds, @thumb_filename, @view_count, @created_at, @qualities_json)
  `);

  const tx = d.transaction((rows: VideoRecord[]) => {
    for (const r of rows) {
      insV.run({
        id: r.id,
        user_id: LEGACY_USER_ID,
        title: r.title,
        filename: r.filename,
        mime_type: r.mimeType,
        size_bytes: r.sizeBytes,
        duration_seconds: null,
        thumb_filename: r.thumbFilename ?? null,
        view_count: r.viewCount ?? 0,
        created_at: r.createdAt,
        qualities_json: null,
      });
    }
  });
  tx(list);

  try {
    await rename(jsonPath, `${jsonPath}.migrated.bak`);
  } catch {
    /* ignore */
  }
}
